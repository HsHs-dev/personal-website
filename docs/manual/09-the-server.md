# 9. The server: a small one, with strangers at the door

**In short:** a small folder of TypeScript, `server/`, runs on Cloudflare's machines, next to one SQL database. There is no server to look after. Anyone in the world can send them anything, so most of the code is about what to refuse.

After this chapter you can add a route or a table, look into the database, and explain every check to an interviewer.

## Build it up

### Step 1: a function that answers

```ts
export const onRequest = ({ request, env }) => new Response('hello');
```

Saved as `functions/api/contact.ts`, this answers at `/api/contact`. That is [Pages Functions](https://developers.cloudflare.com/pages/functions/): the file's place is its address. A file called `[[path]].ts` answers everything below its folder.

Our files in `functions/` are two lines long. They hand over to `server/`, which knows nothing about Cloudflare's folder rules, and which tests can call directly with a `Request`.

### Step 2: remember something

`env.GUESTBOOK` is a [D1](https://developers.cloudflare.com/d1/) database, SQLite with an API. Two habits:

```ts
db.prepare('SELECT * FROM pages WHERE id = ?').bind(id)     // always
db.prepare(`SELECT * FROM pages WHERE id = '${id}'`)        // never
```

In the second, whoever writes `id` writes your SQL. That is [SQL injection](https://portswigger.net/web-security/sql-injection), and you will meet it again on pwn.college.

The tables make themselves: `CREATE TABLE IF NOT EXISTS`, once each time a copy of the server starts. For a small site this replaces a migration tool.

### Step 3: is it a person?

Bots find every form within days. [Turnstile](https://developers.cloudflare.com/turnstile/) runs in the visitor's browser and gives out a token. The token proves nothing by itself. The *server* must ask Cloudflare whether it is real, unused, and made on this site. A check that only the browser does is a decoration.

### Step 4: how often?

A guest may sign three pages an hour. Who is "a guest", without accounts? The internet address. But an address is personal data, and it does not belong in a database. So it is mixed with a secret (the *salt*) and hashed, and only the hash is kept.

Why the secret? There are only four billion IPv4 addresses. Without it, someone with the database could hash them all in minutes and look yours up.

And for IPv6 only the first half counts. A home gets 18 quintillion of those addresses, and could otherwise be a new person with every request.

### Step 5: the race

Five wrong passwords, then a pause. The first idea:

```ts
const n = await count(ip);           // 0
if (n >= 5) return tooMany();
await write(ip);                     // now 1
```

Send fifty guesses *at the same moment*. All fifty read 0 before anyone has written. Checking and writing must be one step that the database does alone:

```ts server/guestbook.ts
  const counted = await db.prepare('INSERT INTO logins (ip, at) SELECT ?, ? WHERE (SELECT COUNT(*) FROM logins WHERE ip = ? AND at > ?) < 5').bind(ip, now, ip, now - HOUR / 4).run();
```

Then ask how many rows were written. This is *check-then-act*, the most common concurrency bug there is, and you will meet its twin with threads when you study operating systems. The test is called "fifty guesses sent at once are still only five guesses".

### Step 6: who are you, the next time?

After the right password the browser gets a cookie: `expiry.signature`. The signature is an [HMAC](https://en.wikipedia.org/wiki/HMAC) of the expiry, made with the password as the key. The server keeps no list of sessions. It computes the signature again and compares. You cannot extend your week, because you cannot sign a new date.

Four words on the cookie do the rest. `HttpOnly`: scripts cannot read it. `SameSite=Strict`: other sites cannot make your browser send it. `Secure`: only over HTTPS. `Path`: only to the back office's own addresses.

A side effect, worth knowing: change the password and everyone is signed out, since the key has changed.

### Step 7: all or nothing

Putting a page back means: show it, delete its reports, write the history. If the second fails, the book is in a state nobody designed. `db.batch([...])` runs them as one *transaction*. All of it happened, or none.

### Step 8: say little when it breaks

`handle` catches everything. The visitor reads "The guest book couldn't do that just now". The details go to Cloudflare's log with `console.error`. A stack trace shown to a stranger is a gift to the wrong one.

## The tables

| Table | One row is |
|---|---|
| `pages` | a signed page: name, the page as JSON, its small picture, whether hidden or deleted |
| `images` | a picture pasted on a page |
| `stamps`, `reports` | one visitor's stamp or report; the primary key makes a second one impossible |
| `messages` | a letter from the contact page |
| `waterings` | how many cans one visitor gave one Garden note, ten at most |
| `logins` | a password attempt, kept for an hour |
| `modlog` | the history: who did what, when |

## Pieces

### `functions/api/guestbook/[[path]].ts`, `functions/api/contact.ts`
Two lines each: from Cloudflare's addresses to our code.

### `functions/guestbook/[id].ts`
A shared link to one guest's page. It takes the prerendered book and writes that guest's title and picture into its `<head>` on the way out, so WhatsApp shows *their* drawing.

### `server/guestbook.ts`
The guest book's rules, the password, the back office's API. `route` near the end is the table of contents: read it first.

### `server/visitor.ts`
What both services share: `Env` (every setting, explained), `guest` (step 4), `human` (step 3), `fromHere`, `json` and `fail`.

### `server/water.ts`
The watering can's count: a row for every visitor and note, so the number of rows is the number of people. `INSERT … ON CONFLICT DO UPDATE` adds to a visitor's row and stops at ten in one statement, so two requests at once can't pour eleven. The visitor is a salted hash, as everywhere (step 4).

### `server/year.ts`
How much I did on GitHub each day, for the year's bed in the Garden. It asks GitHub's own API (GraphQL: one question that names exactly the fields wanted) and passes on a row of numbers, and the names of the projects that GitHub itself says are public (`isPrivate === false`; anything else is never named, and a test watches over it). `year/2026-12-24` is one day: its commits, with the time it was in Saudi Arabia. The answer is kept at Cloudflare for an hour (`caches.default`), so a thousand visitors are one question. If GitHub fails, that is kept for a minute, and the Garden shows no bed.

### `server/contact.ts`
Letters. [Chapter 10](10-letters-and-the-desk.md).

### `functions/tsconfig.json`
The server's own TypeScript settings: Cloudflare's types, no DOM.

### `scripts/test-api.mjs`
Starts the real Cloudflare runtime on your computer with an empty database, runs the API tests, and stops it. It works on a copy in a temporary folder, so your real email key can never be used by a test.

## Do it yourself

### Run it on your computer
```sh
printf 'GUESTBOOK_DEV=1\nADMIN_PASSWORD=local-test-password-123\n' > .dev.vars
npm run build
npx wrangler@4.177.0 pages dev dist --d1 GUESTBOOK --port 8788
npm run dev        # in a second terminal: /api goes to the first
```

### Look into the real database
Cloudflare dashboard → *Storage & Databases* → D1 → `guestbook` → *Console*. Try `SELECT number, name, length(doc) FROM pages ORDER BY number DESC LIMIT 20`. Read freely. Before any `UPDATE` or `DELETE`, run its `WHERE` with a `SELECT` and look at what it finds.

### Go back in time
D1 keeps its own history. On the free plan a database [can be restored](https://developers.cloudflare.com/d1/reference/time-travel/) to any minute of the last 7 days (30 on the paid plan):
```sh
npx wrangler d1 time-travel info guestbook --timestamp="2026-12-24T10:00:00+03:00"
npx wrangler d1 time-travel restore guestbook --timestamp="2026-12-24T10:00:00+03:00"
```
It puts the *whole* database back, and prints how to undo it. Keep that line.

### Add a route
Say, "how many people have signed":
1. In `route`: `if (method === 'GET' && a === 'count' && !b) return count(env);`
2. Write `count`: one query, `return json({ n }, 200, 'public, max-age=60')`.
3. A function in `src/guestbook/api.ts`.
4. Two tests: one in `tests/guestbook-server.test.mjs` (fast, against real SQLite), one line in `tests/guestbook-api.mjs` (the real runtime).

If it *writes*, go through the list first: from this site? a person? how often? how large? what exactly may it contain?

### Add a column
`CREATE TABLE IF NOT EXISTS` does nothing to a table that exists. Look at how `contact.ts` adds `seen` and `answered`: it asks which columns there are and adds the missing ones. Give new columns a default, since old rows will not have a value.

### Remove the guest book
Its page, `functions/api/guestbook`, `functions/guestbook`, `server/guestbook.ts`, `src/guestbook`, `src/site/guestbook`. But look at one thing first: the back office's *password and history* live in `guestbook.ts`, and letters use them. Move those out before you delete. That is a real knot in this code, and the good next refactoring: a file `server/desk.ts` for login, history and routing.

### Make it faster, or cheaper
Free D1 allows [5 million rows read a day](https://developers.cloudflare.com/d1/platform/pricing/), and since 1 September 2026 [queries fail](https://developers.cloudflare.com/changelog/post/2026-09-01-d1-free-tier-limit-enforcement/) once that is used up. *Rows read* means rows the database had to look at, not rows returned. `list` counts all pages each time: with 500 pages that is about 500 rows per visit to the hall. Fine for years; if it ever is not, keep the total in one row.

## The idea from the book

Chapter 7 asks: which parts must live and die together? It calls such a part an *architecture quantum*. This site has two. The pages are files. They work when the database is down, when the functions are broken, when Turnstile is unreachable. The guest book and the letterbox are the second quantum: functions and database, useless without each other.

This is not an accident, and you can feel it: break the server and the site only loses its guest book. When you add something, ask which quantum it belongs to. A page that needs the database before it can show *anything* would tie the two together, and the whole site would become as fragile as its weakest part.

## Try it

1. Run `npm run test:api` and read the names of what it checks.
2. In `login`, separate counting from writing as in step 5, and run `npm test`. Which test fails, and how many guesses got through? Put it back with `git checkout server/guestbook.ts`.
3. From a terminal: `curl -X POST https://hshsdev.pages.dev/api/guestbook/pages`. Read the answer. Which line of `handle` gave it?

## Check yourself

<details><summary>The three-reports rule: why is the count computed from the reports table instead of adding one?</summary>

Adding one can be wrong for ever after a single failure in between. Counting again repairs itself every time.
</details>

<details><summary>Why compare the password's hash instead of the password, and why not stop at the first different letter?</summary>

Stopping early makes a guess with a right first letter take slightly longer, and that time can be measured. Comparing hashes of equal length, always to the end, takes the same time for every guess.
</details>

<details><summary>Someone steals the database. What do they have?</summary>

Names, pages and letters: treat it as sensitive. No passwords (the only one is a Cloudflare secret) and no addresses, only salted hashes.
</details>

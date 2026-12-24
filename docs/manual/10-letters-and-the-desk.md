# 10. Letters, and the desk where you read them

**In short:** a letter is written down first and emailed second, so a broken email service never loses one. You read letters, look after the guest book and see the history at `/admin`.

## Build it up

### Step 1: a form that sends an email

Browser → server → email service. If the service answers with an error, what do you tell the visitor? "It failed", and the words are gone? "Thanks!", and they never arrive?

### Step 2: write it down first

```ts server/contact.ts
  if (await mail(card, country, key, env)) await db.prepare('UPDATE messages SET mailed = 1 WHERE id = ?').bind(key).run();
```

The letter is in the database before this line runs. The email only tells you about it. If it fails, `mailed` stays 0, and the desk shows the letter as "not emailed". The visitor is told the truth in both cases: it was received.

In general: **decide which system holds the truth, write there first, and let the others follow.**

### Step 3: the same letter twice

A shaky connection may repeat a request to the email service. The request carries an *idempotency key* made from the letter's id: "if you have seen this key, do nothing". Payment services work the same way, for the same reason.

### Step 4: checked on both sides, once written

`card.ts` holds `checkCard`: what a letter may be. The page uses it to say "Tell me who it's from" at once. The server uses the same function to refuse. The name may not contain a line break, because it becomes part of an email's subject, and a line break there could add [headers of someone else's choosing](https://owasp.org/www-community/attacks/Email_Header_Injection).

### Step 5: the envelope

What the visitor sees is a letter folding itself into an envelope. The order in the code matters. The letter is packed while the request is on its way, so nobody waits for an animation. But it is dropped through the slot only *after the server has said yes*. If the server refuses, the letter comes back out, with everything still written on it. The animation tells the truth about what is happening.

### Step 6: the desk

`/admin` reads three things: letters, guest pages, history. `Promise.allSettled` instead of `Promise.all`: if one fails, the other two are still shown, and the missing one is *named*. An empty list and a list that could not be read look the same on screen and mean opposite things, so the code keeps them apart (`[]` and `null`).

## Pieces

### `src/site/contact/Contact.tsx`, `src/site/contact/contact.css`
The door, the letter and the journey of the envelope. The states have names: `writing`, `sending`, `open`, `sealed`, `ready`, `marked`, `dropping`, `posted`.

### `src/site/contact/card.ts`
What a letter may be. **Shared with the server.**

### `src/site/contact/stamps.txt`, `src/site/contact/stamps.json`, `src/site/contact/stamps.ts`
The collection. You edit the `.txt`; `npm run stamps` makes the `.json` and fetches the pictures.

### `src/site/contact/StampView.tsx`, `src/site/contact/StampAlbum.tsx`, `src/site/contact/Elsewhere.tsx`
A stamp held up, the album, and the bells to your other houses.

### `scripts/stamps.mjs`, `scripts/stamp-cut.mjs`
Fetch each scan once from Wikimedia, cut the stamp out along its perforations, and keep it in the project. Builds never depend on Wikimedia being reachable.

### `src/site/admin/Admin.tsx`, `src/site/admin/desk.ts`, `src/site/admin/admin.css`
The desk's frame and password; what it reads and does, without any React, so it has fast tests; its look.

### `src/site/admin/Letters.tsx`, `src/site/admin/GuestPages.tsx`, `src/site/admin/History.tsx`
The three tabs. A deleted guest page waits 30 days in the bin, then nothing of it is left ([decision 12](decisions/012-the-bin.md)).

## Do it yourself

### Change what the email looks like
`letter()` in `contact.ts`. Everything a visitor wrote goes through `escape`. Keep it that way.

### Answer from the site itself
Today answers open in Gmail, because the email service may only write to your own address until it knows a domain of yours. When you have one: verify it at Resend, then set `MAIL_FROM` on Cloudflare. The button changes by itself (`canSend`).

### Add a field to the letter
`Card` and `checkCard`, the form in `Contact.tsx` **and in `src/simple/Simple.tsx`**, a column (see [chapter 9](09-the-server.md#add-a-column)), the insert, `letter()`, and `Letters.tsx`.

### Add stamps
A line in `stamps.txt`, `npm run stamps`, commit the text, the JSON and the pictures.

### Remove the stamps
Take `stamp` out of `Card`, and `StampView`, `StampAlbum`, `stamps.*` and `public/stamps` with it: about 400 pictures. Do the same in `server/contact.ts`, `Letters.tsx` and `src/simple/Simple.tsx`; `npm run typecheck` names every place you forgot. The letter still works.

## The idea from the book

Chapter 9 lists the *fallacies of distributed computing*, things people wrongly take for granted. The first is "the network is reliable". The letterbox makes four trips over a network: visitor to server, server to Turnstile, server to database, server to email. For each one, ask what happens if it never answers. The code has an answer each time: the draft stays in the browser; the check has 30 seconds; nothing is promised before the database has it; the email has 10 seconds and is allowed to fail.

A good habit for any code that calls another machine: write the failure first.

## Try it

Start the local backend without `RESEND_API_KEY` and post a letter. What does the visitor see? What does the desk say? Now stop the backend completely and post another. Is your text still there after a reload?

## Check yourself

<details><summary>Why not email first, and save only if that failed?</summary>

If the server stops between the two steps, the letter exists nowhere. Saved first, the worst case is a letter that you find at the desk instead of in your inbox.
</details>

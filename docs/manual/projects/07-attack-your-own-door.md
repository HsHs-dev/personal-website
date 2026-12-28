# Project 7: Attack your own door

**In short:** write a login that allows five guesses, in the way almost everybody writes it. Then get fifty through, and repair it in three ways.

**Size:** a weekend. **Language:** anything with a server; here Node. **You need first:** HTTP, a little SQL. **In the site:** [chapter 9](../09-the-server.md#step-5-the-race).

**One rule:** your own computer, the free labs below, or programs that invite you in writing. Never anybody else's site.

## What you are building

A small server, a script that knocks, and at the end a table: way, guesses that got through, requests a second.

## The idea

"Count the tries. If there are fewer than five, write this one down and look at the password." There is a gap between counting and writing. Fifty requests that arrive together all count *before* any of them has written. Each sees zero. The mistake has a name, *time of check to time of use*, and it is behind coupons used twice and accounts paid out twice.

## Build it in this order

1. **The wrong door.** Save this as `door.mjs` and run it with `node door.mjs`:

   ```js
   import { createServer } from 'node:http';
   const wait = (ms) => new Promise((done) => setTimeout(done, ms));
   const tries = [];                            // stands in for a table
   const db = {                                 // and this for a database: it takes a moment
     count: async () => { await wait(5); return tries.length; },
     add: async () => { await wait(5); tries.push(Date.now()); },
   };

   createServer(async (request, answer) => {
     if (await db.count() >= 5) {               // looks
       answer.writeHead(429).end('too many');
       return;
     }
     await db.add();                            // then writes: the gap is the bug
     answer.writeHead(401).end('wrong password');
   }).listen(3000, '127.0.0.1');
   ```

2. **The knock.** `knock.mjs`, in a second terminal:

   ```js
   const guess = async () => (await fetch('http://127.0.0.1:3000')).status;
   const answers = await Promise.all(Array.from({ length: 50 }, guess));
   const looked = answers.filter((status) => status === 401).length;
   console.log('guesses that were looked at:', looked);
   ```

   *Check:* it says 50, where five were allowed. Run it again: 0. The limit works perfectly, only too late.
3. **Knock slowly.** One after the other, with a pause. *Check:* exactly five. This is why no ordinary test ever finds it.
4. **A real database.** Replace the array by a table in SQLite or Postgres. Look out: some SQLite libraries answer without waiting, so inside *one* program nothing can get between. Then run two copies of the server on one database file, and the gap is back.
5. **Repair 1, one statement.** Insert only if the count is still small, and look at how many rows were written:

   ```sql
   INSERT INTO tries (who, at)
   SELECT ?, ?
   WHERE (SELECT COUNT(*) FROM tries WHERE who = ? AND at > ?) < 5
   ```

6. **Repair 2, a transaction.** In SQLite it has to be `BEGIN IMMEDIATE`. With a plain `BEGIN`, both may read first, and one of them fails when it wants to write. See that failure with your own eyes.
7. **Repair 3, a lock.** One at a time for each visitor. Then start two servers. *Check:* the lock in the first one's memory means nothing to the second.
8. **The table.** Measure each with 1000 requests.
9. **Write the test** that would have found it: fifty at once, exactly five looked at. Put the wrong version back, and see it fail.

## Traps

- **Who is "who"?** Behind a proxy, every visitor may have the proxy's address. And a header like `X-Forwarded-For` is written by whoever sends it.
- **Locking out the owner.** If the limit counts by account name, a stranger can lock you out of your own account.
- **Statement by statement.** In Postgres at its normal isolation level, repair 1 can still let a few through, because two statements at once don't see each other's rows. Test it, and find out what it needs.

## How you know it works

Run the attack 100 times against each repair. "It worked once" proves nothing about a race.

**Done when:** you have the table, and can explain each row without looking anything up.

## Make it yours

The same bug in three other coats: a coupon used twice, a name taken twice, a balance under zero. Then write it up. A bug, a script, three repairs and a table is a very good article, and it reads well in an application for a security job.

## Then compare with the site

`login` in `server/guestbook.ts` uses repair 1. `tests/guestbook-server.test.mjs` sends the guesses all at once to a database that takes a moment to answer. That moment is the important part of the test. Remove it, and see what the test is still worth.

## Sources, in this order

- [Race conditions](https://portswigger.net/web-security/race-conditions) at PortSwigger: the theory, and free labs where you are *asked* to break in.
- [Isolation in SQLite](https://sqlite.org/isolation.html): short, exact, and with the example of two connections that step 6 needs.
- [Transactions in SQLite](https://sqlite.org/lang_transaction.html): what `DEFERRED`, `IMMEDIATE` and `EXCLUSIVE` do.
- [Why BEGIN IMMEDIATE](https://sqlite.org/forum/forumpost/5ed1b0217e), Simon Willison: the same trap, met in a real web application.

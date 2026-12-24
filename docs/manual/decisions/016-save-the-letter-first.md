# 16. A letter is saved before it is emailed

**Status:** Accepted

## Context
Two systems are told about each letter: our database and an email service. Either can fail, and there is no way to update both as one step.

## Decision
We will write to the database first and treat the email as a notice about it, because then a failure costs a notice and never a letter.

## Consequences
- The visitor can be told the truth: it was received.
- The desk must show which letters were not emailed, and it does.
- Letters are kept in a second place, which is one more place to protect and to delete from.

## Compliance
`tests/contact.test.mjs` and `tests/contact-api.mjs`.

## Notes
22 December 2026 (`6718694`).

---
readme: true
---

A simple phonebook manager written in Bash, using plain text file storage.

## Features

- **Zero Dependencies:** Pure Bash — no external tools beyond standard POSIX utilities (`grep`, `sed`, `cat`).
- **Persistent Storage:** All entries are stored in a plain `phonebook.txt` file in the current directory.
- **Colorized Output:** Uses ANSI escape codes for clear, color-coded feedback.
- **Multi-entry Support:** A name can have multiple numbers; each entry is stored and managed independently.

## Example Session

```bash
$ ./phonebook.sh new Siddig 123-456-7890
$ ./phonebook.sh new Mohammed 098-765-4321
$ ./phonebook.sh new Siddig 111-222-3333

$ ./phonebook.sh list
Siddig 123-456-7890
Mohammed 098-765-4321
Siddig 111-222-3333

$ ./phonebook.sh lookup Siddig
123-456-7890
111-222-3333

$ ./phonebook.sh remove Mohammed
$ ./phonebook.sh list
Siddig 123-456-7890
Siddig 111-222-3333

$ ./phonebook.sh clear
$ ./phonebook.sh list
phonebook is empty
```

---
featured: 1
card: notes
---

After my first React course I wanted a capstone that was not another to-do list. So I built a game. It shows you a sequence, you play it back, and it grows by one key each round.

![](figure:keypad)

## Every sequence is a tune

The nine keys are tuned to a pentatonic scale, so no two of them can sound wrong together. Nothing is recorded. The browser makes each note as you press.

![Press them.](figure:notes)

## Four states, no accidents

The game is always waiting, showing, listening or over, and never two at once. That is why a stray key does nothing while the sequence plays.

- **Waiting**: until you press Start.
- **Showing**: the sequence plays, one key at a time.
- **Listening**: your turn. Right, and it shows a longer one. Wrong, and it is over.
- **Over**: your score, and another go.

## The full game

It keeps your best score, and has a leaderboard to put it on.

![](figure:live)

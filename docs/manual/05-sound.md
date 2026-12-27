# 5. Sound

**In short:** one file owns every sound. Buttons say *which* sound they have with an attribute, `data-press`. Nothing plays, and no sound file is fetched, before the visitor touches the page.

After this chapter you can give a new button its sound, add a recording, or silence something, without looking for event handlers.

## Build it up

### Step 1: play a file

```js
button.onclick = () => new Audio('/click.mp3').play();
```

Three things go wrong. The first click is late, because the file is fetched then. Ten buttons mean ten handlers. And if the browser has not seen a *gesture* yet, it refuses to play at all.

### Step 2: say it in the HTML

```html
<button data-press="hi75-soft">Save</button>
```

One listener on the whole document looks at what was pressed, finds the nearest `data-press`, and plays it. This is the router's trick from [chapter 1](01-a-page.md) again. Pressing plays the *down* half of a recorded key, letting go plays the *up* half. A slow press sounds slow, like a real one.

### Step 3: the gesture rule

Browsers start audio [only inside a user's gesture](https://developer.chrome.com/blog/autoplay). So the audio engine is set up *silent and suspended* a few seconds after the page has loaded, in idle time, and the first touch only has to wake it.

That split was not planned; it was measured. On Windows, setting up the engine took a quarter of a second. Done inside the first click, it froze exactly the thing the click had started: a door opening.

### Step 4: do not sound like a machine

The ear notices a repeated sample at once. So: several takes of each recording, never the same take twice in a row, and the speed changed by a few percent each time. Bells are the exception: they keep their note.

### Step 5: an afternoon without a seam

The breeze is one recording of about 90 seconds. A loop would click at the seam. Instead two copies overlap for seven seconds, one fading out while the other fades in. Birds come at random, 20 to 48 seconds apart, always from the left, because that is where the window is.

At night it is not the same sound made softer, but another one (a visitor asked for that). The wind all but stops. One cricket sings for about ten seconds, then rests for as long or longer. Every minute or two there is an owl, far off. The cricket is played a quarter slower than it was recorded: crickets really are slower on a cool night, and it brings its note down from 4.4 to 3.3 kHz, where it no longer cuts.

### Step 6: air to read in

The Garden is where people read, so its sound started with the research:

- **Silence is best for reading.** [Putting many studies together](https://pmc.ncbi.nlm.nih.gov/articles/PMC6139986/), speech and music both cost a reader some understanding, and noise a little. So there is no music and no voice, and the sound switch is always on the page.
- **Sounds of nature ease stress, and birds do it best.** That is what [another look across many studies](https://pmc.ncbi.nlm.nih.gov/articles/PMC8040792/) found.

The first version had a stream in it, at −44 LUFS, because water did well in those studies too. It lasted an afternoon. The numbers were right and the sound was wrong: a river that never stops, 8 dB above the hall as it was then, is heard as static. **A measurement tells you how loud a sound is, not whether it is pleasant.** So the stream went, and what is left is mostly quiet:

| | In the Garden | In a note | At night |
|---|---|---|---|
| Leaves at their loudest (the hall's breeze is at −59 LUFS) | about −57 LUFS | 4 dB softer | softer still |
| Birds | one every 18 to 45 s | one every 45 to 100 s, fainter | asleep |

The wind breathes: it rises, falls, and nearly stops. Everything bright is taken out of it, because hiss is what the ear calls noise.

Here the loop does not need two copies, as the breeze did. The script lays the recording's end over its own beginning, and the browser is told to turn *inside* the file (`loopStart`, `loopEnd`), away from the bit of silence that a codec adds at the front.

## Pieces

### `src/site/sound.ts`
All of it. Its exports, by use:

| You want | Call |
|---|---|
| a key sound on a button | nothing: write `data-press="hi75-soft"` |
| a recorded cue at a moment you choose | `play('rug')` |
| it to be ready in time | `preload('rug')` |
| a room's background | `wantAmbience('hall')`, and `wantAmbience(null)` when leaving |
| the Garden's | `wantGardenAir('garden-note')`: it changes without beginning again |
| About's pencil, the clock's tick, the letterbox | `pen`, `clockTick`, `foley` |
| mute | `setMuted(true)` |

### `src/site/garden/air.ts`, `src/site/garden/air.json`
The Garden's air: the leaves and the birds. All its numbers (how loud, how often, how slowly it changes) are at the top. `App.tsx` asks for it on every page of the Garden, so walking from note to note never starts it again. Someone on a data saver gets silence. The JSON says how long the loop is and where each bird begins; the script writes it.

### `scripts/night-sounds.py`
Makes the hall's cricket and owl out of the two recordings named at its top.

### `scripts/garden-sounds.py`
Cuts those two files from the recordings named at its top.

### `src/site/guestbook/pageSound.ts`
Page rustles, never the same one twice in a row.

### `scripts/static-sound.py`, `scripts/letterbox-sounds.py`, `scripts/paper-sounds.py`
How some of the sounds were made. The first shapes noise into the "shhh" between channels. The second cuts recordings into one file, a *sprite*, with a JSON that says where each one starts. The third takes the sharpness off recorded paper, for the hall's newspaper and the guest book's pages, and makes the doorbell.

### `src/site/contact/letterbox-sprite.json`
Those starting points and a version, so browsers fetch a new cut.

## Do it yourself

### Give a new button its sound
Add `data-press` with one of the names in the type `Press`. Done. Use `hi75-soft` unless there is a reason not to: most of the house sounds like it.

### Add a recording
1. Make two files: `ffmpeg -i wind-chime.wav -c:a libopus -b:a 64k public/audio/chime.webm`, and the same as `chime.m4a` with `-c:a aac -b:a 80k`. Safari takes the second.
2. In `sound.ts`: add `'chime'` to the type `Cue` and a line to `cueFiles` with its volume. Start at 0.3 and compare it with a door.
3. `play('chime')`.
4. Write down where it came from and its licence, in the comment at the top of `sound.ts` and on the colophon.

### Make the Garden louder, softer or birdless
At the top of `src/site/garden/air.ts`, `LEAVES` and `BIRDS`: twice the number is 6 dB louder. For fewer birds, make `APART` longer. For none, set `BIRDS` to 0.

### Remove a sound
Delete its line in `cueFiles`. TypeScript then shows every place that played it.

### Remove sound entirely
Make `isMuted` return `true` and take out the sound switch in `HouseCorner.tsx`. Every function already begins with `if (muted) return`.

### Make it lighter
`public/audio` is the place to look. Listen on laptop speakers: at the volumes used here, 48 kbit/s Opus is enough for almost everything.

## The idea from the book

The book lists kinds of *cohesion*, from best to worst. `sound.ts` has *functional* cohesion: everything in it is about one job, deciding what is heard. It would be tempting to split it by room, with About's pen in About's folder. Then muting, the gesture rule and the volume balance would exist seven times. Larry Constantine's warning in chapter 3 is exactly this: cutting a cohesive module only gives you more coupling.

It is still a long file, 502 lines. The honest question for later is whether the *engine* (start, mute, wake) and the *catalogue* (which file, how loud) should part. That cut would follow a real seam.

## Try it

Open the console on the site and type `localStorage.setItem('hds-muted', '1')`, then reload. Which files in the Network panel are gone? Now look in `installSoundListeners` for the line that made it so.

## Check yourself

<details><summary>Why does the sound for a link that opens a new tab need special care?</summary>

The page goes to the background at once, and background tabs are silenced. The hush therefore waits 450 ms, so the click is heard to its end.
</details>

<details><summary>Why are sounds fetched when the pointer reaches a button, not when it presses?</summary>

Between the two lie one or two tenths of a second. That is usually enough for a file of a few kilobytes, so the press is never late, and buttons nobody goes near cost nothing.
</details>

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

Until that first touch the page is silent, and the speaker button has to say so. It once showed the sound as on from the start. Someone who pressed it first *muted* a silent page, and had to press again to hear anything. Now `isSilent()` is what the button shows (muted, **or** not yet touched), and `isFirstTouch()` tells it that its own press was the one that began the sound, so that press does not mute it again.

### Step 4: do not sound like a machine

The ear notices a repeated sample at once. So: several takes of each recording, never the same take twice in a row, and the speed changed by a few percent each time. Bells are the exception: they keep their note.

### Step 5: an afternoon without a seam

The breeze is one recording of about 90 seconds. A loop would click at the seam. Instead two copies overlap for seven seconds, one fading out while the other fades in. Birds come at random, 20 to 48 seconds apart, always from the left, because that is where the window is.

At night it is not the same sound made softer, but another one (a visitor asked for that). The wind all but stops. One cricket sings for about ten seconds, then rests for as long or longer. Every minute or two there is an owl, far off. The cricket is played a quarter slower than it was recorded: crickets really are slower on a cool night, and it brings its note down from 4.4 to 3.3 kHz, where it no longer cuts.

### Step 6: air to read in

The Garden is where people read, so its sound started with the research:

- **Silence is best for reading.** [Putting many studies together](https://pmc.ncbi.nlm.nih.gov/articles/PMC6139986/), speech and music both cost a reader some understanding, and noise a little. So there is no voice, no beat and no tune, it is barely there, and the sound switch is always on the page.
- **Changing sounds pull at a reader, steady ones do not.** So nothing in it has a sharp beginning, and there is no tune to follow.

It took four tries, and that is the useful part:

1. **A stream and leaves, at −44 LUFS.** Water did well in [another look across many studies](https://pmc.ncbi.nlm.nih.gov/articles/PMC8040792/). But a river that never stops is heard as static.
2. **Leaves and rare birds, much quieter.** Better, and still only weather.
3. **Three candidates on a page**, with a level from 1 to 9 and something to read while they played.
4. **Still water, at level 2.** That is what you hear.

The first two were chosen by measuring, the last by listening. **A measurement tells you how loud a sound is, not whether it is pleasant.** When you cannot judge something yourself, make it easy for someone who can.

Still water is seven notes of one chord over a low D. Each swells and sinks two to five times in 64 seconds, never together, so it is always moving and never goes anywhere. The higher notes are fainter, and almost nothing is left above 1 kHz: that is what makes it feel like being under something. It plays at about −63 LUFS: it was turned up twice since, by ear. The hall's breeze sits about there too.

It also shows a second way to loop. The breeze needs two copies because the wind at its end is not the wind at its beginning. Here every wave fits a whole number of times into the round, so the end *is* the beginning. The player only has to turn inside the file, away from the bit of silence that a codec adds at the front.

### Step 7: decide what stays silent

A key on every button was easy, and it was wrong: a book and a card sounded like a keyboard. The second pass over the whole site began with four sources: [Apple's talk on designing sound](https://developer.apple.com/videos/play/wwdc2017/803), [Google's guide](https://m2.material.io/design/sound/applying-sound-to-ui.html), [Microsoft's](https://learn.microsoft.com/en-us/windows/win32/uxguide/vis-sound) ("when in doubt, don't") and [a game's sound designer on tired ears](https://www.asoundeffect.com/game-audio-immersion/). They agree more than they differ. What came out is five rules, written at the top of `sound.ts`:

1. **Only when somebody touches a thing.** Scrolling, hovering, typing, links in a text and what the page does by itself are silent. Work's bar is silent too, whether you scroll past a section or tap its name.
2. **A sound is what the thing is made of.** Card, book, wood. Keys are for buttons. And some things have no sound at all: Work's bar was tried with a touch of glass, which rang like a bell, and then with a key, which was worse. Moving about a page is not touching a thing. Silence was the right sound.
3. **One level for all.** Measured, not guessed: `python3 scripts/thing-sounds.py --table` prints how loud each sound comes out. Almost everything sits between -27 and -36 LUFS, and what you hear often is at the quiet end. Before this, the nine-key game was some 10 dB above the rest, and nobody had noticed why it felt rude.
4. **Repeats get softer.** `easing()` adds up what was just heard and lets it fade over a second or so. Ten fast clicks end at about half the volume of the first. An arrow key held down in the Library is one book, not forty.
5. **It never says anything that cannot be seen.** The site is complete without sound.

`tests/browser/sound.spec.ts` counts the recordings that start, so the first rule cannot be broken by accident.

## Pieces

### `src/site/sound.ts`
All of it. Its exports, by use:

| You want | Call |
|---|---|
| a key sound on a button | nothing: write `data-press="hi75-soft"` |
| a recorded cue at a moment you choose | `play('rug')` |
| it to be ready in time | `preload('rug')` |
| a room's background | `wantAmbience('hall')`, and `wantAmbience(null)` when leaving |
| the Garden's, on all its pages | `wantGardenWater(true)`: asking again does not begin it again |
| a card, a book, a sticker, wood | `touch('take')`, and `preloadThings()` on a page that will want it |
| a sound made on the spot, like the game's notes | `withAudio((ctx, out) => …)`: connect to `out`, so the sound switch works on it |
| the watering can | `rainOn(leaves)` when water begins to land, `rainOff()` when it stops, `wateringSound('lift')` for the rest |
| About's pencil, the clock's tick, the letterbox | `pen`, `clockTick`, `foley` |
| mute | `setMuted(true)` |

### `scripts/night-sounds.py`
Makes the hall's cricket and owl out of the two recordings named at its top.

### `scripts/garden-sounds.py`
Makes the Garden's still water. The chord is the list called `NOTES`: change a line there and run it again.

### `scripts/thing-sounds.py`
Cuts what is touched (cards, books, a sticker, wood) out of two free packs, takes off what is sharp, and brings each to one loudness. That is why the volumes in `thingVolume` can be compared: twice the number is always 6 dB more. With `--table` it only measures, and prints every sound on the site from loud to soft.

### `scripts/watering-sounds.py`, `src/site/garden/watering-sprite.json`
The watering can under a note. What a rose throws is rain, so it is made of recorded rain and not of a tap. There are two rains that go round without a seam, one on bare earth and one on leaves, and `rainOn` crosses from the first to the second as the plant grows. Beside them: the can lifted with water in it, the last drops, the can put down, the meter's wheel, the butterfly. None of them has a note. The order is the physics: you hear water when the first drop *lands*, about half a second after it leaves the can, and the drips after the last. The volumes are `wateringVolume` and `RAIN` in `sound.ts`; the script brings all of them to one loudness first, so there they can be compared.

### `src/site/things-sprite.json`
Where each of those starts in the file, and a version. A name with a number (`take2`) is a take; `touch('take')` picks one, never the same twice in a row.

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

### Add a thing to touch
1. In `scripts/thing-sounds.py`, add a line to `takes`: the recording, how much of it, its speed, and what to cut off below and above. End the name in a number.
2. Run it (the two downloads are at its top). In `sound.ts`, add the name to `Thing`, `thingVolume` and `thingTakes`.
3. `touch('name')` where the thing *happens*, in the click's own handler, not on the press: the ear forgives a late picture less than you think.
4. Run it with `--table` and compare with its neighbours.

### Make the Garden louder or softer
`WATER` in `sound.ts`: twice the number is 6 dB louder. For silence, take `wantGardenWater` out of `App.tsx`.

### Remove a sound
Delete its line in `cueFiles`. TypeScript then shows every place that played it.

### Remove sound entirely
Make `isMuted` return `true` and take out the sound switch in `HouseCorner.tsx`. Every function already begins with `if (muted) return`.

### Make it lighter
`public/audio` is the place to look. Listen on laptop speakers: at the volumes used here, 48 kbit/s Opus is enough for almost everything.

## The idea from the book

The book lists kinds of *cohesion*, from best to worst. `sound.ts` has *functional* cohesion: everything in it is about one job, deciding what is heard. It would be tempting to split it by room, with About's pen in About's folder. Then muting, the gesture rule and the volume balance would exist seven times. Larry Constantine's warning in chapter 3 is exactly this: cutting a cohesive module only gives you more coupling.

It is still a long file, some 600 lines. The honest question for later is whether the *engine* (start, mute, wake) and the *catalogue* (which file, how loud) should part. That cut would follow a real seam.

## Try it

Open the console on the site and type `localStorage.setItem('hds-muted', '1')`, then reload. Which files in the Network panel are gone? Now look in `installSoundListeners` for the line that made it so.

## Check yourself

<details><summary>Why does the sound for a link that opens a new tab need special care?</summary>

The page goes to the background at once, and background tabs are silenced. The hush therefore waits 450 ms, so the click is heard to its end.
</details>

<details><summary>Why are sounds fetched when the pointer reaches a button, not when it presses?</summary>

Between the two lie one or two tenths of a second. That is usually enough for a file of a few kilobytes, so the press is never late, and buttons nobody goes near cost nothing.
</details>

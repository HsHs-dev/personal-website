# Identity decisions

| Reference | Observation | Decision in this house |
| --- | --- | --- |
| Figmouse, local designer handoff | Separate symbol, compact icon, light/dark lockups, social exports and actual-size proofs all come from a small set of masters. | Keep the symbol geometry in one editable SVG. Render browser icons, avatar, banner and link previews from it. Compare at tab size and in the real header. |
| [Hassan’s GitHub profile](https://github.com/HsHs-dev) | The pixel mascot, spark, sprout and rotating cube connect the person to the engineering projects. | Keep the mascot as an unlockable cartridge. Surface the actual public systems, application and graphics work in Work. |
| [Josh Comeau’s raised button](https://www.joshwcomeau.com/animation/3d-button/) | A face moving relative to its edge suggests physical travel. | Give a small depth change to the controller bank and postcard actions. Room links and text links stay flat. |
| [dqnamo’s Kitchen](https://www.dqnamo.com/kitchen) | The tactile button, stamp and cassette studies give each interaction one legible physical object. | Use a doorway monogram, perforated stamp and notebook hinge. The sound toggle stays at the edge of the page and has its own 44 px target. |
| [A24 film index](https://a24.raviklaassens.com/) | Each film has a distinct object plus a textual index; the object is more memorable because the title stays readable. | Give edition covers a page block and side-scroll shelf. Keep shelf and list backed by the same six records. |
| [Fraunces](https://fraunces.undercase.xyz/) and [Shantell Sans](https://shantellsans.com/process) | Fraunces offers optical character at sign size. Shantell comes from drawn marker lettering. | Keep Fraunces for the name. Limit marker lettering to the notebook and postcard salutation. Instrument Sans remains the quiet control face. |
| [Appleton’s Garden](https://maggieappleton.com/garden) | Topic and format serve different reading intentions. | Give topics real addresses and link each note to the object it describes. See the [garden study](GARDEN.md). |

## Choosing the work

Reviewed the public repository list and the projects Hassan features in his profile. Keep larger projects with screenshots or implementation evidence as local case studies. Add a compact second collection for graphics, tools, systems and coursework with direct repository links. Group the Frontend Mentor exercises behind their existing gallery. The current list excludes configuration mirrors, duplicate coursework and exercises already represented by a stronger example. Private local projects require public material before becoming portfolio claims.

## Artwork and audio sources

The monogram, lockups, instrument glyphs and hillside print are original vector drawings. Cover images identify editions and remain their publishers’ artwork. They were fetched once from Open Library’s ISBN endpoint and exported as local WebP images. [Open Library Covers API](https://openlibrary.org/dev/docs/api/covers)

| Cover | ISBN |
| --- | --- |
| Crime and Punishment | 9780140449136 |
| The 7 Habits of Highly Effective Teens | 9781476764665 |
| Atomic Habits | 9780735211292 |
| So Good They Can’t Ignore You | 9781455509126 |
| Deep Work | 9781455586691 |
| Steal Like an Artist | 9780761169253 |

The Garden mix combines the existing stream with a new CC0 bird recording. A 1.15 kHz low-pass filter softens the water; the birds occupy the upper midrange at a lower level. The mix fades at its loop boundary. The door latch is a short sine tone with a soft attack and downward pitch bend. Playback level is user adjustable. [Water recording](https://freesound.org/people/SamuelGremaud/sounds/437063/) · [Bird recording](https://freesound.org/people/WhisperingEarth/sounds/798842/)

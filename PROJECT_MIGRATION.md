# Hassan’s Digital Space — Project Handoff

- **Prepared:** 15 December 2026
- **Purpose:** Carry the product intent, design history, technical state, and collaboration preferences into a new Claude project/session.
- **Repository:** [HsHs-dev/personal-website](https://github.com/HsHs-dev/personal-website)
- **Public site:** [hshsdev.pages.dev](https://hshsdev.pages.dev)

> This document is a context handoff, not a command to reproduce every past idea. The latest direct decisions from Hassan take precedence. Links and visual references are sources to study, not designs to copy. When something is only a proposal, this document labels it as such.

> **Update (15 Dec 2026):** Work now happens on **`main`**. `codex/full-website` was fast-forwarded into `main`, old design-preview files were removed, and the Three.js doors are mounted on Home again. Where this document says `codex/full-website`, read `main`.

> **Update (23 Dec 2026):** This is history now, kept for the reasons behind the site. How the site is today is in [README.md](README.md) and [content/README.md](content/README.md). Since this was written: projects are changed in the back office (a record and Markdown for each in `content/projects`), garden notes are Markdown files in `content/garden` (no more `content/categories`, `content/posts`, or `npm run add -- project`, `category` and `post`), and there is a backend (the guest book, the letterbox and the back office, in `server/`). The design preview and its files (`src/design-preview`, `docs/design-frames`, `docs/DESIGN_SYSTEM.md`, `docs/DESIGN_PREVIEW.md`, `docs/DESIGN_RESET.md`, `scripts/export-design.mjs`) are gone from the project; git's history has them.

## Start here

1. Check `git status`, branches, and recent history. The repository contains more than one design generation.
2. Work from **`codex/full-website`** for the current full-site implementation. At inspection it was clean and at `2da15c4` (“Simplify the personal website”), tracking `origin/codex/full-website`. The local checkout was changed from `main` to this branch for this handoff.
3. Read this handoff, then [the December identity discovery brief](docs/design/IDENTITY_DISCOVERY.md) and [the design directory guide](docs/design/README.md). Open only the relevant pages of the larger design system for the task at hand.
4. Do the identity work before implementing another visual redesign. Show comparable visual proofs, get Hassan’s direction, then redesign the homepage. Revisit rooms one by one after the homepage direction is accepted.
5. Before each task, extract only the relevant design-system rules into that task. Hassan explicitly asked that this happen every time; the full design system is large.

## Source-of-truth order

When sources disagree, use this order:

1. Hassan’s latest direct instruction and answers in the active conversation.
2. The current code and content on `codex/full-website`.
3. `docs/design/IDENTITY_DISCOVERY.md` and its December 2026 studies for the current identity exploration.
4. Relevant checked-in implementation/design guides, with their dates and status respected.
5. `personal-website-design-vision.md` and the external `C:\Users\hasn2\Downloads\PROJECT_MIGRATION.md` as historical context. The external migration document is a November snapshot and contains superseded plans.

The original vision file is a brainstorm. Its loading screen, a different font and sound scheme in every room, and every visual flourish are not standing requirements. Likewise, the November `docs/DESIGN_SYSTEM.md` describes an earlier design generation. The November brand assets are real project artifacts, but Hassan has since said he dislikes the logo and wants to simplify the site. Do not treat that logo, palette, or composition as final approval.

## What this site is

Hassan’s Digital Space is meant to feel like entering Hassan’s world: visitors should find the parts of his life, work, taste, passions, stories, and plans that interest them. He wants to share it with friends, a partner, professional colleagues, recruiters, and anyone else who is curious. It must be personal and enjoyable to tend, while remaining clear and credible to someone who came for his work.

The four doors are Hassan’s original organizing idea: different entrances into different parts of one person. **Keep About, Work, Library, and Garden as the central paths.** The doors already exist in Three.js and are a creative asset, but their art direction is not final. Keep direct, readable room links available as well as the visual entrance.

The homepage should introduce the person and make the four destinations clear. New writing, course reflections, design discoveries, books, and other collected interests belong in the appropriate room—especially Garden—not in a crowded homepage feed. Keep the overall site simple, deliberate, and free of filler.

### What Hassan has told us about himself

- He has spent much of his day at his desk for roughly three years—learning, building, watching, and playing. His laptop and desk are the strongest personal visual reference so far.
- Items he described around the desk include a monitor, closed laptop, keyboard, mouse, sticky notes, pen, glasses, books, notebook, external drive, water bottle, wired headphones, cables, papers, and a patterned table cover. A desk photo was shared in conversation; it is not necessarily tracked in the repository. Ask Hassan to re-share it if it is unavailable.
- He wants to write about a course and how it could connect medicine and computer science; the expressive language of Mustafa Lotfi Al-Manfaluti in **النظرات**; and designers, illustrations, websites, fonts, and colors he discovers. These are intended as Garden material. Do not invent course details, medical credentials, quotations, or personal biography.
- Arabic content deserves typographic care equal to English. The site name stays English: **Hassan’s Digital Space**.
- His tone and actual personal copy belong to him. Do not invent a tagline, biography, availability statement, reading opinion, or personal claim and present it as fact.

### Professional and learning context from the earlier handoff

An earlier migration snapshot describes Hassan as pursuing frontend (and increasingly full-stack) work, with remote roles and freelance clients as goals. It lists familiarity with HTML, CSS, JavaScript, React, Tailwind, Motion, React Router, APIs, Vite, Vitest, Git/GitHub, Figma, and Cloudflare, while he continues learning TypeScript, Next.js, Supabase, and Zustand. This is a historical self-assessment, not a current public skills list; verify before publishing it. The site should welcome all visitors while making a credible route to Work easy to find.

Hassan wants to learn architecture and strong Git habits by doing. Explain the reason for structural choices, boundaries, trade-offs, branch workflow, and test results. He often works in Linux/zsh and Neovim; this repository is currently checked out on Windows, so give commands suitable to the environment in use.

The current full-site About source says, “I study medicine and computer science.” Keep that statement only if Hassan confirms it is still accurate and wants it public; the course/medicine-computing interest by itself should not be turned into a credential.

## Current art direction

### Confirmed by Hassan

- A small, warm, cozy home with the feeling of a countryside hut from a children’s story.
- Illustrated rooms, clickable objects, subtle depth, and realistically warm interior light.
- About may use a diary-like candor and environmental storytelling through objects.
- Work should be professional and direct, with Dieter Rams as a reference for clarity.
- Library should feel like a familiar, lived-in room; the atmosphere of Arnold’s bedroom in *Hey Arnold!* is a reference.
- Garden should carry the quiet, bittersweet feeling and water element Hassan associated with *Grave of the Fireflies*.
- Original vector illustration drawn in code or Figma. Use the desk as an observation source. Do not rely on AI-generated images or generic stock artwork.
- He chose **direction A, an open pen-loop gesture** inspired by a cable and handwriting, for further maker’s-mark refinement. That is a selected exploration direction, not final logo approval.
- He wants a symbolic, simple, professional mark. He previously called the current logo poor. The existing threshold/H mark is therefore not a settled identity.
- English wordmark; Arabic headings, titles, prose, and share-card specimens should be treated with equal care.

### Current recommendation to test, not an approved system

The latest discussion proposed **warm editorial still-life illustration**: a polished personal commonplace book organized around Hassan’s real desk. Use confident, hand-drawn vector lines; simplified but recognizable observed objects; matte color shapes; restrained local detail; careful composition and negative space. Let the Three.js doors share the illustrations’ palette, proportions, and warm lighting. Keep the interface typographic and calm so the art supports the content.

This is a strong candidate to explore, not a final user-approved art style. The name, logo, typography, colors, and homepage composition still need a visual proof and Hassan’s response. References such as *Diary of a Wimpy Kid*, BioShock, *Hey Arnold!*, Dieter Rams, and *Grave of the Fireflies* describe qualities or atmosphere; do not copy characters, franchise artwork, exact environments, or another creator’s signature style.

Hassan asked for a prompt based on this direction to use in Google Stitch. Stitch had previously produced generic results with poor font and color choices, so treat generated screens as rough material to critique, not an approved design. The prompt in chat contains explicit palette roles, typography candidates, room intent, and references; it is not a substitute for Hassan selecting a direction.

### Practical design rules from the latest direction

- Make one recognizable object or scene the focal point; preserve breathing room and clear type hierarchy.
- Use the user’s actual desk photo for observation, then draw original assets. Don’t turn private screen content or identifiable unrelated fabric characters into public artwork without discussion.
- Keep all four room labels discoverable, especially on a phone. Do not shrink controls just to force a full scene into the first viewport.
- Distinguish rooms through their subjects, materials, and lighting while keeping shared proportions, drawing rules, and typography.
- Keep project evidence and writing readable as ordinary HTML, not embedded in a canvas scene.
- Make interactions understandable without motion, audio, WebGL, or hover.
- Hassan likes tasteful animated SVGs on his GitHub and the small, considered interactions on Josh Comeau’s site. Use animation only where it explains state or adds a memorable response; respect reduced motion and keep static access intact.
- Give rooms useful, distinctive illustrations when they improve recognition. Do not fill empty spaces with generic banners or placeholder artwork.

## Room purposes and content

| Room | Purpose and atmosphere | Content rules |
| --- | --- | --- |
| **Home** | A warm, personal entry with the four doors and a brief introduction. | Keep it simple. Don’t move every interest or recent post onto the first screen. Give every door a text link too. |
| **About** | A candid account of Hassan’s life and personality. Objects may carry personal history; the desk is a meaningful anchor. | Use real details supplied by Hassan. The notebook can be a children’s notebook with a folding interaction, but its writing should remain a readable HTML document. Placeholder text must be clearly identified and replaced by Hassan. |
| **Work** | A straightforward showcase for visitors evaluating what Hassan can do. | Show real, working projects, source/live links, evidence, and honest project status. Keep claims specific. Organize work for quick scanning without making the page sterile. Recheck GitHub before treating the list as complete. |
| **Library** | A collected shelf of books, with a cozy, lived-in atmosphere and useful book records. | Prefer locally stored, correctly attributed covers. Keep original Arabic titles and authors. Personal ratings and opinions require Hassan’s actual notes. The A24 3D archive is an object-presentation reference, not a requirement to build a complex carousel. |
| **Garden** | A place for ideas and interests to grow: writing, finds, recipes, films, games, and learning. | Use meaningful categories only when there is real content. A short link plus the detail Hassan noticed can be a valid entry. Link related notes/books; don’t create empty categories or add search and tag clutter to a small collection. |
| **Contact** | A casual, personal way to reach Hassan. The earlier postcard idea can inform its design. | Use a natural heading and clear email/social links. Email: `officialhassansmail@gmail.com`. Align primary actions cleanly. Avoid stiff phrases such as “A note by the hallway table.” |
| **Colophon** | A useful public record of the actual identity and how the site is made. | Show the chosen palette as labeled, attractive swatches; real type roles and specimens; mark; spacing; controls; room colors; and relevant implementation details. Don’t leave it empty or describe a speculative system as final. |

Possible Garden topics Hassan has mentioned include medicine and computing, reading, design discoveries, recipes, films, and games. Existing categories on `codex/full-website` are **Making** and **Design**. Add or rename a category when an actual entry needs it; avoid category proliferation.

## Brand identity: what exists and what remains open

### Existing artifacts

The current `codex/full-website` branch has a November brand handoff and a December identity exploration:

- [`docs/design/README.md`](docs/design/README.md) — directory map and handoff.
- [`docs/design/BRAND.md`](docs/design/BRAND.md) and [`tokens.json`](docs/design/tokens.json) — earlier live identity and token set.
- [`docs/design/IDENTITY_DISCOVERY.md`](docs/design/IDENTITY_DISCOVERY.md) — current user decisions, desk analysis, visual tests, Figma boards, and work sequence.
- [`docs/design/studies/makers-mark/`](docs/design/studies/makers-mark/) — pen-loop/mark proofs and editable SVG studies.
- [`docs/design/studies/identity-foundations/`](docs/design/studies/identity-foundations/) — bilingual type and light/dark color proofs.
- [`docs/design/research/`](docs/design/research/) — type, color, editorial, Garden, reference, and handoff research.
- [`docs/design/assets/`](docs/design/assets/) — earlier logo and social exports. Treat as current artifacts to review, not necessarily approved final assets.

The Figma mark/type boards recorded in the discovery brief are:

- [Maker’s-mark and refinement board](https://www.figma.com/design/iCL6hwqjKY5TXJzODSKcAr/Hassans-Digital-Space-Makers-Mark-Studies?node-id=9-3)
- [Bilingual type and light/dark color board](https://www.figma.com/design/iCL6hwqjKY5TXJzODSKcAr/Hassans-Digital-Space-Makers-Mark-Studies?node-id=16-3)
- [Earlier house composition board](https://www.figma.com/design/Xhx6ynR93muwTvtXGSkz7s?node-id=17-2) — historical composition study, not the latest identity decision.

The Figmouse project is at `C:\Users\hasn2\Downloads\Figmouse`. Use its `docs/design` handoff as a reference for organizing brand masters, tokens, social exports, proofs, and usage instructions. Learn from its system and production discipline; do not copy the Figmouse artwork or product identity.

### Open identity decisions

- Final mark shape and wordmark lockup. Refine the selected pen loop and compare it with a name-only or simpler desk/threshold reduction. Test at 16, 32, and 96 px and in real browser/social contexts.
- Final light and dark palettes. A large saved swatch collection and multiple proofs exist; no final palette is approved.
- Final Latin/Arabic typography and exact font files/licenses.
- Final homepage composition and whether the desk illustration, doors, or a short personal sentence leads visually.
- Final link-card, avatar, banner, favicon, and room-illustration system.
- Whether sound returns. Earlier requests were for subtle door/button cues, no white noise, and gentle garden water/forest ambience. The simplified current brand guide removes sound controls. For now treat audio as optional and unresolved: nothing autoplaying, no sound on every control, and provide mute/keyboard/reduced-motion behavior if reintroduced.
- The site needs accessible dark mode, but its final dark composition is not approved. Evaluate both themes as complete designs, not just inverted colors.

## Colors and typography explored

The swatches below are **trials**, not approved brand tokens. The user also shared multiple color-board screenshots; a swatch appearing in one is not a commitment.

- A user-saved blue/green/earth set: `#263746`, `#466D7A`, `#7F9E9C`, `#B6BFA3`, `#D9D0B5`, `#8A653F`, `#B47A43`, `#D6A13F`.
- A paper/ink/blue/wood trial in [`docs/design/research/COLOR_STUDY.md`](docs/design/research/COLOR_STUDY.md): `#FDF6E3`, `#181818`, `#192882`, `#D3B68C`.
- A dark monitor/lamp trial: `#1F2223`, `#FDF6E3`, `#FFC627`.
- A cloth/equipment control: `#FAFAFA`, `#062626`, `#325F4B`, `#B97169`.
- The previous November identity used paper/ink, dark ocean, honey, and room-specific colors. It has useful accessibility research, but must not be mistaken for final approval.

Hassan’s font bookmarks include **Rubik, VT323, PP Neue Montreal Variable, Anton, Sriracha, Wotfard, Almarai, Space Mono, Karmina, Barlow Condensed, Bricolage Grotesque, Iosevka, Sarasa, and Lilita One**. Treat them as a shortlist, not requirements. Test actual English and Arabic text in the candidate files; check Arabic shaping, fallback, font licensing, paragraph readability, and card-size rendering. In the project research, Rubik, Almarai, and Noto Arabic families are among the Arabic-capable test candidates. Space Mono/VT323 and many display faces are Latin-oriented and should not silently substitute for Arabic. The latest Stitch prompt tested PP Neue Montreal first, but that is not a final font choice.

The published colophon should show the final, actually implemented system. Keep decorative illustration colors separate from semantic text/control colors; check contrast against real surfaces, including the dark theme and Three.js scene.

### Full palette archive from Hassan’s bookmarks

These groups were inspiration references only; none is a chosen identity palette. Preserve them for comparison if useful, but first test the smaller, more relevant sets above against real site content.

```text
#325F4B #192882 #B97169 #F1EDE3 #202321 #B7A18A #718078 #1F3D32
#FFF7EF #FF4C54 #002E5A #FFCB00
#DDDCDB #FD7B41 #EDBF9B #3C4044
#0474C4 #A8C4EC #5379AE #06457F #2C444C #262B40
#5C7E8F #A2A2A2 #D4DDE2 #FAFAFA
#5289AD #243C4C #ACBCBF #F4FCFB #698696
#F5EBDD #F2765E #315B8C #413333
#000000 #233D4D #FE7F2D #EAECF0
#FDEB9E #7AE2CF #077A7D #06202B
#263746 #466D7A #7F9E9C #B6BFA3 #D9D0B5 #8A653F #B47A43 #D6A13F
#17384D #32677A #65A0A5 #9DC3B5 #B9C66A #7FA83D #D8D0B4 #D88B4A
#3A3145 #5B4760 #806273 #B57A68 #D9906D #E5B878 #D4C2A3 #6F8D9B
#261E24 #56322B #874633 #B95732 #D87332 #ED9A32 #F5C34A #FFD96A
#101B2B #172942 #263A58 #3D5274 #566B8B #7488A6 #B08D73 #D28A5A
#00A6FBFF #0582CAFF #006494FF #003554FF #051923FF
#00111C #001523 #001A2C #002137 #00253E #002945 #002E4E #003356 #003A61 #00406C
```

Hassan also floated “Mint Honey” for light mode and “Ocean Gradient” for dark mode as possibilities, not decisions. The screenshots he supplied contain additional saved colors; treat them the same way.

## What to simplify or avoid

Hassan explicitly asked to remove slop and excess complexity. These are active product constraints:

- No site-wide search functionality.
- No footer; do not add one back without a clear user need.
- No generic, boring header icons. Prefer polished, simple text navigation and only distinctive icons where they help.
- No “room full of little clues” copy, repeated labels that restate the obvious, filler, inflated marketing language, or decorative meta text.
- No controls that look interactive but do nothing. No button sound on every action.
- No default rounded-card portfolio template, generic cottage doodle theme, random desk props, heavy paper-noise overlays, or a pile of competing visual styles.
- No forced loading screen, mandatory walkthrough, autoplay ambience/music, or unnecessary preferences panel.
- Avoid rebuilding interactions for their own sake. Every motion/control must help someone identify a room, read, or act.

Earlier wishes for custom door art, subtle door feedback, subtle garden water/forest ambience, tactile room buttons, a richer library shelf, and a well-made colophon remain useful ideas when they serve this simpler system. Ask if implementing one would reintroduce meaningful complexity.

Other earlier ideas are deferred unless Hassan brings them back: a Konami code with hints, a /now page, guestbook and visitor counter, palette export, and hidden retro rooms. They were part of earlier exploration; simplicity is the newer direction.

## Inspiration and research index

Use each reference for a specific lesson. These are not permission to reproduce their visual style or assets.

### Most relevant to the current identity

- [Maggie Appleton](https://maggieappleton.com/) and [her digital garden](https://maggieappleton.com/garden): elegant personal publishing, essays, notes, visual metaphors, and a site that holds many interests.
- [Bencuan](https://bencuan.me/), [his Garden](https://garden.bencuan.me/), and [colophon](https://bencuan.me/colophon/): cozy, lived-in personal web space and a public explanation of its system.
- [Josh Comeau](https://www.joshwcomeau.com/) and [Pixel-Perfect](https://www.joshwcomeau.com/css/pixel-perfection/): distinctive craft, purposeful motion/sound, and careful optical alignment.
- [Dqnamo Lab](https://www.dqnamo.com/lab): tactile micro-interactions; use a few, with restraint.
- [A24 by Ravi Klaassens](https://a24.raviklaassens.com/): physical-object browsing for a media collection.
- Figmouse at `C:\Users\hasn2\Downloads\Figmouse`: identity handoff, export purposes, and testing at final scale.
- [Dieter Rams / Vitsœ](https://www.vitsoe.com/gb/about/good-design): clarity, usefulness, and considered detail for Work.

### Other portfolio references Hassan collected

- [Bermawy](https://bermawy.com/) — straightforward personal site and papery material.
- [Elena Gonci](https://elenagonci.com/) — restrained professional navigation.
- [Curtis Designr](https://curtisdesignr.me/) — life story and work as a sequence.
- [Emotion Agency](https://emotion-agency.com/) — distinct feeling across pages.
- [Daniel Kiss](https://danielkiss.hu/) — modernist composition.
- [Red Barrels](https://redbarrelsgames.com/) — atmospheric motion and sound appropriate to its subject.
- [Mikes.cv](https://www.mikes.cv/) — concise creative presentation.
- [HuyML](https://huyml.co/) — carousel and loading ideas.
- [Abhay Singh](https://www.abhaysingh.in/) — simple image scaling.
- [Zainab Kabira](https://zainabkabira.com/) — expressive media interaction.
- [Okaydev](https://okaydev.co/) — direct, effective communication.
- [Robby Yeager](http://robbyyeager.com/) — operating-system-like interaction.
- [Pedro Belleza](https://www.pedrobelleza.com/) — time-based visual change.
- [Imsaud](https://www.imsaud.me/) — personal retro experience and playable interaction.
- [Nothing on Purpose](https://nothingonpurpose.com/) — paper feeling carried by objects and voice, not just a texture.
- [Dqnamo’s lab](https://www.dqnamo.com/lab) — authored components.
- [Web Design Lookbook](https://webdesignlookbook.webflow.io/) and [Awwwards portfolios](https://www.awwwards.com/websites/portfolio/) — discovery indexes, not style prescriptions.

### Design and learning bookmarks

- [Stanford d.school tools](https://dschool.stanford.edu/tools/design-thinking-bootleg), [IDEO/Acumen Design Kit](https://acumenacademy.org/course/design-kit-human-centered-design/), and [UX/UI roadmap](https://roadmap.uxuiopen.com/) for research and design methods.
- [Josh Comeau on pixel polish](https://www.joshwcomeau.com/css/pixel-perfection/), [Practical UI](https://www.practical-ui.com/), [Anthony Hobday’s visual rules](https://anthonyhobday.com/sideprojects/saferules/), and [Adham Dannaway’s UI tips](https://www.adhamdannaway.com/blog/ui-design/ui-design-tips) for hierarchy and polish.
- [Web.dev CSS](https://web.dev/learn/css), [CSS for JS developers](https://css-for-js.dev/), [Discover Three.js](https://discoverthreejs.com/book/introduction/), [Learn Medical Art](https://www.learnmedical.art/), and [Ctrl+Paint](https://www.ctrlpaint.com/) for specific implementation/illustration questions.
- For digital-garden concepts: [Maggie Appleton’s history and ethos](https://maggieappleton.com/garden-history), [Websites as Homes](https://jzhao.xyz/thoughts/websites-as-homes), and [Bencuan’s Garden guide](https://garden.bencuan.me/about/).
- Additional saved learning links: [Web Design Lookbook](https://webdesignlookbook.webflow.io/), [The Color Palette Studio](https://thecolorpalettestudio.com/), [Learn UI Design](https://www.learnui.design/), [Steve Schoger’s videos](https://www.youtube.com/@SteveSchoger/videos), [Scrimba UI Design Fundamentals](https://scrimba.com/intro-to-ui-design-fundamentals-c0q), [Whimsy by Josh Comeau](https://whimsy.joshwcomeau.com/), [Joy of React](https://www.joyofreact.com/), [Web Style Guide](https://webstyleguide.com/), [Design UMN](https://design.umn.edu/), and [Hack Design](https://hackdesign.org/lessons/).

The broad styles Hassan has browsed—hand-drawn, conceptual sketch, Bauhaus, Art Deco, retro, Y2K, synthwave, utilitarian, mid-century, mixed media, and others—are exploration vocabulary, not a request to combine them. Use only a style that makes the site’s own content clearer and more recognizably his.

Use primary/official sources for current software behavior, accessibility, licensing, and technical decisions. For design inspiration, identify the exact element or principle being borrowed and test whether it serves Hassan’s actual content.

## Projects and existing content on `codex/full-website`

### Current Work entries

The checked-in content currently includes:

1. **Memory Sequence** — React memory game with state-machine phases, live and source links.
2. **Gitlet** — CS61B Git-like version-control coursework.
3. **An x86-64 HTTP server** — Linux/assembly systems project.
4. **Full Stack Open: TypeScript applications** — ongoing coursework examples.
5. **Brutal Tomato** — published Pomodoro application.
6. **Frontend Mentor Challenges Gallery** — published responsive interface collection.
7. An additional **Open source** link in the page to a contribution to [Bro PR #12](https://github.com/oovaa/bro/pull/12).

There is also a GitHub workbench strip with additional public work: **RISC-V digit classifier**, **Hack assembler and VM translator**, **RISC-V processor**, **UART terminal**, **Phonebook**, **Pomocode**, **3D projection**, **Shader studies**, **DVD bounce**, and **Editor configuration**. A link points to all public repositories: [github.com/HsHs-dev](https://github.com/HsHs-dev). Re-fetch/review the public repositories before declaring the selection complete or writing new project claims. Don’t publish private information from any career audit.

### Existing contact links

The current implementation lists `officialhassansmail@gmail.com`, GitHub `HsHs-dev`, LinkedIn `hshsdev`, X `Hshs_dev`, and Instagram `hs.2k3`. These are existing code values, not proof that every profile should appear on the final site; confirm current handles/links and which networks Hassan wants to show.

### Current Library and Garden data

- Books: *Crime and Punishment*, *The 7 Habits of Highly Effective Teens*, *Atomic Habits*, *So Good They Can’t Ignore You*, *Deep Work*, *Steal Like an Artist*, and Arabic **النظرات** by **مصطفى لطفي المنفلوطي**. The real reading status/interpretation for each is Hassan’s to supply.
- Garden categories: **Making** and **Design**.
- Sample posts: “Four doors, one canvas” and “Colors that travel.” These currently explain the site’s implementation/design system; review their tone and public suitability with Hassan.

## Technical architecture and current implementation

### Current handoff baseline

At inspection, local `main` was clean at `4780ec3` and contained a minimal header plus the Three.js doors on Home. **Do not mistake that for the active full-site baseline.** `codex/full-website` is the user’s requested integration branch and contains the routed site, content tools, branding experiments, room pages, and simplification work. It was clean at `2da15c4` before this document was added.

There is one product/code mismatch to resolve: the current `codex/full-website` `src/App.tsx` Home renders a desk illustration and four text room links, but does not mount the Three.js door entrance. The reusable door components remain in `src/components/doors/` and the preview is separate. Hassan has reaffirmed that the four doors are his idea and should remain a central homepage experience. Treat this as unfinished integration/design work; don’t treat the current absence of doors as his decision to remove them. The new design should preserve direct links and make all four destinations discoverable on mobile.

The active branch has the site live on Cloudflare Pages according to its README. The documented convention is to merge/push completed work into `codex/full-website`, which deploys to `hshsdev.pages.dev`; keep `main` separate until Hassan says the site is ready to replace the current production version. Confirm the current Cloudflare production-branch setting before any deployment-related change.

### Stack on the active branch

- Node.js 24 and npm.
- Vite 8, React 19, strict TypeScript 6.
- Three.js for the door entrance.
- Plain CSS and semantic custom properties in the active full-site version; it does not require a UI framework.
- Static route rendering after build for page HTML, canonical/meta tags, Open Graph information, sitemap, and 404 output.
- Cloudflare Pages hosting, with locally bundled fonts/assets. Avoid adding a backend or service without a real requirement.

The **main branch** has Tailwind v4 wired into Vite, but the current full-site branch’s package manifest has removed it. Check the checked-out branch before assuming which styling system is present.

### Code map on `codex/full-website`

```text
src/App.tsx                     Route selection, theme, page metadata, app shell
src/site/                       Header, homepage, room pages, shared UI
src/components/doors/           Reusable Three.js doors and accessible controls
src/content/                    Content indexing, metadata, parsing, room catalogue
src/design-preview/             Separate visual/design preview; not the production page
content/books/                  One JSON record per book
content/projects/                One JSON record per project
content/categories/              One JSON record per Garden category
content/posts/                   One Markdown file per Garden entry
public/covers/                   Locally bundled book covers
public/project-images/           Project screenshots
scripts/content.mjs              Content authoring/check CLI
scripts/render-routes.mjs        Static HTML rendering after the Vite build
scripts/export-design.mjs        Exports the preview into the offline frame gallery
docs/design/                     Brand files, research, proofs, and export artwork
docs/design-frames/              Generated offline desktop/mobile image references
```

Production destinations include `/`, `/about`, `/work`, `/work/:slug`, `/library`, `/library/:slug`, `/garden`, `/garden/:slug`, `/garden/topics/:slug`, `/contact`, `/colophon`, `/accessibility`, and a 404 route. The custom `useRoute` implementation is used; don’t assume React Router is installed. The entry HTML is built as a static site and its page metadata is generated per route.

The doors are also documented in [`docs/DOOR_COMPONENTS.md`](docs/DOOR_COMPONENTS.md): one shared renderer; host-owned routing and transition result; HTML controls for keyboard/accessibility; day/night mood; reduced motion; graceful WebGL failure; optional callback sound; and a separate `/door-preview.html`. Preserve those contracts when changing the scene.

## Low-friction publishing pipeline

Use the existing content workflow rather than writing entries inside React components:

```sh
npm run add -- book 9780735211292
npm run add -- book "A Wizard of Earthsea" "Ursula K. Le Guin" "Fiction"
npm run add -- project https://github.com/HsHs-dev/gitlet
npm run add -- category "Medicine & computing"
npm run add -- post "A course that connects medicine and computing" making "A short summary of Hassan’s observation."
npm run content:check
```

The `add` command supports books, projects, Garden categories, and posts. A project can import basic information from GitHub; a book lookup checks Open Library and Google Books. Lookup is not guaranteed: for ISBN `9781527311121`, an earlier Open Library-only attempt failed. The active branch contains later recovery work and a manual path. If a lookup is incomplete, use the interactive/manual entry rather than inventing bibliographic facts. The checked-in Arabic record preserves the title and author and uses a locally saved cover.

See [`content/README.md`](content/README.md) for fields, manual usage, local cover/screenshot paths, ordering, preview, and publish workflow. New writing should be easy to add without custom illustration or layout changes. Validate the new entry, build the static routes, inspect it, and commit the record/assets together.

## Accessibility, SEO, performance, and testing

- Keep semantic HTML, a skip link, keyboard access, visible focus, direct routes, meaningful link labels, real text outside WebGL, responsive reflow, and minimum 44 px touch targets.
- Honor `prefers-reduced-motion`. Make transitions cancelable and preserve back/return navigation. WebGL failure must not remove access to rooms.
- Dark mode must be a fully designed accessible theme. Check actual foreground/background/control contrast and color changes in 3D scenes; a palette calculation alone is not enough.
- Keep language/direction code RTL-ready. Use logical CSS properties and test Arabic book titles, punctuation, mixed Latin/Arabic, line wrapping, title metadata, and share previews.
- No sound autoplay. If sound is brought back, use only a few subtle, licensed/credited cues, with a clear mute option and no sound attached to every button.
- Page-specific titles, descriptions, canonical URLs, Open Graph/Twitter previews, favicon variants, `robots.txt`, sitemap, and static HTML matter. Recheck social-preview crops and actual image files, not only meta tags.
- The November PageSpeed report had desktop 100 Performance, 92 Accessibility, 100 Best Practices, and 100 SEO; mobile was reported as similar. This is historical, not a current guarantee. Re-run after the new visual design is implemented. The old report also noted small touch targets; correct those as part of page testing.
- A Lighthouse “Agentic Browsing” score and `llms.txt`/ARD findings appeared in the old report. Treat these as low priority unless a current product/SEO requirement makes them relevant.
- The Three.js bundle exceeded Vite’s 500 kB advisory threshold in the documented build; monitor its impact after visual work.

Current project commands on `codex/full-website`:

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5175
npm run lint
npm test
npm run test:doors
npm run content:check
npm run build
npm run preview
```

The Playwright door suite uses installed Google Chrome and an isolated Vite server on port 5176. When testing a design, also inspect desktop and phone screenshots, keyboard-only operation, reduced motion, WebGL failure, browser Back, 320 px reflow, increased zoom, and actual built HTML. Don’t claim the design is tested based only on a successful type-check/build.

Hassan wants app testing included in the plan, and wants architecture and Git practices explained while collaborating. Use one focused task at a time, state what changed and why, and show test evidence. Explain the important boundary/decision in plain language. Ask Hassan before inventing personal copy or making an identity decision; keep moving on independent work where possible.

## Git, review, and release workflow

- Ongoing full-site work belongs on **`codex/full-website`**. Hassan explicitly asked for work to be merged/integrated there and pushed. Do not merge to `main` until he decides the site is ready for the public production branch.
- The user wants separate work to remain visible on the full-site branch while he continues to work manually. Preserve this branch/live-preview setup.
- Before editing: verify the branch, clean/dirty worktree, latest remote, and relevant commits. Keep commits scoped and explain their purpose. Never rewrite shared history.
- Check actual diffs, lint/build/tests appropriate to the change, and the deployed preview after push. Document any remaining unverified behavior.
- `docs/STORY.md` and `docs/JOURNEY.md` are local project journals and are intentionally gitignored. They exist in the local checkout; preserve and update them locally at meaningful milestones if useful, but do not force them into Git.
- No contributor guide or root `AGENTS.md` is present in the checked-in project. This handoff is the cross-session context.

## What to do next

### First: finish identity discovery visually

1. Review the actual `codex/full-website` screen, the December identity discovery doc, the existing Figma boards, and Figmouse’s handoff structure.
2. Use the desk and saved color images as source material where available. If missing, ask Hassan to attach them again rather than pretending to have inspected them.
3. Create a small set of genuinely distinct identity proofs using the **same content**: the pen-loop direction he chose, the English site name, a short real/safe sample, an Arabic sample, and the four room names. Compare color and type separately before combining them. Explore the latest editorial still-life recommendation as a candidate, not a foregone conclusion.
4. Show the mark at browser-tab, avatar, wordmark, and social-preview sizes; include light and dark, phone and desktop. Let Hassan choose based on which version feels like his and which he would actually share/use.
5. After a direction is selected, document the approved tokens, typography, logo masters, social assets, image rules, accessibility, and interaction language in `docs/design/`. Update the colophon only with the system actually used.

### Second: redesign and implement Home

Create a focused responsive entrance: clear identity, a short line Hassan approves, all four doors/room paths, useful header navigation, and no clutter. Keep the existing door component accessible and robust. Check how visitors understand the four destinations, including on mobile, with motion and sound off. Build only after the design direction is chosen; capture and compare real desktop/mobile browser output against the proof.

### Then: revisit rooms one at a time

Use real content supplied by Hassan. Start with the room that best validates the shared system; Work is useful for recruiter clarity, while About, Library, and Garden prove the identity can hold personal narrative, books, Arabic text, and unfinished writing. Do not redesign all rooms in one unreviewable pass.

## Useful document map

| Path | Status/use |
| --- | --- |
| `PROJECT_MIGRATION.md` | This handoff; current user intent, branch, architecture, and next steps. |
| `docs/design/IDENTITY_DISCOVERY.md` | Current December identity questions and selected pen-loop direction. |
| `docs/design/README.md` | Map of identity artifacts and Figma proofs. |
| `docs/design/BRAND.md` | Earlier public brand rules; review for current implementation, not final identity. |
| `docs/design/research/` | Reference atlas, color/type studies, Garden/editorial study, identity handoff audit. |
| `docs/DESIGN_SYSTEM.md` | Large November design system; historical basis and reusable accessibility/research notes. Extract only relevant current rules. |
| `docs/DESIGN_PREVIEW.md` | Design preview structure and interaction refinements. |
| `docs/DESIGN_RESET.md` | Earlier cottage composition study and its status. |
| `docs/DOOR_COMPONENTS.md` | Reusable Three.js entrance API and accessibility behavior. |
| `docs/design-frames/README.md` | Offline generated reference-frame gallery and measurements. |
| `content/README.md` | Low-friction add/edit/preview/publish workflow. |
| `personal-website-design-vision.md` | Hassan’s original visual brainstorm; read as background, not an up-to-date spec. |
| `docs/STORY.md`, `docs/JOURNEY.md` | Local, gitignored project narrative and learning record. |

## Summary for Claude

Hassan wants a personal digital space that feels unmistakably his and is still easy for anyone to navigate. Keep the four doors. Make the identity first. Use his desk, the objects around it, and the kinds of things he wants to write about as real source material. Treat the warm editorial still-life illustration direction as a candidate to prove. Simplify the interface, preserve accessibility and professional clarity, and do not invent his story. Work on `codex/full-website`, test the app, explain the architecture/Git choices, and push the finished work there while keeping `main` separate until Hassan says otherwise.

## Copy/paste kickoff for Claude

```text
Read PROJECT_MIGRATION.md completely, then inspect the current repository branch, worktree, recent history, and the actual homepage/door implementation. Use the source-of-truth order in the handoff; do not blindly follow old design docs or copy reference sites.

First report what is implemented, what conflicts with Hassan’s current decisions, and what remains open. Confirm the four-door homepage mismatch from the code. Do not start coding the redesign yet. Begin with visual identity: study the relevant Figma/brand proofs and Figmouse handoff, then create a few clearly distinct, comparable identity/homepage proofs using the same real content and the original desk as reference. Treat the warm editorial still-life direction and current palette/type as candidates. Let Hassan choose before locking the system or implementing it.

After approval, implement the homepage, compare desktop and mobile output in a real browser, and test accessibility and interactions. Then revisit rooms one at a time with real content. Teach me the architecture and Git reasoning as we go, keep each task focused, and show the actual diff and test results. Integrate/push full-site work to codex/full-website; keep main separate until I say the site is ready.
```

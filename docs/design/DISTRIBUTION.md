# Distribution

| Surface | Asset | Dimensions |
| --- | --- | --- |
| Browser tab | `public/favicon.ico` and PNGs, made by `scripts/icons.py` | 16 to 64 px in the ICO, 16 to 192 as PNG |
| Mobile | `public/apple-touch-icon.png` | 180 × 180 |
| Profile photo | [avatar](assets/social/avatar.png) | 400 × 400 |
| Profile banner | [banner](assets/social/profile-banner.png) | 1500 × 500 |
| Open Graph and X large card | [link card](assets/social/link-card.png) | 1200 × 630 |
| Square post | [square](assets/social/square.png) | 1080 × 1080 |
| Story | [story](assets/social/story.png) | 1080 × 1920 |

SVG masters sit beside the social PNGs. The public copy of the link card is under `public/brand`. Each static document includes its own share title and description. Canonical addresses and Open Graph URLs use the production domain. Cloudflare previews serve their own copy of the share image.

Regenerate the board, logo lockups, icons and social artwork from the repository root with `node docs/design/export-brand.mjs`. The exporter uses the project’s Playwright and installed Chrome. The same exporter writes the multi-size ICO. Mobile proofs capture the actual working menu at 390 px. Social accounts and the production deployment are managed separately.

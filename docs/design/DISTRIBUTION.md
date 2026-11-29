# Distribution

| Surface | Asset | Dimensions |
| --- | --- | --- |
| Browser tab | `public/favicon.svg`, PNG and multi-size ICO fallbacks | 16, 32 and 48 px in the ICO |
| Mobile | `public/apple-touch-icon.png` | 180 × 180 |
| Profile photo | [avatar](assets/social/avatar.png) | 400 × 400 |
| Profile banner | [banner](assets/social/profile-banner.png) | 1500 × 500 |
| Open Graph and X large card | [link card](assets/social/link-card.png) | 1200 × 630 |
| Square post | [square](assets/social/square.png) | 1080 × 1080 |
| Story | [story](assets/social/story.png) | 1080 × 1920 |

SVG masters sit beside the social PNGs. The public copy of the link card is under `public/brand`. Each static document includes its own share title and description. Cloudflare preview builds use the deployment origin for the card so it can be reviewed before release.

Regenerate the board, logo lockups, icons and social artwork from the repository root with `node docs/design/export-brand.mjs`. The exporter uses the project’s Playwright and installed Chrome. For a refreshed ICO, use Pillow to export the 512 px PNG at 16, 32 and 48 px. Mobile proofs capture the actual working menu at 390 px. Social accounts and the production deployment are managed separately.

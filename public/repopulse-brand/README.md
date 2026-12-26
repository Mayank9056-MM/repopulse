# RepoPulse brand assets

## Next.js setup
1. Copy this folder to `public/repopulse-brand/`.
2. Copy `favicon/favicon.ico`, `favicon/icon.svg` and `favicon/apple-touch-icon.png` (rename to `apple-icon.png`) into `app/`.
3. `npm i geist`, then use `GeistSans` from `geist/font/sans` and `GeistMono` from `geist/font/mono`.
4. Import `brand/tokens.css` in your global stylesheet.

```tsx
import Image from "next/image";

<Image src="/repopulse-brand/logo/repopulse-logo-dark.svg" alt="RepoPulse" width={160} height={36} style={{ height: "auto" }} />

<picture>
  <source media="(max-width: 768px)" srcSet="/repopulse-brand/hero/hero-mobile.webp" width={1080} height={1350} />
  <img src="/repopulse-brand/hero/hero-desktop.webp" alt="" width={1920} height={1080} />
</picture>
```
`repopulse-monochrome.svg` uses `currentColor`: inline it (for example with SVGR). Through `<img>` it renders black.

## Asset index
| File | Use | Size (px / viewBox) | Format |
|---|---|---|---|
| logo/repopulse-compact-dark.svg | Narrow or square spaces | 120 x 92 | SVG |
| logo/repopulse-compact-light.svg | Narrow or square spaces | 120 x 92 | SVG |
| logo/repopulse-icon-black.svg | Icon only | 48 x 48 | SVG |
| logo/repopulse-icon-emerald.svg | Icon only | 48 x 48 | SVG |
| logo/repopulse-icon-white.svg | Icon only | 48 x 48 | SVG |
| logo/repopulse-icon.svg | Icon only | 48 x 48 | SVG |
| logo/repopulse-icon@4x.png | Icon only | 192 x 192 | PNG |
| logo/repopulse-logo-dark.svg | Navigation on dark | 214 x 48 | SVG |
| logo/repopulse-logo-dark@4x.png | Navigation on dark | 856 x 192 | PNG |
| logo/repopulse-logo-light.svg | Navigation on light | 214 x 48 | SVG |
| logo/repopulse-logo-light@4x.png | Navigation on light | 856 x 192 | PNG |
| logo/repopulse-monochrome-black.svg | Single-colour use | 214 x 48 | SVG |
| logo/repopulse-monochrome-emerald.svg | Single-colour use | 214 x 48 | SVG |
| logo/repopulse-monochrome-white.svg | Single-colour use | 214 x 48 | SVG |
| logo/repopulse-monochrome.svg | Single-colour use | 214 x 48 | SVG |
| favicon/apple-touch-icon.png | Browser tab and app icons | 180 x 180 | PNG |
| favicon/favicon-16x16.png | Browser tab and app icons | 16 x 16 | PNG |
| favicon/favicon-32x32.png | Browser tab and app icons | 32 x 32 | PNG |
| favicon/favicon-48x48.png | Browser tab and app icons | 48 x 48 | PNG |
| favicon/favicon.ico | Browser tab and app icons | 16, 32, 48 | ICO |
| favicon/icon-512.png | Browser tab and app icons | 512 x 512 | PNG |
| favicon/icon.svg | Browser tab and app icons | 48 x 48 | SVG |
| hero/hero-desktop-transparent.svg | Landing hero, overlay on your own background | 1920 x 1080 | SVG |
| hero/hero-desktop-transparent.webp | Landing hero, overlay on your own background | 1920 x 1080 | WEBP |
| hero/hero-desktop.svg | Landing hero, desktop | 1920 x 1080 | SVG |
| hero/hero-desktop.webp | Landing hero, desktop | 1920 x 1080 | WEBP |
| hero/hero-mobile.svg | Landing hero, mobile | 1080 x 1350 | SVG |
| hero/hero-mobile.webp | Landing hero, mobile | 1080 x 1350 | WEBP |
| illustrations/activity-analytics.svg | Analytics section | 800 x 600 | SVG |
| illustrations/data-pipeline.svg | How it works | 1200 x 480 | SVG |
| illustrations/empty-repository.svg | No repositories yet | 480 x 360 | SVG |
| illustrations/no-activity.svg | Insufficient data | 480 x 360 | SVG |
| illustrations/repository-intelligence.svg | Feature section | 800 x 600 | SVG |
| illustrations/sync-error.svg | Sync failed | 480 x 360 | SVG |
| illustrations/sync-success.svg | Sync finished | 480 x 360 | SVG |
| brand/brand-guidelines.pdf | Design reference and tokens | 1920 x 1080 pages | PDF |
| brand/color-palette.png | Design reference and tokens | 1920 x 1080 | PNG |
| brand/tokens.css | Design reference and tokens | n/a | CSS |
| brand/typography-guide.pdf | Design reference and tokens | 1920 x 1080 pages | PDF |
| concepts/concept-a.svg | Logo exploration | 48 x 48 | SVG |
| concepts/concept-b.svg | Logo exploration | 48 x 48 | SVG |
| concepts/concept-c.svg | Logo exploration | 48 x 48 | SVG |
| concepts/concept-sheet.png | Logo exploration | 1600 x 600 | PNG |

## Canva
Folder: https://www.canva.com/folder/FAHe2CrUZ04

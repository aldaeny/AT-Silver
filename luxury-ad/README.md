# AT Silver — Elegance in Every Detail. · Luxury Film

A 30-second, 9:16 vertical luxury commercial for **AT Silver** built entirely in HTML, CSS and vanilla JavaScript (no framework, no build step) with deterministic time rendering (`window.__seek(t)`), and rendered to MP4 with Playwright + ffmpeg on GitHub Actions.

## Final output

| Spec | Value |
|---|---|
| Format | MP4 · H.264 High + AAC 256k · faststart |
| Aspect ratio | 9:16 vertical |
| Resolution | 2160 × 3840 (4K UHD) — 1080 × 1920 render supported with `RENDER_WIDTH=1080` |
| Frame rate | 30 fps |
| Duration | 30.0 s (900 frames) |
| Color | BT.709, warm cinematic grade |
| Audio | −14 LUFS master, soft cinematic score + delicate metallic SFX |

The film is assembled by `.github/workflows/render-luxury-ad.yml` and published as a workflow artifact and a download release (`at-silver-luxury-ad-4k.mp4`, `poster.jpg`, `contact-sheet.jpg`).

## Files

```
public/luxury-ad/
  index.html          the film page (open directly — Play/scrub preview player included)
  film.css            full art direction, 1080×1920 design canvas
  film.js             every scene is a pure function of time; window.__seek(t)
  assets/img/         original AT Silver product imagery + untouched logo
  assets/audio/       original soundtrack + SFX (AI-generated, free for commercial use)
  assets/fonts/       Cormorant Garamond (SIL Open Font License)
luxury-ad/
  render.mjs          frame-by-frame Chromium capture + ffmpeg mix/encode
  SHOTLIST.md         scene-by-scene shot list, transitions and sound cues
  timeline.json       single source of truth for timings, beats and cues
.github/workflows/render-luxury-ad.yml
```

## Preview

Open `/luxury-ad/index.html` on the site preview (or the published site). The page scales the 1080×1920 canvas to any screen, shows a Play / scrub bar and plays the soundtrack. `?render=1` hides the player and locks the canvas to the viewport (used by the renderer).

## Render

```bash
npm i playwright@1.49.1 --no-audit --no-fund
npx playwright install --with-deps chromium
RENDER_WIDTH=2160 node luxury-ad/render.mjs   # 2160×3840, ~900 frames
```

Push commits touching `public/luxury-ad/**` or `luxury-ad/**` to run the GitHub Actions workflow. A commit message containing `[preview]` renders 1080×1920; otherwise the 4K master is rendered. The workflow can also be run manually with `workflow_dispatch`.

## Brand & asset provenance

- **Logo:** `public/at-silver-logo.png` — the original AT Silver logo from the brand account, copied byte-for-byte to `assets/img/logo.png`. It is only placed inside a cream card or blended with `multiply` on cream; it is never redrawn, recolored, traced or cropped.
- **Product imagery:** all photos come from the brand's own @a.t.silver material already in this repository (`public/at-silver-hero.png`, `public/products/*` and `public/products/highlights/*`). No product is AI-generated, retouched or altered; crops are made only with CSS framing to remove duplicate in-photo watermarks where needed.
  - `hero.png` → `public/at-silver-hero.png`
  - `sapphire-velvet.jpg` → `public/products/necklace-24.jpg`
  - `butterfly-cream.webp` → `public/products/necklace-05.webp`
  - `butterfly-velvet.jpg` → `public/products/necklace-23.jpg`
  - `circle-velvet.jpg` → `public/products/necklace-22.jpg`
  - `baguette-macro.webp` → `public/products/necklace-13.webp`
  - `flower-velvet.webp` → `public/products/necklace-17.webp`
  - `oval-dark.webp` → `public/products/necklace-08.webp`
  - `earrings-sapphire.jpg` → `public/products/highlights/hl-earrings-08.jpg`
  - `ring-sapphire.jpg` → `public/products/highlights/hl-rings-14.jpg`
  - `bracelet-hand.jpg` → `public/products/highlights/hl-bracelets-14.jpg`
  - `set-velvet.jpg` → `public/products/highlights/hl-sets-06.jpg`
- **Palette:** Warm Cream `#F1E8D9`, Rich Chocolate Brown `#4A3026`, Deep Espresso `#241A16`, Soft Beige `#D8C4AD`, natural metallic silver. No neon colors.
- **Copy:** only the brand name and the supplied closing line: `AT Silver` / `Elegance in Every Detail.`
- **Soundtrack & SFX:** original AI-generated assets (Soundza, free for commercial use, no attribution required): 96 BPM 30 s instrumental score, soft silk whoosh, silver shimmer and single metallic glint.
- **Typeface:** Cormorant Garamond (Regular, Medium, Medium Italic), bundled locally under the SIL Open Font License.

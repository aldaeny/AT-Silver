# AT Silver — Elegance in Every Detail. · “Silver, Unframed”

A 30-second, 9:16 vertical luxury fashion film for **AT Silver**, built with HTML, CSS and vanilla JavaScript (no framework, no build step), deterministic time rendering (`window.__seek(t)`), and rendered to MP4 with Playwright + ffmpeg on GitHub Actions.

The direction replaces the usual dark-centred-jewelry-ad language with a **living fashion editorial**: a cream magazine cover that comes alive, full-bleed storm cuts, a 3D chrome ring portal, a torn-paper atelier collage, a rhythmic split-screen edit, and a bold printed-poster finale. Real AT Silver pieces are never redrawn or generated; the original logo stays untouched.

## Final output

| Spec | Value |
|---|---|
| Format | MP4 · H.264 High + AAC 256k · faststart |
| Aspect ratio | 9:16 vertical |
| Resolution | 2160 × 3840 (4K UHD) — 1080 × 1920 supported with `RENDER_WIDTH=1080` |
| Frame rate | 30 fps |
| Duration | 30.0 s (900 frames) |
| Color | BT.709, warm cinematic grade, film grain |
| Audio | −14 LUFS master: modern minimal 96 BPM score + paper/whoosh/impact/shimmer/glint accents |

Rendering is driven by `.github/workflows/render-luxury-ad.yml`. Each run publishes the MP4, poster and 12-frame contact sheet as workflow artifacts and as a download release.

## Direction — what changed in v2

- **Editorial system, not a slideshow of cards.** Oversized Bodoni Moda mastheads cut by the frame edge, outline numerals, vertical Archivo micro-labels, chocolate/cream blocks, and an original-logo seal that sits inside the composition instead of on a generic centred card.
- **Different rhythm for every scene.** Fast page slams, full-bleed storm cuts with flashes on the beat, chrome-ring product swaps on beats, paper clippings snapping onto an atelier board, hard rhythmic cuts in the edit, and a long 4-second poster hold with the closing line.
- **Distinct transitions.** Torn-paper sheet wipes, seamless match cut (round pendant → chrome portal), page swipe, hard-cut flashes, chrome strip sweeps — no repeated slow cross-dissolves.
- **Copy stays minimal:** `AT Silver`, `925`, `FINE SILVER` and the supplied line `Elegance in Every Detail.` only.

## Files

```
public/luxury-ad/
  index.html          the film page (preview player with Play / scrub / sound)
  film.css            art direction on a 1080×1920 canvas
  film.js             every scene is a pure function of time; window.__seek(t)
  assets/img/         original AT Silver product imagery + untouched logo
  assets/audio/       music-v2.wav + impact / paper / whoosh / shimmer / glint (AI-generated, commercial-free)
  assets/fonts/       Bodoni Moda + Archivo (SIL Open Font License)
luxury-ad/
  render.mjs          deterministic Chromium frame capture + ffmpeg audio mix + H.264 encode
  SHOTLIST.md         scene-by-scene shot list, transitions, sound cues
  timeline.json       timings, beats, cues
  review/             contact sheet + poster downloaded from the final 4K render
.github/workflows/render-luxury-ad.yml
```

## Preview & render

Open `/luxury-ad/index.html` on the site preview or published site. `?t=12.4&frame=1` renders one static frame without the player.

```bash
npm i playwright@1.49.1 --no-audit --no-fund
npx playwright install --with-deps chromium
RENDER_WIDTH=2160 node luxury-ad/render.mjs
```

Push commits touching `public/luxury-ad/**`, `luxury-ad/**` or the workflow. A commit message containing `[preview]` renders 1080×1920; otherwise the 4K master renders. `workflow_dispatch` accepts `2160` or `1080`.

## Asset provenance

- **Logo:** `public/at-silver-logo.png` copied byte-for-byte to `assets/img/logo.png`. It is displayed through `mix-blend-mode: multiply` on cream paper or inside a cream paper label; never redrawn, recoloured, traced or distorted.
- **Product photography (no AI-generated products):**
  - `hero.png` ← `public/at-silver-hero.png`
  - `butterfly-cream.webp` ← `public/products/necklace-05.webp`
  - `butterfly-velvet.jpg` ← `public/products/necklace-23.jpg`
  - `circle-velvet.jpg` ← `public/products/necklace-22.jpg`
  - `sapphire-velvet.jpg` ← `public/products/necklace-24.jpg`
  - `earrings-sapphire.jpg` ← `public/products/highlights/hl-earrings-08.jpg`
  - `ring-sapphire.jpg` ← `public/products/highlights/hl-rings-14.jpg`
  Products are framed only with CSS (`object-position` / transform crops) to remove repeated in-photo watermarks where needed; the pieces themselves are unchanged.
- **Palette:** Warm Cream `#F1E8D9`, Rich Chocolate Brown `#4A3026`, Deep Espresso `#241A16`, Soft Beige `#D8C4AD`, natural metallic silver, plus the blue stones already present in the original photos.
- **Soundtrack & SFX:** original AI-generated assets (Soundza Stable Audio 3, free for commercial use, no attribution required): 30 s minimal electronic fashion score at 96 BPM, soft sub impact, glossy magazine-page slap, silk whoosh, silver shimmer, single metallic glint.
- **Typefaces:** Bodoni Moda (Regular, Bold, Black, Italic, Black Italic) and Archivo (SemiBold, Bold), bundled locally under the SIL Open Font License.

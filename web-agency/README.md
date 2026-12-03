# Kritsite Studio — web agency site

A standalone, dark editorial agency site with scroll-driven animation. Plain HTML/CSS/JS, no build step.
three.js (MIT) is vendored in `vendor/`.

## Run locally

Serve the folder over HTTP (ES modules don't load from `file://`):

    npx serve web-agency      # or: python3 -m http.server -d web-agency

## What scrolls

- **Dive (hero):** a WebGL tunnel of website screens. Scrolling flies the camera down it; scroll speed spins
  the rings (and reverses when you scroll up). Captions fade in at set points.
- **Particle logo:** at the bottom of the tunnel the particles assemble into a "K". Hover scatters them, drag spins it.
- **Services:** bento cards; icons are made of dots that fly into place when the card enters view and scatter under the cursor.
- **Selected work:** a pinned section. Project cards tilt in 3D, swap as you scroll, and the ruler index tracks the active one.
- **Testimonials:** drag/arrow carousel with a custom "Drag" cursor. (The quotes are sample copy — replace before publishing.)
- **Contact + footer:** spotlit stage and a wordmark that rises into view.

Respects `prefers-reduced-motion`.

## Customise

- Brand name/copy: `index.html`
- Projects in the work section: `PROJECTS` in `main.js` (mockups are CSS, styled by `.m-*` in `styles.css`)
- Tunnel screen designs: `PALETTES` / `WORDS` in `main.js`
- Logo letter: `sampleGlyph()` in `main.js`

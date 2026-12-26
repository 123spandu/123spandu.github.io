# Spandana N — Portfolio

Personal portfolio for **Spandana N**, Software Engineer & Full-Stack AI Engineer.

**Live:** https://123spandu.github.io

## Highlights
- **3D hero**: a colourful Three.js network graph with flowing data pulses that reacts to the mouse and to scroll.
- **Smooth scrolling** with Lenis, and **scroll-driven animation** with GSAP ScrollTrigger: split-text reveals, counters, GPA rings, an experience pipeline and an education roadmap that draw as you scroll, and a pinned horizontal project gallery.
- **Interactive UI**: custom cursor, magnetic buttons, 3D tilt cards with glare, spotlight bento cards, a filterable logo skills grid, a framed certificate & résumé viewer and a text-scramble role ticker.
- **Responsive & accessible**: works on mobile, respects `prefers-reduced-motion`, and still shows all content if the CDNs or WebGL fail.
- **No build step**: plain HTML, CSS and JS, so it deploys to GitHub Pages as is.

## Structure
```
index.html          markup & content
css/style.css       design system, layout, animations
js/main.js          interactions & scroll animations
js/hero3d.js        Three.js hero scene (ES module)
assets/             résumé, certificates, logos & tech icons
```

## Run locally
```bash
python -m http.server 8000   # then open http://localhost:8000
```

## Edit content
All text lives in `index.html`. Skills are in `js/main.js` (search for `const SKILLS`) certificate documents under `const CERTS`, and the certifications vault under `const CREDS`. Colours are CSS variables at the top of `css/style.css`.

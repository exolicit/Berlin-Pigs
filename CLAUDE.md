# CLAUDE.md

## Project Overview

**Berlin-Pigs** is a product landing page for selling a Berlin Wimmelbild (a detailed, hand-drawn illustration poster of Berlin). The site is in German.

- **Owner:** exolicit
- **Repository:** [exolicit/Berlin-Pigs](https://github.com/exolicit/Berlin-Pigs)
- **Default branch:** main

## Tech Stack

- **Pure HTML / CSS / JavaScript** — no frameworks, no build step
- **Google Fonts** — DM Sans (headings) + Inter (body)
- **Deployment:** Static site, ready for GitHub Pages or any static host

## Repository Structure

```
Berlin-Pigs/
├── index.html            # Main landing page (single-page, all sections)
├── impressum.html        # Legal: Impressum (required by German law)
├── datenschutz.html      # Legal: Datenschutzerklärung (privacy policy)
├── css/
│   └── style.css         # All styles, responsive design, design tokens
├── js/
│   └── main.js           # Minimal JS: mobile nav, sticky header, scroll animations
├── images/               # Product images (placeholders for now)
└── CLAUDE.md             # This file
```

## Page Sections (index.html)

1. **Header/Nav** — Sticky navigation with mobile hamburger menu
2. **Hero** — Full-height product showcase with CTA
3. **Produkt** — Three feature cards (handgezeichnet, echtes Berlin, immer Neues)
4. **Details** — Image gallery + product specs (format, paper, print, packaging)
5. **Preise** — Two pricing cards (Poster / Poster + Rahmen) with trust signals
6. **Über uns** — About the project/artist
7. **Footer** — Links, legal pages, contact

## Development Workflow

### No Build Step

Open `index.html` directly in a browser or use any local server:

```bash
# Python
python3 -m http.server 8000

# Node (if npx available)
npx serve .
```

### Branch Conventions

- **main** — production-ready code
- Feature branches: `feature/...`, `fix/...`

### Commit Messages

- Imperative mood (e.g., "Add pricing section", "Fix mobile nav")
- Keep concise

## Code Conventions

### HTML
- Semantic HTML5 elements (`<header>`, `<section>`, `<footer>`, `<nav>`)
- BEM-style class naming: `block__element--modifier` (e.g., `preise__card--featured`)
- German content, `lang="de"` on `<html>`

### CSS
- CSS custom properties (design tokens) in `:root` — colors, fonts, spacing, shadows
- Mobile-first responsive design with `min-width` media queries
- Breakpoints: 768px (mobile → tablet), 1024px (tablet → desktop)
- No CSS preprocessor — plain CSS

### JavaScript
- Vanilla JS only, no libraries
- IIFE pattern to avoid global scope pollution
- Keep JS minimal — CSS handles most visual effects

## Images

Currently using placeholder `<div>` elements. Replace with real images:

- **Hero image:** Main Wimmelbild preview (recommended: 1600px wide, WebP + JPG fallback)
- **Detail images:** Cropped close-ups of interesting Wimmelbild sections
- **About image:** Artist/team photo
- Use `<picture>` + `srcset` for responsive images when real assets are added
- Use `loading="lazy"` for below-the-fold images

## Legal (German Requirements)

- **Impressum** (`impressum.html`) — Placeholder fields marked with `[brackets]`, must be filled with real data
- **Datenschutz** (`datenschutz.html`) — Covers hosting, server logs, Google Fonts; extend if adding analytics or payment

## Payment Integration

Buy buttons currently link to `#`. Options for integration:
- Stripe Payment Links (simplest)
- Gumroad / Etsy listing
- No need for a full cart system — this is a single-product site

## Testing

No test framework. Manual testing:
- Check all sections render correctly on mobile (375px), tablet (768px), desktop (1200px+)
- Verify smooth scrolling and mobile nav toggle
- Check legal page links work

## Notes for AI Assistants

- Always read this file at the start of a session
- This is a static site — do not introduce build tools or frameworks unless explicitly requested
- Prefer editing existing files over creating new ones
- Keep the design consistent with the existing CSS custom properties
- German language throughout — all user-facing text in German
- BEM naming for new CSS classes
- Update this file when significant changes are made

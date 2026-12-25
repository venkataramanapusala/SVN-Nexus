# SVN Nexus Private Limited — Company Website

A modern, fully responsive business website for **SVN Nexus Private Limited**, a web development agency building fast, SEO-ready websites, e-commerce stores and redesigns.

---

## 🚀 How to Run Locally

### Option 1 — Open Directly (Quickest)
1. Navigate to the `SVN_Nexus` folder in File Explorer.
2. Double-click **`index.html`** to open it in your default browser.

### Option 2 — VS Code Live Server (Recommended)
1. Open the `SVN_Nexus` folder in **Visual Studio Code**.
2. Install the **Live Server** extension (by Ritwick Dey) from the Extensions panel.
3. Right-click `index.html` → **"Open with Live Server"**.
4. The site will open at `http://127.0.0.1:5500` with auto-refresh on save.

### Option 3 — Python Local Server
Open a terminal in the project folder and run:
```bash
# Python 3
python -m http.server 8080
```
Then visit `http://localhost:8080` in your browser.

### Option 4 — Node.js (npx serve)
```bash
npx serve .
```

---

## ✨ What's in the site

A single-page, conversion-focused agency site in plain HTML, CSS and vanilla JS (no build step).

| Section | Purpose |
|---|---|
| Sticky header | Logo, 4 links (Services, Work, Process, Reviews), "Book a Free Strategy Call" |
| Hero | Outcome-led headline, primary CTA, 3D device render (`assets/hero-3d-devices.webp`) |
| Trust bar | Tech stack, delivery commitments, industries served |
| 3D preview | Visitor enters their web address and sees its first screen rebuilt in 3D (`assets/makeover.js`, `assets/makeover-stage.js`, `makeover-api.js`). Link straight to one with `/?site=example.com#makeover` |
| Services | 4 benefit-led cards; each CTA pre-selects the project type in the form |
| Sample work | Concept builds by industry: challenge, approach, goal |
| Process | 4-step timeline plus guarantees |
| FAQ | Six common questions, with FAQPage structured data |
| Contact | Closing CTA, 4-field form with validation, WhatsApp and email |

**SEO & performance:** semantic HTML5 with one `<h1>`, full meta + Open Graph + Twitter tags, canonical URL, JSON-LD (`Organization`, `ProfessionalService`, `WebSite`, `WebPage`), `robots.txt`, `sitemap.xml`, inline SVG icons (no icon font), lazy-loaded images with fixed dimensions, reduced-motion support, cache headers in `server.js`.

**Adding real clients later:** see [`ADDING-REAL-CLIENTS.md`](ADDING-REAL-CLIENTS.md).

---

## 🎨 Design tokens

| Token | Hex | Usage |
|---|---|---|
| Ink | `#0B1220` | Headings, hero, closing CTA |
| Background | `#FAFAF8` | Page background |
| Accent (indigo) | `#4F46E5` | Buttons, links |
| Success | `#047857` | Result metrics, checkmarks |

Fonts: Plus Jakarta Sans (headings) and Inter (body) from Google Fonts.

---

## 📦 Files

```
index.html     Markup, SEO head, JSON-LD
style.css      Design system and all styles
script.js      Header, mobile menu, scroll reveal, form validation and delivery
server.js      Static server for Azure App Service
makeover-api.js  Reads a visitor's web page for the 3D preview (/api/makeover)
assets/        Favicon, logo, OG image, case study images
robots.txt, sitemap.xml
```

---

© 2026 SVN Nexus Private Limited. All rights reserved.

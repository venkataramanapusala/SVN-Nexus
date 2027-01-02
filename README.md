# SVN Nexus Private Limited — Company Website

A modern, fully responsive business website for **SVN Nexus Private Limited**, a web development agency building fast, SEO-ready websites, e-commerce stores and redesigns.

---

## 🚀 How to Run Locally

```bash
npm install    # first time only
npm start      # then open http://localhost:8080
```
The pages are put together by `render.js`, so opening `index.html` directly shows unfilled `{{...}}` markers.

## 🔧 Settings: `site-config.json`

Everything in this file is public on the site. A section whose values are empty stays hidden. Changes go live with the next deploy.

| Setting | What it does |
|---|---|
| `web3formsKey` | Enquiries and website-check requests are emailed to the address the key belongs to (get one at web3forms.com). While empty, the forms open WhatsApp with the enquiry written out. |
| `ga4Id` | Google Analytics 4 ID (`G-...`). Turns on visit counts and the events `generate_lead`, `lead_to_whatsapp`, `lead_failed`, `trial_click`, `whatsapp_click`, `call_click`, `email_click`, `cta_click`, `makeover_shown`. |
| `searchConsoleToken` | The `content` value of Google Search Console's HTML tag. |
| `packages[].startingFrom` | Price in rupees, e.g. `25000`. While `null`, the card says "Fixed quote in 48 hours". |
| `clientStories` | `{ client, quote, person, role, result, image, url }`. Shown once a story has a quote or a result. Use the client's real words, with permission. |
| `address`, `googleBusinessProfileUrl` | Footer and local business data for Google. |
| `trial.mode` | `auto` asks the NexusAI API every 5 minutes if the free trial is open and switches every trial button by itself. While closed, they open WhatsApp and ask for a demo. `on` and `off` force it. |
| `chat.mode` | `preview`: the chat assistant shows only after opening the site with `?chat=preview`. `on` shows it to everyone, `off` removes it. |
| `chat.model`, `chat.repliesPerDay` | The Claude model that answers, and the most answers per day for all visitors together. |

If `trial.url` changes, make `assets/trial-qr.svg` again (it holds that address plus `?utm_source=svnnexus.com&utm_medium=qr`).

## 💬 Chat assistant

Answers questions about SVN Nexus only, and politely declines everything else.

- **What it knows:** `chat-knowledge.md`, plus packages, prices and trial status from `site-config.json`. Edit that file to change an answer.
- **Turning it on:** add `ANTHROPIC_API_KEY` in Azure Portal > App Services > svnnexus > Settings > Environment variables. Never put the key in this repository. Without it the chat does not appear.
- **Limits:** 20 questions per visitor in 10 minutes, 60 a day, 20 per conversation (`chat-api.js`), and `chat.repliesPerDay` overall. Set a monthly spend limit in the Claude Console as well.
- **Prices:** a reply naming an amount that is not in our facts is replaced before the visitor sees it.
- **Leads:** the form in the chat is sent like the other forms (Web3Forms, or WhatsApp while there is no key).
- **Tests:** `npm test` checks limits and safeguards. `ANTHROPIC_API_KEY=... node tests/chat-answers.js` asks the real assistant 20 on-topic, off-topic and trick questions; run it after changing the rules, the facts or the model.

## 📄 Adding a page

Create `pages/my-page.html`, starting with the same JSON comment as the other pages. It is served at `/my-page`, wrapped in `pages/_layout.html`, and added to the sitemap. Guides go in `pages/guides/` with `"kind": "guide"`.

---

## ✨ What's in the site

The home page plus service pages and guides, in plain HTML, CSS and vanilla JS (no build step).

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
| Free trial | NexusAI trial: buttons, QR code, phone bar |
| Website check | Two-field form for people who already have a site |
| Pricing | Packages from `site-config.json` |
| Contact | Closing CTA, form with validation, WhatsApp and email |

**SEO & performance:** semantic HTML5 with one `<h1>`, full meta + Open Graph + Twitter tags, canonical URL, JSON-LD (`Organization`, `ProfessionalService`, `WebSite`, `WebPage`), `robots.txt`, generated `/sitemap.xml`, inline SVG icons (no icon font), lazy-loaded images with fixed dimensions, reduced-motion support, cache headers in `server.js`.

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
index.html     Home page
pages/         All other pages, and the shared parts (_header, _footer, _contact...)
render.js      Fills the pages in, builds the sitemap, checks if the free trial is open
site-config.json  Keys, prices, client stories, address
style.css      Design system and all styles
script.js      Header, mobile menu, scroll reveal, form validation and delivery
server.js      Static server for Azure App Service
chat-api.js    The chat assistant's rules, limits and calls to Claude (/api/chat)
chat-knowledge.md  What the assistant knows
makeover-api.js  Reads a visitor's web page for the 3D preview (/api/makeover)
assets/        Favicon, logo, OG image, case study images
robots.txt
```

---

© 2026 SVN Nexus Private Limited. All rights reserved.

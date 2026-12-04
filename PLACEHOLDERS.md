# Go-live checklist: placeholders to replace

Search the repo for `PLACEHOLDER` to find every spot. Nothing below should go live with invented content: case studies, reviews, logos and metrics must be real and, where they name a client, used with permission.

## Must replace before launch
| What | Where |
|---|---|
| Live domain (canonical, `og:url`, `og:image`, JSON-LD `@id`/`url`) — currently `https://www.svnnexus.com/` | `index.html` `<head>`, `robots.txt`, `sitemap.xml` |
| Client logos (5) | `index.html` → Trust bar (`.logo-row`) |
| Metrics: 95+ PageSpeed, 50+ projects, 2.1× enquiries, 98% on time | `index.html` → Trust bar (`.metrics`) |
| Review rating (4.9/5) and review count, plus link to Google/Clutch reviews | `index.html` → `.rating-badge` |
| Three case studies: client name, industry, problem, solution, result, screenshot | `index.html` → `#work`; images in `assets/work/` (1200×750) |
| Three testimonials: quote, name, role, company (optional photo) | `index.html` → `#reviews` |
| Street address and PIN code | `index.html` footer + JSON-LD `address` |
| Social profile URLs (LinkedIn, Instagram, GitHub) | `index.html` footer + JSON-LD `sameAs` |
| Privacy Policy and Terms pages (`/privacy`, `/terms`) | footer links |

## Confirm
- WhatsApp number `916300966077` in both `wa.me` links (CTA section and floating button).
- Guarantees: fixed price, on-time delivery, you own everything, 30 days post-launch support, proposal in 48 hours.
- Optional: a Calendly/Cal.com link for the "Book a Free Strategy Call" buttons (currently they scroll to the form).

## Contact form delivery
The form currently opens the visitor's email app with the enquiry pre-filled, addressed to `svnnexussolutions@gmail.com`.
For one-click submissions, create a free endpoint at Formspree or Web3Forms and paste its URL into `data-endpoint=""` on `<form id="contactForm">`. The script then POSTs JSON and shows an inline success message.

## After launch
1. Validate structured data: https://search.google.com/test/rich-results and https://validator.schema.org/
2. Check the social preview: https://www.opengraph.xyz/
3. Submit `sitemap.xml` in Google Search Console.
4. Run PageSpeed Insights on mobile.

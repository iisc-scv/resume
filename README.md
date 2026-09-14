# Subhash Chandra — Academic Portfolio

A static, accessible academic portfolio for GitHub Pages. Plain HTML, CSS, and vanilla JavaScript; no build step, package installation, or external runtime dependencies.

## Preview locally

From this repository, run:

```bash
python3 -m http.server 8000
```

Visit **http://localhost:8000**. Use **Ctrl+Shift+R** after edits to refresh cached styles. Stop the server with **Ctrl+C**. To check mobile layouts, use your browser's responsive device mode.

Work is on `professional-redesign` for local review. Do not push or merge to `master` until the redesign is approved.

## Files

- `index.html`: Ph.D. profile, biography, five selected research projects, all 16 earlier projects, experience, education, leadership, earlier mentors, documents, and contact links.
- `gallary.html`: all 18 original gallery photographs; original page URL preserved.
- `css/style.css`: shared white, charcoal, and crimson design, responsive layouts, keyboard focus styles, and print styles.
- `img/favicon.svg`: local initials favicon.
- `js/site.js`: responsive navigation and opening directly linked project archives. Core content and expandable archives also work without JavaScript.
- `document/Subhash-Chandra-Resume.pdf`: updated résumé supplied as “Subhash Chandra Resume Ford.pdf” on September 13, 2026. Older résumé/CV PDFs were removed; current and historical page links use the replacement.
- `document/`, `img/`, and older CSS/vendor assets are retained.

## Content maintenance

Edit content directly in HTML. Current projects have explicit research statuses; none are listed as accepted publications. Earlier projects, roles, education, and mentors are expanded by default in keyboard-accessible sections. Original project descriptions and biography details are retained; `original-portfolio.html` preserves the full pre-redesign page as a historical record linked from the documents section. New links should point only to actual project resources. Replace the résumé PDF at the same path when an updated document is available. The profile uses initials because the reviewed portraits were not suitable for the requested professional presentation.

## Review checklist

Check navigation at desktop and phone widths, open the earlier-project and experience sections, test the mobile menu and Escape key, and download the résumé. Confirm Ph.D. dates (Fall 2026–Present), M.S. dates (January 2024–May 2026), graduation (May 16, 2026), and GPA (3.89/4.00).

GitHub Pages can serve the root `index.html` directly when publishing is later authorized.

## Contact form

The public page uses a contact form instead of displaying the receiving email address. Delivery is **not configured yet**. Create a form in the receiving account at Formspree, verify the recipient there, and set `window.PORTFOLIO_CONTACT_ENDPOINT` in `js/contact-config.js` to its `https://formspree.io/f/…` endpoint. Do not put an email address, password, or API secret in this file. Setup reference: https://help.formspree.io/articles/building-your-form/building-an-html-form

Until an endpoint is configured, Send is disabled and visitors are directed to LinkedIn. The form requires JavaScript, uses native field validation, prevents duplicate in-flight submissions, and retains the message on errors. Success means the service accepted the submission; inbox delivery must be verified after configuration. Form submissions are processed by Formspree, as disclosed alongside the enabled form. Confirm spam protection and the receiving address in the provider dashboard before publishing.

Downloaded résumé content is independent of the contact form and may include contact details. Removing an address from HTML does not redact those documents or previously published Git history.

## Visual and editorial updates

The palette uses Oklahoma Crimson (`#841617`), white, and neutral grays, informed by OU’s digital color guidelines: https://www.ou.edu/brand/creative-platform/design-system/colors. The subtle paper texture and layered edges remain; this personal portfolio does not claim to be an official OU site. The About and Research Interests cards use equal-width columns on desktop and stack on smaller screens.

The main page has been edited for clarity and consistent professional phrasing, retaining all 16 earlier project entries, links, roles, education, and mentors. The unverified historical $200 million ACAVS figure remains in the archive website only. It is omitted from the current biography pending confirmation. The inherited mismatched supervisor email was removed; the supervisor’s institutional profile link is retained. The original portfolio remains available for historical reference.

The historical portfolio’s résumé/CV links now lead to the current résumé; its other content is retained.

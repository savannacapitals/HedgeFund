# Savanna Capitals — Homepage Redesign (Phase 1)

This package contains a homepage-only redesign for the `savannacapitals/HedgeFund` Next.js repository.

## Files
- `src/app/page.tsx` — replacement homepage structure and content
- `src/app/homepage.module.css` — scoped styles for the new homepage

## Apply
1. Create a backup or Git branch before changing files.
2. Replace `src/app/page.tsx` with the supplied file.
3. Add `src/app/homepage.module.css`.
4. Run `npm run build` and resolve any environment-dependent build requirements.
5. Review the homepage on desktop and mobile before merging.

## Scope and safeguards
- Existing routes and shared navigation/footer are not modified.
- Existing promotion banner integration is retained.
- The page does not invent assets under management, returns, client counts, awards or regulatory approvals.
- The investor-relations CTA points to the existing `/investments/investor-relations` route.
- Investment-related wording remains informational and does not present a proposed product as an available public offer.
- Styles are scoped to the homepage through a CSS module.

## Founder finance (used by the Android app)

`GET /api/founder/access` and `GET /api/founder/finance` return the company's recorded sales, fees charged and published
fund values. Set `FOUNDER_EMAIL` (server only, never `NEXT_PUBLIC_`) to the one account allowed to read them. That account
must also be an administrator and have passed two-step sign-in. Without `FOUNDER_EMAIL` nobody has access.

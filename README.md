# Tboss Photography website

The public website, client galleries and studio admin for Tboss Photography, Ibadan.
Built with Next.js, hosted on Hostinger (Node.js web app) and deployed from this GitHub repository.

## What's in it

- **Public site:** Home, Work (Portraits / Events / Heritage pages), Journal and stories, Preserving Legacy (elder nominations), About, Contact, privacy page.
- **Client galleries** (`/g/<slug>?k=<key>`): view with the private link; Google sign-in to heart, select and download. Unedited and Edited folders, package limit with an Extra selection, pop-up when the package is full.
- **Studio admin** (`/admin`): dashboard, clients, enquiries, Legacy nominations, orders, invoices (`/invoice/<token>`), payments, bookings with client confirmation (`/confirm/<token>`), calendar, galleries, Work posts with optional AI-written Journal article, Journal editor, Pages & design editor, email wording, Analytics, team roles, settings.

## Where to change things

- Studio details (phone, email, address): `lib/site.ts`
- Website text, photos, FAQs, Journal, Preserving Legacy page and emails: in the admin (Website section). `lib/content.ts` and `lib/siteContent.ts` only hold the starting defaults.
- Colours and spacing: `app/globals.css`
- Business rules (invoice totals, package and extra picks, who may open a gallery): `lib/rules.ts`, covered by `npm test`.

## Hostinger settings

- Build command `npm run build`, start command `npm start`, Node.js 20 or newer.
- Environment variables: see `.env.example`. Add them in Hostinger, never in GitHub.
- Owners: Google accounts listed in `ADMIN_EMAILS`. Others are invited in Team (Full access, Editor, Assistant, Bookkeeper).
- Database tables are created automatically on first use.
- Scheduled job (hPanel → Advanced → Cron Jobs), once a day or every hour:
  `curl -s "https://tbossphotography.com/api/cron/daily?key=YOUR_CRON_SECRET"`
  It sends day-before reminders (from 8 AM Lagos time), hands in client selections that were hearted but never sent (after a quiet day or the choose-by date), and clears visit records older than 13 months.

## Email (Resend)

- `RESEND_API_KEY` and `EMAIL_FROM` (`Tboss Photography <hello@tbossphotography.com>`) in Hostinger.
- tbossphotography.com must show **Verified** in Resend → Domains (DKIM TXT `resend._domainkey`, CNAMEs `send` and `rsend`). Don't touch the existing MX records.
- When an email fails, the admin says why in plain words and offers the link to send on WhatsApp.
- The public forms allow 5 sends per hour from one visitor, and confirmation emails never repeat the visitor's message.

## Photos (Cloudflare R2)

- R2 needs a CORS rule so browsers can upload: allowed origin = the site address, methods PUT and GET, header Content-Type.
- Client gallery originals are stored untouched for download; previews are 1200 px (grid) and 2560 px (full screen). Viewing links last at least 6 hours and stay the same for hours so browsers can reuse them.
- Website photos (Work, Pages & design, Journal) are resized in the browser to 640/1080/1600/2400 px WebP and served by `/media/...` with a one-year cache. Client gallery photos never go through `/media`.

## Search engines

- `sitemap.xml` lists every page, category page, story and photo; `robots.txt` points to it.
- Publishing a story, posting to Work or saving a page notifies Bing and others at once (IndexNow, key at `/indexnow-key.txt`).
- Google: the domain is verified in Search Console by DNS; submit `sitemap.xml` once.

## Loyalty card

- Admin → Loyalty card: turn it on, write the rewards, add places, send offers. It is **off** until the owner turns it on.
- Clients join at `/rewards` (QR code in the admin); their card is `/card/<token>`. Staff scan a card with the phone camera to open that client.
- A stamp is added when an order becomes fully paid, and taken back if that payment is removed (unless its reward was used).
- Wallets are optional. With the `GOOGLE_WALLET_*` or `APPLE_*` variables set, the matching "Add to … Wallet" button appears.
- Google Wallet starts in demo mode (test accounts only) until Google approves publishing access.
- Apple: create a Pass Type ID and its certificate, and renew the certificate yearly or cards stop updating. iPhones call `/api/wallet/v1/...`, so `SITE_URL` must be https.
- The cartoon lives in `lib/cardArt.ts`. After changing it, run `npm run card-art` to redraw the wallet pictures (wallets only show still pictures).
- Keys and certificates can be pasted whole into Hostinger, or as base64.

## Local testing

- `STORAGE_DRIVER=local` keeps photos on disk in `.storage/`; `DEV_LOGIN=1` allows `/api/auth/dev?email=...` sign-in, but only when `SITE_URL` is a localhost address.
- `npm test` checks the business rules in `lib/rules.ts`.

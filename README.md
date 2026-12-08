# Flowcen Global — Website + Admin Panel

Node.js website with a built-in database (SQLite), admin panel, protected enquiry form and export-country pages.

## What's inside

| Part | Where |
|---|---|
| Website pages, CSS, JS, images | `public/` |
| Server code | `server/` |
| Database (products, blog, enquiries, countries, admin) | `data/site.db` (created automatically) |
| Uploaded photos | `public/uploads/` |

Public URLs: `/`, `/about`, `/products`, `/product/<id>`, `/blog`, `/blog/<slug>`, `/export`, `/export/<country>`, `/sitemap.xml`.

## Run on your computer

Needs **Node.js 22.13 or newer** (https://nodejs.org).

```
npm install
npm run create-admin -- admin      # choose your admin password
npm start
```

Open http://localhost:5520 — admin panel: http://localhost:5520/admin

## Go live (any Node.js hosting: Hostinger, cPanel "Setup Node.js App", DigitalOcean, Render, Railway …)

1. Upload everything **except** `node_modules/` and `data/`.
2. Copy `.env.example` to `.env` and fill it in. `APP_SECRET` is required. Change `ADMIN_PATH` to a secret address.
3. Run `npm install --omit=dev`, then `npm run create-admin -- yourname`.
4. Start the app with `npm start` (start file: `server/server.js`).
5. Turn on HTTPS (SSL) in your hosting panel.
6. Back up `data/` and `public/uploads/` regularly — they hold all your content.

On first start, the database is filled with the 43 products, 7 blog posts and 58 countries.

## Admin panel

- **Products** — add / edit / delete, upload photos (auto-converted to WEBP), choose the main photo, filters, overview and features.
- **Blog** — write posts in simple Markdown, cover image, draft / publish, featured post.
- **Enquiries** — every form submission is saved here (also emailed if SMTP is set). Status, delete, CSV download.
- **Countries** — edit or add export-country pages, hide or show them.
- **Settings** — alert email, change password.

Forgot the password? On the server run `npm run create-admin -- <username>` again to set a new one.

## Security built in

**Enquiry form (anti-bot / anti-spam)**
- Hidden honeypot field.
- Signed one-time token. A submit faster than 4 seconds or older than 3 hours is rejected.
- Only accepted from your own website (Origin check).
- Max 5 enquiries per IP per hour and 20 per day. Duplicates and link spam are dropped.
- Email goes **only to your inbox**, never to the address typed in the form, so the form cannot be used to send spam. There is also a cap of 100 alert emails per day.
- Optional Cloudflare Turnstile CAPTCHA (add the keys in `.env`).

**Admin panel**
- Passwords are hashed with scrypt.
- The account locks for 15 minutes after 5 wrong passwords, plus a limit of 10 login tries per IP every 15 minutes.
- Session cookie: HttpOnly, SameSite=Strict, Secure on HTTPS. It expires after 8 hours.
- CSRF token on every form.
- The admin address can be hidden; admin pages are excluded from Google.

**Uploads**
- Images only, max 8 MB.
- Every file is re-encoded (fake images are rejected and metadata is removed) and saved with a random name.

**Whole site**
- Strict Content-Security-Policy and other security headers (helmet).
- Blog HTML is sanitised.
- General rate limit.
- Database and `.env` are never served.

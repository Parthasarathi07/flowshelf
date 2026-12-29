# FlowShelf — Practical AI Workflows & Automation ($0/mo Stack)

A zero-build, commercial-ready community web app where builders share practical AI workflows, copy-ready prompts, and automation stacks. Runs **free** on **Cloudflare Pages** + **Supabase** + **GitHub Actions**.

## Run locally right now
No Node.js or `npm install` required!

- **Option 1:** Double-click `index.html` to open it in your browser (Demo Mode saves to `localStorage`).
- **Option 2:** Serve locally with Python:
  ```powershell
  py -m http.server 8080
  ```
  Then open `http://localhost:8080`.

## Deploy for $0/month (commercial use permitted)

1. **GitHub (free):** Create a repository and push this folder (`d:\antigrv`).
2. **Cloudflare Pages (free, commercial OK):**
   - Go to Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
   - Select your repo, leave **Build command** blank, set **Build output directory** to `/`.
   - Deploy—you get a free `https://<project>.pages.dev` URL with HTTPS.
   - *(Optional CI/CD)* Add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` GitHub secrets to use `.github/workflows/deploy.yml`.
3. **Supabase (free, commercial OK):**
   - Create a free project at `https://supabase.com`.
   - Open **SQL Editor** and run `supabase/schema.sql`.
   - Copy your **Project URL** and **Anon/Publishable key** into `config.js`.
   - *(Keepalive)* Add `SUPABASE_URL` and `SUPABASE_ANON_KEY` to GitHub repo secrets so `.github/workflows/supabase-keepalive.yml` prevents the 7-day inactivity pause.

## Monetization ($0 upfront)
- **Affiliate links:** Update `affiliateLinks` in `config.js` (Make, n8n, Notion, Zapier, etc.).
- **Tip jar:** Paste a free Ko-fi or Buy Me a Coffee URL in `monetization.tipJarUrl`.
- **Pro blueprints:** Paste a Stripe Payment Link or Lemon Squeezy checkout URL in `monetization.proMembershipUrl`. No monthly fee—only a per-transaction cut when you earn.

## Security & Reliability Notes
- Supabase `anon` key is intentionally public; security is enforced by **Row Level Security (RLS)** in `supabase/schema.sql`. Never put your `service_role` key in client code.
- Before taking real payments, export regular DB backups (Supabase free tier has no automated daily backups) and publish Terms, Privacy Policy, and FTC affiliate disclosures.
- All user-submitted text is HTML-escaped before rendering.

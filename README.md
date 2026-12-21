# CHINNA EDITS — Blogger + Separate Backend

A starter project for a premium Blogger website with a separate API backend for event galleries and private photo uploads.

## What is included
- `blogger-theme/chinna-edits-theme.xml`: responsive Blogger XML theme (black/gold).
- `blogger-snippets/`: copy/paste widgets for WhatsApp booking and event gallery display.
- `backend/`: Node.js + Express API starter with Supabase Storage integration points.
- `supabase/schema.sql`: database tables and row-level security starter policies.
- `.env.example`: required environment variables.

## Important
This is a deployable starter, not a fully live service. You must create/configure Supabase and deploy the backend before live photo upload, private albums, or QR galleries work. Never put Supabase service-role keys in Blogger or browser JavaScript.

## 1. Blogger setup
1. Create a Blogger site.
2. Go to **Theme → Backup → Download** to save your current theme.
3. Go to **Theme → Edit HTML**.
4. Replace the theme code with `blogger-theme/chinna-edits-theme.xml` (or merge the template if Blogger rejects a full replacement).
5. Create pages named `Gallery`, `Services`, `Book Now`, and `Live Photos`.
6. For WhatsApp, replace `919398004688` in the theme/snippet if you later change the number.
7. To use a custom domain, buy a domain from a registrar and configure Blogger's custom-domain DNS instructions. Domain availability is not checked here.

## 2. Backend setup
Requirements: Node.js 20+ and a Supabase project.

```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

Set these in `backend/.env`:
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` (server only)
- `SUPABASE_BUCKET` (for example `event-photos`)
- `ADMIN_API_KEY` (long random secret)
- `PUBLIC_SITE_ORIGIN` (your Blogger site URL)

Deploy the backend to a Node-compatible host (for example Render, Railway, or a VPS). Set the same environment variables in the host dashboard. Do not commit `.env`.

## 3. Supabase setup
1. Create a Supabase project.
2. Run `supabase/schema.sql` in Supabase SQL Editor.
3. Create a **private** Storage bucket named `event-photos` (or match `SUPABASE_BUCKET`).
4. Keep the service-role key only in the backend environment.

## 4. Connect Blogger to backend
In `blogger-snippets/live-gallery.html`, replace `https://YOUR-BACKEND.example.com` with your deployed backend URL and set the event slug.
Paste the snippet into a Blogger HTML/JavaScript gadget or the HTML view of the `Live Photos` page.

The public gallery endpoint only returns photos marked `published`. Admin upload endpoint requires `x-admin-key`; use it only from a trusted admin tool, never expose the key in Blogger.

## 5. Automatic camera-to-cloud workflow
This starter supports the backend side of event galleries and upload registration. A camera-to-cloud bridge still needs a compatible camera transfer workflow (camera FTP/Wi-Fi transfer, supported mobile transfer app, or a laptop/phone watcher) to send files to the backend. Camera models and transfer method must be confirmed before this can be automated end-to-end.

## API endpoints
- `GET /health`
- `GET /api/events/:slug/photos` — published event photos
- `POST /api/admin/events` — create event (admin key)
- `POST /api/admin/events/:eventId/photos` — request a signed upload URL (admin key)
- `POST /api/admin/photos/:photoId/publish` — publish a photo (admin key)

This starter intentionally does not implement public customer login, payments, face recognition, or camera-device pairing yet.

import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { createClient } from "@supabase/supabase-js";
import crypto from "node:crypto";

const app = express();
app.use(helmet());
app.use(express.json({ limit: "1mb" }));
app.use(cors({ origin: process.env.PUBLIC_SITE_ORIGIN || false }));

const required = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_BUCKET", "ADMIN_API_KEY"];
const missing = required.filter(k => !process.env[k]);
const supabase = missing.length ? null : createClient(
  process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false } }
);
const bucket = process.env.SUPABASE_BUCKET;

function adminOnly(req, res, next) {
  const supplied = req.get("x-admin-key") || "";
  const expected = process.env.ADMIN_API_KEY || "";
  const a = Buffer.from(supplied), b = Buffer.from(expected);
  if (!expected || a.length !== b.length || !crypto.timingSafeEqual(a, b))
    return res.status(401).json({ error: "Unauthorized" });
  next();
}
function ready(req, res, next) {
  if (!supabase) return res.status(503).json({ error: `Backend not configured: ${missing.join(", ")}` });
  next();
}
app.get("/health", (_req, res) => res.json({ ok: true, configured: !!supabase }));

app.get('/', (req, res) => {
  res.send('Server is running properly!');
});

app.get("/api/events/:slug/photos", ready, async (req, res) => {
  const { data: event, error: eventError } = await supabase
    .from("events").select("id,title,slug").eq("slug", req.params.slug).eq("is_active", true).maybeSingle();
  if (eventError) return res.status(500).json({ error: "Could not load event" });
  if (!event) return res.status(404).json({ error: "Event not found" });
  const { data: photos, error } = await supabase
    .from("photos").select("id,storage_path,caption,created_at")
    .eq("event_id", event.id).eq("status", "published").order("created_at", { ascending: false }).limit(200);
  if (error) return res.status(500).json({ error: "Could not load photos" });
  const items = await Promise.all((photos || []).map(async p => {
    const { data } = await supabase.storage.from(bucket).createSignedUrl(p.storage_path, 3600);
    return { id: p.id, caption: p.caption, createdAt: p.created_at, publicUrl: data?.signedUrl || null };
  }));
  res.json({ event, photos: items.filter(p => p.publicUrl) });
});

app.post("/api/admin/events", ready, adminOnly, async (req, res) => {
  const { title, slug } = req.body || {};
  if (!title || !slug || !/^[a-z0-9-]{3,70}$/.test(slug))
    return res.status(400).json({ error: "Provide title and a lowercase URL slug (3–70 chars)." });
  const { data, error } = await supabase.from("events").insert({ title, slug }).select().single();
  if (error) return res.status(400).json({ error: "Could not create event", detail: error.message });
  res.status(201).json({ event: data });
});

app.post("/api/admin/events/:eventId/photos", ready, adminOnly, async (req, res) => {
  const { fileName, contentType, caption = "" } = req.body || {};
  if (!fileName || !contentType || !/^image\/(jpeg|png|webp)$/.test(contentType))
    return res.status(400).json({ error: "Only JPEG, PNG, and WebP images are accepted." });
  const { data: event, error: eventError } = await supabase.from("events").select("id").eq("id", req.params.eventId).maybeSingle();
  if (eventError || !event) return res.status(404).json({ error: "Event not found" });
  const safeName = String(fileName).replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100);
  const storagePath = `${event.id}/${crypto.randomUUID()}-${safeName}`;
  const { data: signed, error } = await supabase.storage.from(bucket).createSignedUploadUrl(storagePath);
  if (error) return res.status(500).json({ error: "Could not create upload URL" });
  const { data: photo, error: dbError } = await supabase.from("photos").insert({
    event_id: event.id, storage_path: storagePath, caption, status: "pending"
  }).select().single();
  if (dbError) return res.status(500).json({ error: "Could not register photo" });
  res.status(201).json({ photo, uploadUrl: signed.signedUrl, token: signed.token, storagePath });
});

app.post("/api/admin/photos/:photoId/publish", ready, adminOnly, async (req, res) => {
  const { data, error } = await supabase.from("photos").update({ status: "published" })
    .eq("id", req.params.photoId).select().single();
  if (error) return res.status(400).json({ error: "Could not publish photo" });
  res.json({ photo: data });
});

app.listen(Number(process.env.PORT || 8080), () => {
  console.log(`CHINNA EDITS API listening on ${process.env.PORT || 8080}`);
});

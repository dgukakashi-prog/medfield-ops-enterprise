// Downloads every uploaded file (price lists, employee files, doctor's notes, photos) into a folder.
// Usage: SUPABASE_URL=... SERVICE_KEY=... node files.mjs <folder>    Prints totals only: this log is public.
import fs from "node:fs";
import path from "node:path";
const base = process.env.SUPABASE_URL + "/storage/v1", key = process.env.SERVICE_KEY, out = path.resolve(process.argv[2]);
const headers = { apikey: key, ...(key.startsWith("eyJ") ? { Authorization: "Bearer " + key } : {}) };
async function call(url, opt = {}) {
  for (let i = 0; ; i++) {
    let r = null; try { r = await fetch(url, { ...opt, headers: { ...headers, ...opt.headers } }); } catch (_) {}
    if (r?.ok) return r;
    if (i >= 3 || (r && r.status < 500 && r.status !== 429)) throw new Error("Supabase Storage answered " + (r ? "HTTP " + r.status : "nothing"));
    await new Promise(z => setTimeout(z, 1500 * (i + 1)));
  }
}
async function* walk(bucket, prefix) {
  for (let offset = 0; ; offset += 100) {
    const rows = await (await call(`${base}/object/list/${encodeURIComponent(bucket)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prefix, limit: 100, offset, sortBy: { column: "name", order: "asc" } }) })).json();
    for (const x of rows) { const p = prefix ? `${prefix}/${x.name}` : x.name; if (x.id) yield [p, x.metadata?.size]; else yield* walk(bucket, p); }
    if (rows.length < 100) return;
  }
}
let n = 0, bytes = 0;
try {
  for (const b of await (await call(base + "/bucket")).json()) for await (const [p, size] of walk(b.id, "")) {
    const data = Buffer.from(await (await call(`${base}/object/authenticated/${encodeURIComponent(b.id)}/${p.split("/").map(encodeURIComponent).join("/")}`)).arrayBuffer());
    if (size != null && data.length !== Number(size)) throw new Error("A file arrived incomplete");
    const to = path.resolve(out, b.id, p); if (!to.startsWith(out + path.sep)) throw new Error("Unexpected file name");
    fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, data); n++; bytes += data.length;
  }
} catch (e) { console.log("::error::Uploaded files could not be copied: " + e.message); process.exit(1); }
fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, "..", "files-result"), String(n));
console.log(`Uploaded files copied: ${n} (${Math.round(bytes / 1024)} kB).`);

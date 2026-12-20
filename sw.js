// Zyara service worker: caches the app shell so the app opens offline.
// It never caches or intercepts Supabase traffic (data, auth, storage), so data is never stale or leaked.
const V = "medfield-shell-v31";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./apple-touch-icon.png", "./fonts/plex-latin-400.woff2", "./fonts/plex-latin-600.woff2", "./fonts/plex-latin-700.woff2", "./fonts/plex-arabic-400.woff2", "./fonts/plex-arabic-600.woff2", "./fonts/plex-arabic-700.woff2"];
const CDN = ["https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2", "https://cdn.jsdelivr.net/npm/@e965/xlsx@0.20.3/dist/xlsx.full.min.js"];
// On a slow connection, the saved copy opens after this many ms; the fresh copy is still saved for next time.
const NAV_TIMEOUT = 3000;
self.addEventListener("install", e => {
  e.waitUntil(caches.open(V).then(c => Promise.all([c.addAll(SHELL), ...CDN.map(u => fetch(u, { mode: "cors" }).then(r => r.ok && c.put(u, r)).catch(() => {}))])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.hostname.endsWith("supabase.co") || u.hostname.endsWith("supabase.in")) return;
  if (r.mode === "navigate") {
    const net = fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put("./index.html", cp)); } return res; });
    if (e.waitUntil) e.waitUntil(net.catch(() => {}));
    e.respondWith(new Promise(resolve => {
      let settled = false;
      const finish = x => { if (!settled && x) { settled = true; resolve(x); } };
      const timer = setTimeout(() => caches.match("./index.html").then(finish), NAV_TIMEOUT);
      net.then(res => { clearTimeout(timer); finish(res); })
         .catch(() => { clearTimeout(timer); caches.match("./index.html").then(hit => finish(hit || Response.error())); });
    }));
    return;
  }
  e.respondWith(caches.match(r).then(hit => {
    const net = fetch(r).then(res => { if (res.ok && (u.origin === location.origin || CDN.includes(r.url))) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); } return res; }).catch(() => hit);
    return hit || net;
  }));
});

self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: "Zyara", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "Zyara", { body: d.body || "", tag: d.tag || "medfield", icon: "./icon-192.png", badge: "./icon-192.png", data: { url: d.url || "./" } }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
    for (const c of cs) { if ("focus" in c) return c.focus(); }
    return self.clients.openWindow((e.notification.data && e.notification.data.url) || "./");
  }));
});

// Vite build for Zyara.
// `npm run dev`   serves the app from the parts with live reload.
// `npm run build` writes dist/: index.html + assets/app-<hash>.css + app-<hash>.js (minified) + the static files,
//                 and a sw.js whose offline list includes the hashed files.
// The app script stays ONE classic script (parts joined in order), so globals, inline onclick
// handlers and start-up order are unchanged. See tools/assemble.js.
import { defineConfig, minify } from "vite";
import { createRequire } from "node:module";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const { ROOT, STYLE_MARK, APP_MARK, jsParts, appScript, appStyles, replaceOnce } = require("./tools/assemble.js");

// Files served as they are, at the same paths as before.
const STATIC = ["manifest.webmanifest", "icon.svg", "icon-maskable.svg", "icon-192.png", "icon-512.png",
  "icon-maskable-512.png", "apple-touch-icon.png",
  ...fs.readdirSync(path.join(ROOT, "fonts")).map(f => "fonts/" + f)];

// Outside libraries, copied from the npm packages in package-lock.json and served from our own address:
// nobody else's server can change what runs in the app. The name carries the version; change both together.
const VENDOR = {
  "vendor/supabase-2.119.2.js": "@supabase/supabase-js/dist/umd/supabase.js",
  "vendor/xlsx-0.20.3.js": "@e965/xlsx/dist/xlsx.full.min.js",
  "vendor/exceljs-4.4.0.js": "exceljs/dist/exceljs.min.js",
  "vendor/pdf-3.11.174.js": "pdfjs-dist/build/pdf.min.js",
  "vendor/pdf-worker-3.11.174.js": "pdfjs-dist/build/pdf.worker.min.js",
  "vendor/tesseract-5.1.1.js": "tesseract.js/dist/tesseract.min.js",
};
const vendorFile = f => fs.readFileSync(path.join(ROOT, "node_modules", VENDOR[f]));

const hash = s => crypto.createHash("sha256").update(s).digest("hex").slice(0, 10);

// JS: minify conservatively: strip whitespace/comments and shorten local names only. Top-level names
// stay as they are (they are globals other code and inline handlers use); no code rewriting.
export async function buildAssets() {
  const js = await minify("app.js", appScript(), { module: false, compress: false, mangle: { toplevel: false } });
  if (js.errors?.length) throw new Error("minify failed: " + js.errors.map(e => e.message).join("; "));
  // CSS ships as written (minifying saves ~2% and reorders rules). It moves into assets/,
  // so its relative font URLs need one level up.
  const css = appStyles().replace(/url\((?!["']?(?:data:|https?:|\/))(["']?)/g, "url($1../");
  const jsName = `assets/app-${hash(js.code)}.js`, cssName = `assets/app-${hash(css)}.css`;
  return { js: js.code, css, jsName, cssName, buildId: hash(js.code + css) };
}

// dist/sw.js: the hashed files join the offline list, and the cache name gets the build id so
// every deploy replaces the old cache (old hashed files are dropped on activate).
export function buildServiceWorker(sw, { jsName, cssName, buildId }) {
  sw = replaceOnce(sw, 'const SHELL = ["./", "./index.html", ', `const SHELL = ["./", "./index.html", "./${cssName}", "./${jsName}", `);
  const m = sw.match(/const V = "(medfield-shell-v\d+)";/);
  if (!m) throw new Error('sw.js: cache name line `const V = "medfield-shell-vN";` not found');
  return sw.replace(m[0], `const V = "${m[1]}-${buildId}";`);
}

function zyara() {
  let assets, isBuild = false;
  return {
    name: "zyara-app",
    configResolved(c) { isBuild = c.command === "build"; },
    async buildStart() {
      if (!isBuild) return;
      assets = await buildAssets();
      const emit = (fileName, source) => this.emitFile({ type: "asset", fileName, source });
      emit(assets.jsName, assets.js);
      emit(assets.cssName, assets.css);
      emit("sw.js", buildServiceWorker(fs.readFileSync(path.join(ROOT, "sw.js"), "utf8"), assets));
      for (const f of Object.keys(VENDOR)) emit(f, vendorFile(f));
      for (const f of STATIC) emit(f, fs.readFileSync(path.join(ROOT, f)));
    },
    transformIndexHtml: {
      order: "post",
      handler(html) {
        const css = isBuild ? "./" + assets.cssName : "./app.dev.css";
        const js = isBuild ? "./" + assets.jsName : "./app.dev.js";
        html = replaceOnce(html, STYLE_MARK, `  <link rel="stylesheet" href="${css}">`);
        return replaceOnce(html, APP_MARK, `  <script src="${js}"></script>`);
      },
    },
    configureServer(server) {
      // Dev: serve the joined parts fresh on every request, and reload the page when a part changes.
      server.middlewares.use((req, res, next) => {
        const u = (req.url || "").split("?")[0];
        if (VENDOR[u.slice(1)]) { res.setHeader("Content-Type", "text/javascript; charset=utf-8"); return res.end(vendorFile(u.slice(1))); }
        if (u !== "/app.dev.js" && u !== "/app.dev.css") return next();
        res.setHeader("Content-Type", u.endsWith(".js") ? "text/javascript; charset=utf-8" : "text/css; charset=utf-8");
        res.setHeader("Cache-Control", "no-store");
        res.end(u.endsWith(".js") ? appScript() : appStyles());
      });
      server.watcher.add(path.join(ROOT, "src"));
      server.watcher.on("change", f => { if (f.startsWith(path.join(ROOT, "src"))) server.ws.send({ type: "full-reload" }); });
    },
  };
}

export default defineConfig({
  base: "./",
  publicDir: false,
  plugins: [zyara()],
  build: { outDir: "dist", emptyOutDir: true, assetsInlineLimit: 0, modulePreload: false },
  server: { port: 5173 },
});

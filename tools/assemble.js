// Builds the app from its parts.
//   index.html       page shell: head + markup, with two placeholders
//   src/css/app.css  all the styles            -> <!-- zyara:styles -->
//   src/js/NN-*.js   the app script, in order  -> <!-- zyara:app -->
// The JS parts are joined in file-name order into ONE classic script (not ES modules),
// so every top-level function and const stays global exactly as before the split.
//
// CLI: node tools/assemble.js [out]   writes the single-file page (default build/index.full.html).
// The tests and the overflow check run against that file.
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const STYLE_MARK = "  <!-- zyara:styles -->", APP_MARK = "  <!-- zyara:app -->";

function jsParts(root = ROOT) {
  const dir = path.join(root, "src/js");
  const files = fs.readdirSync(dir).filter(f => /^\d\d-[\w-]+\.js$/.test(f)).sort();
  if (!files.length) throw new Error("no src/js/NN-*.js parts found");
  return files.map(f => path.join(dir, f));
}
const appScript = (root = ROOT) => jsParts(root).map(f => fs.readFileSync(f, "utf8")).join("");
const appStyles = (root = ROOT) => fs.readFileSync(path.join(root, "src/css/app.css"), "utf8");
const shell = (root = ROOT) => fs.readFileSync(path.join(root, "index.html"), "utf8");

function replaceOnce(s, anchor, by) {
  const n = s.split(anchor).length - 1;
  if (n !== 1) throw new Error(`expected "${anchor.trim()}" once in index.html, found ${n}`);
  return s.replace(anchor, () => by);
}
// Single-file page, the same shape as before the split (inline <style> and inline <script>).
function assemble(root = ROOT, { css = appStyles(root), js = appScript(root) } = {}) {
  let html = shell(root).replace(/ vite-ignore(?=[ >])/g, "");
  html = replaceOnce(html, STYLE_MARK, "  <style>\n" + css + "</style>");
  html = replaceOnce(html, APP_MARK, "  <script>\n" + js + "  </script>");
  return html;
}

module.exports = { ROOT, STYLE_MARK, APP_MARK, jsParts, appScript, appStyles, assemble, replaceOnce };

if (require.main === module) {
  const out = path.resolve(process.argv[2] || path.join(ROOT, "build/index.full.html"));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, assemble());
  console.log("wrote " + path.relative(process.cwd(), out));
}

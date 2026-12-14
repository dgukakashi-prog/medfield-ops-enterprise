// Runs every tests/*.test.js twice and fails (exit 1) if any check fails:
//   1. "source": the page rebuilt from index.html + src/ (tools/assemble.js), app script as written;
//   2. "build":  the Vite production build (dist/), with its minified CSS and JS put back inline,
//                so the shipped code passes the same checks. Also checks dist/ itself.
// `npm test -- --source-only` skips the build pass (quicker while editing).
const fs = require("fs"), path = require("path"), { spawnSync } = require("child_process");
const { assemble } = require("../tools/assemble.js");
process.chdir(path.resolve(__dirname, ".."));
const FULL = "build/index.full.html";
let pass = 0, fail = 0;

function runSuite(label, html) {
  fs.mkdirSync("build", { recursive: true });
  fs.writeFileSync(FULL, html);
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  fs.writeFileSync("app.js", scripts[scripts.length - 1][1]); // the tests load the app script from here
  console.log(`\n— ${label} —`);
  for (const f of fs.readdirSync("tests").filter(x => x.endsWith(".test.js")).sort()) {
    const r = spawnSync("node", ["tests/" + f], { encoding: "utf8", timeout: 120000, env: { ...process.env, ZYARA_HTML: FULL } });
    const lines = (r.stdout || "").split("\n").filter(Boolean);
    const p = lines.filter(l => /(^|: )PASS /.test(l)).length;
    const bad = lines.filter(l => /(^|: )(FAIL|ERROR) /.test(l));
    console.log(`${bad.length || p === 0 ? "✗" : "✓"} ${f}: ${p} passed, ${bad.length} failed`);
    bad.forEach(b => console.log("    " + b));
    if (p === 0) console.log("    (no checks ran: " + (r.stderr || "").split("\n")[0] + ")");
    pass += p; fail += bad.length + (p === 0 ? 1 : 0);
  }
}
const check = (name, ok) => { console.log((ok ? "✓ " : "✗ FAIL ") + name); ok ? pass++ : fail++; };

runSuite("source", assemble());

if (!process.argv.includes("--source-only")) {
  const b = spawnSync(process.execPath, [path.join("node_modules", "vite", "bin", "vite.js"), "build", "--logLevel", "warn"], { encoding: "utf8" });
  check("vite build succeeds", b.status === 0);
  if (b.status !== 0) console.log(b.stdout + b.stderr);
  else {
    const dist = fs.readFileSync("dist/index.html", "utf8");
    const css = dist.match(/^  <link rel="stylesheet" href="\.\/(assets\/app-[0-9a-f]+\.css)">$/m);
    const js = dist.match(/^  <script src="\.\/(assets\/app-[0-9a-f]+\.js)"><\/script>$/m);
    check("dist/index.html links one hashed stylesheet and one hashed app script", !!(css && js));
    if (css && js) {
      const sw = fs.readFileSync("dist/sw.js", "utf8");
      const shell = JSON.parse(sw.match(/const SHELL = (\[.*?\]);/)[1]);
      check("dist/sw.js offline list includes the hashed files", shell.includes("./" + css[1]) && shell.includes("./" + js[1]));
      check("every file in the offline list exists in dist/", shell.filter(f => f !== "./").every(f => fs.existsSync(path.join("dist", f))));
      check("dist/sw.js cache name carries the build id", /const V = "medfield-shell-v\d+-[0-9a-f]+";/.test(sw));
      const cssText = fs.readFileSync("dist/" + css[1], "utf8");
      check("built stylesheet font URLs point at dist/fonts", [...cssText.matchAll(/url\(["']?([^)"']+)/g)].every(m => /^(data:|https?:)/.test(m[1]) || fs.existsSync(path.join("dist/assets", m[1]))));
      check("dist/ has no left-over placeholders or vite-ignore", !/zyara:|vite-ignore/.test(dist));
      // Put the built CSS and JS back inline so the same tests run on the shipped code.
      const jsText = fs.readFileSync("dist/" + js[1], "utf8").replace(/<\/script/gi, "<\\/script");
      const inline = dist.replace(css[0], () => "  <style>\n" + cssText + "\n</style>").replace(js[0], () => "  <script>\n" + jsText + "\n  </script>");
      runSuite("build (dist/, minified)", inline);
    }
  }
}

fs.unlinkSync("app.js");
console.log(`\nTotal: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

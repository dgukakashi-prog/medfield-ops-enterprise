// Runs every tests/*.test.js against index.html and fails (exit 1) if any check fails.
const fs = require("fs"), { spawnSync } = require("child_process");
const html = fs.readFileSync("index.html", "utf8");
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
fs.writeFileSync("app.js", scripts[scripts.length - 1][1]); // the tests load the app script from here
let pass = 0, fail = 0;
for (const f of fs.readdirSync("tests").filter(x => x.endsWith(".test.js")).sort()) {
  const r = spawnSync("node", ["tests/" + f], { encoding: "utf8", timeout: 120000 });
  const lines = (r.stdout || "").split("\n").filter(Boolean);
  const p = lines.filter(l => /(^|: )PASS /.test(l)).length;
  const bad = lines.filter(l => /(^|: )(FAIL|ERROR) /.test(l));
  console.log(`${bad.length || p === 0 ? "✗" : "✓"} ${f}: ${p} passed, ${bad.length} failed`);
  bad.forEach(b => console.log("    " + b));
  if (p === 0) console.log("    (no checks ran: " + (r.stderr || "").split("\n")[0] + ")");
  pass += p; fail += bad.length + (p === 0 ? 1 : 0);
}
fs.unlinkSync("app.js");
console.log(`\nTotal: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

// Compiles and runs the unit tests with only TypeScript and Node's built-in test runner.
// No test framework dependency. Works on Node 18+ and on Windows, because it lists files itself.
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const out = path.join(root, "node_modules", ".cache", "savanna-tests");
fs.rmSync(out, { recursive: true, force: true });

for (const project of ["tsconfig.test.json", "tsconfig.test-security.json", "tsconfig.test-strategy.json", "tsconfig.test-nav.json", "tsconfig.test-ir.json"]) {
    const tsc = spawnSync(process.execPath, [require.resolve("typescript/bin/tsc"), "-p", project], { cwd: root, stdio: "inherit" });
    if (tsc.status !== 0) process.exit(tsc.status || 1);
}

const files = [];
(function walk(dir) {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (e.name.endsWith(".test.js")) files.push(p);
    }
})(out);
if (files.length === 0) {
    console.error("No compiled tests found.");
    process.exit(1);
}
const run = spawnSync(process.execPath, ["--test", ...files], { cwd: root, stdio: "inherit" });
process.exit(run.status ?? 1);

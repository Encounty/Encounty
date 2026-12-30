// Checks that the backend is asked to exit through stdin on Windows, where a
// signal would end it before the final save. Runs on the compiled output with
// a stand-in backend, so it works on every platform.

const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "encounty-pm-"));
const electronPath = require.resolve("electron");
require.cache[electronPath] = {
  id: electronPath,
  filename: electronPath,
  loaded: true,
  exports: { app: { getPath: () => dir, isPackaged: false } },
};

const { GoProcessManager } = require("../dist/process-manager.js");

test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

test("stop asks the Windows backend to exit through stdin", async (t) => {
  const marker = path.join(dir, "saved");
  const backend = path.join(dir, "backend.js");
  fs.writeFileSync(
    backend,
    `#!${process.execPath}
process.stdin.on("data", (d) => {
  if (String(d) !== "shutdown\\n") return;
  require("node:fs").writeFileSync(${JSON.stringify(marker)}, "");
  process.exit(0);
});
console.log("Server listening");
`,
    { mode: 0o755 },
  );
  const platform = Object.getOwnPropertyDescriptor(process, "platform");
  Object.defineProperty(process, "platform", { ...platform, value: "win32" });
  t.after(() => Object.defineProperty(process, "platform", platform));

  const manager = new GoProcessManager();
  manager.getBinaryPath = () => backend;
  const ready = new Promise((resolve) => manager.once("ready", resolve));
  await manager.start();
  await ready;
  await manager.stop();

  assert.ok(fs.existsSync(marker), "the backend never received the shutdown request");
});

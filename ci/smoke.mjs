// Smoke test: serve the repo as a static site (done by the workflow),
// open index.html in headless Chromium, and fail if the app does not
// reach its initial UI or throws an uncaught error while loading.
// Console errors are reported as warnings only: in CI the app has no
// API key and no real camera, so some resource errors are expected.
// The fake media stream flags emulate a device with a camera/mic,
// which is the environment this app is built for.
import { createRequire } from "node:module";

const harness = process.env.SMOKE_HARNESS_DIR;
if (!harness) {
  console.error("SMOKE_HARNESS_DIR is not set");
  process.exit(1);
}
const require = createRequire(import.meta.url);
const { chromium } = require(`${harness}/node_modules/playwright`);

const URL = "http://127.0.0.1:8123/index.html";
const pageErrors = [];

const browser = await chromium.launch({
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
try {
  const context = await browser.newContext({
    permissions: ["camera", "microphone"],
  });
  const page = await context.newPage();
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") console.warn(`[console.error] ${msg.text()}`);
  });

  const response = await page.goto(URL, { waitUntil: "load", timeout: 30000 });
  if (!response || !response.ok()) {
    throw new Error(`page load failed: status ${response && response.status()}`);
  }
  // The pet stage is part of the static initial UI; if it never appears,
  // the page structure or its scripts are broken.
  await page.waitForSelector("#petStage", { state: "attached", timeout: 15000 });
  await page.waitForTimeout(3000);

  if (pageErrors.length > 0) {
    throw new Error(`uncaught errors during load:\n${pageErrors.join("\n")}`);
  }
  console.log("smoke OK: app loaded, #petStage present, no uncaught errors");
} finally {
  await browser.close();
}

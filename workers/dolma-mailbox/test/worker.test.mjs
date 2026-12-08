import test from "node:test";
import assert from "node:assert/strict";
import worker, { htmlToText, safeFilename, MAX_MESSAGE_BYTES } from "../src/worker.js";

test("HTML fallback produces inert plain text", () => {
  assert.equal(htmlToText("<p>Hello &amp; welcome</p><script>alert(1)</script><p>Second</p>"), "Hello & welcome\nSecond");
});

test("attachment filenames cannot escape the private object prefix", () => {
  assert.equal(safeFilename("../../secret.txt", 0), "____secret.txt");
  assert.equal(safeFilename("\\0bad", 0), "_0bad");
});

test("worker rejects a recipient outside the two monitored mailboxes before reading content", async () => {
  let rejected = "";
  let forwarded = false;
  const message = {
    to: "other@dolma.cc",
    rawSize: 5,
    setReject(reason) { rejected = reason; },
    async forward() { forwarded = true; },
  };
  await worker.email(message, {}, {});
  assert.match(rejected, /not configured/);
  assert.equal(forwarded, false);
});

test("worker rejects oversized messages before parsing", async () => {
  let rejected = "";
  const message = {
    to: "support@dolma.cc",
    rawSize: MAX_MESSAGE_BYTES + 1,
    setReject(reason) { rejected = reason; },
    async forward() {},
  };
  await worker.email(message, {}, {});
  assert.match(rejected, /size/);
});

require("dotenv").config();
const assert = require("node:assert/strict");
const base = process.env.APP_URL || "http://localhost:3000";
async function check(path, validate) {
  const response = await fetch(new URL(path, base));
  const data = await response.json();
  assert.equal(response.status, 200, path + " should return 200");
  validate(data);
  console.log("PASS", path);
}
async function forbidden(path, options = {}) {
  const response = await fetch(new URL(path, base), options);
  assert.equal(response.status, 401, path + " should reject unauthenticated requests");
  console.log("PASS 401", path);
}
async function main() {
  await check("/health", d => assert.equal(d.success, true));
  await check("/services", d => assert.ok(Array.isArray(d)));
  await check("/staff", d => assert.ok(Array.isArray(d)));
  await check("/services/salon-hours", d => assert.ok(Array.isArray(d)));
  await check("/reviews", d => assert.ok(Array.isArray(d)));
  await forbidden("/appointments/all");
  await forbidden("/admin/customers");
  await forbidden("/payment/appointment/1");
  await forbidden("/invoices/1");
  console.log(
    "Public API and authorization smoke tests passed. Authenticated checkout needs sandbox credentials and manual testing."
    );
}
main().catch(e => {
  console.error("Smoke test failed:", e.message);
  process.exitCode = 1
});
import assert from "node:assert/strict";
import { test } from "node:test";
import { isStaff, LoginThrottle, requireSessionSecret } from "../server/security.ts";

test("only staff roles can see shared incident information", () => {
  for (const role of ["student", "faculty", "unknown", ""]) assert.equal(isStaff(role), false);
  for (const role of ["admin", "safety_official"]) assert.equal(isStaff(role), true);
});
test("production never falls back to a known secret", () => {
  assert.throws(() => requireSessionSecret(undefined, true, () => "generated"));
  assert.throws(() => requireSessionSecret("x".repeat(32), true, () => "generated"));
  assert.equal(requireSessionSecret(undefined, false, () => "generated"), "generated");
});
test("login attempts limited across account casing and client addresses", () => {
  const limit = new LoginThrottle();
  for (let i = 0; i < 10; i++) assert.equal(limit.allow("ip"+i, "user@example.invalid", 10), true);
  assert.equal(limit.allow("new-ip","USER@example.invalid",20), false);
  assert.equal(limit.allow("new-ip","USER@example.invalid",15*60*1000+11), true);
  for (let i = 0; i < 9; i++) assert.equal(limit.allow("new-ip","other"+i, 15*60*1000+12), true);
  assert.equal(limit.allow("new-ip","different",15*60*1000+13), false);
});

test("successful sign-ins do not exhaust the shared campus IP login budget", () => {
  const limit = new LoginThrottle();
  for (let i = 0; i < 50; i++) {
    const release = limit.reserve("shared-campus-ip", "student"+i+"@example.invalid", 10);
    assert.ok(release);
    release();
  }
  for (let i = 0; i < 9; i++) assert.ok(limit.reserve("shared-campus-ip", "bad"+i, 20));
  const valid = limit.reserve("shared-campus-ip", "valid@example.invalid", 30);
  assert.ok(valid);
  assert.equal(limit.reserve("shared-campus-ip", "concurrent-attempt", 30), null);
  valid();
  valid(); // idempotent: must not erase any previous failures.
  assert.ok(limit.reserve("shared-campus-ip", "still-bad", 31));
  assert.equal(limit.reserve("shared-campus-ip", "blocked", 31), null);
});

test("success after expiration cannot clear reservations from a new window", () => {
  const limit = new LoginThrottle();
  const old = limit.reserve("ip", "same@example.invalid", 10);
  assert.ok(old);
  for (let i = 0; i < 10; i++) assert.ok(limit.reserve("ip", "same@example.invalid", 15*60*1000+11));
  old();
  assert.equal(limit.reserve("ip", "same@example.invalid", 15*60*1000+12), null);
});

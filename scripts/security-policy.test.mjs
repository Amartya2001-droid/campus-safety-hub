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

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { collection, doc, getDoc, getDocs, query, where, orderBy, setDoc, updateDoc, deleteDoc, Timestamp } from "firebase/firestore";

test("Firestore synthetic owner/staff policy boundaries", async () => {
  // Never connect to a production project. CI/local emulator must be explicit and loopback.
  const emulator = process.env.FIRESTORE_EMULATOR_HOST;
  assert.match(emulator ?? "", /^(127\.0\.0\.1|localhost):[0-9]+$/);
  const projectId = "demo-campus-security";
  const environment = await initializeTestEnvironment({
    projectId,
    firestore: { rules: readFileSync(new URL("../firestore.rules", import.meta.url), "utf8") },
  });
  const sample = { title: "Synthetic incident", location: "Test location", severity: "low", summary: "Test synthetic record", createdBy: "alice", createdAt: Timestamp.now(), status: "open" };
  try {
    await environment.clearFirestore();
    await environment.withSecurityRulesDisabled(async ctx => {
      const db = ctx.firestore();
      await setDoc(doc(db, "incidents", "alice-incident"), sample);
      await setDoc(doc(db, "incidents", "bob-incident"), { ...sample, createdBy: "bob" });
      await setDoc(doc(db, "escortRequests", "alice-escort"), { location: "Test pickup", notes: "Synthetic escort", requesterUid: "alice", status: "pending", createdAt: Timestamp.now() });
      await setDoc(doc(db, "users", "bob"), { role: "admin" }); // stored role is not a trusted custom claim
    });
    const alice = environment.authenticatedContext("alice").firestore();
    const bob = environment.authenticatedContext("bob").firestore();
    const staff = environment.authenticatedContext("staff", { role: "safety_official" }).firestore();
    const admin = environment.authenticatedContext("admin", { role: "admin" }).firestore();
    const anonymous = environment.unauthenticatedContext().firestore();
    await assertSucceeds(getDoc(doc(alice, "incidents", "alice-incident")));
    await assertSucceeds(getDoc(doc(staff, "incidents", "alice-incident")));
    await assertSucceeds(getDoc(doc(admin, "incidents", "alice-incident")));
    await assertFails(getDoc(doc(bob, "incidents", "alice-incident")));
    await assertFails(getDoc(doc(anonymous, "incidents", "alice-incident")));
    const own = await assertSucceeds(getDocs(query(collection(alice, "incidents"), where("createdBy", "==", "alice"), orderBy("createdAt", "desc"))));
    assert.deepEqual(own.docs.map(row => row.id), ["alice-incident"]);
    await assertFails(getDocs(collection(alice, "incidents")));
    await assertSucceeds(getDocs(collection(staff, "incidents")));
    await assertSucceeds(setDoc(doc(alice, "incidents", "new"), sample));
    await assertFails(setDoc(doc(alice, "incidents", "forged"), { ...sample, createdBy: "bob" }));
    await assertFails(updateDoc(doc(alice, "incidents", "alice-incident"), { status: "closed" }));
    await assertFails(deleteDoc(doc(alice, "incidents", "alice-incident")));
    await assertSucceeds(getDoc(doc(alice, "escortRequests", "alice-escort")));
    await assertSucceeds(getDoc(doc(staff, "escortRequests", "alice-escort")));
    await assertFails(getDoc(doc(bob, "escortRequests", "alice-escort")));
    await assertFails(updateDoc(doc(alice, "escortRequests", "alice-escort"), { status: "assigned" }));
    await assertFails(setDoc(doc(alice, "users", "alice"), { role: "admin" }));
    await assertFails(updateDoc(doc(bob, "users", "bob"), { role: "safety_official" }));
    const token = { createdAt: Timestamp.now(), platform: "synthetic" };
    await assertSucceeds(setDoc(doc(alice, "users", "alice", "tokens", "synthetic-token"), token));
    await assertFails(getDoc(doc(bob, "users", "alice", "tokens", "synthetic-token")));
  } finally {
    await environment.cleanup();
  }
});

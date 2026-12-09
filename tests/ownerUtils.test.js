import assert from "node:assert/strict";
import test from "node:test";
import { getOwnedProperties, getPropertyStatusLabel, isPropertyAvailable } from "../src/pages/owner/ownerUtils.js";

test("owner property filtering excludes listings owned by other accounts", () => {
  const properties = [
    { id: "1", ownerId: "owner-a" },
    { id: "2", ownerId: "owner-b" },
    { id: "3" },
  ];

  assert.deepEqual(getOwnedProperties(properties, "owner-a"), [{ id: "1", ownerId: "owner-a" }]);
  assert.deepEqual(getOwnedProperties(properties, ""), []);
});

test("legacy Active listings are treated as available", () => {
  assert.equal(isPropertyAvailable({ status: "Active" }), true);
  assert.equal(getPropertyStatusLabel({ status: "Active" }), "Available");
  assert.equal(isPropertyAvailable({ status: "Unavailable" }), false);
});

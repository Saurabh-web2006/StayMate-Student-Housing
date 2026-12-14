import { filterAndSortProperties } from "../src/utils/propertyFilters.js";
import { getOwnedProperties } from "../src/pages/owner/ownerUtils.js";

const listings = [
  { id: "1", name: "Campus House", location: "Patiala", price: 9000, ownerId: "owner-a" },
  { id: "2", name: "Green Rooms", location: "Rajpura", price: 7000, ownerId: "owner-b" },
];

test("unit: search returns listings that match the location", () => {
  const results = filterAndSortProperties(listings, { search: "patiala" });

  expect(results.map((listing) => listing.name)).toEqual(["Campus House"]);
});

test("unit: budget filter returns listings under 8,000 rupees", () => {
  const results = filterAndSortProperties(listings, { budget: "Under ₹8,000" });

  expect(results.map((listing) => listing.name)).toEqual(["Green Rooms"]);
});

test("unit: owner sees only listings with their owner ID", () => {
  const results = getOwnedProperties(listings, "owner-a");

  expect(results.map((listing) => listing.id)).toEqual(["1"]);
});

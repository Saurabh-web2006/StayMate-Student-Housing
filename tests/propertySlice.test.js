import assert from "node:assert/strict";
import test from "node:test";
import { configureStore } from "@reduxjs/toolkit";
import propertyReducer, { addProperty, fetchProperties } from "../src/store/propertySlice.js";

async function withFetch(fetchImplementation, run) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = fetchImplementation;
  try {
    await run();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("property creation rejects missing owner identity before making an API request", async () => {
  const store = configureStore({ reducer: { properties: propertyReducer } });
  const action = await store.dispatch(addProperty({ name: "Unowned listing" }));

  assert.equal(action.meta.requestStatus, "rejected");
  assert.match(action.error.message, /signed-in owner/i);
});

test("property loading exposes loading and success states", async () => {
  await withFetch(() => new Promise((resolve) => {
    resolve({
      ok: true,
      json: async () => [{ id: "property-1", name: "Campus Stay" }],
    });
  }), async () => {
    const store = configureStore({ reducer: { properties: propertyReducer } });
    const request = store.dispatch(fetchProperties());

    assert.equal(store.getState().properties.status, "loading");
    await request;
    assert.equal(store.getState().properties.status, "succeeded");
    assert.equal(store.getState().properties.items[0].name, "Campus Stay");
  });
});

test("property loading reports API failures instead of returning an empty listing list", async () => {
  await withFetch(async () => ({
    ok: false,
    status: 503,
    text: async () => "Service unavailable",
  }), async () => {
    const store = configureStore({ reducer: { properties: propertyReducer } });
    const action = await store.dispatch(fetchProperties());

    assert.equal(action.meta.requestStatus, "rejected");
    assert.equal(store.getState().properties.status, "failed");
    assert.match(store.getState().properties.error, /Service unavailable/);
    assert.match(store.getState().properties.error, /JSON Server/);
  });
});

test("property loading rejects a malformed API response", async () => {
  await withFetch(async () => ({
    ok: true,
    json: async () => ({ listings: [] }),
  }), async () => {
    const store = configureStore({ reducer: { properties: propertyReducer } });
    const action = await store.dispatch(fetchProperties());

    assert.equal(action.meta.requestStatus, "rejected");
    assert.match(store.getState().properties.error, /invalid listing list/i);
  });
});

test("property creation normalizes form values before sending them", async () => {
  await withFetch(async (_, options) => {
    const listing = JSON.parse(options.body);
    assert.equal(listing.name, "Campus Stay");
    assert.equal(listing.location, "Patiala");
    assert.equal(listing.price, 5500);
    assert.deepEqual(listing.amenities, ["Wi-Fi", "AC"]);
    return { ok: true, json: async () => ({ ...listing, id: 1 }) };
  }, async () => {
    const store = configureStore({ reducer: { properties: propertyReducer } });
    await store.dispatch(addProperty({
      ownerId: "owner", name: " Campus Stay ", location: " Patiala ", price: "5500", amenities: " Wi-Fi, , AC ",
    })).unwrap();
    assert.equal(store.getState().properties.items.length, 1);
  });
});

test("property creation rejects a blank rent before sending a request", async () => {
  await withFetch(async () => assert.fail('Unexpected property request'), async () => {
    const store = configureStore({ reducer: { properties: propertyReducer } });
    const action = await store.dispatch(addProperty({ ownerId: "owner", name: "Stay", location: "Patiala", price: "" }));
    assert.match(action.error.message, /monthly rent/);
  });
});

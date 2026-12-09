import assert from "node:assert/strict";
import test from "node:test";
import { configureStore } from "@reduxjs/toolkit";
import bookingReducer, {
  BOOKINGS_KEY,
  createBooking,
  loadBookings,
  updateBookingStatus,
} from "../src/store/bookingSlice.js";
import { selectPropertyBookings, selectStudentBookings } from "../src/store/bookingSelectors.js";

class MemoryStorage {
  values = new Map();

  get length() {
    return this.values.size;
  }

  getItem(key) {
    return this.values.get(String(key)) ?? null;
  }

  setItem(key, value) {
    this.values.set(String(key), String(value));
  }

  key(index) {
    return [...this.values.keys()][index] ?? null;
  }
}

function createStore() {
  return configureStore({ reducer: { bookings: bookingReducer } });
}

async function withStorage(values, run) {
  const originalStorage = globalThis.localStorage;
  globalThis.localStorage = new MemoryStorage();
  Object.entries(values).forEach(([key, value]) => globalThis.localStorage.setItem(key, value));
  try {
    await run();
  } finally {
    if (typeof originalStorage === "undefined") delete globalThis.localStorage;
    else globalThis.localStorage = originalStorage;
  }
}

test("booking load migrates legacy per-student requests into the shared Redux state", async () => {
  await withStorage({
    "staymate:student%40example.com:bookings": JSON.stringify([
      { id: "booking-1", propertyId: "property-1", status: "pending" },
    ]),
  }, async () => {
    const store = createStore();
    const action = await store.dispatch(loadBookings());

    assert.equal(action.meta.requestStatus, "fulfilled");
    assert.equal(store.getState().bookings.items[0].studentId, "student@example.com");
    assert.equal(JSON.parse(localStorage.getItem(BOOKINGS_KEY)).length, 1);
  });
});

test("booking creation persists once and updates Redux state", async () => {
  await withStorage({}, async () => {
    const store = createStore();
    const bookingRequest = {
      studentId: "student@example.com",
      studentProfile: { name: "Student" },
      property: { id: "property-1", name: "Campus Stay", price: 8000 },
    };

    await store.dispatch(createBooking(bookingRequest)).unwrap();
    await store.dispatch(createBooking(bookingRequest)).unwrap();

    assert.equal(store.getState().bookings.items.length, 1);
    assert.equal(JSON.parse(localStorage.getItem(BOOKINGS_KEY)).length, 1);
  });
});

test("booking creation rejects guest requests without persisting them", async () => {
  await withStorage({}, async () => {
    const store = createStore();
    const action = await store.dispatch(createBooking({
      studentProfile: { name: "Student" },
      property: { id: "property-1", name: "Campus Stay" },
    }));

    assert.equal(action.meta.requestStatus, "rejected");
    assert.match(action.error.message, /sign in/i);
    assert.equal(localStorage.getItem(BOOKINGS_KEY), null);
  });
});

test("owner booking status changes persist and update Redux state", async () => {
  const existingBooking = { id: "booking-1", propertyId: "property-1", studentId: "student@example.com", status: "pending" };
  await withStorage({
    [BOOKINGS_KEY]: JSON.stringify([existingBooking]),
    staymateBookingsMigratedV1: "true",
  }, async () => {
    const store = createStore();
    await store.dispatch(loadBookings()).unwrap();
    await store.dispatch(updateBookingStatus({ bookingId: "booking-1", status: "accepted" })).unwrap();

    assert.equal(store.getState().bookings.items[0].status, "accepted");
    assert.equal(JSON.parse(localStorage.getItem(BOOKINGS_KEY))[0].status, "accepted");
  });
});

test("student booking reaches its property's owner and status is reflected back to that student", async () => {
  await withStorage({}, async () => {
    const store = createStore();
    await store.dispatch(createBooking({
      studentId: "student@example.com",
      studentProfile: { name: "Student" },
      property: { id: "property-1", name: "Campus Stay" },
    })).unwrap();
    await store.dispatch(createBooking({
      studentId: "other@example.com",
      studentProfile: { name: "Another student" },
      property: { id: "property-2", name: "Other Stay" },
    })).unwrap();

    const studentBookings = selectStudentBookings(store.getState().bookings.items, "student@example.com");
    const ownerBookings = selectPropertyBookings(store.getState().bookings.items, [{ id: "property-1" }]);
    assert.equal(studentBookings.length, 1);
    assert.equal(ownerBookings.length, 1);
    assert.equal(ownerBookings[0].studentId, "student@example.com");

    await store.dispatch(updateBookingStatus({
      bookingId: ownerBookings[0].id,
      status: "accepted",
    })).unwrap();

    const updatedStudentBookings = selectStudentBookings(store.getState().bookings.items, "student@example.com");
    const unrelatedOwnerBookings = selectPropertyBookings(store.getState().bookings.items, [{ id: "unowned-property" }]);
    assert.equal(updatedStudentBookings[0].status, "accepted");
    assert.equal(unrelatedOwnerBookings.length, 0);
  });
});

import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

export const BOOKINGS_KEY = "staymateBookings";
const MIGRATION_KEY = "staymateBookingsMigratedV1";
const MIGRATION_ERROR_KEY = "staymateBookingsMigrationError";
const SERVER_MIGRATION_PREFIX = "staymateBookingsSynced:";
const BOOKINGS_API_URL = (import.meta.env.VITE_ACCOUNT_API_URL || "http://127.0.0.1:8000/api/accounts")
  .replace(/\/accounts\/?$/, "/bookings");

function normalizeStudentId(value) {
  return String(value || "guest").trim().toLowerCase();
}

async function requestBookings(url, method = "GET", body) {
  const response = await fetch(BOOKINGS_API_URL + url, {
    method,
    ...(body === undefined ? {} : {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  });
  let result = {};
  try {
    result = await response.json();
  } catch {
    // The API may send an empty response for successful delete operations.
  }
  if (!response.ok) {
    throw new Error(result.detail || result.error || "The booking request could not be completed.");
  }
  return result;
}

function normalizeBookings(bookings) {
  return bookings
    .filter((booking) => (
      booking
      && typeof booking === "object"
      && !Array.isArray(booking)
      && typeof booking.id !== "undefined"
      && typeof booking.propertyId !== "undefined"
    ))
    .map((booking) => ({
      ...booking,
      studentId: normalizeStudentId(booking.studentId),
      studentName: typeof booking.studentName === "string" ? booking.studentName : "Student",
      status: ["pending", "accepted", "declined"].includes(booking.status) ? booking.status : "pending",
    }));
}

function readStoredBookings() {
  const stored = localStorage.getItem(BOOKINGS_KEY);
  if (!stored) return [];
  const bookings = JSON.parse(stored);
  if (!Array.isArray(bookings)) throw new Error("Saved booking data must be a list.");
  return normalizeBookings(bookings);
}

function migrateLegacyBookings() {
  if (localStorage.getItem(MIGRATION_KEY) === "true") return;

  const allBookings = new Map();
  const storedBookings = localStorage.getItem(BOOKINGS_KEY);
  if (storedBookings) {
    const existing = JSON.parse(storedBookings);
    if (!Array.isArray(existing)) throw new Error("Saved booking data must be a list.");
    existing.forEach((booking) => {
      if (booking && typeof booking === "object" && typeof booking.id !== "undefined") {
        const studentId = normalizeStudentId(booking.studentId);
        allBookings.set(`${studentId}:${booking.id}`, { ...booking, studentId });
      }
    });
  }

  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (!key?.startsWith("staymate:") || !key.endsWith(":bookings")) continue;
    try {
      const studentId = normalizeStudentId(decodeURIComponent(key.slice("staymate:".length, -":bookings".length)));
      const legacyBookings = JSON.parse(localStorage.getItem(key));
      if (!Array.isArray(legacyBookings)) continue;
      legacyBookings.forEach((booking) => {
        if (booking && typeof booking === "object" && typeof booking.id !== "undefined") {
          const mapKey = `${studentId}:${booking.id}`;
          if (!allBookings.has(mapKey)) allBookings.set(mapKey, { ...booking, studentId });
        }
      });
    } catch (error) {
      console.error(`Could not migrate booking data for "${key}".`, error);
    }
  }

  if (allBookings.size > 0) {
    localStorage.setItem(BOOKINGS_KEY, JSON.stringify([...allBookings.values()]));
  }
  localStorage.setItem(MIGRATION_KEY, "true");
}

function getScopeKey(scope = {}) {
  if (scope.studentId) return `student:${normalizeStudentId(scope.studentId)}`;
  if (scope.ownerId) return `owner:${normalizeStudentId(scope.ownerId)}`;
  return "";
}

async function fetchScopedBookings(scope = {}) {
  const params = new URLSearchParams();
  if (scope.studentId) {
    const studentId = normalizeStudentId(scope.studentId);
    migrateLegacyBookings();
    const cachedBookings = readStoredBookings().filter((booking) => normalizeStudentId(booking.studentId) === studentId);
    const migrationKey = SERVER_MIGRATION_PREFIX + encodeURIComponent(studentId);
    if (localStorage.getItem(migrationKey) !== "true") {
      await requestBookings("/migrate", "POST", { studentId, bookings: cachedBookings });
      localStorage.setItem(migrationKey, "true");
    }
    params.set("studentId", studentId);
  } else if (scope.ownerId) {
    params.set("ownerId", normalizeStudentId(scope.ownerId));
  } else {
    return { bookings: [], error: "", scopeKey: "" };
  }

  const result = await requestBookings(`?${params.toString()}`);
  return {
    bookings: normalizeBookings(Array.isArray(result.bookings) ? result.bookings : []),
    error: "",
    scopeKey: getScopeKey(scope),
  };
}

export const loadBookings = createAsyncThunk(
  "bookings/load",
  async (scope = {}) => fetchScopedBookings(scope),
  { condition: (_, { getState }) => getState().bookings.status !== "loading" }
);

export const createBooking = createAsyncThunk(
  "bookings/create",
  async ({ studentId, studentProfile, property }) => {
    if (!property || typeof property.id === "undefined") {
      throw new Error("Choose a valid property before requesting a booking.");
    }
    const normalizedId = normalizeStudentId(studentId);
    if (normalizedId === "guest") {
      throw new Error("Sign in to your student account before requesting a booking.");
    }
    const existing = await fetchScopedBookings({ studentId: normalizedId });
    const pending = existing.bookings.find((booking) => (
      String(booking.propertyId) === String(property.id) && booking.status === "pending"
    ));
    if (pending) return existing;

    await requestBookings("", "POST", { studentId: normalizedId, studentProfile, property });
    return fetchScopedBookings({ studentId: normalizedId });
  }
);

export const updateBookingStatus = createAsyncThunk(
  "bookings/updateStatus",
  async ({ bookingId, status, ownerId }) => {
    if (!["pending", "accepted", "declined"].includes(status)) {
      throw new Error("Choose a valid booking status.");
    }
    if (!ownerId) throw new Error("Could not identify the signed-in owner.");
    await requestBookings(`/${encodeURIComponent(bookingId)}`, "PATCH", { status, ownerId });
    return fetchScopedBookings({ ownerId });
  }
);

const initialState = {
  items: [],
  status: "idle",
  mutationStatus: "idle",
  error: "",
  scopeKey: "",
};

const bookingSlice = createSlice({
  name: "bookings",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadBookings.pending, (state, action) => {
        state.status = "loading";
        state.error = "";
        state.scopeKey = getScopeKey(action.meta.arg);
      })
      .addCase(loadBookings.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.items = action.payload.bookings;
        state.error = action.payload.error;
        state.scopeKey = action.payload.scopeKey;
      })
      .addCase(loadBookings.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.error.message || "Could not load booking requests.";
      })
      .addCase(createBooking.pending, (state) => {
        state.mutationStatus = "loading";
        state.error = "";
      })
      .addCase(createBooking.fulfilled, (state, action) => {
        state.mutationStatus = "succeeded";
        state.items = action.payload.bookings;
        state.scopeKey = action.payload.scopeKey;
      })
      .addCase(createBooking.rejected, (state, action) => {
        state.mutationStatus = "failed";
        state.error = action.error.message || "Could not create this booking request.";
      })
      .addCase(updateBookingStatus.pending, (state) => {
        state.mutationStatus = "loading";
        state.error = "";
      })
      .addCase(updateBookingStatus.fulfilled, (state, action) => {
        state.mutationStatus = "succeeded";
        state.items = action.payload.bookings;
        state.scopeKey = action.payload.scopeKey;
      })
      .addCase(updateBookingStatus.rejected, (state, action) => {
        state.mutationStatus = "failed";
        state.error = action.error.message || "Could not update this booking request.";
      });
  },
});

export default bookingSlice.reducer;

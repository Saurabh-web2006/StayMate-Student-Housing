import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

export const BOOKINGS_KEY = "staymateBookings";
const MIGRATION_KEY = "staymateBookingsMigratedV1";
export const MIGRATION_ERROR_KEY = "staymateBookingsMigrationError";

function normalizeStudentId(value) {
  return String(value || "guest").trim().toLowerCase();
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
  try {
    const stored = localStorage.getItem(BOOKINGS_KEY);
    if (!stored) return [];
    const bookings = JSON.parse(stored);
    if (!Array.isArray(bookings)) throw new Error("Saved booking data must be a list.");
    return normalizeBookings(bookings);
  } catch (error) {
    console.error("Could not read shared booking data.", error);
    throw new Error("Could not read saved booking requests from this browser.", { cause: error });
  }
}

function migrateLegacyBookings() {
  if (localStorage.getItem(MIGRATION_KEY) === "true") return 0;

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

  const legacyKeys = [];
  let skippedRecords = 0;
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (!key?.startsWith("staymate:") || !key.endsWith(":bookings")) continue;
    legacyKeys.push(key);
  }

  legacyKeys.forEach((key) => {
    try {
      const studentId = normalizeStudentId(decodeURIComponent(key.slice("staymate:".length, -":bookings".length)));
      const legacyBookings = JSON.parse(localStorage.getItem(key));
      if (!Array.isArray(legacyBookings)) throw new Error(`Booking data for "${key}" must be a list.`);
      legacyBookings.forEach((booking) => {
        if (booking && typeof booking === "object" && typeof booking.id !== "undefined") {
          const mapKey = `${studentId}:${booking.id}`;
          if (!allBookings.has(mapKey)) {
            allBookings.set(mapKey, {
              ...booking,
              studentId,
              studentName: typeof booking.studentName === "string" ? booking.studentName : "Student",
            });
          }
        }
      });
    } catch (error) {
      console.error(`Could not migrate booking data for "${key}".`, error);
      skippedRecords += 1;
    }
  });

  if (allBookings.size > 0) {
    localStorage.setItem(BOOKINGS_KEY, JSON.stringify([...allBookings.values()]));
  }
  localStorage.setItem(MIGRATION_KEY, "true");
  return skippedRecords;
}

function assertBookingStorageIsUsable() {
  const migrationError = localStorage.getItem(MIGRATION_ERROR_KEY);
  if (migrationError) throw new Error(migrationError);
}

function writeBookings(bookings) {
  localStorage.setItem(BOOKINGS_KEY, JSON.stringify(bookings));
}

export const loadBookings = createAsyncThunk(
  "bookings/load",
  async () => {
    try {
      const skippedRecords = migrateLegacyBookings();
      if (skippedRecords) {
        localStorage.setItem(
          MIGRATION_ERROR_KEY,
          "Some older booking requests could not be read. Other requests are available."
        );
      }
    } catch (error) {
      console.error("Could not migrate existing booking requests.", error);
      try {
        localStorage.setItem(
          MIGRATION_ERROR_KEY,
          "Could not migrate your older booking requests. Existing booking data has been preserved."
        );
      } catch (storageError) {
        console.error("Could not save booking migration status.", storageError);
      }
    }

    return {
      bookings: readStoredBookings(),
      error: localStorage.getItem(MIGRATION_ERROR_KEY) || "",
    };
  },
  {
    condition: (_, { getState }) => getState().bookings.status !== "loading",
  }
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
    assertBookingStorageIsUsable();
    const currentBookings = readStoredBookings();
    const existing = currentBookings.find((booking) => (
      normalizeStudentId(booking.studentId) === normalizedId
      && String(booking.propertyId) === String(property.id)
      && booking.status === "pending"
    ));
    if (existing) return currentBookings;

    const booking = {
      id: `${property.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      propertyId: property.id,
      name: property.name || "Property",
      location: property.location || "",
      image: property.image || "",
      price: Number(property.price) || 0,
      type: property.type || "",
      room: property.room || "",
      studentId: normalizedId,
      studentName: studentProfile?.name || "Student",
      studentProfile: studentProfile && {
        name: studentProfile.name || "",
        age: studentProfile.age ?? "",
        gender: studentProfile.gender || "",
        college: studentProfile.college || "",
        course: studentProfile.course || "",
        location: studentProfile.location || "",
        food: studentProfile.food || "",
        lifestyle: studentProfile.lifestyle || "",
        cleanliness: studentProfile.cleanliness || "",
        budget: studentProfile.budget ?? "",
      },
      requestedAt: new Date().toISOString(),
      status: "pending",
    };
    const bookings = [booking, ...currentBookings];
    writeBookings(bookings);
    return bookings;
  }
);

export const updateBookingStatus = createAsyncThunk(
  "bookings/updateStatus",
  async ({ bookingId, status }) => {
    if (!["pending", "accepted", "declined"].includes(status)) {
      throw new Error("Choose a valid booking status.");
    }
    assertBookingStorageIsUsable();
    const currentBookings = readStoredBookings();
    if (!currentBookings.some((booking) => String(booking.id) === String(bookingId))) {
      throw new Error("This booking request could not be found.");
    }
    const bookings = currentBookings.map((booking) => (
      String(booking.id) === String(bookingId)
        ? { ...booking, status, statusUpdatedAt: new Date().toISOString() }
        : booking
    ));
    writeBookings(bookings);
    return bookings;
  }
);

const initialState = {
  items: [],
  status: "idle",
  mutationStatus: "idle",
  error: "",
};

const bookingSlice = createSlice({
  name: "bookings",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadBookings.pending, (state) => {
        state.status = "loading";
        state.error = "";
      })
      .addCase(loadBookings.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.items = action.payload.bookings;
        state.error = action.payload.error;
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
        state.items = action.payload;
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
        state.items = action.payload;
      })
      .addCase(updateBookingStatus.rejected, (state, action) => {
        state.mutationStatus = "failed";
        state.error = action.error.message || "Could not update this booking request.";
      });
  },
});

export default bookingSlice.reducer;

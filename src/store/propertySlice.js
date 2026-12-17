import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

const API_URL = import.meta.env?.VITE_API_URL || "http://localhost:3001/properties";

async function request(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
  });
  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Request failed (${response.status})`);
  }
  if (response.status === 204) return null;
  return response.json();
}

export const fetchProperties = createAsyncThunk(
  "properties/fetchAll",
  async () => {
    try {
      const data = await request(API_URL);
      if (!Array.isArray(data)) {
        throw new Error("The property service returned an invalid listing list.");
      }
      return data;
    } catch (error) {
      throw new Error(
        `Could not load properties${error.message ? `: ${error.message}` : ""}. Make sure JSON Server is running on port 3001, then refresh.`,
        { cause: error }
      );
    }
  },
  {
    condition: (_, { getState }) => getState().properties.status !== "loading",
  }
);

function propertyPayload(values) {
  const name = String(values.name ?? "").trim();
  const location = String(values.location ?? "").trim();
  const price = Number(values.price);
  const rating = Number(values.rating || 0);
  const reviews = Number(values.reviews || 0);
  if (!name || !location) throw new Error("Enter a property name and location.");
  if (!String(values.price ?? "").trim() || !Number.isFinite(price) || price < 0) {
    throw new Error("Enter a valid monthly rent.");
  }
  if (!Number.isFinite(rating) || rating < 0 || rating > 5) {
    throw new Error("Rating must be between 0 and 5.");
  }
  if (!Number.isSafeInteger(reviews) || reviews < 0) {
    throw new Error("Reviews must be a whole number of zero or more.");
  }
  const amenities = Array.isArray(values.amenities)
    ? values.amenities
    : String(values.amenities || "").split(",").map((item) => item.trim()).filter(Boolean);
  return { ...values, name, location, price, rating, reviews, amenities };
}

export const addProperty = createAsyncThunk("properties/add", async (values) => {
  const ownerId = String(values?.ownerId ?? "").trim();
  if (!ownerId) throw new Error("Cannot add a property without a signed-in owner.");
  return request(API_URL, {
    method: "POST",
    body: JSON.stringify({ ...propertyPayload(values), ownerId }),
  });
});

export const updateProperty = createAsyncThunk("properties/update", async ({ id, values }) => request(API_URL + "/" + encodeURIComponent(id), {
  method: "PATCH",
  body: JSON.stringify(propertyPayload(values)),
}));

export const deleteProperty = createAsyncThunk("properties/delete", async (id) => {
  await request(`${API_URL}/${encodeURIComponent(id)}`, { method: "DELETE" });
  return id;
});

const initialState = {
  items: [],
  status: "idle",
  error: "",
  mutationStatus: "idle",
  mutationError: "",
};

const propertySlice = createSlice({
  name: "properties",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchProperties.pending, (state) => {
        state.status = "loading";
        state.error = "";
      })
      .addCase(fetchProperties.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.items = action.payload;
        state.error = "";
      })
      .addCase(fetchProperties.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.error.message || "Could not load properties.";
      })
      .addCase(addProperty.pending, (state) => {
        state.mutationStatus = "loading";
        state.mutationError = "";
      })
      .addCase(addProperty.fulfilled, (state, action) => {
        state.mutationStatus = "succeeded";
        state.items.unshift(action.payload);
      })
      .addCase(addProperty.rejected, (state, action) => {
        state.mutationStatus = "failed";
        state.mutationError = action.error.message || "Could not add this property.";
      })
      .addCase(updateProperty.pending, (state) => {
        state.mutationStatus = "loading";
        state.mutationError = "";
      })
      .addCase(updateProperty.fulfilled, (state, action) => {
        state.mutationStatus = "succeeded";
        state.items = state.items.map((item) => (
          String(item.id) === String(action.payload.id) ? action.payload : item
        ));
      })
      .addCase(updateProperty.rejected, (state, action) => {
        state.mutationStatus = "failed";
        state.mutationError = action.error.message || "Could not update this property.";
      })
      .addCase(deleteProperty.pending, (state) => {
        state.mutationStatus = "loading";
        state.mutationError = "";
      })
      .addCase(deleteProperty.fulfilled, (state, action) => {
        state.mutationStatus = "succeeded";
        state.items = state.items.filter((item) => String(item.id) !== String(action.payload));
      })
      .addCase(deleteProperty.rejected, (state, action) => {
        state.mutationStatus = "failed";
        state.mutationError = action.error.message || "Could not delete this property.";
      });
  },
});

export default propertySlice.reducer;

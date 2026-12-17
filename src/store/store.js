import { configureStore } from "@reduxjs/toolkit";
import bookingReducer from "./bookingSlice";
import propertyReducer from "./propertySlice";

export const store = configureStore({
  reducer: {
    bookings: bookingReducer,
    properties: propertyReducer,
  },
});

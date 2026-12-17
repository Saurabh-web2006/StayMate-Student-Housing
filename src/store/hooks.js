import { useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  createBooking as createBookingAction,
  loadBookings,
  updateBookingStatus as updateBookingStatusAction,
} from "./bookingSlice";
import {
  addProperty as addPropertyAction,
  deleteProperty as deletePropertyAction,
  fetchProperties,
  updateProperty as updatePropertyAction,
} from "./propertySlice";
import { selectPropertyBookings, selectStudentBookings } from "./bookingSelectors";

export function useProperties() {
  const dispatch = useDispatch();
  const properties = useSelector((state) => state.properties.items);
  const status = useSelector((state) => state.properties.status);
  const error = useSelector((state) => state.properties.error);
  const mutationStatus = useSelector((state) => state.properties.mutationStatus);
  const mutationError = useSelector((state) => state.properties.mutationError);

  const refreshProperties = useCallback(
    () => dispatch(fetchProperties()),
    [dispatch]
  );
  const addProperty = useCallback(
    (values) => dispatch(addPropertyAction(values)).unwrap(),
    [dispatch]
  );
  const updateProperty = useCallback(
    (id, values) => dispatch(updatePropertyAction({ id, values })).unwrap(),
    [dispatch]
  );
  const deleteProperty = useCallback(
    (id) => dispatch(deletePropertyAction(id)).unwrap(),
    [dispatch]
  );

  return {
    properties,
    loading: status === "idle" || status === "loading",
    error,
    mutationStatus,
    mutationError,
    refreshProperties,
    addProperty,
    updateProperty,
    deleteProperty,
  };
}

export function useBookings() {
  const dispatch = useDispatch();
  const bookings = useSelector((state) => state.bookings.items);
  const status = useSelector((state) => state.bookings.status);
  const mutationStatus = useSelector((state) => state.bookings.mutationStatus);
  const error = useSelector((state) => state.bookings.error);

  const refreshBookings = useCallback(
    (scope = {}) => dispatch(loadBookings(scope)),
    [dispatch]
  );
  const getStudentBookings = useCallback((studentId) => {
    return selectStudentBookings(bookings, studentId);
  }, [bookings]);

  const getPropertyBookings = useCallback((properties) => {
    return selectPropertyBookings(bookings, properties);
  }, [bookings]);

  const createBooking = useCallback(
    (studentId, studentProfile, property) => dispatch(
      createBookingAction({ studentId, studentProfile, property })
    ).unwrap(),
    [dispatch]
  );
  const updateBookingStatus = useCallback(
    (bookingId, status, ownerId) => dispatch(updateBookingStatusAction({ bookingId, status, ownerId })).unwrap(),
    [dispatch]
  );

  return {
    bookings,
    loading: status === "idle" || status === "loading",
    mutationStatus,
    error,
    refreshBookings,
    getStudentBookings,
    getPropertyBookings,
    createBooking,
    updateBookingStatus,
  };
}

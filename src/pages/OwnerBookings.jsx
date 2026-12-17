import { useState } from "react";
import { Link } from "react-router-dom";
import { useBookings, useProperties } from "../store/hooks";
import { getOwnedProperties } from "./ownerUtils";
import "./owner/OwnerPages.css";

function formatRequestedDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export default function OwnerBookings({ ownerId }) {
  const { properties, loading: propertiesLoading, error: propertiesError, refreshProperties } = useProperties();
  const {
    getPropertyBookings,
    loading: bookingsLoading,
    error: bookingsError,
    refreshBookings,
    updateBookingStatus,
  } = useBookings();
  const [actionError, setActionError] = useState("");
  const [updatingId, setUpdatingId] = useState("");
  const ownedProperties = getOwnedProperties(properties, ownerId);
  const bookings = getPropertyBookings(ownedProperties);
  const loading = propertiesLoading || bookingsLoading;
  const error = actionError || propertiesError || bookingsError;

  const changeStatus = async (booking, status) => {
    setActionError("");
    setUpdatingId(String(booking.id));
    try {
      await updateBookingStatus(booking.id, status, ownerId);
    } catch (updateError) {
      setActionError(updateError.message || "Could not update this booking request.");
    } finally {
      setUpdatingId("");
    }
  };

  const retry = () => {
    refreshProperties();
    refreshBookings({ ownerId });
  };

  return (
    <section className="owner-content">
      <div className="owner-heading-row">
        <div><p className="owner-eyebrow">STUDENT REQUESTS</p><h1>Booking requests</h1><p className="owner-muted">Review requests for your properties and update their status.</p></div>
      </div>
      {error && <div className="owner-alert owner-alert-error" role="alert">{error} <button className="owner-btn owner-btn-light" onClick={retry} type="button">Try again</button></div>}

      <section className="owner-panel">
        <div className="owner-panel-heading"><div><h2>Requests</h2><p className="owner-muted">{bookings.filter((booking) => booking.status === "pending").length} pending</p></div></div>
        {loading ? <p className="owner-empty" role="status">Loading booking requests…</p> : ownedProperties.length === 0 ? (
          <div className="owner-empty"><h3>No properties yet</h3><p>Add a property before students can send booking requests.</p><Link className="owner-btn owner-btn-primary" to="/owner/properties/new">Add property</Link></div>
        ) : bookings.length === 0 ? (
          <div className="owner-empty"><div className="owner-empty-icon">▤</div><h3>No booking requests yet</h3><p>Requests for your properties will appear here.</p></div>
        ) : (
          <div className="owner-table-wrap">
            <table className="owner-table owner-bookings-table">
              <thead><tr><th>Student</th><th>Property</th><th>Requested</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {bookings.map((booking) => (
                  <tr key={booking.id}>
                    <td><div className="owner-property-name">{booking.studentName || "Student"}</div><div className="owner-property-type">{booking.studentProfile?.college || "College not provided"}</div></td>
                    <td><div className="owner-property-name">{booking.name || "Property"}</div><div className="owner-property-type">{booking.location || "Location not provided"}</div></td>
                    <td>{formatRequestedDate(booking.requestedAt)}</td>
                    <td><span className={`owner-status ${booking.status === "accepted" ? "is-available" : booking.status === "declined" ? "is-unavailable" : "is-pending"}`}>{booking.status || "pending"}</span></td>
                    <td>
                      {booking.status === "pending" ? (
                        <div className="owner-row-actions">
                          <button className="owner-btn owner-btn-small owner-btn-primary" disabled={updatingId === String(booking.id)} onClick={() => changeStatus(booking, "accepted")} type="button">{updatingId === String(booking.id) ? "Saving…" : "Accept"}</button>
                          <button className="owner-btn owner-btn-small owner-btn-danger" disabled={updatingId === String(booking.id)} onClick={() => changeStatus(booking, "declined")} type="button">Decline</button>
                        </div>
                      ) : <span className="owner-property-type">No action needed</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  );
}

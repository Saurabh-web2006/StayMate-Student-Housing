import { Link } from "react-router-dom";
import { useBookings, useProperties } from "../store/hooks";
import { getOwnedProperties, isPropertyAvailable } from "./ownerUtils";
import "./owner/OwnerPages.css";

export default function OwnerOverview({ ownerId }) {
  const {
    properties,
    loading: propertiesLoading,
    error: propertiesError,
    refreshProperties,
  } = useProperties();
  const {
    getPropertyBookings,
    loading: bookingsLoading,
    error: bookingsError,
    refreshBookings,
  } = useBookings();
  const loading = propertiesLoading || bookingsLoading;
  const error = propertiesError || bookingsError;
  const retry = () => {
    refreshProperties();
    refreshBookings();
  };
  const ownedProperties = getOwnedProperties(properties, ownerId);
  const bookings = getPropertyBookings(ownedProperties);
  const pendingBookings = bookings.filter((booking) => booking.status === "pending").length;
  const availableProperties = ownedProperties.filter(isPropertyAvailable).length;
  const averageRent = ownedProperties.length
    ? Math.round(ownedProperties.reduce((sum, property) => sum + Number(property.price || 0), 0) / ownedProperties.length)
    : 0;

  return (
    <section className="owner-content">
      <div className="owner-heading-row">
        <div>
          <p className="owner-eyebrow">OWNER WORKSPACE</p>
          <h1>Welcome back</h1>
          <p className="owner-muted">Your properties, booking requests, and conversations at a glance.</p>
        </div>
        <Link className="owner-btn owner-btn-primary" to="/owner/properties/new">＋ Add property</Link>
      </div>

      {error && (
        <div className="owner-alert owner-alert-error" role="alert">
          {error} <button className="owner-btn owner-btn-light" onClick={retry} type="button">Try again</button>
        </div>
      )}

      {loading ? (
        <div className="owner-panel owner-empty" role="status">Loading your workspace…</div>
      ) : (
        <>
          <div className="owner-stat-grid">
            <article className="owner-stat-card"><span>Your properties</span><strong>{ownedProperties.length}</strong><small>Listings you manage</small></article>
            <article className="owner-stat-card"><span>Available listings</span><strong>{availableProperties}</strong><small>Open for student requests</small></article>
            <article className="owner-stat-card"><span>Pending requests</span><strong>{pendingBookings}</strong><small>Awaiting your response</small></article>
          </div>

          <div className="owner-overview-grid">
            <section className="owner-panel">
              <div className="owner-panel-heading">
                <div><h2>Property snapshot</h2><p className="owner-muted">Average monthly rent: ₹{averageRent.toLocaleString("en-IN")}</p></div>
                <Link className="owner-back-link" to="/owner/properties">Manage properties →</Link>
              </div>
              {ownedProperties.length ? (
                <ul className="owner-overview-list">
                  {ownedProperties.slice(0, 4).map((property) => (
                    <li key={property.id}>
                      <span className="owner-overview-property-icon" aria-hidden="true">⌂</span>
                      <div><strong>{property.name || "Untitled property"}</strong><span>{property.location || "Location not set"}</span></div>
                      <strong>₹{Number(property.price || 0).toLocaleString("en-IN")}<small>/mo</small></strong>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="owner-empty owner-empty-compact">
                  <h3>No properties listed yet</h3>
                  <p>Add a listing to start receiving student requests.</p>
                  <Link className="owner-btn owner-btn-primary" to="/owner/properties/new">Add your first property</Link>
                </div>
              )}
            </section>

            <section className="owner-panel owner-quick-links">
              <h2>Quick tasks</h2>
              <Link to="/owner/bookings"><span aria-hidden="true">▤</span><div><strong>Review bookings</strong><small>{pendingBookings ? `${pendingBookings} need your attention` : "Check current requests"}</small></div><b>→</b></Link>
              <Link to="/owner/messages"><span aria-hidden="true">✉</span><div><strong>Open messages</strong><small>Continue student conversations</small></div><b>→</b></Link>
              <Link to="/owner/properties/new"><span aria-hidden="true">＋</span><div><strong>Add a property</strong><small>Create a new student listing</small></div><b>→</b></Link>
            </section>
          </div>
        </>
      )}
    </section>
  );
}

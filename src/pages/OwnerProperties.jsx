import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useProperties } from "../store/hooks";
import { getOwnedProperties, getPropertyStatusLabel, isPropertyAvailable } from "./ownerUtils";
import "./owner/OwnerPages.css";

export default function OwnerProperties({ ownerId }) {
  const { properties, loading, error, deleteProperty, refreshProperties } = useProperties();
  const [actionError, setActionError] = useState("");
  const navigate = useNavigate();
  const ownedProperties = getOwnedProperties(properties, ownerId);

  console.log("OWNER CHECK:", {
  ownerId,
  propertyCount: properties.length,
  propertyOwnerIds: properties.map((property) => property.ownerId),
});

  const remove = async (property) => {
    if (!window.confirm(`Delete “${property.name || "this property"}”?`)) return;
    setActionError("");
    try {
      await deleteProperty(property.id);
    } catch (deleteError) {
      setActionError(deleteError.message || "Could not delete this property.");
    }
  };

  return (
    <section className="owner-content">
      <div className="owner-heading-row">
        <div><p className="owner-eyebrow">PROPERTY MANAGEMENT</p><h1>My properties</h1><p className="owner-muted">Manage the listings connected to your owner account.</p></div>
        <Link className="owner-btn owner-btn-primary" to="/owner/properties/new">＋ Add property</Link>
      </div>

      {(error || actionError) && (
        <div className="owner-alert owner-alert-error" role="alert">
          {actionError || error} {!actionError && <button className="owner-btn owner-btn-light" onClick={refreshProperties} type="button">Try again</button>}
        </div>
      )}

      <section className="owner-panel">
        <div className="owner-panel-heading">
          <div><h2>Listings</h2><p className="owner-muted">{ownedProperties.length} properties</p></div>
        </div>
        {loading ? <p className="owner-empty" role="status">Loading properties…</p> : ownedProperties.length === 0 ? (
          <div className="owner-empty">
            <div className="owner-empty-icon">⌂</div><h3>No properties to show</h3>
            <p>Only listings created by your owner account appear here.</p>
            <Link className="owner-btn owner-btn-primary" to="/owner/properties/new">＋ Add your first property</Link>
          </div>
        ) : (
          <div className="owner-table-wrap">
            <table className="owner-table">
              <thead><tr><th>Property</th><th>Location</th><th>Monthly rent</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {ownedProperties.map((property) => (
                  <tr key={property.id}>
                    <td><div className="owner-property-name">{property.name || "Untitled property"}</div><div className="owner-property-type">{property.type || "PG / Flat"}</div></td>
                    <td>{property.location || "—"}</td>
                    <td>₹{Number(property.price || 0).toLocaleString("en-IN")}</td>
                    <td><span className={`owner-status ${isPropertyAvailable(property) ? "is-available" : "is-unavailable"}`}>{getPropertyStatusLabel(property)}</span></td>
                    <td><div className="owner-row-actions"><button className="owner-btn owner-btn-small owner-btn-light" onClick={() => navigate(`/owner/properties/${property.id}/edit`)} type="button">Edit</button><button className="owner-btn owner-btn-small owner-btn-danger" onClick={() => remove(property)} type="button">Delete</button></div></td>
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

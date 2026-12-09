import { Link, useNavigate, useParams } from "react-router-dom";
import { useState } from "react";
import { useProperties } from "../../store/hooks";
import PropertyForm from "./PropertyForm";
import "./OwnerPages.css";

export default function EditProperty({ ownerId }) {
  const { id } = useParams();
  const { properties, loading, error, refreshProperties, updateProperty } = useProperties();
  const property = properties.find((item) => (
    String(item.id) === String(id)
    && String(item.ownerId || "") === String(ownerId || "")
  ));

  if (loading) {
    return (
      <section className="owner-content owner-form-content">
        <p className="owner-eyebrow">PROPERTY MANAGEMENT</p>
        <h1>Edit property</h1>
        <div className="owner-panel owner-empty" role="status">Loading property…</div>
      </section>
    );
  }

  if (error || !property) {
    return (
      <section className="owner-content owner-form-content">
        <p className="owner-eyebrow">PROPERTY MANAGEMENT</p>
        <h1>Edit property</h1>
        {error ? (
          <div className="owner-alert owner-alert-error" role="alert">
            {error} <button className="owner-btn owner-btn-light" onClick={refreshProperties} type="button">Try again</button>
          </div>
        ) : (
          <div className="owner-panel owner-empty">
            <h3>Property not found</h3>
            <p>This property is unavailable or does not belong to your account.</p>
            <Link className="owner-btn owner-btn-primary" to="/owner/properties">Return to my properties</Link>
          </div>
        )}
      </section>
    );
  }

  return <EditPropertyForm key={`${id}:${property.id}`} property={property} ownerId={ownerId} updateProperty={updateProperty} />;
}

function EditPropertyForm({ property, ownerId, updateProperty }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const id = property.id;
  const [formValues, setFormValues] = useState(() => ({
    name: property.name || "",
    type: property.type || "PG",
    location: property.location || "",
    distance: property.distance || "",
    price: property.price ?? "",
    rating: property.rating ?? 0,
    reviews: property.reviews ?? 0,
    status: property.status || "Available",
    amenities: Array.isArray(property.amenities) ? property.amenities.join(", ") : property.amenities || "",
    description: property.description || "",
    image: property.image || "",
  }));

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await updateProperty(id, {
        ...formValues,
        ownerId,
        price: Number(formValues.price),
        rating: Number(formValues.rating || 0),
        reviews: Number(formValues.reviews || 0),
        amenities: formValues.amenities.split(",").map((item) => item.trim()).filter(Boolean),
      });
      navigate("/owner/properties");
    } catch (submitError) {
      setError(submitError.message || "Unable to update property.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="owner-content owner-form-content">
      <div className="owner-form-navigation"><Link className="owner-back-link" to="/owner/properties">← My properties</Link></div>
      <p className="owner-eyebrow">PROPERTY MANAGEMENT</p>
      <h1>Edit property</h1>
      <p className="owner-muted">Update the listing details and save your changes.</p>
      {error && <div className="owner-alert owner-alert-error" role="alert">{error}</div>}
      <PropertyForm
        values={formValues}
        setValues={setFormValues}
        onSubmit={submit}
        onCancel={() => navigate("/owner/properties")}
        saving={saving}
        submitLabel="Save changes"
      />
    </section>
  );
}

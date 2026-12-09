import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import { useProperties } from "../../store/hooks";
import PropertyForm from "./PropertyForm";
import "./OwnerPages.css";

const blank = {
  name: "",
  type: "PG",
  location: "",
  distance: "",
  price: "",
  rating: "0",
  reviews: "0",
  status: "Available",
  amenities: "",
  description: "",
  image: "",
};

export default function AddProperty({ ownerId }) {
  const [values, setValues] = useState(blank);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const { addProperty } = useProperties();
  const navigate = useNavigate();

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await addProperty({
        ...values,
        ownerId,
        price: Number(values.price),
        rating: Number(values.rating || 0),
        reviews: Number(values.reviews || 0),
        amenities: values.amenities.split(",").map((item) => item.trim()).filter(Boolean),
      });
      navigate("/owner/properties");
    } catch (submitError) {
      setError(submitError.message || "Unable to save property. Check the API.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="owner-content owner-form-content">
      <div className="owner-form-navigation"><Link className="owner-back-link" to="/owner/properties">← My properties</Link></div>
      <p className="owner-eyebrow">PROPERTY MANAGEMENT</p>
      <h1>Add a property</h1>
      <p className="owner-muted">Enter the details students need to find their next place.</p>
      {error && <div className="owner-alert owner-alert-error" role="alert">{error}</div>}
      <PropertyForm
        values={values}
        setValues={setValues}
        onSubmit={submit}
        onCancel={() => navigate("/owner/properties")}
        saving={saving}
        submitLabel="Add property"
      />
    </section>
  );
}

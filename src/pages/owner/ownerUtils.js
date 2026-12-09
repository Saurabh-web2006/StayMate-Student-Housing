export function getOwnedProperties(properties, ownerId) {
  if (!ownerId) return [];
  return properties.filter((property) => String(property.ownerId || "") === String(ownerId));
}

export function isPropertyAvailable(property) {
  const status = String(property.status || "Available").toLowerCase();
  return status === "available" || status === "active";
}

export function getPropertyStatusLabel(property) {
  return isPropertyAvailable(property) ? "Available" : property.status || "Unavailable";
}

function numericValue(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function matchesBudget(price, budget) {
  if (budget === "Any Budget") return true;
  if (!Number.isFinite(price)) return false;
  if (budget === "Under ₹8,000") return price < 8000;
  if (budget === "₹8,000 - ₹10,000") return price >= 8000 && price <= 10000;
  if (budget === "Above ₹10,000") return price > 10000;
  return true;
}

export function filterAndSortProperties(listings, filters = {}) {
  const {
    search = "",
    budget = "Any Budget",
    roomType = "Any Room",
    pgType = "All",
    sortBy = "recommended",
  } = filters;
  const query = String(search).trim().toLowerCase();

  const filtered = (Array.isArray(listings) ? listings : []).filter((property) => {
    if (!property || typeof property !== "object") return false;
    const name = String(property.name || "").toLowerCase();
    const location = String(property.location || "").toLowerCase();
    const price = Number(property.price);

    return (
      (!query || name.includes(query) || location.includes(query))
      && matchesBudget(price, budget)
      && (roomType === "Any Room" || property.room === roomType)
      && (pgType === "All" || property.type === pgType)
    );
  });

  if (sortBy === "highest-rated") {
    return filtered.sort((first, second) => numericValue(second.rating) - numericValue(first.rating));
  }
  if (sortBy === "price-low-high") {
    return filtered.sort((first, second) => numericValue(first.price) - numericValue(second.price));
  }
  if (sortBy === "price-high-low") {
    return filtered.sort((first, second) => numericValue(second.price) - numericValue(first.price));
  }
  return filtered;
}

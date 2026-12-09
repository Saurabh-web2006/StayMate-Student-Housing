function normalizeStudentId(value) {
  return String(value || "guest").trim().toLowerCase();
}

export function selectStudentBookings(bookings, studentId) {
  const normalizedId = normalizeStudentId(studentId);
  return bookings.filter((booking) => normalizeStudentId(booking.studentId) === normalizedId);
}

export function selectPropertyBookings(bookings, properties) {
  const propertyIds = new Set(properties.map((property) => String(property.id)));
  return bookings
    .filter((booking) => propertyIds.has(String(booking.propertyId)))
    .sort((first, second) => {
      const firstTime = Date.parse(first.requestedAt || "");
      const secondTime = Date.parse(second.requestedAt || "");
      return (Number.isFinite(secondTime) ? secondTime : 0) - (Number.isFinite(firstTime) ? firstTime : 0);
    });
}

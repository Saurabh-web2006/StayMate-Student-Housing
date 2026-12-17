import { Navigate, NavLink, Outlet } from "react-router-dom";
import "./OwnerPages.css";

const ownerSections = [
  { to: "/owner", label: "Overview", icon: "▦", end: true },
  { to: "/owner/properties", label: "My properties", icon: "⌂" },
  { to: "/owner/bookings", label: "Bookings", icon: "▤" },
  { to: "/owner/messages", label: "Messages", icon: "✉" },
];

export default function OwnerDashboard({ ownerProfile, onLogout }) {
  const ownerId = ownerProfile?.ownerId || ownerProfile?.email || ownerProfile?.phone;
  if (!ownerId) return <Navigate to="/owner/login" replace />;

  const accountName = ownerProfile.businessName || ownerProfile.name || ownerProfile.email || "Property owner";

  return (
    <div className="owner-shell owner-dashboard-shell">
      <aside className="owner-sidebar">
        <NavLink to="/owner" className="owner-brand"><span className="owner-brand-word">Stay<span>Mate</span></span></NavLink>
        <p className="owner-sidebar-label">WORKSPACE</p>
        <nav className="owner-nav" aria-label="Owner dashboard">
          {ownerSections.map((section) => (
            <NavLink
              key={section.to}
              to={section.to}
              end={section.end}
              className={({ isActive }) => `owner-nav-link${isActive ? " is-active" : ""}`}
            >
              <span className="owner-nav-icon" aria-hidden="true">{section.icon}</span>
              <span>{section.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="owner-sidebar-footer">
          <div className="owner-account-avatar" aria-hidden="true">{accountName.charAt(0).toUpperCase()}</div>
          <div className="owner-account-name" title={accountName}>{accountName}</div>
          <button className="owner-logout" onClick={onLogout} type="button">Sign out</button>
        </div>
      </aside>

      <div className="owner-dashboard-main">
        <header className="owner-dashboard-topbar">
          <div><span className="owner-topbar-title">Owner portal</span><span className="owner-topbar-caption">Manage your StayMate workspace</span></div>
          <span className="owner-topbar-account">{accountName}</span>
        </header>
        <main className="owner-dashboard-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

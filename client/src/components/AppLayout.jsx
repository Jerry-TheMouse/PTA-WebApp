import { NavLink, Outlet } from "react-router-dom";
import { Megaphone, MessageCircle, Users, School, UserCircle } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import { useNotifications } from "../context/NotificationContext";
import SchoolLogo from "./SchoolLogo";

const getInitials = (user) => {
  if (!user) return "U";
  return `${user.firstName?.[0] || ""}${user.lastName?.[0] || ""}`.toUpperCase() || "U";
};

export default function AppLayout() {
  const { user } = useAuth();
  const { unreadChatCount } = useSocket();
  const { unreadAnnouncements } = useNotifications();

  const navItems =
    user?.role === "admin"
      ? [
          { to: "/announcements", label: "Announcements", icon: Megaphone, badge: 0 },
          { to: "/admin/rooms", label: "Rooms", icon: School, badge: 0 },
          { to: "/admin/users", label: "Users", icon: Users, badge: 0 },
          { to: "/profile", label: "Profile", icon: UserCircle, badge: 0 },
        ]
      : [
          {
            to: "/announcements",
            label: "Announcements",
            icon: Megaphone,
            badge: unreadAnnouncements,
          },
          {
            to: "/chat",
            label: "Group Chat",
            icon: MessageCircle,
            badge: unreadChatCount,
          },
          { to: "/profile", label: "Profile", icon: UserCircle, badge: 0 },
        ];

  return (
    <div className="app-shell">
      {/* Desktop Left Sidebar */}
      <aside className="desktop-sidebar">
        <div className="sidebar-brand">
          <SchoolLogo className="sidebar-brand-logo" fallbackClass="" />
          <div className="sidebar-brand-text">
            <h2>Lamion Walking</h2>
            <span>ANNEX Primary • PTA</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
              >
                <Icon size={19} />
                <span style={{ flex: 1 }}>{item.label}</span>
                {item.badge > 0 && <span className="nav-badge">{item.badge}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-user-chip">
          <div className="avatar-circle" style={{ width: 38, height: 38, fontSize: "0.85rem" }}>
            {user?.profilePhoto ? (
              <img src={user.profilePhoto} alt={user.fullName} />
            ) : (
              getInitials(user)
            )}
          </div>
          <div className="sidebar-user-meta">
            <strong>{user?.fullName}</strong>
            <span>{user?.role}</span>
          </div>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="main-content-wrap">
        {/* Mobile Sticky Top Header */}
        <header className="mobile-topbar">
          <div className="mobile-topbar-left">
            <SchoolLogo className="sidebar-brand-logo" fallbackClass="" />
            <div>
              <div className="mobile-topbar-title">Lamion Walking (ANNEX)</div>
              <div className="mobile-topbar-sub">PTA Portal • {user?.role}</div>
            </div>
          </div>

          <div className="avatar-circle" style={{ width: 34, height: 34, fontSize: "0.8rem" }}>
            {user?.profilePhoto ? (
              <img src={user.profilePhoto} alt={user.fullName} />
            ) : (
              getInitials(user)
            )}
          </div>
        </header>

        <main className="main-container">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="mobile-bottom-nav">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `mobile-nav-link ${isActive ? "active" : ""}`}
            >
              <span style={{ position: "relative", display: "inline-flex" }}>
                <Icon size={21} />
                {item.badge > 0 && <span className="mobile-tab-badge">{item.badge}</span>}
              </span>
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
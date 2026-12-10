import { NavLink } from "react-router-dom";
import { TicketPercent,House,Percent,UserStar,Tags,ChartColumnIncreasing,Ad } from "lucide-react";
const navigationItems = [
  { to: "/dashboard", icon: <House size={18} />, label: "Dashboard" },
  { to: "/discounts", icon: <Percent size={18} />, label: "Discounts" },
  { to: "/discounts-create", icon: <TicketPercent size={18} />, label: "Create Discount" },
  { to: "/influencer", icon: <UserStar size={18} />, label: "Influencer" },
  { to: "/campaign", icon: <Ad size={18} />, label: "Campaign" },
  { to: "/influencer-coupons", icon: <Tags size={18} />, label: "Influencer Coupons" },
  { to: "/influencer-report", icon: <ChartColumnIncreasing size={18} />, label: "Influencer Report" },
];

export default function Sidebar() {
  return (
    <aside className="admin-sidebar">
      <NavLink
        className="sidebar-brand"
        to="/dashboard"
        aria-label="Discount admin home"
      >
        <span className="sidebar-brand-mark">DM</span>
        <span>
          <strong>Discountly</strong>
          <small>ADMIN CONSOLE</small>
        </span>
      </NavLink>

      <nav className="sidebar-navigation" aria-label="Main navigation">
        {navigationItems.map((item) => (
          <NavLink
            className={({ isActive }) =>
              `sidebar-link${isActive ? " is-active" : ""}`
            }
            to={item.to}
            key={item.to}
          >
            {({ isActive }) => (
              <>
                <span className="sidebar-link-icon" aria-hidden="true">{item.icon}</span>
                <span>{item.label}</span>
                {isActive && (
                  <span className="sidebar-active-mark" aria-hidden="true" />
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}

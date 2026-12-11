import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import "./Sidebar.css";
import {
  TicketPercent,
  House,
  Percent,
  UserStar,
  Tags,
  ChartColumnIncreasing,
  ChevronDown,
  List,
  Plus,
} from "lucide-react";

const navigationItems = [
  { to: "/dashboard", icon: <House size={18} />, label: "Dashboard" },
  { to: "/discounts", icon: <Percent size={18} />, label: "Discounts" },
  {
    label: "Campaign",
    icon: <TicketPercent size={18} />,
    children: [
      { to: "/campaigns", icon: <List size={15} />, label: "List" },
      { to: "/discounts-create", icon: <Plus size={15} />, label: "Create" },
    ],
  },
  {
    label: "Influencer",
    icon: <UserStar size={18} />,
    children: [
      { to: "/influencer", icon: <List size={15} />, label: "List" },
      // { to: "/influencer-coupons", icon: <Tags size={15} />, label: "Coupons" },
      {
        to: "/influencer-report",
        icon: <ChartColumnIncreasing size={15} />,
        label: "Report",
      },
    ],
  },
];

function SidebarGroup({ item }) {
  const { pathname } = useLocation();
  const childActive = item.children.some(
    (child) => pathname === child.to || pathname.startsWith(`${child.to}/`)
  );
  const [open, setOpen] = useState(childActive);
  const expanded = open || childActive;
  const submenuId = `submenu-${item.label.toLowerCase()}`;

  return (
    <div className="sidebar-group">
      <button
        type="button"
        className={`sidebar-link sidebar-group-toggle${childActive ? " is-active" : ""}`}
        aria-expanded={expanded}
        aria-controls={submenuId}
        onClick={() => setOpen((current) => !current)}
      >
        <span className="sidebar-link-icon" aria-hidden="true">{item.icon}</span>
        <span>{item.label}</span>
        <ChevronDown
          size={16}
          className={`sidebar-group-chevron${expanded ? " is-expanded" : ""}`}
          aria-hidden="true"
        />
      </button>

      {expanded && (
        <div className="sidebar-submenu" id={submenuId}>
          {item.children.map((child) => (
            <NavLink
              key={child.to}
              to={child.to}
              className={({ isActive }) =>
                `sidebar-link sidebar-sublink${isActive ? " is-active" : ""}`
              }
            >
              <span className="sidebar-link-icon" aria-hidden="true">{child.icon}</span>
              <span>{child.label}</span>
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Sidebar() {
  return (
    <aside className="admin-sidebar">
      <NavLink className="sidebar-brand" to="/dashboard" aria-label="Discount admin home">
        <span className="sidebar-brand-mark">DM</span>
        <span>
          <strong>Discountly</strong>
          <small>ADMIN CONSOLE</small>
        </span>
      </NavLink>

      <nav className="sidebar-navigation" aria-label="Main navigation">
        {navigationItems.map((item) =>
          item.children ? (
            <SidebarGroup item={item} key={item.label} />
          ) : (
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
                  {isActive && <span className="sidebar-active-mark" aria-hidden="true" />}
                </>
              )}
            </NavLink>
          )
        )}
      </nav>
    </aside>
  );
}
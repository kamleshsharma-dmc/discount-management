import { useEffect, useState } from "react";
import { handleRouteClick } from "../navigation";
import "./Sidebar.css";

const navigationItems = [
  { href: "/dashboard", icon: "▦", label: "Dashboard" },
  { href: "/discounts", icon: "%", label: "Discounts" },
];

function getActiveRoute() {
  return window.location.pathname.replace(/\/+$/, "") === "/discounts"
    ? "/discounts"
    : "/dashboard";
}

export default function Sidebar() {
  const [activeHref, setActiveHref] = useState(getActiveRoute);

  useEffect(() => {
    function syncActiveLink() {
      setActiveHref(getActiveRoute());
    }

    syncActiveLink();
    window.addEventListener("popstate", syncActiveLink);
    return () => window.removeEventListener("popstate", syncActiveLink);
  }, []);

  return (
    <aside className="admin-sidebar">
      <a
        className="sidebar-brand"
        href="/dashboard"
        aria-label="Discount admin home"
        onClick={handleRouteClick}
      >
        <span className="sidebar-brand-mark">DM</span>
        <span>
          <strong>Discountly</strong>
          <small>ADMIN CONSOLE</small>
        </span>
      </a>

      <nav className="sidebar-navigation" aria-label="Main navigation">
        {navigationItems.map((item) => (
          <a
            className={`sidebar-link${activeHref === item.href ? " is-active" : ""}`}
            href={item.href}
            aria-current={activeHref === item.href ? "page" : undefined}
            key={item.href}
            onClick={handleRouteClick}
          >
            <span className="sidebar-link-icon" aria-hidden="true">{item.icon}</span>
            <span>{item.label}</span>
            {activeHref === item.href && (
              <span className="sidebar-active-mark" aria-hidden="true" />
            )}
          </a>
        ))}
      </nav>
    </aside>
  );
}

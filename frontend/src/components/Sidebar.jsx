import { useEffect, useState } from "react";
import { handleRouteClick } from "../navigation";
import "./Sidebar.css";
import { TicketPercent,House,Percent,UserStar,Tags,ChartColumnIncreasing } from "lucide-react";
const navigationItems = [
  { href: "/dashboard", icon: <House size={18} />, label: "Dashboard" },
  { href: "/discounts", icon: <Percent size={18} />, label: "Discounts" },
  { href: "/discounts-create", icon: <TicketPercent size={18} />, label: "Create Discount" },
  { href: "/influencer", icon: <UserStar size={18} />, label: "Influencer" },
 { href: "/influencer-coupons", icon: <Tags size={18} />,label: "Influencer Coupons"},
 { href: "/influencer-report",icon: <ChartColumnIncreasing size={18} />, label: "Influencer Report"},
];

function getActiveRoute() {
  const pathname = window.location.pathname.replace(/\/+$/, "") || "/";

  if (pathname === "/discounts") {
    return "/discounts";
  }

  if (
    pathname === "/discounts-create" ||
    pathname === "/discounts-create/form"
  ) {
    return "/discounts-create";
  }

  if(pathname === "/influencer"){
    return "/influencer";
  }

  if (pathname === "/influencer-coupons") {
   return "/influencer-coupons";
  }
  if (pathname === "/influencer-report") {
    return "/influencer-report";
  }

  return "/dashboard";
}

export default function Sidebar() {
  const [activeHref, setActiveHref] = useState(getActiveRoute);

  useEffect(() => {
  function syncActiveLink() {
    setActiveHref(getActiveRoute());
  }

  syncActiveLink();

  window.addEventListener("popstate", syncActiveLink);
  window.addEventListener("routechange", syncActiveLink);

  return () => {
    window.removeEventListener("popstate", syncActiveLink);
    window.removeEventListener("routechange", syncActiveLink);
  };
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

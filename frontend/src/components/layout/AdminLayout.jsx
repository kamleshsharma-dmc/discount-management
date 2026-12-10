
import { useState } from "react";
import Sidebar from "../Sidebar";
import TopMenu from "../TopMenu";
import AdminFooter from "./AdminFooter";

export default function AdminLayout({
  children,
  username,
  pageTitle,
  isDarkTheme,
  onThemeToggle,
  onLogout,
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const closeSidebar = () => {
    setSidebarOpen(false);
  };

  return (
    <div className={`admin-layout${isDarkTheme ? " theme-dark" : ""}`}>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={closeSidebar}
        />
      )}

      {/* Sidebar */}
      <div
        className={`admin-sidebar-wrapper ${
          sidebarOpen ? "is-open" : ""
        }`}
      >
        <Sidebar onNavigate={closeSidebar} />
      </div>

      <div className="admin-main">

        <TopMenu
          username={username}
          pageTitle={pageTitle}
          isDarkTheme={isDarkTheme}
          onThemeToggle={onThemeToggle}
          onLogout={onLogout}
          onMenuClick={() => setSidebarOpen((prev) => !prev)}
          sidebarOpen={sidebarOpen}
        />

        <main
          className={`app-shell dashboard-shell admin-page${
            isDarkTheme ? " theme-dark" : ""
          }`}
        >
          {children}
        </main>

        {/* <AdminFooter /> */}

      </div>
    </div>
  );
}

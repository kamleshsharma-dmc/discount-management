import Sidebar from "../Sidebar";
import TopMenu from "../TopMenu";
import "./AdminTheme.css";
import "./AdminLayout.css";

export default function AdminLayout({
  children,
  username,
  pageTitle,
  isDarkTheme,
  onThemeToggle,
  onLogout,
}) {
  return (
    <div className={`admin-layout${isDarkTheme ? " theme-dark" : ""}`}>
      <Sidebar />
      <div className="admin-main">
        <TopMenu
          username={username}
          pageTitle={pageTitle}
          isDarkTheme={isDarkTheme}
          onThemeToggle={onThemeToggle}
          onLogout={onLogout}
        />
        <main
          className={`app-shell dashboard-shell admin-page${
            isDarkTheme ? " theme-dark" : ""
          }`}
        >
          {children}
        </main>
      </div>
    </div>
  );
}

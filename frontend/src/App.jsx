import { useCallback, useEffect, useRef, useState } from "react";
import {
  fetchDiscountsApi,
  bulkDeactivateApi,
  bulkActivateApi,
  fetchActivityLogsApi,
  clearActivityLogsApi,
  checkAdminSessionApi,
  loginAdminApi,
  logoutAdminApi,
} from "./services/discountApi";
import DiscountTable from "./components/DiscountTable";
import ConfirmModal from "./components/ConfirmModal";
import ActivityLog from "./components/ActivityLog";
import "./App.css";
import "./Dashboard.css";
import "./Auth.css";

function Dashboard({ onLogout, onSessionExpired }) {
  const [discounts, setDiscounts] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [discountFilter, setDiscountFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSuccessMessageExiting, setIsSuccessMessageExiting] = useState(false);
  const [isDarkTheme, setIsDarkTheme] = useState(false);
  const successTimer = useRef(null);
  const successExitTimer = useRef(null);

  useEffect(() => {
    document.documentElement.dataset.theme = isDarkTheme ? "dark" : "light";
  }, [isDarkTheme]);

  useEffect(
    () => () => {
      window.clearTimeout(successTimer.current);
      window.clearTimeout(successExitTimer.current);
    },
    []
  );

  const handleRequestError = useCallback((err) => {
    if (err.status === 401) {
      onSessionExpired();
    } else {
      setError(err.message);
    }
  }, [onSessionExpired]);

  async function loadAll() {
    setError("");
    setLoading(true);
    try {
      const [discountList, logList] = await Promise.all([
        fetchDiscountsApi(),
        fetchActivityLogsApi(),
      ]);
      setDiscounts(discountList);
      setLogs(logList);
      setSelectedIds((prev) => [
        ...discountList
          .filter(
            (discount) =>
              String(discount.status).toUpperCase() === "ACTIVE"
          )
          .map((discount) => discount.id),
        ...prev.filter((id) =>
          discountList.some(
            (discount) =>
              discount.id === id &&
              String(discount.status).toUpperCase() === "EXPIRED"
          )
        ),
      ]);
      return "";
    } catch (err) {
      handleRequestError(err);
      return err.message;
    } finally {
      setLoading(false);
    }
  }

  function showSuccessMessage(message) {
    window.clearTimeout(successTimer.current);
    window.clearTimeout(successExitTimer.current);
    setSuccessMessage(message);
    setIsSuccessMessageExiting(false);
    successTimer.current = window.setTimeout(() => {
      setIsSuccessMessageExiting(true);
      successExitTimer.current = window.setTimeout(() => {
        setSuccessMessage("");
        setIsSuccessMessageExiting(false);
        successTimer.current = null;
        successExitTimer.current = null;
      }, 350);
    }, 30000);
  }

  useEffect(() => {
    let cancelled = false;

    async function loadInitialData() {
      try {
        const [discountList, logList] = await Promise.all([
          fetchDiscountsApi(),
          fetchActivityLogsApi(),
        ]);
        if (cancelled) return;
        setDiscounts(discountList);
        setLogs(logList);
        setSelectedIds((prev) => [
          ...discountList
            .filter(
              (discount) =>
                String(discount.status).toUpperCase() === "ACTIVE"
            )
            .map((discount) => discount.id),
          ...prev.filter((id) =>
            discountList.some(
              (discount) =>
                discount.id === id &&
                String(discount.status).toUpperCase() === "EXPIRED"
            )
          ),
        ]);
      } catch (err) {
        if (!cancelled) handleRequestError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadInitialData();
    return () => {
      cancelled = true;
    };
  }, [handleRequestError]);

  function handleToggleOne(id) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleToggleAll(checked, visibleIds) {
    setSelectedIds((prev) =>
      checked
        ? [...new Set([...prev, ...visibleIds])]
        : prev.filter((id) => !visibleIds.includes(id))
    );
  }

  function handleSelectActive() {
    setSelectedIds(
      discounts
        .filter(
          (discount) =>
            String(discount.status).toUpperCase() === "ACTIVE"
        )
        .map((discount) => discount.id)
    );
    setDiscountFilter("active");
  }

  const unselectedActiveIds = discounts
    .filter(
      (discount) =>
        String(discount.status).toUpperCase() === "ACTIVE" &&
        !selectedIds.includes(discount.id)
    )
    .map((discount) => discount.id);
  const selectedExpiredIds = selectedIds.filter((id) =>
    discounts.some(
      (discount) =>
        discount.id === id &&
        String(discount.status).toUpperCase() === "EXPIRED"
    )
  );

  async function handleConfirmDeactivate() {
    if (!unselectedActiveIds.length) return;
    setSubmitting(true);
    setError("");
    try {
      const results = await bulkDeactivateApi(unselectedActiveIds);
      const successfulResults = results.filter((result) => result.success);
      const failedResults = results.filter((result) => !result.success);
      const succeededIds = successfulResults.map((result) => result.id);

      if (successfulResults.length > 0) {
        const message =
          successfulResults.length === 1
            ? successfulResults[0].message || "Discount deactivated successfully."
            : `${successfulResults.length} discounts deactivated successfully.`;
        showSuccessMessage(message);
      }

      setSelectedIds((prev) => prev.filter((id) => !succeededIds.includes(id)));
      const refreshError = await loadAll();
      if (failedResults.length > 0) {
        const resultError = failedResults
          .map((result) => result.message || "Failed to deactivate a discount.")
          .join(" ");
        setError([resultError, refreshError].filter(Boolean).join(" "));
      }
      setModalOpen(false);
    } catch (err) {
      handleRequestError(err);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleActivateSelected() {
    if (!selectedExpiredIds.length) return;
    setSubmitting(true);
    setError("");
    try {
      const results = await bulkActivateApi(selectedExpiredIds);
      const successfulResults = results.filter((result) => result.success);
      const failedResults = results.filter((result) => !result.success);
      const succeededIds = successfulResults.map((result) => result.id);

      if (successfulResults.length > 0) {
        const message =
          successfulResults.length === 1
            ? successfulResults[0].message || "Discount activated successfully."
            : `${successfulResults.length} discounts activated successfully.`;
        showSuccessMessage(message);
      }

      setSelectedIds((prev) => prev.filter((id) => !succeededIds.includes(id)));
      const refreshError = await loadAll();
      if (failedResults.length > 0) {
        const resultError = failedResults
          .map((result) => result.message || "Failed to activate a discount.")
          .join(" ");
        setError([resultError, refreshError].filter(Boolean).join(" "));
      }
    } catch (err) {
      handleRequestError(err);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleClearLogs() {
    try {
      const updated = await clearActivityLogsApi();
      setLogs(updated);
    } catch (err) {
      handleRequestError(err);
    }
  }

  const activeCount = discounts.filter(
    (discount) => String(discount.status).toUpperCase() === "ACTIVE"
  ).length;
  const inactiveCount = discounts.length - activeCount;

  return (
    <main className={`app-shell dashboard-shell${isDarkTheme ? " theme-dark" : ""}`}>
      <section className="manager-card dashboard-card">
        <header className="manager-header">
          <div>
            {/* <span className="eyebrow">Discount workspace</span> */}
            <h1>Discount Management</h1>
          </div>
          <div className="header-actions">
            <button
              type="button"
              className="button button-secondary theme-toggle"
              onClick={() => setIsDarkTheme((current) => !current)}
              aria-label={`Switch to ${isDarkTheme ? "light" : "dark"} theme`}
              aria-pressed={isDarkTheme}
            >
              <span aria-hidden="true">{isDarkTheme ? "☀" : "☾"}</span>
              {isDarkTheme ? "Light mode" : "Dark mode"}
            </button>
            <button type="button" className="button button-secondary" onClick={onLogout}>
              Log out
            </button>
            <button className="button button-secondary" onClick={loadAll} disabled={loading || submitting}>
              <span className="refresh-icon" aria-hidden="true">↻</span>
              Refresh
            </button>
          </div>
        </header>

        <section className="dashboard-stats" aria-label="Discount summary">
          <article className="stat-card">
            <strong className="stat-value">{discounts.length}</strong>
            <span className="stat-label">Total</span>
          </article>
          <article className="stat-card stat-card-active">
            <strong className="stat-value">{activeCount}</strong>
            <span className="stat-label">Active</span>
          </article>
          <article className="stat-card stat-card-inactive">
            <strong className="stat-value">{inactiveCount}</strong>
            <span className="stat-label">Inactive</span>
          </article>
        </section>

        {error && (
          <div className="error-banner" role="alert">
            <span>!</span>
            {error}
          </div>
        )}
        {successMessage && (
          <div
            className={`success-banner${isSuccessMessageExiting ? " is-exiting" : ""}`}
            role="status"
          >
            <span aria-hidden="true">✓</span>
            {successMessage}
          </div>
        )}

        <section className="discount-section">
          <div className="section-title-row">
            <h2>Discount Codes</h2>
          </div>
          <div className="discount-toolbar">
            <label className="search-field">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="11" cy="11" r="6.5" />
                <path d="m16 16 4 4" />
              </svg>
              <input
                type="search"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Search discounts..."
                aria-label="Search discounts"
              />
            </label>
            <div className="discount-controls">
              <div className="filter-actions" aria-label="Discount filters">
                <button
                  className="filter-pill"
                  onClick={() => setDiscountFilter("all")}
                  aria-pressed={discountFilter === "all"}
                >
                  All discounts
                </button>
                <button
                  className="filter-pill"
                  onClick={handleSelectActive}
                  aria-pressed={discountFilter === "active"}
                  disabled={
                    loading ||
                    !discounts.some(
                      (discount) =>
                        String(discount.status).toUpperCase() === "ACTIVE"
                    )
                  }
                >
                  Active
                </button>
                <button
                  className="filter-pill"
                  onClick={() =>
                    setDiscountFilter((current) =>
                      current === "deactive" ? "all" : "deactive"
                    )
                  }
                  aria-pressed={discountFilter === "deactive"}
                >
                  Deactive
                </button>
              </div>
              <div className="discount-actions">
                <button
                  className="button button-success"
                  onClick={handleActivateSelected}
                  disabled={selectedExpiredIds.length === 0 || submitting}
                >
                  Activate
                  <span className="button-count">{selectedExpiredIds.length}</span>
                </button>
                <button
                  className="button button-danger"
                  onClick={() => setModalOpen(true)}
                  disabled={unselectedActiveIds.length === 0 || submitting}
                >
                  Deactivate
                  <span className="button-count">{unselectedActiveIds.length}</span>
                </button>
              </div>
            </div>
          </div>

          <DiscountTable
            discounts={discounts}
            loading={loading}
            selectedIds={selectedIds}
            discountFilter={discountFilter}
            searchTerm={searchTerm}
            onToggleOne={handleToggleOne}
            onToggleAll={handleToggleAll}
          />
        </section>
      </section>

      <ActivityLog logs={logs} onClear={handleClearLogs} />

      <ConfirmModal
        open={modalOpen}
        count={unselectedActiveIds.length}
        onCancel={() => setModalOpen(false)}
        onConfirm={handleConfirmDeactivate}
        submitting={submitting}
      />
    </main>
  );
}

function LoginScreen({ error, isSubmitting, onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  function handleSubmit(event) {
    event.preventDefault();
    onLogin(username, password);
  }

  return (
    <main className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <div className="auth-mark" aria-hidden="true">DM</div>
        <span className="auth-eyebrow">Discount workspace</span>
        <h1>Admin sign in</h1>
        <p>Sign in to manage discount codes and activity.</p>
        {error && <div className="auth-error" role="alert">{error}</div>}
        <label className="auth-field">
          <span>Username</span>
          <input
            autoComplete="username"
            autoFocus
            required
            value={username}
            onChange={(event) => setUsername(event.target.value)}
          />
        </label>
        <label className="auth-field">
          <span>Password</span>
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        <button className="auth-submit" type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </main>
  );
}

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    let cancelled = false;

    checkAdminSessionApi()
      .then(() => {
        if (!cancelled) setIsAuthenticated(true);
      })
      .catch((err) => {
        if (!cancelled && err.status !== 401) setAuthError(err.message);
      })
      .finally(() => {
        if (!cancelled) setIsCheckingSession(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated) document.documentElement.dataset.theme = "light";
  }, [isAuthenticated]);

  async function handleLogin(username, password) {
    setIsSubmitting(true);
    setAuthError("");
    try {
      await loginAdminApi(username, password);
      setIsAuthenticated(true);
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleLogout() {
    setAuthError("");
    try {
      await logoutAdminApi();
      setIsAuthenticated(false);
    } catch (err) {
      setAuthError(err.message);
      setIsAuthenticated(false);
    }
  }

  const handleSessionExpired = useCallback(() => {
    setAuthError("Your session expired. Please sign in again.");
    setIsAuthenticated(false);
  }, []);

  if (isCheckingSession) {
    return (
      <main className="auth-page">
        <div className="auth-loading" role="status">
          <span className="auth-spinner" />
          Checking admin session...
        </div>
      </main>
    );
  }

  if (!isAuthenticated) {
    return (
      <LoginScreen
        error={authError}
        isSubmitting={isSubmitting}
        onLogin={handleLogin}
      />
    );
  }

  return (
    <Dashboard
      onLogout={handleLogout}
      onSessionExpired={handleSessionExpired}
    />
  );
}
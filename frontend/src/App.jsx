import { useEffect, useRef, useState } from "react";
import {
  fetchDiscountsApi,
  bulkDeactivateApi,
  bulkActivateApi,
  fetchActivityLogsApi,
  clearActivityLogsApi,
} from "./services/discountApi";
import DiscountTable from "./components/DiscountTable";
import ConfirmModal from "./components/ConfirmModal";
import ActivityLog from "./components/ActivityLog";
import "./App.css";

export default function App() {
  const [discounts, setDiscounts] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [discountFilter, setDiscountFilter] = useState("all");
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSuccessMessageExiting, setIsSuccessMessageExiting] = useState(false);
  const successTimer = useRef(null);
  const successExitTimer = useRef(null);

  useEffect(
    () => () => {
      window.clearTimeout(successTimer.current);
      window.clearTimeout(successExitTimer.current);
    },
    []
  );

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
      setError(err.message);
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
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadInitialData();
    return () => {
      cancelled = true;
    };
  }, []);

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
      setError(err.message);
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
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleClearLogs() {
    try {
      const updated = await clearActivityLogsApi();
      setLogs(updated);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="app-shell">
      <section className="manager-card">
        <header className="manager-header">
          <div>
            {/* <span className="eyebrow">Discount workspace</span> */}
            <h1>Bulk Discount Manager</h1>
          </div>
          <div className="header-actions">
            <button className="button button-secondary" onClick={loadAll} disabled={loading || submitting}>
              <span className="refresh-icon" aria-hidden="true">↻</span>
              Refresh
            </button>
            <button
              className="button button-secondary"
              onClick={handleSelectActive}
              aria-pressed={discountFilter === "active"}
              disabled={
                loading ||
                submitting ||
                !discounts.some(
                  (discount) =>
                  String(discount.status).toUpperCase() === "ACTIVE"
                )
              }
            >
              Select Active
            </button>
            <button
              className="button button-secondary"
              onClick={() =>
                setDiscountFilter((current) =>
                  current === "deactive" ? "all" : "deactive"
                )
              }
              aria-pressed={discountFilter === "deactive"}
            >
              {discountFilter === "deactive" ? "Show All" : "Deactive"}
            </button>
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
        </header>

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

        <DiscountTable
          discounts={discounts}
          loading={loading}
          selectedIds={selectedIds}
          discountFilter={discountFilter}
          onToggleOne={handleToggleOne}
          onToggleAll={handleToggleAll}
        />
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
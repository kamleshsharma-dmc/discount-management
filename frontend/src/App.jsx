import { useEffect, useRef, useState } from "react";
import {
  fetchDiscountsApi,
  bulkDeactivateApi,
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
  const [rowResults, setRowResults] = useState({});
  const [deactivatedIds, setDeactivatedIds] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState("");
  const resultTimers = useRef(new Map());

  useEffect(() => () => {
    resultTimers.current.forEach((timer) => window.clearTimeout(timer));
  }, []);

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
      setSelectedIds((prev) =>
        prev.filter((id) => discountList.some((d) => d.id === id))
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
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
        setSelectedIds((prev) =>
          prev.filter((id) => discountList.some((d) => d.id === id))
        );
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

  function handleToggleAll(checked) {
    setSelectedIds(
      checked
        ? discounts
            .filter(
              (discount) =>
                String(discount.status).toUpperCase() === "ACTIVE" &&
                !deactivatedIds.includes(discount.id)
            )
            .map((discount) => discount.id)
        : []
    );
  }

  async function handleConfirmDeactivate() {
    if (!selectedIds.length) return;
    setSubmitting(true);
    setError("");
    try {
      const results = await bulkDeactivateApi(selectedIds);
      const nextResults = { ...rowResults };
      const succeededIds = [];
      for (const r of results) {
        nextResults[r.id] = r;
        if (r.success) {
          succeededIds.push(r.id);
          const currentTimer = resultTimers.current.get(r.id);
          if (currentTimer) window.clearTimeout(currentTimer);
          const timer = window.setTimeout(() => {
            setRowResults((prev) => {
              if (prev[r.id] !== r) return prev;
              const updated = { ...prev };
              delete updated[r.id];
              return updated;
            });
            resultTimers.current.delete(r.id);
          }, 30000);
          resultTimers.current.set(r.id, timer);
        }
      }
      setRowResults(nextResults);
      setDeactivatedIds((prev) => [...new Set([...prev, ...succeededIds])]);
      setSelectedIds((prev) => prev.filter((id) => !succeededIds.includes(id)));
      await loadAll();
      setModalOpen(false);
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
            <span className="eyebrow">Discount workspace</span>
            <h1>Bulk Discount Manager</h1>
          </div>
          <div className="header-actions">
            <button className="button button-secondary" onClick={loadAll} disabled={loading || submitting}>
              <span className="refresh-icon" aria-hidden="true">↻</span>
              Refresh
            </button>
            <button
              className="button button-danger"
              onClick={() => setModalOpen(true)}
              disabled={selectedIds.length === 0 || submitting}
            >
              Deactivate
              <span className="button-count">{selectedIds.length}</span>
            </button>
          </div>
        </header>

        {error && (
          <div className="error-banner" role="alert">
            <span>!</span>
            {error}
          </div>
        )}

        <DiscountTable
          discounts={discounts}
          loading={loading}
          selectedIds={selectedIds}
          rowResults={rowResults}
          deactivatedIds={deactivatedIds}
          onToggleOne={handleToggleOne}
          onToggleAll={handleToggleAll}
        />
      </section>

      <ActivityLog logs={logs} onClear={handleClearLogs} />

      <ConfirmModal
        open={modalOpen}
        count={selectedIds.length}
        onCancel={() => setModalOpen(false)}
        onConfirm={handleConfirmDeactivate}
        submitting={submitting}
      />
    </main>
  );
}
import { useState } from "react";
import Pagination, { PAGE_SIZE } from "./Pagination";

export default function ActivityLog({ logs, onClear }) {
  const [pageState, setPageState] = useState({ source: logs, page: 1 });
  const currentPage = pageState.source === logs ? pageState.page : 1;
  const pageCount = Math.max(1, Math.ceil(logs.length / PAGE_SIZE));
  const page = Math.min(currentPage, pageCount);
  const pageStart = (page - 1) * PAGE_SIZE;
  const pageLogs = logs.slice(pageStart, pageStart + PAGE_SIZE);

  return (
    <section className="activity-card">
      <div className="activity-header">
        <h3 style={{ margin: 0 }}>Activity Log</h3>
        <button className="clear-button" onClick={onClear} disabled={!logs.length}>
          Clear Log
        </button>
      </div>

      {!logs.length ? (
        <div className="activity-empty">
          <span>✓</span>
          <p>No activity yet.</p>
        </div>
      ) : (
        <ul className="activity-list">
          {pageLogs.map((item, idx) => (
            <li key={`${item.id}-${item.time}-${idx}`}>
              <span className={`activity-icon ${item.success ? "success" : "failed"}`}>
                {item.success ? "✓" : "×"}
              </span>
              <div className="activity-content">
                <div>
                  <strong>{item.name}</strong>
                  <code>{item.code}</code>
                  <span className={item.success ? "log-success" : "log-failed"}>
                {item.success ? "SUCCESS" : "FAILED"}
                  </span>
                </div>
                <p>{item.message}</p>
              </div>
              <time>{new Date(item.time).toLocaleString()}</time>
            </li>
          ))}
        </ul>
      )}
      <Pagination
        ariaLabel="Activity log pages"
        currentPage={page}
        onPageChange={(nextPage) => setPageState({ source: logs, page: nextPage })}
        totalItems={logs.length}
        totalPages={pageCount}
      />
    </section>
  );
}
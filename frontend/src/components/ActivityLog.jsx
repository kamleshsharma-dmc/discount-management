export default function ActivityLog({ logs, onClear }) {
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
          <p>No deactivation activity yet.</p>
        </div>
      ) : (
        <ul className="activity-list">
          {logs.map((item, idx) => (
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
    </section>
  );
}
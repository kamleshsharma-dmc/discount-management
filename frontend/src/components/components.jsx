export default function DiscountTable({
  discounts,
  loading,
  selectedIds,
  rowResults,
  onToggleOne,
  onToggleAll,
}) {
  const allSelected =
    discounts.length > 0 && selectedIds.length === discounts.length;

  return (
    <table style={{ width: "100%", borderCollapse: "collapse" }}>
      <thead>
        <tr>
          <th style={{ textAlign: "left", padding: "10px", borderBottom: "1px solid #ddd" }}>
            <input
              type="checkbox"
              checked={allSelected}
              onChange={(e) => onToggleAll(e.target.checked)}
              disabled={discounts.length === 0}
            />
          </th>
          <th style={{ textAlign: "left", padding: "10px", borderBottom: "1px solid #ddd" }}>Discount Name</th>
          <th style={{ textAlign: "left", padding: "10px", borderBottom: "1px solid #ddd" }}>Code</th>
          <th style={{ textAlign: "left", padding: "10px", borderBottom: "1px solid #ddd" }}>Type</th>
          <th style={{ textAlign: "left", padding: "10px", borderBottom: "1px solid #ddd" }}>Status</th>
          <th style={{ textAlign: "left", padding: "10px", borderBottom: "1px solid #ddd" }}>Result</th>
        </tr>
      </thead>
      <tbody>
        {loading ? (
          <tr>
            <td colSpan="6" style={{ padding: "12px" }}>Loading discounts...</td>
          </tr>
        ) : discounts.length === 0 ? (
          <tr>
            <td colSpan="6" style={{ padding: "12px" }}>No discount codes found.</td>
          </tr>
        ) : (
          discounts.map((d) => {
            const isChecked = selectedIds.includes(d.id);
            const result = rowResults[d.id];
            return (
              <tr key={d.id}>
                <td style={{ padding: "10px", borderBottom: "1px solid #eee" }}>
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onToggleOne(d.id)}
                  />
                </td>
                <td style={{ padding: "10px", borderBottom: "1px solid #eee" }}>{d.name}</td>
                <td style={{ padding: "10px", borderBottom: "1px solid #eee" }}>
                  <code>{d.code}</code>
                </td>
                <td style={{ padding: "10px", borderBottom: "1px solid #eee" }}>{d.type}</td>
                <td style={{ padding: "10px", borderBottom: "1px solid #eee" }}>{d.status}</td>
                <td style={{ padding: "10px", borderBottom: "1px solid #eee" }}>
                  {result ? (
                    <span style={{ color: result.success ? "#0b6e43" : "#b91c1c", fontWeight: 600 }}>
                      {result.success ? "✓ " : "✕ "}
                      {result.message}
                    </span>
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            );
          })
        )}
      </tbody>
    </table>
  );
}
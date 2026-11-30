export default function DiscountTable({
  discounts,
  loading,
  selectedIds,
  rowResults,
  deactivatedIds,
  onToggleOne,
  onToggleAll,
}) {
  const selectableDiscounts = discounts.filter(
    (discount) =>
      String(discount.status).toUpperCase() === "ACTIVE" &&
      !deactivatedIds.includes(discount.id)
  );
  const allSelected =
    selectableDiscounts.length > 0 &&
    selectableDiscounts.every((discount) => selectedIds.includes(discount.id));
  const someSelected = selectableDiscounts.some((discount) =>
    selectedIds.includes(discount.id)
  ) && !allSelected;

  return (
    <div className="table-scroll">
      <table className="discount-table">
        <thead>
          <tr>
            <th className="select-column">
              <label className="check-wrap" aria-label="Select all discounts">
                <input
                  type="checkbox"
                  checked={allSelected}
                  ref={(node) => {
                    if (node) node.indeterminate = someSelected;
                  }}
                  onChange={(e) => onToggleAll(e.target.checked)}
                  disabled={selectableDiscounts.length === 0}
                />
                <span className="custom-check" aria-hidden="true" />
              </label>
            </th>
            <th>Discount Name</th>
            <th>Code</th>
            <th>Type</th>
            <th>Status</th>
            <th>Result</th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr>
              <td colSpan="6">
                <div className="table-state">
                  <span className="spinner" />
                  Loading discounts...
                </div>
              </td>
            </tr>
          ) : discounts.length === 0 ? (
            <tr>
              <td colSpan="6">
                <div className="table-state empty-state">
                  <span className="empty-icon">#</span>
                  <strong>No discount codes found</strong>
                  <small>Try refreshing the list.</small>
                </div>
              </td>
            </tr>
          ) : (
            discounts.map((d) => {
              const isChecked = selectedIds.includes(d.id);
              const result = rowResults[d.id];
              const status = String(d.status || "").toUpperCase();
              const isSelectable =
                status === "ACTIVE" && !deactivatedIds.includes(d.id);
              return (
                <tr key={d.id} className={isChecked ? "selected-row" : ""}>
                  <td className="select-column">
                    <label className="check-wrap" aria-label={`Select ${d.name}`}>
                      <input
                        type="checkbox"
                        checked={isChecked}
                        disabled={!isSelectable}
                        onChange={() => onToggleOne(d.id)}
                      />
                      <span className="custom-check" aria-hidden="true" />
                    </label>
                  </td>
                  <td>
                    <div className="discount-name">
                      <span className="discount-avatar">{d.name?.charAt(0)?.toUpperCase() || "#"}</span>
                      <strong>{d.name}</strong>
                    </div>
                  </td>
                  <td><code className="discount-code">{d.code}</code></td>
                  <td><span className="type-badge">{d.type}</span></td>
                  <td>
                    <span className={`status-badge ${status === "ACTIVE" ? "active" : "inactive"}`}>
                      <span className="status-dot" />
                      {d.status}
                    </span>
                  </td>
                  <td>
                    {result ? (
                      <span className={`result-badge ${result.success ? "success" : "failed"}`}>
                        <span>{result.success ? "✓" : "×"}</span>
                        {result.message}
                      </span>
                    ) : (
                      <span className="result-empty">—</span>
                    )}
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
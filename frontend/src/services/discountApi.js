export async function fetchDiscountsApi() {
  const res = await fetch("/api/discounts");
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to fetch discounts");
  return data.discounts || [];
}

export async function bulkDeactivateApi(ids) {
  const res = await fetch("/api/discounts/bulk-deactivate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Bulk deactivation failed");
  return data.results || [];
}

export async function fetchActivityLogsApi() {
  const res = await fetch("/api/activity-log");
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to load activity log");
  return data.logs || [];
}

export async function clearActivityLogsApi() {
  const res = await fetch("/api/activity-log", { method: "DELETE" });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to clear log");
  return data.logs || [];
}
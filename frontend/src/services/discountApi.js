const API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "");

function apiUrl(path) {
  if (import.meta.env.DEV) return `/api/${path}`;
  if (!API_BASE_URL) {
    throw new Error("VITE_API_BASE_URL is not configured.");
  }
  return `${API_BASE_URL}/api/${path}`;
}

export async function fetchDiscountsApi() {
  const res = await fetch(apiUrl("discounts"));
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to fetch discounts");
  return data.discounts || [];
}

export async function bulkDeactivateApi(ids) {
  const res = await fetch(apiUrl("discounts/bulk-deactivate"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Bulk deactivation failed");
  return data.results || [];
}

export async function bulkActivateApi(ids) {
  const res = await fetch(apiUrl("discounts/bulk-activate"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Bulk activation failed");
  return data.results || [];
}

export async function fetchActivityLogsApi() {
  const res = await fetch(apiUrl("activity-log"));
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to load activity log");
  return data.logs || [];
}

export async function clearActivityLogsApi() {
  const res = await fetch(apiUrl("activity-log"), { method: "DELETE" });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to clear log");
  return data.logs || [];
}
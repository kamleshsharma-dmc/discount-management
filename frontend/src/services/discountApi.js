const API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "");

function apiUrl(path) {
  if (import.meta.env.DEV) return `/api/${path}`;
  if (!API_BASE_URL) {
    throw new Error("VITE_API_BASE_URL is not configured.");
  }
  return `${API_BASE_URL}/api/${path}`;
}

async function request(path, options = {}) {
  const res = await fetch(apiUrl(path), {
    ...options,
    credentials: "include",
  });
  const data = res.status === 204 ? {} : await res.json();
  if (!res.ok) {
    const error = new Error(data.error || "Request failed.");
    error.status = res.status;
    throw error;
  }
  return data;
}

export async function checkAdminSessionApi() {
  return request("auth/session");
}

export async function loginAdminApi(username, password) {
  return request("auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
}

export async function logoutAdminApi() {
  return request("auth/logout", { method: "POST" });
}

export async function fetchDiscountsApi() {
  const data = await request("discounts");
  return data.discounts || [];
}

export async function bulkDeactivateApi(ids) {
  const data = await request("discounts/bulk-deactivate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids }),
  });
  return data.results || [];
}

export async function bulkActivateApi(ids) {
  const data = await request("discounts/bulk-activate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids }),
  });
  return data.results || [];
}

export async function fetchActivityLogsApi() {
  const data = await request("activity-log");
  return data.logs || [];
}

export async function clearActivityLogsApi() {
  const data = await request("activity-log", { method: "DELETE" });
  return data.logs || [];
}
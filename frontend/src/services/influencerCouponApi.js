
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "");

function apiUrl(path) {
  if (!API_BASE_URL) {
    throw new Error("VITE_API_BASE_URL is not configured.");
  }

  return `${API_BASE_URL}/api/${path}`;
}

async function request(path, options = {}) {
  const url = apiUrl(path);

  const res = await fetch(url, {
    ...options,
    credentials: "include",
  });

  let data = {};

  if (res.status !== 204) {
    const contentType = res.headers.get("content-type") || "";

    if (!contentType.includes("json")) {
      const error = new Error(
        `API request "${path}" returned ${
          contentType || "a non-JSON response"
        }.`
      );

      error.status = res.status;
      throw error;
    }

    data = await res.json();
  }

  if (!res.ok) {
    const error = new Error(
      data.message || data.error || "Request failed."
    );

    error.status = res.status;
    error.errors = data.errors || {};

    throw error;
  }

  return data;
}

// GET ALL INFLUENCER COUPONS
export async function fetchAllInfluencerCouponsApi() {
  const data = await request("influencer-coupons");
  return data.coupons || [];
}

// GET COUPONS BY INFLUENCER ID
export async function fetchInfluencerCouponsApi(influencerId) {
  const data = await request(
    `influencer-coupons/${encodeURIComponent(influencerId)}`
  );

  return data.coupons || [];
}

// CREATE INFLUENCER COUPON
export async function createInfluencerCouponApi(payload) {
  return request("influencer-coupons", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
}

// GET ALL INFLUENCERS
export async function fetchInfluencersApi() {
  const data = await request("influencers");
  return data.influencers || [];
}

const API_BASE = "/api";

class ApiError extends Error {
  constructor(message, status, detail) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { detail: text };
  }

  if (!res.ok) {
    const detail = data?.detail || res.statusText || "Request failed";
    throw new ApiError(detail, res.status, detail);
  }

  return data;
}

export const api = {
  getHealth: () => request("/health"),
  getMetrics: () => request("/metrics"),
  getRecords: () => request("/records"),
  createRecord: (payload) =>
    request("/records", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  generateSynthetic: (count = 5) =>
    request("/records/synthetic", {
      method: "POST",
      body: JSON.stringify({ count }),
    }),
  getBackups: () => request("/backups"),
  takeBackup: ({ confirmOverwrite = false, label = null } = {}) =>
    request("/backups", {
      method: "POST",
      body: JSON.stringify({
        confirm_overwrite: confirmOverwrite,
        label,
      }),
    }),
  simulateFailure: () =>
    request("/disaster/simulate-failure", {
      method: "POST",
    }),
  restoreFromBackup: () =>
    request("/disaster/restore", {
      method: "POST",
    }),
  resetEnvironment: () =>
    request("/disaster/reset", {
      method: "POST",
    }),
};

export { ApiError };

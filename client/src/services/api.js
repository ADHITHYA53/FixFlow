import axios from "axios";

export const TOKEN_STORAGE_KEY = "fixflow_token";
export const USER_STORAGE_KEY = "fixflow_user";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Attach stored JWT automatically on every outgoing request
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Handle expired/invalid tokens globally on protected endpoints
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || "";
    const isAuthAttempt =
      requestUrl.includes("/auth/login") || requestUrl.includes("/auth/register");

    if (status === 401 && !isAuthAttempt) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
      window.dispatchEvent(new Event("fixflow:unauthorized"));
    }

    return Promise.reject(error);
  }
);

export const getErrorMessage = (error, fallback = "Something went wrong") => {
  return (
    error?.response?.data?.message ||
    error?.message ||
    fallback
  );
};

export const authAPI = {
  register: (payload) => api.post("/auth/register", payload),
  verifyEmail: (token) => api.post("/auth/verify-email", { token }),
  resendVerification: (email) =>
    api.post("/auth/resend-verification", { email }),
  login: (payload) => api.post("/auth/login", payload),
  getMe: () => api.get("/auth/me"),
  getTechnicians: () => api.get("/auth/technicians"),
  createTechnician: (payload) => api.post("/auth/technicians", payload),
};

export const issueAPI = {
  getIssues: (params = {}) => api.get("/issues", { params }),
  getIssueById: (id) => api.get(`/issues/${id}`),
  createIssue: (payload) => api.post("/issues", payload),
  updateIssue: (id, payload) => api.put(`/issues/${id}`, payload),
  assignTechnician: (id, technicianId) =>
    api.put(`/issues/${id}/assign`, { technicianId }),
  updateIssueStatus: (id, payload) => api.put(`/issues/${id}/status`, payload),
  deleteIssue: (id) => api.delete(`/issues/${id}`),
  getIssueMessages: (id) => api.get(`/issues/${id}/messages`),
  sendIssueMessage: (id, content) =>
    api.post(`/issues/${id}/messages`, { content }),
};

export const dashboardAPI = {
  getStats: () => api.get("/dashboard/stats"),
};

export default api;

import axios from "axios";

const configuredUrl = import.meta.env.VITE_API_URL?.trim();
const baseUrl = configuredUrl
  ? `${configuredUrl.replace(/\/+$/, "")}${configuredUrl.replace(/\/+$/, "").endsWith("/api") ? "" : "/api"}`
  : "http://localhost:5001/api";

const api = axios.create({ baseURL: baseUrl, withCredentials: true });
export default api;

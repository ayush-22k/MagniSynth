import axios from "axios";

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:8000/api",
  timeout: 60000,
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const detail =
      error?.response?.data?.detail ||
      error?.response?.data?.message ||
      error?.message ||
      "Unexpected API error";
    const normalizedError = new Error(
      typeof detail === "string" ? detail : JSON.stringify(detail)
    );
    normalizedError.status = error?.response?.status;
    return Promise.reject(normalizedError);
  }
);

export async function fetchHealth() {
  const { data } = await apiClient.get("/health");
  return data;
}

export async function fetchModelMetrics() {
  const { data } = await apiClient.get("/models/metrics");
  return data;
}

export async function predictInverse(payload) {
  const { data } = await apiClient.post("/predict/inverse", payload);
  return data;
}

export async function predictForward(payload) {
  const { data } = await apiClient.post("/predict/forward", payload);
  return data;
}

export async function fetchDatasetPreview() {
  const { data } = await apiClient.get("/dataset/preview");
  return data;
}

export async function exportDatasetCsv() {
  const response = await apiClient.get("/dataset/export", {
    responseType: "blob",
  });
  const blob = new Blob([response.data], { type: "text/csv;charset=utf-8;" });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", "magnisynth_amc_dataset.csv");
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export async function generateDataset(payload) {
  const { data } = await apiClient.post("/dataset/generate", payload);
  return data;
}

export async function uploadDatasetCsv(file) {
  const formData = new FormData();
  formData.append("file", file);
  const { data } = await apiClient.post("/dataset/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export default apiClient;

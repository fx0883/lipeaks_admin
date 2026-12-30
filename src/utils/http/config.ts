import { normalizeBaseUrl } from "./moyunCompat";

/**
 * 统一 API 基础地址解析（严禁硬编码公网生产 IP）。
 * 优先读取 VITE_BASE_API；未配置时回退同源相对路径 "/api/v1"。
 */
export function getApiBaseUrl(): string {
  const raw = import.meta.env.VITE_BASE_API;
  if (typeof raw === "string" && raw.trim()) {
    return normalizeBaseUrl(raw.trim());
  }
  return "/api/v1";
}

/**
 * 从统一 API 基础地址推导媒体资源 Origin。
 */
export function getMediaOrigin(): string {
  const apiBase = getApiBaseUrl();
  return apiBase.replace(/\/api\/v1\/?$/, "");
}

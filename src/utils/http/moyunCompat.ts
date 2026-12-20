export interface MoyunNormalizedError {
  success: false;
  code: number;
  message: string;
  data: any;
  error_code: string;
}

export function normalizeBaseUrl(url: string): string {
  return url.replace(/\/+$/, "");
}

export function stripFormDataContentType(config: {
  data?: unknown;
  headers?: Record<string, any>;
}): void {
  if (config.data instanceof FormData && config.headers) {
    if (typeof config.headers.delete === "function") {
      config.headers.delete("Content-Type");
    } else {
      delete config.headers["Content-Type"];
      delete config.headers["content-type"];
    }
  }
}

export function normalizeMoyunHttpError(
  status: number,
  data?: Record<string, any> | null
): MoyunNormalizedError | null {
  const payload = data && typeof data === "object" ? data : {};
  if (status === 404) {
    const bizCode =
      payload.code && payload.code !== 4004 ? payload.code : 4040;
    return {
      success: false,
      code: bizCode,
      message: payload.message || "请求的资源不存在",
      data: payload.data ?? null,
      error_code: payload.error_code || "CONTENT_NOT_FOUND"
    };
  }
  if (status === 409) {
    return {
      success: false,
      code: payload.code || 4090,
      message: payload.message || "资源状态冲突",
      data: payload.data ?? null,
      error_code: payload.error_code || "CONFLICT"
    };
  }
  if (status === 410) {
    return {
      success: false,
      code: payload.code || 4100,
      message: payload.message || "内容已下架或链接已失效",
      data: payload.data ?? null,
      error_code: payload.error_code || "CONTENT_UNPUBLISHED"
    };
  }
  if (status === 429) {
    return {
      success: false,
      code: payload.code || 4029,
      message: payload.message || "请求过于频繁，请稍后重试",
      data: payload.data ?? null,
      error_code: payload.error_code || "RATE_LIMITED"
    };
  }
  return null;
}

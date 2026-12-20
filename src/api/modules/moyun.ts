import { http } from "@/utils/http";

export interface MoyunPage<T> {
  success: boolean;
  code: number;
  message: string;
  data: {
    results: T[];
    count: number;
    pagination: {
      count: number;
      current_page: number;
      page_size: number;
      total_pages: number;
    };
  };
}

export interface MoyunItemRes<T> {
  success: boolean;
  code: number;
  message: string;
  data: T;
}

export interface ReadingWork {
  id: string;
  channel: "poetry" | "mengxue";
  series_slug: string;
  slug: string;
  title_hans: string;
  title_hant: string;
  title_en: string;
  author_hans: string;
  author_hant: string;
  author_en: string;
  dynasty_hans: string;
  dynasty_hant: string;
  dynasty_en: string;
  summary_en: string;
  summary_zh: string;
  reading_card_json: Record<string, any>;
  lines_json: any[];
  literal_translation_json: any[];
  modern_translation_en: string;
  cultural_story_json: Record<string, any>;
  cultural_note_json: Record<string, any>;
  faq_json: any[];
  academic_extension_json: Record<string, any>;
  asset_version: string;
  audio_normal_path: string;
  audio_slow_path: string;
  pdf_hans_letter_path: string;
  pdf_hans_a4_path: string;
  pdf_hant_letter_path: string;
  pdf_hant_a4_path: string;
  status: "draft" | "published" | "unpublished";
  unpublish_reason: string;
  published_at: string | null;
}

// Works
export const listMoyunWorks = (params?: Record<string, any>) =>
  http.request<MoyunPage<ReadingWork>>("get", "/moyun/admin/works/", {
    params
  });
export const getMoyunWork = (id: string) =>
  http.request<MoyunItemRes<ReadingWork>>("get", `/moyun/admin/works/${id}/`);
export const createMoyunWork = (data: Partial<ReadingWork>) =>
  http.request<MoyunItemRes<ReadingWork>>("post", "/moyun/admin/works/", {
    data
  });
export const updateMoyunWork = (id: string, data: Partial<ReadingWork>) =>
  http.request<MoyunItemRes<ReadingWork>>(
    "patch",
    `/moyun/admin/works/${id}/`,
    { data }
  );
export const deleteMoyunWork = (id: string) =>
  http.request<MoyunItemRes<{ deleted: boolean }>>(
    "delete",
    `/moyun/admin/works/${id}/`
  );
export const validateMoyunWork = (id: string) =>
  http.request<MoyunItemRes<{ valid: boolean; errors: string[] }>>(
    "post",
    `/moyun/admin/works/${id}/validate/`
  );
export const publishMoyunWork = (id: string) =>
  http.request<MoyunItemRes<ReadingWork>>(
    "post",
    `/moyun/admin/works/${id}/publish/`
  );
export const unpublishMoyunWork = (id: string, reason: string) =>
  http.request<MoyunItemRes<ReadingWork>>(
    "post",
    `/moyun/admin/works/${id}/unpublish/`,
    { data: { reason } }
  );
export const uploadWorkMedia = (id: string, kind: string, file: File) => {
  const form = new FormData();
  form.append("kind", kind);
  form.append("file", file);
  return http.request<
    MoyunItemRes<{ kind: string; storage_path: string; size_bytes: number }>
  >("post", `/moyun/admin/works/${id}/upload-media/`, {
    data: form,
    timeout: 120000
  });
};

// Hanzi & Zhuyin
export const listMoyunHanzi = (params?: Record<string, any>) =>
  http.request<MoyunPage<any>>("get", "/moyun/admin/hanzi/", { params });
export const createMoyunHanzi = (data: Record<string, any>) =>
  http.request<MoyunItemRes<any>>("post", "/moyun/admin/hanzi/", { data });
export const updateMoyunHanzi = (id: string, data: Record<string, any>) =>
  http.request<MoyunItemRes<any>>("patch", `/moyun/admin/hanzi/${id}/`, {
    data
  });
export const publishMoyunHanzi = (id: string) =>
  http.request<MoyunItemRes<any>>("post", `/moyun/admin/hanzi/${id}/publish/`);
export const deleteMoyunHanzi = (id: string) =>
  http.request<MoyunItemRes<{ deleted: boolean }>>(
    "delete",
    `/moyun/admin/hanzi/${id}/`
  );
export const unpublishMoyunHanzi = (id: string, reason: string) =>
  http.request<MoyunItemRes<any>>(
    "post",
    `/moyun/admin/hanzi/${id}/unpublish/`,
    { data: { reason } }
  );
export const listZhuyinLexicon = (params?: Record<string, any>) =>
  http.request<MoyunPage<any>>("get", "/moyun/admin/zhuyin-lexicon/", {
    params
  });
export const saveZhuyinEntry = (
  id: string | null,
  data: Record<string, any>
) =>
  id
    ? http.request<MoyunItemRes<any>>(
        "patch",
        `/moyun/admin/zhuyin-lexicon/${id}/`,
        { data }
      )
    : http.request<MoyunItemRes<any>>("post", "/moyun/admin/zhuyin-lexicon/", {
        data
      });
export const exportZhuyinSnapshot = () =>
  http.request<MoyunItemRes<{ version: string; count: number }>>(
    "post",
    "/moyun/admin/zhuyin-lexicon/export-snapshot/"
  );

// Daily Poems
export const listDailyPoems = (params?: Record<string, any>) =>
  http.request<MoyunPage<any>>("get", "/moyun/admin/daily-poems/", { params });
export const createDailyPoem = (data: Record<string, any>) =>
  http.request<MoyunItemRes<any>>("post", "/moyun/admin/daily-poems/", {
    data
  });
export const updateDailyPoem = (id: string, data: Record<string, any>) =>
  http.request<MoyunItemRes<any>>("patch", `/moyun/admin/daily-poems/${id}/`, {
    data
  });
export const publishDailyPoem = (id: string) =>
  http.request<MoyunItemRes<any>>(
    "post",
    `/moyun/admin/daily-poems/${id}/publish/`
  );
export const deleteDailyPoem = (id: string) =>
  http.request<MoyunItemRes<{ deleted: boolean }>>(
    "delete",
    `/moyun/admin/daily-poems/${id}/`
  );
export const unpublishDailyPoem = (id: string, reason: string) =>
  http.request<MoyunItemRes<any>>(
    "post",
    `/moyun/admin/daily-poems/${id}/unpublish/`,
    { data: { reason } }
  );

// Guides
export const listMoyunGuides = (params?: Record<string, any>) =>
  http.request<MoyunPage<any>>("get", "/moyun/admin/guides/", { params });
export const createMoyunGuide = (data: Record<string, any>) =>
  http.request<MoyunItemRes<any>>("post", "/moyun/admin/guides/", { data });
export const updateMoyunGuide = (id: string, data: Record<string, any>) =>
  http.request<MoyunItemRes<any>>("patch", `/moyun/admin/guides/${id}/`, {
    data
  });
export const publishMoyunGuide = (id: string) =>
  http.request<MoyunItemRes<any>>("post", `/moyun/admin/guides/${id}/publish/`);
export const deleteMoyunGuide = (id: string) =>
  http.request<MoyunItemRes<{ deleted: boolean }>>(
    "delete",
    `/moyun/admin/guides/${id}/`
  );
export const unpublishMoyunGuide = (id: string, reason: string) =>
  http.request<MoyunItemRes<any>>(
    "post",
    `/moyun/admin/guides/${id}/unpublish/`,
    { data: { reason } }
  );

// Wordlists
export const listMoyunWordlists = (params?: Record<string, any>) =>
  http.request<MoyunPage<any>>("get", "/moyun/admin/wordlists/", { params });
export const createMoyunWordlist = (data: Record<string, any>) =>
  http.request<MoyunItemRes<any>>("post", "/moyun/admin/wordlists/", { data });
export const updateMoyunWordlist = (id: string, data: Record<string, any>) =>
  http.request<MoyunItemRes<any>>("patch", `/moyun/admin/wordlists/${id}/`, {
    data
  });
export const deleteMoyunWordlist = (id: string) =>
  http.request<MoyunItemRes<{ deleted: boolean }>>(
    "delete",
    `/moyun/admin/wordlists/${id}/`
  );
export const scanWordlistStrokes = () =>
  http.request<MoyunItemRes<{ scanned: number }>>(
    "post",
    "/moyun/admin/wordlists/scan-strokes/"
  );

// Ops Monitor (read-only masked)
export const listOpsSamplePacks = (params?: Record<string, any>) =>
  http.request<MoyunPage<any>>("get", "/moyun/admin/ops/sample-packs/", {
    params
  });
export const listOpsExports = (params?: Record<string, any>) =>
  http.request<MoyunPage<any>>("get", "/moyun/admin/ops/exports/", { params });
export const listOpsDeletions = (params?: Record<string, any>) =>
  http.request<MoyunPage<any>>("get", "/moyun/admin/ops/deletions/", {
    params
  });
export const listOpsQuarantineLogs = (params?: Record<string, any>) =>
  http.request<MoyunPage<any>>("get", "/moyun/admin/ops/quarantine-logs/", {
    params
  });

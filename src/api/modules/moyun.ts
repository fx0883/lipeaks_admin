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

export type TranslationsJson = Record<string, Record<string, unknown>>;

export interface ReadingWork {
  id: string;
  channel: "poetry" | "mengxue";
  series_slug: string;
  slug: string;
  tradition?: "tang_shi" | "song_ci" | "mengxue";
  literary_form?: string;
  cipai_hans?: string;
  cipai_hant?: string;
  cipai_en?: string;
  subtitle_hans?: string;
  subtitle_hant?: string;
  subtitle_en?: string;
  preface_hans?: string;
  preface_hant?: string;
  preface_en?: string;
  theme_tags_json?: string[];
  difficulty_tier?: number;
  sort_order?: number;
  char_count?: number;
  first_line_hans?: string;
  first_line_hant?: string;
  pronunciation_dict_json?: string[];
  source_edition?: string;
  provenance_json?: Record<string, any>;
  illustration_url?: string;
  illustration_alt_en?: string;
  illustration_caption_zh?: string;
  illustration_focal_point?: string;
  commentary_scripts_json?: any[];
  commentary_audio_map_json?: Record<string, any>;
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
  translations_json?: TranslationsJson;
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

export interface WorkTtsSummary {
  voice_id: string;
  normal_duration_ms?: number;
  slow_duration_ms?: number;
  audio_normal_path: string;
  audio_slow_path: string;
}

export const generateWorkTts = (id: string, data?: { voice_id?: string; speeds?: string[]; pronunciation_dict?: string[] }) =>
  http.request<
    MoyunItemRes<ReadingWork & { tts_summary?: WorkTtsSummary }>
  >("post", `/moyun/admin/works/${id}/generate-tts/`, {
    data: data || {},
    timeout: 180000
  });

export const generateWorkCommentaryTts = (id: string, data?: { langs?: string[]; force?: boolean }) =>
  http.request<
    MoyunItemRes<ReadingWork & { commentary_tts_summary?: Record<string, any> }>
  >("post", `/moyun/admin/works/${id}/generate-commentary-tts/`, {
    data: data || {},
    timeout: 180000
  });

export const generateWorkPdfs = (id: string) =>
  http.request<MoyunItemRes<ReadingWork>>(
    "post",
    `/moyun/admin/works/${id}/generate-pdfs/`,
    {
      data: {},
      timeout: 180000
    }
  );

export const fetchAdminWorkMediaBlob = (
  id: string,
  kind: "audio-normal" | "audio-slow"
) =>
  http.request<Blob>("get", `/moyun/admin/works/${id}/media-preview/${kind}/`, {
    responseType: "blob",
    timeout: 60000
  });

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

// Graded Chinese Courses (/courses/)
export interface CourseLevel {
  id: string;
  slug: string;
  hsk_band: number;
  title_en: string;
  title_zh: string;
  subtitle_en: string;
  summary_en: string;
  translations_json?: TranslationsJson;
  alignment_label: string;
  syllabus_note_en: string;
  target_vocab_count: number;
  estimated_minutes: number;
  sort_order: number;
  status: "draft" | "published" | "unpublished";
  unpublish_reason: string;
  published_at: string | null;
}

export interface OutOfLevelWord {
  term: string;
  band: number;
  line_index: number;
}

export interface CourseLesson {
  id: string;
  level: string;
  level_slug?: string;
  level_hsk_band?: number;
  slug: string;
  unit_number: number;
  unit_title_en: string;
  lesson_order: number;
  title_en: string;
  title_hans: string;
  title_hant: string;
  summary_en: string;
  translations_json?: TranslationsJson;
  estimated_minutes: number;
  pedagogy_version: 1 | 2;
  default_scaffold: "full" | "reading" | "challenge";
  review_label_en: string;
  objectives_json: string[];
  review_vocab_json: any[];
  vocab_json: any[];
  support_vocab_json: any[];
  proper_nouns_json: any[];
  pronunciation_dict_json: string[];
  lines_json: any[];
  grammar_json: any[];
  writing_chars_json: any[];
  quiz_json: any[];
  scene_media_json: any[];
  coach_scripts_json: any[];
  vocab_audio_map_json: Record<
    string,
    { path: string; hash?: string; duration_ms?: number; voice_id?: string }
  >;
  coach_audio_map_json: Record<
    string,
    {
      path: string;
      content_hash?: string;
      duration_ms?: number;
      voice_ids?: string[];
    }
  >;
  culture_bridge_works: string[];
  culture_bridge_hanzi: string[];
  linked_wordlist_code?: string | null;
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

export interface PinyinAudioClip {
  id: string;
  canonical_syllable: string;
  tone: number;
  display_pinyin: string;
  carrier_text: string;
  pronunciation_override: string;
  category: "initial" | "final" | "syllable" | "minimal_pair";
  pair_group: string;
  audio_path: string;
  source_text_hash: string;
  voice_id: string;
  duration_ms: number;
  is_published: boolean;
}

export interface CourseTtsSummary {
  voice_id: string;
  speaker_voices?: Record<string, string>;
  normal_duration_ms?: number;
  slow_duration_ms?: number;
  audio_normal_path: string;
  audio_slow_path: string;
}

// Course Levels
export const listCourseLevels = (params?: Record<string, any>) =>
  http.request<MoyunPage<CourseLevel>>("get", "/moyun/admin/course-levels/", {
    params
  });
export const createCourseLevel = (data: Partial<CourseLevel>) =>
  http.request<MoyunItemRes<CourseLevel>>("post", "/moyun/admin/course-levels/", {
    data
  });
export const updateCourseLevel = (id: string, data: Partial<CourseLevel>) =>
  http.request<MoyunItemRes<CourseLevel>>(
    "patch",
    `/moyun/admin/course-levels/${id}/`,
    { data }
  );
export const deleteCourseLevel = (id: string) =>
  http.request<MoyunItemRes<{ deleted: boolean }>>(
    "delete",
    `/moyun/admin/course-levels/${id}/`
  );
export const publishCourseLevel = (id: string) =>
  http.request<MoyunItemRes<CourseLevel>>(
    "post",
    `/moyun/admin/course-levels/${id}/publish/`
  );
export const unpublishCourseLevel = (id: string, reason: string) =>
  http.request<MoyunItemRes<CourseLevel>>(
    "post",
    `/moyun/admin/course-levels/${id}/unpublish/`,
    { data: { reason } }
  );

// Course Lessons
export const listCourseLessons = (params?: Record<string, any>) =>
  http.request<MoyunPage<CourseLesson>>("get", "/moyun/admin/course-lessons/", {
    params
  });
export const getCourseLesson = (id: string) =>
  http.request<MoyunItemRes<CourseLesson>>(
    "get",
    `/moyun/admin/course-lessons/${id}/`
  );
export const createCourseLesson = (data: Partial<CourseLesson>) =>
  http.request<MoyunItemRes<CourseLesson>>(
    "post",
    "/moyun/admin/course-lessons/",
    { data }
  );
export const updateCourseLesson = (id: string, data: Partial<CourseLesson>) =>
  http.request<MoyunItemRes<CourseLesson>>(
    "patch",
    `/moyun/admin/course-lessons/${id}/`,
    { data }
  );
export const deleteCourseLesson = (id: string) =>
  http.request<MoyunItemRes<{ deleted: boolean }>>(
    "delete",
    `/moyun/admin/course-lessons/${id}/`
  );
export const validateCourseLesson = (id: string) =>
  http.request<
    MoyunItemRes<{
      valid: boolean;
      errors: string[];
      out_of_level_words: OutOfLevelWord[];
    }>
  >("post", `/moyun/admin/course-lessons/${id}/validate/`);
export const publishCourseLesson = (id: string) =>
  http.request<MoyunItemRes<CourseLesson>>(
    "post",
    `/moyun/admin/course-lessons/${id}/publish/`
  );
export const unpublishCourseLesson = (id: string, reason: string) =>
  http.request<MoyunItemRes<CourseLesson>>(
    "post",
    `/moyun/admin/course-lessons/${id}/unpublish/`,
    { data: { reason } }
  );
export const syncCourseLessonWordlist = (id: string) =>
  http.request<
    MoyunItemRes<{ code: string; unique_char_count: number; is_available: boolean }>
  >("post", `/moyun/admin/course-lessons/${id}/sync-wordlist/`);
export const generateCourseLessonTts = (
  id: string,
  data?: {
    default_voice_id?: string;
    speaker_voices?: Record<string, string>;
    pronunciation_dict?: string[];
  }
) =>
  http.request<MoyunItemRes<CourseLesson & { tts_summary?: CourseTtsSummary }>>(
    "post",
    `/moyun/admin/course-lessons/${id}/generate-tts/`,
    {
      data: data || {},
      timeout: 180000
    }
  );
export const generateCourseLessonPdfs = (id: string) =>
  http.request<
    MoyunItemRes<CourseLesson & { renderers?: Record<string, string> }>
  >("post", `/moyun/admin/course-lessons/${id}/generate-pdfs/`, {
    data: {},
    timeout: 120000
  });
export const uploadCourseLessonMedia = (
  id: string,
  kind: string,
  file: File
) => {
  const form = new FormData();
  form.append("kind", kind);
  form.append("file", file);
  return http.request<
    MoyunItemRes<{ kind: string; storage_path: string; size_bytes: number }>
  >("post", `/moyun/admin/course-lessons/${id}/upload-media/`, {
    data: form,
    timeout: 120000
  });
};
export const fetchAdminCourseLessonMediaBlob = (
  id: string,
  kind: "audio-normal" | "audio-slow"
) =>
  http.request<Blob>(
    "get",
    `/moyun/admin/course-lessons/${id}/media-preview/${kind}/`,
    {
      responseType: "blob",
      timeout: 60000
    }
  );
export const generateCourseLessonVocabTts = (
  id: string,
  data?: { voice_id?: string; terms?: string[]; force?: boolean }
) =>
  http.request<
    MoyunItemRes<
      CourseLesson & {
        vocab_tts_summary?: {
          total_terms: number;
          synthesized: number;
          cache_hits: number;
          skipped: number;
          remaining_count: number;
          remaining_terms: string[];
          voice_id: string;
        };
      }
    >
  >("post", `/moyun/admin/course-lessons/${id}/generate-vocab-tts/`, {
    data: data || {},
    timeout: 180000
  });
export const generateCourseLessonCoachTts = (
  id: string,
  data?: { langs?: ("en" | "zh")[]; step_keys?: string[]; force?: boolean }
) =>
  http.request<
    MoyunItemRes<
      CourseLesson & {
        coach_tts_summary?: {
          generated: number;
          skipped: number;
          langs: string[];
          step_keys: string[];
        };
      }
    >
  >("post", `/moyun/admin/course-lessons/${id}/generate-coach-tts/`, {
    data: data || {},
    timeout: 180000
  });
export const fetchAdminCourseVocabAudioBlob = (
  id: string,
  audioHash: string
) =>
  http.request<Blob>(
    "get",
    `/moyun/admin/course-lessons/${id}/vocab-audio-preview/${audioHash}/`,
    {
      responseType: "blob",
      timeout: 60000
    }
  );
export const fetchAdminCourseCoachAudioBlob = (
  id: string,
  stepKey: string,
  lang: "en" | "zh"
) =>
  http.request<Blob>(
    "get",
    `/moyun/admin/course-lessons/${id}/coach-audio-preview/${stepKey}/${lang}/`,
    {
      responseType: "blob",
      timeout: 60000
    }
  );

// Pinyin Clips
export const listPinyinClips = (params?: Record<string, any>) =>
  http.request<MoyunPage<PinyinAudioClip>>("get", "/moyun/admin/pinyin-clips/", {
    params
  });
export const createPinyinClip = (data: Partial<PinyinAudioClip>) =>
  http.request<MoyunItemRes<PinyinAudioClip>>(
    "post",
    "/moyun/admin/pinyin-clips/",
    { data }
  );
export const updatePinyinClip = (id: string, data: Partial<PinyinAudioClip>) =>
  http.request<MoyunItemRes<PinyinAudioClip>>(
    "patch",
    `/moyun/admin/pinyin-clips/${id}/`,
    { data }
  );
export const regeneratePinyinClipTts = (id: string, voice_id?: string) =>
  http.request<MoyunItemRes<PinyinAudioClip & { tts_result?: Record<string, any> }>>(
    "post",
    `/moyun/admin/pinyin-clips/${id}/regenerate-tts/`,
    {
      data: voice_id ? { voice_id } : {},
      timeout: 60000
    }
  );

// Student Progress (Read-Only Admin Console)
export interface StudentProgressRow {
  member_id: number;
  username: string;
  nick_name: string;
  email: string;
  date_joined: string | null;
  completed_count: number;
  in_progress_count: number;
  not_started_count: number;
  total_lessons: number;
  completion_pct: number;
  avg_quiz_score: number | null;
  last_studied_at: string | null;
  read_works_count: number;
  practiced_chars_count: number;
}

export interface StudentProgressSummary {
  total_students: number;
  active_students: number;
  students_with_completions: number;
  total_published_lessons: number;
  total_lesson_completions: number;
}

export interface StudentProgressListPage extends MoyunPage<StudentProgressRow> {
  data: MoyunPage<StudentProgressRow>["data"] & {
    summary?: StudentProgressSummary;
  };
}

export interface StudentLevelProgressItem {
  level_id: string;
  level_slug: string;
  hsk_band: number;
  title_en: string;
  title_zh: string;
  total_lessons: number;
  completed_count: number;
  in_progress_count: number;
  completion_pct: number;
}

export interface StudentLessonProgressItem {
  lesson_id: string;
  level_slug: string;
  level_title_en: string;
  hsk_band: number;
  unit_number: number;
  lesson_order: number;
  lesson_slug: string;
  title_hans: string;
  title_en: string;
  status: "completed" | "in_progress" | "not_started";
  completed_at: string | null;
  completion_source: "" | "quiz" | "manual";
  current_step: number;
  completed_steps: number[];
  best_quiz_score: number | null;
  attempts: number;
  last_studied_at: string | null;
}

export interface StudentProgressDetail {
  member: {
    member_id: number;
    username: string;
    nick_name: string;
    email: string;
    date_joined: string | null;
  };
  summary: {
    total_lessons: number;
    completed_count: number;
    in_progress_count: number;
    not_started_count: number;
    completion_pct: number;
    avg_quiz_score: number | null;
    last_studied_at: string | null;
  };
  levels: StudentLevelProgressItem[];
  lessons: StudentLessonProgressItem[];
  study_activity: {
    read_works_count: number;
    completed_quizzes_count: number;
    practiced_chars_count: number;
  };
}

export const listStudentProgress = (params?: {
  page?: number;
  page_size?: number;
  q?: string;
  level_slug?: string;
  status?: string;
  ordering?: string;
}) =>
  http.request<StudentProgressListPage>("get", "/moyun/admin/student-progress/", {
    params
  });

export const getStudentProgressDetail = (
  memberId: number,
  params?: { level_slug?: string; status?: string }
) =>
  http.request<MoyunItemRes<StudentProgressDetail>>(
    "get",
    `/moyun/admin/student-progress/${memberId}/`,
    { params }
  );

// ---------------------------------------------------------------------------
// Thirty-Six Stratagems (/moyun/admin/stratagems/)
// ---------------------------------------------------------------------------
export interface AdminStratagem {
  id: string;
  set_index: number;
  stratagem_number: number;
  slug: string;
  difficulty_tier: number;
  sort_order: number;
  title_hans: string;
  title_hant: string;
  title_pinyin: string;
  title_zhuyin: string;
  literal_en: string;
  idiomatic_en: string;
  idiom_aliases_json: string[];
  source_reliability: "primary_chronicle" | "romance_noted" | "disputed_noted";
  ethics_tier: "standard" | "defensive_focus" | "high_reframing";
  age_grade: "ages_9_14" | "adult_classical";
  summary_en: string;
  summary_zh: string;
  translations_json?: TranslationsJson;
  maxim_lines_json: Record<string, unknown>[];
  commentary_lines_json: Record<string, unknown>[];
  variant_notes_json: Record<string, unknown>[];
  iching_hexagram_json: Record<string, unknown> | null;
  historical_cases_json: Record<string, unknown>[];
  reframing_json: Record<string, unknown>;
  hook_dilemma_json: Record<string, unknown>;
  classical_lexicon_json: Record<string, unknown>[];
  counterplay_json: Record<string, unknown>;
  writing_chars_json: Record<string, unknown>[];
  quiz_json: Record<string, unknown>[];
  game_engine_id: string;
  game_config_json: Record<string, unknown>;
  nlc_1941_pages_json: Record<string, unknown>[];
  source_edition: string;
  illustration_url: string;
  illustration_alt_en: string;
  illustration_caption_zh: string;
  pronunciation_dict_json: string[];
  audio_normal_path: string;
  audio_slow_path: string;
  audio_normal_opus_path: string;
  audio_slow_opus_path: string;
  pdf_hans_letter_path: string;
  pdf_hans_a4_path: string;
  pdf_hant_letter_path: string;
  pdf_hant_a4_path: string;
  status: "draft" | "published" | "unpublished";
  unpublish_reason: string;
  published_at: string | null;
  updated_at: string;
}

export const listAdminStratagems = (params?: {
  set?: number;
  status?: string;
  engine?: string;
  q?: string;
}) =>
  http.request<MoyunItemRes<{ results: AdminStratagem[] }>>(
    "get",
    "/moyun/admin/stratagems/",
    { params }
  );

export const getAdminStratagem = (id: string) =>
  http.request<MoyunItemRes<AdminStratagem>>(
    "get",
    `/moyun/admin/stratagems/${id}/`
  );

export const createAdminStratagem = (data: Partial<AdminStratagem>) =>
  http.request<MoyunItemRes<AdminStratagem>>(
    "post",
    "/moyun/admin/stratagems/",
    { data }
  );

export const updateAdminStratagem = (
  id: string,
  data: Partial<AdminStratagem>
) =>
  http.request<MoyunItemRes<AdminStratagem>>(
    "patch",
    `/moyun/admin/stratagems/${id}/`,
    { data }
  );

export const deleteAdminStratagem = (id: string) =>
  http.request<MoyunItemRes<{ deleted: boolean }>>(
    "delete",
    `/moyun/admin/stratagems/${id}/`
  );

export const validateAdminStratagem = (id: string) =>
  http.request<MoyunItemRes<{ valid: boolean; errors: string[] }>>(
    "post",
    `/moyun/admin/stratagems/${id}/validate/`
  );

export const publishAdminStratagem = (id: string) =>
  http.request<MoyunItemRes<AdminStratagem>>(
    "post",
    `/moyun/admin/stratagems/${id}/publish/`
  );

export const unpublishAdminStratagem = (id: string, reason: string) =>
  http.request<MoyunItemRes<AdminStratagem>>(
    "post",
    `/moyun/admin/stratagems/${id}/unpublish/`,
    { data: { reason } }
  );

export const generateStratagemTts = (id: string, data?: { voice_id?: string }) =>
  http.request<MoyunItemRes<Record<string, unknown>>>(
    "post",
    `/moyun/admin/stratagems/${id}/generate-tts/`,
    { data, timeout: 180000 }
  );

export const generateStratagemVocabTts = (id: string) =>
  http.request<MoyunItemRes<Record<string, unknown>>>(
    "post",
    `/moyun/admin/stratagems/${id}/generate-vocab-tts/`,
    { timeout: 180000 }
  );

export const generateStratagemPdfs = (id: string) =>
  http.request<MoyunItemRes<{ generated: string[]; paths: Record<string, string> }>>(
    "post",
    `/moyun/admin/stratagems/${id}/generate-pdfs/`,
    { timeout: 180000 }
  );

export const uploadStratagemMedia = (id: string, kind: string, file: File) => {
  const form = new FormData();
  form.append("kind", kind);
  form.append("file", file);
  return http.request<MoyunItemRes<{ kind: string; path: string }>>(
    "post",
    `/moyun/admin/stratagems/${id}/upload-media/`,
    {
      data: form,
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 120000
    }
  );
};

export const fetchAdminStratagemMediaBlob = (id: string, kind: string) =>
  http.request<Blob>(
    "get",
    `/moyun/admin/stratagems/${id}/media-preview/${kind}/`,
    { responseType: "blob", timeout: 60000 }
  );

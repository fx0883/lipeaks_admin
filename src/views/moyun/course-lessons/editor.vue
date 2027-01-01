<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ElMessage, ElMessageBox } from "element-plus";
import {
  createCourseLesson,
  fetchAdminCourseCoachAudioBlob,
  fetchAdminCourseLessonMediaBlob,
  fetchAdminCourseVocabAudioBlob,
  generateCourseLessonCoachTts,
  generateCourseLessonPdfs,
  generateCourseLessonTts,
  generateCourseLessonVocabTts,
  getCourseLesson,
  listCourseLevels,
  publishCourseLesson,
  syncCourseLessonWordlist,
  updateCourseLesson,
  uploadCourseLessonMedia,
  validateCourseLesson,
  type CourseLevel,
  type OutOfLevelWord,
  type TranslationsJson
} from "@/api/modules/moyun";
import TranslationsJsonEditor, {
  type TranslationFieldSpec
} from "@/views/moyun/components/TranslationsJsonEditor.vue";

const lessonTranslationFields: TranslationFieldSpec[] = [
  { key: "title", label: "课节标题" },
  { key: "unit_title", label: "单元标题" },
  { key: "summary", label: "课程摘要", type: "textarea", rows: 2 },
  { key: "review_label", label: "复习标签" },
  { key: "objectives", label: "学习目标 JSON", type: "json", rows: 3 },
  { key: "grammar_notes", label: "语法译注 JSON", type: "json", rows: 4 }
];

defineOptions({ name: "MoyunCourseLessonsEditor" });
const route = useRoute();
const router = useRouter();

const lessonId = ref<string>((route.query.id as string) || "");
const lessonStatus = ref<"draft" | "published" | "unpublished">("draft");
const isPublishedLocked = computed(() => lessonStatus.value === "published");
const levels = ref<CourseLevel[]>([]);
const linkedWordlistCode = ref<string | null>(null);

const saving = ref(false);
const publishing = ref(false);
const ttsLoading = ref(false);
const vocabTtsLoading = ref(false);
const coachTtsLoading = ref(false);
const pdfLoading = ref(false);
const syncLoading = ref(false);
const validationErrors = ref<string[]>([]);
const outOfLevelWords = ref<OutOfLevelWord[]>([]);
const isUnmounted = ref(false);
const previewSeq = reactive<Record<"audio-normal" | "audio-slow", number>>({
  "audio-normal": 0,
  "audio-slow": 0
});

const voiceOptions = [
  { value: "Chinese (Mandarin)_Gentleman", label: "温润男声（默认/Speaker A）" },
  { value: "Chinese (Mandarin)_News_Anchor", label: "新闻女声（中文导师 / 词卡 / Speaker B 推荐）" },
  { value: "Chinese (Mandarin)_Lyrical_Voice", label: "抒情男声（旁白推荐）" }
];
const speakerVoices = reactive({
  default_voice_id: "Chinese (Mandarin)_Gentleman",
  A: "Chinese (Mandarin)_Gentleman",
  B: "Chinese (Mandarin)_News_Anchor",
  narrator: "Chinese (Mandarin)_Lyrical_Voice"
});

const audioPreviewUrls = reactive<Record<"audio-normal" | "audio-slow", string>>({
  "audio-normal": "",
  "audio-slow": ""
});
const vocabAudioMap = ref<
  Record<string, { path: string; hash?: string; duration_ms?: number; voice_id?: string }>
>({});
const coachAudioMap = ref<
  Record<string, { path: string; content_hash?: string; duration_ms?: number; voice_ids?: string[] }>
>({});
const vocabPreviewUrls = reactive(new Map<string, string>());
const coachPreviewUrls = reactive(new Map<string, string>());
const mediaPaths = reactive<Record<string, string>>({
  "audio-normal": "",
  "audio-slow": "",
  "hans-letter": "",
  "hans-a4": "",
  "hant-letter": "",
  "hant-a4": ""
});
const mediaKinds = [
  "audio-normal",
  "audio-slow",
  "hans-letter",
  "hans-a4",
  "hant-letter",
  "hant-a4"
];

const form = reactive({
  level: "",
  slug: "",
  unit_number: 1,
  unit_title_en: "",
  lesson_order: 1,
  pedagogy_version: 1 as 1 | 2,
  default_scaffold: "full" as "full" | "reading" | "challenge",
  review_label_en: "",
  title_en: "",
  title_hans: "",
  title_hant: "",
  summary_en: "",
  estimated_minutes: 10,
  objectivesText: "[]",
  reviewVocabText: "[]",
  vocabText: "[]",
  supportVocabText: "[]",
  properNounsText: "[]",
  pronunciationDictText: "[]",
  linesText: "[]",
  grammarText: "[]",
  writingCharsText: "[]",
  quizText: "[]",
  sceneMediaText: "[]",
  coachScriptsText: "[]",
  translations_json: {} as TranslationsJson
});

const vocabMapEntries = computed(() =>
  Object.entries(vocabAudioMap.value || {}).map(([term, meta]) => {
    const base = (meta?.path || "").split("/").pop() || "";
    const hash = meta?.hash || base.replace(/\.mp3$/i, "");
    return { term, hash, duration_ms: meta?.duration_ms ?? 0, path: meta?.path || "" };
  })
);
const coachMapEntries = computed(() =>
  Object.entries(coachAudioMap.value || {})
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, meta]) => {
      const [stepKey, lang] = key.split(":");
      return {
        key,
        stepKey,
        lang: (lang === "zh" ? "zh" : "en") as "en" | "zh",
        duration_ms: meta?.duration_ms ?? 0,
        content_hash: meta?.content_hash || ""
      };
    })
);

function parseJsonField(
  label: string,
  raw: string
): { ok: true; value: any } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch (err) {
    ElMessage.error(
      `「${label}」JSON 格式错误：${err instanceof Error ? err.message : String(err)}`
    );
    return { ok: false };
  }
}

function revokeAudioPreview(kind: "audio-normal" | "audio-slow") {
  if (audioPreviewUrls[kind]) {
    URL.revokeObjectURL(audioPreviewUrls[kind]);
    audioPreviewUrls[kind] = "";
  }
}

function revokeVocabPreviews() {
  for (const url of vocabPreviewUrls.values()) {
    URL.revokeObjectURL(url);
  }
  vocabPreviewUrls.clear();
}

function revokeCoachPreviews() {
  for (const url of coachPreviewUrls.values()) {
    URL.revokeObjectURL(url);
  }
  coachPreviewUrls.clear();
}

function revokeAllAudioPreviews() {
  revokeAudioPreview("audio-normal");
  revokeAudioPreview("audio-slow");
  revokeVocabPreviews();
  revokeCoachPreviews();
}

async function refreshAudioPreview(kind: "audio-normal" | "audio-slow") {
  const reqId = lessonId.value;
  const seq = ++previewSeq[kind];
  if (!reqId || !mediaPaths[kind]) {
    revokeAudioPreview(kind);
    return;
  }
  try {
    const blob = await fetchAdminCourseLessonMediaBlob(reqId, kind);
    if (isUnmounted.value || lessonId.value !== reqId || previewSeq[kind] !== seq) {
      return;
    }
    revokeAudioPreview(kind);
    if (blob instanceof Blob) {
      audioPreviewUrls[kind] = URL.createObjectURL(blob);
    }
  } catch {
    if (previewSeq[kind] === seq && lessonId.value === reqId) {
      revokeAudioPreview(kind);
    }
  }
}

async function onPreviewVocab(hash: string) {
  if (!lessonId.value || !/^[0-9a-f]{12}$/.test(hash)) return;
  const reqId = lessonId.value;
  try {
    const blob = await fetchAdminCourseVocabAudioBlob(reqId, hash);
    if (isUnmounted.value || lessonId.value !== reqId || !(blob instanceof Blob)) return;
    const prev = vocabPreviewUrls.get(hash);
    if (prev) URL.revokeObjectURL(prev);
    vocabPreviewUrls.set(hash, URL.createObjectURL(blob));
  } catch {
    // Handled by global http error interceptor (now parses Blob JSON errors)
  }
}

async function onPreviewCoach(key: string, stepKey: string, lang: "en" | "zh") {
  if (!lessonId.value) return;
  const reqId = lessonId.value;
  try {
    const blob = await fetchAdminCourseCoachAudioBlob(reqId, stepKey, lang);
    if (isUnmounted.value || lessonId.value !== reqId || !(blob instanceof Blob)) return;
    const prev = coachPreviewUrls.get(key);
    if (prev) URL.revokeObjectURL(prev);
    coachPreviewUrls.set(key, URL.createObjectURL(blob));
  } catch {
    // Handled by global http error interceptor (now parses Blob JSON errors)
  }
}

function resetForm() {
  revokeAllAudioPreviews();
  lessonStatus.value = "draft";
  linkedWordlistCode.value = null;
  vocabAudioMap.value = {};
  coachAudioMap.value = {};
  validationErrors.value = [];
  outOfLevelWords.value = [];
  form.level = levels.value[0]?.id || "";
  form.slug = "";
  form.unit_number = 1;
  form.unit_title_en = "";
  form.lesson_order = 1;
  form.pedagogy_version = 1;
  form.default_scaffold = "full";
  form.review_label_en = "";
  form.title_en = "";
  form.title_hans = "";
  form.title_hant = "";
  form.summary_en = "";
  form.estimated_minutes = 10;
  form.objectivesText = "[]";
  form.reviewVocabText = "[]";
  form.vocabText = "[]";
  form.supportVocabText = "[]";
  form.properNounsText = "[]";
  form.pronunciationDictText = "[]";
  form.linesText = "[]";
  form.grammarText = "[]";
  form.writingCharsText = "[]";
  form.quizText = "[]";
  form.sceneMediaText = "[]";
  form.coachScriptsText = "[]";
  form.translations_json = {};
  for (const k of mediaKinds) {
    mediaPaths[k] = "";
  }
}

function acceptForKind(kind: string): string {
  return kind.startsWith("audio-") ? "audio/mpeg,audio/mp4,.mp3,.m4a" : "application/pdf,.pdf";
}

function hydrateFromLesson(d: any) {
  lessonStatus.value = d.status || "draft";
  linkedWordlistCode.value = d.linked_wordlist_code || null;
  form.level = d.level || "";
  form.slug = d.slug || "";
  form.unit_number = d.unit_number ?? 1;
  form.unit_title_en = d.unit_title_en || "";
  form.lesson_order = d.lesson_order ?? 1;
  form.pedagogy_version = d.pedagogy_version === 2 ? 2 : 1;
  form.default_scaffold =
    d.default_scaffold === "reading" || d.default_scaffold === "challenge"
      ? d.default_scaffold
      : "full";
  form.review_label_en = d.review_label_en || "";
  form.title_en = d.title_en || "";
  form.title_hans = d.title_hans || "";
  form.title_hant = d.title_hant || "";
  form.summary_en = d.summary_en || "";
  form.estimated_minutes = d.estimated_minutes ?? 10;
  form.objectivesText = JSON.stringify(d.objectives_json || [], null, 2);
  form.reviewVocabText = JSON.stringify(d.review_vocab_json || [], null, 2);
  form.vocabText = JSON.stringify(d.vocab_json || [], null, 2);
  form.supportVocabText = JSON.stringify(d.support_vocab_json || [], null, 2);
  form.properNounsText = JSON.stringify(d.proper_nouns_json || [], null, 2);
  form.pronunciationDictText = JSON.stringify(
    d.pronunciation_dict_json || [],
    null,
    2
  );
  form.linesText = JSON.stringify(d.lines_json || [], null, 2);
  form.grammarText = JSON.stringify(d.grammar_json || [], null, 2);
  form.writingCharsText = JSON.stringify(d.writing_chars_json || [], null, 2);
  form.quizText = JSON.stringify(d.quiz_json || [], null, 2);
  form.sceneMediaText = JSON.stringify(d.scene_media_json || [], null, 2);
  form.coachScriptsText = JSON.stringify(d.coach_scripts_json || [], null, 2);
  form.translations_json = d.translations_json || {};
  vocabAudioMap.value = d.vocab_audio_map_json || {};
  coachAudioMap.value = d.coach_audio_map_json || {};
  mediaPaths["audio-normal"] = d.audio_normal_path || "";
  mediaPaths["audio-slow"] = d.audio_slow_path || "";
  mediaPaths["hans-letter"] = d.pdf_hans_letter_path || "";
  mediaPaths["hans-a4"] = d.pdf_hans_a4_path || "";
  mediaPaths["hant-letter"] = d.pdf_hant_letter_path || "";
  mediaPaths["hant-a4"] = d.pdf_hant_a4_path || "";
}

async function loadLesson() {
  if (!lessonId.value) return;
  const res = await getCourseLesson(lessonId.value);
  hydrateFromLesson(res.data);
  await Promise.all([
    refreshAudioPreview("audio-normal"),
    refreshAudioPreview("audio-slow")
  ]);
}

async function onSave(): Promise<boolean> {
  const objectives = parseJsonField("学习目标", form.objectivesText);
  const reviewVocab = parseJsonField("热身/复现词 review_vocab_json", form.reviewVocabText);
  const vocab = parseJsonField("词表 vocab_json", form.vocabText);
  const supportVocab = parseJsonField("支撑词 support_vocab_json", form.supportVocabText);
  const properNouns = parseJsonField("专名豁免 proper_nouns_json", form.properNounsText);
  const pronDict = parseJsonField("发音覆写 pronunciation_dict_json", form.pronunciationDictText);
  const lines = parseJsonField("对话/课文 lines_json", form.linesText);
  const grammar = parseJsonField("语法/规律卡 grammar_json", form.grammarText);
  const writingChars = parseJsonField("书写笔顺字 writing_chars_json", form.writingCharsText);
  const quiz = parseJsonField("测验 quiz_json", form.quizText);
  const sceneMedia = parseJsonField("场景背景图 scene_media_json", form.sceneMediaText);
  const coachScripts = parseJsonField("双语导师脚本 coach_scripts_json", form.coachScriptsText);
  if (
    !objectives.ok ||
    !reviewVocab.ok ||
    !vocab.ok ||
    !supportVocab.ok ||
    !properNouns.ok ||
    !pronDict.ok ||
    !lines.ok ||
    !grammar.ok ||
    !writingChars.ok ||
    !quiz.ok ||
    !sceneMedia.ok ||
    !coachScripts.ok
  ) {
    return false;
  }

  const payload: Record<string, any> = {
    unit_number: form.unit_number,
    unit_title_en: form.unit_title_en,
    lesson_order: form.lesson_order,
    review_label_en: form.review_label_en,
    title_en: form.title_en,
    title_hans: form.title_hans,
    title_hant: form.title_hant,
    summary_en: form.summary_en,
    estimated_minutes: form.estimated_minutes,
    objectives_json: objectives.value,
    proper_nouns_json: properNouns.value,
    grammar_json: grammar.value,
    quiz_json: quiz.value,
    translations_json: form.translations_json || {}
  };
  // Omit all 12 media-coupled locked fields when published to avoid 409 WORK_PUBLISHED_LOCKED
  if (!isPublishedLocked.value) {
    payload.level = form.level;
    payload.slug = form.slug.trim();
    payload.pedagogy_version = form.pedagogy_version;
    payload.default_scaffold = form.default_scaffold;
    payload.review_vocab_json = reviewVocab.value;
    payload.vocab_json = vocab.value;
    payload.support_vocab_json = supportVocab.value;
    payload.pronunciation_dict_json = pronDict.value;
    payload.lines_json = lines.value;
    payload.writing_chars_json = writingChars.value;
    payload.scene_media_json = sceneMedia.value;
    payload.coach_scripts_json = coachScripts.value;
  }

  saving.value = true;
  try {
    if (lessonId.value) {
      const res = await updateCourseLesson(lessonId.value, payload);
      hydrateFromLesson(res.data);
      ElMessage.success("课节已保存");
    } else {
      const res = await createCourseLesson(payload);
      lessonId.value = res.data.id;
      hydrateFromLesson(res.data);
      router.replace(`/moyun/course-lessons/editor?id=${lessonId.value}`);
      ElMessage.success("课节草稿已创建");
    }
    return true;
  } catch {
    return false;
  } finally {
    saving.value = false;
  }
}

async function onValidate() {
  if (!lessonId.value) {
    ElMessage.warning("请先保存课节草稿");
    return;
  }
  if (!(await onSave())) return;
  try {
    const res = await validateCourseLesson(lessonId.value);
    validationErrors.value = res.data.errors || [];
    outOfLevelWords.value = res.data.out_of_level_words || [];
    if (res.data.valid) {
      ElMessage.success("发布校验通过（无超纲词）");
    } else {
      ElMessage.error(`校验未通过，共 ${validationErrors.value.length} 项错误`);
    }
  } catch {
    // Handled by global http error interceptor
  }
}

async function onGenerateTts() {
  if (!lessonId.value) return;
  if (!(await onSave())) return;
  ttsLoading.value = true;
  try {
    const res = await generateCourseLessonTts(lessonId.value, {
      default_voice_id: speakerVoices.default_voice_id,
      speaker_voices: {
        A: speakerVoices.A,
        B: speakerVoices.B,
        narrator: speakerVoices.narrator
      }
    });
    hydrateFromLesson(res.data);
    await Promise.all([
      refreshAudioPreview("audio-normal"),
      refreshAudioPreview("audio-slow")
    ]);
    const s = res.data.tts_summary;
    ElMessage.success(
      `双速多角色语音合成完成（normal ${s?.normal_duration_ms ?? 0}ms / slow ${s?.slow_duration_ms ?? 0}ms）`
    );
  } catch {
    // Handled by global http error interceptor
  } finally {
    ttsLoading.value = false;
  }
}

async function onGenerateVocabTts() {
  if (!lessonId.value) return;
  if (!(await onSave())) return;
  vocabTtsLoading.value = true;
  try {
    revokeVocabPreviews();
    const res = await generateCourseLessonVocabTts(lessonId.value, { force: false });
    hydrateFromLesson(res.data);
    const s = res.data.vocab_tts_summary;
    ElMessage.success(
      `词级音频合成完成：新合成 ${s?.synthesized ?? 0}，缓存命中 ${s?.cache_hits ?? 0}，跳过 ${s?.skipped ?? 0}，剩余 ${s?.remaining_count ?? 0}`
    );
  } catch {
    // Handled by global http error interceptor
  } finally {
    vocabTtsLoading.value = false;
  }
}

async function onGenerateCoachTts() {
  if (!lessonId.value) return;
  if (!(await onSave())) return;
  coachTtsLoading.value = true;
  try {
    revokeCoachPreviews();
    const res = await generateCourseLessonCoachTts(lessonId.value, {
      langs: ["en", "zh"],
      force: false
    });
    hydrateFromLesson(res.data);
    const s = res.data.coach_tts_summary;
    ElMessage.success(
      `双语导师音频合成完成：新生成 ${s?.generated ?? 0}，跳过 ${s?.skipped ?? 0}`
    );
  } catch {
    // Handled by global http error interceptor
  } finally {
    coachTtsLoading.value = false;
  }
}

async function onGeneratePdfs() {
  if (!lessonId.value) return;
  if (!(await onSave())) return;
  pdfLoading.value = true;
  try {
    const res = await generateCourseLessonPdfs(lessonId.value);
    hydrateFromLesson(res.data);
    ElMessage.success("已生成 4 版多页 PDF 学习单");
  } catch {
    // Handled by global http error interceptor
  } finally {
    pdfLoading.value = false;
  }
}

async function onUpload(kind: string, ev: Event) {
  const input = ev.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file || !lessonId.value) return;
  try {
    const res = await uploadCourseLessonMedia(lessonId.value, kind, file);
    mediaPaths[kind] = res.data.storage_path;
    if (kind === "audio-normal" || kind === "audio-slow") {
      await refreshAudioPreview(kind);
    }
    ElMessage.success(`已上传 ${kind}`);
  } catch {
    // Handled by global http error interceptor
  } finally {
    input.value = "";
  }
}

async function onSyncWordlist() {
  if (!lessonId.value) return;
  syncLoading.value = true;
  try {
    const res = await syncCourseLessonWordlist(lessonId.value);
    linkedWordlistCode.value = res.data.code;
    ElMessage.success(
      `已同步字表 ${res.data.code}（${res.data.unique_char_count} 字）`
    );
  } catch {
    // Handled by global http error interceptor
  } finally {
    syncLoading.value = false;
  }
}

async function onPublish() {
  if (!lessonId.value) return;
  try {
    await ElMessageBox.confirm(
      `确认发布课节「${form.title_hans || form.title_en || form.slug}」？发布后将锁定核心媒体耦合字段并触发前台 ISR 刷新。`,
      "发布确认",
      {
        confirmButtonText: "确认发布",
        cancelButtonText: "取消",
        type: "warning"
      }
    );
  } catch {
    return;
  }
  if (!(await onSave())) return;
  publishing.value = true;
  try {
    const res = await publishCourseLesson(lessonId.value);
    hydrateFromLesson(res.data);
    validationErrors.value = [];
    outOfLevelWords.value = [];
    ElMessage.success("课节已发布并触发前台 ISR 刷新");
  } catch (err: any) {
    const errorCode = err?.error_code || err?.response?.data?.error_code;
    if (errorCode === "PUBLISH_VALIDATION_FAILED") {
      const payload = err?.data || err?.response?.data?.data || {};
      validationErrors.value = payload.errors || [err?.message || "发布校验未通过"];
      outOfLevelWords.value = payload.out_of_level_words || [];
    }
  } finally {
    publishing.value = false;
  }
}

watch(
  () => route.query.id,
  newId => {
    const idStr = (newId as string) || "";
    if (idStr === lessonId.value) return;
    lessonId.value = idStr;
    validationErrors.value = [];
    outOfLevelWords.value = [];
    if (idStr) {
      revokeAllAudioPreviews();
      loadLesson();
    } else {
      resetForm();
    }
  }
);

onMounted(async () => {
  const res = await listCourseLevels({ page_size: 100 });
  levels.value = res.data.results || [];
  if (lessonId.value) {
    await loadLesson();
  } else {
    resetForm();
  }
});

onBeforeUnmount(() => {
  isUnmounted.value = true;
  revokeAllAudioPreviews();
});
</script>

<template>
  <el-card shadow="never">
    <template #header>
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-3">
          <el-button @click="router.push('/moyun/course-lessons')">
            返回列表
          </el-button>
          <span class="font-medium">
            {{ lessonId ? "编辑课程课节" : "新建课程课节" }}
          </span>
          <el-tag
            :type="
              lessonStatus === 'published'
                ? 'success'
                : lessonStatus === 'unpublished'
                  ? 'danger'
                  : 'info'
            "
          >
            {{ lessonStatus }}
          </el-tag>
          <el-tag v-if="form.pedagogy_version === 2" type="warning">
            v2 六步教学法
          </el-tag>
          <span v-if="linkedWordlistCode" class="text-xs text-gray-500 dark:text-[var(--el-text-color-secondary)]">
            字表：{{ linkedWordlistCode }}
          </span>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <el-button type="primary" :loading="saving" @click="onSave">
            保存
          </el-button>
          <el-button :disabled="!lessonId" @click="onValidate">
            发布前校验
          </el-button>
          <el-button
            :disabled="!lessonId || isPublishedLocked"
            :loading="syncLoading"
            @click="onSyncWordlist"
          >
            同步字表
          </el-button>
          <el-button
            v-if="!isPublishedLocked"
            type="success"
            :disabled="!lessonId"
            :loading="publishing"
            @click="onPublish"
          >
            发布
          </el-button>
        </div>
      </div>
    </template>

    <el-alert
      v-if="isPublishedLocked"
      type="warning"
      :closable="false"
      class="mb-4"
      title="发布锁定中：当前课节已上线。level、slug、pedagogy_version、default_scaffold、review_vocab_json、vocab_json、support_vocab_json、lines_json、pronunciation_dict_json、writing_chars_json、scene_media_json、coach_scripts_json 及音视频/PDF 重生成按钮已锁定；如需修改请先下架。"
    />

    <el-alert
      v-if="!isPublishedLocked && form.pedagogy_version === 2"
      type="info"
      :closable="false"
      class="mb-4"
      title="切换为 v2 后需满足 6 步结构、词级音频与双语导师音频门禁才能发布。"
    />

    <el-alert
      v-if="validationErrors.length > 0"
      type="error"
      :closable="false"
      class="mb-4"
      title="发布校验未通过"
    >
      <ul class="ml-4 list-disc text-sm">
        <li v-for="(err, i) in validationErrors" :key="i">{{ err }}</li>
      </ul>
    </el-alert>

    <div v-if="outOfLevelWords.length > 0" class="mb-4">
      <div class="mb-2 text-sm font-medium text-red-600">
        GF0025-2021 超纲词明细（HSK ≥ 1 硬拦截）
      </div>
      <el-table :data="outOfLevelWords" size="small" border>
        <el-table-column prop="term" label="超纲词" width="160" />
        <el-table-column prop="band" label="词表等级" width="120" />
        <el-table-column prop="line_index" label="所在行 (line_index)" width="150" />
      </el-table>
    </div>

    <el-form label-width="150px" class="grid grid-cols-1 gap-x-6 md:grid-cols-2">
      <el-form-item label="所属级别">
        <el-select
          v-model="form.level"
          :disabled="isPublishedLocked"
          class="w-full"
        >
          <el-option
            v-for="lv in levels"
            :key="lv.id"
            :label="`${lv.slug} · ${lv.title_en}`"
            :value="lv.id"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="Slug">
        <el-input
          v-model="form.slug"
          :disabled="isPublishedLocked"
          placeholder="greetings-and-names"
        />
      </el-form-item>
      <el-form-item label="教学法版本">
        <el-select
          v-model="form.pedagogy_version"
          :disabled="isPublishedLocked"
          class="w-full"
          data-testid="pedagogy-version-select"
        >
          <el-option :value="1" label="v1 · 基础平铺课节" />
          <el-option :value="2" label="v2 · 六步渐进互动课节" />
        </el-select>
      </el-form-item>
      <el-form-item label="默认脚手架">
        <el-select
          v-model="form.default_scaffold"
          :disabled="isPublishedLocked"
          class="w-full"
          data-testid="default-scaffold-select"
        >
          <el-option value="full" label="Full Support（拼音+英文）" />
          <el-option value="reading" label="Reading Focus（隐藏英文）" />
          <el-option value="challenge" label="Pure Hanzi Challenge（盲读）" />
        </el-select>
      </el-form-item>
      <el-form-item label="单元号 / 课次">
        <div class="flex gap-2">
          <el-input-number v-model="form.unit_number" :min="1" />
          <el-input-number v-model="form.lesson_order" :min="1" />
        </div>
      </el-form-item>
      <el-form-item label="单元英文标题">
        <el-input v-model="form.unit_title_en" />
      </el-form-item>
      <el-form-item label="热身栏标题 (EN)">
        <el-input
          v-model="form.review_label_en"
          placeholder="Survival Warm-up Phrases"
        />
      </el-form-item>
      <el-form-item label="预计时长 (分钟)">
        <el-input-number v-model="form.estimated_minutes" :min="1" :max="180" />
      </el-form-item>
      <el-form-item label="English Title">
        <el-input v-model="form.title_en" />
      </el-form-item>
      <el-form-item label="中文标题 (简 / 繁)">
        <div class="flex w-full gap-2">
          <el-input v-model="form.title_hans" placeholder="简体" />
          <el-input v-model="form.title_hant" placeholder="繁體" />
        </div>
      </el-form-item>
      <el-form-item label="简介 (EN)" class="md:col-span-2">
        <el-input v-model="form.summary_en" type="textarea" :rows="2" />
      </el-form-item>
    </el-form>

    <el-divider>媒体资产 · MiniMax 对话/词级/双语导师语音与 4 版 PDF</el-divider>
    <div class="mb-4 rounded border border-gray-200 p-4">
      <div class="mb-3 flex flex-wrap items-center gap-3">
        <el-select v-model="speakerVoices.A" style="width: 220px" :disabled="isPublishedLocked">
          <el-option v-for="v in voiceOptions" :key="v.value" :label="`A: ${v.label}`" :value="v.value" />
        </el-select>
        <el-select v-model="speakerVoices.B" style="width: 220px" :disabled="isPublishedLocked">
          <el-option v-for="v in voiceOptions" :key="v.value" :label="`B: ${v.label}`" :value="v.value" />
        </el-select>
        <el-select v-model="speakerVoices.narrator" style="width: 220px" :disabled="isPublishedLocked">
          <el-option v-for="v in voiceOptions" :key="v.value" :label="`旁白: ${v.label}`" :value="v.value" />
        </el-select>
        <el-button
          type="primary"
          :disabled="!lessonId || isPublishedLocked"
          :loading="ttsLoading"
          @click="onGenerateTts"
        >
          MiniMax 生成双速语音
        </el-button>
        <el-button
          type="primary"
          plain
          :disabled="!lessonId || isPublishedLocked"
          :loading="vocabTtsLoading"
          data-testid="btn-generate-vocab-tts"
          @click="onGenerateVocabTts"
        >
          合成词级与测验音频（MiniMax）
        </el-button>
        <el-button
          type="success"
          plain
          :disabled="!lessonId || isPublishedLocked"
          :loading="coachTtsLoading"
          data-testid="btn-generate-coach-tts"
          @click="onGenerateCoachTts"
        >
          合成双语导师讲解（MiniMax）
        </el-button>
        <el-button
          type="warning"
          :disabled="!lessonId || isPublishedLocked"
          :loading="pdfLoading"
          @click="onGeneratePdfs"
        >
          生成 4 版 PDF
        </el-button>
      </div>

      <div class="mb-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <div class="mb-1 text-xs text-gray-600 dark:text-[var(--el-text-color-regular)]">
            常速预览 (audio-normal): {{ mediaPaths["audio-normal"] || "未生成" }}
          </div>
          <audio
            v-if="audioPreviewUrls['audio-normal']"
            :src="audioPreviewUrls['audio-normal']"
            controls
            class="w-full"
          />
        </div>
        <div>
          <div class="mb-1 text-xs text-gray-600 dark:text-[var(--el-text-color-regular)]">
            慢速预览 (audio-slow): {{ mediaPaths["audio-slow"] || "未生成" }}
          </div>
          <audio
            v-if="audioPreviewUrls['audio-slow']"
            :src="audioPreviewUrls['audio-slow']"
            controls
            class="w-full"
          />
        </div>
      </div>

      <div v-if="vocabMapEntries.length > 0" class="mb-4 rounded bg-gray-50 dark:bg-[var(--el-fill-color-light)] p-3">
        <div class="mb-2 text-xs font-medium text-gray-700 dark:text-[var(--el-text-color-primary)]">
          词级与测验音频已就绪（{{ vocabMapEntries.length }} 条，点击按需试听）
        </div>
        <div class="flex flex-wrap gap-2">
          <div
            v-for="item in vocabMapEntries"
            :key="item.hash || item.term"
            class="flex items-center gap-2 rounded border border-gray-200 dark:border-[var(--el-border-color)] bg-white dark:bg-[var(--el-bg-color)] px-2 py-1 text-xs"
          >
            <span>{{ item.term }} ({{ item.duration_ms }}ms)</span>
            <el-button
              v-if="!vocabPreviewUrls.get(item.hash)"
              link
              type="primary"
              size="small"
              @click="onPreviewVocab(item.hash)"
            >
              试听
            </el-button>
            <audio
              v-else
              :src="vocabPreviewUrls.get(item.hash)"
              controls
              style="height: 24px; width: 150px"
            />
          </div>
        </div>
      </div>

      <div v-if="coachMapEntries.length > 0" class="mb-4 rounded bg-gray-50 dark:bg-[var(--el-fill-color-light)] p-3">
        <div class="mb-2 text-xs font-medium text-gray-700 dark:text-[var(--el-text-color-primary)]">
          双语导师语音已就绪（{{ coachMapEntries.length }} 条，点击按需试听）
        </div>
        <div class="grid grid-cols-1 gap-2 md:grid-cols-2">
          <div
            v-for="item in coachMapEntries"
            :key="item.key"
            class="flex items-center justify-between gap-2 rounded border border-gray-200 dark:border-[var(--el-border-color)] bg-white dark:bg-[var(--el-bg-color)] px-2 py-1 text-xs"
          >
            <span>
              <strong>{{ item.stepKey }}</strong> · {{ item.lang.toUpperCase() }}
              ({{ (item.duration_ms / 1000).toFixed(1) }}s)
            </span>
            <el-button
              v-if="!coachPreviewUrls.get(item.key)"
              link
              type="primary"
              size="small"
              @click="onPreviewCoach(item.key, item.stepKey, item.lang)"
            >
              试听
            </el-button>
            <audio
              v-else
              :src="coachPreviewUrls.get(item.key)"
              controls
              style="height: 24px; width: 180px"
            />
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div
          v-for="k in mediaKinds"
          :key="k"
          class="flex items-center justify-between gap-2 rounded bg-gray-50 dark:bg-[var(--el-fill-color-light)] px-3 py-2 text-xs"
        >
          <div class="truncate">
            <strong>{{ k }}</strong>
            <div class="truncate text-gray-500 dark:text-[var(--el-text-color-secondary)]">
              {{ mediaPaths[k] || "空" }}
            </div>
          </div>
          <label
            class="shrink-0 focus-within:outline focus-within:outline-2 focus-within:outline-blue-500 focus-within:rounded px-1"
            :class="
              !lessonId || isPublishedLocked
                ? 'cursor-not-allowed text-gray-400'
                : 'cursor-pointer text-blue-600'
            "
          >
            上传
            <input
              type="file"
              class="sr-only"
              :accept="acceptForKind(k)"
              :disabled="!lessonId || isPublishedLocked"
              @change="onUpload(k, $event)"
            />
          </label>
        </div>
      </div>
    </div>

    <el-divider>结构化课程内容（JSON）</el-divider>
    <el-form label-position="top" class="grid grid-cols-1 gap-4 md:grid-cols-2">
      <el-form-item label="学习目标 (objectives_json)">
        <el-input v-model="form.objectivesText" type="textarea" :rows="4" />
      </el-form-item>
      <el-form-item label="专名豁免 (proper_nouns_json)">
        <el-input v-model="form.properNounsText" type="textarea" :rows="4" />
      </el-form-item>
      <el-form-item label="热身/复现词 (review_vocab_json · 发布锁定)">
        <el-input
          v-model="form.reviewVocabText"
          type="textarea"
          :rows="6"
          :disabled="isPublishedLocked"
        />
      </el-form-item>
      <el-form-item label="高频支撑词 (support_vocab_json · 发布锁定)">
        <el-input
          v-model="form.supportVocabText"
          type="textarea"
          :rows="6"
          :disabled="isPublishedLocked"
        />
      </el-form-item>
      <el-form-item label="核心词表 (vocab_json · 发布锁定)">
        <el-input
          v-model="form.vocabText"
          type="textarea"
          :rows="8"
          :disabled="isPublishedLocked"
        />
      </el-form-item>
      <el-form-item label="发音覆写 (pronunciation_dict_json · 发布锁定)">
        <el-input
          v-model="form.pronunciationDictText"
          type="textarea"
          :rows="8"
          :disabled="isPublishedLocked"
        />
      </el-form-item>
      <el-form-item label="对话 / 课文逐字与时间戳 (lines_json · 发布锁定)" class="md:col-span-2">
        <el-input
          v-model="form.linesText"
          type="textarea"
          :rows="10"
          :disabled="isPublishedLocked"
        />
      </el-form-item>
      <el-form-item label="语法 / 语音 / 笔画规则卡 (grammar_json)">
        <el-input v-model="form.grammarText" type="textarea" :rows="7" />
      </el-form-item>
      <el-form-item label="课后自测题 (quiz_json)">
        <el-input v-model="form.quizText" type="textarea" :rows="7" />
      </el-form-item>
      <el-form-item label="书写笔顺字 (writing_chars_json · 发布锁定)">
        <el-input
          v-model="form.writingCharsText"
          type="textarea"
          :rows="6"
          :disabled="isPublishedLocked"
        />
      </el-form-item>
      <el-form-item label="场景氛围背景图 (scene_media_json · 发布锁定)">
        <el-input
          v-model="form.sceneMediaText"
          type="textarea"
          :rows="6"
          :disabled="isPublishedLocked"
        />
      </el-form-item>
      <el-form-item label="双语导师脚本 (coach_scripts_json · 发布锁定)" class="md:col-span-2">
        <el-input
          v-model="form.coachScriptsText"
          type="textarea"
          :rows="8"
          :disabled="isPublishedLocked"
        />
      </el-form-item>
      <el-form-item label="多语言译文 (translations_json · 已发布可改)" class="md:col-span-2">
        <TranslationsJsonEditor
          v-model="form.translations_json"
          :fields="lessonTranslationFields"
          class="w-full"
        />
      </el-form-item>
    </el-form>
  </el-card>
</template>

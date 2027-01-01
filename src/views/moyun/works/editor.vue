<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ElMessage, ElMessageBox } from "element-plus";
import {
  createMoyunWork,
  fetchAdminWorkMediaBlob,
  generateWorkPdfs,
  generateWorkCommentaryTts,
  generateWorkTts,
  getMoyunWork,
  publishMoyunWork,
  updateMoyunWork,
  uploadWorkMedia,
  validateMoyunWork,
  type TranslationsJson
} from "@/api/modules/moyun";
import TranslationsJsonEditor, {
  type TranslationFieldSpec
} from "@/views/moyun/components/TranslationsJsonEditor.vue";

const workTranslationFields: TranslationFieldSpec[] = [
  { key: "title", label: "标题" },
  { key: "subtitle", label: "副标题" },
  { key: "summary", label: "摘要", type: "textarea", rows: 2 },
  { key: "modern_translation", label: "现代译文", type: "textarea", rows: 3 },
  { key: "preface", label: "序言", type: "textarea", rows: 3 },
  { key: "reading_card", label: "导读卡 JSON", type: "json", rows: 4 },
  { key: "faq", label: "FAQ JSON", type: "json", rows: 4 }
];

defineOptions({ name: "MoyunWorksEditor" });
const route = useRoute();
const router = useRouter();
const workId = ref<string>((route.query.id as string) || "");
const workStatus = ref<"draft" | "published" | "unpublished">("draft");
const validationErrors = ref<string[]>([]);
const ttsLoading = ref(false);
const commentaryTtsLoading = ref(false);
const pdfLoading = ref(false);
const charCountReadonly = ref(0);
const voiceOptions = [
  {
    value: "Chinese (Mandarin)_Lyrical_Voice",
    label: "抒情男声（唐诗/宋词推荐）"
  },
  {
    value: "Chinese (Mandarin)_Gentleman",
    label: "温润男声（三字经/蒙学推荐）"
  },
  {
    value: "Chinese (Mandarin)_News_Anchor",
    label: "新闻女声"
  }
];
const selectedVoice = ref("Chinese (Mandarin)_Lyrical_Voice");
const audioPreviewUrls = reactive<Record<"audio-normal" | "audio-slow", string>>({
  "audio-normal": "",
  "audio-slow": ""
});
const saving = ref(false);
const publishing = ref(false);
const mediaPaths = reactive<Record<string, string>>({
  "audio-normal": "",
  "audio-slow": "",
  "hans-letter": "",
  "hans-a4": "",
  "hant-letter": "",
  "hant-a4": ""
});

const form = reactive({
  channel: "poetry" as "poetry" | "mengxue",
  series_slug: "",
  slug: "",
  tradition: "tang_shi" as "tang_shi" | "song_ci" | "mengxue",
  literary_form: "jueju_5",
  cipai_hans: "",
  cipai_hant: "",
  cipai_en: "",
  subtitle_hans: "",
  subtitle_hant: "",
  subtitle_en: "",
  preface_hans: "",
  preface_hant: "",
  preface_en: "",
  difficulty_tier: 1,
  sort_order: 100,
  source_edition: "",
  illustration_url: "",
  illustration_alt_en: "",
  illustration_caption_zh: "",
  illustration_focal_point: "60% 50%",
  themeTagsText: "[]",
  pronunciationDictText: "[]",
  provenanceText: "{}",
  title_hans: "",
  title_hant: "",
  title_en: "",
  author_hans: "",
  author_hant: "",
  author_en: "",
  dynasty_hans: "",
  dynasty_hant: "",
  dynasty_en: "",
  summary_en: "",
  summary_zh: "",
  modern_translation_en: "",
  readingCardText: "{}",
  linesText: "[]",
  literalText: "[]",
  storyText: "{}",
  culturalNoteText: "{}",
  faqText: "[]",
  academicText: "{}",
  commentaryScriptsText: "[]",
  translations_json: {} as TranslationsJson
});

const mediaKinds = [
  "audio-normal",
  "audio-slow",
  "hans-letter",
  "hans-a4",
  "hant-letter",
  "hant-a4"
];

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

function revokeAllAudioPreviews() {
  revokeAudioPreview("audio-normal");
  revokeAudioPreview("audio-slow");
}

async function refreshAudioPreview(kind: "audio-normal" | "audio-slow") {
  if (!workId.value || !mediaPaths[kind]) {
    revokeAudioPreview(kind);
    return;
  }
  try {
    const blob = await fetchAdminWorkMediaBlob(workId.value, kind);
    revokeAudioPreview(kind);
    if (blob instanceof Blob) {
      audioPreviewUrls[kind] = URL.createObjectURL(blob);
    }
  } catch {
    revokeAudioPreview(kind);
  }
}

async function refreshAllAudioPreviews() {
  await Promise.all([
    refreshAudioPreview("audio-normal"),
    refreshAudioPreview("audio-slow")
  ]);
}

async function loadWork() {
  if (!workId.value) return;
  const { data } = await getMoyunWork(workId.value);
  workStatus.value = data.status;
  form.channel = data.channel;
  selectedVoice.value =
    data.channel === "mengxue"
      ? "Chinese (Mandarin)_Gentleman"
      : "Chinese (Mandarin)_Lyrical_Voice";
  form.series_slug = data.series_slug;
  form.slug = data.slug;
  form.tradition = (data.tradition || "tang_shi") as any;
  form.literary_form = data.literary_form || "jueju_5";
  form.cipai_hans = data.cipai_hans || "";
  form.cipai_hant = data.cipai_hant || "";
  form.cipai_en = data.cipai_en || "";
  form.subtitle_hans = data.subtitle_hans || "";
  form.subtitle_hant = data.subtitle_hant || "";
  form.subtitle_en = data.subtitle_en || "";
  form.preface_hans = data.preface_hans || "";
  form.preface_hant = data.preface_hant || "";
  form.preface_en = data.preface_en || "";
  form.difficulty_tier = data.difficulty_tier ?? 1;
  form.sort_order = data.sort_order ?? 100;
  form.source_edition = data.source_edition || "";
  form.illustration_url = data.illustration_url || "";
  form.illustration_alt_en = data.illustration_alt_en || "";
  form.illustration_caption_zh = data.illustration_caption_zh || "";
  form.illustration_focal_point = data.illustration_focal_point || "60% 50%";
  form.themeTagsText = JSON.stringify(data.theme_tags_json || [], null, 2);
  form.pronunciationDictText = JSON.stringify(data.pronunciation_dict_json || [], null, 2);
  form.provenanceText = JSON.stringify(data.provenance_json || {}, null, 2);
  charCountReadonly.value = data.char_count ?? 0;
  form.title_hans = data.title_hans;
  form.title_hant = data.title_hant;
  form.title_en = data.title_en;
  form.author_hans = data.author_hans;
  form.author_hant = data.author_hant;
  form.author_en = data.author_en;
  form.dynasty_hans = data.dynasty_hans;
  form.dynasty_hant = data.dynasty_hant;
  form.dynasty_en = data.dynasty_en;
  form.summary_en = data.summary_en;
  form.summary_zh = data.summary_zh;
  form.modern_translation_en = data.modern_translation_en;
  form.readingCardText = JSON.stringify(data.reading_card_json || {}, null, 2);
  form.linesText = JSON.stringify(data.lines_json || [], null, 2);
  form.literalText = JSON.stringify(
    data.literal_translation_json || [],
    null,
    2
  );
  form.storyText = JSON.stringify(data.cultural_story_json || {}, null, 2);
  form.culturalNoteText = JSON.stringify(
    data.cultural_note_json || {},
    null,
    2
  );
  form.faqText = JSON.stringify(data.faq_json || [], null, 2);
  form.academicText = JSON.stringify(
    data.academic_extension_json || {},
    null,
    2
  );
  form.commentaryScriptsText = JSON.stringify(
    data.commentary_scripts_json || [],
    null,
    2
  );
  form.translations_json = data.translations_json || {};
  mediaPaths["audio-normal"] = data.audio_normal_path || "";
  mediaPaths["audio-slow"] = data.audio_slow_path || "";
  mediaPaths["hans-letter"] = data.pdf_hans_letter_path || "";
  mediaPaths["hans-a4"] = data.pdf_hans_a4_path || "";
  mediaPaths["hant-letter"] = data.pdf_hant_letter_path || "";
  mediaPaths["hant-a4"] = data.pdf_hant_a4_path || "";
  await refreshAllAudioPreviews();
}

async function onSave() {
  const readingCard = parseJsonField("精读导读卡 JSON", form.readingCardText);
  if (!readingCard.ok) return;
  const lines = parseJsonField("逐字行 JSON", form.linesText);
  if (!lines.ok) return;
  const literal = parseJsonField("逐字直译 JSON", form.literalText);
  if (!literal.ok) return;
  const story = parseJsonField("文化故事 JSON", form.storyText);
  if (!story.ok) return;
  const culturalNote = parseJsonField(
    "独立文化说明 (第7区)",
    form.culturalNoteText
  );
  if (!culturalNote.ok) return;
  const faq = parseJsonField("FAQ JSON", form.faqText);
  if (!faq.ok) return;
  const academic = parseJsonField("学术延伸 JSON", form.academicText);
  if (!academic.ok) return;
  const commentaryScripts = parseJsonField("双语语音讲解稿 JSON", form.commentaryScriptsText);
  if (!commentaryScripts.ok) return;
  const themeTags = parseJsonField("主题标签 JSON", form.themeTagsText);
  if (!themeTags.ok) return;
  const pronDict = parseJsonField("读音词典 JSON", form.pronunciationDictText);
  if (!pronDict.ok) return;
  const provenance = parseJsonField("溯源元数据 JSON", form.provenanceText);
  if (!provenance.ok) return;

  const isPublished = workStatus.value === "published";
  if (saving.value) return;
  saving.value = true;
  const payload: Record<string, any> = {
    cipai_hans: form.cipai_hans,
    cipai_hant: form.cipai_hant,
    cipai_en: form.cipai_en,
    subtitle_hans: form.subtitle_hans,
    subtitle_hant: form.subtitle_hant,
    subtitle_en: form.subtitle_en,
    preface_hans: form.preface_hans,
    preface_hant: form.preface_hant,
    preface_en: form.preface_en,
    difficulty_tier: Number(form.difficulty_tier) || 1,
    sort_order: Number(form.sort_order) || 100,
    source_edition: form.source_edition,
    illustration_url: form.illustration_url,
    illustration_alt_en: form.illustration_alt_en,
    illustration_caption_zh: form.illustration_caption_zh,
    illustration_focal_point: form.illustration_focal_point || "60% 50%",
    theme_tags_json: themeTags.value,
    provenance_json: provenance.value,
    title_hans: form.title_hans,
    title_hant: form.title_hant,
    title_en: form.title_en,
    author_hans: form.author_hans,
    author_hant: form.author_hant,
    author_en: form.author_en,
    dynasty_hans: form.dynasty_hans,
    dynasty_hant: form.dynasty_hant,
    dynasty_en: form.dynasty_en,
    summary_en: form.summary_en,
    summary_zh: form.summary_zh,
    modern_translation_en: form.modern_translation_en,
    reading_card_json: readingCard.value,
    literal_translation_json: literal.value,
    cultural_story_json: story.value,
    cultural_note_json: culturalNote.value,
    faq_json: faq.value,
    commentary_scripts_json: commentaryScripts.value,
    academic_extension_json: academic.value,
    translations_json: form.translations_json || {}
  };
  // Omit locked media/URL-coupled fields when published to avoid 409 WORK_PUBLISHED_LOCKED
  if (!isPublished) {
    payload.channel = form.channel;
    payload.series_slug = form.series_slug;
    payload.slug = form.slug;
    payload.tradition = form.tradition;
    payload.literary_form = form.literary_form;
    payload.lines_json = lines.value;
    payload.pronunciation_dict_json = pronDict.value;
  }
  try {
    if (workId.value) {
      await updateMoyunWork(workId.value, payload);
      validationErrors.value = [];
    } else {
      const res = await createMoyunWork(payload);
      workId.value = res.data.id;
      workStatus.value = res.data.status;
      router.replace(`/moyun/works/editor?id=${workId.value}`);
    }
    ElMessage.success("草稿已保存");
  } catch (err: any) {
    if (err?.data?.errors && Array.isArray(err.data.errors)) {
      validationErrors.value = err.data.errors;
    }
    ElMessage.error(err?.message || "发布失败，请检查校验错误后重试");
    throw err;
  } finally {
    saving.value = false;
  }
}

async function onValidate() {
  if (!workId.value) return;
  const { data } = await validateMoyunWork(workId.value);
  validationErrors.value = data.errors;
  if (data.valid) ElMessage.success("校验通过，可发布");
}

async function onPublish() {
  if (!workId.value || publishing.value) return;
  try {
    await ElMessageBox.confirm(
      `确认发布《${form.title_hans || form.slug}》？发布后将立即对线上用户可见并触发前台 ISR 刷新。`,
      "发布确认",
      {
        type: "warning",
        confirmButtonText: "确认发布",
        cancelButtonText: "取消"
      }
    );
  } catch {
    return;
  }
  publishing.value = true;
  try {
    const res = await publishMoyunWork(workId.value);
    workStatus.value = res.data.status;
    validationErrors.value = [];
    await loadWork();
    ElMessage.success("发布成功");
  } catch (err: any) {
    if (err?.data?.errors && Array.isArray(err.data.errors)) {
      validationErrors.value = err.data.errors;
    }
    ElMessage.error(err?.message || "发布失败，请检查校验错误后重试");
    throw err;
  } finally {
    publishing.value = false;
  }
}

async function onUpload(kind: string, ev: Event) {
  const input = ev.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file || !workId.value) return;
  try {
    const res = await uploadWorkMedia(workId.value, kind, file);
    mediaPaths[kind] = res.data.storage_path;
    if (kind === "audio-normal" || kind === "audio-slow") {
      await refreshAudioPreview(kind);
    }
    ElMessage.success(`${kind} 已上传至私有暂存区`);
  } finally {
    input.value = "";
  }
}

async function onGenerateTts() {
  if (!workId.value) return;
  ttsLoading.value = true;
  try {
    const res = await generateWorkTts(workId.value, {
      voice_id: selectedVoice.value
    });
    const summary = res.data.tts_summary;
    const nSec = summary?.normal_duration_ms
      ? (summary.normal_duration_ms / 1000).toFixed(1)
      : "?";
    const sSec = summary?.slow_duration_ms
      ? (summary.slow_duration_ms / 1000).toFixed(1)
      : "?";
    await loadWork();
    ElMessage.success(`MiniMax 双速语音已生成（常速 ${nSec}s / 慢速 ${sSec}s）`);
  } finally {
    ttsLoading.value = false;
  }
}

async function onGeneratePdfs() {
  if (!workId.value) return;
  pdfLoading.value = true;
  try {
    await generateWorkPdfs(workId.value);
    await loadWork();
    ElMessage.success("已生成 4 版 PDF 至私有暂存区");
  } finally {
    pdfLoading.value = false;
  }
}

async function onGenerateCommentaryTts() {
  if (!workId.value) return;
  commentaryTtsLoading.value = true;
  try {
    const res = await generateWorkCommentaryTts(workId.value, { langs: ["zh", "en"] });
    const sum = res.data.commentary_tts_summary || {};
    await loadWork();
    ElMessage.success(`双语讲解语音已更新（生成 ${sum.generated ?? 0}，缓存跳过 ${sum.skipped ?? 0}）`);
  } finally {
    commentaryTtsLoading.value = false;
  }
}

watch(
  () => form.channel,
  ch => {
    if (!workId.value) {
      selectedVoice.value =
        ch === "mengxue"
          ? "Chinese (Mandarin)_Gentleman"
          : "Chinese (Mandarin)_Lyrical_Voice";
    }
  }
);

onBeforeUnmount(revokeAllAudioPreviews);
onMounted(loadWork);
</script>

<template>
  <el-card shadow="never">
    <template #header>
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span>精读作品编辑（支持刷新直达）</span>
          <el-tag
            :type="
              workStatus === 'published'
                ? 'success'
                : workStatus === 'unpublished'
                  ? 'danger'
                  : 'info'
            "
          >
            {{ workStatus }}
          </el-tag>
        </div>
        <div class="flex gap-2">
          <el-button @click="router.push('/moyun/works')">返回列表</el-button>
          <el-button type="primary" :loading="saving" :disabled="publishing" @click="onSave">保存草稿</el-button>
          <el-button :disabled="!workId" @click="onValidate">
            发布前校验
          </el-button>
          <el-button
            :loading="pdfLoading"
            :disabled="!workId || workStatus === 'published'"
            @click="onGeneratePdfs"
          >
            一键生成 4 版 PDF
          </el-button>
          <el-button
            type="success"
            :loading="publishing"
            :disabled="!workId || workStatus === 'published' || saving"
            @click="onPublish"
          >
            发布
          </el-button>
        </div>
      </div>
    </template>
    <el-alert
      v-if="validationErrors.length"
      type="error"
      :closable="false"
      class="mb-4"
    >
      <div v-for="(err, i) in validationErrors" :key="i">• {{ err }}</div>
    </el-alert>
    <el-form label-width="150px">
      <el-form-item label="频道 / 体系 / 体裁">
        <el-select v-model="form.channel" :disabled="workStatus === 'published'" style="width: 150px; margin-right: 8px">
          <el-option label="诗词 (poetry)" value="poetry" />
          <el-option label="蒙学 (mengxue)" value="mengxue" />
        </el-select>
        <el-select v-model="form.tradition" :disabled="workStatus === 'published'" style="width: 130px; margin-right: 8px">
          <el-option label="唐诗" value="tang_shi" />
          <el-option label="宋词" value="song_ci" />
          <el-option label="蒙学" value="mengxue" />
        </el-select>
        <el-select v-model="form.literary_form" :disabled="workStatus === 'published'" style="width: 150px; margin-right: 8px">
          <el-option label="五绝" value="jueju_5" />
          <el-option label="七绝" value="jueju_7" />
          <el-option label="五律" value="lushi_5" />
          <el-option label="七律" value="lushi_7" />
          <el-option label="古风" value="gushi" />
          <el-option label="宋词·小令" value="ci_xiaoling" />
          <el-option label="宋词·中调" value="ci_zhongdiao" />
          <el-option label="宋词·长调" value="ci_changdiao" />
          <el-option label="蒙学" value="primer" />
        </el-select>
        <el-tag type="info">正文字数：{{ charCountReadonly }}</el-tag>
      </el-form-item>
      <el-form-item label="系列 / Slug">
        <el-input
          v-model="form.series_slug"
          :disabled="workStatus === 'published'"
          placeholder="san-zi-jing"
          style="width: 180px; margin-right: 8px"
        />
        <el-input
          v-model="form.slug"
          :disabled="workStatus === 'published'"
          placeholder="shan-xing"
          style="width: 240px"
        />
      </el-form-item>
      <el-form-item label="词牌 (简/繁/英)">
        <el-input v-model="form.cipai_hans" placeholder="水调歌头" style="width: 160px; margin-right: 8px" />
        <el-input v-model="form.cipai_hant" placeholder="水調歌頭" style="width: 160px; margin-right: 8px" />
        <el-input v-model="form.cipai_en" placeholder="Shui Diao Ge Tou" style="width: 220px" />
      </el-form-item>
      <el-form-item label="副题 (简/繁/英)">
        <el-input v-model="form.subtitle_hans" placeholder="明月几时有" style="width: 180px; margin-right: 8px" />
        <el-input v-model="form.subtitle_hant" placeholder="明月幾時有" style="width: 180px; margin-right: 8px" />
        <el-input v-model="form.subtitle_en" placeholder="Subtitle" style="width: 220px" />
      </el-form-item>
      <el-form-item label="小序 (简/繁/英)">
        <el-input v-model="form.preface_hans" type="textarea" :rows="2" placeholder="宋词小序（简体，不计入正文字数）" style="margin-bottom: 6px" />
        <el-input v-model="form.preface_hant" type="textarea" :rows="2" placeholder="宋詞小序（繁體）" style="margin-bottom: 6px" />
        <el-input v-model="form.preface_en" type="textarea" :rows="2" placeholder="Preface English translation" />
      </el-form-item>
      <el-form-item label="难度 / 排序 / 底本">
        <el-input-number v-model="form.difficulty_tier" :min="1" :max="3" style="margin-right: 8px" />
        <el-input-number v-model="form.sort_order" :min="0" :max="9999" style="margin-right: 8px" />
        <el-input v-model="form.source_edition" placeholder="Quan Song Ci (Zhonghua Book Company)" style="width: 300px" />
      </el-form-item>
      <el-form-item label="意境配图">
        <div class="w-full space-y-2">
          <div class="flex flex-wrap gap-2">
            <el-input v-model="form.illustration_url" placeholder="/images/poetry/shan-xing.webp" style="width: 300px" />
            <el-input v-model="form.illustration_focal_point" placeholder="60% 50%" style="width: 120px" />
          </div>
          <el-input v-model="form.illustration_alt_en" placeholder="English alt text describing the ink-and-wash scene" />
          <el-input v-model="form.illustration_caption_zh" placeholder="画意题注（如：远上寒山石径斜，白云生处有人家）" />
          <img
            v-if="form.illustration_url"
            :src="form.illustration_url"
            :alt="form.illustration_alt_en || form.title_en"
            :style="{ objectPosition: form.illustration_focal_point || '60% 50%' }"
            style="width: 320px; aspect-ratio: 16 / 10; object-fit: cover; border: 1px solid #d7d4cc; display: block"
          />
        </div>
      </el-form-item>
      <el-form-item label="主题 / 读音词典 JSON">
        <el-input v-model="form.themeTagsText" type="textarea" :rows="2" placeholder='["moonlight","family"]' style="margin-bottom: 6px" />
        <el-input v-model="form.pronunciationDictText" :disabled="workStatus === 'published'" type="textarea" :rows="2" placeholder='["乍暖还寒/乍暖(hai2)寒"]' />
      </el-form-item>
      <el-form-item label="标题 (简/繁/英)">
        <el-input
          v-model="form.title_hans"
          placeholder="简体"
          style="width: 180px; margin-right: 8px"
        />
        <el-input
          v-model="form.title_hant"
          placeholder="繁體"
          style="width: 180px; margin-right: 8px"
        />
        <el-input
          v-model="form.title_en"
          placeholder="English"
          style="width: 240px"
        />
      </el-form-item>
      <el-form-item label="作者 (简/繁/英)">
        <el-input
          v-model="form.author_hans"
          placeholder="简体"
          style="width: 180px; margin-right: 8px"
        />
        <el-input
          v-model="form.author_hant"
          placeholder="繁體"
          style="width: 180px; margin-right: 8px"
        />
        <el-input
          v-model="form.author_en"
          placeholder="English"
          style="width: 240px"
        />
      </el-form-item>
      <el-form-item label="朝代 (简/繁/英)">
        <el-input
          v-model="form.dynasty_hans"
          placeholder="唐"
          style="width: 180px; margin-right: 8px"
        />
        <el-input
          v-model="form.dynasty_hant"
          placeholder="唐"
          style="width: 180px; margin-right: 8px"
        />
        <el-input
          v-model="form.dynasty_en"
          placeholder="Tang"
          style="width: 240px"
        />
      </el-form-item>
      <el-form-item label="摘要 (英 / 中)">
        <el-input
          v-model="form.summary_en"
          placeholder="English summary"
          style="width: 340px; margin-right: 8px"
        />
        <el-input
          v-model="form.summary_zh"
          placeholder="中文摘要"
          style="width: 280px"
        />
      </el-form-item>
      <el-form-item label="现代英译">
        <el-input v-model="form.modern_translation_en" type="textarea" :rows="3" />
      </el-form-item>
      <el-form-item label="精读导读卡 JSON">
        <el-input v-model="form.readingCardText" type="textarea" :rows="3" />
      </el-form-item>
      <el-form-item label="逐字行 JSON">
        <el-input v-model="form.linesText" :disabled="workStatus === 'published'" type="textarea" :rows="6" />
      </el-form-item>
      <el-form-item label="逐字直译 JSON">
        <el-input v-model="form.literalText" type="textarea" :rows="3" />
      </el-form-item>
      <el-form-item label="文化故事 JSON">
        <el-input v-model="form.storyText" type="textarea" :rows="3" />
      </el-form-item>
      <el-form-item label="独立文化说明 (第7区)">
        <el-input v-model="form.culturalNoteText" type="textarea" :rows="3" />
      </el-form-item>
      <el-form-item label="FAQ JSON">
        <el-input v-model="form.faqText" type="textarea" :rows="3" />
      </el-form-item>
      <el-form-item label="学术延伸 JSON">
        <el-input v-model="form.academicText" type="textarea" :rows="3" />
      </el-form-item>
      <el-form-item label="双语讲解稿 JSON">
        <el-input v-model="form.commentaryScriptsText" type="textarea" :rows="5" placeholder='[{"chapter_key":"background","title_zh":"背景破题","title_en":"Story & Context","line_indices":[],"script_zh":"...","segments_en":[{"lang":"en","text":"..."}]}]' />
      </el-form-item>
      <el-divider>MiniMax 双速朗诵语音（逐句合成 + 韵律停顿拼接 + 精确时间轴）</el-divider>
      <div v-if="!workId" class="text-sm text-gray-500 mb-3">
        请先保存草稿再生成 MiniMax 语音。
      </div>
      <div v-else class="mb-4 space-y-3">
        <div class="flex flex-wrap items-center gap-3">
          <el-select
            v-model="selectedVoice"
            :disabled="workStatus === 'published' || ttsLoading"
            style="width: 280px"
          >
            <el-option
              v-for="opt in voiceOptions"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </el-select>
          <el-button
            type="warning"
            :loading="ttsLoading"
            :disabled="!workId || workStatus === 'published'"
            @click="onGenerateTts"
          >
            MiniMax 生成双速语音
          </el-button>
          <el-button
            type="success"
            :loading="commentaryTtsLoading"
            :disabled="!workId || workStatus === 'published'"
            @click="onGenerateCommentaryTts"
          >
            一键生成双语讲解语音
          </el-button>
          <span
            v-if="workStatus === 'published'"
            class="text-xs text-amber-700"
          >
            已发布作品请先下架后再重新生成音频。
          </span>
        </div>
        <div
          v-if="audioPreviewUrls['audio-normal'] || audioPreviewUrls['audio-slow']"
          class="grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          <div
            v-if="audioPreviewUrls['audio-normal']"
            class="border p-3 rounded"
          >
            <div class="text-xs font-medium mb-2">常速朗诵预览 (1.0×)</div>
            <audio
              controls
              preload="metadata"
              :src="audioPreviewUrls['audio-normal']"
              class="w-full"
            />
          </div>
          <div
            v-if="audioPreviewUrls['audio-slow']"
            class="border p-3 rounded"
          >
            <div class="text-xs font-medium mb-2">慢速跟读预览 (0.72×)</div>
            <audio
              controls
              preload="metadata"
              :src="audioPreviewUrls['audio-slow']"
              class="w-full"
            />
          </div>
        </div>
      </div>
      <el-divider>多语言译文（i18n）</el-divider>
      <div class="mb-4">
        <TranslationsJsonEditor
          v-model="form.translations_json"
          :fields="workTranslationFields"
        />
      </div>
      <el-divider>媒体上传（先落私有 admin_staging/，发布后晋升至公开目录）</el-divider>
      <div v-if="!workId" class="text-sm text-gray-500">
        请先保存草稿再上传音轨或 PDF。
      </div>
      <el-alert
        v-else-if="workStatus === 'published'"
        type="warning"
        :closable="false"
        title="已发布作品已锁定媒体替换：请先在列表页下架后再重新上传音轨或 PDF。"
        class="mb-3"
      />
      <div v-else class="grid grid-cols-3 gap-4">
        <div v-for="kind in mediaKinds" :key="kind" class="border p-3 rounded">
          <div class="font-medium mb-1">{{ kind }}</div>
          <div class="text-xs text-gray-500 mb-2">
            {{ mediaPaths[kind] ? "已上传" : "未上传" }}
          </div>
          <input type="file" @change="onUpload(kind, $event)" />
        </div>
      </div>
    </el-form>
  </el-card>
</template>

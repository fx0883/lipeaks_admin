<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ElMessage } from "element-plus";
import {
  createMoyunWork,
  getMoyunWork,
  publishMoyunWork,
  updateMoyunWork,
  uploadWorkMedia,
  validateMoyunWork
} from "@/api/modules/moyun";

defineOptions({ name: "MoyunWorksEditor" });
const route = useRoute();
const router = useRouter();
const workId = ref<string>((route.query.id as string) || "");
const workStatus = ref<"draft" | "published" | "unpublished">("draft");
const validationErrors = ref<string[]>([]);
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
  academicText: "{}"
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

async function loadWork() {
  if (!workId.value) return;
  const { data } = await getMoyunWork(workId.value);
  workStatus.value = data.status;
  form.channel = data.channel;
  form.series_slug = data.series_slug;
  form.slug = data.slug;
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
  mediaPaths["audio-normal"] = data.audio_normal_path || "";
  mediaPaths["audio-slow"] = data.audio_slow_path || "";
  mediaPaths["hans-letter"] = data.pdf_hans_letter_path || "";
  mediaPaths["hans-a4"] = data.pdf_hans_a4_path || "";
  mediaPaths["hant-letter"] = data.pdf_hant_letter_path || "";
  mediaPaths["hant-a4"] = data.pdf_hant_a4_path || "";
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

  const payload = {
    channel: form.channel,
    series_slug: form.series_slug,
    slug: form.slug,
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
    lines_json: lines.value,
    literal_translation_json: literal.value,
    cultural_story_json: story.value,
    cultural_note_json: culturalNote.value,
    faq_json: faq.value,
    academic_extension_json: academic.value
  };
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
    throw err;
  }
}

async function onValidate() {
  if (!workId.value) return;
  const { data } = await validateMoyunWork(workId.value);
  validationErrors.value = data.errors;
  if (data.valid) ElMessage.success("校验通过，可发布");
}

async function onPublish() {
  if (!workId.value) return;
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
    throw err;
  }
}

async function onUpload(kind: string, ev: Event) {
  const input = ev.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file || !workId.value) return;
  try {
    const res = await uploadWorkMedia(workId.value, kind, file);
    mediaPaths[kind] = res.data.storage_path;
    ElMessage.success(`${kind} 已上传至私有暂存区`);
  } finally {
    input.value = "";
  }
}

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
          <el-button type="primary" @click="onSave">保存草稿</el-button>
          <el-button :disabled="!workId" @click="onValidate">
            发布前校验
          </el-button>
          <el-button
            type="success"
            :disabled="!workId || workStatus === 'published'"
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
      <el-form-item label="频道">
        <el-select v-model="form.channel" style="width: 180px">
          <el-option label="唐诗 (poetry)" value="poetry" />
          <el-option label="蒙学 (mengxue)" value="mengxue" />
        </el-select>
      </el-form-item>
      <el-form-item label="系列 / Slug">
        <el-input
          v-model="form.series_slug"
          placeholder="san-zi-jing"
          style="width: 180px; margin-right: 8px"
        />
        <el-input
          v-model="form.slug"
          placeholder="shan-xing"
          style="width: 240px"
        />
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
        <el-input v-model="form.linesText" type="textarea" :rows="6" />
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

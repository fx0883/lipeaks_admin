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
const validationErrors = ref<string[]>([]);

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
  linesText: "[]",
  literalText: "[]",
  storyText: "{}",
  culturalNoteText: "{}",
  faqText: "[]"
});

const mediaKinds = [
  "audio-normal",
  "audio-slow",
  "hans-letter",
  "hans-a4",
  "hant-letter",
  "hant-a4"
];

function parseJsonField(label: string, raw: string): { ok: true; value: any } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch (err) {
    ElMessage.error(`「${label}」JSON 格式错误：${err instanceof Error ? err.message : String(err)}`);
    return { ok: false };
  }
}

async function loadWork() {
  if (!workId.value) return;
  const { data } = await getMoyunWork(workId.value);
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
}

async function onSave() {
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
    lines_json: lines.value,
    literal_translation_json: literal.value,
    cultural_story_json: story.value,
    cultural_note_json: culturalNote.value,
    faq_json: faq.value
  };
  if (workId.value) {
    await updateMoyunWork(workId.value, payload);
  } else {
    const res = await createMoyunWork(payload);
    workId.value = res.data.id;
    router.replace(`/moyun/works/editor?id=${workId.value}`);
  }
  ElMessage.success("草稿已保存");
}

async function onValidate() {
  if (!workId.value) return;
  const { data } = await validateMoyunWork(workId.value);
  validationErrors.value = data.errors;
  if (data.valid) ElMessage.success("校验通过，可发布");
}

async function onPublish() {
  if (!workId.value) return;
  await publishMoyunWork(workId.value);
  ElMessage.success("发布成功");
}

async function onUpload(kind: string, ev: Event) {
  const input = ev.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file || !workId.value) return;
  await uploadWorkMedia(workId.value, kind, file);
  ElMessage.success(`${kind} 已上传至私有暂存区`);
  input.value = "";
}

onMounted(loadWork);
</script>

<template>
  <el-card shadow="never">
    <template #header>
      <div class="flex items-center justify-between">
        <span>精读作品编辑（支持刷新直达）</span>
        <div class="flex gap-2">
          <el-button @click="router.push('/moyun/works')">返回列表</el-button>
          <el-button type="primary" @click="onSave">保存草稿</el-button>
          <el-button :disabled="!workId" @click="onValidate">
            发布前校验
          </el-button>
          <el-button type="success" :disabled="!workId" @click="onPublish">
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
    <el-form label-width="140px">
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
      <el-form-item label="现代英译">
        <el-input v-model="form.modern_translation_en" type="textarea" :rows="3" />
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
      <el-divider>媒体上传（先落私有 admin_staging/，发布后晋升至公开目录）</el-divider>
      <div v-if="!workId" class="text-sm text-gray-500">
        请先保存草稿再上传音轨或 PDF。
      </div>
      <div v-else class="grid grid-cols-3 gap-4">
        <div v-for="kind in mediaKinds" :key="kind" class="border p-3 rounded">
          <div class="font-medium mb-2">{{ kind }}</div>
          <input type="file" @change="onUpload(kind, $event)" />
        </div>
      </div>
    </el-form>
  </el-card>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { ElMessage } from "element-plus";
import type { TranslationsJson } from "@/api/modules/moyun";

export interface TranslationFieldSpec {
  key: string;
  label: string;
  type?: "text" | "textarea" | "json";
  rows?: number;
  placeholder?: string;
}

const LOCALE_TABS = [
  { code: "zh-Hans", label: "简体中文 (zh-Hans)" },
  { code: "zh-Hant", label: "繁體中文 (zh-Hant)" },
  { code: "ja", label: "日本語 (ja)" },
  { code: "es", label: "Español (es)" }
] as const;

const props = withDefaults(
  defineProps<{
    modelValue: TranslationsJson;
    fields: TranslationFieldSpec[];
    title?: string;
  }>(),
  {
    title: "多语言译文 (translations_json)"
  }
);

const emit = defineEmits<{
  (e: "update:modelValue", value: TranslationsJson): void;
}>();

const activeLocale = ref<string>("zh-Hans");
const rawMode = ref(false);
const rawText = ref("{}");
const jsonDrafts = ref<Record<string, string>>({});

function cloneMap(src: TranslationsJson | undefined): TranslationsJson {
  const out: TranslationsJson = {};
  if (!src || typeof src !== "object") return out;
  for (const [loc, bucket] of Object.entries(src)) {
    if (bucket && typeof bucket === "object" && !Array.isArray(bucket)) {
      out[loc] = { ...bucket };
    }
  }
  return out;
}

function cleanMap(src: TranslationsJson): TranslationsJson {
  const out: TranslationsJson = {};
  for (const [loc, bucket] of Object.entries(src)) {
    if (!bucket || typeof bucket !== "object" || Array.isArray(bucket)) continue;
    const cleaned: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(bucket)) {
      if (v === null || v === undefined) continue;
      if (typeof v === "string" && v.trim() === "") continue;
      cleaned[k] = v;
    }
    if (Object.keys(cleaned).length > 0) {
      out[loc] = cleaned;
    }
  }
  return out;
}

function draftKey(locale: string, fieldKey: string) {
  return `${locale}::${fieldKey}`;
}

function syncDraftsFromModel() {
  rawText.value = JSON.stringify(cleanMap(props.modelValue || {}), null, 2);
  const nextDrafts: Record<string, string> = {};
  for (const tab of LOCALE_TABS) {
    const bucket = props.modelValue?.[tab.code] || {};
    for (const f of props.fields) {
      if (f.type === "json") {
        const val = bucket[f.key];
        nextDrafts[draftKey(tab.code, f.key)] =
          val === undefined ? "" : JSON.stringify(val, null, 2);
      }
    }
  }
  jsonDrafts.value = nextDrafts;
}

watch(
  () => props.modelValue,
  () => {
    if (!rawMode.value) {
      rawText.value = JSON.stringify(cleanMap(props.modelValue || {}), null, 2);
    }
    syncDraftsFromModel();
  },
  { immediate: true, deep: true }
);

function filledCount(locale: string): number {
  const bucket = props.modelValue?.[locale];
  if (!bucket || typeof bucket !== "object") return 0;
  return Object.values(bucket).filter(v => {
    if (v === null || v === undefined) return false;
    if (typeof v === "string") return v.trim().length > 0;
    return true;
  }).length;
}

function getStringVal(locale: string, key: string): string {
  const val = props.modelValue?.[locale]?.[key];
  return typeof val === "string" ? val : "";
}

function updateField(locale: string, key: string, rawVal: string) {
  const next = cloneMap(props.modelValue);
  if (!next[locale]) next[locale] = {};
  if (rawVal.trim() === "") {
    delete next[locale][key];
  } else {
    next[locale][key] = rawVal;
  }
  emit("update:modelValue", cleanMap(next));
}

function updateJsonDraft(locale: string, key: string, text: string) {
  const dk = draftKey(locale, key);
  jsonDrafts.value = { ...jsonDrafts.value, [dk]: text };
}

function commitJsonField(locale: string, field: TranslationFieldSpec) {
  const dk = draftKey(locale, field.key);
  const text = (jsonDrafts.value[dk] || "").trim();
  const next = cloneMap(props.modelValue);
  if (!next[locale]) next[locale] = {};
  if (!text) {
    delete next[locale][field.key];
    emit("update:modelValue", cleanMap(next));
    return;
  }
  try {
    next[locale][field.key] = JSON.parse(text);
    emit("update:modelValue", cleanMap(next));
  } catch (err) {
    ElMessage.error(
      `「${field.label}」(${locale}) JSON 格式错误：${err instanceof Error ? err.message : String(err)}`
    );
  }
}

function toggleRawMode(val: boolean | string | number) {
  const enable = Boolean(val);
  if (enable) {
    rawText.value = JSON.stringify(cleanMap(props.modelValue || {}), null, 2);
    rawMode.value = true;
    return;
  }
  try {
    const parsed = JSON.parse(rawText.value || "{}");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      ElMessage.error("Raw JSON 顶层必须是对象");
      return;
    }
    emit("update:modelValue", cleanMap(parsed));
    rawMode.value = false;
  } catch (err) {
    ElMessage.error(
      `Raw JSON 解析失败，已保留原编辑内容：${err instanceof Error ? err.message : String(err)}`
    );
  }
}

function applyRawJson() {
  try {
    const parsed = JSON.parse(rawText.value || "{}");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      ElMessage.error("Raw JSON 顶层必须是对象");
      return;
    }
    emit("update:modelValue", cleanMap(parsed));
    ElMessage.success("已应用 Raw JSON 译文");
  } catch (err) {
    ElMessage.error(
      `Raw JSON 解析失败：${err instanceof Error ? err.message : String(err)}`
    );
  }
}

const currentLocaleTab = computed(
  () => LOCALE_TABS.find(t => t.code === activeLocale.value) || LOCALE_TABS[0]
);
</script>

<template>
  <div class="border rounded p-3 bg-[var(--el-fill-color-blank)]">
    <div class="flex items-center justify-between gap-2 mb-2 flex-wrap">
      <div>
        <div class="font-medium text-sm">{{ title }}</div>
        <div class="text-xs text-gray-500">
          留空自动回退主表底本；已发布内容可直接补充译文无需下架。
        </div>
      </div>
      <div class="flex items-center gap-2">
        <span class="text-xs text-gray-500">高级 Raw JSON 模式</span>
        <el-switch :model-value="rawMode" @change="toggleRawMode" />
      </div>
    </div>

    <div v-if="rawMode" class="space-y-2">
      <el-input
        v-model="rawText"
        type="textarea"
        :rows="10"
        placeholder='{"zh-Hans": {"title": "..."}, "zh-Hant": {"title": "..."}}'
      />
      <div class="flex justify-end">
        <el-button size="small" type="primary" plain @click="applyRawJson">
          校验并应用 JSON
        </el-button>
      </div>
    </div>

    <el-tabs v-else v-model="activeLocale" type="border-card">
      <el-tab-pane
        v-for="tab in LOCALE_TABS"
        :key="tab.code"
        :name="tab.code"
        :label="`${tab.label} (${filledCount(tab.code)})`"
      >
        <el-form label-width="140px" size="default">
          <el-form-item
            v-for="field in fields"
            :key="`${tab.code}-${field.key}`"
            :label="field.label"
          >
            <el-input
              v-if="field.type === 'json'"
              :model-value="jsonDrafts[draftKey(tab.code, field.key)] ?? ''"
              type="textarea"
              :rows="field.rows || 4"
              :placeholder="field.placeholder || 'JSON 数组或对象（失焦时校验）'"
              @update:model-value="v => updateJsonDraft(tab.code, field.key, v)"
              @blur="() => commitJsonField(tab.code, field)"
            />
            <el-input
              v-else-if="field.type === 'textarea'"
              :model-value="getStringVal(tab.code, field.key)"
              type="textarea"
              :rows="field.rows || 3"
              :placeholder="field.placeholder || `${currentLocaleTab.label} 留空则回退`"
              @update:model-value="v => updateField(tab.code, field.key, v)"
            />
            <el-input
              v-else
              :model-value="getStringVal(tab.code, field.key)"
              :placeholder="field.placeholder || `${currentLocaleTab.label} 留空则回退`"
              @update:model-value="v => updateField(tab.code, field.key, v)"
            />
          </el-form-item>
        </el-form>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

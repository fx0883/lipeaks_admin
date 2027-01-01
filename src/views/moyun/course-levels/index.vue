<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import {
  createCourseLevel,
  deleteCourseLevel,
  listCourseLevels,
  publishCourseLevel,
  unpublishCourseLevel,
  updateCourseLevel,
  type CourseLevel,
  type TranslationsJson
} from "@/api/modules/moyun";
import TranslationsJsonEditor, {
  type TranslationFieldSpec
} from "@/views/moyun/components/TranslationsJsonEditor.vue";

const levelTranslationFields: TranslationFieldSpec[] = [
  { key: "title", label: "标题" },
  { key: "subtitle", label: "副标题" },
  { key: "summary", label: "简介", type: "textarea", rows: 2 },
  { key: "syllabus_note", label: "大纲说明", type: "textarea", rows: 2 }
];

defineOptions({ name: "MoyunCourseLevels" });

const loading = ref(false);
const rows = ref<CourseLevel[]>([]);
const dialogVisible = ref(false);
const editingId = ref<string | null>(null);
const editingStatus = ref<"draft" | "published" | "unpublished">("draft");
const saving = ref(false);

const form = reactive({
  slug: "",
  hsk_band: 0,
  title_en: "",
  title_zh: "",
  subtitle_en: "",
  summary_en: "",
  alignment_label: "GF0025-2021 / HSK 3.0-Aligned",
  syllabus_note_en: "",
  target_vocab_count: 0,
  estimated_minutes: 60,
  sort_order: 10,
  translations_json: {} as TranslationsJson
});

async function load() {
  loading.value = true;
  try {
    const res = await listCourseLevels({ page_size: 100 });
    rows.value = res.data.results || [];
  } finally {
    loading.value = false;
  }
}

function openCreate() {
  editingId.value = null;
  editingStatus.value = "draft";
  Object.assign(form, {
    slug: "",
    hsk_band: 0,
    title_en: "",
    title_zh: "",
    subtitle_en: "",
    summary_en: "",
    alignment_label: "GF0025-2021 / HSK 3.0-Aligned",
    syllabus_note_en: "",
    target_vocab_count: 0,
    estimated_minutes: 60,
    sort_order: 10,
    translations_json: {}
  });
  dialogVisible.value = true;
}

function openEdit(row: CourseLevel) {
  editingId.value = row.id;
  editingStatus.value = row.status;
  Object.assign(form, {
    slug: row.slug,
    hsk_band: row.hsk_band,
    title_en: row.title_en,
    title_zh: row.title_zh,
    subtitle_en: row.subtitle_en,
    summary_en: row.summary_en,
    alignment_label: row.alignment_label,
    syllabus_note_en: row.syllabus_note_en,
    target_vocab_count: row.target_vocab_count,
    estimated_minutes: row.estimated_minutes,
    sort_order: row.sort_order,
    translations_json: row.translations_json || {}
  });
  dialogVisible.value = true;
}

async function onSave() {
  saving.value = true;
  try {
    const payload: Partial<CourseLevel> = {
      title_en: form.title_en.trim(),
      title_zh: form.title_zh.trim(),
      subtitle_en: form.subtitle_en.trim(),
      summary_en: form.summary_en.trim(),
      alignment_label: form.alignment_label.trim(),
      syllabus_note_en: form.syllabus_note_en.trim(),
      target_vocab_count: form.target_vocab_count,
      estimated_minutes: form.estimated_minutes,
      sort_order: form.sort_order,
      translations_json: form.translations_json || {}
    };
    if (!editingId.value || editingStatus.value !== "published") {
      payload.slug = form.slug.trim();
      payload.hsk_band = form.hsk_band;
    }
    if (editingId.value) {
      await updateCourseLevel(editingId.value, payload);
      ElMessage.success("课程级别已更新");
    } else {
      await createCourseLevel(payload);
      ElMessage.success("课程级别已创建（草稿）");
    }
    dialogVisible.value = false;
    await load();
  } catch {
    // Handled by global http error interceptor
  } finally {
    saving.value = false;
  }
}

async function onPublish(row: CourseLevel) {
  try {
    await publishCourseLevel(row.id);
    ElMessage.success("已发布并恢复下属已发布课节关联字表，已触发前台 ISR 刷新");
    await load();
  } catch {
    // Handled by global http error interceptor
  }
}

async function onUnpublish(row: CourseLevel) {
  try {
    const { value } = await ElMessageBox.prompt(
      "请输入下架原因（前台 HTTP 410 将展示，下属课节关联字表将同步标记不可用）",
      "下架确认",
      {
        inputValidator: v =>
          v && v.trim().length > 0 ? true : "下架原因不能为空"
      }
    );
    await unpublishCourseLevel(row.id, value.trim());
    ElMessage.success("已下架并触发前台 ISR 刷新");
    await load();
  } catch (err) {
    if (err === "cancel" || err === "close") return;
  }
}

async function onDelete(row: CourseLevel) {
  try {
    await ElMessageBox.confirm(
      `确认删除草稿级别「${row.title_en} (${row.slug})」？若仍有课节关联将返回 409。`,
      "删除草稿"
    );
    await deleteCourseLevel(row.id);
    ElMessage.success("已删除草稿级别");
    await load();
  } catch (err: any) {
    if (err === "cancel" || err === "close") return;
    const errorCode = err?.error_code || err?.response?.data?.error_code;
    const bizCode = err?.code;
    if (
      errorCode === "LEVEL_NOT_EMPTY" ||
      bizCode === 4090 ||
      err?.response?.status === 409
    ) {
      ElMessage.error(
        err?.message ||
          err?.response?.data?.message ||
          "该级别下仍有课节，请先删除或迁移所有课节后再删除级别。"
      );
      return;
    }
  }
}

onMounted(load);
</script>

<template>
  <el-card shadow="never">
    <template #header>
      <div class="flex items-center justify-between gap-4">
        <div>
          <span class="font-medium">分级中文课程级别（Course Levels）</span>
          <span class="ml-3 text-xs text-gray-500">
            GF0025-2021 / HSK 3.0-Aligned · 已发布级别锁定 Slug 与 HSK 等级
          </span>
        </div>
        <el-button type="primary" @click="openCreate">新建课程级别</el-button>
      </div>
    </template>

    <el-table v-loading="loading" :data="rows" stripe>
      <el-table-column prop="sort_order" label="排序" width="70" />
      <el-table-column prop="slug" label="Slug" min-width="140" />
      <el-table-column prop="hsk_band" label="等级带" width="80">
        <template #default="{ row }">
          {{ row.hsk_band === 0 ? "L0" : `HSK ${row.hsk_band}` }}
        </template>
      </el-table-column>
      <el-table-column prop="title_zh" label="中文标题" min-width="120" />
      <el-table-column prop="title_en" label="English Title" min-width="200" />
      <el-table-column prop="target_vocab_count" label="目标词量" width="90" />
      <el-table-column prop="status" label="状态" width="110">
        <template #default="{ row }">
          <el-tag
            :type="
              row.status === 'published'
                ? 'success'
                : row.status === 'unpublished'
                  ? 'danger'
                  : 'info'
            "
          >
            {{ row.status }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="240" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
          <el-button
            v-if="row.status !== 'published'"
            link
            type="success"
            @click="onPublish(row)"
          >
            发布
          </el-button>
          <el-button
            v-if="row.status === 'published'"
            link
            type="warning"
            @click="onUnpublish(row)"
          >
            下架
          </el-button>
          <el-button
            v-if="row.status === 'draft'"
            link
            type="danger"
            @click="onDelete(row)"
          >
            删除
          </el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog
      v-model="dialogVisible"
      :title="editingId ? '编辑课程级别' : '新建课程级别'"
      width="min(620px, 94vw)"
    >
      <el-alert
        v-if="editingId && editingStatus === 'published'"
        type="warning"
        :closable="false"
        class="mb-4"
        title="该级别处于已发布状态：Slug 与 HSK 等级带已锁定，如需修改请先下架。"
      />
      <el-form label-width="120px">
        <el-form-item label="Slug">
          <el-input
            v-model="form.slug"
            :disabled="Boolean(editingId && editingStatus === 'published')"
            placeholder="lowercase-slug e.g. hsk-1"
          />
        </el-form-item>
        <el-form-item label="HSK 等级带">
          <el-input-number
            v-model="form.hsk_band"
            :min="0"
            :max="4"
            :disabled="Boolean(editingId && editingStatus === 'published')"
          />
        </el-form-item>
        <el-form-item label="English Title">
          <el-input v-model="form.title_en" />
        </el-form-item>
        <el-form-item label="中文标题">
          <el-input v-model="form.title_zh" />
        </el-form-item>
        <el-form-item label="副标题 (EN)">
          <el-input v-model="form.subtitle_en" />
        </el-form-item>
        <el-form-item label="简介 (EN)">
          <el-input v-model="form.summary_en" type="textarea" :rows="2" />
        </el-form-item>
        <el-form-item label="对齐标注">
          <el-input v-model="form.alignment_label" />
        </el-form-item>
        <el-form-item label="大纲差异说明">
          <el-input v-model="form.syllabus_note_en" type="textarea" :rows="2" />
        </el-form-item>
        <el-form-item label="目标词量">
          <el-input-number v-model="form.target_vocab_count" :min="0" />
        </el-form-item>
        <el-form-item label="预计时长(分)">
          <el-input-number v-model="form.estimated_minutes" :min="5" />
        </el-form-item>
        <el-form-item label="排序权重">
          <el-input-number v-model="form.sort_order" :min="0" />
        </el-form-item>
        <el-divider>多语言译文（i18n）</el-divider>
        <TranslationsJsonEditor
          v-model="form.translations_json"
          :fields="levelTranslationFields"
        />
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="onSave">
          保存
        </el-button>
      </template>
    </el-dialog>
  </el-card>
</template>

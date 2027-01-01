<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import {
  createMoyunGuide,
  deleteMoyunGuide,
  listMoyunGuides,
  publishMoyunGuide,
  unpublishMoyunGuide,
  updateMoyunGuide,
  type TranslationsJson
} from "@/api/modules/moyun";
import TranslationsJsonEditor, {
  type TranslationFieldSpec
} from "@/views/moyun/components/TranslationsJsonEditor.vue";

const guideTranslationFields: TranslationFieldSpec[] = [
  { key: "title", label: "标题" },
  { key: "summary", label: "摘要", type: "textarea", rows: 2 },
  { key: "body_markdown", label: "正文 Markdown", type: "textarea", rows: 8 }
];

defineOptions({ name: "MoyunGuides" });
const rows = ref<any[]>([]);
const page = ref(1);
const pageSize = ref(20);
const total = ref(0);
const dialog = ref(false);
const editingId = ref<string | null>(null);
const form = reactive({
  slug: "",
  title_en: "",
  title_zh: "",
  summary_en: "",
  body_markdown: "",
  translations_json: {} as TranslationsJson
});

async function load() {
  const res = await listMoyunGuides({
    page: page.value,
    page_size: pageSize.value
  });
  rows.value = res.data.results || [];
  total.value = res.data.pagination?.count ?? res.data.count ?? 0;
}

function openNew() {
  editingId.value = null;
  Object.assign(form, {
    slug: "",
    title_en: "",
    title_zh: "",
    summary_en: "",
    body_markdown: "",
    translations_json: {}
  });
  dialog.value = true;
}

function openEdit(row: any) {
  editingId.value = row.id;
  Object.assign(form, {
    slug: row.slug,
    title_en: row.title_en,
    title_zh: row.title_zh,
    summary_en: row.summary_en,
    body_markdown: row.body_markdown,
    translations_json: row.translations_json || {}
  });
  dialog.value = true;
}

async function onSave() {
  if (editingId.value) await updateMoyunGuide(editingId.value, { ...form });
  else await createMoyunGuide({ ...form });
  dialog.value = false;
  ElMessage.success("指南已保存");
  await load();
}

async function onUnpublish(row: any) {
  try {
    const { value } = await ElMessageBox.prompt("请输入下架原因", "下架指南", {
      inputValidator: v =>
        v && v.trim().length > 0 ? true : "下架原因不能为空"
    });
    await unpublishMoyunGuide(row.id, value.trim());
    ElMessage.success("已下架");
    await load();
  } catch (err) {
    if (err === "cancel" || err === "close") return;
    throw err;
  }
}

async function onDelete(row: any) {
  try {
    await ElMessageBox.confirm(`确认删除草稿「${row.slug}」？`, "删除草稿");
    await deleteMoyunGuide(row.id);
    ElMessage.success("已删除草稿");
    await load();
  } catch (err) {
    if (err === "cancel" || err === "close") return;
    throw err;
  }
}

const publishingId = ref<string | null>(null);
async function onPublish(row: any) {
  if (publishingId.value) return;
  try {
    await ElMessageBox.confirm(`确认发布指南《${row.title_zh || row.slug}》？`, "发布确认", {
      type: "warning",
      confirmButtonText: "确认发布",
      cancelButtonText: "取消"
    });
  } catch {
    return;
  }
  publishingId.value = row.id;
  try {
    await publishMoyunGuide(row.id);
    ElMessage.success("指南已发布");
    await load();
  } catch (err: any) {
    ElMessage.error(err?.message || "发布失败，请稍后重试");
  } finally {
    publishingId.value = null;
  }
}

onMounted(load);
</script>

<template>
  <el-card shadow="never">
    <template #header>
      <div class="flex justify-between items-center">
        <span>指南文章管理</span>
        <el-button type="primary" @click="openNew">新建指南</el-button>
      </div>
    </template>
    <el-table :data="rows" stripe>
      <el-table-column prop="slug" label="Slug" min-width="150" />
      <el-table-column prop="title_en" label="English Title" min-width="180" />
      <el-table-column prop="status" label="状态" width="110" />
      <el-table-column label="操作" width="240">
        <template #default="{ row }">
          <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
          <el-button
            v-if="row.status !== 'published'"
            link
            type="success"
            @click="onPublish(row)"
            :loading="publishingId === row.id"
            :disabled="publishingId !== null && publishingId !== row.id"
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
    <div class="mt-4 flex justify-end">
      <el-pagination
        v-model:current-page="page"
        v-model:page-size="pageSize"
        :total="total"
        :page-sizes="[20, 50, 100]"
        layout="total, sizes, prev, pager, next"
        @change="load"
      />
    </div>
    <el-dialog v-model="dialog" title="编辑指南" width="min(640px, 94vw)">
      <el-form label-width="100px">
        <el-form-item label="Slug"><el-input v-model="form.slug" /></el-form-item>
        <el-form-item label="英文标题">
          <el-input v-model="form.title_en" />
        </el-form-item>
        <el-form-item label="中文标题">
          <el-input v-model="form.title_zh" />
        </el-form-item>
        <el-form-item label="摘要">
          <el-input v-model="form.summary_en" />
        </el-form-item>
        <el-form-item label="Markdown">
          <el-input v-model="form.body_markdown" type="textarea" :rows="10" />
        </el-form-item>
        <el-divider>多语言译文（i18n）</el-divider>
        <TranslationsJsonEditor
          v-model="form.translations_json"
          :fields="guideTranslationFields"
        />
      </el-form>
      <template #footer>
        <el-button type="primary" @click="onSave">保存</el-button>
      </template>
    </el-dialog>
  </el-card>
</template>

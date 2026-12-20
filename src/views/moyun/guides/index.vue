<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import {
  createMoyunGuide,
  listMoyunGuides,
  publishMoyunGuide,
  unpublishMoyunGuide,
  updateMoyunGuide
} from "@/api/modules/moyun";

defineOptions({ name: "MoyunGuides" });
const rows = ref<any[]>([]);
const dialog = ref(false);
const editingId = ref<string | null>(null);
const form = reactive({
  slug: "",
  title_en: "",
  title_zh: "",
  summary_en: "",
  body_markdown: ""
});

async function load() {
  const res = await listMoyunGuides({ page_size: 100 });
  rows.value = res.data.results || [];
}

function openNew() {
  editingId.value = null;
  Object.assign(form, {
    slug: "",
    title_en: "",
    title_zh: "",
    summary_en: "",
    body_markdown: ""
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
    body_markdown: row.body_markdown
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
      <el-table-column label="操作" width="220">
        <template #default="{ row }">
          <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
          <el-button
            v-if="row.status !== 'published'"
            link
            type="success"
            @click="publishMoyunGuide(row.id).then(load)"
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
        </template>
      </el-table-column>
    </el-table>
    <el-dialog v-model="dialog" title="编辑指南" width="640px">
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
      </el-form>
      <template #footer>
        <el-button type="primary" @click="onSave">保存</el-button>
      </template>
    </el-dialog>
  </el-card>
</template>

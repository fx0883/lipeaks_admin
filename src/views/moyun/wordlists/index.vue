<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import {
  createMoyunWordlist,
  deleteMoyunWordlist,
  listMoyunWordlists,
  scanWordlistStrokes,
  updateMoyunWordlist
} from "@/api/modules/moyun";

defineOptions({ name: "MoyunWordlists" });
const rows = ref<any[]>([]);
const page = ref(1);
const pageSize = ref(20);
const total = ref(0);
const dialog = ref(false);
const editingId = ref<string | null>(null);
const form = reactive({
  textbook_name: "",
  volume_name: "",
  unit_name: "",
  code: "",
  scope_label: "",
  characters_text: "",
  is_available: true,
  unavailable_reason: ""
});

async function load() {
  const res = await listMoyunWordlists({
    page: page.value,
    page_size: pageSize.value
  });
  rows.value = res.data.results || [];
  total.value = res.data.pagination?.count ?? res.data.count ?? 0;
}

function openNew() {
  editingId.value = null;
  Object.assign(form, {
    textbook_name: "",
    volume_name: "",
    unit_name: "",
    code: "",
    scope_label: "",
    characters_text: "",
    is_available: true,
    unavailable_reason: ""
  });
  dialog.value = true;
}

function openEdit(row: any) {
  editingId.value = row.id;
  Object.assign(form, {
    textbook_name: row.textbook_name,
    volume_name: row.volume_name,
    unit_name: row.unit_name,
    code: row.code,
    scope_label: row.scope_label,
    characters_text: row.characters_text,
    is_available: row.is_available,
    unavailable_reason: row.unavailable_reason
  });
  dialog.value = true;
}

async function onSave() {
  if (editingId.value) await updateMoyunWordlist(editingId.value, { ...form });
  else await createMoyunWordlist({ ...form });
  dialog.value = false;
  ElMessage.success("词表已保存");
  await load();
}

async function onDelete(row: any) {
  try {
    await ElMessageBox.confirm(`确认删除词表「${row.code}」？`, "删除词表");
    await deleteMoyunWordlist(row.id);
    ElMessage.success("已删除词表");
    await load();
  } catch (err) {
    if (err === "cancel" || err === "close") return;
    throw err;
  }
}

async function onScan() {
  const res = await scanWordlistStrokes();
  ElMessage.success(`已扫描 ${res.data.scanned} 个词表`);
  await load();
}

onMounted(load);
</script>

<template>
  <el-card shadow="never">
    <template #header>
      <div class="flex justify-between items-center">
        <span>字帖预置词表管理（统一字段 unavailable_reason）</span>
        <div class="flex gap-2">
          <el-button @click="onScan">扫描笔顺覆盖率</el-button>
          <el-button type="primary" @click="openNew">新增词表</el-button>
        </div>
      </div>
    </template>
    <el-table :data="rows" stripe>
      <el-table-column prop="code" label="Code" width="150" />
      <el-table-column prop="textbook_name" label="教材" width="130" />
      <el-table-column prop="unit_name" label="单元" width="140" />
      <el-table-column prop="unique_char_count" label="去重字数" width="100" />
      <el-table-column prop="is_available" label="可用" width="80" />
      <el-table-column prop="unavailable_reason" label="停用原因" min-width="180" />
      <el-table-column label="操作" width="160">
        <template #default="{ row }">
          <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
          <el-button link type="danger" @click="onDelete(row)">删除</el-button>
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
    <el-dialog v-model="dialog" title="编辑预置词表" width="min(560px, 94vw)">
      <el-form label-width="120px">
        <el-form-item label="Code"><el-input v-model="form.code" /></el-form-item>
        <el-form-item label="教材/册/单元">
          <el-input v-model="form.textbook_name" placeholder="教材" />
          <el-input v-model="form.volume_name" placeholder="册" />
          <el-input v-model="form.unit_name" placeholder="单元" />
        </el-form-item>
        <el-form-item label="范围标签">
          <el-input v-model="form.scope_label" />
        </el-form-item>
        <el-form-item label="汉字内容">
          <el-input v-model="form.characters_text" type="textarea" :rows="4" />
        </el-form-item>
        <el-form-item label="是否可用">
          <el-switch v-model="form.is_available" />
        </el-form-item>
        <el-form-item label="unavailable_reason">
          <el-input v-model="form.unavailable_reason" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button type="primary" @click="onSave">保存</el-button>
      </template>
    </el-dialog>
  </el-card>
</template>

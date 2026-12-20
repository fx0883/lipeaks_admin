<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { ElMessage, ElMessageBox } from "element-plus";
import {
  deleteMoyunWork,
  listMoyunWorks,
  publishMoyunWork,
  unpublishMoyunWork,
  type ReadingWork
} from "@/api/modules/moyun";

defineOptions({ name: "MoyunWorks" });
const router = useRouter();
const loading = ref(false);
const rows = ref<ReadingWork[]>([]);
const channel = ref("");
const statusFilter = ref("");
const page = ref(1);
const pageSize = ref(20);
const total = ref(0);

async function load() {
  loading.value = true;
  try {
    const res = await listMoyunWorks({
      channel: channel.value || undefined,
      status: statusFilter.value || undefined,
      page: page.value,
      page_size: pageSize.value
    });
    rows.value = res.data.results || [];
    total.value = res.data.pagination?.count ?? res.data.count ?? 0;
  } finally {
    loading.value = false;
  }
}

function onFilterChange() {
  page.value = 1;
  load();
}

async function onPublish(row: ReadingWork) {
  await publishMoyunWork(row.id);
  ElMessage.success("已发布并触发前台 ISR 刷新");
  await load();
}

async function onUnpublish(row: ReadingWork) {
  try {
    const { value } = await ElMessageBox.prompt(
      "请输入下架原因（前台 HTTP 410 将展示）",
      "下架确认",
      {
        inputValidator: v =>
          v && v.trim().length > 0 ? true : "下架原因不能为空"
      }
    );
    await unpublishMoyunWork(row.id, value.trim());
    ElMessage.success("已下架并移回私有暂存区");
    await load();
  } catch (err) {
    if (err === "cancel" || err === "close") return;
    throw err;
  }
}

async function onDelete(row: ReadingWork) {
  try {
    await ElMessageBox.confirm(`确认删除草稿「${row.title_hans}」？`, "删除草稿");
    await deleteMoyunWork(row.id);
    ElMessage.success("已删除草稿");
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
      <div class="flex items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <el-select
            v-model="channel"
            placeholder="全部频道"
            clearable
            style="width: 140px"
            @change="onFilterChange"
          >
            <el-option label="唐诗" value="poetry" />
            <el-option label="蒙学三字经" value="mengxue" />
          </el-select>
          <el-select
            v-model="statusFilter"
            placeholder="全部状态"
            clearable
            style="width: 140px"
            @change="onFilterChange"
          >
            <el-option label="草稿" value="draft" />
            <el-option label="已发布" value="published" />
            <el-option label="已下架" value="unpublished" />
          </el-select>
        </div>
        <el-button type="primary" @click="router.push('/moyun/works/editor')">
          新建精读作品
        </el-button>
      </div>
    </template>
    <el-table v-loading="loading" :data="rows" stripe>
      <el-table-column prop="channel" label="频道" width="100" />
      <el-table-column prop="slug" label="Slug" min-width="150" />
      <el-table-column prop="title_hans" label="标题(简)" min-width="140" />
      <el-table-column prop="title_en" label="English Title" min-width="160" />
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
      <el-table-column prop="asset_version" label="资源版本" width="130" />
      <el-table-column label="操作" width="260" fixed="right">
        <template #default="{ row }">
          <el-button
            link
            type="primary"
            @click="router.push(`/moyun/works/editor?id=${row.id}`)"
          >
            编辑
          </el-button>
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
  </el-card>
</template>

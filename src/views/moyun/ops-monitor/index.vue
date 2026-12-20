<script setup lang="ts">
import { onMounted, ref } from "vue";
import {
  listOpsDeletions,
  listOpsExports,
  listOpsQuarantineLogs,
  listOpsSamplePacks
} from "@/api/modules/moyun";

defineOptions({ name: "MoyunOpsMonitor" });
const tab = ref("sample");
const loading = ref(false);
const forbidden = ref(false);

const samplePacks = ref<any[]>([]);
const samplePage = ref(1);
const sampleSize = ref(20);
const sampleTotal = ref(0);

const exportsList = ref<any[]>([]);
const exportsPage = ref(1);
const exportsSize = ref(20);
const exportsTotal = ref(0);

const deletions = ref<any[]>([]);
const deletionsPage = ref(1);
const deletionsSize = ref(20);
const deletionsTotal = ref(0);

const quarantineLogs = ref<any[]>([]);
const quarantinePage = ref(1);
const quarantineSize = ref(20);
const quarantineTotal = ref(0);

async function handleForbidden(err: any) {
  if (err?.code === 4003 || err?.error_code === "AUTH_PERMISSION_DENIED") {
    forbidden.value = true;
    return true;
  }
  return false;
}

async function loadSamplePacks() {
  const s = await listOpsSamplePacks({
    page: samplePage.value,
    page_size: sampleSize.value
  });
  samplePacks.value = s.data.results || [];
  sampleTotal.value = s.data.pagination?.count ?? s.data.count ?? 0;
}

async function loadExports() {
  const e = await listOpsExports({
    page: exportsPage.value,
    page_size: exportsSize.value
  });
  exportsList.value = e.data.results || [];
  exportsTotal.value = e.data.pagination?.count ?? e.data.count ?? 0;
}

async function loadDeletions() {
  const d = await listOpsDeletions({
    page: deletionsPage.value,
    page_size: deletionsSize.value
  });
  deletions.value = d.data.results || [];
  deletionsTotal.value = d.data.pagination?.count ?? d.data.count ?? 0;
}

async function loadQuarantine() {
  const q = await listOpsQuarantineLogs({
    page: quarantinePage.value,
    page_size: quarantineSize.value
  });
  quarantineLogs.value = q.data.results || [];
  quarantineTotal.value = q.data.pagination?.count ?? q.data.count ?? 0;
}

async function load() {
  loading.value = true;
  forbidden.value = false;
  try {
    await Promise.all([
      loadSamplePacks(),
      loadExports(),
      loadDeletions(),
      loadQuarantine()
    ]);
  } catch (err: any) {
    if (await handleForbidden(err)) return;
    throw err;
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<template>
  <el-card shadow="never">
    <template #header>
      <div class="flex justify-between items-center">
        <span>隐私与试读包运维监控（严格只读、邮箱脱敏、无正文无路径）</span>
        <el-button :loading="loading" @click="load">刷新</el-button>
      </div>
    </template>
    <el-alert
      v-if="forbidden"
      type="warning"
      :closable="false"
      title="权限不足：运维监控仅限超级管理员或租户所有者只读查看。"
      class="mb-4"
    />
    <el-tabs v-else v-model="tab" v-loading="loading">
      <el-tab-pane label="试读包" name="sample">
        <el-table :data="samplePacks" stripe>
          <el-table-column prop="masked_email" label="邮箱(脱敏)" width="180" />
          <el-table-column prop="pack_name" label="试读包" min-width="180" />
          <el-table-column prop="status" label="状态" width="140" />
          <el-table-column prop="download_count" label="下载次数" width="100" />
          <el-table-column prop="created_at" label="创建时间" width="190" />
        </el-table>
        <div class="mt-4 flex justify-end">
          <el-pagination
            v-model:current-page="samplePage"
            v-model:page-size="sampleSize"
            :total="sampleTotal"
            :page-sizes="[20, 50, 100]"
            layout="total, sizes, prev, pager, next"
            @change="loadSamplePacks"
          />
        </div>
      </el-tab-pane>
      <el-tab-pane label="数据导出 ZIP" name="exports">
        <el-table :data="exportsList" stripe>
          <el-table-column prop="masked_email" label="邮箱(脱敏)" width="180" />
          <el-table-column prop="status" label="状态" width="130" />
          <el-table-column prop="zip_size_bytes" label="大小(Bytes)" width="120" />
          <el-table-column prop="error_message" label="错误摘要" min-width="180" />
          <el-table-column prop="created_at" label="创建时间" width="190" />
        </el-table>
        <div class="mt-4 flex justify-end">
          <el-pagination
            v-model:current-page="exportsPage"
            v-model:page-size="exportsSize"
            :total="exportsTotal"
            :page-sizes="[20, 50, 100]"
            layout="total, sizes, prev, pager, next"
            @change="loadExports"
          />
        </div>
      </el-tab-pane>
      <el-tab-pane label="账号删除任务" name="deletions">
        <el-table :data="deletions" stripe>
          <el-table-column prop="status" label="状态" width="140" />
          <el-table-column prop="retry_count" label="重试次数" width="100" />
          <el-table-column
            prop="scheduled_execute_at"
            label="计划执行(UTC)"
            width="200"
          />
          <el-table-column
            prop="completed_at"
            label="完成时间(UTC)"
            width="200"
          />
          <el-table-column prop="failure_reason" label="失败摘要" min-width="180" />
        </el-table>
        <div class="mt-4 flex justify-end">
          <el-pagination
            v-model:current-page="deletionsPage"
            v-model:page-size="deletionsSize"
            :total="deletionsTotal"
            :page-sizes="[20, 50, 100]"
            layout="total, sizes, prev, pager, next"
            @change="loadDeletions"
          />
        </div>
      </el-tab-pane>
      <el-tab-pane label="Quarantine 清单" name="quarantine">
        <el-table :data="quarantineLogs" stripe>
          <el-table-column prop="deletion_id" label="Deletion ID" min-width="260" />
          <el-table-column prop="state" label="状态" width="130" />
          <el-table-column prop="move_count" label="隔离目录数" width="120" />
          <el-table-column prop="created_at" label="创建时间" width="200" />
        </el-table>
        <div class="mt-4 flex justify-end">
          <el-pagination
            v-model:current-page="quarantinePage"
            v-model:page-size="quarantineSize"
            :total="quarantineTotal"
            :page-sizes="[20, 50, 100]"
            layout="total, sizes, prev, pager, next"
            @change="loadQuarantine"
          />
        </div>
      </el-tab-pane>
    </el-tabs>
  </el-card>
</template>

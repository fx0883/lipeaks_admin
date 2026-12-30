<script lang="ts" setup>
import { ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { Refresh, Search } from "@element-plus/icons-vue";
import AppContextBar from "@/components/Growth/AppContextBar.vue";
import { getAppQuotaUsages, resetAppQuotaUsage } from "@/api/modules/points";
import type { MemberAppQuotaUsage } from "@/types/points";
import { formatDate } from "@/utils/dateUtil";

const currentAppId = ref<number | undefined>();
const loading = ref(false);
const rows = ref<MemberAppQuotaUsage[]>([]);
const total = ref(0);
const search = ref("");
const periodType = ref("");

const fetchRows = async () => {
  if (!currentAppId.value) return;
  loading.value = true;
  try {
    const res: any = await getAppQuotaUsages({
      application: currentAppId.value,
      search: search.value.trim() || undefined,
      period_type: periodType.value || undefined,
      page_size: 50
    });
    rows.value = res?.data?.results || res?.data || [];
    total.value = res?.data?.count || rows.value.length;
  } catch (err: any) {
    ElMessage.error(err?.message || "加载配额消耗记录失败");
  } finally {
    loading.value = false;
  }
};

const handleAppChange = (appId: number | undefined) => {
  currentAppId.value = appId;
  fetchRows();
};

const handleReset = async (row: MemberAppQuotaUsage) => {
  await ElMessageBox.confirm(
    `确认将成员 ${row.member_username} 在 ${row.period_key} 的「${row.bucket_label}」消耗计数清零吗？`,
    "重置配额",
    { type: "warning" }
  );
  try {
    await resetAppQuotaUsage(row.id);
    ElMessage.success("配额已重置并刷新权益版本号");
    fetchRows();
  } catch (err: any) {
    ElMessage.error(err?.message || "重置失败");
  }
};
</script>

<template>
  <div class="p-4">
    <AppContextBar v-model="currentAppId" :show-config-toggle="false" hint="审计各成员的能力配额消耗与积分规则频控桶" @change="handleAppChange">
      <template #actions>
        <el-input v-model="search" placeholder="搜索成员/桶键/周期" clearable class="w-52" @keyup.enter="fetchRows" @clear="fetchRows">
          <template #prefix><el-icon><Search /></el-icon></template>
        </el-input>
        <el-select v-model="periodType" clearable placeholder="周期类型" class="w-32" @change="fetchRows">
          <el-option label="日" value="daily" />
          <el-option label="周" value="weekly" />
          <el-option label="月" value="monthly" />
          <el-option label="终身" value="lifetime" />
        </el-select>
        <el-button :icon="Refresh" @click="fetchRows">刷新</el-button>
      </template>
    </AppContextBar>

    <el-card shadow="never">
      <el-table :data="rows" v-loading="loading" border stripe>
        <el-table-column label="成员" min-width="150">
          <template #default="{ row }">
            <div class="font-bold">{{ row.member_username }}</div>
            <div class="text-xs text-gray-400">ID: {{ row.member }}</div>
          </template>
        </el-table-column>
        <el-table-column prop="bucket_label" label="能力/规则桶" min-width="180">
          <template #default="{ row }">
            <div>{{ row.bucket_label }}</div>
            <div class="text-[11px] text-gray-400 font-mono">{{ row.bucket_key }}</div>
          </template>
        </el-table-column>
        <el-table-column prop="period_type" label="周期类型" width="90" align="center" />
        <el-table-column prop="period_key" label="周期键" width="120" align="center">
          <template #default="{ row }"><code class="text-xs">{{ row.period_key }}</code></template>
        </el-table-column>
        <el-table-column prop="used_count" label="已用次数" width="100" align="right" />
        <el-table-column prop="used_points" label="累计积分" width="100" align="right" />
        <el-table-column label="最后消耗时间" width="170" align="center">
          <template #default="{ row }">{{ formatDate(row.last_used_at) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="100" fixed="right" align="center">
          <template #default="{ row }">
            <el-button link type="warning" @click="handleReset(row)">重置</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="text-right text-xs text-gray-400 mt-3">共 {{ total }} 条记录</div>
    </el-card>
  </div>
</template>

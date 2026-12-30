<script lang="ts" setup>
import { ref, reactive } from "vue";
import { ElMessage } from "element-plus";
import { Refresh, Plus, Search } from "@element-plus/icons-vue";
import AppContextBar from "@/components/Growth/AppContextBar.vue";
import {
  getAppMemberAchievements,
  getAppAchievements,
  manualAwardAppAchievement
} from "@/api/modules/points";
import type { MemberAppAchievement, AppAchievementDefinition } from "@/types/points";
import { formatDate } from "@/utils/dateUtil";

const currentAppId = ref<number | undefined>();
const loading = ref(false);
const rows = ref<MemberAppAchievement[]>([]);
const total = ref(0);
const search = ref("");
const statusFilter = ref("");
const achievements = ref<AppAchievementDefinition[]>([]);

const dialogVisible = ref(false);
const awarding = ref(false);
const awardForm = reactive({
  member: undefined as number | undefined,
  achievement: undefined as number | undefined,
  reason: "管理员手动颁发荣誉徽章"
});

const fetchAll = async () => {
  if (!currentAppId.value) return;
  loading.value = true;
  try {
    const [mRes, aRes]: any[] = await Promise.all([
      getAppMemberAchievements({
        application: currentAppId.value,
        search: search.value.trim() || undefined,
        status: statusFilter.value || undefined,
        page_size: 50
      }),
      getAppAchievements({ application: currentAppId.value, page_size: 100 })
    ]);
    rows.value = mRes?.data?.results || mRes?.data || [];
    total.value = mRes?.data?.count || rows.value.length;
    achievements.value = aRes?.data?.results || aRes?.data || [];
  } catch (err: any) {
    ElMessage.error(err?.message || "加载成员成就失败");
  } finally {
    loading.value = false;
  }
};

const handleAppChange = (appId: number | undefined) => {
  currentAppId.value = appId;
  fetchAll();
};

const handleAward = async () => {
  if (!currentAppId.value || !awardForm.member || !awardForm.achievement) {
    ElMessage.warning("请填写成员 ID 并选择成就");
    return;
  }
  awarding.value = true;
  try {
    await manualAwardAppAchievement({
      application: currentAppId.value,
      member: awardForm.member,
      achievement: awardForm.achievement,
      reason: awardForm.reason
    });
    ElMessage.success("成就颁发成功，奖励积分与权益已自动入账");
    dialogVisible.value = false;
    fetchAll();
  } catch (err: any) {
    ElMessage.error(err?.message || "颁发失败");
  } finally {
    awarding.value = false;
  }
};
</script>

<template>
  <div class="p-4">
    <AppContextBar v-model="currentAppId" @change="handleAppChange">
      <template #actions>
        <el-input v-model="search" placeholder="搜索成员/成就" clearable class="w-48" @keyup.enter="fetchAll" @clear="fetchAll">
          <template #prefix><el-icon><Search /></el-icon></template>
        </el-input>
        <el-select v-model="statusFilter" clearable placeholder="状态" class="w-32" @change="fetchAll">
          <el-option label="已解锁" value="unlocked" />
          <el-option label="进行中" value="in_progress" />
        </el-select>
        <el-button :icon="Refresh" @click="fetchAll">刷新</el-button>
        <el-button type="primary" :icon="Plus" @click="dialogVisible = true">手动颁发成就</el-button>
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
        <el-table-column label="成就" min-width="160">
          <template #default="{ row }">
            <span class="inline-block w-2.5 h-2.5 rounded-full mr-1.5" :style="{ backgroundColor: row.badge_color }" />
            <span class="font-medium">{{ row.achievement_name }}</span>
          </template>
        </el-table-column>
        <el-table-column label="进度" width="180">
          <template #default="{ row }">
            <el-progress
              :percentage="Math.min(100, Math.round((row.current_value / Math.max(1, row.target_value)) * 100))"
              :status="row.status === 'unlocked' ? 'success' : undefined"
            />
            <div class="text-[11px] text-gray-400 text-center">{{ row.current_value }} / {{ row.target_value }}</div>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status === 'unlocked' ? 'success' : 'info'" size="small">
              {{ row.status === "unlocked" ? "已解锁" : "进行中" }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="completion_count" label="达成次数" width="90" align="center" />
        <el-table-column label="最近解锁时间" width="170" align="center">
          <template #default="{ row }">{{ row.last_unlocked_at ? formatDate(row.last_unlocked_at) : "-" }}</template>
        </el-table-column>
      </el-table>
      <div class="text-right text-xs text-gray-400 mt-3">共 {{ total }} 条记录</div>
    </el-card>

    <el-dialog v-model="dialogVisible" title="管理员手动颁发成就" width="480px">
      <el-form label-width="100px">
        <el-form-item label="成员 ID" required><el-input-number v-model="awardForm.member" :min="1" class="w-full" /></el-form-item>
        <el-form-item label="选择成就" required>
          <el-select v-model="awardForm.achievement" class="w-full">
            <el-option v-for="a in achievements" :key="a.id" :label="`${a.name} (+${a.reward_points}分)`" :value="a.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="颁发原因"><el-input v-model="awardForm.reason" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="awarding" @click="handleAward">确认颁发</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script lang="ts" setup>
import { computed, ref, reactive, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ElMessage, ElMessageBox } from "element-plus";
import { Search, Refresh, Money, Document, Key, Plus } from "@element-plus/icons-vue";
import {
  getApplicationPointsAccounts,
  adjustAppUserPoints,
  getAppUserPointsRecords,
  getAccountEffectiveEntitlements,
  getAppFeatures,
  createAppEntitlementGrant,
  revokeAppEntitlementGrant
} from "@/api/modules/points";
import { getApplicationList } from "@/api/modules/application";
import type {
  AppUserPointsAccount,
  TenantUserPoints,
  EffectiveEntitlementSnapshot,
  AppFeatureDefinition
} from "@/types/points";
import type { Application } from "@/types/application";
import { formatDate } from "@/utils/dateUtil";
import { getMediaUrl } from "@/utils/media";

const route = useRoute();
const router = useRouter();

// 应用列表与当前选中
const appLoading = ref(false);
const applicationList = ref<Application[]>([]);
const currentAppId = ref<number | undefined>(undefined);

// 账户列表
const loading = ref(false);
const accountList = ref<AppUserPointsAccount[]>([]);
const total = ref(0);
const searchKeyword = ref("");
const pagination = reactive({
  page: 1,
  pageSize: 10
});

// 调账对话框
const adjustDialogVisible = ref(false);
const adjustLoading = ref(false);
const currentAccount = ref<AppUserPointsAccount | null>(null);
const adjustForm = reactive({
  points: 100,
  reason: "",
  category: "manual"
});

// 流水明细抽屉
const drawerVisible = ref(false);
const recordsLoading = ref(false);
const accountRecords = ref<TenantUserPoints[]>([]);
const recordsTotal = ref(0);
const recordsPagination = reactive({
  page: 1,
  pageSize: 10
});

// 有效权益快照抽屉
const entitlementDrawerVisible = ref(false);
const entitlementLoading = ref(false);
const effectiveSnapshot = ref<EffectiveEntitlementSnapshot | null>(null);
const appFeatures = ref<AppFeatureDefinition[]>([]);
const entitlementFeatureRows = computed(() => {
  if (!effectiveSnapshot.value?.features) return [];
  return Object.values(effectiveSnapshot.value.features);
});

// 临时特权授予弹窗
const grantDialogVisible = ref(false);
const grantSubmitLoading = ref(false);
const grantForm = reactive({
  feature: undefined as number | undefined,
  grant_mode: "enable" as "enable" | "disable" | "quota_override" | "quota_bonus" | "params_override",
  quota_value: null as number | null,
  quota_period: "daily",
  expires_at: "" as string,
  reason: ""
});

// 加载应用列表
const fetchApplications = async () => {
  appLoading.value = true;
  try {
    const res: any = await getApplicationList({ page_size: 100 });
    const list = res?.data?.results || res?.data || [];
    applicationList.value = Array.isArray(list) ? list : [];

    const paramAppId = Number(route.query.application_id);
    if (paramAppId && applicationList.value.some(a => a.id === paramAppId)) {
      currentAppId.value = paramAppId;
    } else if (applicationList.value.length > 0 && !currentAppId.value) {
      currentAppId.value = applicationList.value[0].id;
    }
  } catch (err: any) {
    ElMessage.error(err.message || "获取应用列表失败");
  } finally {
    appLoading.value = false;
  }
};

// 获取积分账户列表
const fetchAccounts = async () => {
  if (!currentAppId.value) {
    accountList.value = [];
    total.value = 0;
    return;
  }
  loading.value = true;
  try {
    const res: any = await getApplicationPointsAccounts({
      application: currentAppId.value,
      search: searchKeyword.value.trim(),
      page: pagination.page,
      page_size: pagination.pageSize,
      _t: Date.now() // 防 Safari / 浏览器缓存
    });
    const data = res?.data?.results || res?.data || [];
    accountList.value = Array.isArray(data) ? data : [];
    total.value = res?.data?.count || accountList.value.length;
  } catch (err: any) {
    ElMessage.error(err.message || "获取应用积分账户失败");
  } finally {
    loading.value = false;
  }
};

// 切换应用
const handleAppChange = (val: number) => {
  currentAppId.value = val;
  pagination.page = 1;
  router.replace({ query: { ...route.query, application_id: String(val) } });
  fetchAccounts();
};

// 打开调账对话框
const openAdjustDialog = (row: AppUserPointsAccount) => {
  currentAccount.value = row;
  adjustForm.points = 100;
  adjustForm.reason = "运营活动奖励";
  adjustForm.category = "manual";
  adjustDialogVisible.value = true;
};

// 提交调账
const handleAdjustSubmit = async () => {
  if (!currentAccount.value) return;
  if (!adjustForm.points || adjustForm.points === 0) {
    ElMessage.warning("调账数值不能为0");
    return;
  }
  if (!adjustForm.reason.trim()) {
    ElMessage.warning("请输入调账原因");
    return;
  }

  adjustLoading.value = true;
  try {
    const res: any = await adjustAppUserPoints(currentAccount.value.id, {
      points: adjustForm.points,
      reason: adjustForm.reason.trim(),
      category: adjustForm.category
    });
    const resData = res?.data?.data || res?.data || res;
    if (res?.success || resData?.success) {
      ElMessage.success(resData?.message || res?.message || "调账成功");

      // 1. 响应式更新当前表格数据（无论是否遭遇浏览器缓存都能秒级生效）
      const updatedAccount = resData?.account;
      const targetIndex = accountList.value.findIndex(item => item.id === currentAccount.value?.id);
      if (targetIndex !== -1) {
        if (updatedAccount) {
          accountList.value[targetIndex] = { ...accountList.value[targetIndex], ...updatedAccount };
        } else {
          if (resData?.available_points !== undefined) {
            accountList.value[targetIndex].available_points = resData.available_points;
          }
          if (resData?.total_points !== undefined) {
            accountList.value[targetIndex].total_points = resData.total_points;
          }
          if (resData?.current_level_name && accountList.value[targetIndex].current_level_info) {
            accountList.value[targetIndex].current_level_info.level_name = resData.current_level_name;
          }
        }
      }

      // 2. 关闭弹窗并重新拉取最新列表
      adjustDialogVisible.value = false;
      await fetchAccounts();
    } else {
      ElMessage.error(resData?.error || res?.error || "调账失败");
    }
  } catch (err: any) {
    ElMessage.error(err.message || "调账请求异常");
  } finally {
    adjustLoading.value = false;
  }
};

// 打开流水明细抽屉
const openRecordsDrawer = async (row: AppUserPointsAccount) => {
  currentAccount.value = row;
  recordsPagination.page = 1;
  drawerVisible.value = true;
  fetchAccountRecords();
};

// 加载流水明细
const fetchAccountRecords = async () => {
  if (!currentAccount.value) return;
  recordsLoading.value = true;
  try {
    const res: any = await getAppUserPointsRecords(currentAccount.value.id, {
      page: recordsPagination.page,
      page_size: recordsPagination.pageSize,
      _t: Date.now()
    });
    accountRecords.value = res?.data?.results || res?.data || [];
    recordsTotal.value = res?.data?.count || accountRecords.value.length;
  } catch (err: any) {
    ElMessage.error(err.message || "获取积分流水失败");
  } finally {
    recordsLoading.value = false;
  }
};

// 打开有效权益快照抽屉
const openEntitlementDrawer = async (row: AppUserPointsAccount) => {
  currentAccount.value = row;
  effectiveSnapshot.value = null;
  entitlementDrawerVisible.value = true;
  await fetchEffectiveEntitlements();
};

const fetchEffectiveEntitlements = async () => {
  if (!currentAccount.value) return;
  entitlementLoading.value = true;
  try {
    const [snapRes, featRes]: any[] = await Promise.all([
      getAccountEffectiveEntitlements(currentAccount.value.id),
      getAppFeatures({ application: currentAccount.value.application, page_size: 200 })
    ]);
    effectiveSnapshot.value = snapRes?.data || null;
    appFeatures.value = featRes?.data?.results || featRes?.data || [];
  } catch (err: any) {
    ElMessage.error(err?.message || "获取成员有效权益失败");
  } finally {
    entitlementLoading.value = false;
  }
};

const openGrantDialog = () => {
  grantForm.feature = appFeatures.value[0]?.id;
  grantForm.grant_mode = "enable";
  grantForm.quota_value = null;
  grantForm.quota_period = "daily";
  grantForm.expires_at = "";
  grantForm.reason = "运营临时特权授权";
  grantDialogVisible.value = true;
};

const handleGrantSubmit = async () => {
  if (!currentAccount.value || !grantForm.feature) {
    ElMessage.warning("请选择要授予的能力");
    return;
  }
  grantSubmitLoading.value = true;
  try {
    await createAppEntitlementGrant({
      application: currentAccount.value.application,
      member: currentAccount.value.member,
      feature: grantForm.feature,
      source_type: "admin_manual",
      grant_mode: grantForm.grant_mode,
      quota_value:
        grantForm.grant_mode === "quota_override" || grantForm.grant_mode === "quota_bonus"
          ? grantForm.quota_value
          : null,
      quota_period:
        grantForm.grant_mode === "quota_override" ? grantForm.quota_period : null,
      expires_at: grantForm.expires_at || null,
      reason: grantForm.reason.trim() || "管理员临时授予"
    });
    ElMessage.success("临时特权授予成功");
    grantDialogVisible.value = false;
    await fetchEffectiveEntitlements();
  } catch (err: any) {
    ElMessage.error(err?.message || "授予临时特权失败");
  } finally {
    grantSubmitLoading.value = false;
  }
};

const handleRevokeGrant = async (grantId: number) => {
  try {
    await ElMessageBox.confirm("确定撤销该条临时特权授予吗？撤销后即时失效。", "撤销确认", {
      confirmButtonText: "确认撤销",
      cancelButtonText: "取消",
      type: "warning"
    });
    await revokeAppEntitlementGrant(grantId, { reason: "管理员在积分账户页撤销" });
    ElMessage.success("已撤销该临时特权");
    await fetchEffectiveEntitlements();
  } catch (err: any) {
    if (err !== "cancel") {
      ElMessage.error(err?.message || "撤销失败");
    }
  }
};

onMounted(async () => {
  await fetchApplications();
  fetchAccounts();
});
</script>

<template>
  <div class="p-4">
    <!-- 顶部控制与筛选栏 -->
    <el-card shadow="never" class="mb-4">
      <div class="flex flex-wrap justify-between items-center gap-4">
        <div class="flex items-center gap-3">
          <span class="font-bold text-gray-700 dark:text-[var(--el-text-color-primary)] whitespace-nowrap">当前所属应用：</span>
          <el-select
            v-model="currentAppId"
            placeholder="请选择应用"
            filterable
            class="w-64"
            @change="handleAppChange"
            :loading="appLoading"
          >
            <el-option
              v-for="app in applicationList"
              :key="app.id"
              :label="`${app.name} (${app.code})`"
              :value="app.id"
            />
          </el-select>

          <el-input
            v-model="searchKeyword"
            placeholder="搜索成员用户名 / 邮箱"
            clearable
            class="w-60"
            @clear="fetchAccounts"
            @keyup.enter="fetchAccounts"
          >
            <template #prefix>
              <el-icon><Search /></el-icon>
            </template>
          </el-input>

          <el-button type="primary" :icon="Search" @click="fetchAccounts">
            查询
          </el-button>
        </div>

        <el-button :icon="Refresh" @click="fetchAccounts">刷新数据</el-button>
      </div>
    </el-card>

    <!-- 成员应用积分列表 -->
    <el-card shadow="never">
      <el-table :data="accountList" v-loading="loading" stripe border>
        <el-table-column label="成员信息" min-width="180">
          <template #default="{ row }">
            <div>
              <div class="font-bold text-gray-800 dark:text-[var(--el-text-color-primary)] text-sm">{{ row.member_username }}</div>
              <div class="text-xs text-gray-400">{{ row.member_email || '无邮箱' }}</div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="当前应用专属等级" min-width="160">
          <template #default="{ row }">
            <div v-if="row.current_level_info" class="flex items-center gap-2">
              <el-image
                v-if="row.current_level_info.icon"
                :src="getMediaUrl(row.current_level_info.icon)"
                class="w-6 h-6 object-contain"
              />
              <span
                class="font-bold text-xs"
                :style="{ color: row.current_level_info.level_color || '#CD7F32' }"
              >
                {{ row.current_level_info.level_name }}
              </span>
            </div>
            <span v-else class="text-gray-400 text-xs">无等级</span>
          </template>
        </el-table-column>

        <el-table-column prop="available_points" label="可用积分" width="130" align="right">
          <template #default="{ row }">
            <span class="font-bold text-blue-600 text-sm">
              {{ row.available_points?.toLocaleString() }}
            </span>
          </template>
        </el-table-column>

        <el-table-column prop="total_points" label="历史总获得" width="130" align="right">
          <template #default="{ row }">
            <span class="text-gray-600 dark:text-[var(--el-text-color-regular)] text-sm">
              {{ row.total_points?.toLocaleString() }}
            </span>
          </template>
        </el-table-column>

        <el-table-column prop="points_spent_total" label="已消费积分" width="130" align="right">
          <template #default="{ row }">
            <span class="text-amber-600 text-sm">
              {{ row.points_spent_total?.toLocaleString() }}
            </span>
          </template>
        </el-table-column>

        <el-table-column prop="is_enabled" label="积分功能" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="row.is_enabled ? 'success' : 'danger'" size="small">
              {{ row.is_enabled ? '正常' : '禁用' }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column label="最后变动时间" width="160" align="center">
          <template #default="{ row }">
            <span class="text-xs text-gray-400 font-mono">
              {{ row.last_points_update ? formatDate(row.last_points_update) : '从未变动' }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="管理操作" width="260" align="center" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link :icon="Money" @click="openAdjustDialog(row)">
              调账
            </el-button>
            <el-button type="success" link :icon="Key" @click="openEntitlementDrawer(row)">
              查看有效权益
            </el-button>
            <el-button type="info" link :icon="Document" @click="openRecordsDrawer(row)">
              明细流水
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <!-- 分页栏 -->
      <div class="flex justify-end mt-4">
        <el-pagination
          v-model:current-page="pagination.page"
          v-model:page-size="pagination.pageSize"
          :total="total"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="fetchAccounts"
          @current-change="fetchAccounts"
        />
      </div>
    </el-card>

    <!-- 调账对话框 -->
    <el-dialog
      v-model="adjustDialogVisible"
      title="应用积分人工调账"
      width="min(500px, 94vw)"
      :close-on-click-modal="false"
    >
      <div v-if="currentAccount" class="mb-4 p-3 bg-blue-50/50 dark:bg-[var(--el-fill-color-light)] rounded-lg text-sm">
        <div class="flex justify-between">
          <span class="text-gray-500 dark:text-[var(--el-text-color-secondary)]">成员用户：</span>
          <span class="font-bold">{{ currentAccount.member_username }}</span>
        </div>
        <div class="flex justify-between mt-1">
          <span class="text-gray-500 dark:text-[var(--el-text-color-secondary)]">当前可用积分：</span>
          <span class="font-bold text-blue-600">{{ currentAccount.available_points }} 分</span>
        </div>
      </div>

      <el-form label-width="100px">
        <el-form-item label="调整分值" required>
          <el-input-number
            v-model="adjustForm.points"
            :step="50"
            class="w-full"
            placeholder="正数为充值奖励，负数为扣减"
          />
          <span class="text-xs text-gray-400 mt-1 block">
            输入正数即给用户发放积分；输入负数（如 -50）扣减用户积分
          </span>
        </el-form-item>

        <el-form-item label="业务类型">
          <el-select v-model="adjustForm.category" class="w-full">
            <el-option label="手动运营调账" value="manual" />
            <el-option label="社区活动奖励" value="community" />
            <el-option label="支付消费返点" value="payment" />
            <el-option label="系统补偿" value="system" />
          </el-select>
        </el-form-item>

        <el-form-item label="调账说明" required>
          <el-input
            v-model="adjustForm.reason"
            type="textarea"
            :rows="2"
            placeholder="填写本次调整的具体原由，将记录于审计流水中..."
          />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="adjustDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="adjustLoading" @click="handleAdjustSubmit">
          确认调账
        </el-button>
      </template>
    </el-dialog>

    <!-- 积分流水抽屉 -->
    <el-drawer
      v-model="drawerVisible"
      :title="`积分流水明细 - ${currentAccount?.member_username || ''}`"
      size="min(650px, 95vw)"
    >
      <el-table :data="accountRecords" v-loading="recordsLoading" stripe border>
        <el-table-column prop="created_at" label="时间" width="150">
          <template #default="{ row }">
            <span class="text-xs font-mono">{{ formatDate(row.created_at) }}</span>
          </template>
        </el-table-column>

        <el-table-column prop="point_type" label="类型" width="80" align="center">
          <template #default="{ row }">
            <el-tag
              :type="row.point_type === 'earn' ? 'success' : (row.point_type === 'spend' ? 'warning' : 'info')"
              size="small"
            >
              {{ row.point_type === 'earn' ? '获得' : (row.point_type === 'spend' ? '消费' : '调整') }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column prop="points" label="变动数值" width="100" align="right">
          <template #default="{ row }">
            <span
              class="font-bold font-mono text-sm"
              :class="row.points > 0 ? 'text-green-600' : 'text-red-500'"
            >
              {{ row.points > 0 ? `+${row.points}` : row.points }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="变动前后" width="130" align="center">
          <template #default="{ row }">
            <span class="text-xs font-mono text-gray-500 dark:text-[var(--el-text-color-secondary)]">
              {{ row.balance_before }} ➔ {{ row.balance_after }}
            </span>
          </template>
        </el-table-column>

        <el-table-column prop="operation_reason" label="原因/说明" min-width="140" show-overflow-tooltip />
      </el-table>

      <div class="flex justify-end mt-4">
        <el-pagination
          v-model:current-page="recordsPagination.page"
          v-model:page-size="recordsPagination.pageSize"
          :total="recordsTotal"
          layout="prev, pager, next"
          @current-change="fetchAccountRecords"
        />
      </div>
    </el-drawer>

    <!-- 有效权益快照抽屉 -->
    <el-drawer
      v-model="entitlementDrawerVisible"
      :title="`实时有效权益 - ${currentAccount?.member_username || ''}`"
      size="min(720px, 95vw)"
    >
      <div v-loading="entitlementLoading" class="space-y-4">
        <template v-if="effectiveSnapshot">
          <div class="grid grid-cols-3 gap-3 p-3 bg-gray-50 dark:bg-[var(--el-fill-color-light)] rounded-lg border text-sm">
            <div>
              <div class="text-xs text-gray-400">当前等级</div>
              <div
                class="font-bold mt-0.5"
                :style="{ color: effectiveSnapshot.level?.level_color || '#666' }"
              >
                {{ effectiveSnapshot.level?.level_name || "无等级" }}
              </div>
            </div>
            <div>
              <div class="text-xs text-gray-400">总积分 / 可用</div>
              <div class="font-mono font-bold mt-0.5">
                {{ effectiveSnapshot.points?.total_points ?? 0 }} /
                <span class="text-blue-600">{{ effectiveSnapshot.points?.available_points ?? 0 }}</span>
              </div>
            </div>
            <div>
              <div class="text-xs text-gray-400">成长校验 / 版本</div>
              <div class="mt-0.5 flex items-center gap-1.5">
                <el-tag :type="effectiveSnapshot.is_growth_enabled ? 'success' : 'info'" size="small">
                  {{ effectiveSnapshot.is_growth_enabled ? "已开启" : "未启用" }}
                </el-tag>
                <span class="text-[11px] font-mono text-gray-400">
                  c{{ effectiveSnapshot.versions?.config_version }}/e{{ effectiveSnapshot.versions?.entitlement_version }}
                </span>
              </div>
            </div>
          </div>

          <!-- 生效中的本应用 VIP 标签 -->
          <div>
            <div class="text-xs font-semibold text-gray-600 dark:text-[var(--el-text-color-regular)] mb-1.5">生效中的应用 VIP / 身份标签</div>
            <div v-if="effectiveSnapshot.active_vip_tags?.length" class="flex flex-wrap gap-2">
              <el-tag
                v-for="vt in effectiveSnapshot.active_vip_tags"
                :key="vt.id"
                type="warning"
                effect="dark"
                size="small"
              >
                {{ vt.tag_name }} ({{ vt.tag_code }})
                <span v-if="vt.expires_at" class="ml-1 opacity-80">至 {{ formatDate(vt.expires_at) }}</span>
              </el-tag>
            </div>
            <div v-else class="text-xs text-gray-400">当前无生效中的 VIP 身份标签</div>
          </div>

          <!-- 临时特权授予 -->
          <div>
            <div class="flex justify-between items-center mb-1.5">
              <span class="text-xs font-semibold text-gray-600 dark:text-[var(--el-text-color-regular)]">临时特权授予 (Grants)</span>
              <el-button type="primary" size="small" :icon="Plus" @click="openGrantDialog">
                临时特权授予
              </el-button>
            </div>
            <el-table
              v-if="effectiveSnapshot.active_grants?.length"
              :data="effectiveSnapshot.active_grants"
              border
              size="small"
            >
              <el-table-column prop="feature_code" label="能力代码" min-width="120" />
              <el-table-column prop="grant_mode" label="模式" width="110" />
              <el-table-column prop="source_type" label="来源" width="100" />
              <el-table-column label="到期时间" width="140">
                <template #default="{ row }">
                  <span class="text-xs">{{ row.expires_at ? formatDate(row.expires_at) : "永久" }}</span>
                </template>
              </el-table-column>
              <el-table-column prop="reason" label="原因" min-width="120" show-overflow-tooltip />
              <el-table-column label="操作" width="70" align="center">
                <template #default="{ row }">
                  <el-button link type="danger" size="small" @click="handleRevokeGrant(row.id)">
                    撤销
                  </el-button>
                </template>
              </el-table-column>
            </el-table>
            <div v-else class="text-xs text-gray-400">暂无生效中的临时特权</div>
          </div>

          <!-- 5 层合并后的能力矩阵 -->
          <div>
            <div class="text-xs font-semibold text-gray-600 dark:text-[var(--el-text-color-regular)] mb-1.5">5 层实时合并后的能力与配额</div>
            <el-table :data="entitlementFeatureRows" border stripe size="small">
              <el-table-column label="能力" min-width="140">
                <template #default="{ row }">
                  <div class="font-medium">{{ row.feature_name }}</div>
                  <div class="text-[11px] font-mono text-gray-400">{{ row.feature_code }}</div>
                </template>
              </el-table-column>
              <el-table-column label="状态" width="72" align="center">
                <template #default="{ row }">
                  <el-tag :type="row.is_enabled ? 'success' : 'info'" size="small">
                    {{ row.is_enabled ? "开启" : "关闭" }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column label="配额 / 已用 / 剩余" min-width="145" align="center">
                <template #default="{ row }">
                  <span v-if="row.quota_limit === -1" class="text-emerald-600 font-bold text-xs">不限量</span>
                  <span v-else-if="row.quota_limit !== null && row.quota_limit !== undefined" class="text-xs font-mono">
                    {{ row.quota_limit }} / {{ row.used ?? 0 }} / {{ row.remaining ?? 0 }}
                    ({{ row.quota_period }})
                  </span>
                  <span v-else class="text-gray-400 text-xs">-</span>
                </template>
              </el-table-column>
              <el-table-column label="来源链路" min-width="160">
                <template #default="{ row }">
                  <div class="flex flex-wrap gap-1">
                    <el-tag v-for="(s, idx) in row.sources" :key="idx" size="small" effect="plain">
                      {{ s }}
                    </el-tag>
                  </div>
                </template>
              </el-table-column>
            </el-table>
          </div>
        </template>
      </div>
    </el-drawer>

    <!-- 临时特权授予对话框 -->
    <el-dialog
      v-model="grantDialogVisible"
      title="授予临时应用特权"
      width="min(480px, 94vw)"
      :close-on-click-modal="false"
    >
      <el-form label-width="100px">
        <el-form-item label="目标能力" required>
          <el-select v-model="grantForm.feature" filterable class="w-full" placeholder="请选择能力">
            <el-option
              v-for="f in appFeatures"
              :key="f.id"
              :label="`${f.feature_name} (${f.feature_code})`"
              :value="f.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="授权模式" required>
          <el-select v-model="grantForm.grant_mode" class="w-full">
            <el-option label="强制开启 (enable)" value="enable" />
            <el-option label="强制禁用 (disable)" value="disable" />
            <el-option label="配额覆盖 (quota_override)" value="quota_override" />
            <el-option label="配额叠加 (quota_bonus)" value="quota_bonus" />
          </el-select>
        </el-form-item>
        <el-form-item
          v-if="grantForm.grant_mode === 'quota_override' || grantForm.grant_mode === 'quota_bonus'"
          label="配额值"
        >
          <el-input-number v-model="grantForm.quota_value" :min="-1" class="w-full" />
          <span class="text-xs text-gray-400">-1 表示不限量</span>
        </el-form-item>
        <el-form-item v-if="grantForm.grant_mode === 'quota_override'" label="周期">
          <el-select v-model="grantForm.quota_period" class="w-full">
            <el-option label="每日" value="daily" />
            <el-option label="每周" value="weekly" />
            <el-option label="每月" value="monthly" />
            <el-option label="终身" value="lifetime" />
          </el-select>
        </el-form-item>
        <el-form-item label="过期时间">
          <el-date-picker
            v-model="grantForm.expires_at"
            type="datetime"
            value-format="YYYY-MM-DDTHH:mm:ss"
            placeholder="留空表示长期有效"
            class="w-full"
          />
        </el-form-item>
        <el-form-item label="授权原因">
          <el-input v-model="grantForm.reason" type="textarea" :rows="2" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="grantDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="grantSubmitLoading" @click="handleGrantSubmit">
          确认授予
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

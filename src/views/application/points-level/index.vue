<script lang="ts" setup>
import { ref, reactive, watch } from "vue";
import { useRouter } from "vue-router";
import { ElMessage, ElMessageBox } from "element-plus";
import { Plus, Edit, Delete, Refresh, Picture, MagicStick, Check } from "@element-plus/icons-vue";
import {
  getApplicationPointsLevels,
  createApplicationPointsLevel,
  updateApplicationPointsLevel,
  deleteApplicationPointsLevel,
  getAppFeatures,
  getAppLevelEntitlements,
  batchSaveAppLevelEntitlements
} from "@/api/modules/points";
import { getMediaUrl } from "@/utils/media";
import AppContextBar from "@/components/Growth/AppContextBar.vue";
import BadgeIconPicker from "@/components/Growth/BadgeIconPicker.vue";
import EntitlementSimulatorDrawer from "@/components/Growth/EntitlementSimulatorDrawer.vue";
import type {
  ApplicationUserLevel,
  AppFeatureDefinition,
  AppLevelEntitlement,
  QuotaPeriodType
} from "@/types/points";

const router = useRouter();
const contextBarRef = ref<InstanceType<typeof AppContextBar> | null>(null);
const currentAppId = ref<number | undefined>(undefined);
const activeTab = ref<"levels" | "matrix">("levels");
const simulatorVisible = ref(false);

// 等级列表
const loading = ref(false);
const levelList = ref<ApplicationUserLevel[]>([]);

// 权益矩阵状态
const matrixLoading = ref(false);
const matrixSaving = ref(false);
const featureList = ref<AppFeatureDefinition[]>([]);

interface MatrixCell {
  level: number;
  feature: number;
  is_enabled: boolean;
  unlimited: boolean;
  quota_limit: number | null;
  quota_period: QuotaPeriodType | null;
}
const matrixMap = reactive<Record<string, MatrixCell>>({});
const cellKey = (levelId: number, featureId: number) => `${levelId}:${featureId}`;

// 对话框表单
const dialogVisible = ref(false);
const isEdit = ref(false);
const submitLoading = ref(false);

const formData = reactive({
  id: 0,
  application: undefined as number | undefined,
  level_name: "",
  level_code: "",
  level_order: 1,
  min_points: 0,
  max_points: null as number | null,
  points_multiplier: 1,
  allow_auto_downgrade: false,
  icon: "",
  level_color: "#CD7F32",
  level_description: "",
  is_default: false,
  is_active: true
});

const fetchLevels = async () => {
  if (!currentAppId.value) {
    levelList.value = [];
    return;
  }
  loading.value = true;
  try {
    const res: any = await getApplicationPointsLevels({
      application: currentAppId.value,
      page_size: 100
    });
    const data = res?.data?.results || res?.data || [];
    levelList.value = Array.isArray(data) ? data : [];
  } catch (err: any) {
    ElMessage.error(err?.message || "获取应用专属等级失败");
  } finally {
    loading.value = false;
  }
};

const fetchMatrix = async () => {
  if (!currentAppId.value) {
    featureList.value = [];
    return;
  }
  matrixLoading.value = true;
  try {
    const [featRes, entRes]: any[] = await Promise.all([
      getAppFeatures({ application: currentAppId.value, page_size: 200 }),
      getAppLevelEntitlements({ application: currentAppId.value, page_size: 500 })
    ]);
    const feats: AppFeatureDefinition[] = featRes?.data?.results || featRes?.data || [];
    const ents: AppLevelEntitlement[] = entRes?.data?.results || entRes?.data || [];
    featureList.value = Array.isArray(feats) ? feats : [];

    // 清空旧矩阵并按默认能力初始化所有单元格
    Object.keys(matrixMap).forEach(k => delete matrixMap[k]);
    const entLookup = new Map<string, AppLevelEntitlement>();
    (Array.isArray(ents) ? ents : []).forEach(e => {
      entLookup.set(cellKey(e.level, e.feature), e);
    });

    levelList.value.forEach(lvl => {
      featureList.value.forEach(feat => {
        if (!feat.id) return;
        const k = cellKey(lvl.id, feat.id);
        const existing = entLookup.get(k);
        const limit = existing ? existing.quota_limit ?? null : feat.default_quota_limit ?? null;
        matrixMap[k] = {
          level: lvl.id,
          feature: feat.id,
          is_enabled: existing ? Boolean(existing.is_enabled) : Boolean(feat.default_enabled),
          unlimited: limit === -1,
          quota_limit: limit === -1 ? null : limit,
          quota_period: existing
            ? existing.quota_period || feat.default_quota_period || "none"
            : feat.default_quota_period || "none"
        };
      });
    });
  } catch (err: any) {
    ElMessage.error(err?.message || "加载权益矩阵失败");
  } finally {
    matrixLoading.value = false;
  }
};

const getCell = (levelId: number, feature: AppFeatureDefinition): MatrixCell => {
  const k = cellKey(levelId, feature.id!);
  if (!matrixMap[k]) {
    matrixMap[k] = {
      level: levelId,
      feature: feature.id!,
      is_enabled: Boolean(feature.default_enabled),
      unlimited: feature.default_quota_limit === -1,
      quota_limit: feature.default_quota_limit === -1 ? null : feature.default_quota_limit ?? null,
      quota_period: feature.default_quota_period || "none"
    };
  }
  return matrixMap[k];
};

const handleSaveMatrix = async () => {
  if (!currentAppId.value) return;
  const items: Array<Record<string, any>> = [];
  levelList.value.forEach(lvl => {
    featureList.value.forEach(feat => {
      if (!feat.id) return;
      const cell = getCell(lvl.id, feat);
      const supportsQuota = feat.feature_type === "quota" || feat.feature_type === "resource_unlock";
      items.push({
        level: lvl.id,
        feature: feat.id,
        is_enabled: cell.is_enabled,
        quota_limit: supportsQuota ? (cell.unlimited ? -1 : cell.quota_limit) : null,
        quota_period: supportsQuota ? (cell.quota_period || "none") : "none"
      });
    });
  });

  if (items.length === 0) {
    ElMessage.warning("当前没有可保存的等级或能力配置");
    return;
  }
  matrixSaving.value = true;
  try {
    await batchSaveAppLevelEntitlements({
      application: currentAppId.value,
      items
    });
    ElMessage.success(`权益矩阵已保存（共 ${items.length} 项）`);
    await fetchMatrix();
  } catch (err: any) {
    ElMessage.error(err?.message || "保存权益矩阵失败");
  } finally {
    matrixSaving.value = false;
  }
};

const handleAppChange = async (appId: number | undefined) => {
  currentAppId.value = appId;
  await fetchLevels();
  if (activeTab.value === "matrix") {
    await fetchMatrix();
  }
};

watch(activeTab, tab => {
  if (tab === "matrix" && currentAppId.value) {
    fetchMatrix();
  }
});

const handleCreate = () => {
  if (!currentAppId.value) {
    ElMessage.warning("请先选择所属应用");
    return;
  }
  isEdit.value = false;
  const nextOrder = (levelList.value.length > 0 ? Math.max(...levelList.value.map(l => l.level_order)) : 0) + 1;
  const nextMinPoints = levelList.value.length > 0 ? (levelList.value[levelList.value.length - 1].max_points || 1000) : 0;

  formData.id = 0;
  formData.application = currentAppId.value;
  formData.level_name = "";
  formData.level_code = `LV_${nextOrder}`;
  formData.level_order = nextOrder;
  formData.min_points = nextMinPoints;
  formData.max_points = nextMinPoints + 1000;
  formData.points_multiplier = 1;
  formData.allow_auto_downgrade = false;
  formData.icon = "";
  formData.level_color = "#FFD700";
  formData.level_description = "";
  formData.is_default = levelList.value.length === 0;
  formData.is_active = true;
  dialogVisible.value = true;
};

const handleEdit = (row: ApplicationUserLevel) => {
  isEdit.value = true;
  formData.id = row.id;
  formData.application = row.application;
  formData.level_name = row.level_name;
  formData.level_code = row.level_code;
  formData.level_order = row.level_order;
  formData.min_points = row.min_points;
  formData.max_points = row.max_points ?? null;
  formData.points_multiplier = Number(row.points_multiplier ?? 1);
  formData.allow_auto_downgrade = Boolean(row.allow_auto_downgrade);
  formData.icon = row.icon || "";
  formData.level_color = row.level_color || "#999999";
  formData.level_description = row.level_description || "";
  formData.is_default = row.is_default;
  formData.is_active = row.is_active;
  dialogVisible.value = true;
};

const handleSubmit = async () => {
  if (!formData.level_name.trim()) {
    ElMessage.warning("请输入等级名称");
    return;
  }
  if (!formData.level_code.trim()) {
    ElMessage.warning("请输入等级代码");
    return;
  }
  if (formData.min_points < 0) {
    ElMessage.warning("最低门槛积分不能为负数");
    return;
  }
  if (formData.max_points !== null && formData.max_points <= formData.min_points) {
    ElMessage.warning("最高积分上限必须大于最低积分门槛");
    return;
  }

  submitLoading.value = true;
  try {
    const payload: Partial<ApplicationUserLevel> = {
      application: formData.application!,
      level_name: formData.level_name.trim(),
      level_code: formData.level_code.trim(),
      level_order: formData.level_order,
      min_points: formData.min_points,
      max_points: formData.max_points,
      points_multiplier: formData.points_multiplier,
      allow_auto_downgrade: formData.allow_auto_downgrade,
      icon: formData.icon,
      level_color: formData.level_color,
      level_description: formData.level_description,
      is_default: formData.is_default,
      is_active: formData.is_active
    };

    if (isEdit.value) {
      await updateApplicationPointsLevel(formData.id, payload);
      ElMessage.success("更新等级成功");
    } else {
      await createApplicationPointsLevel(payload);
      ElMessage.success("创建等级成功");
    }
    dialogVisible.value = false;
    await fetchLevels();
    if (activeTab.value === "matrix") {
      await fetchMatrix();
    }
  } catch (err: any) {
    ElMessage.error(err?.message || "保存等级失败");
  } finally {
    submitLoading.value = false;
  }
};

const handleDelete = (row: ApplicationUserLevel) => {
  ElMessageBox.confirm(
    `确定要删除应用等级 "${row.level_name}" 吗？若有用户已达到此等级可能会受到影响。`,
    "删除警告",
    {
      confirmButtonText: "确定删除",
      cancelButtonText: "取消",
      type: "warning"
    }
  ).then(async () => {
    try {
      await deleteApplicationPointsLevel(row.id);
      ElMessage.success("删除等级成功");
      await fetchLevels();
      if (activeTab.value === "matrix") {
        await fetchMatrix();
      }
    } catch (err: any) {
      ElMessage.error(err?.message || "删除等级失败");
    }
  });
};

const goToCapabilities = () => {
  router.push(
    currentAppId.value
      ? `/application/capabilities?application_id=${currentAppId.value}`
      : "/application/capabilities"
  );
};
</script>

<template>
  <div class="p-4">
    <AppContextBar
      ref="contextBarRef"
      v-model="currentAppId"
      @change="handleAppChange"
    >
      <template #actions>
        <el-button :icon="MagicStick" :disabled="!currentAppId" @click="simulatorVisible = true">
          权益模拟器
        </el-button>
        <el-button
          :icon="Refresh"
          @click="activeTab === 'levels' ? fetchLevels() : fetchMatrix()"
        >
          刷新
        </el-button>
        <el-button
          v-if="activeTab === 'levels'"
          type="primary"
          :icon="Plus"
          @click="handleCreate"
        >
          新建应用等级
        </el-button>
        <el-button
          v-else
          type="primary"
          :icon="Check"
          :loading="matrixSaving"
          :disabled="levelList.length === 0 || featureList.length === 0"
          @click="handleSaveMatrix"
        >
          保存权益矩阵
        </el-button>
      </template>
    </AppContextBar>

    <el-card shadow="never">
      <el-tabs v-model="activeTab">
        <el-tab-pane label="等级阶梯配置" name="levels">
          <el-table :data="levelList" v-loading="loading" stripe border>
            <el-table-column prop="level_order" label="权重排序" width="90" align="center" />

            <el-table-column label="专属徽章" width="96" align="center">
              <template #default="{ row }">
                <div class="flex items-center justify-center">
                  <el-image
                    v-if="row.icon_url || row.icon"
                    :src="getMediaUrl(row.icon_url || row.icon)"
                    fit="contain"
                    class="w-10 h-10 drop-shadow"
                    :preview-src-list="[getMediaUrl(row.icon_url || row.icon)]"
                    preview-teleported
                  />
                  <el-icon v-else class="text-2xl text-gray-300">
                    <Picture />
                  </el-icon>
                </div>
              </template>
            </el-table-column>

            <el-table-column prop="level_name" label="等级称号" min-width="140">
              <template #default="{ row }">
                <div class="flex items-center gap-2">
                  <span
                    class="w-2.5 h-2.5 rounded-full inline-block"
                    :style="{ backgroundColor: row.level_color }"
                  />
                  <span class="font-bold text-sm" :style="{ color: row.level_color }">
                    {{ row.level_name }}
                  </span>
                </div>
              </template>
            </el-table-column>

            <el-table-column prop="level_code" label="等级代码" width="120" />

            <el-table-column label="积分阶梯区间" width="210" align="center">
              <template #default="{ row }">
                <div class="text-xs font-mono">
                  <span class="text-blue-600 font-bold">{{ row.min_points?.toLocaleString() }}</span>
                  <span class="mx-1 text-gray-400">至</span>
                  <span v-if="row.max_points" class="text-blue-600 font-bold">
                    {{ row.max_points?.toLocaleString() }}
                  </span>
                  <span v-else class="text-emerald-600 font-bold">无上限</span>
                  <span class="ml-1 text-gray-400">分</span>
                </div>
              </template>
            </el-table-column>

            <el-table-column label="积分倍率" width="95" align="center">
              <template #default="{ row }">
                <span class="font-mono text-amber-600 font-semibold">
                  {{ Number(row.points_multiplier ?? 1).toFixed(2) }}x
                </span>
              </template>
            </el-table-column>

            <el-table-column label="自动降级" width="90" align="center">
              <template #default="{ row }">
                <el-tag :type="row.allow_auto_downgrade ? 'warning' : 'info'" size="small">
                  {{ row.allow_auto_downgrade ? "允许" : "保级" }}
                </el-tag>
              </template>
            </el-table-column>

            <el-table-column prop="level_description" label="特权/描述" min-width="170" show-overflow-tooltip />

            <el-table-column prop="is_default" label="新用户初始" width="100" align="center">
              <template #default="{ row }">
                <el-tag :type="row.is_default ? 'success' : 'info'" size="small">
                  {{ row.is_default ? "默认等级" : "升级达成" }}
                </el-tag>
              </template>
            </el-table-column>

            <el-table-column prop="is_active" label="状态" width="80" align="center">
              <template #default="{ row }">
                <el-tag :type="row.is_active ? 'primary' : 'danger'" size="small">
                  {{ row.is_active ? "启用" : "禁用" }}
                </el-tag>
              </template>
            </el-table-column>

            <el-table-column label="操作" width="150" align="center" fixed="right">
              <template #default="{ row }">
                <el-button type="primary" link :icon="Edit" @click="handleEdit(row)">
                  编辑
                </el-button>
                <el-button type="danger" link :icon="Delete" @click="handleDelete(row)">
                  删除
                </el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane label="等级 × 权益配额矩阵" name="matrix">
          <el-alert
            type="info"
            :closable="false"
            class="mb-3"
            title="每格代表「某等级对该应用能力的默认开关与配额」。配额填 -1 或勾选「不限」表示无限次；保存后将递增 config_version 即时生效。"
          />

          <el-empty
            v-if="!matrixLoading && (featureList.length === 0 || levelList.length === 0)"
            :description="
              levelList.length === 0
                ? '请先在「等级阶梯配置」中创建至少一个等级'
                : '当前应用尚未定义能力字典，请先配置能力项或应用行业蓝图'
            "
          >
            <el-button type="primary" @click="levelList.length === 0 ? (activeTab = 'levels') : goToCapabilities()">
              {{ levelList.length === 0 ? "前往创建等级" : "前往配置能力字典" }}
            </el-button>
          </el-empty>

          <el-table
            v-else
            :data="featureList"
            v-loading="matrixLoading"
            border
            stripe
            size="small"
          >
            <el-table-column label="应用能力 / 配额项" width="220" fixed="left">
              <template #default="{ row }">
                <div class="font-semibold text-gray-800">{{ row.feature_name }}</div>
                <div class="flex items-center gap-1 mt-0.5">
                  <span class="text-[11px] text-gray-400 font-mono">{{ row.feature_code }}</span>
                  <el-tag size="small" effect="plain">{{ row.feature_type }}</el-tag>
                </div>
              </template>
            </el-table-column>

            <el-table-column
              v-for="lvl in levelList"
              :key="lvl.id"
              min-width="210"
              align="center"
            >
              <template #header>
                <div class="flex items-center justify-center gap-1.5">
                  <span
                    class="w-2 h-2 rounded-full inline-block"
                    :style="{ backgroundColor: lvl.level_color }"
                  />
                  <span>Lv.{{ lvl.level_order }} {{ lvl.level_name }}</span>
                </div>
              </template>
              <template #default="{ row }">
                <div class="flex flex-col gap-1.5 items-center py-1">
                  <el-switch
                    v-model="getCell(lvl.id, row).is_enabled"
                    inline-prompt
                    active-text="开"
                    inactive-text="关"
                  />
                  <template v-if="row.feature_type === 'quota' || row.feature_type === 'resource_unlock'">
                    <div class="flex items-center gap-1.5">
                      <el-checkbox
                        v-model="getCell(lvl.id, row).unlimited"
                        size="small"
                        :disabled="!getCell(lvl.id, row).is_enabled"
                      >
                        不限(-1)
                      </el-checkbox>
                    </div>
                    <div
                      v-if="!getCell(lvl.id, row).unlimited"
                      class="flex items-center gap-1 w-full px-1"
                    >
                      <el-input-number
                        v-model="getCell(lvl.id, row).quota_limit"
                        :min="0"
                        :controls="false"
                        size="small"
                        placeholder="次数"
                        class="w-20"
                        :disabled="!getCell(lvl.id, row).is_enabled"
                      />
                      <el-select
                        v-model="getCell(lvl.id, row).quota_period"
                        size="small"
                        class="w-24"
                        :disabled="!getCell(lvl.id, row).is_enabled"
                      >
                        <el-option label="无周期" value="none" />
                        <el-option label="每日" value="daily" />
                        <el-option label="每周" value="weekly" />
                        <el-option label="每月" value="monthly" />
                        <el-option label="终身" value="lifetime" />
                      </el-select>
                    </div>
                  </template>
                </div>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </el-card>

    <!-- 新建/编辑等级对话框 -->
    <el-dialog
      v-model="dialogVisible"
      :title="isEdit ? '编辑应用积分等级' : '创建应用积分等级'"
      width="680px"
      :close-on-click-modal="false"
    >
      <el-form label-width="120px" class="pr-4">
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="等级名称" required>
              <el-input v-model="formData.level_name" placeholder="如: 荣耀黄金、VIP2" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="等级代码" required>
              <el-input v-model="formData.level_code" placeholder="如: GOLD, LV2" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="阶梯序号" required>
              <el-input-number v-model="formData.level_order" :min="1" class="w-full" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="标识色">
              <div class="flex items-center gap-3">
                <el-color-picker v-model="formData.level_color" />
                <span class="text-xs text-gray-500 font-mono">{{ formData.level_color }}</span>
              </div>
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="最低积分门槛" required>
              <el-input-number v-model="formData.min_points" :min="0" :step="100" class="w-full" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="最高积分上限">
              <el-input-number
                v-model="formData.max_points"
                :min="0"
                :step="100"
                placeholder="留空即无上限"
                class="w-full"
              />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="积分获取倍率">
              <el-input-number
                v-model="formData.points_multiplier"
                :min="0.1"
                :max="20"
                :step="0.1"
                :precision="2"
                class="w-full"
              />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="允许自动降级">
              <el-switch v-model="formData.allow_auto_downgrade" />
              <span class="ml-2 text-xs text-gray-400">关闭则默认保级</span>
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="等级徽章图标">
          <BadgeIconPicker v-model="formData.icon" />
        </el-form-item>

        <el-form-item label="等级特权描述">
          <el-input
            v-model="formData.level_description"
            type="textarea"
            :rows="2"
            placeholder="说明达成该等级可享有的功能权益或折扣福利..."
          />
        </el-form-item>

        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="初始默认等级">
              <el-switch v-model="formData.is_default" />
              <span class="ml-2 text-xs text-gray-400">新成员默认匹配</span>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="启用状态">
              <el-switch v-model="formData.is_active" />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>

      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitLoading" @click="handleSubmit">
          保存等级
        </el-button>
      </template>
    </el-dialog>

    <EntitlementSimulatorDrawer
      v-model:visible="simulatorVisible"
      :application-id="currentAppId"
    />
  </div>
</template>

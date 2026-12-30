<script lang="ts" setup>
import { ref, reactive } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { Plus, Edit, Delete, Refresh, Download, Upload, MagicStick, CopyDocument } from "@element-plus/icons-vue";
import AppContextBar from "@/components/Growth/AppContextBar.vue";
import {
  getAppFeatures,
  createAppFeature,
  updateAppFeature,
  deleteAppFeature,
  updateAppGrowthConfig,
  getGrowthBlueprints,
  applyGrowthBlueprint,
  cloneGrowthConfig,
  exportGrowthConfig,
  importGrowthConfig
} from "@/api/modules/points";
import { getApplicationList } from "@/api/modules/application";
import type { AppFeatureDefinition, AppGrowthConfig, GrowthBlueprintSummary } from "@/types/points";
import type { Application } from "@/types/application";

const contextBarRef = ref<InstanceType<typeof AppContextBar>>();
const currentAppId = ref<number | undefined>();
const growthConfig = ref<AppGrowthConfig | null>(null);
const loading = ref(false);
const features = ref<AppFeatureDefinition[]>([]);

// 能力编辑对话框
const dialogVisible = ref(false);
const isEdit = ref(false);
const saving = ref(false);
const form = reactive({
  id: 0,
  feature_code: "",
  feature_name: "",
  category: "capability" as AppFeatureDefinition["category"],
  feature_type: "boolean" as AppFeatureDefinition["feature_type"],
  description: "",
  default_enabled: false,
  unlimited_quota: false,
  default_quota_limit: 0 as number | null,
  default_quota_period: "none" as AppFeatureDefinition["default_quota_period"],
  upgrade_hint_template: "",
  sort_order: 0,
  is_active: true,
  is_visible_to_member: true
});

// 蓝图/克隆/导入弹窗
const bpDialogVisible = ref(false);
const blueprints = ref<GrowthBlueprintSummary[]>([]);
const bpLoading = ref(false);

const cloneDialogVisible = ref(false);
const otherApps = ref<Application[]>([]);
const sourceAppId = ref<number | undefined>();
const cloning = ref(false);

const importDialogVisible = ref(false);
const importJsonText = ref("");
const importing = ref(false);

// 总配置弹窗
const cfgDialogVisible = ref(false);
const cfgForm = reactive({
  timezone: "Asia/Shanghai",
  level_calc_mode: "total_points" as AppGrowthConfig["level_calc_mode"],
  allow_auto_downgrade: false,
  accept_tenant_vip_tags: false,
  points_expire_days: null as number | null
});

const fetchFeatures = async () => {
  if (!currentAppId.value) {
    features.value = [];
    return;
  }
  loading.value = true;
  try {
    const res: any = await getAppFeatures({ application: currentAppId.value, page_size: 200 });
    const list = res?.data?.results || res?.data || [];
    features.value = Array.isArray(list) ? list : [];
  } catch (err: any) {
    ElMessage.error(err?.message || "获取能力字典失败");
  } finally {
    loading.value = false;
  }
};

const handleAppChange = (appId: number | undefined, cfg: AppGrowthConfig | null) => {
  currentAppId.value = appId;
  growthConfig.value = cfg;
  fetchFeatures();
};

const openCreate = () => {
  if (!currentAppId.value) return;
  isEdit.value = false;
  Object.assign(form, {
    id: 0,
    feature_code: "",
    feature_name: "",
    category: "capability",
    feature_type: "boolean",
    description: "",
    default_enabled: false,
    unlimited_quota: false,
    default_quota_limit: null,
    default_quota_period: "none",
    upgrade_hint_template: "",
    sort_order: features.value.length + 1,
    is_active: true,
    is_visible_to_member: true
  });
  dialogVisible.value = true;
};

const openEdit = (row: AppFeatureDefinition) => {
  isEdit.value = true;
  Object.assign(form, {
    id: row.id || 0,
    feature_code: row.feature_code,
    feature_name: row.feature_name,
    category: row.category,
    feature_type: row.feature_type,
    description: row.description || "",
    default_enabled: row.default_enabled,
    unlimited_quota: row.default_quota_limit === -1,
    default_quota_limit: row.default_quota_limit === -1 ? 0 : row.default_quota_limit ?? null,
    default_quota_period: row.default_quota_period,
    upgrade_hint_template: row.upgrade_hint_template || "",
    sort_order: row.sort_order,
    is_active: row.is_active,
    is_visible_to_member: row.is_visible_to_member
  });
  dialogVisible.value = true;
};

const handleSave = async () => {
  if (!currentAppId.value || !form.feature_code.trim() || !form.feature_name.trim()) {
    ElMessage.warning("请填写能力编码和名称");
    return;
  }
  saving.value = true;
  try {
    const payload: Partial<AppFeatureDefinition> = {
      application: currentAppId.value,
      feature_code: form.feature_code.trim(),
      feature_name: form.feature_name.trim(),
      category: form.category,
      feature_type: form.feature_type,
      description: form.description,
      default_enabled: form.default_enabled,
      default_quota_limit: form.unlimited_quota ? -1 : form.default_quota_limit,
      default_quota_period: form.default_quota_period,
      upgrade_hint_template: form.upgrade_hint_template,
      sort_order: form.sort_order,
      is_active: form.is_active,
      is_visible_to_member: form.is_visible_to_member
    };
    if (isEdit.value) {
      await updateAppFeature(form.id, payload);
      ElMessage.success("能力已更新");
    } else {
      await createAppFeature(payload);
      ElMessage.success("能力已创建");
    }
    dialogVisible.value = false;
    fetchFeatures();
  } catch (err: any) {
    ElMessage.error(err?.message || "保存失败");
  } finally {
    saving.value = false;
  }
};

const handleDelete = async (row: AppFeatureDefinition) => {
  if (!row.id) return;
  await ElMessageBox.confirm(`确认删除能力「${row.feature_name}」吗？若已被等级矩阵或授权引用将被保护拦截。`, "删除确认", { type: "warning" });
  try {
    await deleteAppFeature(row.id);
    ElMessage.success("已删除");
    fetchFeatures();
  } catch (err: any) {
    ElMessage.error(err?.message || "删除失败（可能仍被引用）");
  }
};

const openBlueprintDialog = async () => {
  bpDialogVisible.value = true;
  bpLoading.value = true;
  try {
    const res: any = await getGrowthBlueprints();
    blueprints.value = res?.data || [];
  } finally {
    bpLoading.value = false;
  }
};

const handleApplyBlueprint = async (bp: GrowthBlueprintSummary) => {
  if (!currentAppId.value) return;
  await ElMessageBox.confirm(`将向当前应用导入蓝图「${bp.name}」（能力/等级/权益矩阵/规则/成就/VIP标签），同名编码将被覆盖，是否继续？`, "应用蓝图", { type: "warning" });
  bpLoading.value = true;
  try {
    await applyGrowthBlueprint({ application: currentAppId.value, blueprint_code: bp.blueprint_code, enable_growth: true });
    ElMessage.success(`已成功应用蓝图「${bp.name}」`);
    bpDialogVisible.value = false;
    await contextBarRef.value?.reloadConfig();
    fetchFeatures();
  } catch (err: any) {
    ElMessage.error(err?.message || "应用蓝图失败");
  } finally {
    bpLoading.value = false;
  }
};

const openCloneDialog = async () => {
  cloneDialogVisible.value = true;
  sourceAppId.value = undefined;
  const res: any = await getApplicationList({ page_size: 100 });
  const list = res?.data?.results || res?.data || [];
  otherApps.value = (Array.isArray(list) ? list : []).filter(a => a.id !== currentAppId.value);
};

const handleClone = async () => {
  if (!currentAppId.value || !sourceAppId.value) return;
  cloning.value = true;
  try {
    await cloneGrowthConfig({ source_application_id: sourceAppId.value, target_application_id: currentAppId.value });
    ElMessage.success("跨应用配置克隆成功");
    cloneDialogVisible.value = false;
    await contextBarRef.value?.reloadConfig();
    fetchFeatures();
  } catch (err: any) {
    ElMessage.error(err?.message || "克隆失败");
  } finally {
    cloning.value = false;
  }
};

const handleExport = async () => {
  if (!currentAppId.value) return;
  const res: any = await exportGrowthConfig(currentAppId.value);
  const blob = new Blob([JSON.stringify(res?.data || {}, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `growth_config_app_${currentAppId.value}.json`;
  a.click();
  URL.revokeObjectURL(url);
};

const handleImport = async () => {
  if (!currentAppId.value || !importJsonText.value.trim()) return;
  importing.value = true;
  try {
    const parsed = JSON.parse(importJsonText.value);
    await importGrowthConfig({ application: currentAppId.value, config: parsed });
    ElMessage.success("JSON 配置导入成功");
    importDialogVisible.value = false;
    await contextBarRef.value?.reloadConfig();
    fetchFeatures();
  } catch (err: any) {
    ElMessage.error(err?.message || "JSON 格式错误或导入失败");
  } finally {
    importing.value = false;
  }
};

const openConfigDialog = () => {
  if (!growthConfig.value) return;
  Object.assign(cfgForm, {
    timezone: growthConfig.value.timezone || "Asia/Shanghai",
    level_calc_mode: growthConfig.value.level_calc_mode || "total_points",
    allow_auto_downgrade: Boolean(growthConfig.value.allow_auto_downgrade),
    accept_tenant_vip_tags: Boolean(growthConfig.value.accept_tenant_vip_tags),
    points_expire_days: growthConfig.value.points_expire_days ?? null
  });
  cfgDialogVisible.value = true;
};

const saveConfig = async () => {
  if (!growthConfig.value?.id) return;
  try {
    const res: any = await updateAppGrowthConfig(growthConfig.value.id, { ...cfgForm });
    growthConfig.value = res?.data || growthConfig.value;
    ElMessage.success("成长体系策略已保存");
    cfgDialogVisible.value = false;
    await contextBarRef.value?.reloadConfig();
  } catch (err: any) {
    ElMessage.error(err?.message || "保存失败");
  }
};
</script>

<template>
  <div class="p-4">
    <AppContextBar ref="contextBarRef" v-model="currentAppId" @change="handleAppChange">
      <template #actions>
        <el-button :icon="MagicStick" type="success" plain @click="openBlueprintDialog">一键蓝图</el-button>
        <el-button :icon="CopyDocument" @click="openCloneDialog">克隆配置</el-button>
        <el-button :icon="Download" @click="handleExport">导出JSON</el-button>
        <el-button :icon="Upload" @click="importDialogVisible = true">导入JSON</el-button>
        <el-button @click="openConfigDialog">总策略设置</el-button>
        <el-button :icon="Refresh" @click="fetchFeatures">刷新</el-button>
        <el-button type="primary" :icon="Plus" @click="openCreate">新建能力</el-button>
      </template>
    </AppContextBar>

    <el-card shadow="never">
      <el-table :data="features" v-loading="loading" border stripe>
        <el-table-column prop="sort_order" label="排序" width="70" align="center" />
        <el-table-column prop="feature_name" label="能力名称" min-width="150">
          <template #default="{ row }">
            <div class="font-bold text-gray-800">{{ row.feature_name }}</div>
            <div class="text-xs text-gray-400 font-mono">{{ row.feature_code }}</div>
          </template>
        </el-table-column>
        <el-table-column prop="category" label="分类" width="100" align="center" />
        <el-table-column prop="feature_type" label="类型" width="120" align="center">
          <template #default="{ row }">
            <el-tag size="small" effect="plain">{{ row.feature_type }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="默认策略" width="180" align="center">
          <template #default="{ row }">
            <el-tag :type="row.default_enabled ? 'success' : 'info'" size="small">
              {{ row.default_enabled ? "默认开启" : "默认锁定" }}
            </el-tag>
            <span v-if="row.default_quota_limit === -1" class="ml-2 text-xs text-emerald-600 font-bold">不限</span>
            <span v-else-if="row.default_quota_limit !== null && row.default_quota_limit !== undefined" class="ml-2 text-xs text-gray-600">
              {{ row.default_quota_limit }}/{{ row.default_quota_period }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="upgrade_hint_template" label="升级引导文案" min-width="200" show-overflow-tooltip />
        <el-table-column prop="is_active" label="状态" width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="row.is_active ? 'primary' : 'danger'" size="small">{{ row.is_active ? "启用" : "停用" }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="140" fixed="right" align="center">
          <template #default="{ row }">
            <el-button link type="primary" :icon="Edit" @click="openEdit(row)">编辑</el-button>
            <el-button link type="danger" :icon="Delete" @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 能力编辑弹窗 -->
    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑应用能力' : '新建应用能力'" width="620px">
      <el-form label-width="120px">
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="能力编码" required>
              <el-input v-model="form.feature_code" :disabled="isEdit" placeholder="如 daily_article_read" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="能力名称" required>
              <el-input v-model="form.feature_name" placeholder="如 每日文章阅读" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="分类">
              <el-select v-model="form.category" class="w-full">
                <el-option label="内容访问" value="content" />
                <el-option label="核心能力" value="capability" />
                <el-option label="配额额度" value="quota" />
                <el-option label="界面权益" value="ui" />
                <el-option label="媒体下载" value="media" />
                <el-option label="API调用" value="api" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="类型">
              <el-select v-model="form.feature_type" class="w-full">
                <el-option label="开关型能力" value="boolean" />
                <el-option label="配额计数型" value="quota" />
                <el-option label="档位参数型" value="tier" />
                <el-option label="单资源解锁型" value="resource_unlock" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="默认开启">
              <el-switch v-model="form.default_enabled" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="配额周期">
              <el-select v-model="form.default_quota_period" class="w-full">
                <el-option label="无周期" value="none" />
                <el-option label="每日重置" value="daily" />
                <el-option label="每周重置" value="weekly" />
                <el-option label="每月重置" value="monthly" />
                <el-option label="终身累计" value="lifetime" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="默认配额上限">
          <div class="flex items-center gap-3 w-full">
            <el-checkbox v-model="form.unlimited_quota">不限量 (-1)</el-checkbox>
            <el-input-number v-if="!form.unlimited_quota" v-model="form.default_quota_limit" :min="0" />
          </div>
        </el-form-item>
        <el-form-item label="升级引导文案">
          <el-input v-model="form.upgrade_hint_template" placeholder="未解锁或超限时返回给前端的提示文案" />
        </el-form-item>
        <el-form-item label="能力说明">
          <el-input v-model="form.description" type="textarea" :rows="2" />
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="8"><el-form-item label="排序"><el-input-number v-model="form.sort_order" :min="0" /></el-form-item></el-col>
          <el-col :span="8"><el-form-item label="启用"><el-switch v-model="form.is_active" /></el-form-item></el-col>
          <el-col :span="8"><el-form-item label="成员可见"><el-switch v-model="form.is_visible_to_member" /></el-form-item></el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>

    <!-- 蓝图选择弹窗 -->
    <el-dialog v-model="bpDialogVisible" title="一键应用行业蓝图" width="760px">
      <div v-loading="bpLoading" class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <el-card v-for="bp in blueprints" :key="bp.blueprint_code" shadow="hover">
          <div class="font-bold text-base mb-1">{{ bp.name }}</div>
          <div class="text-xs text-gray-500 mb-3">{{ bp.description }}</div>
          <div class="flex flex-wrap gap-1 mb-3">
            <el-tag size="small">能力 {{ bp.counts.features }}</el-tag>
            <el-tag size="small" type="success">等级 {{ bp.counts.levels }}</el-tag>
            <el-tag size="small" type="warning">成就 {{ bp.counts.achievements }}</el-tag>
            <el-tag size="small" type="danger">VIP {{ bp.counts.vip_tags }}</el-tag>
          </div>
          <el-button type="primary" size="small" @click="handleApplyBlueprint(bp)">应用此蓝图</el-button>
        </el-card>
      </div>
    </el-dialog>

    <!-- 克隆配置弹窗 -->
    <el-dialog v-model="cloneDialogVisible" title="从同租户其他应用克隆配置" width="460px">
      <el-form label-width="100px">
        <el-form-item label="来源应用">
          <el-select v-model="sourceAppId" placeholder="选择要复制的源应用" class="w-full">
            <el-option v-for="a in otherApps" :key="a.id" :label="`${a.name} (${a.code})`" :value="a.id" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="cloneDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="cloning" @click="handleClone">开始克隆</el-button>
      </template>
    </el-dialog>

    <!-- 导入JSON弹窗 -->
    <el-dialog v-model="importDialogVisible" title="导入成长权益 JSON 配置" width="640px">
      <el-input v-model="importJsonText" type="textarea" :rows="12" placeholder="粘贴导出的 JSON 配置内容..." class="font-mono" />
      <template #footer>
        <el-button @click="importDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="importing" @click="handleImport">确认导入</el-button>
      </template>
    </el-dialog>

    <!-- 总策略弹窗 -->
    <el-dialog v-model="cfgDialogVisible" title="应用成长体系总策略" width="520px">
      <el-form label-width="150px">
        <el-form-item label="业务时区"><el-input v-model="cfgForm.timezone" placeholder="Asia/Shanghai" /></el-form-item>
        <el-form-item label="等级计算依据">
          <el-select v-model="cfgForm.level_calc_mode" class="w-full">
            <el-option label="累计总积分" value="total_points" />
            <el-option label="当前可用积分" value="available_points" />
            <el-option label="仅手动调整" value="manual_only" />
          </el-select>
        </el-form-item>
        <el-form-item label="允许自动降级"><el-switch v-model="cfgForm.allow_auto_downgrade" /></el-form-item>
        <el-form-item label="兼容旧版租户VIP">
          <el-switch v-model="cfgForm.accept_tenant_vip_tags" />
          <span class="ml-2 text-xs text-gray-400">默认关闭，严格按应用隔离VIP</span>
        </el-form-item>
        <el-form-item label="积分默认过期天数">
          <el-input-number v-model="cfgForm.points_expire_days" :min="1" placeholder="留空永不过期" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="cfgDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="saveConfig">保存策略</el-button>
      </template>
    </el-dialog>
  </div>
</template>

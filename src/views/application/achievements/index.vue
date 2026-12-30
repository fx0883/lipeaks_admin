<script lang="ts" setup>
import { ref, reactive } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { Plus, Edit, Delete, Refresh } from "@element-plus/icons-vue";
import AppContextBar from "@/components/Growth/AppContextBar.vue";
import BadgeIconPicker from "@/components/Growth/BadgeIconPicker.vue";
import {
  getAppAchievements,
  createAppAchievement,
  updateAppAchievement,
  deleteAppAchievement,
  getAppFeatures
} from "@/api/modules/points";
import type {
  AppAchievementDefinition,
  AppFeatureDefinition,
  AchievementEntitlementGrantItem
} from "@/types/points";
import { getMediaUrl } from "@/utils/media";

const currentAppId = ref<number | undefined>();
const loading = ref(false);
const achievements = ref<AppAchievementDefinition[]>([]);
const features = ref<AppFeatureDefinition[]>([]);

const dialogVisible = ref(false);
const isEdit = ref(false);
const saving = ref(false);
const form = reactive({
  id: 0,
  code: "",
  name: "",
  description: "",
  icon: "",
  badge_color: "#F59E0B",
  category: "onboarding" as AppAchievementDefinition["category"],
  rule_type: "event_count" as AppAchievementDefinition["rule_type"],
  trigger_event_type: "",
  target_value: 1,
  is_repeatable: false,
  max_completions: 1,
  reward_points: 20,
  entitlement_grants_json: [] as AchievementEntitlementGrantItem[],
  is_hidden: false,
  is_active: true,
  sort_order: 0
});

const fetchAll = async () => {
  if (!currentAppId.value) return;
  loading.value = true;
  try {
    const [aRes, fRes]: any[] = await Promise.all([
      getAppAchievements({ application: currentAppId.value, page_size: 100 }),
      getAppFeatures({ application: currentAppId.value, page_size: 200 })
    ]);
    achievements.value = aRes?.data?.results || aRes?.data || [];
    features.value = fRes?.data?.results || fRes?.data || [];
  } catch (err: any) {
    ElMessage.error(err?.message || "加载成就列表失败");
  } finally {
    loading.value = false;
  }
};

const handleAppChange = (appId: number | undefined) => {
  currentAppId.value = appId;
  fetchAll();
};

const openCreate = () => {
  isEdit.value = false;
  Object.assign(form, {
    id: 0,
    code: "",
    name: "",
    description: "",
    icon: "",
    badge_color: "#F59E0B",
    category: "onboarding",
    rule_type: "event_count",
    trigger_event_type: "",
    target_value: 1,
    is_repeatable: false,
    max_completions: 1,
    reward_points: 20,
    entitlement_grants_json: [],
    is_hidden: false,
    is_active: true,
    sort_order: achievements.value.length + 1
  });
  dialogVisible.value = true;
};

const openEdit = (row: AppAchievementDefinition) => {
  isEdit.value = true;
  Object.assign(form, {
    id: row.id || 0,
    code: row.code,
    name: row.name,
    description: row.description || "",
    icon: row.icon || "",
    badge_color: row.badge_color || "#F59E0B",
    category: row.category,
    rule_type: row.rule_type,
    trigger_event_type: row.trigger_event_type || "",
    target_value: row.target_value,
    is_repeatable: row.is_repeatable,
    max_completions: row.max_completions,
    reward_points: row.reward_points,
    entitlement_grants_json: JSON.parse(JSON.stringify(row.entitlement_grants_json || [])),
    is_hidden: row.is_hidden,
    is_active: row.is_active,
    sort_order: row.sort_order
  });
  dialogVisible.value = true;
};

const addRewardGrant = () => {
  form.entitlement_grants_json.push({
    feature_code: features.value[0]?.feature_code || "",
    grant_mode: "enable",
    duration_days: 7
  });
};

const handleSave = async () => {
  if (!currentAppId.value || !form.code.trim() || !form.name.trim()) {
    ElMessage.warning("请填写成就编码和名称");
    return;
  }
  saving.value = true;
  try {
    const payload: Partial<AppAchievementDefinition> = {
      application: currentAppId.value,
      code: form.code.trim(),
      name: form.name.trim(),
      description: form.description,
      icon: form.icon,
      badge_color: form.badge_color,
      category: form.category,
      rule_type: form.rule_type,
      trigger_event_type: form.trigger_event_type,
      target_value: form.target_value,
      is_repeatable: form.is_repeatable,
      max_completions: form.is_repeatable ? form.max_completions : 1,
      reward_points: form.reward_points,
      entitlement_grants_json: form.entitlement_grants_json.filter(g => g.feature_code),
      is_hidden: form.is_hidden,
      is_active: form.is_active,
      sort_order: form.sort_order
    };
    if (isEdit.value) {
      await updateAppAchievement(form.id, payload);
      ElMessage.success("成就规则已更新");
    } else {
      await createAppAchievement(payload);
      ElMessage.success("成就规则已创建");
    }
    dialogVisible.value = false;
    fetchAll();
  } catch (err: any) {
    ElMessage.error(err?.message || "保存失败");
  } finally {
    saving.value = false;
  }
};

const handleDelete = async (row: AppAchievementDefinition) => {
  if (!row.id) return;
  await ElMessageBox.confirm(`确认删除成就「${row.name}」吗？`, "删除确认", { type: "warning" });
  try {
    await deleteAppAchievement(row.id);
    ElMessage.success("已删除");
    fetchAll();
  } catch (err: any) {
    ElMessage.error(err?.message || "删除失败（已有成员解锁记录的成就受 PROTECT 保护）");
  }
};
</script>

<template>
  <div class="p-4">
    <AppContextBar v-model="currentAppId" @change="handleAppChange">
      <template #actions>
        <el-button :icon="Refresh" @click="fetchAll">刷新</el-button>
        <el-button type="primary" :icon="Plus" @click="openCreate">新建成就规则</el-button>
      </template>
    </AppContextBar>

    <el-card shadow="never">
      <el-table :data="achievements" v-loading="loading" border stripe>
        <el-table-column label="徽章" width="76" align="center">
          <template #default="{ row }">
            <img v-if="row.icon_url || row.icon" :src="getMediaUrl(row.icon_url || row.icon)" class="w-9 h-9 object-contain mx-auto" />
            <span v-else class="inline-block w-7 h-7 rounded-full" :style="{ backgroundColor: row.badge_color }" />
          </template>
        </el-table-column>
        <el-table-column label="成就名称" min-width="170">
          <template #default="{ row }">
            <div class="font-bold">{{ row.name }}</div>
            <div class="text-xs text-gray-400 font-mono">{{ row.code }}</div>
          </template>
        </el-table-column>
        <el-table-column label="判定条件" min-width="200">
          <template #default="{ row }">
            <el-tag size="small" effect="plain">{{ row.rule_type }}</el-tag>
            <span v-if="row.trigger_event_type" class="ml-1 text-xs font-mono text-gray-500">{{ row.trigger_event_type }}</span>
            <span class="ml-2 text-xs font-bold text-blue-600">目标: {{ row.target_value }}</span>
          </template>
        </el-table-column>
        <el-table-column label="奖励" min-width="200">
          <template #default="{ row }">
            <el-tag v-if="row.reward_points" type="warning" size="small" class="mr-1">+{{ row.reward_points }} 分</el-tag>
            <el-tag v-for="(g, i) in row.entitlement_grants_json || []" :key="i" type="success" size="small" class="mr-1">
              {{ g.feature_code }}{{ g.duration_days ? `(${g.duration_days}天)` : "(永久)" }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="is_active" label="状态" width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="row.is_active ? 'primary' : 'info'" size="small">{{ row.is_active ? "启用" : "停用" }}</el-tag>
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

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑成就规则' : '新建成就规则'" width="min(720px, 94vw)">
      <el-form label-width="120px">
        <el-row :gutter="16">
          <el-col :span="12"><el-form-item label="成就编码" required><el-input v-model="form.code" :disabled="isEdit" placeholder="如 FIRST_READ" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="成就名称" required><el-input v-model="form.name" placeholder="如 开卷有益" /></el-form-item></el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="8">
            <el-form-item label="分类">
              <el-select v-model="form.category" class="w-full">
                <el-option label="入门启程" value="onboarding" />
                <el-option label="坚持习惯" value="habit" />
                <el-option label="精进成就" value="mastery" />
                <el-option label="创作贡献" value="creation" />
                <el-option label="互动传播" value="social" />
                <el-option label="特殊" value="special" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="规则类型">
              <el-select v-model="form.rule_type" class="w-full">
                <el-option label="事件累计次数" value="event_count" />
                <el-option label="事件去重目标数" value="event_distinct_target" />
                <el-option label="连续签到天数" value="streak_days" />
                <el-option label="累计总积分" value="total_points" />
                <el-option label="达到等级序号" value="level_reached" />
                <el-option label="仅手动颁发" value="manual" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8"><el-form-item label="目标值"><el-input-number v-model="form.target_value" :min="1" class="w-full" /></el-form-item></el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12"><el-form-item label="触发事件名"><el-input v-model="form.trigger_event_type" placeholder="如 article_read_complete / checkin" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="奖励积分"><el-input-number v-model="form.reward_points" :min="0" class="w-full" /></el-form-item></el-col>
        </el-row>
        <el-form-item label="奖励权益">
          <div class="w-full border rounded p-3 bg-gray-50">
            <div v-for="(g, i) in form.entitlement_grants_json" :key="i" class="flex items-center gap-2 mb-2">
              <el-select v-model="g.feature_code" placeholder="选择能力" class="w-44">
                <el-option v-for="f in features" :key="f.feature_code" :label="`${f.feature_name}`" :value="f.feature_code" />
              </el-select>
              <el-select v-model="g.grant_mode" class="w-32">
                <el-option label="开启能力" value="enable" />
                <el-option label="额外配额" value="quota_bonus" />
                <el-option label="覆盖配额" value="quota_override" />
              </el-select>
              <el-input-number v-model="g.duration_days" :min="1" placeholder="天(空永久)" class="w-28" />
              <el-button link type="danger" @click="form.entitlement_grants_json.splice(i, 1)">删除</el-button>
            </div>
            <el-button size="small" :icon="Plus" @click="addRewardGrant">添加解锁权益奖励</el-button>
          </div>
        </el-form-item>
        <el-form-item label="徽章图标"><BadgeIconPicker v-model="form.icon" /></el-form-item>
        <el-form-item label="描述"><el-input v-model="form.description" type="textarea" :rows="2" /></el-form-item>
        <el-row :gutter="16">
          <el-col :span="8"><el-form-item label="主题色"><el-color-picker v-model="form.badge_color" /></el-form-item></el-col>
          <el-col :span="8"><el-form-item label="隐藏成就"><el-switch v-model="form.is_hidden" /></el-form-item></el-col>
          <el-col :span="8"><el-form-item label="启用"><el-switch v-model="form.is_active" /></el-form-item></el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

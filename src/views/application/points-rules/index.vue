<script lang="ts" setup>
import { ref, reactive } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { Plus, Edit, Delete, Refresh } from "@element-plus/icons-vue";
import AppContextBar from "@/components/Growth/AppContextBar.vue";
import {
  getAppPointsRules,
  createAppPointsRule,
  updateAppPointsRule,
  deleteAppPointsRule
} from "@/api/modules/points";
import type { AppPointsRule } from "@/types/points";

const currentAppId = ref<number | undefined>();
const loading = ref(false);
const rules = ref<AppPointsRule[]>([]);
const dialogVisible = ref(false);
const isEdit = ref(false);
const saving = ref(false);

const form = reactive({
  id: 0,
  rule_code: "",
  name: "",
  event_type: "",
  points_delta: 10,
  apply_multiplier: true,
  max_times_per_day: 5 as number | null,
  max_times_total: null as number | null,
  daily_points_cap: 100 as number | null,
  dedup_by_target: false,
  min_level_order: null as number | null,
  priority: 100,
  is_active: true
});

const fetchRules = async () => {
  if (!currentAppId.value) return;
  loading.value = true;
  try {
    const res: any = await getAppPointsRules({ application: currentAppId.value, page_size: 100 });
    rules.value = res?.data?.results || res?.data || [];
  } catch (err: any) {
    ElMessage.error(err?.message || "获取行为积分规则失败");
  } finally {
    loading.value = false;
  }
};

const handleAppChange = (appId: number | undefined) => {
  currentAppId.value = appId;
  fetchRules();
};

const openCreate = () => {
  isEdit.value = false;
  Object.assign(form, {
    id: 0,
    rule_code: "",
    name: "",
    event_type: "",
    points_delta: 10,
    apply_multiplier: true,
    max_times_per_day: 5,
    max_times_total: null,
    daily_points_cap: 100,
    dedup_by_target: false,
    min_level_order: null,
    priority: 100,
    is_active: true
  });
  dialogVisible.value = true;
};

const openEdit = (row: AppPointsRule) => {
  isEdit.value = true;
  Object.assign(form, {
    id: row.id || 0,
    rule_code: row.rule_code,
    name: row.name,
    event_type: row.event_type,
    points_delta: row.points_delta,
    apply_multiplier: row.apply_multiplier,
    max_times_per_day: row.max_times_per_day ?? null,
    max_times_total: row.max_times_total ?? null,
    daily_points_cap: row.daily_points_cap ?? null,
    dedup_by_target: row.dedup_by_target,
    min_level_order: row.min_level_order ?? null,
    priority: row.priority,
    is_active: row.is_active
  });
  dialogVisible.value = true;
};

const handleSave = async () => {
  if (!currentAppId.value || !form.rule_code.trim() || !form.name.trim() || !form.event_type.trim()) {
    ElMessage.warning("请填写规则编码、名称与监听事件类型");
    return;
  }
  saving.value = true;
  try {
    const payload: Partial<AppPointsRule> = { ...form, application: currentAppId.value };
    if (isEdit.value) {
      await updateAppPointsRule(form.id, payload);
      ElMessage.success("规则已更新");
    } else {
      await createAppPointsRule(payload);
      ElMessage.success("规则已创建");
    }
    dialogVisible.value = false;
    fetchRules();
  } catch (err: any) {
    ElMessage.error(err?.message || "保存失败");
  } finally {
    saving.value = false;
  }
};

const handleDelete = async (row: AppPointsRule) => {
  if (!row.id) return;
  await ElMessageBox.confirm(`确认删除积分规则「${row.name}」吗？`, "删除确认", { type: "warning" });
  await deleteAppPointsRule(row.id);
  ElMessage.success("已删除");
  fetchRules();
};
</script>

<template>
  <div class="p-4">
    <AppContextBar v-model="currentAppId" @change="handleAppChange">
      <template #actions>
        <el-button :icon="Refresh" @click="fetchRules">刷新</el-button>
        <el-button type="primary" :icon="Plus" @click="openCreate">新建积分规则</el-button>
      </template>
    </AppContextBar>

    <el-card shadow="never">
      <el-table :data="rules" v-loading="loading" border stripe>
        <el-table-column prop="priority" label="优先级" width="80" align="center" />
        <el-table-column label="规则名称" min-width="170">
          <template #default="{ row }">
            <div class="font-bold">{{ row.name }}</div>
            <div class="text-xs text-gray-400 font-mono">{{ row.rule_code }}</div>
          </template>
        </el-table-column>
        <el-table-column prop="event_type" label="监听事件" min-width="160">
          <template #default="{ row }"><code class="text-xs bg-gray-100 dark:bg-[var(--el-fill-color)] px-1.5 py-0.5 rounded">{{ row.event_type }}</code></template>
        </el-table-column>
        <el-table-column label="单次积分" width="110" align="center">
          <template #default="{ row }">
            <span class="font-bold" :class="row.points_delta >= 0 ? 'text-emerald-600' : 'text-red-500'">
              {{ row.points_delta >= 0 ? `+${row.points_delta}` : row.points_delta }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="防刷限额" min-width="180">
          <template #default="{ row }">
            <div class="text-xs text-gray-600 dark:text-[var(--el-text-color-regular)] space-y-0.5">
              <div>日次: {{ row.max_times_per_day ?? "不限" }} / 日分上限: {{ row.daily_points_cap ?? "不限" }}</div>
              <div>同目标去重: {{ row.dedup_by_target ? "是" : "否" }} | 叠加倍率: {{ row.apply_multiplier ? "是" : "否" }}</div>
            </div>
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

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑行为积分规则' : '新建行为积分规则'" width="600px">
      <el-form label-width="130px">
        <el-row :gutter="16">
          <el-col :span="12"><el-form-item label="规则编码" required><el-input v-model="form.rule_code" :disabled="isEdit" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="规则名称" required><el-input v-model="form.name" /></el-form-item></el-col>
        </el-row>
        <el-form-item label="监听事件类型" required><el-input v-model="form.event_type" placeholder="如 article_read_complete" /></el-form-item>
        <el-row :gutter="16">
          <el-col :span="12"><el-form-item label="单次积分变动"><el-input-number v-model="form.points_delta" class="w-full" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="优先级(越小越先)"><el-input-number v-model="form.priority" class="w-full" /></el-form-item></el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12"><el-form-item label="每日最多次数"><el-input-number v-model="form.max_times_per_day" :min="1" class="w-full" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="每日积分上限"><el-input-number v-model="form.daily_points_cap" :min="1" class="w-full" /></el-form-item></el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12"><el-form-item label="累计最多次数"><el-input-number v-model="form.max_times_total" :min="1" class="w-full" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="最低等级序号"><el-input-number v-model="form.min_level_order" :min="1" class="w-full" /></el-form-item></el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="8"><el-form-item label="叠加倍率"><el-switch v-model="form.apply_multiplier" /></el-form-item></el-col>
          <el-col :span="8"><el-form-item label="同目标去重"><el-switch v-model="form.dedup_by_target" /></el-form-item></el-col>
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

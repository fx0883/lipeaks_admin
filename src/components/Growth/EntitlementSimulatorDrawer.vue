<script setup lang="ts">
import { ref, watch, computed } from "vue";
import { ElMessage } from "element-plus";
import {
  getApplicationPointsLevels,
  getAppVipTags,
  simulateEntitlements
} from "@/api/modules/points";
import type {
  ApplicationUserLevel,
  UserTypeTag,
  EffectiveEntitlementSnapshot
} from "@/types/points";

const props = defineProps<{
  visible: boolean;
  applicationId?: number;
}>();

const emit = defineEmits<{
  (e: "update:visible", val: boolean): void;
}>();

const loading = ref(false);
const levels = ref<ApplicationUserLevel[]>([]);
const vipTags = ref<UserTypeTag[]>([]);
const selectedLevelId = ref<number | null>(null);
const selectedVipIds = ref<number[]>([]);
const result = ref<EffectiveEntitlementSnapshot | null>(null);

const featureRows = computed(() => {
  if (!result.value?.features) return [];
  return Object.values(result.value.features);
});

const loadOptions = async () => {
  if (!props.applicationId) return;
  const [lvlRes, vipRes]: any[] = await Promise.all([
    getApplicationPointsLevels({ application: props.applicationId, page_size: 100 }),
    getAppVipTags({ application: props.applicationId, page_size: 100 })
  ]);
  levels.value = lvlRes?.data?.results || lvlRes?.data || [];
  vipTags.value = vipRes?.data?.results || vipRes?.data || [];
  if (levels.value.length > 0 && !selectedLevelId.value) {
    selectedLevelId.value = levels.value[0].id;
  }
};

const runSimulation = async () => {
  if (!props.applicationId) return;
  loading.value = true;
  try {
    const res: any = await simulateEntitlements({
      application: props.applicationId,
      level_id: selectedLevelId.value,
      vip_tag_ids: selectedVipIds.value
    });
    result.value = res?.data || null;
  } catch (err: any) {
    ElMessage.error(err?.message || "权益模拟计算失败");
  } finally {
    loading.value = false;
  }
};

watch(
  () => props.visible,
  async val => {
    if (val && props.applicationId) {
      selectedVipIds.value = [];
      result.value = null;
      await loadOptions();
      await runSimulation();
    }
  }
);
</script>

<template>
  <el-drawer
    :model-value="props.visible"
    title="权益效果模拟器（只读演练）"
    size="640px"
    @update:model-value="emit('update:visible', $event)"
  >
    <el-form label-width="110px" class="mb-4">
      <el-form-item label="模拟等级">
        <el-select v-model="selectedLevelId" clearable placeholder="默认等级" class="w-full">
          <el-option
            v-for="lvl in levels"
            :key="lvl.id"
            :label="`Lv.${lvl.level_order} ${lvl.level_name} (${lvl.min_points}分)`"
            :value="lvl.id"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="叠加应用 VIP">
        <el-select
          v-model="selectedVipIds"
          multiple
          clearable
          placeholder="可选叠加本应用 VIP/身份标签"
          class="w-full"
        >
          <el-option
            v-for="t in vipTags"
            :key="t.id"
            :label="`${t.tag_name} (${t.tag_code})`"
            :value="t.id"
          />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" :loading="loading" @click="runSimulation">运行模拟计算</el-button>
      </el-form-item>
    </el-form>

    <el-table :data="featureRows" v-loading="loading" border stripe size="small">
      <el-table-column prop="feature_name" label="能力名称" min-width="130">
        <template #default="{ row }">
          <div class="font-medium">{{ row.feature_name }}</div>
          <div class="text-[11px] text-gray-400 font-mono">{{ row.feature_code }}</div>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="80" align="center">
        <template #default="{ row }">
          <el-tag :type="row.is_enabled ? 'success' : 'info'" size="small">
            {{ row.is_enabled ? "开启" : "关闭" }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="配额" width="120" align="center">
        <template #default="{ row }">
          <span v-if="row.quota_limit === -1" class="text-emerald-600 font-bold">不限量</span>
          <span v-else-if="row.quota_limit !== null && row.quota_limit !== undefined">
            {{ row.quota_limit }} / {{ row.quota_period || "none" }}
          </span>
          <span v-else class="text-gray-400">-</span>
        </template>
      </el-table-column>
      <el-table-column label="生效来源链路" min-width="170">
        <template #default="{ row }">
          <div class="flex flex-wrap gap-1">
            <el-tag v-for="(s, idx) in row.sources" :key="idx" size="small" effect="plain">
              {{ s }}
            </el-tag>
          </div>
        </template>
      </el-table-column>
    </el-table>
  </el-drawer>
</template>

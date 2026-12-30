<script setup lang="ts">
import { ref, onMounted, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ElMessage } from "element-plus";
import { getApplicationList } from "@/api/modules/application";
import { getAppGrowthConfigByApp, updateAppGrowthConfig } from "@/api/modules/points";
import type { Application } from "@/types/application";
import type { AppGrowthConfig } from "@/types/points";

const props = withDefaults(
  defineProps<{
    modelValue?: number;
    showConfigToggle?: boolean;
    hint?: string;
  }>(),
  {
    showConfigToggle: true,
    hint: "所有能力、等级、VIP 标签、成就与积分规则均按当前应用完全隔离"
  }
);

const emit = defineEmits<{
  (e: "update:modelValue", value: number | undefined): void;
  (e: "change", appId: number | undefined, config: AppGrowthConfig | null): void;
  (e: "config-updated", config: AppGrowthConfig): void;
}>();

const route = useRoute();
const router = useRouter();
const appLoading = ref(false);
const configLoading = ref(false);
const applicationList = ref<Application[]>([]);
const selectedAppId = ref<number | undefined>(props.modelValue);
const growthConfig = ref<AppGrowthConfig | null>(null);

const fetchApplications = async () => {
  appLoading.value = true;
  try {
    const res: any = await getApplicationList({ page_size: 100 });
    const list = res?.data?.results || res?.data || [];
    applicationList.value = Array.isArray(list) ? list : [];

    const qId = Number(route.query.application_id);
    if (qId && applicationList.value.some(a => a.id === qId)) {
      selectedAppId.value = qId;
    } else if (props.modelValue && applicationList.value.some(a => a.id === props.modelValue)) {
      selectedAppId.value = props.modelValue;
    } else if (applicationList.value.length > 0 && !selectedAppId.value) {
      selectedAppId.value = applicationList.value[0].id;
    }
    emit("update:modelValue", selectedAppId.value);
    await loadConfig(selectedAppId.value);
    emit("change", selectedAppId.value, growthConfig.value);
  } catch (err: any) {
    ElMessage.error(err?.message || "获取应用列表失败");
  } finally {
    appLoading.value = false;
  }
};

const loadConfig = async (appId?: number) => {
  if (!appId || !props.showConfigToggle) {
    growthConfig.value = null;
    return;
  }
  configLoading.value = true;
  try {
    const res: any = await getAppGrowthConfigByApp(appId);
    growthConfig.value = res?.data || null;
  } catch {
    growthConfig.value = null;
  } finally {
    configLoading.value = false;
  }
};

const handleAppChange = async (val: number) => {
  selectedAppId.value = val;
  emit("update:modelValue", val);
  router.replace({ query: { ...route.query, application_id: String(val) } });
  await loadConfig(val);
  emit("change", val, growthConfig.value);
};

const handleToggleEnabled = async (val: boolean | string | number) => {
  if (!growthConfig.value?.id) return;
  configLoading.value = true;
  try {
    const res: any = await updateAppGrowthConfig(growthConfig.value.id, {
      is_growth_enabled: Boolean(val)
    });
    growthConfig.value = res?.data || { ...growthConfig.value, is_growth_enabled: Boolean(val) };
    ElMessage.success(val ? "已启用该应用成长与权益体系" : "已暂停该应用成长权益强校验");
    if (growthConfig.value) emit("config-updated", growthConfig.value);
  } catch (err: any) {
    ElMessage.error(err?.message || "更新总开关失败");
  } finally {
    configLoading.value = false;
  }
};

watch(
  () => props.modelValue,
  val => {
    if (val && val !== selectedAppId.value) {
      selectedAppId.value = val;
      loadConfig(val);
    }
  }
);

defineExpose({
  applicationList,
  growthConfig,
  reloadConfig: () => loadConfig(selectedAppId.value)
});

onMounted(fetchApplications);
</script>

<template>
  <el-card shadow="never" class="mb-4">
    <div class="flex flex-wrap justify-between items-center gap-4">
      <div class="flex flex-wrap items-center gap-3">
        <span class="font-bold text-gray-700 whitespace-nowrap">当前应用：</span>
        <el-select
          v-model="selectedAppId"
          placeholder="请选择应用"
          filterable
          class="w-64"
          :loading="appLoading"
          @change="handleAppChange"
        >
          <el-option
            v-for="app in applicationList"
            :key="app.id"
            :label="`${app.name} (${app.code})`"
            :value="app.id"
          />
        </el-select>

        <template v-if="showConfigToggle && growthConfig">
          <el-tag :type="growthConfig.is_growth_enabled ? 'success' : 'info'" size="small">
            {{ growthConfig.is_growth_enabled ? "成长体系已启用" : "未启用(兼容放行)" }}
          </el-tag>
          <el-switch
            :model-value="growthConfig.is_growth_enabled"
            :loading="configLoading"
            inline-prompt
            active-text="开"
            inactive-text="关"
            @change="handleToggleEnabled"
          />
          <el-tag v-if="growthConfig.blueprint_code" size="small" effect="plain">
            蓝图: {{ growthConfig.blueprint_code }}
          </el-tag>
          <span class="text-xs text-gray-400">时区: {{ growthConfig.timezone }}</span>
        </template>

        <span v-else-if="hint" class="text-xs text-gray-400">{{ hint }}</span>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <slot name="actions" />
      </div>
    </div>
  </el-card>
</template>

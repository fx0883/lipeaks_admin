<script setup lang="ts">
import { ref, onMounted } from "vue";
import { ElMessage } from "element-plus";
import { Picture, UploadFilled } from "@element-plus/icons-vue";
import { getPresetLevelIcons, uploadLevelIcon } from "@/api/modules/points";
import { getMediaUrl } from "@/utils/media";

const props = defineProps<{
  modelValue?: string;
}>();

const emit = defineEmits<{
  (e: "update:modelValue", val: string): void;
}>();

interface PresetIcon {
  filename: string;
  name: string;
  relative_path: string;
  url: string;
}

const iconTab = ref<"preset" | "upload">("preset");
const presetIcons = ref<PresetIcon[]>([]);
const uploadLoading = ref(false);

const fetchPresetIcons = async () => {
  try {
    const res: any = await getPresetLevelIcons();
    const raw = res?.data;
    presetIcons.value = Array.isArray(raw) ? raw : Array.isArray(res) ? res : [];
  } catch {
    presetIcons.value = [];
  }
};

const handleCustomUpload = async (options: any) => {
  const file: File = options.file;
  const lower = (file.name || "").toLowerCase();
  if (lower.endsWith(".svg")) {
    ElMessage.error("出于安全考虑，禁止上传 SVG 格式图标，请使用 PNG/JPG/WEBP");
    return;
  }
  if (file.size > 2 * 1024 * 1024) {
    ElMessage.error("图标文件大小不能超过 2MB");
    return;
  }
  uploadLoading.value = true;
  try {
    const fd = new FormData();
    fd.append("file", file);
    const res: any = await uploadLevelIcon(fd);
    const data = res?.data?.data || res?.data || res;
    const path = data?.path || "";
    if (path) {
      emit("update:modelValue", path);
      ElMessage.success("图标上传成功");
    } else {
      ElMessage.error(data?.error || "上传失败");
    }
  } catch (err: any) {
    ElMessage.error(err?.message || "上传失败");
  } finally {
    uploadLoading.value = false;
  }
};

onMounted(fetchPresetIcons);
</script>

<template>
  <div class="w-full border rounded-lg p-3 bg-gray-50/50">
    <div class="flex items-center gap-3 mb-3 pb-2 border-b">
      <div class="w-10 h-10 rounded border bg-white flex items-center justify-center overflow-hidden p-1">
        <img v-if="props.modelValue" :src="getMediaUrl(props.modelValue)" class="w-full h-full object-contain" />
        <el-icon v-else class="text-gray-300"><Picture /></el-icon>
      </div>
      <span class="text-xs text-gray-500 truncate flex-1">{{ props.modelValue || "未选择图标" }}</span>
      <el-button v-if="props.modelValue" link type="danger" size="small" @click="emit('update:modelValue', '')">
        清除
      </el-button>
    </div>

    <el-radio-group v-model="iconTab" size="small" class="mb-2">
      <el-radio-button value="preset">预置勋章</el-radio-button>
      <el-radio-button value="upload">上传图标</el-radio-button>
    </el-radio-group>

    <div v-if="iconTab === 'preset'" class="grid grid-cols-6 gap-2">
      <div
        v-for="item in presetIcons"
        :key="item.filename"
        class="border rounded p-1.5 bg-white flex flex-col items-center cursor-pointer hover:shadow"
        :class="{ 'border-blue-500 ring-2 ring-blue-100': props.modelValue === item.relative_path }"
        @click="emit('update:modelValue', item.relative_path)"
      >
        <img :src="getMediaUrl(item.url || item.relative_path)" class="w-9 h-9 object-contain" />
        <span class="text-[11px] text-gray-600 truncate w-full text-center mt-0.5">{{ item.name }}</span>
      </div>
    </div>

    <el-upload
      v-else
      drag
      action=""
      :http-request="handleCustomUpload"
      :show-file-list="false"
      accept=".png,.jpg,.jpeg,.webp"
      :disabled="uploadLoading"
    >
      <el-icon class="el-icon--upload"><UploadFilled /></el-icon>
      <div class="el-upload__text text-xs">拖拽或点击上传 PNG / JPG / WEBP（≤2MB，禁用 SVG）</div>
    </el-upload>
  </div>
</template>

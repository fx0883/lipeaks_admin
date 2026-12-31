<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { ElMessage, ElMessageBox } from "element-plus";
import {
  deleteAdminStratagem,
  generateStratagemPdfs,
  generateStratagemTts,
  listAdminStratagems,
  publishAdminStratagem,
  unpublishAdminStratagem,
  validateAdminStratagem,
  type AdminStratagem
} from "@/api/modules/moyun";

defineOptions({ name: "MoyunStratagems" });

const router = useRouter();
const loading = ref(false);
const rows = ref<AdminStratagem[]>([]);
const filterSet = ref<number | undefined>(undefined);
const filterStatus = ref<string>("");
const filterEngine = ref<string>("");
const keyword = ref<string>("");

const ENGINE_OPTIONS = [
  "CAMOUFLAGE_ROUTE",
  "CLUE_DEDUCTION",
  "NODE_ATTRACTION",
  "CAUSAL_GRAPH_CUT",
  "INFLUENCE_REVERSAL",
  "PSYCH_BLUFF_METER",
  "TIMING_WINDOW_FLOW"
];

async function fetchList() {
  loading.value = true;
  try {
    const res = await listAdminStratagems({
      set: filterSet.value,
      status: filterStatus.value || undefined,
      engine: filterEngine.value || undefined,
      q: keyword.value || undefined
    });
    rows.value = res.data?.results ?? [];
  } finally {
    loading.value = false;
  }
}

function goEdit(row?: AdminStratagem) {
  router.push({
    path: "/moyun/stratagems/editor",
    query: row ? { id: row.id } : {}
  });
}

async function onValidate(row: AdminStratagem) {
  const res = await validateAdminStratagem(row.id);
  if (res.data?.valid) {
    ElMessage.success(`#${row.stratagem_number} ${row.title_hans} 9项校验全部通过`);
  } else {
    await ElMessageBox.alert(
      (res.data?.errors ?? []).join("\n"),
      `发布前校验未通过（#${row.stratagem_number}）`,
      { type: "warning" }
    );
  }
}

async function onGenerateTts(row: AdminStratagem) {
  await generateStratagemTts(row.id);
  ElMessage.success("双速双编码 TTS 已生成");
  await fetchList();
}

async function onGeneratePdfs(row: AdminStratagem) {
  await generateStratagemPdfs(row.id);
  ElMessage.success("4 版学习单与字帖 PDF 已生成");
  await fetchList();
}

async function onPublish(row: AdminStratagem) {
  await publishAdminStratagem(row.id);
  ElMessage.success("已发布上线");
  await fetchList();
}

async function onUnpublish(row: AdminStratagem) {
  const { value } = await ElMessageBox.prompt("请输入下线原因（展示于 410 页面）：", "下线计策", {
    confirmButtonText: "确认下线",
    cancelButtonText: "取消",
    inputValidator: v => Boolean(v && v.trim()) || "原因必填"
  });
  await unpublishAdminStratagem(row.id, value.trim());
  ElMessage.success("已下线并返回 410");
  await fetchList();
}

async function onDelete(row: AdminStratagem) {
  await ElMessageBox.confirm(`确认删除草稿「${row.title_hans}」？`, "删除确认", {
    type: "warning"
  });
  await deleteAdminStratagem(row.id);
  ElMessage.success("已删除草稿");
  await fetchList();
}

onMounted(() => {
  void fetchList();
});
</script>

<template>
  <div class="p-4">
    <el-card shadow="never">
      <div class="flex flex-wrap gap-2 items-center justify-between mb-4">
        <div class="flex flex-wrap gap-2 items-center">
          <el-select v-model="filterSet" clearable placeholder="全部套别" style="width: 130px">
            <el-option v-for="i in 6" :key="i" :label="`第 ${i} 套`" :value="i" />
          </el-select>
          <el-select v-model="filterStatus" clearable placeholder="全部状态" style="width: 130px">
            <el-option label="草稿" value="draft" />
            <el-option label="已发布" value="published" />
            <el-option label="已下线" value="unpublished" />
          </el-select>
          <el-select v-model="filterEngine" clearable placeholder="游戏引擎" style="width: 190px">
            <el-option v-for="e in ENGINE_OPTIONS" :key="e" :label="e" :value="e" />
          </el-select>
          <el-input v-model="keyword" clearable placeholder="搜索计名 / slug" style="width: 180px" @keyup.enter="fetchList" />
          <el-button type="primary" @click="fetchList">查询</el-button>
        </div>
        <el-button type="success" @click="goEdit()">新增计策</el-button>
      </div>

      <el-table v-loading="loading" :data="rows" border stripe>
        <el-table-column prop="stratagem_number" label="#" width="60" />
        <el-table-column prop="set_index" label="套别" width="70" />
        <el-table-column prop="title_hans" label="简体计名" width="120" />
        <el-table-column prop="slug" label="Slug" min-width="160" />
        <el-table-column prop="game_engine_id" label="微游戏引擎" width="180" />
        <el-table-column label="伦理分级" width="130">
          <template #default="{ row }">
            <el-tag :type="row.ethics_tier === 'high_reframing' ? 'warning' : row.ethics_tier === 'defensive_focus' ? 'info' : 'success'" size="small">
              {{ row.ethics_tier }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="row.status === 'published' ? 'success' : row.status === 'unpublished' ? 'danger' : 'info'" size="small">
              {{ row.status }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="380" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="goEdit(row)">编辑</el-button>
            <el-button link @click="onValidate(row)">校验</el-button>
            <el-button link @click="onGenerateTts(row)">TTS</el-button>
            <el-button link @click="onGeneratePdfs(row)">PDF</el-button>
            <el-button v-if="row.status !== 'published'" link type="success" @click="onPublish(row)">发布</el-button>
            <el-button v-else link type="warning" @click="onUnpublish(row)">下线</el-button>
            <el-button v-if="row.status === 'draft'" link type="danger" @click="onDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>
  </div>
</template>

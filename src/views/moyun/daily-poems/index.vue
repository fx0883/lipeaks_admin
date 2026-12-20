<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import {
  createDailyPoem,
  listDailyPoems,
  publishDailyPoem,
  unpublishDailyPoem
} from "@/api/modules/moyun";

defineOptions({ name: "MoyunDailyPoems" });
const rows = ref<any[]>([]);
const dialog = ref(false);
const form = reactive({
  display_date: "",
  poem_title_hans: "",
  poem_title_hant: "",
  poem_title_en: "",
  linesHansText: "",
  linesHantText: "",
  micro_note_en: ""
});

async function load() {
  const res = await listDailyPoems({ page_size: 100 });
  rows.value = res.data.results || [];
}

async function onCreate() {
  await createDailyPoem({
    display_date: form.display_date,
    poem_title_hans: form.poem_title_hans,
    poem_title_hant: form.poem_title_hant,
    poem_title_en: form.poem_title_en,
    lines_hans: form.linesHansText.split("\n").filter(Boolean),
    lines_hant: form.linesHantText.split("\n").filter(Boolean),
    micro_note_en: form.micro_note_en
  });
  dialog.value = false;
  ElMessage.success("诗签草稿已创建");
  await load();
}

async function onUnpublish(row: any) {
  try {
    const { value } = await ElMessageBox.prompt("请输入下架原因", "下架每日诗签", {
      inputValidator: v =>
        v && v.trim().length > 0 ? true : "下架原因不能为空"
    });
    await unpublishDailyPoem(row.id, value.trim());
    ElMessage.success("已下架");
    await load();
  } catch (err) {
    if (err === "cancel" || err === "close") return;
    throw err;
  }
}

onMounted(load);
</script>

<template>
  <el-card shadow="never">
    <template #header>
      <div class="flex justify-between items-center">
        <span>每日诗签排期（未来日期将在 UTC+1 天前自动对 C 端隐藏）</span>
        <el-button type="primary" @click="dialog = true">新增诗签</el-button>
      </div>
    </template>
    <el-table :data="rows" stripe>
      <el-table-column prop="display_date" label="日期" width="130" />
      <el-table-column prop="poem_title_hans" label="标题(简)" min-width="140" />
      <el-table-column prop="poem_title_en" label="English" min-width="160" />
      <el-table-column prop="status" label="状态" width="110" />
      <el-table-column label="操作" width="200">
        <template #default="{ row }">
          <el-button
            v-if="row.status !== 'published'"
            link
            type="success"
            @click="publishDailyPoem(row.id).then(load)"
          >
            发布
          </el-button>
          <el-button
            v-if="row.status === 'published'"
            link
            type="warning"
            @click="onUnpublish(row)"
          >
            下架
          </el-button>
        </template>
      </el-table-column>
    </el-table>
    <el-dialog v-model="dialog" title="新增每日诗签" width="520px">
      <el-form label-width="110px">
        <el-form-item label="展示日期">
          <el-date-picker v-model="form.display_date" value-format="YYYY-MM-DD" />
        </el-form-item>
        <el-form-item label="标题(简/繁/英)">
          <el-input v-model="form.poem_title_hans" placeholder="简" />
          <el-input v-model="form.poem_title_hant" placeholder="繁" />
          <el-input v-model="form.poem_title_en" placeholder="EN" />
        </el-form-item>
        <el-form-item label="诗句(简,换行)">
          <el-input v-model="form.linesHansText" type="textarea" :rows="3" />
        </el-form-item>
        <el-form-item label="诗句(繁,换行)">
          <el-input v-model="form.linesHantText" type="textarea" :rows="3" />
        </el-form-item>
        <el-form-item label="英文微赏析">
          <el-input v-model="form.micro_note_en" type="textarea" :rows="2" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button type="primary" @click="onCreate">创建草稿</el-button>
      </template>
    </el-dialog>
  </el-card>
</template>

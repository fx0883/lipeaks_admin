<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import {
  createDailyPoem,
  deleteDailyPoem,
  listDailyPoems,
  listMoyunWorks,
  publishDailyPoem,
  unpublishDailyPoem,
  updateDailyPoem,
  type ReadingWork,
  type TranslationsJson
} from "@/api/modules/moyun";
import TranslationsJsonEditor, {
  type TranslationFieldSpec
} from "@/views/moyun/components/TranslationsJsonEditor.vue";

const dailyPoemTranslationFields: TranslationFieldSpec[] = [
  { key: "title", label: "诗签标题" },
  { key: "micro_note", label: "微赏析", type: "textarea", rows: 3 }
];

defineOptions({ name: "MoyunDailyPoems" });
const rows = ref<any[]>([]);
const works = ref<ReadingWork[]>([]);
const page = ref(1);
const pageSize = ref(20);
const total = ref(0);
const dialog = ref(false);
const editingId = ref<string | null>(null);
const form = reactive({
  display_date: "",
  poem_title_hans: "",
  poem_title_hant: "",
  poem_title_en: "",
  author_hans: "",
  author_hant: "",
  author_en: "",
  dynasty_hans: "",
  dynasty_hant: "",
  dynasty_en: "",
  linesHansText: "",
  linesHantText: "",
  micro_note_en: "",
  linked_work: null as string | null,
  translations_json: {} as TranslationsJson
});

const selectedWork = computed(() =>
  works.value.find(w => w.id === form.linked_work)
);

async function load() {
  const [res, wRes] = await Promise.all([
    listDailyPoems({ page: page.value, page_size: pageSize.value }),
    listMoyunWorks({ page_size: 100 })
  ]);
  rows.value = res.data.results || [];
  total.value = res.data.pagination?.count ?? res.data.count ?? 0;
  works.value = wRes.data.results || [];
}

function openNew() {
  editingId.value = null;
  Object.assign(form, {
    display_date: "",
    poem_title_hans: "",
    poem_title_hant: "",
    poem_title_en: "",
    author_hans: "",
    author_hant: "",
    author_en: "",
    dynasty_hans: "",
    dynasty_hant: "",
    dynasty_en: "",
    linesHansText: "",
    linesHantText: "",
    micro_note_en: "",
    linked_work: null,
    translations_json: {}
  });
  dialog.value = true;
}

function openEdit(row: any) {
  editingId.value = row.id;
  Object.assign(form, {
    display_date: row.display_date || "",
    poem_title_hans: row.poem_title_hans || "",
    poem_title_hant: row.poem_title_hant || "",
    poem_title_en: row.poem_title_en || "",
    author_hans: row.author_hans || "",
    author_hant: row.author_hant || "",
    author_en: row.author_en || "",
    dynasty_hans: row.dynasty_hans || "",
    dynasty_hant: row.dynasty_hant || "",
    dynasty_en: row.dynasty_en || "",
    linesHansText: (row.lines_hans || []).join("\n"),
    linesHantText: (row.lines_hant || []).join("\n"),
    micro_note_en: row.micro_note_en || "",
    linked_work: row.linked_work || null,
    translations_json: row.translations_json || {}
  });
  dialog.value = true;
}

async function onSave() {
  const payload = {
    display_date: form.display_date,
    poem_title_hans: form.poem_title_hans,
    poem_title_hant: form.poem_title_hant,
    poem_title_en: form.poem_title_en,
    author_hans: form.author_hans,
    author_hant: form.author_hant,
    author_en: form.author_en,
    dynasty_hans: form.dynasty_hans,
    dynasty_hant: form.dynasty_hant,
    dynasty_en: form.dynasty_en,
    lines_hans: form.linesHansText.split("\n").filter(Boolean),
    lines_hant: form.linesHantText.split("\n").filter(Boolean),
    micro_note_en: form.micro_note_en,
    linked_work: form.linked_work || null,
    translations_json: form.translations_json || {}
  };
  if (editingId.value) await updateDailyPoem(editingId.value, payload);
  else await createDailyPoem(payload);
  dialog.value = false;
  ElMessage.success(editingId.value ? "诗签已更新" : "诗签草稿已创建");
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

async function onDelete(row: any) {
  try {
    await ElMessageBox.confirm(`确认删除草稿「${row.poem_title_hans}」？`, "删除草稿");
    await deleteDailyPoem(row.id);
    ElMessage.success("已删除草稿");
    await load();
  } catch (err) {
    if (err === "cancel" || err === "close") return;
    throw err;
  }
}

const publishingId = ref<string | null>(null);
async function onPublish(row: any) {
  if (publishingId.value) return;
  try {
    await ElMessageBox.confirm(`确认发布每日诗签（${row.display_date}）？`, "发布确认", {
      type: "warning",
      confirmButtonText: "确认发布",
      cancelButtonText: "取消"
    });
  } catch {
    return;
  }
  publishingId.value = row.id;
  try {
    await publishDailyPoem(row.id);
    ElMessage.success("每日诗签已发布");
    await load();
  } catch (err: any) {
    ElMessage.error(err?.message || "发布失败，请稍后重试");
  } finally {
    publishingId.value = null;
  }
}

onMounted(load);
</script>

<template>
  <el-card shadow="never">
    <template #header>
      <div class="flex justify-between items-center">
        <span>每日诗签排期（未来日期将在 UTC+1 天前自动对 C 端隐藏）</span>
        <el-button type="primary" @click="openNew">新增诗签</el-button>
      </div>
    </template>
    <el-table :data="rows" stripe>
      <el-table-column prop="display_date" label="日期" width="130" />
      <el-table-column prop="poem_title_hans" label="标题(简)" min-width="140" />
      <el-table-column prop="poem_title_en" label="English" min-width="160" />
      <el-table-column prop="status" label="状态" width="110" />
      <el-table-column label="操作" width="240">
        <template #default="{ row }">
          <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
          <el-button
            v-if="row.status !== 'published'"
            link
            type="success"
            @click="onPublish(row)"
            :loading="publishingId === row.id"
            :disabled="publishingId !== null && publishingId !== row.id"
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
          <el-button
            v-if="row.status === 'draft'"
            link
            type="danger"
            @click="onDelete(row)"
          >
            删除
          </el-button>
        </template>
      </el-table-column>
    </el-table>
    <div class="mt-4 flex justify-end">
      <el-pagination
        v-model:current-page="page"
        v-model:page-size="pageSize"
        :total="total"
        :page-sizes="[20, 50, 100]"
        layout="total, sizes, prev, pager, next"
        @change="load"
      />
    </div>
    <el-dialog v-model="dialog" :title="editingId ? '编辑每日诗签' : '新增每日诗签'" width="min(580px, 94vw)">
      <el-form label-width="120px">
        <el-form-item label="展示日期">
          <el-date-picker v-model="form.display_date" value-format="YYYY-MM-DD" />
        </el-form-item>
        <el-form-item label="关联精读作品">
          <el-select
            v-model="form.linked_work"
            clearable
            filterable
            placeholder="可选，未发布作品前台将自动降级"
            style="width: 100%"
          >
            <el-option
              v-for="w in works"
              :key="w.id"
              :label="`${w.title_hans} (${w.status})`"
              :value="w.id"
            />
          </el-select>
          <el-alert
            v-if="selectedWork && selectedWork.status !== 'published'"
            type="warning"
            :closable="false"
            title="注意：所选作品当前非 published 状态，C 端接口将不会输出跳转链接。"
            class="mt-2"
          />
        </el-form-item>
        <el-form-item label="标题(简/繁/英)">
          <el-input v-model="form.poem_title_hans" placeholder="简" />
          <el-input v-model="form.poem_title_hant" placeholder="繁" />
          <el-input v-model="form.poem_title_en" placeholder="EN" />
        </el-form-item>
        <el-form-item label="作者(简/繁/英)">
          <el-input v-model="form.author_hans" placeholder="简" />
          <el-input v-model="form.author_hant" placeholder="繁" />
          <el-input v-model="form.author_en" placeholder="EN" />
        </el-form-item>
        <el-form-item label="朝代(简/繁/英)">
          <el-input v-model="form.dynasty_hans" placeholder="简" />
          <el-input v-model="form.dynasty_hant" placeholder="繁" />
          <el-input v-model="form.dynasty_en" placeholder="EN" />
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
        <el-divider>多语言译文（i18n）</el-divider>
        <TranslationsJsonEditor
          v-model="form.translations_json"
          :fields="dailyPoemTranslationFields"
        />
      </el-form>
      <template #footer>
        <el-button type="primary" @click="onSave">保存</el-button>
      </template>
    </el-dialog>
  </el-card>
</template>

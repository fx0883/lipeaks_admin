<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import {
  createMoyunHanzi,
  deleteMoyunHanzi,
  exportZhuyinSnapshot,
  listMoyunHanzi,
  listZhuyinLexicon,
  publishMoyunHanzi,
  saveZhuyinEntry,
  unpublishMoyunHanzi,
  updateMoyunHanzi,
  type TranslationsJson
} from "@/api/modules/moyun";
import TranslationsJsonEditor, {
  type TranslationFieldSpec
} from "@/views/moyun/components/TranslationsJsonEditor.vue";

const hanziTranslationFields: TranslationFieldSpec[] = [
  { key: "summary", label: "字义摘要", type: "textarea", rows: 2 },
  { key: "cultural_note", label: "文化注记", type: "textarea", rows: 3 },
  { key: "stroke_note", label: "笔顺提示", type: "textarea", rows: 2 }
];

defineOptions({ name: "MoyunHanzi" });
const tab = ref("hanzi");
const hanziRows = ref<any[]>([]);
const hanziPage = ref(1);
const hanziPageSize = ref(20);
const hanziTotal = ref(0);
const zhuyinRows = ref<any[]>([]);
const zhuyinPage = ref(1);
const zhuyinPageSize = ref(20);
const zhuyinTotal = ref(0);
const drawerOpen = ref(false);
const editingId = ref<string | null>(null);
const form = reactive({
  codepoint_hex: "",
  char_hans: "",
  char_hant: "",
  primary_pinyin: "",
  primary_zhuyin: "",
  stroke_available: true,
  summary_en: "",
  meaningsText: "{}",
  componentsText: "{}",
  etymologyText: '{"verified": true}',
  translations_json: {} as TranslationsJson
});
const zyForm = reactive({
  id: null as string | null,
  char: "",
  primary_zhuyin: "",
  is_verified: true
});

function parseJsonField(
  label: string,
  raw: string
): { ok: true; value: any } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch (err) {
    ElMessage.error(
      `「${label}」JSON 格式错误：${err instanceof Error ? err.message : String(err)}`
    );
    return { ok: false };
  }
}

async function loadHanzi() {
  const h = await listMoyunHanzi({
    page: hanziPage.value,
    page_size: hanziPageSize.value
  });
  hanziRows.value = h.data.results || [];
  hanziTotal.value = h.data.pagination?.count ?? h.data.count ?? 0;
}

async function loadZhuyin() {
  const z = await listZhuyinLexicon({
    page: zhuyinPage.value,
    page_size: zhuyinPageSize.value
  });
  zhuyinRows.value = z.data.results || [];
  zhuyinTotal.value = z.data.pagination?.count ?? z.data.count ?? 0;
}

async function load() {
  await Promise.all([loadHanzi(), loadZhuyin()]);
}

function openCreate() {
  editingId.value = null;
  Object.assign(form, {
    codepoint_hex: "",
    char_hans: "",
    char_hant: "",
    primary_pinyin: "",
    primary_zhuyin: "",
    stroke_available: true,
    summary_en: "",
    meaningsText: "{}",
    componentsText: "{}",
    etymologyText: '{"verified": true}',
    translations_json: {}
  });
  drawerOpen.value = true;
}

function openEdit(row: any) {
  editingId.value = row.id;
  Object.assign(form, {
    codepoint_hex: row.codepoint_hex,
    char_hans: row.char_hans,
    char_hant: row.char_hant,
    primary_pinyin: row.primary_pinyin,
    primary_zhuyin: row.primary_zhuyin,
    stroke_available: row.stroke_available,
    summary_en: row.summary_en,
    meaningsText: JSON.stringify(row.ancient_modern_meanings_json || {}),
    componentsText: JSON.stringify(row.components_json || {}),
    etymologyText: JSON.stringify(row.etymology_json || {}),
    translations_json: row.translations_json || {}
  });
  drawerOpen.value = true;
}

async function saveHanzi() {
  const meanings = parseJsonField("古今词义 JSON", form.meaningsText);
  if (!meanings.ok) return;
  const components = parseJsonField("部件拆解 JSON", form.componentsText);
  if (!components.ok) return;
  const etymology = parseJsonField("字源 JSON", form.etymologyText);
  if (!etymology.ok) return;

  const payload = {
    codepoint_hex: form.codepoint_hex,
    char_hans: form.char_hans,
    char_hant: form.char_hant,
    primary_pinyin: form.primary_pinyin,
    primary_zhuyin: form.primary_zhuyin,
    stroke_available: form.stroke_available,
    summary_en: form.summary_en,
    ancient_modern_meanings_json: meanings.value,
    components_json: components.value,
    etymology_json: etymology.value,
    translations_json: form.translations_json || {}
  };
  if (editingId.value) await updateMoyunHanzi(editingId.value, payload);
  else await createMoyunHanzi(payload);
  drawerOpen.value = false;
  ElMessage.success("已保存");
  await loadHanzi();
}

async function onUnpublish(row: any) {
  try {
    const { value } = await ElMessageBox.prompt("请输入下架原因", "下架汉字专论", {
      inputValidator: v =>
        v && v.trim().length > 0 ? true : "下架原因不能为空"
    });
    await unpublishMoyunHanzi(row.id, value.trim());
    ElMessage.success("已下架");
    await loadHanzi();
  } catch (err) {
    if (err === "cancel" || err === "close") return;
    throw err;
  }
}

async function onDeleteHanzi(row: any) {
  try {
    await ElMessageBox.confirm(`确认删除草稿「${row.char_hans}」？`, "删除草稿");
    await deleteMoyunHanzi(row.id);
    ElMessage.success("已删除草稿");
    await loadHanzi();
  } catch (err) {
    if (err === "cancel" || err === "close") return;
    throw err;
  }
}

function editZhuyin(row: any) {
  Object.assign(zyForm, {
    id: row.id,
    char: row.char,
    primary_zhuyin: row.primary_zhuyin,
    is_verified: Boolean(row.is_verified)
  });
}

function resetZhuyin() {
  Object.assign(zyForm, {
    id: null,
    char: "",
    primary_zhuyin: "",
    is_verified: true
  });
}

async function saveZy() {
  await saveZhuyinEntry(zyForm.id, {
    char: zyForm.char,
    primary_zhuyin: zyForm.primary_zhuyin,
    is_verified: zyForm.is_verified
  });
  resetZhuyin();
  ElMessage.success("注音词条已保存");
  await loadZhuyin();
}

async function onExportSnapshot() {
  const res = await exportZhuyinSnapshot();
  ElMessage.success(`已导出快照 ${res.data.version}（${res.data.count} 字）`);
}

const publishingHanziId = ref<string | null>(null);
async function onPublishHanzi(row: any) {
  if (publishingHanziId.value) return;
  try {
    await ElMessageBox.confirm(`确认发布汉字条目「${row.char_hans || row.codepoint_hex}」？`, "发布确认", {
      type: "warning",
      confirmButtonText: "确认发布",
      cancelButtonText: "取消"
    });
  } catch {
    return;
  }
  publishingHanziId.value = row.id;
  try {
    await publishMoyunHanzi(row.id);
    ElMessage.success("汉字条目已发布");
    await loadHanzi();
  } catch (err: any) {
    ElMessage.error(err?.message || "发布失败，请稍后重试");
  } finally {
    publishingHanziId.value = null;
  }
}

onMounted(load);
</script>

<template>
  <el-card shadow="never">
    <el-tabs v-model="tab">
      <el-tab-pane label="汉字专论 (u[hex])" name="hanzi">
        <div class="mb-3 flex justify-end">
          <el-button type="primary" @click="openCreate">新增专论</el-button>
        </div>
        <el-table :data="hanziRows" stripe>
          <el-table-column prop="codepoint_hex" label="Codepoint" width="110" />
          <el-table-column prop="char_hans" label="简" width="70" />
          <el-table-column prop="char_hant" label="繁" width="70" />
          <el-table-column prop="primary_pinyin" label="拼音" width="100" />
          <el-table-column prop="primary_zhuyin" label="注音" width="100" />
          <el-table-column prop="stroke_available" label="笔顺" width="80" />
          <el-table-column prop="status" label="状态" width="110" />
          <el-table-column label="操作" width="240">
            <template #default="{ row }">
              <el-button link type="primary" @click="openEdit(row)">
                编辑
              </el-button>
              <el-button
                v-if="row.status !== 'published'"
                link
                type="success"
                @click="onPublishHanzi(row)"
                :loading="publishingHanziId === row.id"
                :disabled="publishingHanziId !== null && publishingHanziId !== row.id"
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
                @click="onDeleteHanzi(row)"
              >
                删除
              </el-button>
            </template>
          </el-table-column>
        </el-table>
        <div class="mt-4 flex justify-end">
          <el-pagination
            v-model:current-page="hanziPage"
            v-model:page-size="hanziPageSize"
            :total="hanziTotal"
            :page-sizes="[20, 50, 100]"
            layout="total, sizes, prev, pager, next"
            @change="loadHanzi"
          />
        </div>
      </el-tab-pane>
      <el-tab-pane label="M2 注音词典审计" name="zhuyin">
        <div class="mb-3 flex gap-2 items-center">
          <el-input v-model="zyForm.char" placeholder="汉字" style="width: 90px" />
          <el-input
            v-model="zyForm.primary_zhuyin"
            placeholder="如 ㄉㄠˋ"
            style="width: 140px"
          />
          <el-checkbox v-model="zyForm.is_verified">已人工核验</el-checkbox>
          <el-button type="primary" @click="saveZy">
            {{ zyForm.id ? "更新词条" : "新增词条" }}
          </el-button>
          <el-button v-if="zyForm.id" @click="resetZhuyin">取消编辑</el-button>
          <el-button @click="onExportSnapshot">导出版本快照</el-button>
        </div>
        <el-table :data="zhuyinRows" stripe>
          <el-table-column prop="char" label="汉字" width="90" />
          <el-table-column prop="primary_zhuyin" label="主注音" width="140" />
          <el-table-column prop="source_tag" label="来源" width="160" />
          <el-table-column prop="is_verified" label="已核验" width="100" />
          <el-table-column prop="lexicon_version" label="版本" width="120" />
          <el-table-column label="操作" width="100">
            <template #default="{ row }">
              <el-button link type="primary" @click="editZhuyin(row)">
                编辑
              </el-button>
            </template>
          </el-table-column>
        </el-table>
        <div class="mt-4 flex justify-end">
          <el-pagination
            v-model:current-page="zhuyinPage"
            v-model:page-size="zhuyinPageSize"
            :total="zhuyinTotal"
            :page-sizes="[20, 50, 100]"
            layout="total, sizes, prev, pager, next"
            @change="loadZhuyin"
          />
        </div>
      </el-tab-pane>
    </el-tabs>
    <el-drawer v-model="drawerOpen" title="编辑汉字专论" size="min(520px, 95vw)">
      <el-form label-width="110px">
        <el-form-item label="Hex Codepoint">
          <el-input v-model="form.codepoint_hex" />
        </el-form-item>
        <el-form-item label="简/繁">
          <el-input
            v-model="form.char_hans"
            style="width: 80px; margin-right: 8px"
          />
          <el-input v-model="form.char_hant" style="width: 80px" />
        </el-form-item>
        <el-form-item label="拼音/注音">
          <el-input
            v-model="form.primary_pinyin"
            style="width: 120px; margin-right: 8px"
          />
          <el-input v-model="form.primary_zhuyin" style="width: 120px" />
        </el-form-item>
        <el-form-item label="笔顺可用">
          <el-switch v-model="form.stroke_available" />
        </el-form-item>
        <el-form-item label="英文摘要">
          <el-input v-model="form.summary_en" />
        </el-form-item>
        <el-form-item label="古今词义 JSON">
          <el-input v-model="form.meaningsText" type="textarea" :rows="3" />
        </el-form-item>
        <el-form-item label="部件拆解 JSON">
          <el-input v-model="form.componentsText" type="textarea" :rows="3" />
        </el-form-item>
        <el-form-item label="字源 JSON">
          <el-input v-model="form.etymologyText" type="textarea" :rows="3" />
        </el-form-item>
        <el-divider>多语言译文（i18n）</el-divider>
        <div class="mb-4">
          <TranslationsJsonEditor
            v-model="form.translations_json"
            :fields="hanziTranslationFields"
          />
        </div>
        <el-button type="primary" @click="saveHanzi">保存</el-button>
      </el-form>
    </el-drawer>
  </el-card>
</template>

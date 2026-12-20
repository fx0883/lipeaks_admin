<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import {
  createMoyunHanzi,
  exportZhuyinSnapshot,
  listMoyunHanzi,
  listZhuyinLexicon,
  publishMoyunHanzi,
  saveZhuyinEntry,
  unpublishMoyunHanzi,
  updateMoyunHanzi
} from "@/api/modules/moyun";

defineOptions({ name: "MoyunHanzi" });
const tab = ref("hanzi");
const hanziRows = ref<any[]>([]);
const zhuyinRows = ref<any[]>([]);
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
  etymologyText: '{"verified": true}'
});
const zyForm = reactive({
  id: null as string | null,
  char: "",
  primary_zhuyin: "",
  is_verified: true
});

function parseJsonField(label: string, raw: string): { ok: true; value: any } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch (err) {
    ElMessage.error(`「${label}」JSON 格式错误：${err instanceof Error ? err.message : String(err)}`);
    return { ok: false };
  }
}

async function load() {
  const [h, z] = await Promise.all([
    listMoyunHanzi({ page_size: 100 }),
    listZhuyinLexicon({ page_size: 100 })
  ]);
  hanziRows.value = h.data.results || [];
  zhuyinRows.value = z.data.results || [];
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
    etymologyText: '{"verified": true}'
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
    etymologyText: JSON.stringify(row.etymology_json || {})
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
    etymology_json: etymology.value
  };
  if (editingId.value) await updateMoyunHanzi(editingId.value, payload);
  else await createMoyunHanzi(payload);
  drawerOpen.value = false;
  ElMessage.success("已保存");
  await load();
}

async function onUnpublish(row: any) {
  try {
    const { value } = await ElMessageBox.prompt("请输入下架原因", "下架汉字专论", {
      inputValidator: v =>
        v && v.trim().length > 0 ? true : "下架原因不能为空"
    });
    await unpublishMoyunHanzi(row.id, value.trim());
    ElMessage.success("已下架");
    await load();
  } catch (err) {
    if (err === "cancel" || err === "close") return;
    throw err;
  }
}

async function saveZy() {
  await saveZhuyinEntry(zyForm.id, {
    char: zyForm.char,
    primary_zhuyin: zyForm.primary_zhuyin,
    is_verified: zyForm.is_verified
  });
  Object.assign(zyForm, {
    id: null,
    char: "",
    primary_zhuyin: "",
    is_verified: true
  });
  ElMessage.success("注音词条已保存");
  await load();
}

async function onExportSnapshot() {
  const res = await exportZhuyinSnapshot();
  ElMessage.success(`已导出快照 ${res.data.version}（${res.data.count} 字）`);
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
          <el-table-column label="操作" width="220">
            <template #default="{ row }">
              <el-button link type="primary" @click="openEdit(row)">
                编辑
              </el-button>
              <el-button
                v-if="row.status !== 'published'"
                link
                type="success"
                @click="publishMoyunHanzi(row.id).then(load)"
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
      </el-tab-pane>
      <el-tab-pane label="M2 注音词典审计" name="zhuyin">
        <div class="mb-3 flex gap-2">
          <el-input v-model="zyForm.char" placeholder="汉字" style="width: 90px" />
          <el-input
            v-model="zyForm.primary_zhuyin"
            placeholder="如 ㄉㄠˋ"
            style="width: 140px"
          />
          <el-checkbox v-model="zyForm.is_verified">已人工核验</el-checkbox>
          <el-button type="primary" @click="saveZy">保存词条</el-button>
          <el-button @click="onExportSnapshot">导出版本快照</el-button>
        </div>
        <el-table :data="zhuyinRows" stripe>
          <el-table-column prop="char" label="汉字" width="90" />
          <el-table-column prop="primary_zhuyin" label="主注音" width="140" />
          <el-table-column prop="source_tag" label="来源" width="160" />
          <el-table-column prop="is_verified" label="已核验" width="100" />
          <el-table-column prop="lexicon_version" label="版本" width="120" />
        </el-table>
      </el-tab-pane>
    </el-tabs>
    <el-drawer v-model="drawerOpen" title="编辑汉字专论" size="520px">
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
        <el-button type="primary" @click="saveHanzi">保存</el-button>
      </el-form>
    </el-drawer>
  </el-card>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ElMessage } from "element-plus";
import {
  createAdminStratagem,
  getAdminStratagem,
  updateAdminStratagem,
  validateAdminStratagem,
  type AdminStratagem,
  type TranslationsJson
} from "@/api/modules/moyun";
import TranslationsJsonEditor, {
  type TranslationFieldSpec
} from "@/views/moyun/components/TranslationsJsonEditor.vue";

const stratagemTranslationFields: TranslationFieldSpec[] = [
  { key: "literal", label: "直译" },
  { key: "idiomatic", label: "意译" },
  { key: "summary", label: "简介", type: "textarea", rows: 3 },
  { key: "reframing_box", label: "伦理重塑提示", type: "textarea", rows: 3 },
  { key: "illustration_alt", label: "插图 Alt" }
];

defineOptions({ name: "MoyunStratagemsEditor" });

const route = useRoute();
const router = useRouter();
const stratagemId = computed(() => String(route.query.id || ""));
const activeTab = ref("basic");
const saving = ref(false);
const currentStatus = ref<"draft" | "published" | "unpublished">("draft");
const isPublishedLocked = computed(() => currentStatus.value === "published");

const form = reactive({
  set_index: 1,
  stratagem_number: 1,
  slug: "",
  difficulty_tier: 1,
  title_hans: "",
  title_hant: "",
  title_pinyin: "",
  title_zhuyin: "",
  literal_en: "",
  idiomatic_en: "",
  source_reliability: "primary_chronicle",
  ethics_tier: "standard",
  age_grade: "ages_9_14",
  summary_en: "",
  summary_zh: "",
  source_edition: "1941 Chengdu Ruiqinlou Edition (Public Domain)",
  illustration_url: "",
  illustration_alt_en: "",
  game_engine_id: "CAMOUFLAGE_ROUTE",
  translations_json: {} as TranslationsJson
});

const jsonFields = reactive({
  maxim_lines_json: "[]",
  commentary_lines_json: "[]",
  variant_notes_json: "[]",
  iching_hexagram_json: "null",
  historical_cases_json: "[]",
  reframing_json: "{}",
  counterplay_json: "{}",
  writing_chars_json: "[]",
  quiz_json: "[]",
  pronunciation_dict_json: "[]",
  game_config_json: "{}",
  nlc_1941_pages_json: "[]"
});

function assignRecord(r: AdminStratagem) {
  currentStatus.value = r.status;
  form.set_index = r.set_index;
  form.stratagem_number = r.stratagem_number;
  form.slug = r.slug;
  form.difficulty_tier = r.difficulty_tier;
  form.title_hans = r.title_hans;
  form.title_hant = r.title_hant;
  form.title_pinyin = r.title_pinyin;
  form.title_zhuyin = r.title_zhuyin;
  form.literal_en = r.literal_en;
  form.idiomatic_en = r.idiomatic_en;
  form.source_reliability = r.source_reliability;
  form.ethics_tier = r.ethics_tier;
  form.age_grade = r.age_grade;
  form.summary_en = r.summary_en;
  form.summary_zh = r.summary_zh;
  form.source_edition = r.source_edition;
  form.illustration_url = r.illustration_url;
  form.illustration_alt_en = r.illustration_alt_en;
  form.game_engine_id = r.game_engine_id;
  form.translations_json = r.translations_json || {};

  jsonFields.maxim_lines_json = JSON.stringify(r.maxim_lines_json ?? [], null, 2);
  jsonFields.commentary_lines_json = JSON.stringify(r.commentary_lines_json ?? [], null, 2);
  jsonFields.variant_notes_json = JSON.stringify(r.variant_notes_json ?? [], null, 2);
  jsonFields.iching_hexagram_json = JSON.stringify(r.iching_hexagram_json ?? null, null, 2);
  jsonFields.historical_cases_json = JSON.stringify(r.historical_cases_json ?? [], null, 2);
  jsonFields.reframing_json = JSON.stringify(r.reframing_json ?? {}, null, 2);
  jsonFields.counterplay_json = JSON.stringify(r.counterplay_json ?? {}, null, 2);
  jsonFields.writing_chars_json = JSON.stringify(r.writing_chars_json ?? [], null, 2);
  jsonFields.quiz_json = JSON.stringify(r.quiz_json ?? [], null, 2);
  jsonFields.pronunciation_dict_json = JSON.stringify(r.pronunciation_dict_json ?? [], null, 2);
  jsonFields.game_config_json = JSON.stringify(r.game_config_json ?? {}, null, 2);
  jsonFields.nlc_1941_pages_json = JSON.stringify(r.nlc_1941_pages_json ?? [], null, 2);
}

async function onSave() {
  saving.value = true;
  try {
    const payload: Record<string, unknown> = { ...form };
    for (const [k, raw] of Object.entries(jsonFields)) {
      payload[k] = JSON.parse(raw);
    }
    if (stratagemId.value) {
      const res = await updateAdminStratagem(stratagemId.value, payload as Partial<AdminStratagem>);
      assignRecord(res.data);
      ElMessage.success("保存成功");
    } else {
      const res = await createAdminStratagem(payload as Partial<AdminStratagem>);
      ElMessage.success("创建成功");
      await router.replace({ path: "/moyun/stratagems/editor", query: { id: res.data.id } });
    }
  } catch (err: any) {
    ElMessage.error(err?.message || "保存失败（请检查 JSON 格式或已发布锁定字段）");
  } finally {
    saving.value = false;
  }
}

async function onValidate() {
  if (!stratagemId.value) return;
  const res = await validateAdminStratagem(stratagemId.value);
  if (res.data.valid) ElMessage.success("9 项发布前校验全部通过");
  else ElMessage.warning(res.data.errors.join("；"));
}

onMounted(async () => {
  if (stratagemId.value) {
    const res = await getAdminStratagem(stratagemId.value);
    assignRecord(res.data);
  }
});
</script>

<template>
  <div class="p-4">
    <el-card shadow="never">
      <div class="flex items-center justify-between mb-3">
        <div class="flex items-center gap-2">
          <el-button @click="router.push('/moyun/stratagems')">返回列表</el-button>
          <span class="font-bold">三十六计编辑器</span>
          <el-tag v-if="isPublishedLocked" type="warning">已发布：结构字段已锁定（修改须先下线，否则返回 409）</el-tag>
        </div>
        <div class="flex gap-2">
          <el-button v-if="stratagemId" @click="onValidate">9 项校验</el-button>
          <el-button type="primary" :loading="saving" @click="onSave">保存</el-button>
        </div>
      </div>

      <el-tabs v-model="activeTab">
        <el-tab-pane label="1. 基础与 1941 溯源" name="basic">
          <el-form label-width="140px" class="max-w-3xl">
            <el-form-item label="套别 (1..6)"><el-input-number v-model="form.set_index" :min="1" :max="6" :disabled="isPublishedLocked" /></el-form-item>
            <el-form-item label="计序号 (1..36)"><el-input-number v-model="form.stratagem_number" :min="1" :max="36" :disabled="isPublishedLocked" /></el-form-item>
            <el-form-item label="Slug"><el-input v-model="form.slug" :disabled="isPublishedLocked" /></el-form-item>
            <el-form-item label="简体计名"><el-input v-model="form.title_hans" /></el-form-item>
            <el-form-item label="繁体计名"><el-input v-model="form.title_hant" /></el-form-item>
            <el-form-item label="拼音"><el-input v-model="form.title_pinyin" /></el-form-item>
            <el-form-item label="注音"><el-input v-model="form.title_zhuyin" /></el-form-item>
            <el-form-item label="英文直译"><el-input v-model="form.literal_en" /></el-form-item>
            <el-form-item label="英文意译"><el-input v-model="form.idiomatic_en" /></el-form-item>
            <el-form-item label="史源分级">
              <el-select v-model="form.source_reliability">
                <el-option label="primary_chronicle" value="primary_chronicle" />
                <el-option label="romance_noted" value="romance_noted" />
                <el-option label="disputed_noted" value="disputed_noted" />
              </el-select>
            </el-form-item>
            <el-form-item label="伦理分级">
              <el-select v-model="form.ethics_tier">
                <el-option label="standard" value="standard" />
                <el-option label="defensive_focus" value="defensive_focus" />
                <el-option label="high_reframing" value="high_reframing" />
              </el-select>
            </el-form-item>
            <el-form-item label="分龄">
              <el-select v-model="form.age_grade">
                <el-option label="ages_9_14" value="ages_9_14" />
                <el-option label="adult_classical" value="adult_classical" />
              </el-select>
            </el-form-item>
            <el-form-item label="1941 页码溯源 JSON"><el-input v-model="jsonFields.nlc_1941_pages_json" type="textarea" :rows="6" /></el-form-item>
          </el-form>
        </el-tab-pane>

        <el-tab-pane label="2. 正语与按语标注" name="text">
          <p class="text-xs text-gray-500 mb-2">已发布时正语、按语与多音词典受锁保护。</p>
          <el-form label-width="140px">
            <el-form-item label="正语 JSON"><el-input v-model="jsonFields.maxim_lines_json" type="textarea" :rows="10" :disabled="isPublishedLocked" /></el-form-item>
            <el-form-item label="按语 JSON"><el-input v-model="jsonFields.commentary_lines_json" type="textarea" :rows="10" :disabled="isPublishedLocked" /></el-form-item>
            <el-form-item label="TTS 多音覆写 JSON"><el-input v-model="jsonFields.pronunciation_dict_json" type="textarea" :rows="4" :disabled="isPublishedLocked" /></el-form-item>
          </el-form>
        </el-tab-pane>

        <el-tab-pane label="3. 异文与易经卦象" name="variants">
          <el-form label-width="140px">
            <el-form-item label="异文台账 JSON"><el-input v-model="jsonFields.variant_notes_json" type="textarea" :rows="8" /></el-form-item>
            <el-form-item label="周易卦象 JSON (可 null)"><el-input v-model="jsonFields.iching_hexagram_json" type="textarea" :rows="8" /></el-form-item>
          </el-form>
        </el-tab-pane>

        <el-tab-pane label="4. 史实战例与伦理重塑" name="reframing">
          <el-form label-width="140px">
            <el-form-item label="史实战例 JSON"><el-input v-model="jsonFields.historical_cases_json" type="textarea" :rows="10" /></el-form-item>
            <el-form-item label="伦理重塑 JSON"><el-input v-model="jsonFields.reframing_json" type="textarea" :rows="8" /></el-form-item>
            <el-form-item label="反制边界 JSON"><el-input v-model="jsonFields.counterplay_json" type="textarea" :rows="8" /></el-form-item>
          </el-form>
        </el-tab-pane>

        <el-tab-pane label="5. 描红字与 5 步测验" name="pedagogy">
          <el-form label-width="140px">
            <el-form-item label="描红字 (5~6字) JSON"><el-input v-model="jsonFields.writing_chars_json" type="textarea" :rows="8" /></el-form-item>
            <el-form-item label="5 步测验 JSON"><el-input v-model="jsonFields.quiz_json" type="textarea" :rows="12" /></el-form-item>
          </el-form>
        </el-tab-pane>

        <el-tab-pane label="6. 游戏 JSON 与插图" name="game">
          <el-form label-width="140px">
            <el-form-item label="游戏引擎"><el-input v-model="form.game_engine_id" :disabled="isPublishedLocked" /></el-form-item>
            <el-form-item label="game_config_json"><el-input v-model="jsonFields.game_config_json" type="textarea" :rows="16" :disabled="isPublishedLocked" /></el-form-item>
            <el-form-item label="插图站内路径"><el-input v-model="form.illustration_url" /></el-form-item>
            <el-form-item label="插图 Alt (EN)"><el-input v-model="form.illustration_alt_en" /></el-form-item>
          </el-form>
        </el-tab-pane>

        <el-tab-pane label="7. 多语言译文 (i18n)" name="i18n">
          <TranslationsJsonEditor
            v-model="form.translations_json"
            :fields="stratagemTranslationFields"
          />
        </el-tab-pane>
      </el-tabs>
    </el-card>
  </div>
</template>

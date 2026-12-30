<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { ElMessage, ElMessageBox } from "element-plus";
import {
  deleteCourseLesson,
  listCourseLessons,
  listCourseLevels,
  listPinyinClips,
  publishCourseLesson,
  regeneratePinyinClipTts,
  unpublishCourseLesson,
  updatePinyinClip,
  type CourseLesson,
  type CourseLevel,
  type PinyinAudioClip
} from "@/api/modules/moyun";
import { getMediaOrigin } from "@/utils/http/config";

defineOptions({ name: "MoyunCourseLessons" });
const router = useRouter();

const activeTab = ref<"lessons" | "pinyin">("lessons");

// Lessons tab state
const loading = ref(false);
const rows = ref<CourseLesson[]>([]);
const levels = ref<CourseLevel[]>([]);
const levelFilter = ref("");
const statusFilter = ref("");
const page = ref(1);
const pageSize = ref(20);
const total = ref(0);

// Pinyin tab state
const pyLoading = ref(false);
const pyRows = ref<PinyinAudioClip[]>([]);
const pyCategory = ref("");
const pyPage = ref(1);
const pyPageSize = ref(50);
const pyTotal = ref(0);
const pyRegenId = ref<string | null>(null);
const pyVoice = ref("Chinese (Mandarin)_News_Anchor");
const pyPlayingUrl = ref("");

const mediaOrigin = computed(() => getMediaOrigin());

function pinyinAudioUrl(clip: PinyinAudioClip): string {
  if (!clip.audio_path) return "";
  return `${mediaOrigin.value}/media/${clip.audio_path.replace(/^\/+/, "")}`;
}

async function loadLevels() {
  const res = await listCourseLevels({ page_size: 100 });
  levels.value = res.data.results || [];
}

async function loadLessons() {
  loading.value = true;
  try {
    const res = await listCourseLessons({
      level_slug: levelFilter.value || undefined,
      status: statusFilter.value || undefined,
      page: page.value,
      page_size: pageSize.value
    });
    rows.value = res.data.results || [];
    total.value = res.data.pagination?.count ?? res.data.count ?? 0;
  } finally {
    loading.value = false;
  }
}

async function loadPinyin() {
  pyLoading.value = true;
  try {
    const res = await listPinyinClips({
      category: pyCategory.value || undefined,
      page: pyPage.value,
      page_size: pyPageSize.value
    });
    pyRows.value = res.data.results || [];
    pyTotal.value = res.data.pagination?.count ?? res.data.count ?? 0;
  } finally {
    pyLoading.value = false;
  }
}

function onFilterChange() {
  page.value = 1;
  loadLessons();
}

function onPyFilterChange() {
  pyPage.value = 1;
  loadPinyin();
}

function onTabChange(name: string | number) {
  if (name === "pinyin" && pyRows.value.length === 0) {
    loadPinyin();
  }
}

const pySavingId = ref<string | null>(null);

const publishingId = ref<string | null>(null);

async function onPublish(row: CourseLesson) {
  if (publishingId.value) return;
  try {
    await ElMessageBox.confirm(
      `确认发布课节《${row.title_hans || row.slug}》？将同步字表并刷新前台 ISR。`,
      "发布确认",
      {
        type: "warning",
        confirmButtonText: "确认发布",
        cancelButtonText: "取消"
      }
    );
  } catch {
    return;
  }
  publishingId.value = row.id;
  try {
    await publishCourseLesson(row.id);
    ElMessage.success("课节已发布并同步字表与前台 ISR");
    await loadLessons();
  } catch (err: any) {
    ElMessage.error(err?.message || "课节发布失败，请稍后重试");
  } finally {
    publishingId.value = null;
  }
}

async function onUnpublish(row: CourseLesson) {
  try {
    const { value } = await ElMessageBox.prompt(
      "请输入下架原因（前台 HTTP 410 将展示，关联字表将同步标记不可用）",
      "下架确认",
      {
        inputValidator: v =>
          v && v.trim().length > 0 ? true : "下架原因不能为空"
      }
    );
    await unpublishCourseLesson(row.id, value.trim());
    ElMessage.success("课节已下架并移回私有暂存区");
    await loadLessons();
  } catch (err) {
    if (err === "cancel" || err === "close") return;
  }
}

async function onDelete(row: CourseLesson) {
  try {
    await ElMessageBox.confirm(
      `确认删除草稿课节「${row.title_hans || row.title_en}」？其独占 course-* 字表及私有暂存文件将一并清理。`,
      "删除草稿"
    );
    await deleteCourseLesson(row.id);
    ElMessage.success("已删除草稿课节");
    await loadLessons();
  } catch (err) {
    if (err === "cancel" || err === "close") return;
  }
}

async function onSavePinyinRow(clip: PinyinAudioClip) {
  pySavingId.value = clip.id;
  try {
    await updatePinyinClip(clip.id, {
      carrier_text: clip.carrier_text,
      pronunciation_override: clip.pronunciation_override,
      display_pinyin: clip.display_pinyin,
      is_published: clip.is_published
    });
    ElMessage.success(`已保存 ${clip.canonical_syllable}-t${clip.tone}`);
  } catch {
    // Handled by global http error interceptor
  } finally {
    pySavingId.value = null;
  }
}

async function onRegenPinyin(clip: PinyinAudioClip) {
  pyRegenId.value = clip.id;
  try {
    await updatePinyinClip(clip.id, {
      carrier_text: clip.carrier_text,
      pronunciation_override: clip.pronunciation_override,
      display_pinyin: clip.display_pinyin,
      is_published: clip.is_published
    });
    const res = await regeneratePinyinClipTts(clip.id, pyVoice.value);
    const updated = res.data;
    Object.assign(clip, updated);
    const url = pinyinAudioUrl(clip);
    if (url) {
      pyPlayingUrl.value = `${url}${url.includes("?") ? "&" : "?"}t=${Date.now()}`;
    }
    ElMessage.success(
      `已重合成 ${clip.canonical_syllable}-t${clip.tone} (${clip.duration_ms}ms)`
    );
  } catch {
    // Handled by global http error interceptor
  } finally {
    pyRegenId.value = null;
  }
}

function playClip(clip: PinyinAudioClip) {
  const url = pinyinAudioUrl(clip);
  if (!url) {
    ElMessage.warning("该音节尚未生成音频");
    return;
  }
  pyPlayingUrl.value = `${url}${url.includes("?") ? "&" : "?"}t=${Date.now()}`;
}

onMounted(async () => {
  await loadLevels();
  await loadLessons();
});
</script>

<template>
  <el-card shadow="never">
    <el-tabs v-model="activeTab" @tab-change="onTabChange">
      <el-tab-pane label="课程课节" name="lessons">
        <div class="mb-4 flex flex-wrap items-center justify-between gap-4">
          <div class="flex items-center gap-3">
            <el-select
              v-model="levelFilter"
              placeholder="全部级别"
              clearable
              style="width: 190px"
              @change="onFilterChange"
            >
              <el-option
                v-for="lv in levels"
                :key="lv.id"
                :label="`${lv.slug} · ${lv.title_zh || lv.title_en}`"
                :value="lv.slug"
              />
            </el-select>
            <el-select
              v-model="statusFilter"
              placeholder="全部状态"
              clearable
              style="width: 140px"
              @change="onFilterChange"
            >
              <el-option label="草稿" value="draft" />
              <el-option label="已发布" value="published" />
              <el-option label="已下架" value="unpublished" />
            </el-select>
          </div>
          <el-button
            type="primary"
            @click="router.push('/moyun/course-lessons/editor')"
          >
            新建课节
          </el-button>
        </div>

        <el-table v-loading="loading" :data="rows" stripe>
          <el-table-column prop="level_slug" label="级别" width="130" />
          <el-table-column label="单元/课次" width="100">
            <template #default="{ row }">
              U{{ row.unit_number }} · L{{ row.lesson_order }}
            </template>
          </el-table-column>
          <el-table-column prop="slug" label="Slug" min-width="170" />
          <el-table-column prop="title_hans" label="中文标题" min-width="130" />
          <el-table-column prop="title_en" label="English Title" min-width="180" />
          <el-table-column label="关联字表" width="180">
            <template #default="{ row }">
              <span class="text-xs text-gray-600">
                {{ row.linked_wordlist_code || "—" }}
              </span>
            </template>
          </el-table-column>
          <el-table-column prop="status" label="状态" width="105">
            <template #default="{ row }">
              <el-tag
                :type="
                  row.status === 'published'
                    ? 'success'
                    : row.status === 'unpublished'
                      ? 'danger'
                      : 'info'
                "
              >
                {{ row.status }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="230" fixed="right">
            <template #default="{ row }">
              <el-button
                link
                type="primary"
                @click="
                  router.push(`/moyun/course-lessons/editor?id=${row.id}`)
                "
              >
                编辑
              </el-button>
              <el-button
                v-if="row.status !== 'published'"
                link
                type="success"
                :loading="publishingId === row.id"
                :disabled="publishingId !== null && publishingId !== row.id"
                @click="onPublish(row)"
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
            @change="loadLessons"
          />
        </div>
      </el-tab-pane>

      <el-tab-pane label="拼音音频" name="pinyin">
        <div class="mb-4 flex flex-wrap items-center justify-between gap-4">
          <div class="flex items-center gap-3">
            <el-select
              v-model="pyCategory"
              placeholder="全部分类"
              clearable
              style="width: 160px"
              @change="onPyFilterChange"
            >
              <el-option label="声母 (initial)" value="initial" />
              <el-option label="韵母 (final)" value="final" />
              <el-option label="音节 (syllable)" value="syllable" />
              <el-option label="最小对立对 (minimal_pair)" value="minimal_pair" />
            </el-select>
            <el-input
              v-model="pyVoice"
              placeholder="MiniMax voice_id"
              style="width: 260px"
            />
          </div>
          <audio
            v-if="pyPlayingUrl"
            :src="pyPlayingUrl"
            controls
            autoplay
            class="h-8"
          />
        </div>

        <el-table v-loading="pyLoading" :data="pyRows" stripe>
          <el-table-column label="音节/声调" width="110">
            <template #default="{ row }">
              <strong>{{ row.canonical_syllable }}</strong> · T{{ row.tone }}
            </template>
          </el-table-column>
          <el-table-column prop="category" label="分类" width="120" />
          <el-table-column label="展示拼音" width="110">
            <template #default="{ row }">
              <el-input v-model="row.display_pinyin" size="small" />
            </template>
          </el-table-column>
          <el-table-column label="载体汉字 (carrier_text)" width="140">
            <template #default="{ row }">
              <el-input v-model="row.carrier_text" size="small" />
            </template>
          </el-table-column>
          <el-table-column label="发音覆写 (pronunciation_override)" min-width="190">
            <template #default="{ row }">
              <el-input
                v-model="row.pronunciation_override"
                size="small"
                placeholder="如 词/(ci2)"
              />
            </template>
          </el-table-column>
          <el-table-column label="时长" width="85">
            <template #default="{ row }">
              {{ row.duration_ms ? `${row.duration_ms}ms` : "—" }}
            </template>
          </el-table-column>
          <el-table-column label="发布" width="75">
            <template #default="{ row }">
              <el-switch v-model="row.is_published" size="small" />
            </template>
          </el-table-column>
          <el-table-column label="操作" width="210" fixed="right">
            <template #default="{ row }">
              <el-button
                link
                type="primary"
                :disabled="!row.audio_path"
                @click="playClip(row)"
              >
                试听
              </el-button>
              <el-button
                link
                type="success"
                :loading="pySavingId === row.id"
                @click="onSavePinyinRow(row)"
              >
                保存
              </el-button>
              <el-button
                link
                type="warning"
                :loading="pyRegenId === row.id"
                @click="onRegenPinyin(row)"
              >
                重合成
              </el-button>
            </template>
          </el-table-column>
        </el-table>

        <div class="mt-4 flex justify-end">
          <el-pagination
            v-model:current-page="pyPage"
            v-model:page-size="pyPageSize"
            :total="pyTotal"
            :page-sizes="[50, 100]"
            layout="total, sizes, prev, pager, next"
            @change="loadPinyin"
          />
        </div>
      </el-tab-pane>
    </el-tabs>
  </el-card>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import {
  getStudentProgressDetail,
  listCourseLevels,
  listStudentProgress,
  type CourseLevel,
  type StudentProgressDetail,
  type StudentProgressRow,
  type StudentProgressSummary
} from "@/api/modules/moyun";

defineOptions({ name: "MoyunStudentProgress" });

const loading = ref(false);
const rows = ref<StudentProgressRow[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = ref(20);
const levels = ref<CourseLevel[]>([]);
const summary = ref<StudentProgressSummary>({
  total_students: 0,
  active_students: 0,
  students_with_completions: 0,
  total_published_lessons: 0,
  total_lesson_completions: 0
});

const filters = reactive({
  q: "",
  level_slug: "",
  status: "all",
  ordering: "-last_studied_at"
});

const drawerVisible = ref(false);
const detailLoading = ref(false);
const activeMemberId = ref<number | null>(null);
const detail = ref<StudentProgressDetail | null>(null);
const detailLevelSlug = ref("");
const detailStatus = ref<"all" | "completed" | "in_progress" | "not_started">(
  "all"
);

const detailDisplayName = computed(() => {
  const m = detail.value?.member;
  if (!m) return "";
  return m.nick_name?.trim() || m.username || m.email;
});

function formatTime(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function sourceLabel(src: string): string {
  if (src === "quiz") return "测验通关";
  if (src === "manual") return "手动标记";
  return "—";
}

async function loadLevels() {
  try {
    const res = await listCourseLevels({ page_size: 100 });
    levels.value = (res.data.results || []).filter(
      lv => lv.status === "published"
    );
  } catch {
    levels.value = [];
  }
}

async function load() {
  loading.value = true;
  try {
    const params: Record<string, any> = {
      page: page.value,
      page_size: pageSize.value,
      ordering: filters.ordering
    };
    if (filters.q.trim()) params.q = filters.q.trim();
    if (filters.level_slug) params.level_slug = filters.level_slug;
    if (filters.status && filters.status !== "all") {
      params.status = filters.status;
    }
    const res = await listStudentProgress(params);
    rows.value = res.data.results || [];
    total.value = res.data.pagination?.count ?? res.data.count ?? 0;
    if (res.data.summary) {
      summary.value = res.data.summary;
    }
  } finally {
    loading.value = false;
  }
}

function onSearch() {
  page.value = 1;
  void load();
}

function onReset() {
  filters.q = "";
  filters.level_slug = "";
  filters.status = "all";
  filters.ordering = "-last_studied_at";
  page.value = 1;
  void load();
}

async function loadDetail() {
  if (activeMemberId.value === null) return;
  detailLoading.value = true;
  try {
    const params: { level_slug?: string; status?: string } = {};
    if (detailLevelSlug.value) params.level_slug = detailLevelSlug.value;
    if (detailStatus.value !== "all") params.status = detailStatus.value;
    const res = await getStudentProgressDetail(activeMemberId.value, params);
    detail.value = res.data;
  } finally {
    detailLoading.value = false;
  }
}

function openDetail(row: StudentProgressRow) {
  activeMemberId.value = row.member_id;
  detailLevelSlug.value = filters.level_slug || "";
  detailStatus.value = "all";
  drawerVisible.value = true;
  void loadDetail();
}

function selectDetailLevel(slug: string) {
  detailLevelSlug.value = detailLevelSlug.value === slug ? "" : slug;
  void loadDetail();
}

onMounted(() => {
  void loadLevels();
  void load();
});
</script>

<template>
  <div>
    <el-card shadow="never" class="mb-4">
      <div class="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div class="rounded border border-gray-200 dark:border-[var(--el-border-color)] bg-gray-50 dark:bg-[var(--el-fill-color-light)] p-4">
          <div class="text-xs text-gray-500 dark:text-[var(--el-text-color-secondary)]">总学员数</div>
          <div class="mt-1 text-2xl font-semibold text-gray-900 dark:text-[var(--el-text-color-primary)]">
            {{ summary.total_students }}
          </div>
        </div>
        <div class="rounded border border-gray-200 dark:border-[var(--el-border-color)] bg-gray-50 dark:bg-[var(--el-fill-color-light)] p-4">
          <div class="text-xs text-gray-500 dark:text-[var(--el-text-color-secondary)]">活跃学习学员</div>
          <div class="mt-1 text-2xl font-semibold text-blue-700">
            {{ summary.active_students }}
          </div>
          <div class="mt-0.5 text-xs text-gray-500 dark:text-[var(--el-text-color-secondary)]">
            已完课 {{ summary.students_with_completions }} 人
          </div>
        </div>
        <div class="rounded border border-gray-200 dark:border-[var(--el-border-color)] bg-gray-50 dark:bg-[var(--el-fill-color-light)] p-4">
          <div class="text-xs text-gray-500 dark:text-[var(--el-text-color-secondary)]">当前范围已发布课时</div>
          <div class="mt-1 text-2xl font-semibold text-gray-900 dark:text-[var(--el-text-color-primary)]">
            {{ summary.total_published_lessons }}
          </div>
        </div>
        <div class="rounded border border-gray-200 dark:border-[var(--el-border-color)] bg-gray-50 dark:bg-[var(--el-fill-color-light)] p-4">
          <div class="text-xs text-gray-500 dark:text-[var(--el-text-color-secondary)]">累计完课人次</div>
          <div class="mt-1 text-2xl font-semibold text-green-700">
            {{ summary.total_lesson_completions }}
          </div>
        </div>
      </div>
    </el-card>

    <el-card shadow="never">
      <template #header>
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span class="font-medium">学员课程进度（只读）</span>
            <span class="ml-3 text-xs text-gray-500 dark:text-[var(--el-text-color-secondary)]">
              按墨韵租户隔离统计 · 点击「查看详情」核对学员逐课完成与步骤状态
            </span>
          </div>
          <el-button :loading="loading" @click="load">刷新</el-button>
        </div>
      </template>

      <div class="mb-4 flex flex-wrap items-center gap-3">
        <el-input
          v-model="filters.q"
          placeholder="搜索用户名 / 昵称 / 邮箱"
          clearable
          style="width: 240px"
          @keyup.enter="onSearch"
          @clear="onSearch"
        />
        <el-select
          v-model="filters.level_slug"
          placeholder="全部课程级别"
          clearable
          style="width: 200px"
          @change="onSearch"
        >
          <el-option
            v-for="lv in levels"
            :key="lv.slug"
            :label="lv.title_zh ? `${lv.title_zh} (${lv.slug})` : lv.title_en"
            :value="lv.slug"
          />
        </el-select>
        <el-select
          v-model="filters.status"
          style="width: 150px"
          @change="onSearch"
        >
          <el-option label="全部学员" value="all" />
          <el-option label="有学习记录" value="active" />
          <el-option label="有已学完课程" value="completed_any" />
          <el-option label="尚未开始" value="not_started" />
        </el-select>
        <el-select
          v-model="filters.ordering"
          style="width: 170px"
          @change="onSearch"
        >
          <el-option label="按最近学习排序" value="-last_studied_at" />
          <el-option label="按完课数量排序" value="-completed_count" />
          <el-option label="按注册时间排序" value="-date_joined" />
        </el-select>
        <el-button type="primary" @click="onSearch">查询</el-button>
        <el-button @click="onReset">重置</el-button>
      </div>

      <el-table v-loading="loading" :data="rows" stripe>
        <el-table-column label="学员" min-width="220">
          <template #default="{ row }">
            <div class="font-medium text-gray-900 dark:text-[var(--el-text-color-primary)]">
              {{ row.nick_name || row.username }}
            </div>
            <div class="text-xs text-gray-500 dark:text-[var(--el-text-color-secondary)]">
              {{ row.email }}
              <span v-if="row.nick_name && row.username !== row.email">
                · {{ row.username }}
              </span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="完成进度" min-width="210">
          <template #default="{ row }">
            <div class="flex items-center gap-2">
              <el-progress
                :percentage="row.completion_pct"
                :stroke-width="8"
                class="flex-1"
              />
            </div>
            <div class="mt-0.5 text-xs text-gray-500 dark:text-[var(--el-text-color-secondary)]">
              已学完 {{ row.completed_count }} / {{ row.total_lessons }} 课
            </div>
          </template>
        </el-table-column>

        <el-table-column label="学习中 / 未开始" width="140" align="center">
          <template #default="{ row }">
            <span class="text-blue-700">{{ row.in_progress_count }}</span>
            <span class="mx-1 text-gray-400">/</span>
            <span class="text-gray-600 dark:text-[var(--el-text-color-regular)]">{{ row.not_started_count }}</span>
          </template>
        </el-table-column>

        <el-table-column label="平均最高分" width="110" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.avg_quiz_score !== null" type="success">
              {{ row.avg_quiz_score }}%
            </el-tag>
            <span v-else class="text-gray-400">—</span>
          </template>
        </el-table-column>

        <el-table-column label="诗词 / 练字" width="120" align="center">
          <template #default="{ row }">
            <span class="text-xs text-gray-600 dark:text-[var(--el-text-color-regular)]">
              已读 {{ row.read_works_count }} · 练字
              {{ row.practiced_chars_count }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="最近学习时间" width="170">
          <template #default="{ row }">
            {{ formatTime(row.last_studied_at) }}
          </template>
        </el-table-column>

        <el-table-column label="操作" width="110" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDetail(row)">
              查看详情
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="mt-4 flex justify-end">
        <el-pagination
          v-model:current-page="page"
          v-model:page-size="pageSize"
          :total="total"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next"
          @change="load"
        />
      </div>
    </el-card>

    <el-drawer
      v-model="drawerVisible"
      :title="`学员学习明细 · ${detailDisplayName}`"
      size="min(820px, 95vw)"
    >
      <div v-loading="detailLoading" class="space-y-4">
        <template v-if="detail">
          <div class="rounded border border-gray-200 dark:border-[var(--el-border-color)] bg-gray-50 dark:bg-[var(--el-fill-color-light)] p-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div class="text-base font-semibold text-gray-900 dark:text-[var(--el-text-color-primary)]">
                  {{ detail.member.nick_name || detail.member.username }}
                </div>
                <div class="text-xs text-gray-500 dark:text-[var(--el-text-color-secondary)]">
                  {{ detail.member.email }} · 注册于
                  {{ formatTime(detail.member.date_joined) }}
                </div>
              </div>
              <div class="text-xs text-gray-600 dark:text-[var(--el-text-color-regular)]">
                已读诗词/蒙学 {{ detail.study_activity.read_works_count }} ·
                随堂测验 {{ detail.study_activity.completed_quizzes_count }} ·
                练字 {{ detail.study_activity.practiced_chars_count }}
              </div>
            </div>
            <div class="mt-3">
              <el-progress
                :percentage="detail.summary.completion_pct"
                :stroke-width="10"
              />
              <div class="mt-1 flex flex-wrap gap-4 text-xs text-gray-600 dark:text-[var(--el-text-color-regular)]">
                <span>
                  已学完：<strong>{{ detail.summary.completed_count }}</strong>
                  / {{ detail.summary.total_lessons }}
                </span>
                <span>
                  学习中：<strong>{{ detail.summary.in_progress_count }}</strong>
                </span>
                <span>
                  未开始：<strong>{{ detail.summary.not_started_count }}</strong>
                </span>
                <span v-if="detail.summary.avg_quiz_score !== null">
                  平均最高分：<strong>{{ detail.summary.avg_quiz_score }}%</strong>
                </span>
                <span>
                  最近学习：{{ formatTime(detail.summary.last_studied_at) }}
                </span>
              </div>
            </div>
          </div>

          <div
            v-if="detail.levels.length > 0"
            class="grid grid-cols-2 gap-3 md:grid-cols-3"
          >
            <button
              v-for="lv in detail.levels"
              :key="lv.level_id"
              type="button"
              class="rounded border p-3 text-left transition"
              :class="
                detailLevelSlug === lv.level_slug
                  ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40'
                  : 'border-gray-200 dark:border-[var(--el-border-color)] bg-white dark:bg-[var(--el-bg-color)] hover:border-blue-300'
              "
              @click="selectDetailLevel(lv.level_slug)"
            >
              <div class="text-xs font-medium text-gray-900 dark:text-[var(--el-text-color-primary)]">
                {{ lv.title_zh || lv.title_en }}
              </div>
              <div class="mt-1 text-xs text-gray-500 dark:text-[var(--el-text-color-secondary)]">
                {{ lv.completed_count }} / {{ lv.total_lessons }} 已学完 ·
                {{ lv.completion_pct }}%
              </div>
              <el-progress
                class="mt-1.5"
                :percentage="lv.completion_pct"
                :show-text="false"
                :stroke-width="6"
              />
            </button>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2">
            <el-radio-group v-model="detailStatus" size="small" @change="loadDetail">
              <el-radio-button value="all">全部</el-radio-button>
              <el-radio-button value="completed">已学完</el-radio-button>
              <el-radio-button value="in_progress">学习中</el-radio-button>
              <el-radio-button value="not_started">未开始</el-radio-button>
            </el-radio-group>
            <el-button
              v-if="detailLevelSlug"
              link
              type="primary"
              @click="
                detailLevelSlug = '';
                loadDetail();
              "
            >
              显示全部级别
            </el-button>
          </div>

          <el-table :data="detail.lessons" stripe size="small" max-height="460">
            <el-table-column label="级别" width="95">
              <template #default="{ row }">
                {{ row.hsk_band === 0 ? "L0" : `HSK ${row.hsk_band}` }}
              </template>
            </el-table-column>
            <el-table-column label="单元 / 课次" width="95">
              <template #default="{ row }">
                U{{ row.unit_number }}-L{{ row.lesson_order }}
              </template>
            </el-table-column>
            <el-table-column label="课程名称" min-width="190">
              <template #default="{ row }">
                <div class="font-medium text-gray-900 dark:text-[var(--el-text-color-primary)]">
                  {{ row.title_hans || row.title_en }}
                </div>
                <div class="text-xs text-gray-500 dark:text-[var(--el-text-color-secondary)]">{{ row.title_en }}</div>
              </template>
            </el-table-column>
            <el-table-column label="状态" width="130">
              <template #default="{ row }">
                <el-tag v-if="row.status === 'completed'" type="success" size="small">
                  已学完
                </el-tag>
                <el-tag
                  v-else-if="row.status === 'in_progress'"
                  type="primary"
                  size="small"
                >
                  学习中 · 第{{ row.current_step }}/6步
                </el-tag>
                <el-tag v-else type="info" size="small">未开始</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="完成方式" width="90">
              <template #default="{ row }">
                {{ sourceLabel(row.completion_source) }}
              </template>
            </el-table-column>
            <el-table-column label="最高分 / 次数" width="110" align="center">
              <template #default="{ row }">
                <span v-if="row.best_quiz_score !== null">
                  {{ row.best_quiz_score }}% ({{ row.attempts }})
                </span>
                <span v-else class="text-gray-400">—</span>
              </template>
            </el-table-column>
            <el-table-column label="最近学习" width="150">
              <template #default="{ row }">
                {{ formatTime(row.last_studied_at) }}
              </template>
            </el-table-column>
          </el-table>
        </template>
      </div>
    </el-drawer>
  </div>
</template>

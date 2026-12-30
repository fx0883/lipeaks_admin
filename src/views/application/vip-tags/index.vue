<script lang="ts" setup>
import { ref, reactive } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { Plus, Edit, Delete, Refresh, CopyDocument } from "@element-plus/icons-vue";
import AppContextBar from "@/components/Growth/AppContextBar.vue";
import {
  getAppVipTags,
  getGlobalVipTagTemplates,
  cloneVipTagTemplate,
  createAppVipTag,
  updateAppVipTag,
  deleteAppVipTag,
  getAppMemberVipTags,
  grantAppMemberVipTag,
  renewAppMemberVipTag,
  revokeAppMemberVipTag,
  getAppFeatures
} from "@/api/modules/points";
import type {
  UserTypeTag,
  AppMemberVipAssignment,
  AppFeatureDefinition,
  VipFeatureGrantEntry
} from "@/types/points";
import { formatDate } from "@/utils/dateUtil";

const currentAppId = ref<number | undefined>();
const activeTab = ref<"defs" | "members">("defs");
const loading = ref(false);
const vipTags = ref<UserTypeTag[]>([]);
const features = ref<AppFeatureDefinition[]>([]);
const memberVips = ref<AppMemberVipAssignment[]>([]);
const memberTotal = ref(0);
const memberSearch = ref("");

// 标签定义弹窗
const tagDialogVisible = ref(false);
const isEditTag = ref(false);
const savingTag = ref(false);
const tagForm = reactive({
  id: 0,
  tag_name: "",
  tag_code: "",
  tag_type: "vip" as UserTypeTag["tag_type"],
  tag_color: "#D97706",
  tag_description: "",
  tag_level: 10,
  default_duration_days: 30 as number | null,
  points_multiplier: 1.5,
  requires_payment: true,
  is_active: true,
  is_assignable: true,
  feature_grants_json: [] as VipFeatureGrantEntry[]
});

// 全局模板弹窗
const tplDialogVisible = ref(false);
const globalTemplates = ref<UserTypeTag[]>([]);

// 授予 VIP 弹窗
const grantDialogVisible = ref(false);
const granting = ref(false);
const grantForm = reactive({
  member: undefined as number | undefined,
  tag: undefined as number | undefined,
  duration_days: 30 as number | null,
  grant_method: "manual",
  reason: "管理员手动授予"
});

const loadAll = async () => {
  if (!currentAppId.value) return;
  loading.value = true;
  try {
    const [tRes, fRes, mRes]: any[] = await Promise.all([
      getAppVipTags({ application: currentAppId.value, page_size: 100 }),
      getAppFeatures({ application: currentAppId.value, page_size: 200 }),
      getAppMemberVipTags({
        application: currentAppId.value,
        search: memberSearch.value.trim() || undefined,
        page_size: 50
      })
    ]);
    vipTags.value = tRes?.data?.results || tRes?.data || [];
    features.value = fRes?.data?.results || fRes?.data || [];
    memberVips.value = mRes?.data?.results || mRes?.data || [];
    memberTotal.value = mRes?.data?.count || memberVips.value.length;
  } catch (err: any) {
    ElMessage.error(err?.message || "加载应用 VIP 数据失败");
  } finally {
    loading.value = false;
  }
};

const handleAppChange = (appId: number | undefined) => {
  currentAppId.value = appId;
  loadAll();
};

const openCreateTag = () => {
  isEditTag.value = false;
  Object.assign(tagForm, {
    id: 0,
    tag_name: "",
    tag_code: "",
    tag_type: "vip",
    tag_color: "#D97706",
    tag_description: "",
    tag_level: 10,
    default_duration_days: 30,
    points_multiplier: 1.5,
    requires_payment: true,
    is_active: true,
    is_assignable: true,
    feature_grants_json: []
  });
  tagDialogVisible.value = true;
};

const openEditTag = (row: UserTypeTag) => {
  isEditTag.value = true;
  Object.assign(tagForm, {
    id: row.id,
    tag_name: row.tag_name,
    tag_code: row.tag_code,
    tag_type: row.tag_type,
    tag_color: row.tag_color || "#D97706",
    tag_description: row.tag_description || "",
    tag_level: row.tag_level || 10,
    default_duration_days: row.default_duration_days ?? 30,
    points_multiplier: Number(row.points_multiplier || 1),
    requires_payment: Boolean(row.requires_payment),
    is_active: row.is_active !== false,
    is_assignable: row.is_assignable !== false,
    feature_grants_json: JSON.parse(JSON.stringify(row.feature_grants_json || []))
  });
  tagDialogVisible.value = true;
};

const addGrantRow = () => {
  const firstCode = features.value[0]?.feature_code || "";
  tagForm.feature_grants_json.push({
    feature_code: firstCode,
    is_enabled: true,
    quota_limit: -1,
    quota_period: "daily"
  });
};

const handleSaveTag = async () => {
  if (!currentAppId.value || !tagForm.tag_name.trim() || !tagForm.tag_code.trim()) {
    ElMessage.warning("请填写标签名称和代码");
    return;
  }
  savingTag.value = true;
  try {
    const payload = {
      application: currentAppId.value,
      tag_name: tagForm.tag_name.trim(),
      tag_code: tagForm.tag_code.trim(),
      tag_type: tagForm.tag_type,
      tag_color: tagForm.tag_color,
      tag_description: tagForm.tag_description,
      tag_level: tagForm.tag_level,
      default_duration_days: tagForm.default_duration_days,
      points_multiplier: tagForm.points_multiplier,
      requires_payment: tagForm.requires_payment,
      is_active: tagForm.is_active,
      is_assignable: tagForm.is_assignable,
      feature_grants_json: tagForm.feature_grants_json.filter(g => g.feature_code)
    };
    if (isEditTag.value) {
      await updateAppVipTag(tagForm.id, payload);
      ElMessage.success("应用 VIP 标签已更新");
    } else {
      await createAppVipTag(payload);
      ElMessage.success("应用 VIP 标签已创建");
    }
    tagDialogVisible.value = false;
    loadAll();
  } catch (err: any) {
    ElMessage.error(err?.message || "保存失败");
  } finally {
    savingTag.value = false;
  }
};

const handleDeleteTag = async (row: UserTypeTag) => {
  await ElMessageBox.confirm(`确认删除本应用 VIP 标签「${row.tag_name}」吗？`, "删除警告", { type: "warning" });
  try {
    await deleteAppVipTag(row.id);
    ElMessage.success("已删除");
    loadAll();
  } catch (err: any) {
    ElMessage.error(err?.message || "删除失败");
  }
};

const openGlobalTemplates = async () => {
  tplDialogVisible.value = true;
  const res: any = await getGlobalVipTagTemplates();
  globalTemplates.value = res?.data || [];
};

const handleCloneTemplate = async (tpl: UserTypeTag) => {
  if (!currentAppId.value) return;
  try {
    await cloneVipTagTemplate({
      application: currentAppId.value,
      template_tag_id: tpl.id,
      tag_code: tpl.tag_code
    });
    ElMessage.success(`已将模板「${tpl.tag_name}」复制到当前应用，请编辑绑定专属能力`);
    tplDialogVisible.value = false;
    loadAll();
  } catch (err: any) {
    ElMessage.error(err?.message || "复制失败");
  }
};

const openGrantDialog = () => {
  Object.assign(grantForm, {
    member: undefined,
    tag: vipTags.value[0]?.id,
    duration_days: 30,
    grant_method: "manual",
    reason: "管理员手动授予"
  });
  grantDialogVisible.value = true;
};

const handleGrant = async () => {
  if (!currentAppId.value || !grantForm.member || !grantForm.tag) {
    ElMessage.warning("请输入成员 ID 并选择 VIP 标签");
    return;
  }
  granting.value = true;
  try {
    await grantAppMemberVipTag({
      application: currentAppId.value,
      member: grantForm.member,
      tag: grantForm.tag,
      duration_days: grantForm.duration_days,
      grant_method: grantForm.grant_method,
      reason: grantForm.reason
    });
    ElMessage.success("已成功授予应用 VIP 标签并即时生效");
    grantDialogVisible.value = false;
    loadAll();
  } catch (err: any) {
    ElMessage.error(err?.message || "授予失败");
  } finally {
    granting.value = false;
  }
};

const handleRenew = async (row: AppMemberVipAssignment) => {
  const { value } = await ElMessageBox.prompt("请输入续期天数：", `续期 ${row.member_username} 的 ${row.tag_name}`, {
    inputValue: "30",
    inputPattern: /^[1-9]\d*$/,
    inputErrorMessage: "请输入正整数"
  });
  await renewAppMemberVipTag(row.id, { duration_days: Number(value), reason: "管理后台手动续期" });
  ElMessage.success("续期成功");
  loadAll();
};

const handleRevoke = async (row: AppMemberVipAssignment) => {
  await ElMessageBox.confirm(`确认撤销成员 ${row.member_username} 的「${row.tag_name}」标签吗？权益将立即回收。`, "撤销确认", { type: "warning" });
  await revokeAppMemberVipTag(row.id, { reason: "管理后台手动撤销" });
  ElMessage.success("已撤销");
  loadAll();
};
</script>

<template>
  <div class="p-4">
    <AppContextBar v-model="currentAppId" hint="VIP 与身份标签严格按当前应用隔离，不与其他应用自动串通" @change="handleAppChange">
      <template #actions>
        <el-button :icon="CopyDocument" @click="openGlobalTemplates">从全局模板复制</el-button>
        <el-button :icon="Refresh" @click="loadAll">刷新</el-button>
        <el-button v-if="activeTab === 'defs'" type="primary" :icon="Plus" @click="openCreateTag">新建应用VIP标签</el-button>
        <el-button v-else type="primary" :icon="Plus" @click="openGrantDialog">授予成员VIP</el-button>
      </template>
    </AppContextBar>

    <el-card shadow="never">
      <el-tabs v-model="activeTab">
        <el-tab-pane label="本应用 VIP / 身份标签定义" name="defs">
          <el-table :data="vipTags" v-loading="loading" border stripe>
            <el-table-column prop="tag_level" label="优先级" width="80" align="center" />
            <el-table-column label="标签名称" min-width="150">
              <template #default="{ row }">
                <el-tag :color="row.tag_color" effect="dark" size="small" class="border-0 mr-2">{{ row.tag_code }}</el-tag>
                <span class="font-bold">{{ row.tag_name }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="tag_type" label="类型" width="100" align="center" />
            <el-table-column label="积分倍率" width="90" align="center">
              <template #default="{ row }">{{ row.points_multiplier || 1 }}x</template>
            </el-table-column>
            <el-table-column label="默认有效期" width="110" align="center">
              <template #default="{ row }">{{ row.default_duration_days ? `${row.default_duration_days}天` : "永久" }}</template>
            </el-table-column>
            <el-table-column label="绑定权益" min-width="220">
              <template #default="{ row }">
                <div class="flex flex-wrap gap-1">
                  <el-tag v-for="(g, i) in row.feature_grants_json || []" :key="i" size="small" effect="plain">
                    {{ g.feature_code }} {{ g.quota_limit === -1 ? "(不限)" : g.quota_limit != null ? `(${g.quota_limit})` : "" }}
                  </el-tag>
                  <span v-if="!row.feature_grants_json?.length" class="text-xs text-gray-400">暂未绑定能力</span>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="140" fixed="right" align="center">
              <template #default="{ row }">
                <el-button link type="primary" :icon="Edit" @click="openEditTag(row)">编辑</el-button>
                <el-button link type="danger" :icon="Delete" @click="handleDeleteTag(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane label="成员 VIP 授标管理" name="members">
          <div class="flex items-center gap-2 mb-3">
            <el-input v-model="memberSearch" placeholder="搜索成员用户名/邮箱/标签" clearable class="w-64" @keyup.enter="loadAll" @clear="loadAll" />
            <el-button @click="loadAll">查询</el-button>
            <span class="text-xs text-gray-400 ml-2">共 {{ memberTotal }} 条记录</span>
          </div>
          <el-table :data="memberVips" v-loading="loading" border stripe>
            <el-table-column label="成员" min-width="150">
              <template #default="{ row }">
                <div class="font-bold">{{ row.member_username }}</div>
                <div class="text-xs text-gray-400">ID: {{ row.member }} {{ row.member_email }}</div>
              </template>
            </el-table-column>
            <el-table-column label="应用 VIP 标签" width="160">
              <template #default="{ row }">
                <el-tag :color="row.tag_color" effect="dark" size="small" class="border-0">{{ row.tag_name }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="status" label="状态" width="100" align="center">
              <template #default="{ row }">
                <el-tag :type="row.is_active && row.status === 'active' ? 'success' : 'info'" size="small">{{ row.status }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="过期时间" width="170" align="center">
              <template #default="{ row }">{{ row.expires_at ? formatDate(row.expires_at) : "永久有效" }}</template>
            </el-table-column>
            <el-table-column prop="grant_reason" label="原因" min-width="160" show-overflow-tooltip />
            <el-table-column label="操作" width="150" fixed="right" align="center">
              <template #default="{ row }">
                <el-button link type="primary" @click="handleRenew(row)">续期</el-button>
                <el-button v-if="row.is_active" link type="danger" @click="handleRevoke(row)">撤销</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </el-card>

    <!-- 新建/编辑应用 VIP 标签弹窗 -->
    <el-dialog v-model="tagDialogVisible" :title="isEditTag ? '编辑应用 VIP 标签' : '新建应用 VIP 标签'" width="720px">
      <el-form label-width="120px">
        <el-row :gutter="16">
          <el-col :span="12"><el-form-item label="标签名称" required><el-input v-model="tagForm.tag_name" placeholder="如 墨韵年卡VIP" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="标签代码" required><el-input v-model="tagForm.tag_code" :disabled="isEditTag" placeholder="如 VIP" /></el-form-item></el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="8">
            <el-form-item label="类型">
              <el-select v-model="tagForm.tag_type" class="w-full">
                <el-option label="VIP会员" value="vip" />
                <el-option label="企业用户" value="enterprise" />
                <el-option label="教育用户" value="education" />
                <el-option label="开发者" value="developer" />
                <el-option label="试用" value="trial" />
                <el-option label="自定义" value="custom" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8"><el-form-item label="优先级"><el-input-number v-model="tagForm.tag_level" :min="1" class="w-full" /></el-form-item></el-col>
          <el-col :span="8"><el-form-item label="主题色"><el-color-picker v-model="tagForm.tag_color" /></el-form-item></el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12"><el-form-item label="默认有效天数"><el-input-number v-model="tagForm.default_duration_days" :min="1" placeholder="留空永久" class="w-full" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="积分倍率"><el-input-number v-model="tagForm.points_multiplier" :min="0.1" :step="0.1" :precision="2" class="w-full" /></el-form-item></el-col>
        </el-row>
        <el-form-item label="权益授权明细">
          <div class="w-full border rounded p-3 bg-gray-50">
            <div v-for="(entry, idx) in tagForm.feature_grants_json" :key="idx" class="flex items-center gap-2 mb-2">
              <el-select v-model="entry.feature_code" placeholder="选择应用能力" class="w-48">
                <el-option v-for="f in features" :key="f.feature_code" :label="`${f.feature_name} (${f.feature_code})`" :value="f.feature_code" />
              </el-select>
              <el-switch v-model="entry.is_enabled" active-text="开" inactive-text="关" />
              <el-input-number v-model="entry.quota_limit" :min="-1" placeholder="-1不限" class="w-28" />
              <el-select v-model="entry.quota_period" class="w-28" clearable placeholder="周期">
                <el-option label="日" value="daily" />
                <el-option label="周" value="weekly" />
                <el-option label="月" value="monthly" />
                <el-option label="终身" value="lifetime" />
              </el-select>
              <el-button link type="danger" @click="tagForm.feature_grants_json.splice(idx, 1)">删除</el-button>
            </div>
            <el-button size="small" :icon="Plus" @click="addGrantRow">添加能力权益</el-button>
          </div>
        </el-form-item>
        <el-form-item label="描述"><el-input v-model="tagForm.tag_description" type="textarea" :rows="2" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="tagDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="savingTag" @click="handleSaveTag">保存</el-button>
      </template>
    </el-dialog>

    <!-- 全局模板复制弹窗 -->
    <el-dialog v-model="tplDialogVisible" title="从全局预置模板复制到当前应用" width="600px">
      <el-table :data="globalTemplates" border stripe size="small">
        <el-table-column prop="tag_code" label="模板代码" width="140" />
        <el-table-column prop="tag_name" label="名称" min-width="140" />
        <el-table-column prop="tag_type" label="类型" width="110" />
        <el-table-column label="操作" width="110" align="center">
          <template #default="{ row }">
            <el-button type="primary" size="small" @click="handleCloneTemplate(row)">复制启用</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-dialog>

    <!-- 授予成员 VIP 弹窗 -->
    <el-dialog v-model="grantDialogVisible" title="向成员授予应用 VIP 标签" width="480px">
      <el-form label-width="110px">
        <el-form-item label="成员 ID" required><el-input-number v-model="grantForm.member" :min="1" class="w-full" placeholder="输入成员 numeric ID" /></el-form-item>
        <el-form-item label="应用 VIP 标签" required>
          <el-select v-model="grantForm.tag" class="w-full">
            <el-option v-for="t in vipTags" :key="t.id" :label="`${t.tag_name} (${t.tag_code})`" :value="t.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="有效天数"><el-input-number v-model="grantForm.duration_days" :min="1" placeholder="留空永久" class="w-full" /></el-form-item>
        <el-form-item label="授予原因"><el-input v-model="grantForm.reason" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="grantDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="granting" @click="handleGrant">确认授予</el-button>
      </template>
    </el-dialog>
  </div>
</template>

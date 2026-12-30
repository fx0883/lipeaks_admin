<script setup lang="ts">
import { useNav } from "@/layout/hooks/useNav";
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import LaySearch from "../lay-search/index.vue";
import LayNotice from "../lay-notice/index.vue";
import LayNavMix from "../lay-sidebar/NavMix.vue";
import { useTranslationLang } from "@/layout/hooks/useTranslationLang";
import LaySidebarFullScreen from "../lay-sidebar/components/SidebarFullScreen.vue";
import LaySidebarBreadCrumb from "../lay-sidebar/components/SidebarBreadCrumb.vue";
import LaySidebarTopCollapse from "../lay-sidebar/components/SidebarTopCollapse.vue";
import { useUserStoreHook } from "@/store/modules/user";
import ProfileModal from "@/components/AdminUserManagement/ProfileModal.vue";
import { IconifyIconOffline } from "@/components/ReIcon";

import GlobalizationIcon from "@/assets/svg/globalization.svg?component";
import LogoutCircleRLine from "~icons/ri/logout-circle-r-line";
import Setting from "~icons/ri/settings-3-line";
import Check from "~icons/ep/check";
import User from "~icons/ep/user";
import logger from "@/utils/logger";

const router = useRouter();
const userStore = useUserStoreHook();

// 个人信息模态框显示状态
const profileModalVisible = ref(false);

const {
  layout,
  device,
  logout,
  onPanel,
  pureApp,
  username,
  userAvatar,
  avatarsStyle,
  toggleSideBar,
  getDropdownItemStyle,
  getDropdownItemClass
} = useNav();

const { t, locale, translationCh, translationEn } = useTranslationLang();

// 显示个人信息模态框
const showProfileModal = () => {
  profileModalVisible.value = true;
};

// 获取当前管理员信息
onMounted(async () => {
  try {
    await userStore.fetchCurrentAdmin();
  } catch (error) {
    logger.error("获取当前管理员信息失败", error);
  }
});
</script>

<template>
  <div class="navbar bg-[var(--el-bg-color)] shadow-xs shadow-[rgba(0,21,41,0.08)]">
    <LaySidebarTopCollapse
      v-if="device === 'mobile'"
      class="hamburger-container"
      :is-active="pureApp.sidebar.opened"
      @toggleClick="toggleSideBar"
    />

    <LaySidebarBreadCrumb
      v-if="layout !== 'mix' && device !== 'mobile'"
      class="breadcrumb-container"
    />

    <LayNavMix v-if="layout === 'mix'" />

    <div v-if="layout === 'vertical'" class="vertical-header-right">
      <!-- 菜单搜索 -->
      <LaySearch id="header-search" />
      <!-- 国际化 -->
      <el-dropdown id="header-translation" trigger="click">
        <button
          type="button"
          class="navbar-bg-hover w-[40px] h-[48px] flex-c border-0 bg-transparent cursor-pointer"
          :aria-label="t('buttons.pureSwitchLanguage') || 'Switch language'"
        >
          <GlobalizationIcon class="w-[18px] h-[18px] outline-hidden" />
        </button>
        <template #dropdown>
          <el-dropdown-menu class="translation">
            <el-dropdown-item
              :style="getDropdownItemStyle(locale, 'zh')"
              :class="['dark:text-white!', getDropdownItemClass(locale, 'zh')]"
              @click="translationCh"
            >
              <IconifyIconOffline
                v-show="locale === 'zh'"
                class="check-zh"
                :icon="Check"
              />
              简体中文
            </el-dropdown-item>
            <el-dropdown-item
              :style="getDropdownItemStyle(locale, 'en')"
              :class="['dark:text-white!', getDropdownItemClass(locale, 'en')]"
              @click="translationEn"
            >
              <span v-show="locale === 'en'" class="check-en">
                <IconifyIconOffline :icon="Check" />
              </span>
              English
            </el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
      <!-- 全屏 -->
      <LaySidebarFullScreen id="full-screen" />
      <!-- 消息通知 -->
      <LayNotice id="header-notice" />
      <!-- 退出登录 -->
      <el-dropdown trigger="click">
        <button
          type="button"
          class="el-dropdown-link navbar-bg-hover select-none border-0 bg-transparent"
        >
          <img :src="userStore.avatar || userAvatar" :style="avatarsStyle" />
          <p v-if="userStore.nickname || username" class="dark:text-white">
            {{ userStore.nickname || username }}
          </p>
        </button>
        <template #dropdown>
          <el-dropdown-menu class="logout">
            <el-dropdown-item @click="showProfileModal">
              <IconifyIconOffline :icon="User" style="margin: 5px" />
              {{ t("adminUser.profile") }}
            </el-dropdown-item>
            <el-dropdown-item @click="logout">
              <IconifyIconOffline
                :icon="LogoutCircleRLine"
                style="margin: 5px"
              />
              {{ t("buttons.pureLoginOut") }}
            </el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
      <button
        type="button"
        class="set-icon navbar-bg-hover border-0 bg-transparent"
        :title="t('buttons.pureOpenSystemSet')"
        :aria-label="t('buttons.pureOpenSystemSet')"
        @click="onPanel"
      >
        <IconifyIconOffline :icon="Setting" />
      </button>
    </div>
  </div>

  <!-- 个人信息模态框 -->
  <ProfileModal v-model:visible="profileModalVisible" />
</template>

<style lang="scss" scoped>
.navbar {
  width: 100%;
  height: 48px;
  overflow: hidden;

  .hamburger-container {
    float: left;
    height: 100%;
    line-height: 48px;
    cursor: pointer;
  }

  .vertical-header-right {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    min-width: 280px;
    height: 48px;
    color: var(--el-text-color-primary);

    .el-dropdown-link {
      display: flex;
      align-items: center;
      justify-content: space-around;
      height: 48px;
      padding: 10px;
      color: var(--el-text-color-primary);
      cursor: pointer;

      p {
        font-size: 14px;
      }

      img {
        width: 22px;
        height: 22px;
        border-radius: 50%;
      }
    }
  }

  .breadcrumb-container {
    float: left;
    margin-left: 16px;
  }
}

.translation {
  ::v-deep(.el-dropdown-menu__item) {
    padding: 5px 40px;
  }

  .check-zh {
    position: absolute;
    left: 20px;
  }

  .check-en {
    position: absolute;
    left: 20px;
  }
}

.logout {
  width: 120px;

  ::v-deep(.el-dropdown-menu__item) {
    display: inline-flex;
    flex-wrap: wrap;
    min-width: 100%;
  }
}
</style>

<script setup lang="ts">
import { useBoolean } from "../../hooks/useBoolean";
import SearchModal from "./components/SearchModal.vue";

const { bool: show, toggle } = useBoolean();
function handleSearch() {
  toggle();
}
</script>

<template>
  <div>
    <button
      type="button"
      class="search-container w-[40px] h-[48px] flex-c cursor-pointer navbar-bg-hover border-0 bg-transparent"
      aria-label="Search menus"
      @click="handleSearch"
    >
      <IconifyIconOffline icon="ri/search-line" />
    </button>
    <SearchModal v-model:value="show" />
  </div>
</template>

<template>
  <el-button link type="primary" class="collapsible-search-toggle" @click="model = !model">
    {{ model ? '收起筛选' : '展开筛选' }}
    <el-icon class="collapsible-search-toggle__icon" :class="{ 'is-open': model }">
      <ArrowDown />
    </el-icon>
  </el-button>
</template>

<script setup lang="ts">
import { ArrowDown } from '@element-plus/icons-vue';

const model = defineModel<boolean>({ default: false });
</script>

<style scoped>
.collapsible-search-toggle {
  font-size: 13px;
}

.collapsible-search-toggle__icon {
  margin-left: 2px;
  transition: transform 0.2s ease;
}

.collapsible-search-toggle__icon.is-open {
  transform: rotate(180deg);
}
</style>

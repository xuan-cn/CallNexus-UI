<template>
  <el-select :model-value="modelValue" filterable class="w-full" placeholder="请选择来电号码库" @change="emit('update:modelValue', $event)">
    <el-option v-for="list in callerNumberOptions" :key="list.id" :label="list.enabled ? list.name : `${list.name}（停用）`" :value="list.id!" />
  </el-select>
</template>
<script setup lang="ts">
import type { IvrCallerNumberList } from '@/api/callcenter/ivr-flow/types';

defineProps<{ modelValue?: string | number; callerNumberOptions?: IvrCallerNumberList[] }>();
const emit = defineEmits<{ (event: 'update:modelValue', value: string | number): void }>();
</script>

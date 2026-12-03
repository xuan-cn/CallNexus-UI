<template>
  <el-select
    :model-value="values[field.fieldCode]"
    :multiple="field.fieldType === 'MULTI_SELECT'"
    :disabled="waitingForParent"
    :placeholder="waitingForParent ? '请先选择' + (parent?.fieldName || '上级选项') : field.placeholder || '请选择'"
    :no-data-text="field.parentFieldCode ? '该上级选项暂无可选项' : '暂无选项'"
    clearable
    filterable
    style="width: 100%"
    @update:model-value="updateValue"
  >
    <el-option v-for="option in options" :key="option.value" :label="option.label" :value="option.value" />
  </el-select>
</template>

<script setup lang="ts">
import type { FormField } from '@/api/callcenter/form-template/types';

const props = defineProps<{ field: FormField; fields: FormField[]; values: Record<string, any> }>();
const parent = computed(() => props.fields.find((field) => field.fieldCode === props.field.parentFieldCode));
const waitingForParent = computed(() => {
  if (!props.field.parentFieldCode) return false;
  const value = props.values[props.field.parentFieldCode];
  return !parent.value?.options.some((option) => option.value === value);
});
const availableOptions = (field: FormField, values: Record<string, unknown>) => {
  const parentValue = field.parentFieldCode && values[field.parentFieldCode];
  return field.options.filter(
    (option) =>
      option.label &&
      option.value &&
      (!field.parentFieldCode || (typeof parentValue === 'string' && option.parentOptionValues?.includes(parentValue)))
  );
};
const options = computed(() => availableOptions(props.field, props.values));
const updateValue = (value: unknown) => {
  const { fields, field, values } = props;
  values[field.fieldCode] = value;
  for (const child of fields) {
    if (child.parentFieldCode !== field.fieldCode) continue;
    if (!availableOptions(child, values).some((option) => option.value === values[child.fieldCode])) {
      values[child.fieldCode] = '';
    }
  }
};
</script>

<template>
  <el-button v-hasPermi="['callcenter:ivr-flow:update']" plain @click="open">来电号码库</el-button>
  <el-dialog v-model="visible" title="来电号码库" width="min(620px, 95vw)">
    <el-alert
      title="号码库可在多个 IVR 流程复用。保存后对新来电生效；停用后，引用此号码库的节点走未命中出口。"
      type="info"
      :closable="false"
      class="mb-4"
    />
    <el-form v-loading="loading" label-position="top" @submit.prevent>
      <el-form-item label="选择要维护的号码库">
        <el-select v-model="selection" filterable class="w-full" @change="loadSelection">
          <el-option label="新建号码库" value="" />
          <el-option v-for="entry in lists" :key="entry.id" :label="entry.enabled ? entry.name : `${entry.name}（停用）`" :value="String(entry.id)" />
        </el-select>
      </el-form-item>
      <el-form-item label="名称" required>
        <el-input v-model="form.name" maxlength="80" placeholder="例如：市政府及内部人员" />
      </el-form-item>
      <el-form-item label="来电号码">
        <el-input v-model="form.callerNumbers" type="textarea" :rows="8" :maxlength="12000" placeholder="每行一个号码。固话请带来电显示中的区号。" />
      </el-form-item>
      <el-form-item label="启用">
        <el-switch v-model="form.enabled" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">关闭</el-button>
      <el-button type="primary" :loading="saving" :disabled="loading || !form.name.trim()" @click="save">保存</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ElMessage } from 'element-plus';
import { listIvrCallerNumbers, saveIvrCallerNumbers } from '@/api/callcenter/ivr-flow';
import type { IvrCallerNumberList } from '@/api/callcenter/ivr-flow/types';

const emit = defineEmits<{ changed: [] }>();
const visible = ref(false);
const loading = ref(false);
const saving = ref(false);
const selection = ref('');
const lists = ref<IvrCallerNumberList[]>([]);
const emptyForm = (): IvrCallerNumberList => ({ name: '', callerNumbers: '', enabled: true });
const form = ref<IvrCallerNumberList>(emptyForm());

const loadSelection = () => {
  const entry = lists.value.find((item) => String(item.id) === selection.value);
  form.value = entry ? { ...entry } : emptyForm();
};

const open = async () => {
  visible.value = true;
  loading.value = true;
  try {
    lists.value = (await listIvrCallerNumbers()).data || [];
    selection.value = lists.value.length ? String(lists.value[0].id) : '';
    loadSelection();
  } finally {
    loading.value = false;
  }
};

const save = async () => {
  if (!form.value.name.trim()) return;
  saving.value = true;
  try {
    await saveIvrCallerNumbers(form.value);
    ElMessage.success('号码库已保存');
    visible.value = false;
    emit('changed');
  } finally {
    saving.value = false;
  }
};
</script>

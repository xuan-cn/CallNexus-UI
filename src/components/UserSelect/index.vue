<template>
  <div>
    <el-dialog
      v-model="userDialog.visible.value"
      width="1020px"
      append-to-body
      align-center
      destroy-on-close
      class="user-select-dialog"
      :close-on-click-modal="false"
    >
      <template #header>
        <div class="user-select-dialog__head">
          <strong>{{ userDialog.title.value }}</strong>
          <p>按部门浏览，或用姓名、手机号搜索后勾选</p>
        </div>
      </template>

      <div class="user-select-layout">
        <aside class="user-select-dept">
          <div class="user-select-dept__head">
            <span>组织部门</span>
            <el-input
              v-model="deptName"
              placeholder="筛选部门"
              prefix-icon="Search"
              clearable
              size="small"
            />
          </div>
          <div class="user-select-dept__tree-wrap">
            <el-tree
              ref="deptTreeRef"
              class="user-select-dept__tree"
              node-key="id"
              :data="deptOptions"
              :props="{ label: 'label', children: 'children' } as any"
              :expand-on-click-node="false"
              :filter-node-method="filterNode"
              :indent="12"
              highlight-current
              default-expand-all
              @node-click="handleNodeClick"
            >
              <template #default="{ data }">
                <span class="user-select-dept__node" :title="data.label">{{ data.label }}</span>
              </template>
            </el-tree>
          </div>
        </aside>

        <section class="user-select-main">
          <div class="user-select-search">
            <el-form ref="queryFormRef" :model="queryParams" :inline="true" size="small" @submit.prevent>
              <el-form-item label="用户名称" prop="userName">
                <el-input
                  v-model="queryParams.userName"
                  placeholder="账号/名称"
                  clearable
                  style="width: 148px"
                  @keyup.enter="handleQuery"
                />
              </el-form-item>
              <el-form-item label="手机号码" prop="phonenumber">
                <el-input
                  v-model="queryParams.phonenumber"
                  placeholder="手机号"
                  clearable
                  style="width: 148px"
                  @keyup.enter="handleQuery"
                />
              </el-form-item>
              <el-form-item>
                <el-button type="primary" icon="Search" @click="handleQuery">搜索</el-button>
                <el-button icon="Refresh" @click="() => resetQuery()">重置</el-button>
              </el-form-item>
            </el-form>
          </div>

          <div v-loading="loading" class="user-select-table-wrap">
            <vxe-table
              ref="tableRef"
              height="100%"
              border
              show-overflow
              size="small"
              :data="userList"
              :row-config="{ keyField: 'userId', isHover: true }"
              :checkbox-config="{ reserve: true, trigger: 'row', highlight: true, showHeader: prop.multiple }"
              :empty-text="listError || '暂无人员'"
              @checkbox-all="handleCheckboxAll"
              @checkbox-change="handleCheckboxChange"
            >
              <vxe-column type="checkbox" width="48" align="center" />
              <vxe-column key="userName" title="账号" align="left" field="userName" min-width="110" />
              <vxe-column key="nickName" title="姓名" align="left" field="nickName" min-width="100" />
              <vxe-column key="deptName" title="部门" align="left" field="deptName" min-width="120" />
              <vxe-column key="phonenumber" title="手机" align="center" field="phonenumber" width="120" />
              <vxe-column key="status" title="状态" align="center" width="80">
                <template #default="scope">
                  <dict-tag :options="sys_normal_disable" :value="scope.row.status" />
                </template>
              </vxe-column>
            </vxe-table>
          </div>

          <pagination
            v-show="total > 0"
            v-model:page="queryParams.pageNum"
            v-model:limit="queryParams.pageSize"
            :total="total"
            :page-sizes="[10, 20, 50]"
            layout="total, sizes, prev, pager, next"
            :auto-scroll="false"
            class="user-select-pager"
            @pagination="pageList"
          />
        </section>
      </div>

      <template #footer>
        <div class="user-select-dialog__footer">
          <div class="user-select-picked">
            <template v-if="selectUserList.length">
              <span class="user-select-picked__label">已选 {{ selectUserList.length }}</span>
              <div class="user-select-picked__tags">
                <el-tag
                  v-for="user in selectUserList"
                  :key="user.userId"
                  closable
                  type="primary"
                  effect="plain"
                  size="small"
                  @close="handleCloseTag(user)"
                >
                  {{ user.nickName || user.userName }}
                </el-tag>
              </div>
            </template>
            <span v-else class="user-select-dialog__hint">
              <template v-if="prop.multiple">可多选，勾选后点确定</template>
              <template v-else>单选一名责任人</template>
            </span>
          </div>
          <div class="user-select-dialog__actions">
            <el-button size="small" @click="close">取消</el-button>
            <el-button size="small" type="primary" @click="confirm">确定</el-button>
          </div>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import api from '@/api/system/user';
import { UserQuery, UserVO } from '@/api/system/user/types';
import { DeptTreeVO, DeptVO } from '@/api/system/dept/types';
import { VxeTableInstance } from 'vxe-table';
import useDialog from '@/hooks/useDialog';

interface PropType {
  modelValue?: UserVO[] | UserVO | undefined;
  multiple?: boolean;
  data?: string | number | (string | number)[] | undefined;
  userIds?: string | number | (string | number)[] | undefined;
  /** 打开时默认选中并筛选该部门 */
  deptId?: string | number;
}
const prop = withDefaults(defineProps<PropType>(), {
  multiple: true,
  modelValue: undefined,
  data: undefined,
  userIds: undefined,
  deptId: undefined
});
const emit = defineEmits(['update:modelValue', 'confirmCallBack']);

const { proxy } = getCurrentInstance() as ComponentInternalInstance;
const { sys_normal_disable } = toRefs<any>(proxy?.useDict('sys_normal_disable'));

const userList = ref<UserVO[]>([]);
const loading = ref(true);
const listError = ref('');
const total = ref(0);
const dateRange = ref<[DateModelType, DateModelType]>(['', '']);
const deptName = ref('');
const deptOptions = ref<DeptTreeVO[]>([]);
const selectUserList = ref<UserVO[]>([]);

const deptTreeRef = ref<ElTreeInstance>();
const queryFormRef = ref<ElFormInstance>();
const tableRef = ref<VxeTableInstance<UserVO>>();

const userDialog = useDialog({
  title: '选择人员'
});

const queryParams = ref<UserQuery>({
  pageNum: 1,
  pageSize: 20,
  userName: '',
  phonenumber: '',
  status: '',
  deptId: '',
  roleId: '',
  userIds: ''
});

const defaultSelectUserIds = computed(() => computedIds(prop.data));

watchEffect(
  () => {
    deptTreeRef.value?.filter(deptName.value);
  },
  { flush: 'post' }
);

const confirm = () => {
  if (!selectUserList.value.length) {
    proxy?.$modal.msgWarning('请选择人员');
    return;
  }
  emit('update:modelValue', selectUserList.value);
  emit('confirmCallBack', selectUserList.value);
  userDialog.closeDialog();
};

const computedIds = (data) => {
  if (data === '' || data === null || data === undefined) {
    return [];
  }
  if (data instanceof Array) {
    return data.map((item) => String(item));
  } else if (typeof data === 'string') {
    return data.split(',');
  } else if (typeof data === 'number') {
    return [String(data)];
  }
  console.warn('<UserSelect> The data type of data should be array or string or number, but I received other');
  return [];
};

const filterNode = (value: string, data: any) => {
  if (!value) return true;
  return data.label.indexOf(value) !== -1;
};

const getTreeSelect = async () => {
  try {
    const res = await api.deptTreeSelect();
    deptOptions.value = res.data || [];
  } catch {
    deptOptions.value = [];
  }
};

const getList = async () => {
  loading.value = true;
  listError.value = '';
  queryParams.value.userIds = prop.userIds;
  try {
    const res = await api.listUser(proxy?.addDateRange(queryParams.value, dateRange.value));
    userList.value = res.rows || [];
    total.value = res.total || 0;
  } catch (error: any) {
    userList.value = [];
    total.value = 0;
    listError.value = error?.message || '加载失败，请确认账号权限后重试';
  } finally {
    loading.value = false;
  }
};

const pageList = async () => {
  await getList();
  const users = userList.value.filter((item) => selectUserList.value.some((user) => user.userId === item.userId));
  await tableRef.value?.setCheckboxRow(users, true);
};

const handleNodeClick = (data: DeptVO) => {
  queryParams.value.deptId = data.id;
  handleQuery();
};

const handleQuery = () => {
  queryParams.value.pageNum = 1;
  getList();
};

const resetQuery = (refresh = true) => {
  dateRange.value = ['', ''];
  queryFormRef.value?.resetFields();
  queryParams.value.pageNum = 1;
  queryParams.value.deptId = prop.deptId != null && prop.deptId !== '' ? (prop.deptId as any) : undefined;
  deptTreeRef.value?.setCurrentKey(queryParams.value.deptId as any);
  refresh && handleQuery();
};

const handleCheckboxChange = (checked) => {
  if (!prop.multiple && checked.checked) {
    tableRef.value?.setCheckboxRow(selectUserList.value, false);
    selectUserList.value = [];
  }
  const row = checked.row;
  if (checked.checked) {
    selectUserList.value.push(row);
  } else {
    selectUserList.value = selectUserList.value.filter((item) => item.userId !== row.userId);
  }
};

const handleCheckboxAll = (checked) => {
  const rows = userList.value;
  if (checked.checked) {
    rows.forEach((row) => {
      if (!selectUserList.value.some((item) => item.userId === row.userId)) {
        selectUserList.value.push(row);
      }
    });
  } else {
    selectUserList.value = selectUserList.value.filter((item) => !rows.some((row) => row.userId === item.userId));
  }
};

const handleCloseTag = (user: UserVO) => {
  const index = selectUserList.value.findIndex((item) => item.userId === user.userId);
  if (index < 0) return;
  const rows = selectUserList.value[index];
  tableRef.value?.setCheckboxRow(rows, false);
  selectUserList.value.splice(index, 1);
};

const initSelectUser = async () => {
  if (defaultSelectUserIds.value.length > 0) {
    try {
      const { data } = await api.optionSelect(defaultSelectUserIds.value);
      selectUserList.value = data || [];
    } catch {
      selectUserList.value = [];
    }
    const users = userList.value.filter((item) => defaultSelectUserIds.value.includes(String(item.userId)));
    await nextTick(() => {
      tableRef.value?.setCheckboxRow(users, true);
    });
  }
};

const close = () => {
  userDialog.closeDialog();
};

watch(
  () => userDialog.visible.value,
  async (newValue: boolean) => {
    if (newValue) {
      await getTreeSelect();
      if (prop.deptId != null && prop.deptId !== '') {
        queryParams.value.deptId = prop.deptId as any;
      }
      await getList();
      await initSelectUser();
      await nextTick(() => {
        if (prop.deptId != null && prop.deptId !== '') {
          deptTreeRef.value?.setCurrentKey(prop.deptId as any);
        }
      });
    } else {
      tableRef.value?.clearCheckboxReserve();
      tableRef.value?.clearCheckboxRow();
      resetQuery(false);
      selectUserList.value = [];
      listError.value = '';
    }
  }
);

defineExpose({
  open: userDialog.openDialog,
  close: userDialog.closeDialog
});
</script>

<style scoped lang="scss">
.user-select-layout {
  display: grid;
  grid-template-columns: 240px minmax(0, 1fr);
  gap: 12px;
  flex: 1;
  width: 100%;
  min-height: 0;
  height: 100%;
}

.user-select-dept {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  border: 1px solid #e8ebf0;
  border-radius: 10px;
  background: linear-gradient(180deg, #f8fafc 0%, #f3f5f8 100%);

  &__head {
    display: flex;
    flex-direction: column;
    gap: 4px;
    flex-shrink: 0;
    padding: 8px 8px 6px;
    border-bottom: 1px solid #e8ebf0;

    > span {
      color: #6b7280;
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.02em;
    }
  }

  &__tree-wrap {
    flex: 1;
    min-height: 0;
    overflow-x: hidden;
    overflow-y: auto;
    padding: 6px 4px 16px 6px;

    &::-webkit-scrollbar {
      width: 5px;
    }
    &::-webkit-scrollbar-thumb {
      border-radius: 999px;
      background: #c9ced6;
    }
  }

  &__tree {
    background: transparent;

    :deep(.el-tree-node__content) {
      height: auto;
      min-height: 28px;
      align-items: flex-start;
      padding-top: 4px;
      padding-bottom: 4px;
      padding-right: 6px;
      border-radius: 5px;
    }

    :deep(.el-tree-node__expand-icon) {
      font-size: 12px;
      padding: 3px;
      margin-top: 1px;
    }

    :deep(.user-select-dept__node) {
      flex: 1;
      min-width: 0;
      white-space: normal;
      word-break: break-word;
      line-height: 1.35;
      font-size: 13px;
    }

    :deep(.el-tree-node.is-current > .el-tree-node__content) {
      background: var(--el-color-primary-light-9);
      color: var(--el-color-primary);
      font-weight: 600;
    }

    :deep(.el-tree-node__content:hover) {
      background: #eef2f7;
    }
  }

  &__node {
    display: inline-block;
    max-width: 100%;
    padding: 2px 0;
  }
}

.user-select-main {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

.user-select-search {
  flex-shrink: 0;
  padding: 4px 10px 0;
  border: 1px solid #e8ebf0;
  border-radius: 8px;
  background: #fff;

  :deep(.el-form) {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 4px;
  }

  :deep(.el-form-item) {
    margin-right: 10px;
    margin-bottom: 4px;
  }

  :deep(.el-form-item__label) {
    color: #6b7280;
    font-weight: 500;
  }
}

.user-select-picked {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 6px;
  min-width: 0;
  overflow: hidden;

  &__label {
    flex-shrink: 0;
    color: var(--el-color-primary);
    font-size: 12px;
    font-weight: 650;
    white-space: nowrap;
  }

  &__tags {
    display: flex;
    flex: 1;
    flex-wrap: nowrap;
    gap: 4px;
    min-width: 0;
    overflow-x: auto;
    overflow-y: hidden;
    padding-bottom: 1px;

    &::-webkit-scrollbar {
      height: 3px;
    }
    &::-webkit-scrollbar-thumb {
      border-radius: 999px;
      background: #c9ced6;
    }
  }
}

.user-select-table-wrap {
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
  border: 1px solid #e8ebf0;
  border-radius: 8px;
  background: #fff;
}

.user-select-pager.pagination-container {
  flex: 0 0 auto;
  height: 28px;
  margin: 0 !important;
  padding: 0 !important;
  overflow: hidden;
  background: transparent;

  :deep(.el-pagination) {
    display: flex;
    float: none;
    flex-wrap: nowrap;
    align-items: center;
    justify-content: flex-end;
    height: 28px;
    --el-pagination-button-height: 24px;
    --el-pagination-button-width: 24px;
    font-size: 12px;
  }

  :deep(.el-pagination__total),
  :deep(.el-pagination__sizes) {
    margin-right: 6px;
    font-size: 12px;
  }

  :deep(.el-select) {
    width: 90px;
  }

  :deep(.el-select .el-select__wrapper),
  :deep(.el-pagination .el-select .el-input__wrapper) {
    min-height: 24px;
    height: 24px;
  }
}
</style>

<style lang="scss">
.user-select-dialog.el-dialog {
  display: flex;
  flex-direction: column;
  height: min(760px, 88vh);
  max-height: 88vh;
  margin: 0 !important;
  border-radius: 14px;
  overflow: hidden;
  box-shadow: 0 18px 48px rgba(15, 23, 42, 0.16);

  .el-dialog__header {
    flex-shrink: 0;
    margin: 0;
    padding: 12px 16px 8px;
    border-bottom: 1px solid #eef0f3;
  }

  .el-dialog__body {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-height: 0;
    overflow: hidden;
    padding: 8px 16px;
  }

  .el-dialog__footer {
    position: relative;
    z-index: 2;
    flex-shrink: 0;
    padding: 8px 16px;
    border-top: 1px solid #eef0f3;
    background: #fafbfc;
  }
}

.user-select-dialog__head {
  strong {
    display: block;
    color: #111827;
    font-size: 15px;
    font-weight: 700;
  }

  p {
    margin: 2px 0 0;
    color: #6b7280;
    font-size: 12px;
    line-height: 1.3;
  }
}

.user-select-dialog__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 32px;
}

.user-select-dialog__hint {
  color: #9ca3af;
  font-size: 12px;
}

.user-select-dialog__actions {
  display: flex;
  gap: 6px;
}
</style>

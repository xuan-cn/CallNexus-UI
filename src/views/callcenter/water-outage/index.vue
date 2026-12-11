<template>
  <div class="app-container outage-page">
    <div class="outage-shell">
      <div class="outage-shell__header">
        <div class="page-heading">
          <h3>停水管理</h3>
          <p>计划 / 临时 / 欠费三类模板 · GIS 圈选受影响户号</p>
        </div>
        <div class="page-actions">
          <el-button @click="openAffectedUsersPage">受影响用户查询</el-button>
          <el-button @click="reload">刷新</el-button>
          <el-button type="primary" icon="Plus" @click="openCreate">新增停水通知</el-button>
        </div>
      </div>

      <div class="filter-bar">
        <div class="type-tabs">
          <button
            v-for="item in typeFilterOptions"
            :key="item.value"
            type="button"
            class="type-tab"
            :class="{ active: query.templateCode === item.value }"
            @click="switchType(item.value)"
          >
            <span class="type-dot" :class="`type-dot--${item.value || 'all'}`" />
            {{ item.label }}
          </button>
        </div>
        <div class="filter-right">
          <el-select v-model="query.status" clearable placeholder="状态" class="filter-status" @change="reload">
            <el-option v-for="item in OUTAGE_STATUS_OPTIONS" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
          <el-input
            v-model="query.keyword"
            clearable
            placeholder="标题 / 事由 / 范围"
            class="filter-keyword"
            @keyup.enter="reload"
          >
            <template #prefix>
              <el-icon><Search /></el-icon>
            </template>
          </el-input>
          <el-button type="primary" @click="reload">查询</el-button>
        </div>
      </div>

      <div class="table-panel">
        <el-table
          v-loading="loading"
          :data="rows"
          size="small"
          class="outage-table"
          empty-text="暂无停水通知，点击右上角新增"
        >
          <el-table-column label="类型" width="96">
            <template #default="{ row }">
              <span class="type-chip" :class="`type-chip--${row.templateCode}`">
                {{ row.templateLabel || templateLabel(row.templateCode) }}
              </span>
            </template>
          </el-table-column>
          <el-table-column label="标题" min-width="160" show-overflow-tooltip>
            <template #default="{ row }">
              <span class="notice-title">{{ row.title || '未命名通知' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="影响范围" min-width="160" show-overflow-tooltip>
            <template #default="{ row }">
              <span class="scope-text">{{ row.impactScope || '—' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="停水时段" width="210">
            <template #default="{ row }">
              <span class="time-text">{{ shortTime(row.startTime) || '—' }} ~ {{ shortTime(row.endTime) || '—' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="84" align="center">
            <template #default="{ row }">
              <span class="status-dot" :class="`status-dot--${row.status}`">
                {{ row.statusLabel || statusLabel(row.status) }}
              </span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="170" align="right">
            <template #default="{ row }">
              <div class="row-actions">
                <el-button
                  v-if="row.status === 'DRAFT' || row.status === 'ACTIVE'"
                  link
                  type="primary"
                  @click="openEdit(row)"
                  >编辑</el-button
                >
                <el-button v-else link type="primary" @click="openView(row)">查看</el-button>
                <el-button v-if="row.status === 'DRAFT'" link type="success" @click="doActivate(row)">生效</el-button>
                <el-button v-if="row.status === 'ACTIVE'" link type="warning" @click="doRestore(row)">通水</el-button>
                <el-dropdown trigger="click" @command="(cmd) => onMoreCommand(cmd, row)">
                  <el-button link>更多</el-button>
                  <template #dropdown>
                    <el-dropdown-menu>
                      <el-dropdown-item command="view">查看</el-dropdown-item>
                      <el-dropdown-item
                        v-if="row.status === 'DRAFT' || row.status === 'ACTIVE'"
                        command="void"
                        divided
                      >
                        作废
                      </el-dropdown-item>
                      <el-dropdown-item v-if="row.status !== 'ACTIVE'" command="remove" divided>
                        删除
                      </el-dropdown-item>
                    </el-dropdown-menu>
                  </template>
                </el-dropdown>
              </div>
            </template>
          </el-table-column>
        </el-table>

        <div class="pager">
          <el-pagination
            v-model:current-page="query.pageNum"
            v-model:page-size="query.pageSize"
            background
            small
            layout="total, sizes, prev, pager, next"
            :total="total"
            :page-sizes="[10, 20, 50]"
            @current-change="reload"
            @size-change="reload"
          />
        </div>
      </div>
    </div>

    <el-drawer
      v-model="dialog.visible"
      :title="dialog.title"
      size="960px"
      destroy-on-close
      append-to-body
      class="outage-drawer"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-position="top" :disabled="dialog.readonly" class="outage-form">
        <section class="form-section">
          <div class="section-label">停水类型</div>
          <el-form-item prop="templateCode" required class="mb-0">
            <div class="template-cards">
              <button
                v-for="item in OUTAGE_TEMPLATE_OPTIONS"
                :key="item.value"
                type="button"
                class="template-card"
                :class="{
                  active: form.templateCode === item.value,
                  locked: dialog.mode !== 'create'
                }"
                :disabled="dialog.mode !== 'create' && form.templateCode !== item.value"
                @click="pickTemplate(item.value)"
              >
                <strong>{{ item.label }}</strong>
                <span>{{ templateHint(item.value) }}</span>
              </button>
            </div>
          </el-form-item>
        </section>

        <section class="form-section">
          <div class="section-label">基本信息</div>
          <el-row :gutter="16">
            <el-col :span="24">
              <el-form-item label="标题" prop="title" required>
                <el-input v-model="form.title" maxlength="100" show-word-limit placeholder="请填写标题" />
              </el-form-item>
            </el-col>
          </el-row>

          <template v-if="form.templateCode === 'PLANNED'">
            <el-row :gutter="16">
              <el-col :span="24">
                <el-form-item label="停水事由" prop="reason" required>
                  <el-input v-model="form.reason" type="textarea" :rows="2" maxlength="500" show-word-limit placeholder="请填写停水事由" />
                </el-form-item>
              </el-col>
              <el-col :xs="24" :md="14">
                <el-form-item label="起止时间" prop="startTime" required>
                  <el-date-picker
                    v-model="timeRange"
                    type="datetimerange"
                    value-format="YYYY-MM-DD HH:mm:ss"
                    start-placeholder="开始"
                    end-placeholder="预计恢复"
                    style="width: 100%"
                  />
                </el-form-item>
              </el-col>
              <el-col :xs="24" :md="10">
                <el-form-item label="发布单位" prop="sourceUnit" required>
                  <el-input v-model="form.sourceUnit" placeholder="如：城北分公司" />
                </el-form-item>
              </el-col>
            </el-row>
          </template>

          <template v-else-if="form.templateCode === 'TEMPORARY'">
            <el-form-item label="子模板" prop="subTemplate" required>
              <el-radio-group v-model="form.subTemplate" class="sub-radio">
                <el-radio-button v-for="item in TEMPORARY_SUB_OPTIONS" :key="item.value" :value="item.value">{{
                  item.label
                }}</el-radio-button>
              </el-radio-group>
            </el-form-item>
            <el-row :gutter="16">
              <el-col :span="24">
                <el-form-item label="停水事由" prop="reason" required>
                  <el-input v-model="form.reason" type="textarea" :rows="2" placeholder="请填写停水事由" />
                </el-form-item>
              </el-col>
              <el-col :xs="24" :md="8">
                <el-form-item label="预计小时">
                  <el-input-number v-model="form.expectedHours" :min="0" :max="720" :step="0.5" style="width: 100%" />
                </el-form-item>
              </el-col>
              <el-col :xs="24" :md="16">
                <el-form-item label="起止时间" prop="startTime" required>
                  <el-date-picker
                    v-model="timeRange"
                    type="datetimerange"
                    value-format="YYYY-MM-DD HH:mm:ss"
                    start-placeholder="开始"
                    end-placeholder="预计恢复"
                    style="width: 100%"
                  />
                </el-form-item>
              </el-col>
              <el-col v-if="form.subTemplate === 'REPAIR_VALVE'" :xs="24" :md="12">
                <el-form-item label="关阀位置">
                  <el-input v-model="form.extra.valveLocation" placeholder="如：某某路某某号阀门" />
                </el-form-item>
              </el-col>
              <el-col v-if="form.subTemplate === 'REPAIR_VALVE'" :xs="24" :md="12">
                <el-form-item label="影响片区">
                  <el-input v-model="form.impactScope" placeholder="文字描述影响片区" />
                </el-form-item>
              </el-col>
              <el-col v-if="form.subTemplate === 'BOOSTER_CLEAN'" :xs="24" :md="12">
                <el-form-item label="加压站名称">
                  <el-input v-model="form.extra.boosterName" />
                </el-form-item>
              </el-col>
              <el-col v-if="form.subTemplate === 'BOOSTER_CLEAN'" :xs="24" :md="12">
                <el-form-item label="影响范围">
                  <el-input v-model="form.impactScope" />
                </el-form-item>
              </el-col>
            </el-row>
          </template>

          <template v-else-if="form.templateCode === 'ARREARS'">
            <el-row :gutter="16">
              <el-col :span="24">
                <el-form-item label="批次备注" prop="reason" required>
                  <el-input v-model="form.reason" type="textarea" :rows="2" placeholder="请填写欠费停水批次说明" />
                </el-form-item>
              </el-col>
              <el-col :span="24">
                <el-form-item label="起止时间" prop="startTime" required>
                  <el-date-picker
                    v-model="timeRange"
                    type="datetimerange"
                    value-format="YYYY-MM-DD HH:mm:ss"
                    start-placeholder="停水开始"
                    end-placeholder="预计恢复（可空）"
                    style="width: 100%"
                  />
                </el-form-item>
              </el-col>
            </el-row>
          </template>
        </section>

        <section v-if="form.templateCode === 'PLANNED'" class="form-section">
          <div class="section-label">影响范围 · {{ mapSource === 'GIS' ? '威派格 GIS' : '地图圈选' }}</div>
          <div class="map-panel">
            <div class="map-panel__toolbar">
              <div>
                <strong>画范围</strong>
                <p>{{ mapHint }}</p>
              </div>
              <el-button type="primary" plain size="small" :disabled="mapLoading || dialog.readonly || !mapUrl" @click="reloadMap">
                {{ mapLoading ? '加载中…' : mapVisible ? '重新加载地图' : '加载地图' }}
              </el-button>
            </div>
            <iframe
              v-if="mapUrl && mapVisible"
              ref="mapFrameRef"
              :src="mapUrl"
              class="map-frame"
              title="outage-map"
            />
            <div v-else class="map-placeholder">
              <el-icon :size="28"><Location /></el-icon>
              <span>{{ mapPlaceholder }}</span>
            </div>
            <el-form-item label="影响区域摘要" class="map-fields mb-0">
              <el-input
                v-model="form.impactScope"
                type="textarea"
                :rows="2"
                maxlength="1000"
                show-word-limit
                placeholder="地图回填后可再改；也可直接手填"
              />
            </el-form-item>
            <div v-if="form.geomJson" class="map-meta">已接收范围几何 · {{ form.accounts.length }} 户</div>
          </div>
          <el-form-item label="应急取水点" class="mt-3">
            <el-select
              v-model="form.emergencyPoints"
              multiple
              filterable
              allow-create
              default-first-option
              placeholder="输入后回车添加，如：城北营业厅、某某加压站"
              style="width: 100%"
            />
          </el-form-item>
          <div v-if="form.accounts.length" class="account-preview">
            <div class="account-preview__head">
              <strong>圈选回传户号</strong>
              <span>共 {{ form.accounts.length }} 户{{ form.accounts.length > 50 ? '（预览前 50）' : '' }}</span>
            </div>
            <el-table :data="form.accounts.slice(0, 50)" size="small" max-height="200">
              <el-table-column prop="accountNo" label="户号" min-width="120" />
              <el-table-column prop="accountName" label="户名" min-width="100" />
              <el-table-column prop="address" label="地址" min-width="160" show-overflow-tooltip />
            </el-table>
          </div>
        </section>

        <section v-if="form.templateCode === 'TEMPORARY'" class="form-section">
          <div class="section-label">影响范围 · {{ mapSource === 'GIS' ? '威派格 GIS' : 'GIS 辅助' }}</div>
          <p class="section-hint">圈选或爆管分析后回传户号，供热线解答。</p>
          <div class="map-panel">
            <div class="map-panel__toolbar">
              <div>
                <strong>辅助画范围</strong>
                <p>{{ mapHint }}</p>
              </div>
              <el-button type="primary" plain size="small" :disabled="mapLoading || dialog.readonly || !mapUrl" @click="reloadMap">
                {{ mapLoading ? '加载中…' : mapVisible ? '重新加载地图' : '加载地图' }}
              </el-button>
            </div>
            <iframe
              v-if="mapUrl && mapVisible"
              ref="mapFrameRef"
              :src="mapUrl"
              class="map-frame"
              title="outage-map-temp"
            />
            <div v-else class="map-placeholder">
              <el-icon :size="28"><Location /></el-icon>
              <span>{{ mapPlaceholder }}</span>
            </div>
            <div v-if="form.geomJson || form.accounts.length" class="map-meta">
              {{ form.geomJson ? '已接收范围几何' : '已回传户号' }} · {{ form.accounts.length }} 户
            </div>
          </div>
          <div v-if="form.accounts.length" class="account-preview">
            <div class="account-preview__head">
              <strong>地图回传户号</strong>
              <span>共 {{ form.accounts.length }} 户</span>
            </div>
            <el-table :data="form.accounts.slice(0, 50)" size="small" max-height="200">
              <el-table-column prop="accountNo" label="户号" min-width="120" />
              <el-table-column prop="accountName" label="户名" min-width="100" />
              <el-table-column prop="address" label="地址" min-width="160" show-overflow-tooltip />
            </el-table>
          </div>
        </section>

        <section v-if="form.templateCode === 'ARREARS'" class="form-section arrears-section">
          <div class="section-label-row">
            <div class="section-label mb-0">户号名单</div>
            <span class="section-chip" :class="{ ready: form.accounts.length > 0 }">
              {{ form.accounts.length > 0 ? `已就绪 ${form.accounts.length} 户` : '待导入' }}
            </span>
          </div>
          <p class="section-hint">直接使用营收欠费导出表，保存后写入户号子表，供热线查询。</p>

          <div class="import-panel arrears-import">
            <div class="import-panel__toolbar">
              <div class="import-panel__title">
                <span class="import-panel__icon" aria-hidden="true">
                  <el-icon :size="16"><Document /></el-icon>
                </span>
                <div>
                  <strong>Excel 导入</strong>
                  <p>支持 .xlsx / .xls · 列对齐营收名单</p>
                </div>
              </div>
              <div class="import-actions">
                <el-button plain icon="Download" @click="downloadTemplate">下载模板</el-button>
                <el-upload
                  :key="`replace-${importUploadKey}`"
                  ref="importUploadRef"
                  :auto-upload="false"
                  :limit="1"
                  accept=".xlsx,.xls"
                  :on-change="(f) => onImportFile(f, 'replace')"
                  :on-exceed="(files) => onImportExceed(files, 'replace')"
                  :show-file-list="false"
                  :disabled="dialog.readonly || importing"
                >
                  <el-button type="primary" plain icon="Upload" :loading="importing" :disabled="dialog.readonly">
                    {{ form.accounts.length ? '重新导入' : '选择 Excel' }}
                  </el-button>
                </el-upload>
                <el-upload
                  v-if="form.accounts.length"
                  :key="`append-${importUploadKey}`"
                  ref="appendUploadRef"
                  :auto-upload="false"
                  :limit="1"
                  accept=".xlsx,.xls"
                  :on-change="(f) => onImportFile(f, 'append')"
                  :on-exceed="(files) => onImportExceed(files, 'append')"
                  :show-file-list="false"
                  :disabled="dialog.readonly || importing"
                >
                  <el-button plain icon="Plus" :loading="importing" :disabled="dialog.readonly">追加导入</el-button>
                </el-upload>
                <el-button
                  v-if="form.accounts.length && !dialog.readonly"
                  text
                  type="danger"
                  @click="clearAccounts"
                >
                  清空
                </el-button>
              </div>
            </div>

            <div v-if="form.accounts.length" class="arrears-stats">
              <div class="arrears-stat">
                <span>有效户数</span>
                <strong>{{ form.accounts.length }}</strong>
              </div>
              <div class="arrears-stat">
                <span>欠费合计</span>
                <strong>¥ {{ arrearsAmountTotal }}</strong>
              </div>
              <div class="arrears-stat">
                <span>预览</span>
                <strong>{{ Math.min(form.accounts.length, 50) }} 条</strong>
              </div>
            </div>

            <template v-if="form.accounts.length">
              <div class="arrears-table-wrap">
                <el-table
                  class="arrears-table"
                  :data="form.accounts.slice(0, 50)"
                  size="small"
                  max-height="320"
                  stripe
                  table-layout="auto"
                >
                  <el-table-column type="index" label="#" width="48" />
                  <el-table-column prop="accountNo" label="户号" min-width="100" />
                  <el-table-column prop="accountName" label="用户姓名" min-width="88" />
                  <el-table-column prop="meterNo" label="水表编号" min-width="120" show-overflow-tooltip />
                  <el-table-column prop="arrearsMonths" label="欠费月数" width="88" align="right" />
                  <el-table-column prop="arrearsPeriod" label="欠费周期" min-width="128" />
                  <el-table-column prop="arrearsAmount" label="欠费合计" width="96" align="right" />
                  <el-table-column prop="address" label="用户地址" min-width="160" show-overflow-tooltip />
                  <el-table-column prop="phone" label="联系电话" min-width="120" />
                  <el-table-column v-if="!dialog.readonly" label="操作" width="72" fixed="right" align="center">
                    <template #default="{ $index }">
                      <el-button text type="danger" @click="removeAccountAt($index)">删除</el-button>
                    </template>
                  </el-table-column>
                </el-table>
              </div>
              <div class="arrears-foot">
                {{
                  form.accounts.length > 50
                    ? '仅预览前 50 条，保存后全量写入子表'
                    : '保存草稿 / 生效后写入户号子表'
                }}
              </div>
            </template>

            <div v-else class="import-dropzone" :class="{ busy: importing }">
              <div class="import-dropzone__visual">
                <el-icon :size="28"><UploadFilled /></el-icon>
              </div>
              <strong>{{ importing ? '正在解析名单…' : '上传营收欠费 Excel' }}</strong>
              <p>必填：户号、用户姓名、水表编号、欠费月份、欠费周期、欠费金额、用户地址、联系电话（缺项行跳过；备注可选）</p>
              <ol class="import-steps">
                <li>下载模板或直接用营收导出</li>
                <li>选择 Excel 预览校验</li>
                <li>保存草稿 / 生效写入子表</li>
              </ol>
            </div>
          </div>
        </section>
      </el-form>

      <template #footer>
        <div class="drawer-footer">
          <el-button @click="dialog.visible = false">关闭</el-button>
          <template v-if="!dialog.readonly">
            <el-button :loading="saving" @click="submit('DRAFT')">保存草稿</el-button>
            <el-button type="primary" :loading="saving" @click="submit('ACTIVE')">保存并生效</el-button>
          </template>
        </div>
      </template>
    </el-drawer>
  </div>
</template>

<script setup lang="ts" name="WaterOutage">
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  ElMessage,
  ElMessageBox,
  type FormInstance,
  type FormRules,
  type UploadFile,
  type UploadInstance,
  type UploadRawFile
} from 'element-plus';
import { Document, Location, Search, UploadFilled } from '@element-plus/icons-vue';
import {
  OUTAGE_STATUS_OPTIONS,
  OUTAGE_TEMPLATE_OPTIONS,
  TEMPORARY_SUB_OPTIONS,
  activateWaterOutageNotice,
  createWaterOutageNotice,
  downloadWaterOutageImportTemplate,
  getWaterOutageMapUrl,
  getWaterOutageNotice,
  listWaterOutageNotices,
  previewWaterOutageImport,
  removeWaterOutageNotice,
  restoreWaterOutageNotice,
  updateWaterOutageNotice,
  voidWaterOutageNotice,
  type WaterOutageAccountItem,
  type WaterOutageNotice,
  type WaterOutageSaveRequest
} from '@/api/callcenter/water-outage';

const router = useRouter();
const loading = ref(false);
const saving = ref(false);
const importing = ref(false);
const importUploadRef = ref<UploadInstance>();
const appendUploadRef = ref<UploadInstance>();
const importUploadKey = ref(0);
const rows = ref<WaterOutageNotice[]>([]);
const total = ref(0);
const formRef = ref<FormInstance>();
const mapUrl = ref('');
const mapSource = ref('');
const mapConfigured = ref(false);
const mapMessage = ref('');
const mapVisible = ref(false);
const mapLoading = ref(false);
const mapFrameRef = ref<HTMLIFrameElement | null>(null);

const mapHint = computed(() => {
  if (mapUrl.value && mapSource.value === 'GIS') {
    return '打开后绘制范围或爆管分析，完成后自动回传户号与几何';
  }
  if (mapUrl.value) {
    return '打开地图后圈选，完成后回传摘要、几何与户号';
  }
  if (mapConfigured.value && mapSource.value === 'GIS') {
    return 'GIS 已配置，但当前环境访问不到内网地图服务，可先手填影响区域摘要';
  }
  return '尚未配置 GIS / 地图入口，可先手填影响区域摘要';
});

const mapPlaceholder = computed(() => {
  if (mapUrl.value) {
    return mapSource.value === 'GIS' ? '点击右上角加载受影响用户地图' : '点击右上角加载地图';
  }
  if (mapConfigured.value && mapSource.value === 'GIS') {
    return mapMessage.value
      ? `内网 GIS 暂不可达：${mapMessage.value}`
      : '内网 GIS 暂不可达（后端需能访问供水对接里配置的 GIS 地址），可先手填范围与户号';
  }
  return '请在「供水对接」配置威派格 GIS（平台 GIS）或计划停水地图 URL';
});

const typeFilterOptions = [{ value: '', label: '全部' }, ...OUTAGE_TEMPLATE_OPTIONS];

const query = reactive({
  templateCode: '',
  status: '',
  keyword: '',
  pageNum: 1,
  pageSize: 20
});

const dialog = reactive({
  visible: false,
  title: '',
  mode: 'create' as 'create' | 'edit' | 'view',
  readonly: false,
  id: undefined as number | string | undefined
});

const emptyForm = (): WaterOutageSaveRequest & {
  emergencyPoints: string[];
  accounts: WaterOutageAccountItem[];
  extra: Record<string, any>;
} => ({
  templateCode: 'PLANNED',
  subTemplate: 'REPAIR_VALVE',
  title: '',
  reason: '',
  sourceUnit: '西宁供水（集团）有限责任公司',
  startTime: undefined,
  endTime: undefined,
  expectedHours: undefined,
  impactScope: '',
  geomJson: '',
  emergencyPoints: [],
  accounts: [],
  extra: {}
});

const form = reactive(emptyForm());

const timeRange = computed({
  get: () => (form.startTime || form.endTime ? [form.startTime || '', form.endTime || ''] : null),
  set: (val: string[] | null) => {
    form.startTime = val?.[0] || undefined;
    form.endTime = val?.[1] || undefined;
  }
});

const arrearsAmountTotal = computed(() => {
  const sum = (form.accounts || []).reduce((acc, row) => {
    const n = Number(row.arrearsAmount);
    return acc + (Number.isFinite(n) ? n : 0);
  }, 0);
  return sum.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
});

/** 三类停水共用：类型/标题/事由/开始时间必填；计划另需发布单位；临时另需子模板；欠费生效另需户号 */
const pendingSubmitStatus = ref<'DRAFT' | 'ACTIVE'>('DRAFT');

const rules: FormRules = {
  templateCode: [{ required: true, message: '请选择停水类型', trigger: 'change' }],
  subTemplate: [
    {
      validator: (_r, _v, cb) => {
        if (form.templateCode === 'TEMPORARY' && !form.subTemplate) cb(new Error('请选择子模板'));
        else cb();
      },
      trigger: 'change'
    }
  ],
  title: [{ required: true, message: '请填写标题', trigger: 'blur' }],
  reason: [
    {
      validator: (_r, _v, cb) => {
        if (!String(form.reason || '').trim()) {
          cb(new Error(form.templateCode === 'ARREARS' ? '请填写批次备注' : '请填写停水事由'));
        } else cb();
      },
      trigger: 'blur'
    }
  ],
  startTime: [
    {
      validator: (_r, _v, cb) => {
        if (!form.startTime) cb(new Error('请选择停水开始时间'));
        else cb();
      },
      trigger: 'change'
    }
  ],
  sourceUnit: [
    {
      validator: (_r, _v, cb) => {
        if (form.templateCode === 'PLANNED' && !String(form.sourceUnit || '').trim()) {
          cb(new Error('请填写发布单位'));
        } else cb();
      },
      trigger: 'blur'
    }
  ]
};

const templateLabel = (code?: string) => OUTAGE_TEMPLATE_OPTIONS.find((i) => i.value === code)?.label || code || '-';
const statusLabel = (code?: string) => OUTAGE_STATUS_OPTIONS.find((i) => i.value === code)?.label || code || '-';
const templateHint = (code: string) => {
  if (code === 'PLANNED') return '天地图画范围';
  if (code === 'TEMPORARY') return '维修 / 加压站';
  return 'Excel 导入户号';
};
const shortTime = (value?: string) => {
  if (!value) return '';
  return value.length >= 16 ? value.slice(0, 16) : value;
};
const onMoreCommand = (command: string, row: WaterOutageNotice) => {
  if (command === 'view') openView(row);
  else if (command === 'void') doVoid(row);
  else if (command === 'remove') doRemove(row);
};

const openAffectedUsersPage = () => {
  router.push('/callcenter/water-affected-users');
};

const switchType = (value: string) => {
  query.templateCode = value;
  query.pageNum = 1;
  reload();
};

const pickTemplate = (value: string) => {
  if (dialog.mode !== 'create' || dialog.readonly) return;
  form.templateCode = value;
  onTemplateChange();
};

const reload = async () => {
  loading.value = true;
  try {
    const data = await listWaterOutageNotices({ ...query });
    rows.value = data.rows;
    total.value = data.total;
  } finally {
    loading.value = false;
  }
};

/** 文档第6点：编辑回显时把 geometry / burstPoint 拼进 hash */
const appendGisEchoParams = (
  rawUrl: string,
  opts: { geometry?: string | object | null; burstPoint?: unknown } = {}
) => {
  if (!rawUrl) return rawUrl;
  try {
    const hashIndex = rawUrl.indexOf('#');
    const beforeHash = hashIndex >= 0 ? rawUrl.slice(0, hashIndex) : rawUrl;
    let hash = hashIndex >= 0 ? rawUrl.slice(hashIndex + 1) : '/queryAffectedUsers';
    if (!hash.startsWith('/')) hash = `/${hash}`;
    const qIdx = hash.indexOf('?');
    const path = qIdx >= 0 ? hash.slice(0, qIdx) : hash;
    const params = new URLSearchParams(qIdx >= 0 ? hash.slice(qIdx + 1) : '');

    const geom = opts.geometry;
    if (geom != null && geom !== '') {
      const geomStr = typeof geom === 'string' ? geom.trim() : JSON.stringify(geom);
      if (geomStr) params.set('geometry', geomStr);
    }
    const bp = opts.burstPoint;
    if (bp != null && bp !== '') {
      if (Array.isArray(bp)) {
        if (bp.length >= 2) params.set('burstPoint', `${bp[0]},${bp[1]}`);
      } else {
        params.set('burstPoint', String(bp));
      }
    }
    const qs = params.toString();
    return `${beforeHash}#${path}${qs ? `?${qs}` : ''}`;
  } catch {
    return rawUrl;
  }
};

const resolveMapAllowedOrigin = () => {
  try {
    if (mapUrl.value) return new URL(mapUrl.value).origin;
  } catch {
    /* ignore */
  }
  return 'http://198.40.1.2:8877';
};

let mapUrlInflight: Promise<boolean> | null = null;

const loadMapUrl = async (opts: { silent?: boolean } = {}) => {
  // 欠费停水不依赖地图，避免打开抽屉时反复打 GIS 超时
  if (form.templateCode === 'ARREARS') {
    return false;
  }
  if (mapUrlInflight) {
    return mapUrlInflight;
  }
  mapLoading.value = true;
  mapUrlInflight = (async () => {
    try {
      const data = await getWaterOutageMapUrl();
      let url = data?.mapUrl || '';
      mapSource.value = data?.source || '';
      mapConfigured.value = Boolean(data?.configured);
      mapMessage.value = data?.message || '';
      if (url && mapSource.value === 'GIS') {
        url = appendGisEchoParams(url, {
          geometry: form.geomJson,
          burstPoint: form.extra?.burstPoint
        });
      }
      mapUrl.value = url;
      if (!mapUrl.value && !opts.silent) {
        if (mapConfigured.value && mapSource.value === 'GIS') {
          ElMessage.warning(mapMessage.value || 'GIS 已配置，但内网地址当前不可达，可先手填范围');
        } else {
          ElMessage.warning('未配置地图入口：请检查供水对接「受影响用户GIS」或「计划停水地图」');
        }
      }
      return Boolean(mapUrl.value);
    } catch (e: any) {
      mapUrl.value = '';
      mapSource.value = '';
      mapConfigured.value = false;
      mapMessage.value = e?.message || '';
      if (!opts.silent) {
        ElMessage.error(e?.message || '地图入口加载失败');
      }
      return false;
    } finally {
      mapLoading.value = false;
      mapUrlInflight = null;
    }
  })();
  return mapUrlInflight;
};

const resetForm = () => {
  Object.assign(form, emptyForm());
};

const openCreate = async () => {
  resetForm();
  dialog.mode = 'create';
  dialog.readonly = false;
  dialog.id = undefined;
  dialog.title = '新增停水通知';
  dialog.visible = true;
  mapVisible.value = false;
  // 默认计划停水才预拉地图；欠费不请求 GIS
  if (form.templateCode !== 'ARREARS') {
    void loadMapUrl({ silent: true });
  }
};

const fillForm = (detail: WaterOutageNotice) => {
  resetForm();
  form.templateCode = detail.templateCode as any;
  form.subTemplate = (detail.subTemplate as any) || 'REPAIR_VALVE';
  form.title = detail.title || '';
  form.reason = detail.reason || '';
  form.sourceUnit = detail.sourceUnit || '';
  form.startTime = detail.startTime;
  form.endTime = detail.endTime;
  form.expectedHours = detail.expectedHours;
  form.impactScope = detail.impactScope || '';
  form.geomJson = detail.geomJson || '';
  form.emergencyPoints = [...(detail.emergencyPoints || [])];
  form.accounts = [...(detail.accounts || [])];
  form.extra = { ...(detail.extra || {}) };
};

const openEdit = async (row: WaterOutageNotice) => {
  const detail = await getWaterOutageNotice(row.id);
  fillForm(detail);
  dialog.mode = 'edit';
  dialog.readonly = false;
  dialog.id = row.id;
  dialog.title = '编辑停水通知';
  dialog.visible = true;
  mapVisible.value = false;
  if (form.templateCode !== 'ARREARS') {
    void loadMapUrl({ silent: true });
  }
};

const openView = async (row: WaterOutageNotice) => {
  const detail = await getWaterOutageNotice(row.id);
  fillForm(detail);
  dialog.mode = 'view';
  dialog.readonly = true;
  dialog.id = row.id;
  dialog.title = '查看停水通知';
  dialog.visible = true;
  mapVisible.value = false;
  if (form.templateCode !== 'ARREARS') {
    void loadMapUrl({ silent: true });
  }
};

const onTemplateChange = () => {
  form.accounts = [];
  form.geomJson = '';
  mapVisible.value = false;
  if (form.templateCode !== 'TEMPORARY') form.subTemplate = undefined;
  else if (!form.subTemplate) form.subTemplate = 'REPAIR_VALVE';
  if (form.templateCode !== 'PLANNED') {
    form.emergencyPoints = [];
  }
  if (form.templateCode === 'PLANNED' || form.templateCode === 'TEMPORARY') {
    void loadMapUrl({ silent: true });
  }
};

const reloadMap = async () => {
  if (dialog.readonly) return;
  // 每次加载重新换 token，避免过期
  const ok = await loadMapUrl();
  if (!ok) return;
  mapVisible.value = false;
  await Promise.resolve();
  mapVisible.value = true;
};

const applyLegacyMapResult = (data: any) => {
  if (typeof data.impactScope === 'string') form.impactScope = data.impactScope;
  if (typeof data.geomJson === 'string') form.geomJson = data.geomJson;
  if (Array.isArray(data.accounts)) {
    form.accounts = data.accounts
      .filter((a: any) => a?.accountNo)
      .map((a: any) => ({
        accountNo: String(a.accountNo),
        accountName: a.accountName,
        address: a.address,
        remark: a.remark
      }));
  }
};

const applyGisAffectedUsersResult = (payload: any) => {
  const geometry = payload?.geometry;
  const userIds = Array.isArray(payload?.userIds) ? payload.userIds : [];
  const burstPoint = payload?.burstPoint;

  if (geometry) {
    form.geomJson = typeof geometry === 'string' ? geometry : JSON.stringify(geometry);
  }

  const accounts: WaterOutageAccountItem[] = [];
  const seen = new Set<string>();
  for (const id of userIds) {
    const accountNo = String(id ?? '').trim();
    if (!accountNo || seen.has(accountNo)) continue;
    seen.add(accountNo);
    accounts.push({ accountNo });
  }
  form.accounts = accounts;

  if (!form.impactScope?.trim()) {
    form.impactScope = accounts.length
      ? `GIS圈选受影响用户 ${accounts.length} 户`
      : 'GIS圈选范围';
  }

  if (burstPoint != null) {
    form.extra = { ...(form.extra || {}), burstPoint };
  }
};

const onMapMessage = (event: MessageEvent) => {
  const frame = mapFrameRef.value;
  if (frame?.contentWindow && event.source && event.source !== frame.contentWindow) return;
  const allowedOrigin = resolveMapAllowedOrigin();
  if (event.origin && event.origin !== allowedOrigin && event.origin !== window.location.origin) {
    return;
  }

  const data = event?.data;
  if (!data || typeof data !== 'object') return;

  if (data.type === 'AFFECTED_USERS_RESULT') {
    applyGisAffectedUsersResult(data.data || {});
    ElMessage.success(`已回填 ${form.accounts.length} 户`);
    return;
  }

  if (data.type === 'OUTAGE_MAP_RESULT') {
    applyLegacyMapResult(data);
    ElMessage.success('已接收地图范围');
  }
};

const resetImportUpload = () => {
  importUploadRef.value?.clearFiles();
  appendUploadRef.value?.clearFiles();
  importUploadKey.value += 1;
};

const mergeAccounts = (incoming: WaterOutageAccountItem[]) => {
  const seen = new Set(form.accounts.map((a) => a.accountNo));
  let added = 0;
  let dup = 0;
  for (const row of incoming) {
    const no = String(row.accountNo || '').trim();
    if (!no) continue;
    if (seen.has(no)) {
      dup += 1;
      continue;
    }
    seen.add(no);
    form.accounts.push(row);
    added += 1;
  }
  return { added, dup };
};

const onImportFile = async (file: UploadFile, mode: 'replace' | 'append' = 'replace') => {
  if (!file.raw || importing.value) return;
  importing.value = true;
  try {
    const result = await previewWaterOutageImport(file.raw);
    const rows = result.accounts || [];
    if (mode === 'append') {
      const { added, dup } = mergeAccounts(rows);
      ElMessage.success(
        `追加 ${added} 户，重复跳过 ${dup}，文件内无效 ${result.skippedCount}；当前共 ${form.accounts.length} 户`
      );
    } else {
      form.accounts = rows;
      ElMessage.success(`有效 ${result.validCount} 户，跳过 ${result.skippedCount}`);
    }
  } catch (e: any) {
    ElMessage.error(e?.message || '导入失败');
  } finally {
    importing.value = false;
    resetImportUpload();
  }
};

/** limit=1 时再次选择会走 exceed */
const onImportExceed = (files: File[], mode: 'replace' | 'append') => {
  if (dialog.readonly || importing.value || !files?.length) return;
  if (mode === 'append') appendUploadRef.value?.clearFiles();
  else importUploadRef.value?.clearFiles();
  const raw = files[0] as UploadRawFile;
  onImportFile({ name: raw.name, raw, status: 'ready', uid: Date.now() } as UploadFile, mode);
};

const clearAccounts = () => {
  form.accounts = [];
  resetImportUpload();
};

const removeAccountAt = (index: number) => {
  if (dialog.readonly || index < 0 || index >= form.accounts.length) return;
  form.accounts.splice(index, 1);
};

const downloadTemplate = async () => {
  const blob = (await downloadWaterOutageImportTemplate()) as any;
  const url = window.URL.createObjectURL(blob?.data || blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = '停水户号导入模板.xlsx';
  a.click();
  window.URL.revokeObjectURL(url);
};

const buildPayload = (status: 'DRAFT' | 'ACTIVE'): WaterOutageSaveRequest => ({
  templateCode: form.templateCode,
  subTemplate: form.templateCode === 'TEMPORARY' ? form.subTemplate : undefined,
  title: form.title || undefined,
  reason: form.reason || undefined,
  sourceUnit: form.sourceUnit || undefined,
  startTime: form.startTime || undefined,
  endTime: form.endTime || undefined,
  expectedHours: form.expectedHours ?? undefined,
  impactScope: form.impactScope || undefined,
  geomJson: form.geomJson || undefined,
  emergencyPoints: form.emergencyPoints || [],
  extra: form.extra || {},
  accounts: form.accounts || [],
  status
});

const submit = async (status: 'DRAFT' | 'ACTIVE') => {
  pendingSubmitStatus.value = status;
  if (status === 'ACTIVE' && form.templateCode === 'ARREARS' && !form.accounts.length) {
    ElMessage.warning('生效前请先导入户号名单');
    return;
  }
  await formRef.value?.validate().catch(() => Promise.reject());
  saving.value = true;
  try {
    const payload = buildPayload(status);
    if (dialog.mode === 'create') {
      await createWaterOutageNotice(payload);
    } else if (dialog.id != null) {
      await updateWaterOutageNotice(dialog.id, payload);
    }
    ElMessage.success(status === 'ACTIVE' ? '已保存并生效' : '草稿已保存');
    dialog.visible = false;
    await reload();
  } finally {
    saving.value = false;
  }
};

const doActivate = async (row: WaterOutageNotice) => {
  await ElMessageBox.confirm(`确认生效「${row.title}」？`, '生效', { type: 'warning' });
  await activateWaterOutageNotice(row.id);
  ElMessage.success('已生效');
  await reload();
};

const doRestore = async (row: WaterOutageNotice) => {
  await ElMessageBox.confirm(`确认标记「${row.title}」已通水？`, '通水', { type: 'warning' });
  await restoreWaterOutageNotice(row.id);
  ElMessage.success('已标记通水');
  await reload();
};

const doVoid = async (row: WaterOutageNotice) => {
  await ElMessageBox.confirm(`确认作废「${row.title}」？`, '作废', { type: 'warning' });
  await voidWaterOutageNotice(row.id);
  ElMessage.success('已作废');
  await reload();
};

const doRemove = async (row: WaterOutageNotice) => {
  await ElMessageBox.confirm(`确认删除「${row.title}」？`, '删除', { type: 'warning' });
  await removeWaterOutageNotice(row.id);
  ElMessage.success('已删除');
  await reload();
};

onMounted(() => {
  window.addEventListener('message', onMapMessage);
  reload();
  // 不在进页时预拉 GIS（内网常超时）；打开计划/临时地图时再请求
});

onUnmounted(() => {
  window.removeEventListener('message', onMapMessage);
});
</script>

<style scoped>
.outage-page {
  --ink: #1f2a37;
  --muted: #8a94a6;
  --line: #e8edf3;
  --panel: #fff;
  --soft: #f5f8fc;
  --brand: var(--el-color-primary);
}

.outage-shell {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: calc(100vh - 120px);
}

.outage-shell__header {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: center;
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: #fff;
}

.page-heading h3 {
  margin: 0;
  color: var(--ink);
  font-size: 16px;
  font-weight: 700;
}

.page-heading p {
  margin: 2px 0 0;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.4;
}

.page-actions {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}

.filter-bar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  align-items: center;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--panel);
}

.type-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.type-tab {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: #fff;
  color: #4b5563;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.type-tab:hover {
  border-color: var(--el-color-primary-light-5);
  color: var(--brand);
}

.type-tab.active {
  border-color: var(--brand);
  background: var(--el-color-primary-light-9);
  color: var(--brand);
  font-weight: 600;
}

.type-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #c0c4cc;
}

.type-dot--all {
  background: var(--brand);
}
.type-dot--PLANNED {
  background: #3b82f6;
}
.type-dot--TEMPORARY {
  background: #f59e0b;
}
.type-dot--ARREARS {
  background: #ef4444;
}

.filter-right {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.filter-status {
  width: 110px;
}

.filter-keyword {
  width: 180px;
}

.table-panel {
  flex: 1;
  padding: 8px 8px 4px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--panel);
}

.outage-table {
  width: 100%;
}

.outage-table :deep(.el-table__header th.el-table__cell) {
  background: #f7f9fc;
  color: #6b7280;
  font-size: 12px;
  font-weight: 600;
}

.notice-title {
  color: var(--ink);
  font-size: 13px;
  font-weight: 600;
}

.scope-text,
.time-text {
  color: #4b5563;
  font-size: 12px;
}

.type-chip {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 6px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
}

.type-chip--PLANNED {
  color: #1d4ed8;
  background: #eff6ff;
}
.type-chip--TEMPORARY {
  color: #b45309;
  background: #fff7ed;
}
.type-chip--ARREARS {
  color: #b91c1c;
  background: #fef2f2;
}

.status-dot {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: #4b5563;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.status-dot::before {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #c0c4cc;
}

.status-dot--DRAFT::before {
  background: #f59e0b;
}
.status-dot--ACTIVE::before {
  background: #ef4444;
}
.status-dot--RESTORED::before {
  background: #22c55e;
}
.status-dot--VOID::before {
  background: #9ca3af;
}

.row-actions {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 2px;
  white-space: nowrap;
}

.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 8px;
  padding: 2px 2px 6px;
}

.outage-form {
  padding-right: 2px;
}

.outage-form :deep(.el-form-item) {
  margin-bottom: 10px;
}

.outage-form :deep(.el-form-item__label) {
  margin-bottom: 4px !important;
  color: #606266;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.2;
}

.form-section {
  margin-bottom: 10px;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: #fafbfc;
}

.section-label {
  margin-bottom: 8px;
  color: var(--ink);
  font-size: 12px;
  font-weight: 700;
}

.section-hint {
  margin: -4px 0 10px;
  color: var(--muted);
  font-size: 11px;
  line-height: 1.45;
}

.map-meta {
  margin: 0 10px 10px;
  color: #2563eb;
  font-size: 11px;
}

.template-cards {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  width: 100%;
}

.template-card {
  display: flex;
  flex-direction: column;
  gap: 2px;
  align-items: flex-start;
  min-height: 0;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: #fff;
  text-align: left;
  cursor: pointer;
  transition: all 0.15s ease;
}

.template-card strong {
  color: var(--ink);
  font-size: 13px;
  line-height: 1.2;
}

.template-card span {
  color: var(--muted);
  font-size: 11px;
  line-height: 1.3;
}

.template-card:hover:not(:disabled) {
  border-color: var(--el-color-primary-light-5);
}

.template-card.active {
  border-color: var(--brand);
  background: var(--el-color-primary-light-9);
  box-shadow: inset 0 0 0 1px var(--brand);
}

.template-card.locked:not(.active) {
  opacity: 0.45;
  cursor: not-allowed;
}

.sub-radio {
  display: flex;
  flex-wrap: wrap;
}

.map-panel,
.import-panel {
  border: 1px solid var(--line);
  border-radius: 6px;
  background: #fff;
  overflow: hidden;
}

.map-panel__toolbar,
.import-panel__toolbar {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  align-items: center;
  padding: 8px 10px;
  border-bottom: 1px solid var(--line);
  background: #f8fbff;
}

.map-panel__toolbar strong,
.import-panel__toolbar strong {
  display: block;
  color: var(--ink);
  font-size: 12px;
}

.map-panel__toolbar p,
.import-panel__toolbar p {
  margin: 2px 0 0;
  color: var(--muted);
  font-size: 11px;
}

.map-frame {
  width: 100%;
  height: 220px;
  border: 0;
  background: #eef2f7;
}

.map-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 96px;
  color: var(--muted);
  background: #f3f6fa;
  font-size: 12px;
}

.map-fields {
  margin: 8px 10px 0;
}

.map-fields.mb-0 {
  margin-bottom: 10px;
}

.account-preview {
  margin-top: 8px;
  border: 1px solid var(--line);
  border-radius: 6px;
  overflow: hidden;
  background: #fff;
}

.account-preview__head {
  display: flex;
  justify-content: space-between;
  padding: 8px 10px;
  border-bottom: 1px solid var(--line);
  background: #fff;
  font-size: 12px;
}

.account-preview__head span,
.map-hint {
  color: var(--muted);
  font-size: 11px;
}

.import-actions {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  align-items: center;
}

.import-empty {
  padding: 16px 12px;
  text-align: center;
  color: var(--muted);
  font-size: 12px;
  background: var(--soft);
}

.section-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
}

.section-label-row .section-label.mb-0 {
  margin-bottom: 0;
}

.section-chip {
  flex-shrink: 0;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: #fff;
  color: var(--muted);
  font-size: 11px;
  font-weight: 600;
  line-height: 1.4;
}

.section-chip.ready {
  border-color: color-mix(in srgb, var(--brand) 35%, #fff);
  background: var(--el-color-primary-light-9);
  color: var(--brand);
}

.import-panel__title {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
}

.import-panel__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 7px;
  background: linear-gradient(160deg, #eef5ff 0%, #e4edf8 100%);
  color: var(--brand);
  flex-shrink: 0;
}

.arrears-import .import-panel__toolbar {
  background: linear-gradient(180deg, #f7fbff 0%, #f3f7fc 100%);
}

.arrears-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1px;
  border-bottom: 1px solid var(--line);
  background: var(--line);
}

.arrears-stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 12px;
  background: #fff;
}

.arrears-stat span {
  color: var(--muted);
  font-size: 11px;
}

.arrears-stat strong {
  color: var(--ink);
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.01em;
  font-variant-numeric: tabular-nums;
}

.arrears-table {
  --el-table-header-bg-color: #f7f9fc;
}

.arrears-table :deep(.el-table__header th) {
  color: #5b6b7c;
  font-size: 12px;
  font-weight: 600;
}

.arrears-foot {
  padding: 6px 12px 8px;
  color: var(--muted);
  font-size: 11px;
  background: #fafcfe;
  border-top: 1px solid var(--line);
}

.import-dropzone {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  margin: 10px;
  padding: 22px 16px 18px;
  border: 1.5px dashed #c9d6e5;
  border-radius: 10px;
  background:
    radial-gradient(circle at 20% 0%, rgba(37, 99, 235, 0.06), transparent 42%),
    radial-gradient(circle at 80% 100%, rgba(14, 165, 233, 0.05), transparent 40%),
    #f8fbff;
  text-align: center;
  transition: border-color 0.15s ease, background 0.15s ease;
}

.import-dropzone.busy {
  border-color: color-mix(in srgb, var(--brand) 45%, #c9d6e5);
  opacity: 0.85;
}

.import-dropzone__visual {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  margin-bottom: 2px;
  border-radius: 14px;
  background: #fff;
  border: 1px solid #dbe5f0;
  color: var(--brand);
  box-shadow: 0 6px 16px rgba(31, 42, 55, 0.05);
}

.import-dropzone strong {
  color: var(--ink);
  font-size: 13px;
}

.import-dropzone > p {
  margin: 0;
  max-width: 420px;
  color: var(--muted);
  font-size: 11px;
  line-height: 1.5;
}

.import-steps {
  counter-reset: step;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px;
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
}

.import-steps li {
  padding: 4px 10px;
  border-radius: 999px;
  background: #fff;
  border: 1px solid var(--line);
  color: #5b6b7c;
  font-size: 11px;
  line-height: 1.3;
}

.import-steps li::before {
  content: counter(step);
  counter-increment: step;
  display: inline-block;
  min-width: 12px;
  margin-right: 4px;
  color: var(--brand);
  font-weight: 700;
}

@media (max-width: 900px) {
  .arrears-stats {
    grid-template-columns: 1fr;
  }

  .import-steps {
    flex-direction: column;
    align-items: stretch;
  }
}

.drawer-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.mb-0 {
  margin-bottom: 0 !important;
}

.mt-3 {
  margin-top: 8px;
}

@media (max-width: 900px) {
  .outage-shell__header,
  .filter-bar,
  .map-panel__toolbar,
  .import-panel__toolbar {
    flex-direction: column;
    align-items: stretch;
  }

  .template-cards {
    grid-template-columns: 1fr;
  }

  .filter-keyword,
  .filter-status {
    width: 100%;
  }
}
</style>

<style>
.outage-drawer .el-drawer__header {
  margin-bottom: 12px;
  padding: 12px 16px 0;
}

.outage-drawer .el-drawer__body {
  padding: 0 16px 12px;
}

.outage-drawer .el-drawer__footer {
  padding: 10px 16px;
}

.outage-drawer .arrears-table-wrap {
  width: 100%;
  overflow-x: auto;
}
</style>

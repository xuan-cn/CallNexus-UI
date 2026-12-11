<template>
  <div class="app-container customer-list-page">
    <el-card class="customer-panel customer-panel--filter" shadow="never">
      <transition :enter-active-class="proxy?.animate.searchAnimate.enter" :leave-active-class="proxy?.animate.searchAnimate.leave">
        <el-form
          v-show="showSearch"
          ref="queryFormRef"
          class="customer-filter"
          :model="query"
          :inline="true"
          label-width="68px"
          @submit.prevent
        >
          <el-form-item label="客户电话">
            <el-input v-model="query.primaryPhone" clearable placeholder="手机号或电话" class="filter-input filter-input--phone" @keyup.enter="handleSearch" />
          </el-form-item>
          <el-form-item label="客户姓名">
            <el-input v-model="query.customerName" clearable placeholder="客户姓名" class="filter-input" @keyup.enter="handleSearch" />
          </el-form-item>
          <el-form-item label="户号">
            <el-input v-model="query.accountNo" clearable placeholder="供水户号" class="filter-input" @keyup.enter="handleSearch" />
          </el-form-item>
          <el-form-item class="filter-actions">
            <el-button type="primary" icon="Search" @click="handleSearch">搜索</el-button>
            <el-button icon="Refresh" @click="resetQuery">重置</el-button>
          </el-form-item>
        </el-form>
      </transition>
    </el-card>

    <el-card class="customer-panel customer-panel--list" shadow="never">
      <div class="table-toolbar">
        <div class="table-toolbar__title">
          <span class="table-toolbar__badge" />
          <div class="table-toolbar__copy">
            <strong>客户信息</strong>
            <span class="table-toolbar__count">共 {{ total }} 条</span>
          </div>
          <span v-if="selectedCustomers.length" class="table-toolbar__selected">已选 {{ selectedCustomers.length }}</span>
        </div>
        <div class="table-toolbar__actions">
          <el-button v-hasPermi="['callcenter:customer:create']" type="primary" icon="Plus" @click="openCreateCustomer">
            新增客户
          </el-button>
          <el-button
            v-hasPermi="['callcenter:customer:assign']"
            plain
            type="warning"
            :disabled="!selectedCustomers.length"
            @click="openAssign"
          >
            资料分配{{ selectedCustomers.length ? `（${selectedCustomers.length}）` : '' }}
          </el-button>
          <right-toolbar v-model:show-search="showSearch" :search="true" @query-table="load" />
        </div>
      </div>

      <div class="table-wrap">
        <el-table
          v-loading="loading"
          :data="rows"
          class="customer-table"
          row-key="id"
          height="100%"
          @selection-change="handleSelectionChange"
        >
          <el-table-column type="selection" width="44" fixed="left" />
          <el-table-column label="客户姓名" min-width="168" fixed="left" show-overflow-tooltip class-name="customer-name-column">
            <template #default="{ row }">
              <button type="button" class="name-cell" @click="showDetail(row)">
                <span class="name-avatar" :data-tone="nameTone(row)">{{ nameInitial(row) }}</span>
                <span class="name-text">{{ row.customerName || '未命名客户' }}</span>
              </button>
            </template>
          </el-table-column>
          <el-table-column label="客户电话" min-width="200" show-overflow-tooltip>
            <template #default="{ row }">
              <div v-if="primaryPhone(row)" class="phone-cell">
                <button
                  v-if="primaryPhone(row)?.enabled"
                  type="button"
                  class="phone-link"
                  title="点击拨打"
                  @click="requestDialPhone(row, primaryPhone(row)!)"
                >
                  <el-icon><Phone /></el-icon>
                  <span>{{ primaryPhone(row)?.phoneNumber }}</span>
                </button>
                <span v-else class="phone-disabled">{{ primaryPhone(row)?.phoneNumber }}</span>
                <el-popover v-if="customerPhones(row).length > 1" placement="bottom-start" :width="360" trigger="click">
                  <template #reference>
                    <span class="phone-extra">+{{ customerPhones(row).length - 1 }}</span>
                  </template>
                  <div class="phone-popover-title">选择要拨打的号码</div>
                  <div class="phone-popover-list">
                    <div v-for="phone in customerPhones(row)" :key="phone.id || phone.phoneNumber" class="phone-popover-item">
                      <el-button v-if="phone.enabled" link type="primary" @click="requestDialPhone(row, phone)">
                        <el-icon><Phone /></el-icon>
                        {{ phone.phoneNumber }}
                      </el-button>
                      <span v-else class="is-disabled">{{ phone.phoneNumber }}</span>
                      <div class="phone-popover-tags">
                        <el-tag v-if="phone.primaryFlag" size="small" effect="plain" round>主号</el-tag>
                        <el-tag v-if="phone.phoneLabel" size="small" type="info" effect="plain" round>{{ phone.phoneLabel }}</el-tag>
                        <el-tag v-if="phone.enabled === false" size="small" type="danger" effect="plain" round>停用</el-tag>
                      </div>
                    </div>
                  </div>
                </el-popover>
              </div>
              <span v-else class="text-muted">暂无号码</span>
            </template>
          </el-table-column>
          <el-table-column label="户号" min-width="150" show-overflow-tooltip>
            <template #default="{ row }">
              <span v-if="customerAccountNo(row)" class="account-chip">{{ customerAccountNo(row) }}</span>
              <span v-else class="account-empty">未关联</span>
            </template>
          </el-table-column>
          <el-table-column label="创建时间" width="168" show-overflow-tooltip>
            <template #default="{ row }">
              <span class="time-cell">{{ formatCreateTime(row.createTime) || '-' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="136" align="center" fixed="right">
            <template #default="{ row }">
              <div class="row-actions">
                <el-tooltip content="查看详情" placement="top">
                  <el-button link icon="View" class="row-action-btn row-action-view" @click="showDetail(row)" />
                </el-tooltip>
                <el-tooltip content="编辑资料" placement="top">
                  <el-button
                    v-hasPermi="['callcenter:customer:edit']"
                    link
                    type="primary"
                    icon="Edit"
                    class="row-action-btn row-action-edit"
                    @click="openEditCustomer(row)"
                  />
                </el-tooltip>
                <el-tooltip content="删除客户" placement="top">
                  <el-button
                    v-hasPermi="['callcenter:customer:delete']"
                    link
                    type="danger"
                    icon="Delete"
                    class="row-action-btn"
                    @click="handleDeleteCustomer(row)"
                  />
                </el-tooltip>
              </div>
            </template>
          </el-table-column>
          <template #empty>
            <el-empty description="暂无客户，可调整筛选条件或新增客户" :image-size="72" />
          </template>
        </el-table>
      </div>

      <pagination
        v-show="total > 0"
        v-model:page="query.pageNum"
        v-model:limit="query.pageSize"
        :total="total"
        :auto-scroll="false"
        @pagination="load"
      />
    </el-card>

    <DynamicBusinessFormDialog v-model="createVisible" business-type="CUSTOMER" :phone-number="customerDialogPhone" @saved="handleCreated" />

    <el-drawer v-model="assignmentDialog.visible" title="资料分配" size="520px" append-to-body @closed="resetAssign">
      <el-alert type="info" :closable="false" show-icon title="分配后，客户会归属到指定坐席或技能组；普通坐席只能看到分配给自己或所在技能组的客户。" />
      <el-form class="assignment-form" :model="assignmentDialog.form" label-width="96px">
        <el-form-item label="已选客户">
          <el-tag>{{ selectedCustomers.length }} 个客户</el-tag>
        </el-form-item>
        <el-form-item label="技能组">
          <el-select v-model="assignmentDialog.form.skillGroupId" clearable filterable placeholder="请选择技能组" class="w-full">
            <el-option v-for="group in skillGroups" :key="group.id" :label="group.groupName" :value="group.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="坐席ID">
          <el-input v-model="assignmentDialog.form.agentId" clearable placeholder="可选，填写坐席ID" />
        </el-form-item>
        <el-form-item label="客户类型">
          <el-input v-model="assignmentDialog.form.customerType" clearable placeholder="例如：意向客户、售后客户" />
        </el-form-item>
        <el-form-item label="来源渠道">
          <el-input v-model="assignmentDialog.form.sourceChannel" clearable placeholder="例如：批量导入、微信客服" />
        </el-form-item>
        <el-form-item label="标签">
          <el-input v-model="assignmentDialog.form.tags" clearable placeholder="多个标签用逗号分隔" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="assignmentDialog.form.remark" type="textarea" :rows="3" maxlength="500" show-word-limit />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="drawer-footer">
          <el-button @click="assignmentDialog.visible = false">取消</el-button>
          <el-button type="primary" :loading="assignmentDialog.loading" @click="submitAssign">保存分配</el-button>
        </div>
      </template>
    </el-drawer>

    <template v-if="false">
      <el-drawer v-model="importDialog.visible" title="批量导入客户" size="82%" append-to-body @closed="resetImport">
        <div class="import-drawer">
        <el-alert type="info" :closable="false" show-icon>
          <template #title>先上传 Excel 分析字段，再确认字段映射和分配规则，最后执行导入。</template>
          <div class="import-help">
            <span>Excel 可以只有姓名和手机号；字段名不标准时，在“字段映射”里手动指定。</span>
            <span>需要按客户类型分配时，在“分配规则”里配置，例如：客户类型=意向客户 -> 售前组。</span>
          </div>
        </el-alert>

        <el-card class="import-section" shadow="never">
          <template #header>
            <div class="import-section-title">
              <span>1. 上传并分析</span>
              <el-tag v-if="importDialog.analysis" type="success" effect="plain">已识别 {{ importDialog.analysis.totalRows }} 行</el-tag>
            </div>
          </template>
          <div class="import-upload-layout">
            <el-upload
              v-model:file-list="importFileList"
              class="import-uploader"
              drag
              :auto-upload="false"
              :limit="1"
              accept=".xlsx,.xls"
              :on-change="handleImportFileChange"
              :on-remove="handleImportFileRemove"
            >
              <el-icon class="el-icon--upload"><UploadFilled /></el-icon>
              <div class="el-upload__text">拖拽 Excel 文件到这里，或 <em>点击选择</em></div>
              <template #tip>
                <div class="el-upload__tip">仅支持 .xlsx / .xls，选择后点击“分析字段”。</div>
              </template>
            </el-upload>
            <div class="import-upload-actions">
              <el-button plain @click="downloadImportTemplate">
                <el-icon><Download /></el-icon>
                下载模板
              </el-button>
              <el-button type="primary" :disabled="!importDialog.file" :loading="importDialog.analyzing" @click="analyzeImportFile">分析字段</el-button>
            </div>
          </div>
        </el-card>

        <el-card v-if="importDialog.analysis" class="import-section" shadow="never">
          <template #header>
            <div class="import-section-title">
              <span>2. 字段映射</span>
              <span class="muted app-hint">左侧是 Excel 表头，右侧选择固定客户字段或表单模板字段</span>
            </div>
          </template>
          <el-form class="import-template-selector" label-width="96px">
            <el-form-item label="表单模板">
              <el-select
                v-model="importDialog.form.formTemplateId"
                clearable
                filterable
                class="template-select"
                placeholder="不写入自定义表单"
                @change="applyTemplateFieldSuggestions"
              >
                <el-option v-for="template in customerFormTemplates" :key="template.id" :label="template.templateName" :value="template.id" />
              </el-select>
              <span class="muted app-hint">选择后，可把 Excel 列映射到该客户表单模板的自定义字段。</span>
            </el-form-item>
          </el-form>
          <el-table :data="importDialog.mappings" max-height="260">
            <el-table-column label="Excel 表头" prop="header" min-width="180" show-overflow-tooltip />
            <el-table-column label="系统字段" min-width="220">
              <template #default="{ row }">
                <el-select v-model="row.field" clearable placeholder="忽略该列" class="w-full">
                  <el-option-group label="客户固定字段">
                    <el-option v-for="field in fixedImportFields" :key="field.value" :label="field.label" :value="field.value" />
                  </el-option-group>
                  <el-option-group v-if="templateImportFields.length" label="客户表单字段">
                    <el-option v-for="field in templateImportFields" :key="field.value" :label="field.label" :value="field.value" />
                  </el-option-group>
                </el-select>
              </template>
            </el-table-column>
            <el-table-column label="样例" min-width="280" show-overflow-tooltip>
              <template #default="{ row }">{{ sampleValue(row.header) || '-' }}</template>
            </el-table-column>
          </el-table>
        </el-card>

        <el-card class="import-section" shadow="never">
          <template #header>
            <div class="import-section-title">
              <span>3. 导入策略与分配</span>
            </div>
          </template>
          <el-form class="import-options" :model="importDialog.form" label-width="96px">
            <el-row :gutter="14">
              <el-col :span="8">
                <el-form-item label="重复号码">
                  <el-select v-model="importDialog.form.duplicateStrategy" class="w-full">
                    <el-option label="跳过已有客户" value="SKIP" />
                    <el-option label="更新归属信息" value="UPDATE_ASSIGNMENT" />
                  </el-select>
                </el-form-item>
              </el-col>
              <el-col :span="8">
                <el-form-item label="默认技能组">
                  <el-select v-model="importDialog.form.defaultSkillGroupId" class="w-full" clearable filterable placeholder="不分配">
                    <el-option v-for="group in skillGroups" :key="group.id" :label="group.groupName" :value="group.id" />
                  </el-select>
                </el-form-item>
              </el-col>
              <el-col :span="8">
                <el-form-item label="来源渠道">
                  <el-input v-model="importDialog.form.defaultSourceChannel" clearable placeholder="例如：批量导入" />
                </el-form-item>
              </el-col>
              <el-col :span="8">
                <el-form-item label="客户类型">
                  <el-input v-model="importDialog.form.defaultCustomerType" clearable placeholder="例如：意向客户" />
                </el-form-item>
              </el-col>
              <el-col :span="8">
                <el-form-item label="默认标签">
                  <el-input v-model="importDialog.form.defaultTags" clearable placeholder="多个标签用逗号" />
                </el-form-item>
              </el-col>
              <el-col :span="8">
                <el-form-item label="备注">
                  <el-input v-model="importDialog.form.defaultRemark" clearable placeholder="本批次导入说明" />
                </el-form-item>
              </el-col>
            </el-row>
          </el-form>

          <div class="rule-toolbar">
            <span class="rule-title">分配规则</span>
            <el-button plain size="small" @click="addAssignmentRule">添加规则</el-button>
          </div>
          <el-table v-if="importDialog.rules.length" :data="importDialog.rules" class="rule-table" max-height="220">
            <el-table-column label="匹配字段" min-width="160">
              <template #default="{ row }">
                <el-select v-model="row.field" class="w-full">
                  <el-option label="客户类型" value="customerType" />
                  <el-option label="来源渠道" value="sourceChannel" />
                  <el-option label="标签包含" value="tags" />
                </el-select>
              </template>
            </el-table-column>
            <el-table-column label="匹配值" min-width="180">
              <template #default="{ row }">
                <el-input v-model="row.value" placeholder="例如：意向客户" />
              </template>
            </el-table-column>
            <el-table-column label="分配技能组" min-width="220">
              <template #default="{ row }">
                <el-select v-model="row.skillGroupId" class="w-full" clearable filterable placeholder="请选择技能组">
                  <el-option v-for="group in skillGroups" :key="group.id" :label="group.groupName" :value="group.id" />
                </el-select>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="90">
              <template #default="{ $index }">
                <el-button link type="danger" @click="removeAssignmentRule($index)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
          <el-empty v-else description="未配置规则，导入时使用默认技能组" :image-size="60" />
        </el-card>

        <el-card v-if="importDialog.result || importDialog.batches.length" class="import-section" shadow="never">
          <template #header>
            <div class="import-section-title">
              <span>4. 导入任务</span>
              <el-button v-if="importDialog.result?.batchId && hasErrorRows" plain type="warning" size="small" @click="downloadImportErrors">下载失败明细</el-button>
            </div>
          </template>
          <div v-if="importDialog.result" class="import-task-panel">
            <div class="import-task-title">
              <span>{{ importDialog.result.fileName || '当前导入任务' }}</span>
              <el-tag :type="importBatchStatusType(importDialog.result.status)" effect="plain">
                {{ importBatchStatusLabel(importDialog.result.status) }}
              </el-tag>
            </div>
            <el-progress :percentage="importProgress" :status="importProgressStatus" />
            <div class="import-summary">
              <el-tag>总计 {{ importDialog.result.totalCount }}</el-tag>
              <el-tag type="success">成功 {{ importDialog.result.importedCount }}</el-tag>
              <el-tag type="warning">跳过 {{ importDialog.result.skippedCount }}</el-tag>
              <el-tag type="danger">失败 {{ importDialog.result.failedCount }}</el-tag>
              <el-button v-if="importDialog.result.failedCount" link type="primary" :loading="importDialog.loading" @click="retryImportRows()">重试全部失败行</el-button>
            </div>
            <el-alert v-if="importDialog.result.failureReason" class="mt-2" type="error" :closable="false" :title="importDialog.result.failureReason" />
          </div>
          <el-table v-if="importDialog.result?.rows?.length" :data="importDialog.result.rows" max-height="300">
            <el-table-column label="行号" prop="rowNumber" width="72" />
            <el-table-column label="客户姓名" min-width="130">
              <template #default="{ row }">
                <el-input v-if="importRowEditingId === row.id" v-model="importRowEditForm.customerName" size="small" />
                <span v-else>{{ row.customerName || '未命名客户' }}</span>
              </template>
            </el-table-column>
            <el-table-column label="号码" min-width="150">
              <template #default="{ row }">
                <el-input v-if="importRowEditingId === row.id" v-model="importRowEditForm.originalPhone" size="small" />
                <span v-else>{{ row.normalizedPhone || row.primaryPhone || row.originalPhone || '-' }}</span>
              </template>
            </el-table-column>
            <el-table-column label="客户类型" min-width="120" show-overflow-tooltip>
              <template #default="{ row }">
                <el-input v-if="importRowEditingId === row.id" v-model="importRowEditForm.customerType" size="small" />
                <span v-else>{{ row.customerType || '-' }}</span>
              </template>
            </el-table-column>
            <el-table-column label="来源" min-width="120" show-overflow-tooltip>
              <template #default="{ row }">
                <el-input v-if="importRowEditingId === row.id" v-model="importRowEditForm.sourceChannel" size="small" />
                <span v-else>{{ row.sourceChannel || '-' }}</span>
              </template>
            </el-table-column>
            <el-table-column label="技能组" min-width="150" show-overflow-tooltip>
              <template #default="{ row }">
                <el-select v-if="importRowEditingId === row.id" v-model="importRowEditForm.skillGroupId" clearable filterable size="small" class="w-full">
                  <el-option v-for="group in skillGroups" :key="group.id" :label="group.groupName" :value="group.id" />
                </el-select>
                <span v-else>{{ skillGroupName(row.skillGroupId) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="结果" width="90">
              <template #default="{ row }">
                <el-tag :type="importStatusType(row.status)" effect="plain">{{ importStatusLabel(row.status) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="说明" min-width="260" show-overflow-tooltip>
              <template #default="{ row }">{{ row.errorMessage || row.message || '-' }}</template>
            </el-table-column>
            <el-table-column label="操作" width="150" fixed="right">
              <template #default="{ row }">
                <template v-if="importRowEditingId === row.id">
                  <el-button link type="primary" @click="saveImportRow">保存</el-button>
                  <el-button link @click="cancelEditImportRow">取消</el-button>
                </template>
                <template v-else-if="row.status === 'FAILED'">
                  <el-button link type="primary" @click="startEditImportRow(row)">修正</el-button>
                  <el-button link type="success" :loading="importDialog.loading" @click="retryImportRows(row.id)">重试</el-button>
                </template>
                <span v-else>-</span>
              </template>
            </el-table-column>
          </el-table>
          <div class="import-batch-filter">
            <el-input v-model="importBatchQuery.fileName" clearable placeholder="文件名" />
            <el-select v-model="importBatchQuery.status" clearable placeholder="状态">
              <el-option label="等待中" value="PENDING" />
              <el-option label="处理中" value="PROCESSING" />
              <el-option label="成功" value="SUCCESS" />
              <el-option label="部分成功" value="PARTIAL_SUCCESS" />
              <el-option label="失败" value="FAILED" />
            </el-select>
            <el-button type="primary" @click="searchImportBatches">查询任务</el-button>
          </div>
          <el-table v-if="importDialog.batches.length" :data="importDialog.batches" class="import-batch-table" max-height="220">
            <el-table-column label="最近导入批次" min-width="220" show-overflow-tooltip>
              <template #default="{ row }">
                <el-button link type="primary" @click="selectImportBatch(row.batchId)">{{ row.fileName || row.batchId }}</el-button>
              </template>
            </el-table-column>
            <el-table-column label="状态" width="110">
              <template #default="{ row }">
                <el-tag :type="importBatchStatusType(row.status)" effect="plain">{{ importBatchStatusLabel(row.status) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="进度" width="180">
              <template #default="{ row }">{{ processedCount(row) }} / {{ row.totalCount }}</template>
            </el-table-column>
            <el-table-column label="成功/跳过/失败" width="180">
              <template #default="{ row }">{{ row.importedCount }} / {{ row.skippedCount }} / {{ row.failedCount }}</template>
            </el-table-column>
          </el-table>
          <el-pagination
            v-if="importBatchTotal > 0"
            v-model:current-page="importBatchQuery.pageNum"
            v-model:page-size="importBatchQuery.pageSize"
            class="import-batch-pagination"
            background
            layout="total, prev, pager, next"
            :total="importBatchTotal"
            @current-change="loadImportBatches"
          />
        </el-card>
        </div>

      <template #footer>
        <div class="drawer-footer">
          <el-button @click="importDialog.visible = false">关闭</el-button>
          <el-button type="primary" :disabled="!canSubmitImport || importRunning" :loading="importDialog.loading" @click="submitImport">确认导入</el-button>
        </div>
      </template>
      </el-drawer>
    </template>
  </div>
</template>

<script setup name="CustomerManagement" lang="ts">
import {
  analyzeCustomerImportFile,
  assignCustomers,
  CustomerAssignmentForm,
  CustomerImportBatchStatus,
  CustomerImportAnalysisVO,
  CustomerImportBatchQuery,
  CustomerImportForm,
  CustomerImportResultVO,
  CustomerImportRowUpdateForm,
  CustomerImportStatus,
  CustomerPhoneVO,
  CustomerQuery,
  CustomerVO,
  deleteCustomer,
  getCustomerImportBatch,
  pageCustomerImportBatches,
  retryCustomerImportRows,
  startCustomerImport,
  updateCustomerImportRow,
  searchCustomers
} from '@/api/callcenter/customer';
import { listSkillGroups } from '@/api/callcenter/skill-group';
import { SkillGroupVO } from '@/api/callcenter/skill-group/types';
import { listFormTemplates } from '@/api/callcenter/form-template';
import { FormQueryField, FormTemplate } from '@/api/callcenter/form-template/types';
import { buildDynamicFilters } from '@/utils/callcenter/dynamic-form-query';
import DynamicBusinessFormDialog from '@/layout/components/DynamicBusinessFormDialog.vue';
import { useAgentDialBus } from '@/composables/useAgentDial';
import { Phone } from '@element-plus/icons-vue';
import { ElMessageBox, type UploadFile, type UploadUserFile } from 'element-plus';

const { proxy } = getCurrentInstance() as ComponentInternalInstance;
const agentDialBus = useAgentDialBus();
const loading = ref(false);
const showSearch = ref(true);
const queryFormRef = ref<ElFormInstance>();
const rows = ref<CustomerVO[]>([]);
const total = ref(0);
const createVisible = ref(false);
const customerDialogPhone = ref('');
const router = useRouter();
const route = useRoute();
const query = reactive<CustomerQuery>({ pageNum: 1, pageSize: 10, assignmentState: '' });
const selectedCustomers = ref<CustomerVO[]>([]);
const defaultAssignmentForm = (): CustomerAssignmentForm => ({
  customerIds: [],
  customerType: '',
  sourceChannel: '',
  tags: '',
  skillGroupId: undefined,
  agentId: undefined,
  remark: ''
});
const assignmentDialog = reactive({
  visible: false,
  loading: false,
  form: defaultAssignmentForm()
});
const importFileList = ref<UploadUserFile[]>([]);
const skillGroups = ref<SkillGroupVO[]>([]);
const customerFormTemplates = ref<FormTemplate[]>([]);
const querySchemaFields = ref<FormQueryField[]>([]);
const dynamicQueryValues = ref<Record<string, unknown>>({});
const defaultImportForm = (): CustomerImportForm => ({
  duplicateStrategy: 'SKIP',
  defaultCustomerType: '',
  defaultSourceChannel: '批量导入',
  defaultTags: '',
  defaultSkillGroupId: undefined,
  defaultAgentId: undefined,
  defaultRemark: '',
  formTemplateId: undefined
});
const importDialog = reactive({
  visible: false,
  loading: false,
  analyzing: false,
  polling: false,
  file: undefined as File | undefined,
  form: defaultImportForm(),
  analysis: undefined as CustomerImportAnalysisVO | undefined,
  mappings: [] as Array<{ header: string; field?: string }>,
  rules: [] as Array<{ field: string; value: string; skillGroupId?: string | number }>,
  result: undefined as CustomerImportResultVO | undefined,
  batches: [] as CustomerImportResultVO[]
});
const importBatchQuery = reactive<CustomerImportBatchQuery>({ pageNum: 1, pageSize: 10, fileName: '', status: '' });
const importBatchTotal = ref(0);
const importRowEditingId = ref<string | number>();
const importRowEditForm = reactive<CustomerImportRowUpdateForm>({});
let importPollTimer: number | undefined;

const fixedImportFields = [
  { label: '客户姓名', value: 'name' },
  { label: '主号码', value: 'phone' },
  { label: '户号', value: 'accountNo' },
  { label: '其他号码', value: 'additionalPhones' },
  { label: '客户类型', value: 'customerType' },
  { label: '来源渠道', value: 'sourceChannel' },
  { label: '标签', value: 'tags' },
  { label: '技能组ID', value: 'skillGroupId' },
  { label: '坐席ID', value: 'agentId' },
  { label: '备注', value: 'remark' }
];

const normalizeImportHeader = (value?: string) => (value || '').trim().toLowerCase().replace(/\s|_|-|\/|\\/g, '');
const selectedFormTemplate = computed(() => customerFormTemplates.value.find((item) => String(item.id) === String(importDialog.form.formTemplateId)));
const templateImportFields = computed(() =>
  (selectedFormTemplate.value?.fields || [])
    .filter((field) => field.enabled !== false && field.importEnabled !== false && field.fieldType !== 'FILE')
    .map((field) => ({
      label: `${field.fieldName}（表单）`,
      value: `form:${field.fieldCode}`
    }))
);

const customerAccountNo = (row: CustomerVO) => {
  if (row.accountNo && String(row.accountNo).trim()) return String(row.accountNo).trim();
  const data = row.formData || {};
  for (const key of ['accountNo', 'account_no', '户号', 'waterAccountNo', 'water_account_no']) {
    const value = data[key];
    if (value !== undefined && value !== null && String(value).trim()) {
      return String(value).trim();
    }
  }
  return '';
};

const nameInitial = (row: CustomerVO) => {
  const name = String(row.customerName || '').trim();
  return name ? name.slice(0, 1) : '客';
};

const nameTone = (row: CustomerVO) => {
  const seed = String(row.id || row.customerName || row.primaryPhone || '0');
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return String((hash % 5) + 1);
};

const customerPhones = (row: CustomerVO): CustomerPhoneVO[] => {
  if (row.phones?.length) {
    return row.phones;
  }
  if (!row.primaryPhone) {
    return [];
  }
  return [
    {
      id: `primary-${row.id}`,
      phoneNumber: row.primaryPhone,
      normalizedPhone: row.primaryPhone,
      primaryFlag: true,
      enabled: true,
      sortOrder: 0
    }
  ];
};

const primaryPhone = (row: CustomerVO) => {
  const phones = customerPhones(row);
  return phones.find((phone) => phone.primaryFlag) || phones.find((phone) => phone.phoneNumber === row.primaryPhone) || phones[0];
};

const skillGroupName = (skillGroupId?: string | number) => {
  if (!skillGroupId) return '-';
  const group = skillGroups.value.find((item) => String(item.id) === String(skillGroupId));
  return group?.groupName || `${skillGroupId}`;
};

const formatCreateTime = (time?: string) => {
  if (!time) return '';
  return proxy?.parseTime(time, '{y}-{m}-{d} {h}:{i}') || time;
};

const hasErrorRows = computed(() => (importDialog.result?.failedCount || 0) > 0 || (importDialog.result?.skippedCount || 0) > 0);
const canSubmitImport = computed(() => !!importDialog.file && !!importDialog.analysis && importDialog.mappings.some((item) => item.field === 'phone'));
const importRunning = computed(() => isImportRunning(importDialog.result?.status));
const importProgress = computed(() => {
  const result = importDialog.result;
  if (!result || !result.totalCount) return 0;
  return Math.min(100, Math.round((processedCount(result) / result.totalCount) * 100));
});
const importProgressStatus = computed(() => {
  if (importDialog.result?.status === 'FAILED') return 'exception';
  if (isImportFinished(importDialog.result?.status)) return 'success';
  return undefined;
});

const load = async () => {
  loading.value = true;
  try {
    query.dynamicFilters = buildDynamicFilters(querySchemaFields.value, dynamicQueryValues.value);
    const response = await searchCustomers(query);
    rows.value = response.rows;
    total.value = response.total;
  } finally {
    loading.value = false;
  }
};

const handleSearch = () => {
  query.pageNum = 1;
  load();
};
const resetQuery = () => {
  query.pageNum = 1;
  query.primaryPhone = '';
  query.customerName = '';
  query.customerType = '';
  query.skillGroupId = undefined;
  query.assignmentState = '';
  query.templateId = undefined;
  query.accountNo = '';
  query.dynamicFilters = [];
  querySchemaFields.value = [];
  dynamicQueryValues.value = {};
  load();
};

const loadSkillGroups = async () => {
  try {
    const response = await listSkillGroups({ silent: true });
    skillGroups.value = response.data || [];
  } catch {
    skillGroups.value = [];
  }
};

const loadCustomerFormTemplates = async () => {
  const response = await listFormTemplates('CUSTOMER');
  customerFormTemplates.value = (response.data || []).filter((item) => item.enabled);
};

const showDetail = (row: CustomerVO) => {
  void router.push({ name: 'CustomerDetailWorkspace', params: { customerId: String(row.id) } });
};

const openCreateCustomer = () => {
  customerDialogPhone.value = '';
  createVisible.value = true;
};

const openEditCustomer = (row: CustomerVO) => {
  const phone = primaryPhone(row)?.phoneNumber || row.primaryPhone;
  if (!phone) {
    proxy?.$modal.msgWarning('该客户没有可编辑的主号码');
    return;
  }
  customerDialogPhone.value = phone;
  createVisible.value = true;
};

const handleDeleteCustomer = async (row: CustomerVO) => {
  await proxy?.$modal.confirm(`确认删除客户“${row.customerName || row.primaryPhone || row.id}”吗？客户号码将释放，历史通话和工单仍会保留。`);
  await deleteCustomer(row.id);
  proxy?.$modal.msgSuccess('客户资料已删除');
  selectedCustomers.value = selectedCustomers.value.filter((item) => String(item.id) !== String(row.id));
  if (rows.value.length === 1 && (query.pageNum || 1) > 1) {
    query.pageNum = (query.pageNum || 1) - 1;
  }
  await load();
};

const handleSelectionChange = (selection: CustomerVO[]) => {
  selectedCustomers.value = selection;
};

const openAssign = async () => {
  if (!selectedCustomers.value.length) {
    proxy?.$modal.msgWarning('请先选择客户');
    return;
  }
  if (!skillGroups.value.length) {
    await loadSkillGroups();
  }
  assignmentDialog.form = {
    ...defaultAssignmentForm(),
    customerIds: selectedCustomers.value.map((item) => item.id)
  };
  assignmentDialog.visible = true;
};

const resetAssign = () => {
  assignmentDialog.loading = false;
  assignmentDialog.form = defaultAssignmentForm();
};

const submitAssign = async () => {
  if (!selectedCustomers.value.length) {
    proxy?.$modal.msgWarning('请先选择客户');
    return;
  }
  assignmentDialog.loading = true;
  try {
    await assignCustomers({
      ...assignmentDialog.form,
      customerIds: selectedCustomers.value.map((item) => item.id)
    });
    proxy?.$modal.msgSuccess('客户资料已分配');
    assignmentDialog.visible = false;
    await load();
  } finally {
    assignmentDialog.loading = false;
  }
};

const requestDialPhone = async (customer: CustomerVO, phone: CustomerPhoneVO) => {
  if (!phone.enabled) return;
  try {
    await ElMessageBox.confirm(`确认拨打 ${phone.phoneNumber}？`, `拨打${customer.customerName ? ` ${customer.customerName}` : '客户'}电话`, {
      type: 'info',
      confirmButtonText: '立即拨打',
      cancelButtonText: '取消'
    });
  } catch {
    return;
  }
  agentDialBus.emit({
    destination: phone.phoneNumber,
    customerId: customer.id,
    source: 'CUSTOMER_LIST'
  });
};

const handleCreated = async () => {
  query.pageNum = 1;
  await load();
};

const openImport = async () => {
  resetImport();
  importDialog.visible = true;
  await Promise.all([loadSkillGroups(), loadCustomerFormTemplates(), loadImportBatches()]);
};

const resetImport = () => {
  stopImportPolling();
  importFileList.value = [];
  importDialog.file = undefined;
  importDialog.result = undefined;
  importDialog.analysis = undefined;
  importDialog.mappings = [];
  importDialog.rules = [];
  importDialog.batches = [];
  importDialog.loading = false;
  importDialog.analyzing = false;
  importDialog.polling = false;
  importDialog.form = defaultImportForm();
  importBatchQuery.pageNum = 1;
  importBatchQuery.pageSize = 10;
  importBatchQuery.fileName = '';
  importBatchQuery.status = '';
  importBatchTotal.value = 0;
  importRowEditingId.value = undefined;
};

const handleImportFileChange = (file: UploadFile) => {
  importDialog.file = file.raw;
  importDialog.result = undefined;
  importDialog.analysis = undefined;
  importDialog.mappings = [];
};

const handleImportFileRemove = () => {
  importDialog.file = undefined;
};

const downloadImportTemplate = () => proxy?.download('api/v1/customers/import-template', {}, `客户批量导入模板_${Date.now()}.xlsx`);

const downloadImportErrors = () => {
  if (!importDialog.result?.batchId) return;
  proxy?.download(`api/v1/customers/import-batches/${importDialog.result.batchId}/errors`, {}, `客户导入失败明细_${Date.now()}.xlsx`);
};

const analyzeImportFile = async () => {
  if (!importDialog.file) return;
  importDialog.analyzing = true;
  try {
    const response = await analyzeCustomerImportFile(importDialog.file);
    importDialog.analysis = response.data;
    importDialog.mappings = response.data.columns.map((item) => ({ header: item.header, field: item.suggestedField || undefined }));
    applyTemplateFieldSuggestions();
    importDialog.result = undefined;
  } finally {
    importDialog.analyzing = false;
  }
};

const applyTemplateFieldSuggestions = () => {
  if (!importDialog.mappings.length) return;
  const templateFields = selectedFormTemplate.value?.fields || [];
  const templateFieldByName = new Map<string, string>();
  templateFields.forEach((field) => {
    if (field.fieldType === 'FILE') return;
    templateFieldByName.set(normalizeImportHeader(field.fieldName), `form:${field.fieldCode}`);
    templateFieldByName.set(normalizeImportHeader(field.fieldCode), `form:${field.fieldCode}`);
  });
  importDialog.mappings.forEach((item) => {
    if (item.field && !item.field.startsWith('form:')) return;
    item.field = templateFieldByName.get(normalizeImportHeader(item.header)) || (item.field?.startsWith('form:') ? undefined : item.field);
  });
};

const sampleValue = (header: string) => importDialog.analysis?.sampleRows?.find((row) => row[header])?.[header];

const addAssignmentRule = () => {
  importDialog.rules.push({ field: 'customerType', value: '', skillGroupId: undefined });
};

const removeAssignmentRule = (index: number) => {
  importDialog.rules.splice(index, 1);
};

const buildImportForm = (): CustomerImportForm => {
  const mapping: Record<string, string> = {};
  importDialog.mappings.forEach((item) => {
    if (item.field) {
      mapping[item.header] = item.field;
    }
  });
  const rules = importDialog.rules.filter((item) => item.field && item.value && item.skillGroupId);
  return {
    ...importDialog.form,
    fieldMappingJson: JSON.stringify(mapping),
    assignmentRulesJson: JSON.stringify(rules)
  };
};

const submitImport = async () => {
  if (!canSubmitImport.value || !importDialog.file) {
    proxy?.$modal.msgWarning('请先上传并分析文件，且至少映射一个主号码字段');
    return;
  }
  importDialog.loading = true;
  try {
    importDialog.result = (await startCustomerImport(importDialog.file, buildImportForm())).data;
    proxy?.$modal.msgSuccess('导入任务已提交，正在后台处理');
    await loadImportBatches();
    startImportPolling(importDialog.result.batchId);
  } finally {
    importDialog.loading = false;
  }
};

const loadImportBatches = async () => {
  const response = await pageCustomerImportBatches(importBatchQuery);
  importDialog.batches = response.rows || [];
  importBatchTotal.value = response.total || 0;
};

const selectImportBatch = async (batchId?: string | number) => {
  if (!batchId) return;
  importDialog.result = (await getCustomerImportBatch(batchId)).data;
  if (isImportRunning(importDialog.result.status)) {
    startImportPolling(batchId);
  } else {
    stopImportPolling();
  }
};

const searchImportBatches = async () => {
  importBatchQuery.pageNum = 1;
  await loadImportBatches();
};

const startEditImportRow = (row: any) => {
  importRowEditingId.value = row.id;
  importRowEditForm.customerName = row.customerName;
  importRowEditForm.originalPhone = row.originalPhone || row.normalizedPhone || row.primaryPhone;
  importRowEditForm.customerType = row.customerType;
  importRowEditForm.sourceChannel = row.sourceChannel;
  importRowEditForm.tags = row.tags;
  importRowEditForm.skillGroupId = row.skillGroupId;
  importRowEditForm.agentId = row.agentId;
};

const cancelEditImportRow = () => {
  importRowEditingId.value = undefined;
};

const saveImportRow = async () => {
  if (!importDialog.result?.batchId || !importRowEditingId.value) return;
  importDialog.result = (await updateCustomerImportRow(importDialog.result.batchId, importRowEditingId.value, { ...importRowEditForm })).data;
  importRowEditingId.value = undefined;
  await loadImportBatches();
};

const retryImportRows = async (rowId?: string | number) => {
  if (!importDialog.result?.batchId) return;
  importDialog.loading = true;
  try {
    importDialog.result = (await retryCustomerImportRows(importDialog.result.batchId, rowId ? { rowIds: [rowId] } : {})).data;
    await Promise.all([loadImportBatches(), load()]);
    proxy?.$modal.msgSuccess('重试完成');
  } finally {
    importDialog.loading = false;
  }
};

const startImportPolling = (batchId?: string | number) => {
  if (!batchId) return;
  stopImportPolling();
  importDialog.polling = true;
  importPollTimer = window.setInterval(async () => {
    await refreshImportBatch(batchId);
  }, 1500);
  refreshImportBatch(batchId);
};

const refreshImportBatch = async (batchId: string | number) => {
  const result = (await getCustomerImportBatch(batchId)).data;
  importDialog.result = result;
  await loadImportBatches();
  if (!isImportRunning(result.status)) {
    stopImportPolling();
    if (result.importedCount > 0) {
      query.pageNum = 1;
      await load();
    }
  }
};

const stopImportPolling = () => {
  if (importPollTimer !== undefined) {
    window.clearInterval(importPollTimer);
    importPollTimer = undefined;
  }
  importDialog.polling = false;
};

const importStatusLabel = (status: CustomerImportStatus) => ({ IMPORTED: '成功', SKIPPED: '跳过', FAILED: '失败' })[status] || status;
const importStatusType = (status: CustomerImportStatus) =>
  ({ IMPORTED: 'success', SKIPPED: 'warning', FAILED: 'danger' })[status] as 'success' | 'warning' | 'danger';
const importBatchStatusLabel = (status?: CustomerImportBatchStatus) =>
  ({ PENDING: '等待中', IMPORTING: '导入中', PROCESSING: '处理中', SUCCESS: '成功', PARTIAL_SUCCESS: '部分成功', FAILED: '失败' })[status || 'PENDING'] || status;
const importBatchStatusType = (status?: CustomerImportBatchStatus) =>
  ({ PENDING: 'info', IMPORTING: 'primary', PROCESSING: 'primary', SUCCESS: 'success', PARTIAL_SUCCESS: 'warning', FAILED: 'danger' })[status || 'PENDING'] as
    | 'success'
    | 'warning'
    | 'danger'
    | 'info'
    | 'primary';
const processedCount = (result: CustomerImportResultVO) => (result.importedCount || 0) + (result.skippedCount || 0) + (result.failedCount || 0);
const isImportRunning = (status?: CustomerImportBatchStatus) => status === 'PENDING' || status === 'IMPORTING' || status === 'PROCESSING';
const isImportFinished = (status?: CustomerImportBatchStatus) => status === 'SUCCESS' || status === 'PARTIAL_SUCCESS';

onMounted(() => {
  const assignmentState = String(route.query.assignmentState || '');
  if (assignmentState === 'ASSIGNED' || assignmentState === 'UNASSIGNED') {
    query.assignmentState = assignmentState;
  }
  // periodNew：首页「时段新增」暂无创建时间筛选项，先进客户列表便于继续筛
  load();
  loadSkillGroups();
  loadCustomerFormTemplates();
});
onBeforeUnmount(stopImportPolling);
</script>

<style scoped>
.customer-list-page {
  --customer-ink: #1f2a37;
  --customer-muted: #6b7280;
  --customer-line: #e5eaf0;
  --customer-soft: #f4f8fb;
  --customer-panel: #ffffff;
  --customer-accent: #0f766e;
  --customer-accent-soft: #e6f4f2;
  --customer-sky: #0369a1;
  --customer-sky-soft: #e8f4fb;
  --customer-amber: #b45309;
  --customer-amber-soft: #fff7ed;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: calc(100vh - 84px);
  padding: 16px 18px 18px;
  overflow: hidden;
  background: #ffffff;
}

.customer-panel {
  margin-bottom: 0;
  border: 1px solid var(--customer-line);
  border-radius: 12px;
  background: #ffffff;
  box-shadow: none;
}

.customer-panel :deep(.el-card__body) {
  padding: 16px 20px;
}

.customer-panel--filter {
  flex-shrink: 0;
  background: #ffffff;
}

.customer-panel--filter :deep(.el-card__body) {
  padding: 16px 20px 10px;
}

.customer-panel--list {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}

.customer-panel--list :deep(.el-card__body) {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
  height: 100%;
  padding-bottom: 8px;
  overflow: hidden;
}

.customer-filter :deep(.el-form-item) {
  margin-bottom: 10px;
}

.customer-filter :deep(.el-form-item__label) {
  color: #475569;
  font-weight: 600;
}

.customer-filter :deep(.el-input__wrapper),
.customer-filter :deep(.el-select__wrapper) {
  border-radius: 8px;
  background: #ffffff;
  box-shadow: 0 0 0 1px #e2e8f0 inset;
}

.customer-filter :deep(.el-input__wrapper:hover),
.customer-filter :deep(.el-select__wrapper:hover) {
  box-shadow: 0 0 0 1px #cbd5e1 inset;
}

.customer-filter :deep(.el-input__wrapper.is-focus),
.customer-filter :deep(.el-select__wrapper.is-focused) {
  box-shadow: 0 0 0 1px var(--el-color-primary) inset;
}

.filter-input {
  width: 160px;
}

.filter-input--phone {
  width: 180px;
}

.table-toolbar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
}

.table-toolbar__title {
  display: inline-flex;
  align-items: center;
  min-width: 0;
  gap: 10px;
  color: var(--customer-ink);
}

.table-toolbar__badge {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: linear-gradient(135deg, #0f766e, #0284c7);
  box-shadow: 0 0 0 4px rgba(15, 118, 110, 0.12);
}

.table-toolbar__copy {
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
}

.table-toolbar__title strong {
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.01em;
}

.table-toolbar__count,
.table-toolbar__selected {
  color: var(--customer-muted);
  font-size: 12px;
}

.table-toolbar__count {
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(3, 105, 161, 0.08);
  color: var(--customer-sky);
}

.table-toolbar__selected {
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--customer-amber-soft);
  color: var(--customer-amber);
}

.table-toolbar__actions {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.table-wrap {
  flex: 1 1 auto;
  width: 100%;
  min-height: 0;
  height: 0;
  overflow: hidden;
  border: 1px solid #e8eef3;
  border-radius: 10px;
  background: #fff;
}

.customer-table {
  width: 100%;
}

.customer-list-page .customer-table :deep(.customer-name-column .cell) {
  padding-left: 8px;
}

.table-wrap :deep(.el-table) {
  --el-table-border-color: #eef2f6;
  --el-table-header-bg-color: #f7fafc;
  --el-table-row-hover-bg-color: #f3faf8;
  --el-table-bg-color: #fff;
  --el-table-tr-bg-color: #fff;
  height: 100%;
}

.table-wrap :deep(.el-table th.el-table__cell) {
  color: #475569;
  font-weight: 600;
  background: linear-gradient(180deg, #f8fbfd, #f3f7fa);
}

.table-wrap :deep(.el-table .el-table__cell) {
  padding: 12px 0;
  color: var(--customer-ink);
}

.table-wrap :deep(.el-table__row:hover > td.el-table__cell) {
  background: #f3faf8 !important;
}

.name-cell {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  padding: 0;
  gap: 10px;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.name-avatar {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  color: #fff;
  font-size: 13px;
  font-weight: 700;
}

.name-avatar[data-tone='1'] {
  background: linear-gradient(135deg, #0f766e, #14b8a6);
}

.name-avatar[data-tone='2'] {
  background: linear-gradient(135deg, #0369a1, #38bdf8);
}

.name-avatar[data-tone='3'] {
  background: linear-gradient(135deg, #c2410c, #fb923c);
}

.name-avatar[data-tone='4'] {
  background: linear-gradient(135deg, #047857, #34d399);
}

.name-avatar[data-tone='5'] {
  background: linear-gradient(135deg, #1d4ed8, #60a5fa);
}

.name-text {
  overflow: hidden;
  color: #0f172a;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.name-cell:hover .name-text {
  color: var(--customer-accent);
}

.phone-cell {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  gap: 6px;
}

.phone-link {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  padding: 3px 8px 3px 6px;
  gap: 5px;
  border: 1px solid #dbeafe;
  border-radius: 999px;
  background: var(--customer-sky-soft);
  color: var(--customer-sky);
  font: inherit;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.phone-link span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.phone-link .el-icon {
  flex: none;
  color: inherit;
  font-size: 14px;
}

.phone-link:hover {
  border-color: #7dd3fc;
  background: #dff3ff;
  color: #075985;
}

.phone-extra {
  flex: none;
  min-width: 22px;
  padding: 0 6px;
  border-radius: 999px;
  background: #ecfeff;
  color: #0e7490;
  font-size: 12px;
  line-height: 18px;
  text-align: center;
  cursor: pointer;
}

.phone-extra:hover {
  background: #cffafe;
}

.phone-disabled {
  color: var(--el-text-color-placeholder);
  text-decoration: line-through;
}

.account-chip {
  display: inline-block;
  max-width: 100%;
  padding: 2px 10px;
  overflow: hidden;
  border: 1px solid #99f6e4;
  border-radius: 999px;
  background: var(--customer-accent-soft);
  color: var(--customer-accent);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.02em;
  line-height: 20px;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: middle;
}

.account-empty {
  display: inline-block;
  padding: 2px 10px;
  border: 1px solid #fed7aa;
  border-radius: 999px;
  background: var(--customer-amber-soft);
  color: var(--customer-amber);
  font-size: 12px;
  line-height: 20px;
}

.time-cell {
  color: #64748b;
  font-variant-numeric: tabular-nums;
}

.text-muted {
  color: var(--el-text-color-placeholder);
}

.customer-panel--list :deep(.pagination-container) {
  flex-shrink: 0;
  margin-top: 10px;
  padding: 4px 0 0;
}

.row-action-view {
  color: #0284c7;
}

.row-action-edit {
  color: #0f766e;
}

.assign-cell {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.tag-cell {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
}

.tag-more {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.row-actions {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
}

.row-action-btn {
  padding: 4px;
}

.column-setting-title {
  margin-bottom: 8px;
  font-weight: 500;
  color: var(--el-text-color-primary);
}

.column-setting-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.column-setting-tip {
  padding-top: 8px;
  margin-top: 8px;
  border-top: 1px solid var(--el-border-color-lighter);
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 1.5;
}

.assignment-form {
  margin-top: 18px;
}

.phone-popover-title {
  margin-bottom: 8px;
  color: var(--el-text-color-secondary);
  font-size: 13px;
}

.phone-popover-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.phone-popover-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 34px;
  padding: 5px 4px;
  gap: 12px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.phone-popover-item:last-child {
  border-bottom: 0;
}

.phone-popover-tags {
  display: flex;
  flex: none;
  gap: 4px;
}

.is-disabled {
  color: var(--el-text-color-placeholder);
  text-decoration: line-through;
}

.import-help {
  display: flex;
  flex-direction: column;
  margin-top: 4px;
  line-height: 1.7;
}

.import-drawer {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-right: 4px;
}

.import-section {
  border-radius: 4px;
}

.import-section-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-weight: 600;
}

.muted {
  color: var(--el-text-color-secondary);
  font-size: 13px;
  font-weight: 400;
}

.import-template-selector {
  margin-bottom: 12px;
}

.template-select {
  width: 320px;
  margin-right: 12px;
}

.import-options {
  padding: 4px 0 0;
}

.rule-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 8px 0 10px;
}

.rule-title {
  font-weight: 600;
}

.rule-table {
  margin-top: 6px;
}

.drawer-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.import-options-shell {
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 4px;
  background: var(--el-fill-color-lighter);
}

.import-summary {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
  gap: 10px;
}

.import-task-panel {
  padding: 12px;
  margin-bottom: 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 4px;
  background: var(--el-fill-color-blank);
}

.import-task-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
  gap: 12px;
  font-weight: 600;
}

.import-task-panel .import-summary {
  margin-top: 12px;
}

.import-batch-table {
  margin-top: 12px;
}

.import-batch-filter {
  display: flex;
  align-items: center;
  margin-top: 14px;
  gap: 8px;
}

.import-batch-filter .el-input,
.import-batch-filter .el-select {
  width: 180px;
}

.import-batch-pagination {
  justify-content: flex-end;
  margin-top: 12px;
}

.import-upload-layout {
  display: grid;
  grid-template-columns: minmax(420px, 1fr) 180px;
  gap: 16px;
  align-items: stretch;
  margin: 10px 0 2px;
}

.import-uploader {
  width: 100%;
}

.import-uploader :deep(.el-upload),
.import-uploader :deep(.el-upload-dragger) {
  width: 100%;
}

.import-uploader :deep(.el-upload-dragger) {
  min-height: 168px;
  padding: 28px 20px 18px;
  border-radius: 4px;
}

.import-upload-actions {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 12px;
}

.import-upload-actions .el-button {
  width: 100%;
  margin-left: 0;
}

@media (max-width: 960px) {
  .import-upload-layout {
    grid-template-columns: 1fr;
  }

  .import-upload-actions {
    flex-direction: row;
    justify-content: flex-start;
  }

  .import-upload-actions .el-button {
    width: auto;
  }
}
</style>

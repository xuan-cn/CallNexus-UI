<template>
  <div class="app-container outage-page">
    <div class="outage-shell">
      <div class="outage-shell__header">
        <div class="page-heading">
          <h3>停水管理</h3>
          <p v-if="isArrearsTab">欠费停水按户维护，缴费后人工通水，不自动复水</p>
          <p v-else-if="isCompareTab">人工库与 GIS 智能停水库动态对比分析，输出对比报告与置信度等指标</p>
          <p v-else>通知可提前生效并发布；到开始时间后自动显示为生效中。预计恢复过后仍待人工复水</p>
        </div>
        <div class="page-actions">
          <el-button v-if="!isCompareTab" type="primary" plain icon="DataAnalysis" @click="switchType(COMPARE_TAB)">
            人工库 / GIS 对比分析
          </el-button>
          <el-button @click="openAffectedUsersPage">受影响用户查询</el-button>
          <el-button @click="onRefresh">刷新</el-button>
          <el-button v-if="isArrearsTab" type="primary" icon="Plus" @click="openArrearsCreate">新增欠费户</el-button>
          <el-button v-else type="primary" icon="Plus" @click="openCreate">新增停水通知</el-button>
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
        <div v-if="!isArrearsTab && !isCompareTab" class="filter-right">
          <el-select v-model="query.status" clearable placeholder="状态" class="filter-status" @change="reload">
            <el-option v-for="item in OUTAGE_STATUS_OPTIONS" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
          <el-input
            v-model="query.keyword"
            clearable
            placeholder="编号 / 标题 / 事由 / 范围"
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

      <ArrearsOutagePanel v-if="isArrearsTab" ref="arrearsPanelRef" embedded />
      <OutageComparePanel v-else-if="isCompareTab" ref="comparePanelRef" @compare="openCompare" @edit="editManualLib" />

      <div v-else class="table-panel">
        <el-table
          v-loading="loading"
          :data="rows"
          size="small"
          class="outage-table"
          empty-text="暂无停水通知，点击右上角新增"
        >
          <el-table-column label="编号" width="112">
            <template #default="{ row }">
              <span class="notice-no">{{ row.noticeNo || '—' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="类型" width="88">
            <template #default="{ row }">
              <span class="type-chip" :class="`type-chip--${row.templateCode}`">
                {{ row.templateLabel || templateLabel(row.templateCode) }}
              </span>
            </template>
          </el-table-column>
          <el-table-column label="标题" min-width="140" show-overflow-tooltip>
            <template #default="{ row }">
              <span class="notice-title">{{ row.title || '未命名通知' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="影响范围" min-width="120" show-overflow-tooltip>
            <template #default="{ row }">
              <span class="scope-text">{{ row.impactScope || '—' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="阀门口径" width="84" align="center" show-overflow-tooltip>
            <template #default="{ row }">
              <span>{{ valveSizeOf(row) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="户数" width="72" align="center">
            <template #default="{ row }">
              <span>{{ row.accountCount ?? 0 }}</span>
              <span v-if="row.accountsIncomplete" class="account-flag">未齐</span>
            </template>
          </el-table-column>
          <el-table-column label="置信度" width="104" align="center">
            <template #default="{ row }">
              <button type="button" class="conf-chip" :class="`conf-chip--${rowMetrics(row).level}`" @click="openCompare(row)">
                {{ rowMetrics(row).comparable ? `${fmtPct(rowMetrics(row).confidence)} ${rowMetrics(row).levelText}` : rowMetrics(row).levelText }}
              </button>
            </template>
          </el-table-column>
          <el-table-column label="停水时段" min-width="168" show-overflow-tooltip>
            <template #default="{ row }">
              <span class="time-text">{{ shortTime(row.startTime) || '—' }} ~ {{ shortTime(row.endTime) || '—' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="96" align="center">
            <template #default="{ row }">
              <span class="status-dot" :class="statusClass(row)">
                {{ displayStatus(row) }}
              </span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="276" align="right" fixed="right">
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
                <el-button link type="primary" @click="openCompare(row)">对比</el-button>
                <el-button v-if="row.status === 'DRAFT'" link type="success" @click="doActivate(row)">生效</el-button>
                <el-button v-if="row.status === 'ACTIVE' && !isPendingRow(row)" link type="warning" @click="openRestore(row)">复水</el-button>
                <el-button v-if="row.status === 'ACTIVE'" link type="primary" @click="openPostpone(row)">延后</el-button>
                <el-button v-if="row.status === 'RESTORED'" link type="warning" @click="openReoutage(row)">再次停水</el-button>
                <el-button v-if="row.status === 'RESTORED'" link type="info" @click="doArchive(row)">归档</el-button>
                <el-dropdown v-if="row.status !== 'ARCHIVED'" trigger="click" @command="(cmd) => onMoreCommand(cmd, row)">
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
      :size="form.templateCode === 'ARREARS' ? '680px' : 'min(860px, 100vw)'"
      destroy-on-close
      append-to-body
      :close-on-press-escape="!mapExpanded"
      class="outage-drawer"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-position="top" :disabled="dialog.readonly" class="outage-form">
        <section class="form-section form-section--type">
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
          <el-form-item label="标题" prop="title" required>
            <el-input v-model="form.title" maxlength="100" show-word-limit placeholder="请填写标题" />
          </el-form-item>

          <template v-if="form.templateCode === 'PLANNED'">
            <el-form-item label="停水事由" prop="reason" required>
              <el-input v-model="form.reason" type="textarea" :rows="2" maxlength="500" show-word-limit placeholder="请填写停水事由" />
            </el-form-item>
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
            <el-form-item label="发布单位" prop="sourceUnit" required>
              <el-input v-model="form.sourceUnit" placeholder="如：城北分公司" />
            </el-form-item>
            <el-form-item label="阀门口径">
              <el-input v-model="form.extra.valveSize" maxlength="20" placeholder="如：DN100" />
            </el-form-item>
          </template>

          <template v-else-if="form.templateCode === 'TEMPORARY'">
            <el-form-item label="子模板" prop="subTemplate" required>
              <el-radio-group v-model="form.subTemplate" class="sub-radio">
                <el-radio-button v-for="item in TEMPORARY_SUB_OPTIONS" :key="item.value" :value="item.value">{{
                  item.label
                }}</el-radio-button>
              </el-radio-group>
            </el-form-item>
            <el-form-item label="停水事由" prop="reason" required>
              <el-input v-model="form.reason" type="textarea" :rows="2" placeholder="请填写停水事由" />
            </el-form-item>
            <el-row :gutter="10">
              <el-col :span="8">
                <el-form-item label="预计小时">
                  <el-input-number v-model="form.expectedHours" :min="0" :max="720" :step="0.5" style="width: 100%" />
                </el-form-item>
              </el-col>
              <el-col :span="16">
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
              <el-col v-if="form.subTemplate === 'REPAIR_VALVE'" :span="12">
                <el-form-item label="关阀位置">
                  <el-input v-model="form.extra.valveLocation" placeholder="如：某某路某某号阀门" />
                </el-form-item>
              </el-col>
              <el-col v-if="form.subTemplate === 'REPAIR_VALVE'" :span="12">
                <el-form-item label="阀门口径">
                  <el-input v-model="form.extra.valveSize" maxlength="20" placeholder="如：DN100" />
                </el-form-item>
              </el-col>
              <el-col v-if="form.subTemplate === 'REPAIR_VALVE'" :span="12">
                <el-form-item label="影响片区">
                  <el-input v-model="form.impactScope" placeholder="文字描述影响片区" />
                </el-form-item>
              </el-col>
              <el-col v-if="form.subTemplate === 'BOOSTER_CLEAN'" :span="12">
                <el-form-item label="加压站名称">
                  <el-input v-model="form.extra.boosterName" />
                </el-form-item>
              </el-col>
              <el-col v-if="form.subTemplate === 'BOOSTER_CLEAN'" :span="12">
                <el-form-item label="影响范围">
                  <el-input v-model="form.impactScope" />
                </el-form-item>
              </el-col>
            </el-row>
          </template>

          <template v-else-if="form.templateCode === 'ARREARS'">
            <div class="arrears-migrate-tip">
              <p>欠费停水请在上方「欠费停水」页签按户维护，缴费后点通水即可。</p>
              <el-button type="primary" plain @click="dialog.visible = false; openArrearsOutagePage()">打开欠费停水</el-button>
            </div>
          </template>
        </section>

        <section v-if="form.templateCode === 'PLANNED'" class="form-section">
          <div class="section-label">GIS 智能停水库 · {{ mapSource === 'GIS' ? '威派格 GIS' : '地图圈选' }}</div>
          <div class="map-panel">
            <div class="map-panel__toolbar">
              <div>
                <strong>画范围</strong>
                <p>{{ mapHint }}</p>
              </div>
              <div class="map-panel__actions">
                <el-button
                  v-if="mapUrl && mapVisible"
                  type="primary"
                  size="small"
                  :icon="FullScreen"
                  :disabled="false"
                  @click="mapExpanded = true"
                >
                  放大地图
                </el-button>
                <el-button
                  v-if="!dialog.readonly || form.geomJson"
                  type="primary"
                  plain
                  size="small"
                  :disabled="mapLoading || !mapUrl"
                  @click="reloadMap"
                >
                  {{ mapLoading ? '加载中…' : mapVisible ? '重新加载' : dialog.readonly ? '查看地图' : '加载地图' }}
                </el-button>
              </div>
            </div>
            <div v-if="mapUrl && mapVisible" class="map-stage">
              <div class="map-stage__overlay" :class="{ 'is-expanded': mapExpanded }" :role="mapExpanded ? 'dialog' : undefined" aria-label="地图圈选">
                <div class="map-stage__box">
                  <div v-if="mapExpanded" class="map-stage__head">
                    <div>
                      <strong>画范围 · {{ mapSource === 'GIS' ? '威派格 GIS' : '地图圈选' }}</strong>
                      <p>{{ mapHint }}</p>
                    </div>
                    <div class="map-panel__actions">
                      <span v-if="form.geomJson || form.accounts.length" class="map-stage__status">
                        {{ form.geomJson ? '已接收范围几何' : '当前户号' }} · {{ form.accounts.length }} 户
                      </span>
                      <el-button type="primary" size="small" :disabled="false" @click="mapExpanded = false">收起地图</el-button>
                    </div>
                  </div>
                  <iframe ref="mapFrameRef" :src="mapUrl" class="map-frame" title="outage-map" />
                </div>
              </div>
            </div>
            <div v-else class="map-placeholder">
              <el-icon :size="18"><Location /></el-icon>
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
              placeholder="输入后回车添加"
              style="width: 100%"
            />
          </el-form-item>
        </section>

        <section v-if="form.templateCode === 'TEMPORARY'" class="form-section">
          <div class="section-label">GIS 智能停水库 · {{ mapSource === 'GIS' ? '威派格 GIS' : 'GIS 辅助' }}</div>
          <p class="section-hint">圈选或爆管分析后回传户号，供热线解答。</p>
          <div class="map-panel">
            <div class="map-panel__toolbar">
              <div>
                <strong>辅助画范围</strong>
                <p>{{ mapHint }}</p>
              </div>
              <div class="map-panel__actions">
                <el-button
                  v-if="mapUrl && mapVisible"
                  type="primary"
                  size="small"
                  :icon="FullScreen"
                  :disabled="false"
                  @click="mapExpanded = true"
                >
                  放大地图
                </el-button>
                <el-button
                  v-if="!dialog.readonly || form.geomJson"
                  type="primary"
                  plain
                  size="small"
                  :disabled="mapLoading || !mapUrl"
                  @click="reloadMap"
                >
                  {{ mapLoading ? '加载中…' : mapVisible ? '重新加载' : dialog.readonly ? '查看地图' : '加载地图' }}
                </el-button>
              </div>
            </div>
            <div v-if="mapUrl && mapVisible" class="map-stage">
              <div class="map-stage__overlay" :class="{ 'is-expanded': mapExpanded }" :role="mapExpanded ? 'dialog' : undefined" aria-label="地图圈选">
                <div class="map-stage__box">
                  <div v-if="mapExpanded" class="map-stage__head">
                    <div>
                      <strong>辅助画范围 · {{ mapSource === 'GIS' ? '威派格 GIS' : 'GIS 辅助' }}</strong>
                      <p>{{ mapHint }}</p>
                    </div>
                    <div class="map-panel__actions">
                      <span v-if="form.geomJson || form.accounts.length" class="map-stage__status">
                        {{ form.geomJson ? '已接收范围几何' : '当前户号' }} · {{ form.accounts.length }} 户
                      </span>
                      <el-button type="primary" size="small" :disabled="false" @click="mapExpanded = false">收起地图</el-button>
                    </div>
                  </div>
                  <iframe ref="mapFrameRef" :src="mapUrl" class="map-frame" title="outage-map-temp" />
                </div>
              </div>
            </div>
            <div v-else class="map-placeholder">
              <el-icon :size="18"><Location /></el-icon>
              <span>{{ mapPlaceholder }}</span>
            </div>
            <div v-if="form.geomJson || form.accounts.length" class="map-meta">
              {{ form.geomJson ? '已接收范围几何' : '已回传户号' }} · {{ form.accounts.length }} 户
            </div>
          </div>
        </section>

      </el-form>

      <section v-if="form.templateCode === 'PLANNED' || form.templateCode === 'TEMPORARY'" class="compare-block">
        <div class="compare-block__head">
          <div>
            <strong>动态对比分析</strong>
            <span>人工库或 GIS 智能停水库变动后实时重新计算</span>
          </div>
          <div>
            <el-button size="small" @click="openFormCompare(false)">对比明细</el-button>
            <el-button size="small" type="primary" plain :disabled="!form.accounts.length" @click="openFormCompare(true)">输出报告</el-button>
          </div>
        </div>
        <OutageCompareMetrics :metrics="formMetrics" :extra="detailItems(form.accounts)" compact />
        <p class="compare-block__text">{{ conclusionOf(formMetrics) }}</p>
      </section>

      <div v-if="form.templateCode === 'PLANNED' || form.templateCode === 'TEMPORARY'" ref="accountSectionRef" class="form-section">
          <div class="account-panel">
            <div class="account-panel__head">
              <div>
                <strong>{{ libText.title }}</strong>
                <p>{{ libText.hint }}</p>
              </div>
              <span class="section-chip" :class="{ ready: libAccounts.length > 0 }">{{ libAccounts.length }} 户</span>
            </div>
            <div class="account-panel__body">
              <el-radio-group v-model="libTab" size="small" class="lib-tabs">
                <el-radio-button value="manual">人工库 {{ formMetrics.manual }}</el-radio-button>
                <el-radio-button value="gis">GIS 智能停水库 {{ formMetrics.gis }}</el-radio-button>
                <el-radio-button value="all">生效名单 {{ form.accounts.length }}</el-radio-button>
              </el-radio-group>
              <div v-if="!dialog.readonly && libTab !== 'all'" class="account-panel__toolbar">
                <el-button v-if="libTab === 'manual'" type="primary" size="small" @click="openAccountEditor()">添加户号</el-button>
                <el-button
                  v-else
                  type="primary"
                  size="small"
                  :disabled="mapLoading || !mapUrl"
                  @click="reloadMapForLib"
                >{{ mapLoading ? '加载中…' : 'GIS 地图圈选' }}</el-button>
                <el-button size="small" @click="downloadTemplate">下载模板</el-button>
                <el-upload
                  :key="importUploadKey"
                  ref="importUploadRef"
                  :auto-upload="false"
                  :show-file-list="false"
                  :limit="1"
                  accept=".xlsx,.xls"
                  :disabled="importing"
                  :on-change="(file) => onImportFile(file)"
                  :on-exceed="(files) => onImportExceed(files, 'append')"
                >
                  <el-button size="small" :loading="importing">{{ libTab === 'gis' ? '导入 GIS 名单' : '导入人工库' }}</el-button>
                </el-upload>
                <el-button size="small" :loading="filling" :disabled="!missingCount" @click="fillAccounts(false)">
                  {{ filling ? fillProgress || '补全中' : `补全档案${missingCount ? ` ${missingCount}` : ''}` }}
                </el-button>
                <el-button size="small" :disabled="!libAccounts.length" @click="clearAccounts">清空</el-button>
              </div>
              <div v-if="fillHint" class="fill-hint">{{ fillHint }}</div>
              <el-input
                v-model="accountKeyword"
                :disabled="false"
                clearable
                size="small"
                placeholder="按户号 / 户名 / 表号 / 电话 / 地址搜索"
                class="account-search"
              >
                <template #prefix>
                  <el-icon><Search /></el-icon>
                </template>
              </el-input>
              <div v-if="!filteredAccounts.length" class="account-empty">
                <strong>{{ accountKeyword.trim() ? '没有匹配的户号' : `${libText.title}暂无户号` }}</strong>
                <span>{{ accountKeyword.trim() ? '换个关键词再搜' : libText.empty }}</span>
              </div>
              <el-table v-else :data="pagedAccounts" size="small" max-height="280" class="account-table">
                <el-table-column prop="accountNo" label="户号" min-width="96" show-overflow-tooltip />
                <el-table-column prop="accountName" label="户名" min-width="80" show-overflow-tooltip>
                  <template #default="{ row }">{{ row.accountName || '—' }}</template>
                </el-table-column>
                <el-table-column prop="meterNo" label="表号" min-width="96" show-overflow-tooltip>
                  <template #default="{ row }">{{ row.meterNo || '—' }}</template>
                </el-table-column>
                <el-table-column prop="phone" label="联系电话" width="106" show-overflow-tooltip>
                  <template #default="{ row }">{{ row.phone || '—' }}</template>
                </el-table-column>
                <el-table-column prop="address" label="地址" min-width="120" show-overflow-tooltip>
                  <template #default="{ row }">{{ row.address || '—' }}</template>
                </el-table-column>
                <el-table-column label="对比结果" width="92" align="center">
                  <template #default="{ row }">
                    <el-tag
                      size="small"
                      :type="kindOf(row.accountNo) === 'both' ? 'success' : kindOf(row.accountNo) === 'manual' ? 'warning' : 'primary'"
                    >{{ KIND_TEXT[kindOf(row.accountNo)] }}</el-tag>
                  </template>
                </el-table-column>
                <el-table-column v-if="!dialog.readonly && libTab !== 'all'" label="操作" width="104" align="right">
                  <template #default="{ row }">
                    <el-button link type="primary" @click="openAccountEditor(row)">编辑</el-button>
                    <el-button link type="danger" @click="removeAccount(row.accountNo)">删除</el-button>
                  </template>
                </el-table-column>
              </el-table>
              <div v-if="filteredAccounts.length" class="account-pager">
                <el-pagination
                  v-model:current-page="accountPage"
                  :disabled="false"
                  small
                  background
                  layout="total, prev, pager, next"
                  :page-size="accountPageSize"
                  :total="filteredAccounts.length"
                />
              </div>
            </div>
          </div>
      </div>

      <section v-if="dialog.mode === 'view' && viewNotice?.announceBody" class="form-section notice-preview">
        <div class="section-label">停水通知</div>
        <pre>{{ viewNotice.announceBody }}</pre>
      </section>
      <section v-if="dialog.mode === 'view' && viewNotice?.restoreAnnounceBody" class="form-section notice-preview">
        <div class="section-label">复水通知{{ viewNotice.restoreModeLabel ? ` · ${viewNotice.restoreModeLabel}` : '' }}</div>
        <p v-if="viewNotice.restoredAt" class="notice-preview__meta">复水时间 {{ viewNotice.restoredAt }}</p>
        <pre>{{ viewNotice.restoreAnnounceBody }}</pre>
      </section>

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

    <el-dialog
      v-model="accountEditor.visible"
      :title="accountEditor.originalNo ? '编辑户号' : '添加户号'"
      width="440px"
      append-to-body
      class="account-editor-dialog"
    >
      <p class="account-editor-dialog__hint">户号必填，其余信息可稍后补。</p>
      <el-form label-position="top" class="account-editor-form">
        <el-form-item label="户号" required>
          <el-input v-model="accountEditor.accountNo" maxlength="64" placeholder="请填写户号" :disabled="libTab === 'gis'" />
        </el-form-item>
        <el-form-item>
          <template #label>
            <span>户名</span>
            <em>选填</em>
          </template>
          <el-input v-model="accountEditor.accountName" maxlength="64" placeholder="请填写户名" />
        </el-form-item>
        <el-form-item>
          <template #label>
            <span>水表编号</span>
            <em>选填</em>
          </template>
          <el-input v-model="accountEditor.meterNo" maxlength="64" placeholder="请填写水表编号" />
        </el-form-item>
        <el-form-item>
          <template #label>
            <span>联系电话</span>
            <em>选填</em>
          </template>
          <el-input v-model="accountEditor.phone" maxlength="32" placeholder="请填写联系电话" />
        </el-form-item>
        <el-form-item>
          <template #label>
            <span>地址</span>
            <em>选填</em>
          </template>
          <el-input v-model="accountEditor.address" maxlength="200" placeholder="请填写地址" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="accountEditor.visible = false">取消</el-button>
        <el-button type="primary" @click="saveAccountEditor">保存</el-button>
      </template>
    </el-dialog>

    <OutageCompareDialog
      v-model="compareDialog.visible"
      :data="compareDialog.data"
      :report="compareDialog.report"
      :editable="!!compareDialog.editRow"
      @edit="editFromCompare"
    />

    <el-dialog
      v-model="restoreDialog.visible"
      width="560px"
      append-to-body
      destroy-on-close
      class="action-dialog action-dialog--restore"
    >
      <template #header>
        <div class="action-dialog__head">
          <strong>复水</strong>
          <span>{{ restoreDialog.title || '停水通知' }}</span>
        </div>
      </template>
      <p class="action-dialog__hint">预计恢复时间过后仍可能在停水，确认实际通水后再复水。</p>
      <el-form label-position="top" class="action-dialog__form">
        <div class="action-dialog__grid">
          <el-form-item label="复水时间" required>
            <el-date-picker
              v-model="restoreDialog.restoredAt"
              type="datetime"
              value-format="YYYY-MM-DD HH:mm:ss"
              placeholder="请选择复水时间"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item label="复水区域">
            <el-input v-model="restoreDialog.impactScope" maxlength="1000" placeholder="复水影响范围" />
          </el-form-item>
        </div>
        <div class="action-dialog__notice">
          <div class="action-dialog__notice-head">
            <span>复水通知</span>
            <el-button link type="primary" @click="fillRestoreBody">按当前信息生成</el-button>
          </div>
          <el-input
            v-model="restoreDialog.restoreAnnounceBody"
            type="textarea"
            :rows="7"
            maxlength="2000"
            show-word-limit
            placeholder="请填写复水通知"
          />
        </div>
      </el-form>
      <template #footer>
        <el-button @click="restoreDialog.visible = false">取消</el-button>
        <el-button type="primary" :loading="actionSaving" @click="submitRestore">确认复水</el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="postponeDialog.visible"
      width="480px"
      append-to-body
      destroy-on-close
      class="action-dialog action-dialog--postpone"
    >
      <template #header>
        <div class="action-dialog__head">
          <strong>延后</strong>
          <span>{{ postponeDialog.title || '停水通知' }}</span>
        </div>
      </template>
      <div class="action-dialog__meta">
        <span>当前预计恢复</span>
        <strong>{{ postponeDialog.currentEnd || '未填写' }}</strong>
      </div>
      <p class="action-dialog__hint">延后后仍为停水中，预计恢复时间会同步更新。</p>
      <el-form label-position="top" class="action-dialog__form">
        <el-form-item label="延后至" required>
          <el-date-picker
            v-model="postponeDialog.endTime"
            type="datetime"
            value-format="YYYY-MM-DD HH:mm:ss"
            placeholder="请选择新的预计恢复时间"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="延后说明">
          <el-input
            v-model="postponeDialog.reason"
            type="textarea"
            :rows="3"
            maxlength="300"
            show-word-limit
            placeholder="选填，如检修未完成"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="postponeDialog.visible = false">取消</el-button>
        <el-button type="primary" :loading="actionSaving" @click="submitPostpone">确认延后</el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="reoutageDialog.visible"
      width="520px"
      append-to-body
      destroy-on-close
      class="action-dialog action-dialog--reoutage"
    >
      <template #header>
        <div class="action-dialog__head">
          <strong>再次停水</strong>
          <span>{{ reoutageDialog.title || '停水通知' }}</span>
        </div>
      </template>
      <p class="action-dialog__hint">已复水后可再次停水，需重新填写事由和起止时间。</p>
      <el-form label-position="top" class="action-dialog__form">
        <el-form-item label="标题">
          <el-input v-model="reoutageDialog.title" maxlength="100" show-word-limit />
        </el-form-item>
        <el-form-item label="停水事由" required>
          <el-input
            v-model="reoutageDialog.reason"
            type="textarea"
            :rows="3"
            maxlength="500"
            show-word-limit
            placeholder="请填写再次停水原因"
          />
        </el-form-item>
        <el-form-item label="起止时间" required>
          <el-date-picker
            v-model="reoutageDialog.timeRange"
            type="datetimerange"
            value-format="YYYY-MM-DD HH:mm:ss"
            start-placeholder="开始"
            end-placeholder="预计恢复"
            style="width: 100%"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="reoutageDialog.visible = false">取消</el-button>
        <el-button type="primary" :loading="actionSaving" @click="submitReoutage">确认停水</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts" name="WaterOutage">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import ArrearsOutagePanel from '@/views/callcenter/water-arrears-outage/ArrearsOutagePanel.vue';
import OutageCompareDialog from './OutageCompareDialog.vue';
import OutageCompareMetrics from './OutageCompareMetrics.vue';
import OutageComparePanel from './OutageComparePanel.vue';
import {
  KIND_TEXT,
  alignLibs,
  conclusionOf,
  countLibs,
  countOfNotice,
  detailItems,
  emptyLibs,
  fillBlanks,
  findSameNo,
  fmtPct,
  loadLibs,
  metricsOf,
  needsFill,
  parseGisUsers,
  writeLibs,
  type AccountLibs,
  type CompareKind,
  type CompareMetrics,
  type ReportNotice
} from './outageCompare';
import {
  ElMessage,
  ElMessageBox,
  type FormInstance,
  type FormRules,
  type UploadFile,
  type UploadInstance,
  type UploadRawFile
} from 'element-plus';
import { Document, FullScreen, Location, Search, UploadFilled } from '@element-plus/icons-vue';
import {
  OUTAGE_STATUS_OPTIONS,
  OUTAGE_TEMPLATE_OPTIONS,
  OUTAGE_TYPE_FILTER_OPTIONS,
  TEMPORARY_SUB_OPTIONS,
  activateWaterOutageNotice,
  archiveWaterOutageNotice,
  createWaterOutageNotice,
  downloadWaterOutageImportTemplate,
  getWaterOutageMapUrl,
  getWaterOutageNotice,
  listWaterOutageNotices,
  postponeWaterOutageNotice,
  fillWaterOutageAccounts,
  previewWaterOutageImport,
  reOutageWaterOutageNotice,
  removeWaterOutageNotice,
  restoreWaterOutageNotice,
  updateWaterOutageNotice,
  voidWaterOutageNotice,
  type WaterOutageAccountItem,
  type WaterOutageNotice,
  type WaterOutageSaveRequest
} from '@/api/callcenter/water-outage';

const router = useRouter();
const route = useRoute();
const arrearsPanelRef = ref<{ openCreate: () => void; reload: () => void } | null>(null);
const loading = ref(false);
const saving = ref(false);
const actionSaving = ref(false);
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
const mapExpanded = ref(false);
const mapLoading = ref(false);
const mapFrameRef = ref<HTMLIFrameElement | null>(null);

const mapHint = computed(() => {
  if (dialog.readonly) {
    return form.geomJson ? '仅查看已保存的范围，不会改动户号名单' : '该通知未保存地图范围';
  }
  if (mapUrl.value && mapSource.value === 'GIS') {
    return '打开后绘制范围或爆管分析，完成后自动回传户号与几何';
  }
  if (mapUrl.value) {
    return '打开地图后圈选，完成后回传摘要、几何与户号';
  }
  if (mapConfigured.value && mapSource.value === 'GIS') {
    return 'GIS 已配置，但地图地址获取失败，可先手填影响区域摘要';
  }
  return '尚未配置 GIS / 地图入口，可先手填影响区域摘要';
});

const mapPlaceholder = computed(() => {
  if (dialog.readonly && !form.geomJson) return '暂无地图范围';
  if (mapUrl.value) {
    if (dialog.readonly) return '点击右上角查看地图';
    return mapSource.value === 'GIS' ? '点击右上角加载受影响用户地图' : '点击右上角加载地图';
  }
  if (mapConfigured.value && mapSource.value === 'GIS') {
    return mapMessage.value
      ? `GIS 地图加载失败：${mapMessage.value}`
      : 'GIS 地图加载失败，可先手填范围与户号';
  }
  return '请在「供水对接」配置威派格 GIS（平台 GIS）或计划停水地图 URL';
});

const COMPARE_TAB = 'COMPARE';
const comparePanelRef = ref<{ reload: () => void } | null>(null);
const typeFilterOptions = [
  { value: '', label: '全部' },
  ...OUTAGE_TYPE_FILTER_OPTIONS,
  { value: COMPARE_TAB, label: '对比分析' }
];

const query = reactive({
  templateCode: '',
  status: '',
  keyword: '',
  pageNum: 1,
  pageSize: 20
});

const isArrearsTab = computed(() => query.templateCode === 'ARREARS');
const isCompareTab = computed(() => query.templateCode === COMPARE_TAB);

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
const viewNotice = ref<WaterOutageNotice>();
const accountKeyword = ref('');
const accountPage = ref(1);
const accountPageSize = 10;
const accountEditor = reactive({
  visible: false,
  originalNo: '',
  accountNo: '',
  accountName: '',
  meterNo: '',
  phone: '',
  address: ''
});

type LibKey = 'manual' | 'gis';
/** 人工库与 GIS 智能停水库的户号归属，form.accounts 为两者并集 */
const manualNos = ref(new Set<string>());
const gisNos = ref(new Set<string>());
const libMeta = ref<Pick<AccountLibs, 'legacy' | 'history'>>({ legacy: false, history: [] });
const libTab = ref<LibKey | 'all'>('manual');
const accountSectionRef = ref<HTMLElement>();

const setLibs = (libs: AccountLibs) => {
  manualNos.value = new Set(libs.manual);
  gisNos.value = new Set(libs.gis);
  libMeta.value = { legacy: libs.legacy, history: libs.history };
};
const currentLibs = (): AccountLibs => ({ manual: [...manualNos.value], gis: [...gisNos.value], ...libMeta.value });
const formMetrics = computed(() => metricsOf(countLibs(currentLibs())));
/** 对齐仅差前导零的户号 */
const syncLibs = () => {
  const result = alignLibs(form.accounts, currentLibs());
  if (result.aligned) {
    form.accounts = result.accounts;
    setLibs(result.libs);
  }
  return result.aligned ? `，其中 ${result.aligned} 户已忽略前导零差异匹配` : '';
};

const missingCount = computed(() => (form.accounts || []).filter(needsFill).length);
const filling = ref(false);
const fillProgress = ref('');
const fillHint = ref('');
const REMOTE_BATCH = 40;
const REMOTE_LIMIT = 200;
let fillRound = 0;
/** 本轮已向营收查过的户号，再次点击时接着往后查 */
let remoteTried = new Set<string>();

const stopFilling = () => {
  fillRound += 1;
  filling.value = false;
  fillProgress.value = '';
  fillHint.value = '';
  remoteTried = new Set();
};

const missingNos = () => form.accounts.filter(needsFill).map((row) => String(row.accountNo));

const applyFilled = (list: WaterOutageAccountItem[] | undefined, filled: Set<string>) => {
  const byNo = new Map(form.accounts.map((row) => [String(row.accountNo), row]));
  for (const item of list || []) {
    const no = String(item.accountNo);
    const row = byNo.get(no);
    if (row && fillBlanks(row, item)) filled.add(no);
  }
};

/** 自动补全只查本系统历史名单；手动点击时再按需查营收 */
const fillAccounts = async (silent: boolean) => {
  if (dialog.readonly || (filling.value && !silent)) return;
  const nos = missingNos();
  if (!nos.length) return;
  const round = ++fillRound;
  const stale = () => round !== fillRound || !dialog.visible;
  const filled = new Set<string>();
  filling.value = true;
  fillProgress.value = '';
  fillHint.value = '';
  try {
    let remoteReady = false;
    for (let i = 0; i < nos.length && !stale(); i += 5000) {
      const res = await fillWaterOutageAccounts(nos.slice(i, i + 5000));
      if (stale()) return;
      applyFilled(res?.accounts, filled);
      remoteReady = !!res?.remoteReady;
    }
    const left = missingNos().filter((no) => !remoteTried.has(no));
    if (silent) {
      if (left.length && remoteReady) fillHint.value = `还有 ${left.length} 户缺户名或地址，可点「补全档案」从营收查询。`;
      else if (left.length) fillHint.value = `还有 ${left.length} 户未在历史名单中找到户名或地址，可导入名单补齐或逐条编辑。`;
      return;
    }
    let note = '';
    if (remoteReady) {
      const todo = left.slice(0, REMOTE_LIMIT);
      for (let i = 0; i < todo.length; i += REMOTE_BATCH) {
        fillProgress.value = `查询营收 ${i}/${todo.length}`;
        const batch = todo.slice(i, i + REMOTE_BATCH);
        const res = await fillWaterOutageAccounts(batch, true);
        if (stale()) return;
        applyFilled(res?.accounts, filled);
        if (!res?.remoteReady) {
          note = `${res?.message || '营收用户信息接口不可用'}，已停止查询。`;
          break;
        }
        batch.forEach((no) => remoteTried.add(no));
      }
      const rest = missingNos().filter((no) => !remoteTried.has(no)).length;
      if (!note && rest) note = `还有 ${rest} 户未查，再次点击可继续。`;
    } else if (left.length) {
      note = '营收用户信息接口未接通，仅查询了本系统历史名单。';
    }
    if (missingCount.value || note) {
      fillHint.value = `已补全 ${filled.size} 户，仍有 ${missingCount.value} 户缺户名或地址。${note}`;
    }
    if (filled.size) ElMessage.success(`已补全 ${filled.size} 户档案，保存后生效`);
    else ElMessage.info('没有查到可补全的档案');
  } catch {
    if (!stale() && !silent) {
      fillHint.value = `${filled.size ? `已补全 ${filled.size} 户，` : ''}补全服务暂不可用，请稍后重试或导入名单补齐。`;
      ElMessage.warning('档案补全失败');
    }
  } finally {
    if (round === fillRound) {
      filling.value = false;
      fillProgress.value = '';
    }
  }
};

const kindOf = (no: string): CompareKind => {
  const key = String(no);
  if (!gisNos.value.has(key)) return 'manual';
  return manualNos.value.has(key) ? 'both' : 'gis';
};
const activeLib = (): LibKey => (libTab.value === 'gis' ? 'gis' : 'manual');
const libSet = (key: LibKey) => (key === 'gis' ? gisNos : manualNos);

const LIB_TEXT = {
  manual: { title: '人工库', hint: '人工核实的受影响户号，可逐个添加或按模板导入', empty: '添加或导入后，名单会显示在这里' },
  gis: { title: 'GIS 智能停水库', hint: 'GIS 圈选或爆管分析回传的受影响户号；缺户名地址时可补全档案，或导入 GIS 导出的名单', empty: '在 GIS 地图圈选后，户号会自动回传到这里' },
  all: { title: '生效名单', hint: '两库合并去重后的名单，供水查询和播报以此为准', empty: '维护人工库或 GIS 智能停水库后显示' }
} as const;
const libText = computed(() => LIB_TEXT[libTab.value]);
const libAccounts = computed(() => {
  const list = form.accounts || [];
  if (libTab.value === 'all') return list;
  const members = libSet(libTab.value).value;
  return list.filter((row) => members.has(String(row.accountNo)));
});

const filteredAccounts = computed(() => {
  const kw = accountKeyword.value.trim().toLowerCase();
  const list = libAccounts.value;
  if (!kw) return list;
  return list.filter((row) =>
    [row.accountNo, row.accountName, row.meterNo, row.phone, row.address].some((value) => String(value || '').toLowerCase().includes(kw))
  );
});

const pagedAccounts = computed(() => {
  const start = (accountPage.value - 1) * accountPageSize;
  return filteredAccounts.value.slice(start, start + accountPageSize);
});

watch([accountKeyword, libTab], () => {
  accountPage.value = 1;
});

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

const templateLabel = (code?: string) =>
  OUTAGE_TYPE_FILTER_OPTIONS.find((i) => i.value === code)?.label
  || OUTAGE_TEMPLATE_OPTIONS.find((i) => i.value === code)?.label
  || code
  || '-';
const statusLabel = (code?: string) => OUTAGE_STATUS_OPTIONS.find((i) => i.value === code)?.label || code || '-';
const nowMs = ref(Date.now());
let statusClock: number | undefined;
const isPendingRow = (row: WaterOutageNotice) =>
  row.status === 'ACTIVE' && !!row.startTime && new Date(row.startTime).getTime() > nowMs.value;
const isAwaitRestoreRow = (row: WaterOutageNotice) =>
  row.status === 'ACTIVE' && !isPendingRow(row) && !!row.endTime && new Date(row.endTime).getTime() < nowMs.value;
const displayStatus = (row: WaterOutageNotice) => {
  if (isPendingRow(row)) return '待开始';
  if (isAwaitRestoreRow(row)) return '待复水';
  if (row.status === 'ACTIVE') return '生效中';
  return row.statusLabel || statusLabel(row.status);
};
const statusClass = (row: WaterOutageNotice) => {
  if (isPendingRow(row)) return 'status-dot--PENDING';
  if (isAwaitRestoreRow(row)) return 'status-dot--EXPIRED';
  return `status-dot--${row.status}`;
};
const valveSizeOf = (row: WaterOutageNotice) => {
  const value = String(row.extra?.valveSize || '').trim();
  return value || '—';
};
const templateHint = (code: string) => {
  if (code === 'PLANNED') return '天地图画范围';
  if (code === 'TEMPORARY') return '维修 / 加压站';
  return '已迁至欠费停水名单';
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

const openArrearsOutagePage = () => {
  switchType('ARREARS');
};

const openArrearsCreate = () => {
  arrearsPanelRef.value?.openCreate();
};

const onRefresh = () => {
  if (isArrearsTab.value) {
    arrearsPanelRef.value?.reload();
  } else {
    reload();
  }
};

const switchType = (value: string) => {
  query.templateCode = value;
  query.pageNum = 1;
  if (value === 'ARREARS') {
    router.replace({ path: '/callcenter/water-outage', query: { type: 'ARREARS' } });
    return;
  }
  router.replace({ path: '/callcenter/water-outage', query: value ? { type: value } : {} });
  if (value !== COMPARE_TAB) reload();
};

type CompareData = { notice: ReportNotice; libs: AccountLibs; accounts: WaterOutageAccountItem[] };
const compareDialog = reactive({
  visible: false,
  report: false,
  data: null as CompareData | null,
  editRow: null as WaterOutageNotice | null
});
const showCompare = (data: CompareData, report: boolean, editRow: WaterOutageNotice | null) => {
  Object.assign(compareDialog, { data, report, editRow, visible: true });
};
const metricsCache = new WeakMap<WaterOutageNotice, CompareMetrics>();
const rowMetrics = (row: WaterOutageNotice) => {
  let m = metricsCache.get(row);
  if (!m) metricsCache.set(row, (m = metricsOf(countOfNotice(row))));
  return m;
};
const openCompare = async (row: WaterOutageNotice, report = false) => {
  const detail = await getWaterOutageNotice(row.id);
  const { libs, accounts } = loadLibs(detail);
  showCompare(
    {
      notice: { ...detail, templateLabel: detail.templateLabel || templateLabel(detail.templateCode) },
      libs,
      accounts
    },
    report,
    detail.status === 'DRAFT' || detail.status === 'ACTIVE' ? detail : null
  );
};
const editFromCompare = async () => {
  const row = compareDialog.editRow;
  compareDialog.visible = false;
  if (row) await editManualLib(row);
};
const editManualLib = async (row: WaterOutageNotice) => {
  await openEdit(row);
  focusAccounts();
};
const focusAccounts = () => {
  libTab.value = 'manual';
  window.setTimeout(() => accountSectionRef.value?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 350);
};
const openFormCompare = (report: boolean) =>
  showCompare(
    {
      notice: { ...form, noticeNo: editingNoticeNo, templateLabel: templateLabel(form.templateCode) },
      libs: currentLibs(),
      accounts: [...form.accounts]
    },
    report,
    null
  );

const pickTemplate = (value: string) => {
  if (dialog.mode !== 'create' || dialog.readonly) return;
  form.templateCode = value;
  onTemplateChange();
};

const reload = async () => {
  if (isCompareTab.value) {
    await comparePanelRef.value?.reload();
    return;
  }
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
          ElMessage.warning(mapMessage.value || 'GIS 已配置，但地图地址获取失败，可先手填范围');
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

let editingNoticeNo: string | undefined;
/** 地图带着已保存范围加载时，首次回传的同一范围不覆盖名单 */
let pendingEchoGeom = '';
const GIS_SCOPE_PATTERN = /^GIS圈选(受影响用户 \d+ 户|范围)$/;

const resetForm = () => {
  Object.assign(form, emptyForm());
  setLibs(emptyLibs());
  stopFilling();
  editingNoticeNo = undefined;
  libTab.value = 'manual';
  pendingEchoGeom = '';
  accountKeyword.value = '';
  accountPage.value = 1;
  accountEditor.visible = false;
};

const openCreate = async () => {
  viewNotice.value = undefined;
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
  editingNoticeNo = detail.noticeNo;
  const loaded = loadLibs(detail);
  if (form.templateCode !== 'ARREARS') form.accounts = [...loaded.accounts];
  setLibs(loaded.libs);
};

const openEdit = async (row: WaterOutageNotice) => {
  const detail = await getWaterOutageNotice(row.id);
  viewNotice.value = undefined;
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
  viewNotice.value = detail;
  fillForm(detail);
  if (!manualNos.value.size && gisNos.value.size) libTab.value = 'gis';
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
  setLibs(emptyLibs());
  stopFilling();
  pendingEchoGeom = '';
  const restExtra = { ...(form.extra || {}) };
  delete restExtra.burstPoint;
  delete restExtra.accountLibs;
  delete restExtra.manualAccountNos;
  form.extra = restExtra;
  if (GIS_SCOPE_PATTERN.test(String(form.impactScope || '').trim())) form.impactScope = '';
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
  if (dialog.readonly && !form.geomJson) return;
  // 每次加载重新换 token，避免过期
  const ok = await loadMapUrl();
  if (!ok || !dialog.visible) return;
  pendingEchoGeom = mapSource.value === 'GIS' ? form.geomJson || '' : '';
  mapVisible.value = false;
  await nextTick();
  mapVisible.value = true;
};

watch([mapVisible, mapUrl, () => dialog.visible], ([visible, url, open]) => {
  if (!visible || !url || !open) mapExpanded.value = false;
});

const onMapKeydown = (event: KeyboardEvent) => {
  if (mapExpanded.value && event.key === 'Escape') {
    event.stopPropagation();
    mapExpanded.value = false;
  }
};

const reloadMapForLib = async () => {
  await reloadMap();
  await nextTick();
  mapFrameRef.value?.scrollIntoView({ block: 'center', behavior: 'smooth' });
};

/** 用新的圈选结果替换 GIS 库，人工库和已填写的信息保留 */
const applyMapAccounts = (incoming: WaterOutageAccountItem[]) => {
  const existing = new Map(form.accounts.map((row) => [String(row.accountNo), row]));
  const nextMapNos = new Set<string>();
  const fromMap: WaterOutageAccountItem[] = [];
  for (const row of incoming) {
    const no = String(row.accountNo ?? '').trim();
    if (!no || nextMapNos.has(no)) continue;
    nextMapNos.add(no);
    const next = { ...(existing.get(no) || {}), accountNo: no };
    fillBlanks(next, row);
    fromMap.push(next);
  }
  const manual = form.accounts.filter((row) => manualNos.value.has(String(row.accountNo)));
  gisNos.value = nextMapNos;
  libMeta.value.legacy = false;
  form.accounts = [...fromMap, ...manual.filter((row) => !nextMapNos.has(String(row.accountNo)))];
  const alignedTip = syncLibs();
  accountPage.value = 1;
  accountKeyword.value = '';
  fillHint.value = '';
  void fillAccounts(true);
  return { mapCount: fromMap.length, manualCount: manual.length, alignedTip };
};

const applyLegacyMapResult = (data: any) => {
  if (typeof data.impactScope === 'string') form.impactScope = data.impactScope;
  if (typeof data.geomJson === 'string') form.geomJson = data.geomJson;
  if (Array.isArray(data.accounts)) {
    applyMapAccounts(
      data.accounts
        .filter((a: any) => a?.accountNo)
        .map((a: any) => ({
          accountNo: String(a.accountNo),
          accountName: a.accountName,
          meterNo: a.meterNo,
          phone: a.phone,
          address: a.address,
          remark: a.remark
        }))
    );
  }
};

const geometryKey = (geometry: unknown) => {
  try {
    const value = typeof geometry === 'string' ? JSON.parse(geometry) : geometry;
    const round = (node: any): any =>
      Array.isArray(node) ? node.map(round) : typeof node === 'number' ? Math.round(node * 1e6) / 1e6 : node;
    return JSON.stringify(round((value as any)?.coordinates ?? value));
  } catch {
    return String(geometry ?? '');
  }
};

const applyGisAffectedUsersResult = (payload: any) => {
  const geometry = payload?.geometry;
  const burstPoint = payload?.burstPoint;

  if (pendingEchoGeom) {
    const echoKey = geometryKey(pendingEchoGeom);
    pendingEchoGeom = '';
    if (geometry && geometryKey(geometry) === echoKey) return null;
  }

  if (geometry) {
    form.geomJson = typeof geometry === 'string' ? geometry : JSON.stringify(geometry);
  }

  const accounts = parseGisUsers(payload);
  const result = applyMapAccounts(accounts);

  const scope = String(form.impactScope || '').trim();
  if (!scope || GIS_SCOPE_PATTERN.test(scope)) {
    form.impactScope = accounts.length ? `GIS圈选受影响用户 ${accounts.length} 户` : 'GIS圈选范围';
  }

  const extra = { ...(form.extra || {}) };
  if (burstPoint != null && burstPoint !== '') extra.burstPoint = burstPoint;
  else delete extra.burstPoint;
  form.extra = extra;
  return result;
};

const onMapMessage = (event: MessageEvent) => {
  if (!dialog.visible || dialog.readonly || !mapVisible.value) return;
  const frame = mapFrameRef.value;
  if (!frame?.contentWindow || event.source !== frame.contentWindow) return;
  const allowedOrigin = resolveMapAllowedOrigin();
  if (event.origin && event.origin !== allowedOrigin && event.origin !== window.location.origin) {
    return;
  }

  const data = event?.data;
  if (!data || typeof data !== 'object') return;

  if (data.type === 'AFFECTED_USERS_RESULT') {
    const result = applyGisAffectedUsersResult(data.data || {});
    if (!result) return;
    ElMessage.success(
      result.manualCount
        ? `GIS 智能停水库已更新 ${result.mapCount} 户，对比置信度 ${fmtPct(formMetrics.value.confidence)}${result.alignedTip}`
        : `GIS 智能停水库已回填 ${result.mapCount} 户`
    );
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

const mergeAccounts = (incoming: WaterOutageAccountItem[], lib: LibKey) => {
  const seen = new Map(form.accounts.map((a) => [String(a.accountNo), a]));
  const members = libSet(lib).value;
  let added = 0;
  let dup = 0;
  for (const row of incoming) {
    const no = String(row.accountNo || '').trim();
    if (!no) continue;
    if (members.has(no)) dup += 1;
    else {
      members.add(no);
      added += 1;
    }
    const current = seen.get(no);
    if (current) {
      // 已在名单中的户号，用导入内容补齐空缺信息
      fillBlanks(current, row);
      continue;
    }
    const item = { ...row, accountNo: no };
    seen.set(no, item);
    form.accounts.push(item);
  }
  return { added, dup, alignedTip: syncLibs() };
};

const onImportFile = async (file: UploadFile) => {
  if (!file.raw || importing.value) return;
  importing.value = true;
  const lib = activeLib();
  try {
    const result = await previewWaterOutageImport(file.raw);
    const { added, dup, alignedTip } = mergeAccounts(result.accounts || [], lib);
    ElMessage.success(
      `${LIB_TEXT[lib].title}新增 ${added} 户${alignedTip}，重复跳过 ${dup}，文件内无效 ${result.skippedCount}；当前共 ${libSet(lib).value.size} 户`
    );
    void fillAccounts(true);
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
  onImportFile({ name: raw.name, raw, status: 'ready', uid: Date.now() } as UploadFile);
};

/** 生效名单只保留仍属于任一库的户号 */
const pruneAccounts = () => {
  form.accounts = form.accounts.filter((row) => {
    const no = String(row.accountNo);
    return manualNos.value.has(no) || gisNos.value.has(no);
  });
};

const clearAccounts = async () => {
  const lib = activeLib();
  const size = libSet(lib).value.size;
  if (dialog.readonly || !size) return;
  await ElMessageBox.confirm(`确认清空${LIB_TEXT[lib].title}的 ${size} 户？另一库的户号不受影响。`, '清空户号', { type: 'warning' });
  libSet(lib).value = new Set();
  libMeta.value.legacy = false;
  pruneAccounts();
  accountPage.value = 1;
  resetImportUpload();
};

const removeAccount = (accountNo: string) => {
  if (dialog.readonly) return;
  libSet(activeLib()).value.delete(String(accountNo));
  pruneAccounts();
  const maxPage = Math.max(1, Math.ceil(filteredAccounts.value.length / accountPageSize) || 1);
  if (accountPage.value > maxPage) accountPage.value = maxPage;
};

const openAccountEditor = (row?: WaterOutageAccountItem) => {
  if (dialog.readonly) return;
  accountEditor.originalNo = row?.accountNo || '';
  accountEditor.accountNo = row?.accountNo || '';
  accountEditor.accountName = row?.accountName || '';
  accountEditor.meterNo = row?.meterNo || '';
  accountEditor.phone = row?.phone || '';
  accountEditor.address = row?.address || '';
  accountEditor.visible = true;
};

const saveAccountEditor = () => {
  const accountNo = accountEditor.accountNo.trim();
  if (!accountNo) {
    ElMessage.warning('请填写户号');
    return;
  }
  const members = libSet(activeLib()).value;
  const original = accountEditor.originalNo;
  const same = accountNo === original ? '' : findSameNo([...members].filter((no) => no !== original), accountNo);
  if (same) {
    ElMessage.warning(`该户号已在${LIB_TEXT[activeLib()].title}中${same === accountNo ? '' : `（${same}）`}`);
    return;
  }
  const keys = ['accountName', 'meterNo', 'phone', 'address'] as const;
  const find = (no: string) => form.accounts.find((row) => String(row.accountNo) === no);
  if (original && original !== accountNo) {
    const previous = find(original);
    members.delete(original);
    if (previous && !gisNos.value.has(original) && !find(accountNo)) previous.accountNo = accountNo;
  }
  members.add(accountNo);
  const current = find(accountNo);
  const target: WaterOutageAccountItem = current || { accountNo };
  for (const key of keys) {
    const value = accountEditor[key].trim() || undefined;
    // 新加入时不覆盖另一库带入的信息
    target[key] = original ? value : value || target[key];
  }
  if (!current) form.accounts.push(target);
  pruneAccounts();
  syncLibs();
  accountEditor.visible = false;
};

const downloadTemplate = async () => {
  const blob = (await downloadWaterOutageImportTemplate()) as any;
  const url = window.URL.createObjectURL(blob?.data || blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = '停水通知户号导入模板.xlsx';
  a.click();
  window.URL.revokeObjectURL(url);
};

const buildExtra = () => (form.templateCode === 'ARREARS' ? { ...(form.extra || {}) } : writeLibs(form.extra, currentLibs(), nowText()));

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
  extra: buildExtra(),
  accounts: form.accounts || [],
  status
});

const submit = async (status: 'DRAFT' | 'ACTIVE') => {
  pendingSubmitStatus.value = status;
  if (status === 'ACTIVE' && form.templateCode === 'PLANNED' && !form.accounts.length) {
    ElMessage.warning('计划停水生效前请先维护户号名单');
    return;
  }
  if (status === 'ACTIVE' && form.templateCode === 'TEMPORARY' && !form.accounts.length) {
    try {
      await ElMessageBox.confirm('当前尚未维护户号名单，确认先保存并生效？', '名单未齐', { type: 'warning' });
    } catch {
      return;
    }
  }
  if (dialog.mode === 'edit' && form.templateCode === 'PLANNED' && !form.accounts.length) {
    const current = rows.value.find((row) => String(row.id) === String(dialog.id));
    if (current?.status === 'ACTIVE') {
      ElMessage.warning('生效中的计划停水不能清空户号名单');
      return;
    }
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
  if (row.templateCode === 'PLANNED' && !(row.accountCount || 0)) {
    ElMessage.warning('计划停水生效前请先维护户号名单');
    return;
  }
  const incompleteTemp = row.templateCode === 'TEMPORARY' && !(row.accountCount || 0);
  await ElMessageBox.confirm(
    incompleteTemp ? `「${row.title}」尚未维护户号名单，确认先使其生效？` : `确认生效「${row.title}」？`,
    incompleteTemp ? '名单未齐' : '生效',
    { type: 'warning' }
  );
  await activateWaterOutageNotice(row.id);
  ElMessage.success('已生效');
  await reload();
};

const nowText = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

const restoreDialog = reactive({
  visible: false,
  id: undefined as number | string | undefined,
  title: '',
  sourceUnit: '',
  restoredAt: '',
  impactScope: '',
  restoreAnnounceBody: ''
});

const postponeDialog = reactive({
  visible: false,
  id: undefined as number | string | undefined,
  title: '',
  currentEnd: '',
  endTime: '',
  reason: ''
});

const reoutageDialog = reactive({
  visible: false,
  id: undefined as number | string | undefined,
  title: '',
  reason: '',
  timeRange: [] as string[]
});

const buildRestoreBody = () => {
  const lines = ['尊敬的自来水用户：', `${restoreDialog.title || '停水'}已恢复供水。`];
  if (restoreDialog.restoredAt) lines.push(`复水时间：${restoreDialog.restoredAt}`);
  if (restoreDialog.impactScope.trim()) lines.push(`复水区域：${restoreDialog.impactScope.trim()}`);
  lines.push('请先打开水龙头排放管内空气和杂质，确认水质正常后再使用。');
  if (restoreDialog.sourceUnit.trim()) lines.push(restoreDialog.sourceUnit.trim());
  return lines.join('\n');
};

const fillRestoreBody = () => {
  restoreDialog.restoreAnnounceBody = buildRestoreBody();
};

const openRestore = (row: WaterOutageNotice) => {
  restoreDialog.id = row.id;
  restoreDialog.title = row.title || '';
  restoreDialog.sourceUnit = row.sourceUnit || '';
  restoreDialog.restoredAt = nowText();
  restoreDialog.impactScope = row.impactScope || '';
  restoreDialog.restoreAnnounceBody = buildRestoreBody();
  restoreDialog.visible = true;
};

const submitRestore = async () => {
  if (restoreDialog.id == null) return;
  if (!restoreDialog.restoredAt) {
    ElMessage.warning('请选择复水时间');
    return;
  }
  if (!restoreDialog.restoreAnnounceBody.trim()) {
    ElMessage.warning('请填写复水通知');
    return;
  }
  actionSaving.value = true;
  try {
    await restoreWaterOutageNotice(restoreDialog.id, {
      restoredAt: restoreDialog.restoredAt,
      impactScope: restoreDialog.impactScope,
      restoreAnnounceBody: restoreDialog.restoreAnnounceBody.trim()
    });
    restoreDialog.visible = false;
    ElMessage.success('已复水，并保存复水通知');
    await reload();
  } finally {
    actionSaving.value = false;
  }
};

const openPostpone = (row: WaterOutageNotice) => {
  postponeDialog.id = row.id;
  postponeDialog.title = row.title || '';
  postponeDialog.currentEnd = row.endTime || '';
  postponeDialog.endTime = '';
  postponeDialog.reason = '';
  postponeDialog.visible = true;
};

const submitPostpone = async () => {
  if (postponeDialog.id == null) return;
  if (!postponeDialog.endTime) {
    ElMessage.warning('请选择延后后的预计恢复时间');
    return;
  }
  actionSaving.value = true;
  try {
    await postponeWaterOutageNotice(postponeDialog.id, {
      endTime: postponeDialog.endTime,
      reason: postponeDialog.reason.trim() || undefined
    });
    postponeDialog.visible = false;
    ElMessage.success('已延后');
    await reload();
  } finally {
    actionSaving.value = false;
  }
};

const openReoutage = (row: WaterOutageNotice) => {
  reoutageDialog.id = row.id;
  reoutageDialog.title = row.title || '';
  reoutageDialog.reason = '';
  reoutageDialog.timeRange = [];
  reoutageDialog.visible = true;
};

const submitReoutage = async () => {
  if (reoutageDialog.id == null) return;
  if (!reoutageDialog.reason.trim()) {
    ElMessage.warning('请填写再次停水事由');
    return;
  }
  if (!reoutageDialog.timeRange?.[0] || !reoutageDialog.timeRange?.[1]) {
    ElMessage.warning('请选择再次停水起止时间');
    return;
  }
  actionSaving.value = true;
  try {
    await reOutageWaterOutageNotice(reoutageDialog.id, {
      title: reoutageDialog.title.trim() || undefined,
      reason: reoutageDialog.reason.trim(),
      startTime: reoutageDialog.timeRange[0],
      endTime: reoutageDialog.timeRange[1]
    });
    reoutageDialog.visible = false;
    ElMessage.success('已再次停水');
    await reload();
  } finally {
    actionSaving.value = false;
  }
};

const doArchive = async (row: WaterOutageNotice) => {
  await ElMessageBox.confirm(`确认归档「${row.title}」？归档后记录不再更改。`, '归档', { type: 'warning' });
  await archiveWaterOutageNotice(row.id);
  ElMessage.success('已归档');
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
  window.addEventListener('keydown', onMapKeydown, true);
  statusClock = window.setInterval(() => {
    nowMs.value = Date.now();
  }, 15000);
  const type = String(route.query.type || '');
  if (type === 'ARREARS' || type === 'PLANNED' || type === 'TEMPORARY' || type === COMPARE_TAB) {
    query.templateCode = type;
  }
  if (!isArrearsTab.value && !isCompareTab.value) {
    reload();
  }
  // 不在进页时预拉 GIS（内网常超时）；打开计划/临时地图时再请求
});

onUnmounted(() => {
  window.removeEventListener('message', onMapMessage);
  window.removeEventListener('keydown', onMapKeydown, true);
  if (statusClock) window.clearInterval(statusClock);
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
.type-dot--COMPARE {
  background: #8b5cf6;
}

.conf-chip {
  padding: 2px 8px;
  border: 0;
  border-radius: 4px;
  background: #f3f4f6;
  color: #6b7280;
  font-size: 12px;
  cursor: pointer;
}
.conf-chip--high {
  background: #ecfdf3;
  color: #15803d;
}
.conf-chip--mid {
  background: #fff7ed;
  color: #c2410c;
}
.conf-chip--low {
  background: #fef2f2;
  color: #b91c1c;
}

.fill-hint {
  margin-bottom: 8px;
  color: #b45309;
  font-size: 12px;
  line-height: 1.5;
}
.lib-tabs {
  display: flex;
  margin-bottom: 10px;
}

.compare-block {
  margin-bottom: 10px;
  padding: 10px 12px;
  border: 1px solid #e8edf3;
  border-radius: 8px;
  background: #fff;
}
.compare-block__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}
.compare-block__head strong {
  color: #1f2a37;
  font-size: 13px;
}
.compare-block__head span {
  margin-left: 8px;
  color: #8a94a6;
  font-size: 12px;
}
.compare-block__text {
  margin: 8px 0 0;
  color: #4b5563;
  font-size: 12px;
  line-height: 1.6;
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

.outage-table :deep(.el-table__cell) {
  overflow: hidden;
}

.outage-table :deep(.el-table__fixed-right) {
  height: 100% !important;
}

.outage-table :deep(.el-table__header th.el-table__cell) {
  background: #f7f9fc;
  color: #6b7280;
  font-size: 12px;
  font-weight: 600;
}

.notice-no {
  color: #3d4a5c;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.2px;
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
.status-dot--PENDING::before {
  background: #2563eb;
}
.status-dot--EXPIRED::before {
  background: #d97706;
}
.account-flag {
  display: inline-block;
  margin-left: 4px;
  color: #d97706;
  font-size: 11px;
}
.account-panel {
  border: 1px solid var(--line);
  border-radius: 8px;
  background: #fff;
  overflow: hidden;
}
.account-panel__head {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  align-items: center;
  padding: 10px 12px;
  border-bottom: 1px solid var(--line);
  background: #f5f8fc;
}
.account-panel__head strong {
  display: block;
  color: var(--ink);
  font-size: 13px;
}
.account-panel__head p {
  margin: 2px 0 0;
  color: var(--muted);
  font-size: 11px;
  line-height: 1.35;
}
.account-panel__body {
  padding: 10px 12px 12px;
}
.account-panel__toolbar {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  align-items: center;
}
.account-search {
  margin: 10px 0 8px;
}
.account-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 88px;
  padding: 16px 12px;
  border: 1px dashed #d7e0ea;
  border-radius: 8px;
  background: #f8fafc;
  text-align: center;
}
.account-empty strong {
  color: #5b6775;
  font-size: 13px;
  font-weight: 600;
}
.account-empty span {
  color: var(--muted);
  font-size: 12px;
}
.account-table {
  border: 1px solid var(--line);
  border-radius: 6px;
  overflow: hidden;
}
.account-pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 8px;
}
.status-dot--RESTORED::before {
  background: #22c55e;
}
.status-dot--ARCHIVED::before {
  background: #64748b;
}
.status-dot--VOID::before {
  background: #9ca3af;
}
.action-dialog__hint {
  margin: 0 0 14px;
  padding: 8px 10px;
  border-radius: 8px;
  background: #f5f8fc;
  color: #5b6775;
  font-size: 12px;
  line-height: 1.5;
}

.action-dialog__head {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-right: 24px;
}

.action-dialog__head strong {
  color: #1f2a37;
  font-size: 16px;
  font-weight: 700;
  line-height: 1.3;
}

.action-dialog__head span {
  color: #8a94a6;
  font-size: 12px;
  font-weight: 400;
}

.action-dialog__form :deep(.el-form-item) {
  margin-bottom: 14px;
}

.action-dialog__form :deep(.el-form-item__label) {
  margin-bottom: 6px;
  color: #3d4a5c;
  font-size: 13px;
  font-weight: 600;
}

.action-dialog__grid {
  display: grid;
  grid-template-columns: 1.1fr 0.9fr;
  gap: 12px;
}

.action-dialog__notice {
  padding: 10px 12px 12px;
  border: 1px solid #e8edf3;
  border-radius: 10px;
  background: #f8fafc;
}

.action-dialog__notice-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
  color: #3d4a5c;
  font-size: 13px;
  font-weight: 600;
}

.action-dialog__notice :deep(.el-textarea__inner) {
  background: #fff;
  box-shadow: none;
  line-height: 1.6;
}

.action-dialog__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
  padding: 10px 12px;
  border: 1px solid #e8edf3;
  border-radius: 8px;
  background: #fff;
}

.action-dialog__meta span {
  color: #8a94a6;
  font-size: 12px;
}

.action-dialog__meta strong {
  color: #1f2a37;
  font-size: 13px;
  font-weight: 600;
}

.row-actions {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0;
  white-space: nowrap;
}

.row-actions :deep(.el-button) {
  margin-left: 0;
  padding: 0 4px;
}

.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 8px;
  padding: 2px 2px 6px;
}

.outage-form {
  padding-right: 0;
}

.outage-form :deep(.el-form-item) {
  margin-bottom: 8px;
}

.outage-form :deep(.el-form-item__label) {
  margin-bottom: 3px !important;
  color: #5b6573;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.2;
}

.outage-form :deep(.el-input__wrapper),
.outage-form :deep(.el-textarea__inner) {
  box-shadow: 0 0 0 1px #e2e8f0 inset;
}

.outage-form :deep(.el-input__wrapper:hover),
.outage-form :deep(.el-textarea__inner:hover) {
  box-shadow: 0 0 0 1px #c9d4e3 inset;
}

.notice-preview pre {
  margin: 0;
  white-space: pre-wrap;
  line-height: 1.6;
  color: var(--ink);
  font-family: inherit;
  font-size: 13px;
}
.notice-preview__meta {
  margin: 0 0 8px;
  color: var(--muted);
  font-size: 12px;
}
.form-section {
  margin-bottom: 8px;
  padding: 8px 10px 6px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: linear-gradient(180deg, #fcfdff 0%, #f7f9fc 100%);
}

.form-section--type {
  padding-bottom: 8px;
}

.section-label {
  margin-bottom: 6px;
  color: var(--ink);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.section-hint {
  margin: -2px 0 8px;
  color: var(--muted);
  font-size: 11px;
  line-height: 1.4;
}

.map-meta {
  margin: 0 8px 8px;
  color: #2563eb;
  font-size: 11px;
}

.template-cards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  width: 100%;
}

.template-card {
  display: flex;
  flex-direction: column;
  gap: 1px;
  align-items: flex-start;
  min-height: 0;
  padding: 7px 9px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #fff;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease, box-shadow 0.15s ease;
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
  border-radius: 8px;
  background: #fff;
  overflow: hidden;
}

.map-panel__toolbar,
.import-panel__toolbar {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  align-items: center;
  padding: 7px 9px;
  border-bottom: 1px solid var(--line);
  background: #f5f8fc;
}

.map-panel__toolbar strong,
.import-panel__toolbar strong {
  display: block;
  color: var(--ink);
  font-size: 12px;
}

.map-panel__toolbar p,
.import-panel__toolbar p {
  margin: 1px 0 0;
  color: var(--muted);
  font-size: 11px;
  line-height: 1.35;
  max-width: 320px;
}

.map-panel__actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 8px;
}

.map-panel__actions .el-button + .el-button {
  margin-left: 0;
}

.map-stage {
  height: 180px;
}

.map-frame {
  display: block;
  width: 100%;
  height: 180px;
  border: 0;
  background: #eef2f7;
}

/* 放大时只改样式，保留同一个 iframe，避免地图重载 */
.map-stage__overlay.is-expanded {
  position: fixed;
  inset: 0;
  z-index: 10;
  padding: 16px;
  background: rgba(15, 23, 42, 0.5);
}

.map-stage__overlay.is-expanded .map-stage__box {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  border-radius: 10px;
  background: #fff;
  box-shadow: 0 18px 48px rgba(15, 23, 42, 0.25);
}

.map-stage__overlay.is-expanded .map-frame {
  flex: 1;
  height: auto;
  min-height: 0;
}

.map-stage__head {
  display: flex;
  flex-shrink: 0;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border-bottom: 1px solid #e8edf3;
  background: #f5f8fc;
}

.map-stage__head strong {
  display: block;
  color: #1f2a37;
  font-size: 14px;
}

.map-stage__head p {
  margin: 2px 0 0;
  color: #8a94a6;
  font-size: 12px;
}

.map-stage__status {
  color: #2563eb;
  font-size: 12px;
}

.map-placeholder {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 56px;
  padding: 0 12px;
  color: var(--muted);
  background:
    linear-gradient(180deg, #f7fafc 0%, #eef3f8 100%);
  font-size: 12px;
  text-align: center;
}

.map-fields {
  margin: 6px 8px 0;
}

.map-fields.mb-0 {
  margin-bottom: 8px;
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
  margin-top: 6px;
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
.outage-drawer.el-drawer {
  --el-drawer-padding-primary: 0;
}

.outage-drawer .el-drawer__header {
  margin-bottom: 0;
  padding: 12px 14px 10px;
  border-bottom: 1px solid #e8edf3;
}

.outage-drawer .el-drawer__title {
  font-size: 15px;
  font-weight: 700;
  color: #1f2a37;
}

.outage-drawer .el-drawer__body {
  padding: 10px 12px 8px;
  background: #f4f7fb;
}

.outage-drawer .el-drawer__footer {
  padding: 8px 12px;
  border-top: 1px solid #e8edf3;
  background: #fff;
}

.arrears-migrate-tip {
  padding: 12px;
  border: 1px dashed var(--line);
  border-radius: 8px;
  background: #f8fbff;
}
.arrears-migrate-tip p {
  margin: 0 0 10px;
  color: var(--muted);
  font-size: 13px;
}
</style>

<style>
.account-editor-dialog.el-dialog {
  border-radius: 12px;
  overflow: hidden;
}
.account-editor-dialog .el-dialog__header {
  margin-right: 0;
  padding: 16px 20px 12px;
  border-bottom: 1px solid #e8edf3;
}
.account-editor-dialog .el-dialog__title {
  color: #1f2a37;
  font-size: 16px;
  font-weight: 700;
}
.account-editor-dialog .el-dialog__body {
  padding: 14px 20px 6px;
}
.account-editor-dialog .el-dialog__footer {
  padding: 12px 20px 16px;
}
.account-editor-dialog__hint {
  margin: 0 0 12px;
  color: #8a94a6;
  font-size: 12px;
  line-height: 1.4;
}
.account-editor-form .el-form-item {
  margin-bottom: 14px;
}
.account-editor-form .el-form-item__label {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #1f2a37;
  font-weight: 600;
}
.account-editor-form .el-form-item__label em {
  color: #8a94a6;
  font-style: normal;
  font-weight: 400;
  font-size: 12px;
}
</style>

<style>
.action-dialog.el-dialog {
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 18px 48px rgba(31, 42, 55, 0.16);
}

.action-dialog .el-dialog__header {
  margin-right: 0;
  padding: 16px 20px 12px;
  border-bottom: 1px solid #eef2f6;
}

.action-dialog .el-dialog__headerbtn {
  top: 16px;
  right: 16px;
}

.action-dialog .el-dialog__body {
  padding: 16px 20px 8px;
}

.action-dialog .el-dialog__footer {
  padding: 12px 20px 16px;
  border-top: 1px solid #eef2f6;
}

.action-dialog .el-dialog__footer .el-button {
  min-width: 76px;
}
</style>

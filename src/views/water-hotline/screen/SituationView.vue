<script setup>
import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
import '@/views/water-hotline/screen/styles/global.css'
import AppHeader from '@/views/water-hotline/screen/components/AppHeader.vue'
import PanelCard from '@/views/water-hotline/screen/components/PanelCard.vue'
import DistrictScene from '@/views/water-hotline/screen/components/DistrictScene.vue'
import { getWaterHotlineDashboard } from '@/api/callcenter/water-hotline-stats'

const emptyTraffic = () => ({ inbound: 0, valid: 0, invalid: 0, pending: 0, outbound: 0, leaveMsg: 0 })

const loading = ref(false)
const topKpis = ref([])
const bizCategoryMix = ref([])
const dailyTraffic = ref(emptyTraffic())
const aiBrief = ref([])
const intentRank = ref([])
const districts = ref([])
const ticketFlow = ref([])
const ticketList = ref([])
const deptAssign = ref([])
const ticketException = ref([])
const govItems = ref([])
const aiSummary = ref('')

const activeDistrict = ref({ name: '-', inbound: 0, tickets: 0 })
const maxIntent = computed(() => Math.max(...intentRank.value.map((it) => Number(it.count) || 0), 1))
const maxAssign = computed(() => Math.max(...deptAssign.value.map((d) => Number(d.assign) || 0), 1))
const categoryTotal = computed(() => bizCategoryMix.value.reduce((s, c) => s + Number(c.value || 0), 0) || 1)
const categoryArcs = computed(() => {
  let start = -Math.PI / 2
  const r = 42
  const cx = 56
  const cy = 56
  return bizCategoryMix.value.map((c) => {
    const angle = (Number(c.value || 0) / categoryTotal.value) * Math.PI * 2
    const end = start + angle
    const x1 = cx + r * Math.cos(start)
    const y1 = cy + r * Math.sin(start)
    const x2 = cx + r * Math.cos(end)
    const y2 = cy + r * Math.sin(end)
    const large = angle > Math.PI ? 1 : 0
    const d = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`
    start = end
    return { ...c, d }
  })
})

const deptRows = computed(() =>
  [...deptAssign.value]
    .map((d) => ({
      ...d,
      ontimeRate: d.assign ? (d.ontime / d.assign) * 100 : 0
    }))
    .sort((a, b) => b.overtime - a.overtime || b.assign - a.assign)
)

const watchList = computed(() => {
  const urgent = ticketList.value
    .filter((t) => t.urgent === 'very')
    .map((t) => ({
      id: t.id,
      title: t.title,
      meta: `${t.type} · ${t.unit} · ${t.from}`,
      tag: '非常紧急',
      status: t.status
    }))
  const gov = govItems.value.map((g) => ({
    id: g.id,
    title: g.theme,
    meta: `${g.dept} · ${g.remark}`,
    tag: '12345 / 媒体',
    status: g.progress
  }))
  return [...urgent, ...gov]
})

const liveTickets = computed(() =>
  ticketList.value.slice(0, 5).map((t) => ({
    id: t.id,
    title: t.title,
    meta: `${t.type || '-'} · ${t.unit || '-'}`,
    status: t.status || '在办',
    urgent: t.urgent === 'very'
  }))
)

const assignTotal = computed(() => deptAssign.value.reduce((s, d) => s + Number(d.assign || 0), 0))
const overtimeTotal = computed(() => deptAssign.value.reduce((s, d) => s + Number(d.overtime || 0), 0))
const watchCount = computed(() => watchList.value.length)

const trafficItems = computed(() => [
  { label: '有效', value: dailyTraffic.value.valid },
  { label: '无效', value: dailyTraffic.value.invalid },
  { label: '待定', value: dailyTraffic.value.pending },
  { label: '呼出', value: dailyTraffic.value.outbound },
  { label: '留言', value: dailyTraffic.value.leaveMsg }
])

const exceptionBars = computed(() => {
  const source = ticketException.value.length
    ? ticketException.value
    : [
        { label: '催办', value: 0 },
        { label: '超时', value: 0 },
        { label: '退回', value: 0 },
        { label: '升级', value: 0 }
      ]
  return source.slice(0, 6)
})
const maxException = computed(() => Math.max(...exceptionBars.value.map((x) => Number(x.value) || 0), 1))

const aiRecv = computed(() => {
  const hit = aiBrief.value.find((m) => String(m.label).includes('接待'))
  return Number(hit?.value || 0)
})
const aiFinish = computed(() => {
  const hit = aiBrief.value.find((m) => String(m.label).includes('直接办结'))
  return Number(hit?.value || 0)
})
const aiHand = computed(() => {
  const hit = aiBrief.value.find((m) => String(m.label).includes('转人工'))
  return Number(hit?.value || 0)
})

const aiHandRate = computed(() => {
  if (!aiRecv.value) return '0'
  return ((aiHand.value / aiRecv.value) * 100).toFixed(1)
})

const finishPct = computed(() => (aiRecv.value ? (aiFinish.value / aiRecv.value) * 100 : 0))

function selectDistrict(d) {
  activeDistrict.value = d
}

function rateText(n) {
  return Number(n || 0).toFixed(1)
}

function applyDashboard(payload) {
  if (!payload) return
  if (Array.isArray(payload.topKpis)) topKpis.value = payload.topKpis
  if (Array.isArray(payload.bizCategoryMix)) bizCategoryMix.value = payload.bizCategoryMix
  if (payload.dailyTraffic) dailyTraffic.value = payload.dailyTraffic
  if (Array.isArray(payload.aiBrief)) aiBrief.value = payload.aiBrief
  if (Array.isArray(payload.intentRank)) intentRank.value = payload.intentRank
  if (Array.isArray(payload.districts)) {
    districts.value = payload.districts
    activeDistrict.value = payload.districts[0] || { name: '-', inbound: 0, tickets: 0 }
  }
  if (Array.isArray(payload.ticketFlow)) ticketFlow.value = payload.ticketFlow
  if (Array.isArray(payload.ticketList)) ticketList.value = payload.ticketList
  if (Array.isArray(payload.deptAssign)) deptAssign.value = payload.deptAssign
  if (Array.isArray(payload.ticketException)) ticketException.value = payload.ticketException
  if (Array.isArray(payload.govItems)) govItems.value = payload.govItems
  if (payload.aiSummary) aiSummary.value = payload.aiSummary
}

async function loadDashboard() {
  loading.value = true
  try {
    const { data } = await getWaterHotlineDashboard()
    applyDashboard(data)
  } catch (error) {
    console.warn('热线大屏数据加载失败', error)
  } finally {
    loading.value = false
  }
}

let timer
onMounted(() => {
  loadDashboard()
  timer = window.setInterval(loadDashboard, 60_000)
})
onBeforeUnmount(() => {
  if (timer) window.clearInterval(timer)
})
</script>

<template>
  <div v-loading="loading" class="water-command dashboard-page">
    <div class="sweep" aria-hidden="true" />
    <AppHeader />

    <main class="situation-main">
      <div class="kpi-row">
        <div v-for="item in topKpis" :key="item.id" class="kpi" :class="`kpi--${item.tone}`">
          <div class="kpi__label">{{ item.label }}</div>
          <div class="kpi__value">
            <span class="kpi__num num">{{ item.value }}</span>
            <span class="kpi__unit">{{ item.unit }}</span>
          </div>
          <div class="kpi__delta">{{ item.delta }}</div>
        </div>
      </div>

      <div class="stage">
        <aside class="side side--left">
          <PanelCard title="话务洞察" class="side-card">
            <div class="side-body">
              <div class="side-top">
                <div class="traffic">
                  <div class="traffic__ring">
                    <svg viewBox="0 0 112 112" preserveAspectRatio="xMidYMid meet">
                      <circle cx="56" cy="56" r="42" fill="none" stroke="rgba(80,180,230,0.14)" stroke-width="11" />
                      <path v-for="c in categoryArcs" :key="c.name" :d="c.d" :fill="c.color" opacity="0.92" />
                      <circle cx="56" cy="56" r="27" fill="rgba(4,14,28,0.96)" />
                      <text x="56" y="52" text-anchor="middle" class="pie-main num">{{ dailyTraffic.inbound }}</text>
                      <text x="56" y="68" text-anchor="middle" class="pie-sub">今日呼入</text>
                    </svg>
                  </div>
                  <ul class="traffic__legend">
                    <li v-for="c in bizCategoryMix" :key="c.name">
                      <i :style="{ background: c.color }" />
                      <span>{{ c.name }}</span>
                      <b class="num">{{ c.value }}%</b>
                    </li>
                  </ul>
                </div>

                <div class="metric-strip">
                  <div v-for="item in trafficItems" :key="item.label" class="metric-strip__item">
                    <b class="num">{{ item.value }}</b>
                    <em>{{ item.label }}</em>
                  </div>
                </div>
              </div>

              <div class="block block--grow">
                <div class="block__head">
                  <span>高频主题</span>
                  <em v-if="intentRank.length">TOP {{ Math.min(intentRank.length, 8) }}</em>
                </div>
                <div v-if="intentRank.length" class="intent-list">
                  <div v-for="(it, i) in intentRank.slice(0, 8)" :key="it.name" class="intent-row">
                    <span class="intent-rank num" :data-top="i < 3">{{ i + 1 }}</span>
                    <div class="intent-main">
                      <div class="intent-main__top">
                        <span>{{ it.name }}</span>
                        <b class="num">{{ it.count }}</b>
                      </div>
                      <i class="intent-bar"><b :style="{ width: (it.count / maxIntent) * 100 + '%' }" /></i>
                    </div>
                  </div>
                </div>
                <div v-else class="calm-state calm-state--soft">
                  <strong>主题待汇聚</strong>
                  <span>有话务数据后自动展示</span>
                </div>
              </div>
            </div>
          </PanelCard>
        </aside>

        <section class="hub">
          <header class="hub-head">
            <div class="hub-head__left">
              <span class="hub-mark" aria-hidden="true" />
              <h3>片区一张图</h3>
              <span class="hub-head__line" aria-hidden="true" />
            </div>
            <p>
              {{ activeDistrict.name }}
              · 呼入 <b class="num">{{ activeDistrict.inbound }}</b>
              · 办理 <b class="num">{{ activeDistrict.tickets }}</b>
            </p>
          </header>
          <div class="hub-stage">
            <DistrictScene
              :districts="districts"
              :active-id="activeDistrict.id"
              @select="selectDistrict"
            />
          </div>
          <div class="hub-flow">
            <span class="hub-flow__label">在办流转</span>
            <div class="pipe">
              <i class="pipe-line" aria-hidden="true" />
              <div
                v-for="f in ticketFlow"
                :key="f.stage"
                class="pipe-node"
                :class="{ 'is-hot': f.stage === '处理中' }"
              >
                <i class="pipe-orb">
                  <b class="num">{{ f.count }}</b>
                </i>
                <span>{{ f.stage }}</span>
              </div>
            </div>
          </div>
        </section>

        <aside class="side side--right">
          <PanelCard title="处置态势" class="side-card">
            <div class="side-body">
              <div class="pulse">
                <div class="pulse__item">
                  <em>交办</em>
                  <b class="num">{{ assignTotal }}</b>
                </div>
                <div class="pulse__item" :class="{ 'is-warn': overtimeTotal > 0 }">
                  <em>超时</em>
                  <b class="num">{{ overtimeTotal }}</b>
                </div>
                <div class="pulse__item" :class="{ 'is-danger': watchCount > 0 }">
                  <em>须盯</em>
                  <b class="num">{{ watchCount }}</b>
                </div>
              </div>

              <div class="block block--mid">
                <div class="block__head">
                  <span>部门交办</span>
                  <em v-if="deptRows.length">及时率</em>
                </div>
                <div v-if="deptRows.length" class="dept-chart">
                  <div v-for="d in deptRows.slice(0, 7)" :key="d.name" class="dept-row" :class="{ 'is-late': d.overtime > 0 }">
                    <span class="dept-name" :title="d.name">{{ d.name }}</span>
                    <span class="dept-track">
                      <i :style="{ width: Math.max((d.assign / maxAssign) * 100, d.assign ? 6 : 0) + '%' }" />
                    </span>
                    <b class="num">{{ d.assign }}</b>
                    <em :class="{ 'is-bad': d.overtime > 0 }">{{ rateText(d.ontimeRate) }}%</em>
                  </div>
                </div>
                <div v-else class="calm-state calm-state--soft">
                  <strong>交办待产生</strong>
                  <span>有交办后自动展示对比</span>
                </div>
              </div>

              <div class="block block--grow">
                <div class="block__head">
                  <span>{{ watchList.length ? '今日须盯' : '在办动态' }}</span>
                </div>
                <div v-if="watchList.length" class="watch-list">
                  <div v-for="item in watchList.slice(0, 4)" :key="item.id" class="watch-row is-danger">
                    <div class="watch-row__top">
                      <span class="tag tag--danger">{{ item.tag }}</span>
                      <b>{{ item.title }}</b>
                      <span class="tag tag--plan">{{ item.status }}</span>
                    </div>
                    <p>{{ item.meta }}</p>
                  </div>
                </div>
                <div v-else-if="liveTickets.length" class="watch-list">
                  <div v-for="item in liveTickets" :key="item.id" class="watch-row" :class="{ 'is-danger': item.urgent }">
                    <div class="watch-row__top">
                      <b>{{ item.title }}</b>
                      <span class="tag tag--info">{{ item.status }}</span>
                    </div>
                    <p>{{ item.meta }}</p>
                  </div>
                </div>
                <div v-else class="calm-state">
                  <i />
                  <strong>运行平稳</strong>
                  <span>暂无紧急盯办事项</span>
                </div>
              </div>
            </div>
          </PanelCard>
        </aside>
      </div>

      <section class="footer-rail">
        <div class="rail-cell">
          <div class="rail-cell__title">
            <span class="hub-mark" />
            <span>智能体总结</span>
          </div>
          <p v-if="aiSummary" class="ai-sum">{{ aiSummary }}</p>
          <p v-else class="ai-sum ai-sum--muted">热线运行摘要将在此滚动展示</p>
        </div>
        <div class="rail-cell rail-cell--ai">
          <div class="rail-cell__title">
            <span class="hub-mark" />
            <span>智能客服</span>
            <b class="num">接待 {{ aiRecv }} · 转人工率 {{ aiHandRate }}%</b>
          </div>
          <div class="ai-visual">
            <div class="ai-split" :style="{ '--finish': finishPct + '%' }">
              <i class="is-finish" />
              <i class="is-hand" />
            </div>
            <div class="ai-legend">
              <span><i class="is-finish" />直接办结 {{ aiFinish }}</span>
              <span><i class="is-hand" />转人工 {{ aiHand }}</span>
            </div>
          </div>
        </div>
        <div class="rail-cell">
          <div class="rail-cell__title">
            <span class="hub-mark" />
            <span>再办与异常</span>
          </div>
          <div class="vbars">
            <div v-for="x in exceptionBars" :key="x.label" class="vbar">
              <b class="num">{{ x.value }}</b>
              <span class="vbar__track">
                <i :style="{ height: Math.max((Number(x.value) / maxException) * 100, Number(x.value) ? 8 : 3) + '%' }" />
              </span>
              <em>{{ x.label }}</em>
            </div>
          </div>
        </div>
      </section>
    </main>
  </div>
</template>

<style scoped>
.dashboard-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  width: 100%;
  overflow: hidden;
}

.sweep {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 16%;
  left: -18%;
  z-index: 4;
  pointer-events: none;
  background: linear-gradient(90deg, transparent, rgba(160, 230, 255, 0.08), transparent);
  animation: sweep 8s ease-in-out infinite;
}

@keyframes sweep {
  0% { transform: translateX(0); }
  100% { transform: translateX(700%); }
}

.situation-main {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) minmax(88px, 118px);
  gap: clamp(8px, 1.2vh, 12px);
  padding: 8px 16px 12px;
  overflow: hidden;
}

/* —— KPI —— */
.kpi-row {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 10px;
}

.kpi {
  position: relative;
  padding: 10px 14px 9px;
  border: 1px solid rgba(120, 200, 240, 0.28);
  background:
    linear-gradient(165deg, rgba(24, 78, 122, 0.5), rgba(5, 18, 36, 0.7));
  box-shadow: inset 0 1px 0 rgba(190, 240, 255, 0.22);
  overflow: hidden;
}

.kpi::before {
  content: '';
  position: absolute;
  left: 0;
  top: 18%;
  bottom: 18%;
  width: 2px;
  border-radius: 1px;
  background: linear-gradient(180deg, #9adfff, rgba(62, 200, 255, 0.15));
}

.kpi--warn::before { background: var(--warn); }
.kpi--ok::before { background: var(--ok); }

.kpi__label {
  font-size: 12px;
  color: var(--muted);
  letter-spacing: 0.08em;
}

.kpi__value {
  margin-top: 2px;
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.kpi__num {
  font-size: 30px;
  font-weight: 700;
  line-height: 1.05;
  color: #ffffff;
  text-shadow: 0 0 16px rgba(120, 220, 255, 0.28);
}

.kpi--warn .kpi__num { color: #ffe9b0; }

.kpi__unit {
  font-size: 12px;
  color: var(--accent);
}

.kpi__delta {
  margin-top: 1px;
  font-size: 11px;
  color: var(--accent-2);
}

.kpi--warn .kpi__delta { color: var(--warn); }

/* —— Stage：左 / 中 / 右 —— */
.stage {
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(280px, 0.88fr) minmax(0, 1.55fr) minmax(280px, 0.92fr);
  gap: 12px;
  overflow: hidden;
}

.side {
  min-width: 0;
  min-height: 0;
  height: 100%;
}

.side-card {
  height: 100%;
}

.side :deep(.panel-card) {
  height: 100%;
  border-color: rgba(110, 180, 214, 0.22);
  background:
    linear-gradient(180deg, rgba(10, 36, 60, 0.55), rgba(3, 12, 24, 0.72));
}

.side :deep(.panel-card__head) {
  flex-shrink: 0;
}

.side :deep(.panel-card__body) {
  display: flex;
  flex-direction: column;
  flex: 1 1 0;
  min-height: 0;
  padding: 8px 12px 12px;
  overflow: hidden;
}

.side-body {
  flex: 1 1 0;
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: clamp(6px, 1.2vh, 10px);
  overflow: hidden;
}

/* 上半区按面板高度占比伸缩，缩小窗口时跟着压，不顶死下方 */
.side-top {
  flex: 0 1 42%;
  max-height: 46%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: clamp(6px, 1vh, 8px);
  overflow: hidden;
}

.traffic {
  flex: 1 1 0;
  min-height: 0;
  display: flex;
  align-items: center;
  gap: clamp(8px, 1.2vw, 12px);
  overflow: hidden;
}

.traffic__ring {
  height: 100%;
  max-height: 108px;
  width: auto;
  aspect-ratio: 1;
  max-width: 42%;
  flex: 0 1 auto;
}

.traffic__ring svg {
  width: 100%;
  height: 100%;
  display: block;
}

.pie-main {
  fill: #e8f6ff;
  font-size: 17px;
  font-weight: 700;
  font-family: var(--font-num);
}

.pie-sub {
  fill: #7ea3bd;
  font-size: 9px;
}

.traffic__legend {
  list-style: none;
  margin: 0;
  padding: 0;
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: clamp(3px, 0.7vh, 6px);
  overflow: hidden;
}

.traffic__legend li {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: clamp(11px, 1.05vh, 12px);
  line-height: 1.2;
}

.traffic__legend i {
  width: 7px;
  height: 7px;
  flex-shrink: 0;
  border-radius: 1px;
}

.traffic__legend span {
  flex: 1;
  min-width: 0;
  color: var(--muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.traffic__legend b {
  color: #e8f6ff;
  font-size: inherit;
}

.metric-strip {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 4px;
  flex: 0 0 auto;
  padding: clamp(4px, 0.8vh, 7px) 6px;
  border: 1px solid rgba(80, 180, 230, 0.12);
  background: rgba(4, 18, 34, 0.45);
}

.metric-strip__item {
  text-align: center;
  min-width: 0;
}

.metric-strip__item b {
  display: block;
  font-size: clamp(13px, 1.6vh, 16px);
  line-height: 1.1;
  color: #ffffff;
}

.metric-strip__item em {
  display: block;
  margin-top: 1px;
  font-style: normal;
  font-size: clamp(10px, 1.1vh, 11px);
  color: var(--muted);
}

.block {
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  overflow: hidden;
}

.block--mid {
  flex: 1.05 1 0;
  min-height: 0;
}

.block--grow {
  flex: 1.25 1 0;
  min-height: 0;
}

.block__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
  padding-left: 8px;
  border-left: 2px solid rgba(90, 210, 255, 0.55);
  font-size: 12px;
  letter-spacing: 0.12em;
  color: #9ec8de;
}

.block__head em {
  font-style: normal;
  font-size: 11px;
  letter-spacing: 0.04em;
  color: var(--muted);
}

.intent-list,
.dept-chart,
.watch-list {
  flex: 1 1 0;
  min-height: 0;
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.intent-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.intent-rank {
  width: 18px;
  height: 18px;
  display: grid;
  place-items: center;
  font-size: 11px;
  color: var(--accent);
  background: rgba(62, 200, 255, 0.12);
  flex-shrink: 0;
}

.intent-rank[data-top='true'] {
  color: #1a2a38;
  background: linear-gradient(135deg, #f0d7a2, #c9a15b);
}

.intent-main { flex: 1; min-width: 0; }

.intent-main__top {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: var(--muted);
  margin-bottom: 3px;
}

.intent-main__top b { color: var(--text); }

.intent-bar {
  display: block;
  height: 6px;
  border-radius: 3px;
  background: rgba(80, 180, 230, 0.12);
  overflow: hidden;
}

.intent-bar b {
  display: block;
  height: 100%;
  border-radius: 3px;
  background: linear-gradient(90deg, #3ec8ff, #5eead4);
}

.pulse {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: clamp(6px, 0.8vh, 8px);
  flex: 0 0 auto;
}

.pulse__item {
  padding: clamp(5px, 0.9vh, 8px) 6px;
  text-align: center;
  border: 1px solid rgba(80, 180, 230, 0.14);
  background: rgba(4, 18, 34, 0.5);
}

.pulse__item em {
  display: block;
  font-style: normal;
  font-size: clamp(10px, 1.1vh, 11px);
  color: var(--muted);
  letter-spacing: 0.08em;
}

.pulse__item b {
  display: block;
  margin-top: 2px;
  font-size: clamp(16px, 2.2vh, 22px);
  line-height: 1.1;
  color: #ffffff;
}

.pulse__item.is-warn b { color: #ffe9b0; }
.pulse__item.is-danger b { color: #ffb0ba; }

.dept-row {
  display: grid;
  grid-template-columns: 78px minmax(0, 1fr) 22px 40px;
  align-items: center;
  gap: 6px;
  min-height: 22px;
}

.dept-name {
  font-size: 12px;
  color: #d7ecf8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.dept-track {
  height: 7px;
  border-radius: 4px;
  background: rgba(80, 180, 230, 0.12);
  overflow: hidden;
}

.dept-track i {
  display: block;
  height: 100%;
  border-radius: 4px;
  background: linear-gradient(90deg, #1a6f9c, #7ae7ff);
}

.dept-row.is-late .dept-track i {
  background: linear-gradient(90deg, #8a4a12, #f0b429);
}

.dept-row > b {
  font-size: 12px;
  text-align: right;
}

.dept-row > em {
  font-style: normal;
  font-size: 12px;
  color: var(--accent-2);
  text-align: right;
}

.is-bad { color: var(--danger) !important; }

.watch-row {
  padding: 7px 9px;
  border: 1px solid rgba(80, 180, 230, 0.14);
  border-left-width: 2px;
  background: rgba(4, 16, 32, 0.35);
}

.watch-row.is-danger {
  border-color: rgba(255, 107, 122, 0.4);
  background: rgba(70, 16, 26, 0.28);
}

.watch-row__top {
  display: flex;
  align-items: center;
  gap: 6px;
}

.watch-row b {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.watch-row p {
  margin: 2px 0 0;
  font-size: 11px;
  color: var(--muted);
}

.calm-state {
  flex: 1 1 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  color: var(--muted);
  overflow: hidden;
}

.calm-state i {
  width: 28px;
  height: 28px;
  margin-bottom: 4px;
  border-radius: 50%;
  border: 1px solid rgba(61, 220, 151, 0.35);
  background:
    radial-gradient(circle at 40% 35%, rgba(160, 255, 210, 0.35), transparent 45%),
    rgba(16, 70, 52, 0.45);
  box-shadow: 0 0 14px rgba(61, 220, 151, 0.18);
}

.calm-state strong {
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.12em;
  color: #c8e8d8;
}

.calm-state span {
  font-size: 11px;
  letter-spacing: 0.04em;
}

.calm-state--soft strong {
  color: #9ec8de;
}

.calm-state--soft span {
  opacity: 0.85;
}

/* —— Hub —— */
.hub {
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  position: relative;
  overflow: hidden;
  border: 1px solid rgba(90, 160, 200, 0.28);
  background:
    radial-gradient(ellipse 70% 52% at 50% 52%, rgba(18, 70, 110, 0.28), transparent 72%),
    radial-gradient(ellipse 40% 24% at 50% 0%, rgba(50, 120, 170, 0.1), transparent 70%),
    linear-gradient(165deg, rgba(10, 36, 62, 0.88) 0%, rgba(5, 18, 36, 0.78) 48%, rgba(2, 10, 22, 0.94) 100%);
  box-shadow:
    inset 0 1px 0 rgba(160, 210, 240, 0.12),
    inset 0 0 24px rgba(12, 50, 90, 0.22);
}

.hub::before {
  content: '';
  position: absolute;
  top: 0;
  left: 14%;
  right: 14%;
  height: 1px;
  z-index: 5;
  background: linear-gradient(90deg, transparent, rgba(140, 210, 240, 0.45), transparent);
}

.hub-head {
  position: relative;
  z-index: 4;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 11px 16px 8px;
}

.hub-head__left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1;
}

.hub-mark {
  width: 7px;
  height: 7px;
  flex-shrink: 0;
  border-radius: 1px;
  background: linear-gradient(135deg, #f0d7a2, #c9a15b);
  box-shadow: 0 0 8px rgba(228, 194, 122, 0.45);
  transform: rotate(45deg);
}

.hub-head h3 {
  margin: 0;
  font-size: 15px;
  letter-spacing: 0.14em;
  font-weight: 600;
  color: #f5f9fc;
  white-space: nowrap;
}

.hub-head__line {
  flex: 1;
  height: 1px;
  min-width: 24px;
  background: linear-gradient(90deg, rgba(62, 200, 255, 0.4), transparent 90%);
}

.hub-head p {
  margin: 0;
  font-size: 12px;
  color: #d8c08a;
  letter-spacing: 0.04em;
  white-space: nowrap;
  flex-shrink: 0;
}

.hub-head p b {
  color: #ffe9b0;
  font-weight: 700;
}

.hub-stage {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  overflow: hidden;
}

.hub-stage .district-scene {
  flex: 1;
  min-height: 0;
  width: 100%;
  height: 100%;
}

.hub-flow {
  position: relative;
  z-index: 4;
  flex-shrink: 0;
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr);
  align-items: center;
  gap: 8px;
  padding: 8px 12px 12px;
  border-top: 1px solid rgba(120, 200, 240, 0.26);
  background: linear-gradient(180deg, rgba(12, 48, 78, 0.55), rgba(4, 16, 32, 0.82));
}

.hub-flow__label {
  writing-mode: vertical-rl;
  letter-spacing: 0.2em;
  font-size: 12px;
  color: var(--muted);
}

.pipe {
  position: relative;
  height: 52px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 4px;
}

.pipe-line {
  position: absolute;
  left: 6%;
  right: 6%;
  top: 34%;
  height: 1px;
  background: rgba(160, 190, 210, 0.35);
}

.pipe-node {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.pipe-orb {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 1px solid rgba(170, 210, 235, 0.4);
  background: rgba(8, 24, 42, 0.95);
}

.pipe-orb b {
  font-size: 12px;
  font-weight: 700;
  color: #ffffff;
}

.pipe-node span {
  font-size: 11px;
  color: var(--muted);
  white-space: nowrap;
}

.pipe-node.is-hot .pipe-orb {
  border-color: #ffffff;
  border-width: 2px;
  background: rgba(20, 52, 80, 0.98);
  box-shadow: 0 0 12px rgba(120, 220, 255, 0.35);
}

.pipe-node.is-hot span {
  color: #ffffff;
  font-weight: 600;
}

/* —— Footer rail：一条整带 —— */
.footer-rail {
  min-height: 0;
  display: grid;
  grid-template-columns: 1.2fr 1fr 0.95fr;
  gap: 0;
  border: 1px solid rgba(110, 180, 214, 0.24);
  background:
    linear-gradient(180deg, rgba(10, 36, 60, 0.55), rgba(3, 12, 24, 0.72));
  box-shadow: inset 0 1px 0 rgba(180, 220, 240, 0.1);
  overflow: hidden;
}

.rail-cell {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 14px 12px;
}

.rail-cell + .rail-cell {
  border-left: 1px solid rgba(90, 170, 210, 0.16);
}

.rail-cell__title {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.12em;
  color: #e8f2f8;
}

.rail-cell__title b {
  margin-left: auto;
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.02em;
  color: var(--muted);
}

.ai-sum {
  margin: 0;
  flex: 1;
  min-height: 0;
  color: #d7f3ff;
  font-size: 13px;
  line-height: 1.55;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.ai-sum--muted {
  color: var(--muted);
  opacity: 0.7;
}

.ai-visual {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.ai-split {
  display: flex;
  height: 14px;
  border-radius: 7px;
  overflow: hidden;
  background: rgba(4, 16, 32, 0.45);
}

.ai-split .is-finish {
  width: var(--finish);
  background: linear-gradient(90deg, #1a8f86, #5eead4);
  box-shadow: 0 0 10px rgba(94, 234, 212, 0.4);
}

.ai-split .is-hand {
  flex: 1;
  background: linear-gradient(90deg, #f0b429, #ff8a4c);
}

.ai-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--muted);
}

.ai-legend span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.ai-legend i {
  width: 9px;
  height: 9px;
  border-radius: 2px;
}

.ai-legend .is-finish { background: #5eead4; }
.ai-legend .is-hand { background: #f0b429; }

.vbars {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  align-items: flex-end;
  gap: 8px;
  padding-top: 2px;
}

.vbar {
  flex: 1;
  min-width: 0;
  height: 100%;
  max-height: 78px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 3px;
}

.vbar b {
  font-size: 12px;
  line-height: 1;
}

.vbar__track {
  width: 14px;
  flex: 1;
  min-height: 20px;
  display: flex;
  align-items: flex-end;
  background: rgba(80, 180, 230, 0.08);
  border-radius: 3px;
}

.vbar__track i {
  display: block;
  width: 100%;
  min-height: 3px;
  border-radius: 3px;
  background: linear-gradient(180deg, #ffb15a, rgba(255, 107, 122, 0.35));
}

.vbar em {
  font-style: normal;
  font-size: 11px;
  color: var(--muted);
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>

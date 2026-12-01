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

const exceptionChips = computed(() => ticketException.value.filter((x) => Number(x.value) > 0))
const maxException = computed(() => Math.max(...exceptionChips.value.map((x) => Number(x.value) || 0), 1))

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

      <div class="body-grid">
        <div class="col col-left">
          <PanelCard title="话务结构" class="h-category">
            <div class="channel-box">
              <svg class="channel-pie" viewBox="0 0 112 112">
                <circle cx="56" cy="56" r="42" fill="none" stroke="rgba(80,180,230,0.16)" stroke-width="12" />
                <path v-for="c in categoryArcs" :key="c.name" :d="c.d" :fill="c.color" opacity="0.92" />
                <circle cx="56" cy="56" r="26" fill="rgba(4,14,28,0.94)" />
                <text x="56" y="52" text-anchor="middle" class="pie-main num">{{ dailyTraffic.inbound }}</text>
                <text x="56" y="68" text-anchor="middle" class="pie-sub">今日呼入</text>
              </svg>
              <ul class="channel-legend">
                <li v-for="c in bizCategoryMix" :key="c.name">
                  <i :style="{ background: c.color }" />
                  <span>{{ c.name }}</span>
                  <b class="num">{{ c.value }}%</b>
                </li>
              </ul>
            </div>
            <div class="mini-cols">
              <div v-for="item in [
                { label: '有效', value: dailyTraffic.valid },
                { label: '无效', value: dailyTraffic.invalid },
                { label: '待定', value: dailyTraffic.pending },
                { label: '呼出', value: dailyTraffic.outbound },
                { label: '留言', value: dailyTraffic.leaveMsg }
              ]" :key="item.label" class="mini-col">
                <i :style="{ height: Math.max(dailyTraffic.inbound ? (item.value / dailyTraffic.inbound) * 100 : 6, item.value ? 10 : 6) + '%' }" />
                <b class="num">{{ item.value }}</b>
                <em>{{ item.label }}</em>
              </div>
            </div>
          </PanelCard>

          <PanelCard title="高频业务主题" class="h-flex">
            <div v-if="intentRank.length" class="marquee">
              <div class="marquee-track" :class="{ 'is-static': intentRank.length < 5 }">
                <div v-for="copy in (intentRank.length < 5 ? 1 : 2)" :key="copy" class="intent-list" :aria-hidden="copy === 2">
                  <div v-for="(it, i) in intentRank" :key="`${copy}-${it.name}`" class="intent-row">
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
              </div>
            </div>
          </PanelCard>
        </div>

        <div class="col col-mid">
          <section class="hub">
            <header class="hub-head">
              <div class="hub-head__left">
                <h3>片区一张图</h3>
              </div>
              <p>
                {{ activeDistrict.name }}
                · 呼入 {{ activeDistrict.inbound }}
                · 办理 {{ activeDistrict.tickets }}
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
        </div>

        <div class="col col-right">
          <PanelCard title="部门交办对比" class="h-dept">
            <div v-if="deptRows.length" class="dept-chart">
              <div class="dept-chart__legend">
                <span>交办量</span>
                <span>及时率</span>
              </div>
              <div v-for="d in deptRows" :key="d.name" class="dept-row" :class="{ 'is-late': d.overtime > 0 }">
                <span class="dept-name" :title="d.name">{{ d.name }}</span>
                <span class="dept-track">
                  <i :style="{ width: Math.max((d.assign / maxAssign) * 100, d.assign ? 4 : 0) + '%' }" />
                </span>
                <b class="num">{{ d.assign }}</b>
                <em :class="{ 'is-bad': d.overtime > 0 }">{{ rateText(d.ontimeRate) }}%</em>
              </div>
            </div>
          </PanelCard>

          <PanelCard title="今日须盯" class="h-watch">
            <div v-if="watchList.length" class="watch-list">
              <div v-for="item in watchList" :key="item.id" class="watch-row is-danger">
                <div class="watch-row__top">
                  <span class="tag tag--danger">{{ item.tag }}</span>
                  <b>{{ item.title }}</b>
                  <span class="tag tag--plan">{{ item.status }}</span>
                </div>
                <p>{{ item.meta }}</p>
              </div>
            </div>
          </PanelCard>
        </div>
      </div>

      <div class="rail">
        <PanelCard title="智能体总结" class="rail-panel">
          <p v-if="aiSummary" class="ai-sum">{{ aiSummary }}</p>
        </PanelCard>
        <PanelCard title="智能客服" class="rail-panel">
          <div class="ai-visual">
            <div class="ai-split" :style="{ '--finish': aiRecv ? (aiFinish / aiRecv) * 100 + '%' : '0%' }">
              <i class="is-finish" />
              <i class="is-hand" />
            </div>
            <div class="ai-legend">
              <span><i class="is-finish" />直接办结 {{ aiFinish }}</span>
              <span><i class="is-hand" />转人工 {{ aiHand }}</span>
              <b class="num">接待 {{ aiRecv }} · 转人工率 {{ aiHandRate }}%</b>
            </div>
          </div>
        </PanelCard>
        <PanelCard title="再办与异常" class="rail-panel">
          <div v-if="exceptionChips.length" class="vbars">
            <div v-for="x in exceptionChips" :key="x.label" class="vbar">
              <b class="num">{{ x.value }}</b>
              <span class="vbar__track">
                <i :style="{ height: (x.value / maxException) * 100 + '%' }" />
              </span>
              <em>{{ x.label }}</em>
            </div>
          </div>
        </PanelCard>
      </div>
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
  width: 18%;
  left: -20%;
  z-index: 4;
  pointer-events: none;
  background: linear-gradient(90deg, transparent, rgba(160, 230, 255, 0.09), transparent);
  animation: sweep 7.5s ease-in-out infinite;
}

@keyframes sweep {
  0% { transform: translateX(0); }
  100% { transform: translateX(680%); }
}

.situation-main {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) minmax(118px, 128px);
  gap: 12px;
  padding: 10px 16px 12px;
  overflow: hidden;
}

.kpi-row {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 10px;
}

.kpi {
  position: relative;
  padding: 12px 16px 11px;
  border: 1px solid rgba(120, 214, 255, 0.42);
  background:
    linear-gradient(180deg, rgba(22, 78, 124, 0.55), rgba(4, 18, 38, 0.72));
  box-shadow:
    0 0 18px rgba(40, 150, 220, 0.2),
    inset 0 0 22px rgba(40, 140, 210, 0.12),
    inset 0 1px 0 rgba(190, 240, 255, 0.35);
  overflow: hidden;
  transition: border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease;
}

.kpi::after {
  content: '';
  position: absolute;
  top: 0;
  left: 12%;
  right: 12%;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(180, 240, 255, 0.7), transparent);
  opacity: 0.85;
}

.kpi:hover {
  border-color: rgba(150, 230, 255, 0.65);
  box-shadow:
    0 0 24px rgba(50, 170, 240, 0.28),
    inset 0 0 22px rgba(40, 140, 210, 0.16),
    inset 0 1px 0 rgba(190, 240, 255, 0.45);
  transform: translateY(-1px);
}

.kpi::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 2px;
  background: linear-gradient(180deg, #9adfff, rgba(62, 200, 255, 0.2));
}

.kpi--warn::before { background: var(--warn); }
.kpi--ok::before { background: var(--ok); }

.kpi__label {
  font-size: 13px;
  color: var(--muted);
  letter-spacing: 0.06em;
}

.kpi__value {
  margin-top: 2px;
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.kpi__num {
  font-size: 34px;
  font-weight: 700;
  line-height: 1.05;
  letter-spacing: 0.02em;
  color: #ffffff;
  text-shadow: 0 0 18px rgba(120, 220, 255, 0.35);
}

.kpi--warn .kpi__num {
  color: #ffe9b0;
}

.kpi__unit {
  font-size: 12px;
  color: var(--accent);
}

.kpi__delta {
  margin-top: 2px;
  font-size: 12px;
  color: var(--accent-2);
}

.kpi--warn .kpi__delta { color: var(--warn); }

.body-grid {
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.4fr) minmax(0, 0.96fr);
  gap: 12px;
  overflow: hidden;
}

.col {
  min-width: 0;
  min-height: 0;
  height: 100%;
  display: grid;
  gap: 12px;
  overflow: hidden;
}

/* 比例分配，避免固定 px 在缩放时一边空一边挤 */
.col-left { grid-template-rows: minmax(0, 1.08fr) minmax(0, 1fr); }
.col-mid { grid-template-rows: minmax(0, 1fr); }
.col-right { grid-template-rows: minmax(0, 1.2fr) minmax(0, 0.9fr); }

.col-left :deep(.panel-card),
.col-right :deep(.panel-card) {
  border-color: rgba(110, 180, 214, 0.2);
  background: linear-gradient(180deg, rgba(8, 32, 54, 0.46), rgba(3, 12, 24, 0.62));
  box-shadow: inset 0 1px 0 rgba(180, 220, 240, 0.08);
}

.col-left :deep(.panel-card__text),
.col-right :deep(.panel-card__text) {
  font-size: 14px;
  letter-spacing: 0.1em;
  color: #b7d7ea;
}

.h-flex,
.h-category,
.h-flow,
.h-dept,
.h-watch {
  min-height: 0;
  height: 100%;
}

.h-category :deep(.panel-card__body) {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}

.h-flex :deep(.panel-card__body),
.h-dept :deep(.panel-card__body),
.h-watch :deep(.panel-card__body) {
  overflow: auto;
}

.col-left .h-flex :deep(.panel-card__body) {
  overflow: hidden;
}

.col-left .h-flex :deep(.panel-card__body),
.col-right .h-dept :deep(.panel-card__body),
.col-right .h-watch :deep(.panel-card__body) {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.channel-box {
  display: flex;
  align-items: center;
  gap: 14px;
  flex: 1;
  min-height: 0;
}

.channel-pie {
  width: clamp(88px, 28%, 118px);
  height: auto;
  aspect-ratio: 1;
  flex-shrink: 0;
}

.pie-main {
  fill: #e8f6ff;
  font-size: 16px;
  font-weight: 700;
  font-family: var(--font-num);
}

.pie-sub {
  fill: #7ea3bd;
  font-size: 9px;
}

.channel-legend {
  list-style: none;
  margin: 0;
  padding: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.channel-legend li {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.channel-legend i {
  width: 8px;
  height: 8px;
  flex-shrink: 0;
}

.channel-legend span {
  flex: 1;
  color: var(--muted);
}

.mini-cols {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  align-items: end;
  gap: 8px;
  flex: 0 0 auto;
  height: clamp(52px, 22%, 72px);
  margin-top: 10px;
}

.mini-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  height: 100%;
  gap: 3px;
}

.mini-col i {
  display: block;
  width: 14px;
  min-height: 4px;
  border-radius: 2px 2px 0 0;
  background: linear-gradient(180deg, #9af2ff, rgba(62, 200, 255, 0.2));
  box-shadow: 0 0 8px rgba(90, 210, 255, 0.45);
}

.mini-col b { font-size: 12px; line-height: 1; }
.mini-col em { font-style: normal; font-size: 11px; color: var(--muted); }

.marquee {
  height: 100%;
  overflow: hidden;
}

.marquee-track {
  animation: themeRoll 22s linear infinite;
}

.marquee-track.is-static {
  animation: none;
}

.marquee:hover .marquee-track {
  animation-play-state: paused;
}

.empty-state {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 18px 12px;
  text-align: center;
  border: 1px dashed rgba(90, 180, 220, 0.22);
  background:
    radial-gradient(ellipse 60% 50% at 50% 40%, rgba(30, 100, 160, 0.18), transparent 70%),
    rgba(4, 16, 32, 0.25);
}

.empty-state__icon {
  width: 28px;
  height: 28px;
  margin-bottom: 4px;
  border-radius: 50%;
  border: 1px solid rgba(120, 210, 255, 0.35);
  background:
    radial-gradient(circle at 40% 35%, rgba(180, 240, 255, 0.45), transparent 42%),
    rgba(20, 70, 110, 0.55);
  box-shadow: 0 0 16px rgba(80, 190, 255, 0.25);
}

.empty-state strong {
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.12em;
  color: #d7ecf8;
}

.empty-state p {
  margin: 0;
  font-size: 12px;
  color: var(--muted);
  letter-spacing: 0.04em;
}

.empty-state--ok .empty-state__icon {
  border-color: rgba(61, 220, 151, 0.4);
  background:
    radial-gradient(circle at 40% 35%, rgba(160, 255, 210, 0.4), transparent 42%),
    rgba(20, 80, 60, 0.45);
  box-shadow: 0 0 16px rgba(61, 220, 151, 0.22);
}

.empty-state--rail {
  border: none;
  background: transparent;
  padding: 8px 4px;
  min-height: 72px;
}

.intent-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-bottom: 10px;
}

@keyframes themeRoll {
  from { transform: translateY(0); }
  to { transform: translateY(-50%); }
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
  box-shadow: 0 0 8px rgba(228, 194, 122, 0.4);
}

.intent-main { flex: 1; min-width: 0; }

.intent-main__top {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 13px;
  color: var(--muted);
  margin-bottom: 4px;
}

.intent-main__top b { color: var(--text); }

.intent-bar {
  display: block;
  height: 8px;
  border-radius: 4px;
  background: rgba(80, 180, 230, 0.12);
  overflow: hidden;
}

.intent-bar b {
  display: block;
  height: 100%;
  border-radius: 4px;
  background: linear-gradient(90deg, #3ec8ff, #5eead4);
  box-shadow: 0 0 8px rgba(94, 234, 212, 0.65);
}

.hub {
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  position: relative;
  overflow: hidden;
  border: 1px solid rgba(120, 180, 220, 0.28);
  background:
    radial-gradient(ellipse 70% 55% at 50% 42%, rgba(18, 64, 104, 0.45), transparent 68%),
    linear-gradient(180deg, rgba(5, 18, 34, 0.55), rgba(2, 10, 22, 0.92));
}

.hub-head {
  position: relative;
  z-index: 4;
  flex-shrink: 0;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px 8px;
}

.hub-head__left {
  display: flex;
  align-items: baseline;
  gap: 12px;
  min-width: 0;
}

.hub-head h3 {
  margin: 0;
  font-size: 16px;
  letter-spacing: 0.16em;
  font-weight: 600;
  color: #ffffff;
}

.hub-hint {
  font-size: 12px;
  color: var(--muted);
  letter-spacing: 0.04em;
  white-space: nowrap;
}

.hub-head p {
  margin: 0;
  font-size: 13px;
  color: #e8d5a8;
  letter-spacing: 0.04em;
  white-space: nowrap;
}

.hub-stage {
  position: relative;
  flex: 1;
  min-height: 220px;
  padding: 0;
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
  margin: 0;
  padding: 8px 12px 10px;
  border-top: 1px solid rgba(120, 180, 220, 0.16);
  background: rgba(3, 12, 24, 0.72);
}

.hub-flow__label {
  writing-mode: vertical-rl;
  letter-spacing: 0.2em;
  font-size: 12px;
  color: var(--muted);
}

.hub-flow .pipe { height: 56px; }

.dist-legend {
  display: flex;
  gap: 14px;
  margin-bottom: 6px;
  font-size: 12px;
  color: var(--muted);
}

.dist-legend span { display: inline-flex; align-items: center; gap: 6px; }
.dist-legend i { width: 14px; height: 6px; border-radius: 3px; }
.dist-legend .is-in { background: #3ec8ff; }
.dist-legend .is-tk { background: #f0b429; }

.dist-chart {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 4px;
}

.dist-row {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr);
  align-items: center;
  gap: 8px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--text);
  text-align: left;
}

.dist-name { font-size: 13px; color: #d7ecf8; }
.dist-row.is-peak .dist-name { color: var(--warn); }
.dist-row.is-active .dist-name { color: #ffffff; }

.dist-tracks {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding-right: 28px;
}

.dist-tracks i {
  display: flex;
  align-items: center;
  height: 8px;
  min-width: 18px;
  border-radius: 4px;
  position: relative;
}

.dist-tracks .is-in {
  background: linear-gradient(90deg, rgba(62, 200, 255, 0.25), #7ae7ff);
  box-shadow: 0 0 8px rgba(80, 210, 255, 0.45);
}

.dist-tracks .is-tk {
  background: linear-gradient(90deg, rgba(240, 180, 41, 0.25), #f0b429);
}

.dist-tracks b {
  position: absolute;
  right: -2px;
  transform: translateX(100%);
  padding-left: 4px;
  font-size: 11px;
  color: #d7ecf8;
}

.pipe {
  position: relative;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 6px;
}

.pipe-line {
  position: absolute;
  left: 8%;
  right: 8%;
  top: 36%;
  height: 1px;
  background: rgba(160, 190, 210, 0.35);
}

.pipe-node {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  min-width: 0;
}

.pipe-orb {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 1px solid rgba(170, 210, 235, 0.4);
  background: rgba(8, 24, 42, 0.95);
  color: #ffffff;
}

.pipe-orb b {
  font-size: 12px;
  font-weight: 700;
  color: #ffffff;
}

.pipe-node span {
  font-size: 12px;
  color: var(--muted);
  white-space: nowrap;
}

.pipe-node.is-hot .pipe-orb {
  border-color: #ffffff;
  border-width: 2px;
  background: rgba(20, 52, 80, 0.98);
}

.pipe-node.is-hot span {
  color: #ffffff;
  font-weight: 600;
}

.dept-chart {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  gap: 6px;
}

.dept-chart__legend {
  display: flex;
  justify-content: space-between;
  padding: 0 0 2px 92px;
  font-size: 11px;
  color: var(--muted);
  letter-spacing: 0.06em;
}

.dept-chart__legend span:last-child {
  width: 64px;
  text-align: right;
}

.dept-row {
  flex: 1 1 0;
  min-height: 22px;
  max-height: 36px;
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr) 22px 42px;
  align-items: center;
  gap: 8px;
  margin: 0;
  padding: 0;
  border: none;
}

.dept-name {
  font-size: 12px;
  color: #d7ecf8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.dept-track {
  height: 8px;
  border-radius: 4px;
  background: rgba(80, 180, 230, 0.12);
  overflow: hidden;
}

.dept-track i {
  display: block;
  height: 100%;
  border-radius: 4px;
  background: linear-gradient(90deg, #1a6f9c, #7ae7ff);
  box-shadow: 0 0 8px rgba(90, 210, 255, 0.4);
}

.dept-row.is-late .dept-track i {
  background: linear-gradient(90deg, #8a4a12, #f0b429);
  box-shadow: 0 0 8px rgba(240, 180, 41, 0.45);
}

.dept-row > b { font-size: 12px; text-align: right; }
.dept-row > em { font-style: normal; font-size: 12px; color: var(--accent-2); text-align: right; }

.ai-visual { flex: 1; min-width: 0; }
.ai-split {
  display: flex;
  height: 16px;
  border-radius: 8px;
  overflow: hidden;
  background: rgba(4, 16, 32, 0.45);
}
.ai-split .is-finish {
  width: var(--finish);
  background: linear-gradient(90deg, #1a8f86, #5eead4);
  box-shadow: 0 0 10px rgba(94, 234, 212, 0.45);
}
.ai-split .is-hand { flex: 1; background: linear-gradient(90deg, #f0b429, #ff8a4c); }
.ai-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--muted);
}
.ai-legend span { display: inline-flex; align-items: center; gap: 6px; }
.ai-legend i { width: 10px; height: 10px; border-radius: 2px; }
.ai-legend .is-finish { background: #5eead4; }
.ai-legend .is-hand { background: #f0b429; }
.ai-legend b { color: #ffffff; }

.vbars {
  flex: 1;
  min-width: 0;
  height: 86px;
  display: flex;
  align-items: flex-end;
  gap: 6px;
}

.vbar {
  flex: 1;
  min-width: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 3px;
}

.vbar b { font-size: 12px; line-height: 1; }
.vbar__track {
  width: 16px;
  flex: 1;
  min-height: 28px;
  display: flex;
  align-items: flex-end;
  background: rgba(80, 180, 230, 0.08);
  border-radius: 3px;
}
.vbar__track i {
  display: block;
  width: 100%;
  min-height: 4px;
  border-radius: 3px;
  background: linear-gradient(180deg, #ffb15a, rgba(255, 107, 122, 0.35));
  box-shadow: 0 0 8px rgba(255, 150, 80, 0.4);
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

.watch-list {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.is-bad { color: var(--danger) !important; }

.watch-row {
  flex: 1 1 0;
  min-height: 52px;
  padding: 8px 10px;
  margin: 0;
  border: 1px solid rgba(80, 180, 230, 0.14);
  border-left-width: 2px;
  background: rgba(4, 16, 32, 0.35);
}

.watch-row.is-danger {
  border-color: rgba(255, 107, 122, 0.45);
  background: rgba(70, 16, 26, 0.32);
}

.watch-row__top {
  display: flex;
  align-items: center;
  gap: 6px;
}

.watch-row b {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.watch-row p {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--muted);
}

.rail {
  min-height: 0;
  display: grid;
  grid-template-columns: 1.15fr 0.9fr 1fr;
  gap: 12px;
}

.rail-panel {
  min-width: 0;
  min-height: 0;
  height: 100%;
}

.rail-panel :deep(.panel-card__body) {
  display: flex;
  align-items: center;
  min-height: 0;
  overflow: hidden;
}

.ai-sum {
  margin: 0;
  width: 100%;
  color: #d7f3ff;
  font-size: 13px;
  line-height: 1.55;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.rail-metrics,
.chip-row {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}

.rail-metric,
.chip {
  flex: 1;
  min-width: 0;
  padding: 6px 8px;
  background: rgba(4, 16, 32, 0.4);
  border: 1px solid rgba(80, 180, 230, 0.1);
}

.rail-metric em,
.chip em {
  display: block;
  font-style: normal;
  font-size: 12px;
  color: var(--muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.rail-metric b,
.chip b {
  display: block;
  margin-top: 2px;
  font-size: 18px;
}

.rail-metric small {
  margin-left: 2px;
  font-size: 11px;
  color: var(--accent);
  font-weight: 400;
}

.chip.is-bad b { color: #ffd0a8; }
</style>

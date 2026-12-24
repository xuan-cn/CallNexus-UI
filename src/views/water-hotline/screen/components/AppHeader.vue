<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import LiveClock from './LiveClock.vue'
import logoUrl from '@/assets/images/water/xining-water-header.jpg'

const props = defineProps({
  day: { type: String, default: '' }
})
const emit = defineEmits(['change-day'])

const router = useRouter()

function goHome() {
  if (document.fullscreenElement) {
    document.exitFullscreen?.()
  }
  router.push('/index')
}

onMounted(() => {
  document.title = '西宁供水（集团）有限责任公司 · 客服热线数据大屏'
  tickMeta()
  metaTimer = window.setInterval(tickMeta, 30_000)
})

onUnmounted(() => {
  if (metaTimer) window.clearInterval(metaTimer)
})

const now = ref(new Date())
let metaTimer
const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六']

function formatDay(d) {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

const todayText = computed(() => formatDay(now.value))
const yesterdayText = computed(() => {
  const d = new Date(`${todayText.value}T00:00:00`)
  d.setDate(d.getDate() - 1)
  return formatDay(d)
})
const selectedDay = computed(() => props.day || todayText.value)
const viewingToday = computed(() => selectedDay.value === todayText.value)

const dateLabel = computed(() => {
  const d = new Date(`${selectedDay.value}T00:00:00`)
  if (Number.isNaN(d.getTime())) return selectedDay.value
  return `${selectedDay.value} 星期${WEEKDAYS[d.getDay()]}`
})

function shiftDay(offset) {
  const d = new Date(`${todayText.value}T00:00:00`)
  d.setDate(d.getDate() + offset)
  emit('change-day', formatDay(d))
}

function onDateInput(event) {
  const value = event.target.value
  if (value) emit('change-day', value)
}

const shiftLabel = computed(() => {
  const h = now.value.getHours()
  if (h >= 8 && h < 16) return '白班值班中'
  if (h >= 16 && h < 24) return '晚班值班中'
  return '夜班值班中'
})

function tickMeta() {
  now.value = new Date()
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.()
  } else {
    document.exitFullscreen?.()
  }
}
</script>

<template>
  <header class="app-header">
    <div class="app-header__inner">
      <div class="brand">
        <div class="brand__logo">
          <img :src="logoUrl" alt="西宁供水" />
        </div>
        <div class="brand__text">
          <span class="brand__cn">西宁供水（集团）</span>
          <span class="brand__sub">有限责任公司</span>
        </div>
      </div>

      <div class="center-title">
        <i class="wing wing--left" aria-hidden="true" />
        <div class="center-title__main">
          <h1>客服热线数据大屏</h1>
          <div class="title-meta">
            <span><i class="live-dot" />{{ viewingToday ? '实时监测' : '按日查看' }}</span>
            <label class="date-pick" title="选择日期">
              <span>{{ dateLabel }}</span>
              <input type="date" :value="selectedDay" :max="todayText" @change="onDateInput" />
            </label>
            <button type="button" class="meta-btn" :class="{ 'is-on': viewingToday }" @click="shiftDay(0)">今日</button>
            <button type="button" class="meta-btn" :class="{ 'is-on': selectedDay === yesterdayText }" @click="shiftDay(-1)">昨日</button>
            <span class="is-gold">{{ shiftLabel }}</span>
            <span>数据每分钟更新</span>
          </div>
        </div>
        <i class="wing wing--right" aria-hidden="true" />
      </div>

      <div class="top-actions">
        <div class="clock-box">
          <span><i class="live-dot" />实时</span>
          <LiveClock />
        </div>
        <button type="button" class="icon-btn" title="全屏" @click="toggleFullscreen">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6">
            <path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5" />
          </svg>
        </button>
        <button type="button" class="home-btn" @click="goHome">返回首页</button>
      </div>
    </div>
    <div class="header-line" aria-hidden="true" />
  </header>
</template>

<style scoped>
.app-header {
  position: relative;
  z-index: 5;
  flex-shrink: 0;
  padding: 10px 22px 10px;
  background:
    radial-gradient(ellipse 46% 140% at 50% 0%, rgba(70, 170, 230, 0.26), transparent 72%),
    linear-gradient(180deg, rgba(8, 36, 68, 0.58) 0%, rgba(4, 16, 34, 0.2) 100%);
}

.app-header__inner {
  display: grid;
  grid-template-columns: minmax(200px, 1fr) auto minmax(200px, 1fr);
  align-items: center;
  gap: 16px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.brand__logo {
  width: 64px;
  height: 42px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  padding: 4px 7px;
  border-radius: 8px;
  background: linear-gradient(160deg, #ffffff 0%, #ecf5ff 100%);
  box-shadow:
    inset 0 0 0 1px rgba(228, 194, 122, 0.85),
    0 0 0 1px rgba(90, 190, 255, 0.28),
    0 0 14px rgba(62, 180, 255, 0.28);
}

.brand__logo img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}

.brand__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.brand__cn {
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: #ffffff;
}

.brand__sub {
  font-size: 11px;
  letter-spacing: 0.36em;
  color: var(--gold);
}

.center-title {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
}

.center-title__main {
  text-align: center;
}

.center-title h1 {
  margin: 0;
  font-size: 30px;
  font-weight: 700;
  letter-spacing: 0.28em;
  text-indent: 0.28em;
  color: #fff;
  white-space: nowrap;
}

.title-meta {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 6px 14px;
  margin-top: 6px;
}

.title-meta > span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  letter-spacing: 0.08em;
  color: rgba(190, 220, 240, 0.86);
  white-space: nowrap;
}

.title-meta > * + *::before {
  content: '';
  width: 3px;
  height: 3px;
  margin-right: 2px;
  border-radius: 50%;
  background: rgba(120, 190, 220, 0.55);
}

.title-meta .is-gold {
  color: rgba(228, 194, 122, 0.95);
}

.date-pick {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  letter-spacing: 0.08em;
  color: rgba(190, 220, 240, 0.86);
  white-space: nowrap;
  cursor: pointer;
}

.date-pick input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}

.date-pick:hover span {
  color: #fff;
}

.meta-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0;
  border: 0;
  background: transparent;
  color: rgba(190, 220, 240, 0.86);
  font-size: 12px;
  letter-spacing: 0.08em;
  cursor: pointer;
}

.meta-btn.is-on,
.meta-btn:hover {
  color: #f0d7a2;
}

.wing {
  position: relative;
  width: 120px;
  height: 2px;
  background: linear-gradient(90deg, transparent, rgba(200, 220, 235, 0.25) 18%, rgba(235, 245, 255, 0.85));
}

.wing::before,
.wing::after {
  content: '';
  position: absolute;
  top: 50%;
  width: 6px;
  height: 6px;
  border: 1px solid var(--gold);
  transform: translateY(-50%) rotate(45deg);
}

.wing--left::before { right: 0; }
.wing--left::after { right: 14px; opacity: 0.45; }
.wing--right {
  background: linear-gradient(90deg, rgba(235, 245, 255, 0.85), rgba(200, 220, 235, 0.25) 80%, transparent);
}
.wing--right::before { left: 0; }
.wing--right::after { left: 14px; opacity: 0.45; }

.top-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
}

.clock-box {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 1px;
  padding: 2px 2px 2px 12px;
  border-left: 1px solid rgba(120, 190, 220, 0.2);
}

.clock-box > span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  letter-spacing: 0.14em;
  color: var(--muted);
}

.live-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #5eead4;
  box-shadow: 0 0 8px #5eead4;
  animation: dotBlink 1.6s ease-in-out infinite;
}

@keyframes dotBlink {
  0%, 100% { opacity: 0.35; }
  50% { opacity: 1; }
}

.clock-box :deep(.live-clock) {
  font-size: 15px;
  color: #f4fbff;
  letter-spacing: 0.05em;
}

.icon-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 3px;
  background: linear-gradient(180deg, rgba(16, 52, 84, 0.75), rgba(4, 16, 32, 0.85));
  color: var(--accent);
}

.icon-btn:hover {
  border-color: var(--accent);
  box-shadow: var(--glow);
}

.home-btn {
  height: 32px;
  padding: 0 12px;
  border: 1px solid var(--border);
  border-radius: 3px;
  background: linear-gradient(180deg, rgba(16, 52, 84, 0.75), rgba(4, 16, 32, 0.85));
  color: #dcecff;
  font-size: 12px;
  letter-spacing: 0.06em;
  cursor: pointer;
  white-space: nowrap;
}

.home-btn:hover {
  border-color: var(--accent);
  color: #fff;
  box-shadow: var(--glow);
}

.header-line {
  margin-top: 10px;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(228, 194, 122, 0.7), rgba(235, 245, 255, 0.65), rgba(228, 194, 122, 0.7), transparent);
}
</style>

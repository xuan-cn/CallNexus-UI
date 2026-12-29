<template>
  <div class="tdt-map">
    <div ref="mapEl" class="tdt-map__canvas" />
    <div class="tdt-map__switch" role="group" aria-label="底图切换">
      <button type="button" :class="{ 'is-active': layerType === 'vec' }" @click="switchLayer('vec')">地图</button>
      <button type="button" :class="{ 'is-active': layerType === 'img' }" @click="switchLayer('img')">影像</button>
      <button type="button" @click="resetView">复位</button>
    </div>
    <div v-if="tileFailed" class="tdt-map__hint">天地图瓦片加载失败，请确认当前网络可访问 GIS 平台</div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import xiningGeo from '../data/xining-districts.json'

const SERVICE_BASE = 'http://198.40.1.2:8877/main/gisdefault/tianditu'
const XINING_CENTER = [36.622121, 101.772699]
const DEFAULT_ZOOM = 12

const FALLBACK_COORDS = {
  城东区: [36.584, 101.832],
  城中区: [36.621, 101.785],
  城西区: [36.632, 101.724],
  城北区: [36.678, 101.766],
  湟中区: [36.5, 101.57],
  城南新区: [36.528, 101.732],
  经开区: [36.546, 101.868],
  海湖新区: [36.652, 101.682],
  生物园区: [36.724, 101.792],
  装备园区: [36.498, 101.668],
  多巴: [36.662, 101.522],
  其他: [36.708, 101.548]
}

const props = defineProps({
  districts: { type: Array, default: () => [] },
  activeId: { type: String, default: '' }
})
const emit = defineEmits(['select', 'hover', 'leave', 'close'])

const mapEl = ref(null)
const layerType = ref('img')
const tileFailed = ref(false)

let map
let groups
let markerLayer
let regionLayer
let resizeObserver
let fitted = false
let autoFit = true
let fitting = false
let loadedTiles = 0
let failedTiles = 0
const markers = []
const regions = []
const REGION_COLORS = ['#2fa8e0', '#3cc7b4', '#5b8def', '#8f7cf0', '#38b6c9', '#6aa8ff']

const tileUrl = (name) => `${SERVICE_BASE}/${name}?z={z}&y={y}&x={x}&clip=0`

const tileOptions = {
  minZoom: 1,
  maxZoom: 20,
  minNativeZoom: 1,
  maxNativeZoom: 18,
  tileSize: 256
}

function createGroup(baseName, noteName) {
  const base = L.tileLayer(tileUrl(baseName), { ...tileOptions, zIndex: 1, attribution: '&copy; 天地图' })
  const note = L.tileLayer(tileUrl(noteName), { ...tileOptions, zIndex: 2 })
  base.on('tileload', () => {
    loadedTiles += 1
    tileFailed.value = false
  })
  base.on('tileerror', () => {
    failedTiles += 1
    if (!loadedTiles && failedTiles >= 3) tileFailed.value = true
  })
  return L.layerGroup([base, note])
}

function switchLayer(type) {
  if (!map || layerType.value === type) return
  map.removeLayer(groups[layerType.value])
  groups[type].addTo(map)
  layerType.value = type
}

function coordOf(item, index, total) {
  const lat = Number(item.lat)
  const lng = Number(item.lng)
  if (item.lat != null && item.lng != null && Number.isFinite(lat) && Number.isFinite(lng) && lat && lng) {
    return [lat, lng]
  }
  const named = FALLBACK_COORDS[item.name]
  if (named) return named
  const angle = (index / Math.max(total, 1)) * Math.PI * 2
  return [36.62 + Math.sin(angle) * 0.08, 101.78 + Math.cos(angle) * 0.12]
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch])
}

function hoverAt(item, latlng) {
  const point = map.latLngToContainerPoint(latlng)
  emit('hover', { district: item, x: point.x, y: point.y })
}

function openAt(item, latlng) {
  const point = map.latLngToContainerPoint(latlng)
  emit('select', item, { x: point.x, y: point.y })
}

function districtSpots() {
  const list = Array.isArray(props.districts) ? props.districts : []
  const seen = new Map()
  return list.map((item, index) => {
    let [lat, lng] = coordOf(item, index, list.length)
    const key = `${lat.toFixed(5)},${lng.toFixed(5)}`
    const dup = seen.get(key) || 0
    seen.set(key, dup + 1)
    if (dup) {
      lat += Math.sin(dup * 2.4) * 0.012
      lng += Math.cos(dup * 2.4) * 0.015
    }
    return { item, latlng: [lat, lng] }
  })
}

/** 行政区边界数据为 GCJ-02，转成天地图使用的 WGS84 */
function gcjToWgs(lng, lat) {
  const a = 6378245.0
  const ee = 0.00669342162296594323
  const x = lng - 105
  const y = lat - 35
  const pi = Math.PI
  const common = ((20 * Math.sin(6 * x * pi) + 20 * Math.sin(2 * x * pi)) * 2) / 3
  let dLat = -100 + 2 * x + 3 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x)) + common
  dLat += ((20 * Math.sin(y * pi) + 40 * Math.sin((y / 3) * pi)) * 2) / 3
  dLat += ((160 * Math.sin((y / 12) * pi) + 320 * Math.sin((y * pi) / 30)) * 2) / 3
  let dLng = 300 + x + 2 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x)) + common
  dLng += ((20 * Math.sin(x * pi) + 40 * Math.sin((x / 3) * pi)) * 2) / 3
  dLng += ((150 * Math.sin((x / 12) * pi) + 300 * Math.sin((x / 30) * pi)) * 2) / 3
  const radLat = (lat / 180) * pi
  const magic = 1 - ee * Math.sin(radLat) ** 2
  const sqrtMagic = Math.sqrt(magic)
  dLat = (dLat * 180) / (((a * (1 - ee)) / (magic * sqrtMagic)) * pi)
  dLng = (dLng * 180) / ((a / sqrtMagic) * Math.cos(radLat) * pi)
  return [lat - dLat, lng - dLng]
}

/** 只给有真实行政区边界的片区画区域，其余片区仅保留标记点 */
const ADMIN_BOUNDARIES = new Map(
  xiningGeo.features.map(({ properties, geometry }) => {
    const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
    const latlngs = polygons.map((rings) => rings.map((ring) => ring.map(([lng, lat]) => gcjToWgs(lng, lat))))
    return [properties.name, latlngs]
  })
)

function regionStyle(region, hover = false) {
  const active = region.id === props.activeId
  return {
    color: active ? '#ffffff' : region.peak ? '#f0d18a' : '#7fd8ff',
    weight: active ? 2.5 : hover ? 2 : 1.2,
    opacity: active || hover ? 1 : 0.75,
    fillColor: region.peak ? '#e0b45c' : region.color,
    fillOpacity: active ? 0.42 : hover ? 0.34 : 0.18
  }
}

function renderRegions(spots, maxTickets) {
  regionLayer.clearLayers()
  regions.splice(0, regions.length)
  spots.forEach(({ item }, index) => {
    const boundary = ADMIN_BOUNDARIES.get(item.name)
    if (!boundary) return
    const region = {
      id: item.id,
      color: REGION_COLORS[index % REGION_COLORS.length],
      peak: maxTickets > 0 && (Number(item.tickets) || 0) === maxTickets
    }
    const polygon = L.polygon(boundary, { ...regionStyle(region), bubblingMouseEvents: false, className: 'tdt-region' })
    region.polygon = polygon
    polygon.on('mouseover', () => polygon.setStyle(regionStyle(region, true)))
    polygon.on('mouseout', () => polygon.setStyle(regionStyle(region)))
    polygon.on('click', (event) => openAt(item, event.latlng))
    polygon.addTo(regionLayer)
    regions.push(region)
  })
}

function renderMarkers() {
  if (!map) return
  markerLayer.clearLayers()
  markers.splice(0, markers.length)
  const spots = districtSpots()
  const list = spots.map((spot) => spot.item)
  const maxTickets = Math.max(0, ...list.map((item) => Number(item.tickets) || 0))
  renderRegions(spots, maxTickets)
  spots.forEach(({ item, latlng }) => {
    const tickets = Number(item.tickets) || 0
    const peak = maxTickets > 0 && tickets === maxTickets
    const icon = L.divIcon({
      className: 'tdt-marker',
      iconSize: [0, 0],
      iconAnchor: [0, 0],
      html: `<i class="tdt-line"></i><div class="tdt-tag${peak ? ' is-peak' : ''}${item.id === props.activeId ? ' is-active' : ''}"><span>${escapeHtml(item.name)}</span><b>${tickets}件</b></div><i class="tdt-dot${peak ? ' is-peak' : ''}"></i>`
    })
    const marker = L.marker(latlng, { icon, keyboard: false, riseOnHover: true })
    marker.on('click', () => openAt(item, latlng))
    marker.on('mouseover', () => hoverAt(item, latlng))
    marker.on('mouseout', () => emit('leave'))
    marker.addTo(markerLayer)
    markers.push({ id: item.id, marker, latlng, tickets })
  })
  if (!fitted && list.length) {
    fitted = true
    resetView()
  }
  layoutLabels()
}

const overlapArea = (a, b) =>
  Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t))
const rectAt = (cx, cy, w, h) => ({ l: cx - w / 2, t: cy - h / 2, r: cx + w / 2, b: cy + h / 2, cx, cy })

function fixedObstacles(size) {
  const switchEl = mapEl.value.parentElement.querySelector('.tdt-map__switch')
  return [
    { l: 0, t: 0, r: (switchEl?.offsetWidth || 170) + 12, b: (switchEl?.offsetHeight || 34) + 12 },
    { l: size.x - 46, t: 0, r: size.x, b: 78 },
    { l: 0, t: size.y - 30, r: 110, b: size.y }
  ]
}

/** 标记点密集时把标签就近错开，偏移较远的用引线连回标记点 */
function layoutLabels() {
  if (!map || !markers.length) return
  const size = map.getSize()
  if (!size.x || !size.y) return
  const items = []
  for (const m of markers) {
    const el = m.marker.getElement()
    const tag = el?.querySelector('.tdt-tag')
    if (!tag) continue
    const p = map.latLngToContainerPoint(m.latlng)
    items.push({ tag, line: el.querySelector('.tdt-line'), p, w: tag.offsetWidth, h: tag.offsetHeight, tickets: m.tickets })
  }
  if (!items.length) return
  const obstacles = [...fixedObstacles(size), ...items.map(({ p }) => rectAt(p.x, p.y, 10, 10))]

  const candidates = ({ p, w, h }) => {
    const list = []
    for (const d of [8, 20, 34, 50, 68, 90, 116]) {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2 - Math.PI / 2
        const cos = Math.cos(a)
        const sin = Math.sin(a)
        // 让矩形最近的一边与标记点保持距离 d
        const reach = Math.min(w / 2 / Math.max(Math.abs(cos), 1e-6), h / 2 / Math.max(Math.abs(sin), 1e-6))
        const cx = p.x + cos * (reach + d)
        const cy = p.y + sin * (reach + d)
        list.push({ ...rectAt(cx, cy, w, h), cost: d + (sin > 0.1 ? 6 : 0) + Math.abs(cos) * 2 })
      }
    }
    return list
  }

  const place = (order) => {
    const taken = []
    let total = 0
    const result = new Map()
    for (const item of order) {
      const inside = item.p.x >= 0 && item.p.y >= 0 && item.p.x <= size.x && item.p.y <= size.y
      let best
      let bestCost = Infinity
      for (const c of item.options) {
        let cost = c.cost
        if (cost >= bestCost) continue
        if (inside) {
          cost += (Math.max(0, 4 - c.l) + Math.max(0, c.r - size.x + 4) + Math.max(0, 4 - c.t) + Math.max(0, c.b - size.y + 4)) * 40
        }
        const padded = { l: c.l - 3, t: c.t - 3, r: c.r + 3, b: c.b + 3 }
        for (const o of taken) cost += overlapArea(padded, o) * 4
        for (const o of obstacles) cost += overlapArea(c, o)
        if (cost < bestCost) {
          bestCost = cost
          best = c
        }
      }
      taken.push(best)
      result.set(item, best)
      total += bestCost
    }
    return { result, total }
  }

  items.forEach((item) => (item.options = candidates(item)))
  const orders = [
    [...items].sort((a, b) => b.tickets - a.tickets || a.p.y - b.p.y),
    [...items].sort((a, b) => a.p.y - b.p.y),
    [...items].sort((a, b) => b.p.y - a.p.y),
    [...items].sort((a, b) => a.p.x - b.p.x)
  ]
  const { result } = orders.map(place).reduce((a, b) => (b.total < a.total ? b : a))

  result.forEach((c, { tag, line, p }) => {
    tag.style.left = `${Math.round(c.cx - p.x)}px`
    tag.style.top = `${Math.round(c.cy - p.y)}px`
    const dx = Math.min(Math.max(p.x, c.l), c.r) - p.x
    const dy = Math.min(Math.max(p.y, c.t), c.b) - p.y
    const len = Math.hypot(dx, dy)
    line.style.display = len > 14 ? 'block' : 'none'
    line.style.width = `${len}px`
    line.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`
  })
}

function paintActive() {
  markers.forEach(({ id, marker }) => {
    marker.getElement()?.querySelector('.tdt-tag')?.classList.toggle('is-active', id === props.activeId)
  })
  regions.forEach((region) => {
    region.polygon.setStyle(regionStyle(region))
    if (region.id === props.activeId) region.polygon.bringToFront()
  })
}

function resetView() {
  if (!map) return
  autoFit = true
  fitting = true
  map.invalidateSize({ animate: false })
  if (!markers.length) {
    map.setView(XINING_CENTER, DEFAULT_ZOOM, { animate: false })
  } else {
    // 只按标记点取景，湟中等大范围边界会把视野拉得过远
    const bounds = L.latLngBounds(markers.map((m) => m.latlng))
    const size = map.getSize()
    const compact = size.y < 420
    const side = Math.min(70, size.x * 0.12)
    map.fitBounds(bounds, {
      paddingTopLeft: [side, compact ? 34 : 56],
      paddingBottomRight: [side, compact ? 22 : 36],
      maxZoom: 13,
      animate: false
    })
  }
  fitting = false
  layoutLabels()
}

const stopAutoFit = () => {
  if (!fitting) autoFit = false
}

onMounted(() => {
  map = L.map(mapEl.value, {
    center: XINING_CENTER,
    zoom: DEFAULT_ZOOM,
    minZoom: 1,
    maxZoom: 20,
    zoomControl: false,
    zoomSnap: 0.25,
    attributionControl: true
  })
  map.attributionControl.setPrefix(false)
  L.control.zoom({ position: 'topright', zoomInTitle: '放大', zoomOutTitle: '缩小' }).addTo(map)
  L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(map)

  groups = {
    vec: createGroup('getVecBaseMap', 'getVecNote'),
    img: createGroup('getImgBaseMap', 'getImgNote')
  }
  groups[layerType.value].addTo(map)
  regionLayer = L.layerGroup().addTo(map)
  markerLayer = L.layerGroup().addTo(map)
  map.on('click', () => emit('close'))
  renderMarkers()
  map.on('dragstart zoomstart', stopAutoFit)
  map.on('moveend', layoutLabels)

  resizeObserver = new ResizeObserver(() => {
    if (!map) return
    if (autoFit && fitted) resetView()
    else {
      map.invalidateSize({ animate: false })
      layoutLabels()
    }
  })
  resizeObserver.observe(mapEl.value)
})

watch(() => props.districts, renderMarkers, { deep: true })
watch(() => props.activeId, paintActive)

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  map?.remove()
  map = null
})
</script>

<style lang="scss">
.tdt-map {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  isolation: isolate;
  z-index: 0;
}

.tdt-map__canvas {
  position: absolute;
  inset: 0;
}

.tdt-map .leaflet-container {
  background: #0b1c2c;
  font-family: inherit;
}

.tdt-map__switch {
  position: absolute;
  top: 10px;
  left: 10px;
  z-index: 1000;
  display: flex;
  gap: 4px;
  padding: 4px;
  border: 1px solid rgba(110, 180, 214, 0.4);
  border-radius: 4px;
  background: rgba(5, 20, 36, 0.9);
}

.tdt-map__switch button {
  padding: 4px 10px;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: #c5e4f4;
  font-size: 12px;
  line-height: 1.2;
}

.tdt-map__switch button:hover {
  color: #fff;
}

.tdt-map__switch button.is-active {
  background: #1c7fb8;
  color: #fff;
}

.tdt-map__hint {
  position: absolute;
  left: 50%;
  bottom: 14px;
  z-index: 1000;
  transform: translateX(-50%);
  padding: 6px 12px;
  border: 1px solid rgba(240, 209, 138, 0.5);
  background: rgba(5, 20, 36, 0.92);
  color: #f0d18a;
  font-size: 12px;
  white-space: nowrap;
  pointer-events: none;
}

.tdt-map .leaflet-bar {
  border-color: rgba(110, 180, 214, 0.4);
}

.tdt-map .leaflet-bar a {
  background: rgba(5, 20, 36, 0.9);
  color: #c5e4f4;
  border-bottom-color: rgba(110, 180, 214, 0.3);
}

.tdt-map .leaflet-bar a:hover {
  background: #123a58;
  color: #fff;
}

.tdt-map .leaflet-control-attribution {
  background: rgba(5, 20, 36, 0.75);
  color: #c5e4f4;
}

.tdt-map .leaflet-control-scale-line {
  background: rgba(5, 20, 36, 0.75);
  border-color: #c5e4f4;
  color: #e9f7ff;
}

.tdt-map .tdt-region {
  cursor: pointer;
  outline: none;
}

.tdt-map .tdt-marker {
  background: none;
  border: 0;
}

.tdt-map .tdt-tag {
  position: absolute;
  left: 0;
  top: -19px;
  z-index: 1;
  transform: translate(-50%, -50%);
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 2px 7px;
  border: 1px solid rgba(130, 214, 255, 0.6);
  border-radius: 3px;
  background: rgba(4, 21, 38, 0.92);
  box-shadow: 0 0 10px rgba(70, 200, 255, 0.4);
  color: #e9f7ff;
  font-size: 12px;
  line-height: 1.3;
  white-space: nowrap;
  cursor: pointer;
}

.tdt-map .tdt-tag b {
  color: #8ae7ff;
  font-size: 12px;
}

.tdt-map .tdt-tag.is-peak {
  border-color: rgba(240, 209, 138, 0.85);
}

.tdt-map .tdt-tag.is-peak b {
  color: #f0d18a;
}

.tdt-map .tdt-tag.is-active {
  border-color: #fff;
  background: rgba(18, 70, 110, 0.96);
}

.tdt-map .tdt-line {
  display: none;
  position: absolute;
  left: 0;
  top: 0;
  height: 1px;
  transform-origin: 0 0;
  background: rgba(180, 232, 255, 0.85);
  box-shadow: 0 0 2px rgba(0, 0, 0, 0.8);
  pointer-events: none;
}

.tdt-map .tdt-dot {
  position: absolute;
  left: -4px;
  top: -4px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #5fd4ff;
  box-shadow: 0 0 0 3px rgba(95, 212, 255, 0.3);
}

.tdt-map .tdt-dot.is-peak {
  background: #f0d18a;
  box-shadow: 0 0 0 3px rgba(240, 209, 138, 0.3);
}
</style>

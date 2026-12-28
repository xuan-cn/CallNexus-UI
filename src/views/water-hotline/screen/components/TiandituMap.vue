<template>
  <div class="tdt-map">
    <div ref="mapEl" class="tdt-map__canvas" />
    <div class="tdt-map__switch" role="group" aria-label="底图切换">
      <button type="button" :class="{ 'is-active': layerType === 'vec' }" @click="switchLayer('vec')">地形</button>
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
const layerType = ref('vec')
const tileFailed = ref(false)

let map
let groups
let markerLayer
let regionLayer
let resizeObserver
let fitted = false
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

function clipHalfPlane(poly, nx, ny, c) {
  const out = []
  for (let i = 0; i < poly.length; i += 1) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    const da = nx * a[0] + ny * a[1] - c
    const db = nx * b[0] + ny * b[1] - c
    if (da <= 0) out.push(a)
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
      const t = da / (da - db)
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
    }
  }
  return out
}

/** 片区没有现成边界，按各片区坐标划分出可点击的示意区域 */
function buildCells(spots) {
  if (!spots.length) return []
  const pts = spots.map(({ latlng }) => {
    const p = L.CRS.EPSG3857.project(L.latLng(latlng[0], latlng[1]))
    return [p.x, p.y]
  })
  const xs = pts.map((p) => p[0])
  const ys = pts.map((p) => p[1])
  const pad = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 8000) * 0.18
  const minX = Math.min(...xs) - pad
  const maxX = Math.max(...xs) + pad
  const minY = Math.min(...ys) - pad
  const maxY = Math.max(...ys) + pad
  const r = pad * 0.8
  const corners = [
    [maxX - r, maxY - r, 0],
    [minX + r, maxY - r, Math.PI / 2],
    [minX + r, minY + r, Math.PI],
    [maxX - r, minY + r, (Math.PI * 3) / 2]
  ]
  const frame = corners.flatMap(([cx, cy, start]) =>
    Array.from({ length: 7 }, (_, i) => {
      const a = start + (i / 6) * (Math.PI / 2)
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]
    })
  )
  return pts.map((p, i) => {
    let cell = frame
    pts.forEach((q, j) => {
      if (i === j || !cell.length) return
      const nx = q[0] - p[0]
      const ny = q[1] - p[1]
      const c = (nx * (p[0] + q[0]) + ny * (p[1] + q[1])) / 2
      cell = clipHalfPlane(cell, nx, ny, c)
    })
    return cell.map(([x, y]) => L.CRS.EPSG3857.unproject(L.point(x, y)))
  })
}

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
  const cells = buildCells(spots)
  spots.forEach(({ item }, index) => {
    if (cells[index].length < 3) return
    const region = {
      id: item.id,
      color: REGION_COLORS[index % REGION_COLORS.length],
      peak: maxTickets > 0 && (Number(item.tickets) || 0) === maxTickets
    }
    const polygon = L.polygon(cells[index], { ...regionStyle(region), bubblingMouseEvents: false, className: 'tdt-region' })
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
      html: `<div class="tdt-tag${peak ? ' is-peak' : ''}${item.id === props.activeId ? ' is-active' : ''}"><span>${escapeHtml(item.name)}</span><b>${tickets}件</b></div><i class="tdt-dot${peak ? ' is-peak' : ''}"></i>`
    })
    const marker = L.marker(latlng, { icon, keyboard: false, riseOnHover: true })
    marker.on('click', () => openAt(item, latlng))
    marker.on('mouseover', () => hoverAt(item, latlng))
    marker.on('mouseout', () => emit('leave'))
    marker.addTo(markerLayer)
    markers.push({ id: item.id, marker })
  })
  if (!fitted && list.length) {
    fitted = true
    resetView()
  }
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
  const list = Array.isArray(props.districts) ? props.districts : []
  if (!list.length) {
    map.setView(XINING_CENTER, DEFAULT_ZOOM)
    return
  }
  const bounds = L.latLngBounds(list.map((item, index) => coordOf(item, index, list.length)))
  regions.forEach((region) => bounds.extend(region.polygon.getBounds()))
  map.fitBounds(bounds, { paddingTopLeft: [16, 48], paddingBottomRight: [16, 24], maxZoom: 14 })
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

  resizeObserver = new ResizeObserver(() => map?.invalidateSize())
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
  bottom: 8px;
  transform: translateX(-50%);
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

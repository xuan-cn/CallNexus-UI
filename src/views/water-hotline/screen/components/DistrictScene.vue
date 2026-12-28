<template>
  <div class="district-scene" :class="{ 'is-map-bg': USE_DISTRICT_MAP_BG }">
    <TiandituMap
      v-if="USE_DISTRICT_MAP_BG"
      :districts="districts"
      :active-id="activeId"
      @select="(district, point) => emit('select', district, point)"
      @hover="emit('hover', $event)"
      @leave="emit('leave')"
      @close="emit('close')"
    />
    <div ref="host" class="district-scene__view" />
    <div ref="labelLayer" class="district-scene__labels" />
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import xiningGeo from '../data/xining-districts.json'
import TiandituMap from './TiandituMap.vue'

/** 使用天地图底图；改回 false 即恢复原来的三维背景 */
const USE_DISTRICT_MAP_BG = true
const MAP_BOUNDS = { west: 101.50, east: 101.92, south: 36.48, north: 36.76 }

const PEAK = '\u9ad8\u5cf0'
const ADMIN_NAMES = new Set(['城东区', '城中区', '城西区', '城北区', '湟中区'])
const FALLBACK_COORDS = {
  城东区: [36.584, 101.832],
  城西区: [36.632, 101.724],
  城北区: [36.678, 101.766],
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
  activeId: { type: String, default: '' },
  paused: { type: Boolean, default: false }
})

const emit = defineEmits(['select', 'hover', 'leave', 'close'])

const host = ref(null)
const labelLayer = ref(null)

let renderer
let scene
let camera
let controls
let frame
let resizeObserver
let group
let composer
const clock = new THREE.Clock()
const anchors = []
const meshes = []

function districtList() {
  return Array.isArray(props.districts) ? props.districts : []
}

function districtCoord(item, index, total) {
  const lat = Number(item.lat)
  const lng = Number(item.lng)
  if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng }
  const named = FALLBACK_COORDS[item.name]
  if (named) return { lat: named[0], lng: named[1] }
  const angle = (index / Math.max(total, 1)) * Math.PI * 2
  return { lat: 36.62 + Math.sin(angle) * 0.08, lng: 101.78 + Math.cos(angle) * 0.12 }
}

function ringsOf(feature) {
  const coords = feature?.geometry?.coordinates
  if (!Array.isArray(coords)) return []
  return coords.map((poly) => (Array.isArray(poly?.[0]?.[0]) ? poly[0] : poly)).filter((ring) => ring?.length >= 4)
}

function ringCentroid(ring) {
  let area = 0
  let cx = 0
  let cy = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const cross = ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1]
    area += cross
    cx += (ring[j][0] + ring[i][0]) * cross
    cy += (ring[j][1] + ring[i][1]) * cross
  }
  area *= 0.5
  if (Math.abs(area) < 1e-12) return ring[0]
  return [cx / (6 * area), cy / (6 * area)]
}

function pointInRing(lng, lat, ring) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const xi = ring[i][0]
    const yi = ring[i][1]
    const xj = ring[j][0]
    const yj = ring[j][1]
    const hit = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi || 1e-9) + xi
    if (hit) inside = !inside
  }
  return inside
}

function makeProjector(samples) {
  const lngs = samples.map((p) => p[0])
  const lats = samples.map((p) => p[1])
  const minLng = Math.min(...lngs)
  const maxLng = Math.max(...lngs)
  const minLat = Math.min(...lats)
  const maxLat = Math.max(...lats)
  const midLat = (minLat + maxLat) / 2
  const kx = Math.cos((midLat * Math.PI) / 180)
  const spanX = (maxLng - minLng) * kx || 1
  const spanZ = maxLat - minLat || 1
  const scale = 11.4 / Math.max(spanX, spanZ)
  const cx = (minLng + maxLng) / 2
  const cz = (minLat + maxLat) / 2
  return (lng, lat) => ({
    x: (lng - cx) * kx * scale,
    z: (lat - cz) * scale
  })
}

function frameSamples(spots) {
  const samples = []
  for (const feature of xiningGeo.features) {
    if (feature.properties.name === '湟中区') continue
    ringsOf(feature).forEach((ring) => ring.forEach((pt) => samples.push(pt)))
  }
  spots.forEach((item) => samples.push([item.lng, item.lat]))
  return samples.length ? samples : [[101.78, 36.62]]
}

function makeLabel(text, extraClass = '') {
  const label = document.createElement('button')
  label.type = 'button'
  label.className = `scene-tag${extraClass ? ` ${extraClass}` : ''}`
  label.innerHTML = text
  return label
}

function districtMainType(item) {
  const rows = [
    ['咨询', Number(item?.consult) || 0],
    ['报修', Number(item?.repair) || 0],
    ['反馈', Number(item?.feedback) || 0],
    ['投诉', Number(item?.complain) || 0]
  ].sort((a, b) => b[1] - a[1])
  return rows[0][1] ? rows[0][0] : '工单'
}

function districtFinishRate(item) {
  const tickets = Number(item?.tickets) || 0
  const finished = Number(item?.finished) || 0
  if (!tickets) return '0%'
  return `${Math.round((finished / tickets) * 100)}%`
}

function districtLabelHtml(item) {
  return `<span>${item.name}</span><b>${Number(item.tickets) || 0}件</b><em>${districtMainType(item)}</em><i>完成 ${districtFinishRate(item)}</i>`
}

function renderMapLabels() {
  if (!USE_DISTRICT_MAP_BG || !labelLayer.value) return
  const root = labelLayer.value.parentElement
  if (!root) return
  labelLayer.value.innerHTML = ''
  const width = root.clientWidth || 640
  const height = root.clientHeight || 360
  districtList().forEach((item) => {
    const named = FALLBACK_COORDS[item.name]
    const lat = Number(item.lat) || named?.[0] || 36.62
    const lng = Number(item.lng) || named?.[1] || 101.78
    const x = ((lng - MAP_BOUNDS.west) / (MAP_BOUNDS.east - MAP_BOUNDS.west)) * width
    const y = (1 - (lat - MAP_BOUNDS.south) / (MAP_BOUNDS.north - MAP_BOUNDS.south)) * height
    const label = makeLabel(districtLabelHtml(item), 'is-map-stat')
    label.style.left = `${Math.min(Math.max(x, 56), width - 56)}px`
    label.style.top = `${Math.min(Math.max(y, 42), height - 18)}px`
    label.classList.toggle('is-active', item.id === props.activeId)
    bindDistrictLabel(label, item, { userData: {} })
  })
}

function paintMesh(mesh, item) {
  if (!mesh?.material || !item) return
  const active = item.id === props.activeId
  const color = item.peak ? 0xd7b56a : active ? 0x7fe7ff : mesh.userData.baseColor || 0x2f8ec4
  const emissive = item.peak ? 0x8a6420 : 0x0c5278
  mesh.material.color.setHex(color)
  mesh.material.emissive.setHex(emissive)
  mesh.userData.baseGlow = active ? 0.72 : item.peak ? 0.55 : 0.28
  mesh.material.emissiveIntensity = mesh.userData.baseGlow
  const label = mesh.userData.label
  if (label) {
    label.classList.toggle('is-active', active)
    label.classList.toggle('is-peak', item.peak)
  }
}

function clearDistrictMeshes() {
  if (labelLayer.value) {
    labelLayer.value.innerHTML = ''
  }
  meshes.splice(0, meshes.length)
  anchors.splice(0, anchors.length)
  if (group) {
    scene?.remove(group)
    group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose()
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose())
        else obj.material.dispose()
      }
    })
    group = null
  }
}

function rebuildDistricts() {
  if (!scene) return
  clearDistrictMeshes()
  build()
}

function addOutline(ring, project, y, color) {
  const pts = ring.map((pt) => {
    const p = project(pt[0], pt[1])
    return new THREE.Vector3(p.x, y, -p.z)
  })
  const line = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.72 })
  )
  group.add(line)
}

function extrudeRing(ring, project, height) {
  const shape = new THREE.Shape()
  ring.forEach((pt, index) => {
    const p = project(pt[0], pt[1])
    if (index === 0) shape.moveTo(p.x, p.z)
    else shape.lineTo(p.x, p.z)
  })
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: false,
    curveSegments: 1
  })
  geometry.rotateX(-Math.PI / 2)
  return geometry
}

function terrainHeightAt(lng, lat, heights) {
  for (const feature of xiningGeo.features) {
    const name = feature.properties.name
    if (!ringsOf(feature).some((ring) => pointInRing(lng, lat, ring))) continue
    if (name === '湟中区') continue
    return heights[name] || 0.22
  }
  return 0.12
}

function bindDistrictLabel(label, item, mesh) {
  label.addEventListener('click', (event) => {
    event.stopPropagation()
    emit('select', item)
  })
  label.addEventListener('pointerenter', (event) => {
    emitHover(item, event)
  })
  label.addEventListener('pointermove', (event) => {
    emitHover(item, event)
  })
  label.addEventListener('pointerleave', () => {
    emit('leave')
  })
  labelLayer.value.appendChild(label)
  mesh.userData.label = label
}

function build() {
  const source = districtList()
  const maxInbound = Math.max(...source.map((d) => Number(d.inbound) || 0), 1)
  const maxTickets = Math.max(...source.map((d) => Number(d.tickets) || 0), 1)
  const spots = source.map((item, index) => {
    const coord = districtCoord(item, index, source.length)
    return {
      ...item,
      lat: coord.lat,
      lng: coord.lng,
      peak: maxTickets > 0 && Number(item.tickets) === maxTickets && Number(item.tickets) > 0
    }
  })
  const byName = new Map(spots.map((item) => [item.name, item]))
  const project = makeProjector(frameSamples(spots))
  const heights = {}

  group = new THREE.Group()
  scene.add(group)

  xiningGeo.features.forEach((feature) => {
    const name = feature.properties.name
    if (name === '湟中区') return
    const item = byName.get(name)
    const inbound = Number(item?.inbound) || 0
    const height = item ? 0.34 + (inbound / maxInbound) * 0.72 : name === '湟中区' ? 0.16 : 0.24
    heights[name] = height
    ringsOf(feature).forEach((ring) => {
      const geometry = extrudeRing(ring, project, height)
      const material = new THREE.MeshStandardMaterial({
        color: item ? 0x2f8ec4 : name === '湟中区' ? 0x12344c : 0x1b4d6c,
        emissive: item ? 0x0c5278 : 0x082033,
        metalness: 0.28,
        roughness: 0.46,
        transparent: !item,
        opacity: item ? 1 : 0.92
      })
      const mesh = new THREE.Mesh(geometry, material)
      mesh.userData.baseColor = item ? 0x2f8ec4 : name === '湟中区' ? 0x12344c : 0x1b4d6c
      group.add(mesh)
      addOutline(ring, project, height + 0.01, item?.peak ? 0xd4b878 : 0x7ec8e4)

      if (item) {
        mesh.userData.item = item
        meshes.push(mesh)
        const center = ringCentroid(ring)
        const p = project(center[0], center[1])
        const anchor = new THREE.Object3D()
        anchor.position.set(p.x, height + 0.12, -p.z)
        group.add(anchor)
        anchors.push(anchor)
        const label = makeLabel(districtLabelHtml(item), 'is-map-stat')
        bindDistrictLabel(label, item, mesh)
        anchor.userData.label = label
        paintMesh(mesh, item)
      } else if (ADMIN_NAMES.has(name) && name !== '湟中区') {
        const center = ringCentroid(ring)
        if (center) {
          const p = project(center[0], center[1])
          const anchor = new THREE.Object3D()
          anchor.position.set(p.x, height + 0.1, -p.z)
          group.add(anchor)
          anchors.push(anchor)
          const label = makeLabel(`<span>${name}</span>`, 'is-map')
          labelLayer.value.appendChild(label)
          anchor.userData.label = label
        }
      }
    })
  })

  spots
    .filter((item) => !ADMIN_NAMES.has(item.name) || !xiningGeo.features.some((feature) => feature.properties.name === item.name))
    .forEach((item) => {
      const p = project(item.lng, item.lat)
      const ground = terrainHeightAt(item.lng, item.lat, heights)
      const height = 0.16 + ((Number(item.inbound) || 0) / maxInbound) * 0.42
      const geometry = new THREE.CylinderGeometry(0.34, 0.4, height, 6)
      geometry.translate(0, height / 2, 0)
      const mesh = new THREE.Mesh(
        geometry,
        new THREE.MeshStandardMaterial({
          color: 0x3aa6cc,
          emissive: 0x0c5278,
          metalness: 0.32,
          roughness: 0.38
        })
      )
      mesh.position.set(p.x, ground + 0.02, -p.z)
      mesh.userData.item = item
      mesh.userData.baseColor = 0x3aa6cc
      group.add(mesh)
      meshes.push(mesh)

      const cap = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(
          Array.from({ length: 6 }, (_, i) => {
            const a = (Math.PI / 3) * i + Math.PI / 6
            return new THREE.Vector3(Math.cos(a) * 0.34, height + 0.01, Math.sin(a) * 0.34)
          })
        ),
        new THREE.LineBasicMaterial({ color: item.peak ? 0xd4b878 : 0x8ad8f0, transparent: true, opacity: 0.8 })
      )
      cap.position.copy(mesh.position)
      group.add(cap)

      const anchor = new THREE.Object3D()
      anchor.position.set(p.x, ground + height + 0.16, -p.z)
      group.add(anchor)
      anchors.push(anchor)
      const label = makeLabel(districtLabelHtml(item), 'is-map-stat')
      bindDistrictLabel(label, item, mesh)
      anchor.userData.label = label
      paintMesh(mesh, item)
    })
}

function emitHover(item, event) {
  const mesh = meshes.find((entry) => entry.userData.item?.id === item.id)
  const label = mesh?.userData.label
  const rect = host.value?.getBoundingClientRect()
  const x = label ? Number.parseFloat(label.style.left) : rect ? event.clientX - rect.left : 0
  const y = label ? Number.parseFloat(label.style.top) : rect ? event.clientY - rect.top : 0
  emit('hover', {
    district: item,
    x: Number.isFinite(x) ? x : 0,
    y: Number.isFinite(y) ? y : 0
  })
}

function mount() {
  if (USE_DISTRICT_MAP_BG) {
    if (labelLayer.value) labelLayer.value.innerHTML = ''
    return
  }
  const el = host.value
  const width = el.clientWidth || 640
  const height = el.clientHeight || 360

  scene = new THREE.Scene()
  scene.fog = new THREE.Fog(0x061828, 14, 38)

  camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 100)
  camera.position.set(4.8, 7.2, 8.4)

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.setSize(width, height)
  renderer.setClearColor(0x000000, 0)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.94
  el.appendChild(renderer.domElement)

  composer = new EffectComposer(renderer)
  composer.addPass(new RenderPass(scene, camera))
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(width, height), 0.28, 0.5, 0.2))
  composer.addPass(new OutputPass())

  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.enableRotate = true
  controls.autoRotate = !props.paused
  controls.autoRotateSpeed = 0.42
  controls.target.set(0, 0.2, 0)
  controls.maxPolarAngle = Math.PI / 2.15
  controls.minDistance = 5.2
  controls.maxDistance = 18

  scene.add(new THREE.AmbientLight(0x6fa8c8, 0.42))
  const key = new THREE.DirectionalLight(0xb8d8ef, 0.92)
  key.position.set(6, 12, 4)
  scene.add(key)
  const rim = new THREE.PointLight(0x2a8fc4, 3.2, 30)
  rim.position.set(-5, 4, -3)
  scene.add(rim)

  if (!USE_DISTRICT_MAP_BG) {
    const grid = new THREE.GridHelper(22, 36, 0x2a6f94, 0x12344c)
    grid.position.y = 0.01
    scene.add(grid)

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(11.2, 64),
      new THREE.MeshBasicMaterial({ color: 0x0a2438, transparent: true, opacity: 0.7 })
    )
    floor.rotation.x = -Math.PI / 2
    scene.add(floor)
  }

  build()

  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()
  let downX = 0
  let downY = 0

  function hitDistrict(event) {
    const rect = renderer.domElement.getBoundingClientRect()
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(pointer, camera)
    const hit = raycaster.intersectObjects(meshes, false)[0]
    return hit ? hit.object.userData.item : null
  }

  function pick(event) {
    const item = hitDistrict(event)
    if (item) {
      emit('select', item)
      emitHover(item, event)
    }
  }

  renderer.domElement.addEventListener('pointerdown', (event) => {
    downX = event.clientX
    downY = event.clientY
  })
  renderer.domElement.addEventListener('pointerup', (event) => {
    const moved = Math.hypot(event.clientX - downX, event.clientY - downY)
    if (moved < 6) pick(event)
  })
  renderer.domElement.addEventListener('pointermove', (event) => {
    const item = hitDistrict(event)
    renderer.domElement.style.cursor = item ? 'pointer' : 'grab'
    if (item) emitHover(item, event)
    else emit('leave')
  })
  renderer.domElement.addEventListener('pointerleave', () => {
    emit('leave')
  })

  const scratch = new THREE.Vector3()
  function placeLabels() {
    const widthNow = el.clientWidth
    const heightNow = el.clientHeight
    anchors.forEach((anchor) => {
      const label = anchor.userData.label
      if (!label) return
      scratch.setFromMatrixPosition(anchor.matrixWorld).project(camera)
      const visible = scratch.z < 1
      label.style.display = visible ? 'flex' : 'none'
      if (!visible) return
      const half = (label.offsetWidth || 78) / 2
      const tagH = label.offsetHeight || 24
      const x = Math.min(Math.max((scratch.x * 0.5 + 0.5) * widthNow, half + 16), widthNow - half - 16)
      const y = Math.min(Math.max((-scratch.y * 0.5 + 0.5) * heightNow, tagH + 18), heightNow - 12)
      label.style.left = `${x}px`
      label.style.top = `${y}px`
    })
  }

  function animate() {
    frame = requestAnimationFrame(animate)
    const t = clock.getElapsedTime()
    meshes.forEach((mesh) => {
      const item = mesh.userData.item
      if (!item) return
      const pulse = item.peak || item.id === props.activeId ? Math.sin(t * 2.8) * 0.28 : 0
      mesh.material.emissiveIntensity = (mesh.userData.baseGlow || 0.5) + pulse
    })
    controls.autoRotate = !props.paused
    controls.update()
    placeLabels()
    composer.render()
  }
  animate()

  resizeObserver = new ResizeObserver(() => {
    const w = el.clientWidth
    const h = el.clientHeight
    if (!w || !h) return
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setSize(w, h)
    composer.setSize(w, h)
  })
  resizeObserver.observe(el)
}

watch(
  () => props.activeId,
  () => {
    if (USE_DISTRICT_MAP_BG) return
    meshes.forEach((mesh) => paintMesh(mesh, mesh.userData.item))
  }
)

watch(
  () => props.districts,
  () => {
    if (USE_DISTRICT_MAP_BG) return
    rebuildDistricts()
  },
  { deep: true }
)

onMounted(mount)

onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  resizeObserver?.disconnect()
  controls?.dispose()
  scene?.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose()
    if (obj.material) {
      const list = Array.isArray(obj.material) ? obj.material : [obj.material]
      list.forEach((mat) => mat.dispose())
    }
  })
  renderer?.dispose()
  if (renderer?.domElement?.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement)
})
</script>

<style lang="scss">
.district-scene {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  background:
    radial-gradient(ellipse 70% 55% at 50% 62%, rgba(40, 130, 190, 0.38), transparent 62%),
    radial-gradient(ellipse 40% 28% at 50% 20%, rgba(90, 200, 255, 0.12), transparent 70%),
    linear-gradient(180deg, rgba(10, 36, 64, 0.35), rgba(4, 14, 28, 0.55));
}

.district-scene.is-map-bg {
  background: #0b1c2c;
}

.district-scene.is-map-bg .district-scene__view,
.district-scene.is-map-bg .district-scene__labels {
  display: none;
}

.district-scene__view,
.district-scene__view canvas {
  position: relative;
  z-index: 0;
  width: 100%;
  height: 100%;
  display: block;
}

.district-scene__labels {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.district-scene .scene-tag {
  position: absolute;
  z-index: 2;
  transform: translate(-50%, -110%);
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 3px 8px;
  border: 1px solid rgba(130, 214, 255, 0.55);
  border-radius: 3px;
  background: #041526;
  box-shadow: 0 0 14px rgba(70, 200, 255, 0.45);
  color: #e9f7ff;
  white-space: nowrap;
  pointer-events: auto;
  cursor: pointer;
}

.district-scene .scene-tag b {
  color: #8ae7ff;
  font-size: 13px;
}

.district-scene .scene-tag i {
  font-style: normal;
  font-size: 10px;
  color: #f0d18a;
}

.district-scene .scene-tag.is-peak {
  border-color: rgba(240, 209, 138, 0.75);
}

.district-scene .scene-tag.is-peak b {
  color: #f0d18a;
}

.district-scene .scene-tag.is-active {
  border-color: #fff;
  background: rgba(8, 36, 64, 0.92);
}

.district-scene .scene-tag.is-map {
  pointer-events: none;
  opacity: 0.92;
  border-color: rgba(130, 214, 255, 0.4);
  box-shadow: none;
  background: #041526;
}

.district-scene .scene-tag.is-map-stat {
  flex-direction: column;
  align-items: flex-start;
  gap: 1px;
  min-width: 78px;
  line-height: 1.2;
}

.district-scene .scene-tag.is-map-stat em {
  font-style: normal;
  font-size: 11px;
  color: #9ec8de;
}
</style>

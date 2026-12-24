<template>
  <div class="district-scene">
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

const PEAK = '\u9ad8\u5cf0'

const props = defineProps({
  districts: { type: Array, default: () => [] },
  activeId: { type: String, default: '' }
})

const emit = defineEmits(['select'])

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
let points
const clock = new THREE.Clock()
const anchors = []
const meshes = []
const rings = []

function layoutSpots() {
  const spots = props.districts.filter((d) => Number.isFinite(d.lat) && Number.isFinite(d.lng))
  const lngs = spots.map((d) => d.lng)
  const lats = spots.map((d) => d.lat)
  const minLng = Math.min(...lngs)
  const maxLng = Math.max(...lngs)
  const minLat = Math.min(...lats)
  const maxLat = Math.max(...lats)
  const spanLng = maxLng - minLng || 1
  const spanLat = maxLat - minLat || 1
  const maxInbound = Math.max(...spots.map((d) => d.inbound || 0), 1)
  const maxTickets = Math.max(...spots.map((d) => d.tickets || 0), 1)
  return spots.map((d) => ({
    ...d,
    x: ((d.lng - minLng) / spanLng - 0.5) * 11.6,
  const source = Array.isArray(props.districts) ? props.districts : []
  const spots = source.map((d, index) => {
    const lat = Number(d.lat)
    const lng = Number(d.lng)
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      return { ...d, lat, lng }
    }
    const named = FALLBACK_COORDS[d.name]
    if (named) return { ...d, lat: named[0], lng: named[1] }
    const angle = (index / Math.max(source.length, 1)) * Math.PI * 2
    return { ...d, lat: 36.62 + Math.sin(angle) * 0.08, lng: 101.78 + Math.cos(angle) * 0.12 }
  })
  if (!spots.length) return []
  const lngs = spots.map((d) => d.lng)
  const lats = spots.map((d) => d.lat)
  const minLng = Math.min(...lngs)
  const maxLng = Math.max(...lngs)
  const minLat = Math.min(...lats)
  const maxLat = Math.max(...lats)
  const spanLng = maxLng - minLng || 1
  const spanLat = maxLat - minLat || 1
  const maxInbound = Math.max(...spots.map((d) => Number(d.inbound) || 0), 1)
  const maxTickets = Math.max(...spots.map((d) => Number(d.tickets) || 0), 1)
  const placed = spots.map((d) => ({
    ...d,
    x: ((d.lng - minLng) / spanLng - 0.5) * 11.6,
    z: ((maxLat - d.lat) / spanLat - 0.5) * 8.2,
    h: 0.72 + ((Number(d.inbound) || 0) / maxInbound) * 3.2,
    peak: maxTickets > 0 && Number(d.tickets) === maxTickets && Number(d.tickets) > 0
  }))
  const seen = new Map()
  placed.forEach((item) => {
    const key = `${item.x.toFixed(2)}:${item.z.toFixed(2)}`
    const n = seen.get(key) || 0
    seen.set(key, n + 1)
    if (n > 0) {
      item.x += Math.cos(n * 1.7) * 0.7
      item.z += Math.sin(n * 1.7) * 0.7
    }
  })
  return placed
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

function build() {
  const spots = layoutSpots()
  group = new THREE.Group()
  scene.add(group)

  spots.forEach((item) => {
    const geo = new THREE.BoxGeometry(0.62, item.h, 0.62)
    geo.translate(0, item.h / 2, 0)
    const mat = new THREE.MeshStandardMaterial({
      color: 0x2f8ec4,
      emissive: 0x0c5278,
      metalness: 0.42,
      roughness: 0.32
    })
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.set(item.x, 0, item.z)
    mesh.userData.item = item
    group.add(mesh)
    meshes.push(mesh)

    const edge = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(0.62, item.h, 0.62)),
      new THREE.LineBasicMaterial({ color: item.peak ? 0xd4b878 : 0x6ab8d4, transparent: true, opacity: 0.38 })
    )
    edge.position.set(item.x, item.h / 2, item.z)
    group.add(edge)

    const beamGeo = new THREE.CylinderGeometry(0.04, 0.16, item.h, 10, 1, true)
    beamGeo.translate(0, item.h / 2, 0)
    const beam = new THREE.Mesh(
      beamGeo,
      new THREE.MeshBasicMaterial({
        color: item.peak ? 0xd4b878 : 0x4ea8c8,
        transparent: true,
        opacity: 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    )
    beam.position.set(item.x, 0, item.z)
    group.add(beam)

    const anchor = new THREE.Object3D()
    anchor.position.set(item.x, item.h + 0.08, item.z)
    group.add(anchor)
    anchors.push(anchor)

    const label = document.createElement('button')
    label.type = 'button'
    label.className = 'scene-tag'
    label.innerHTML = `<span>${item.name}</span><b>${item.inbound}</b>${item.peak ? `<i>${PEAK}</i>` : ''}`
    label.addEventListener('click', (event) => {
      event.stopPropagation()
      emit('select', item)
    })
    labelLayer.value.appendChild(label)
    mesh.userData.label = label
    anchor.userData.label = label
    paintMesh(mesh, item)
  })
}

function mount() {
  const el = host.value
  const width = el.clientWidth || 640
  const height = el.clientHeight || 360

  scene = new THREE.Scene()
      emitHover(item, event)
  scene.fog = new THREE.Fog(0x061828, 16, 42)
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
  const el = host.value
  const width = el.clientWidth || 640
  const height = el.clientHeight || 360

  scene = new THREE.Scene()
  scene.fog = new THREE.Fog(0x061828, 16, 42)

  camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 100)
  // 拉近、略俯视，让平台占满中间舞台
  camera.position.set(5.4, 4.6, 5.8)

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.setSize(width, height)
  renderer.setClearColor(0x000000, 0)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.92
  el.appendChild(renderer.domElement)

  composer = new EffectComposer(renderer)
  composer.addPass(new RenderPass(scene, camera))
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(width, height), 0.34, 0.55, 0.22))
  composer.addPass(new OutputPass())

  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.autoRotate = !props.paused
  controls.autoRotateSpeed = 0.55
  controls.target.set(0, 0.55, 0)
  controls.maxPolarAngle = Math.PI / 2.05
  controls.minDistance = 3.6
  controls.maxDistance = 14

  scene.add(new THREE.AmbientLight(0x6fa8c8, 0.38))
  const key = new THREE.DirectionalLight(0xb8d8ef, 0.85)
  key.position.set(6, 10, 4)
  scene.add(key)
  const rim = new THREE.PointLight(0x2a8fc4, 3.6, 28)
  rim.position.set(-4, 3, -3)
  scene.add(rim)

  const grid = new THREE.GridHelper(16, 32, 0x2a6f94, 0x12344c)
  grid.position.y = 0.01
  scene.add(grid)

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(8.4, 64),
    new THREE.MeshBasicMaterial({ color: 0x0a2438, transparent: true, opacity: 0.72 })
  )
  floor.rotation.x = -Math.PI / 2
  scene.add(floor)

  ;[7.2, 4.6].forEach((radius, index) => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.96, 1, 96),
      new THREE.MeshBasicMaterial({
        color: index === 0 ? 0x4eb8d8 : 0x2d6f96,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    )
    ring.rotation.x = -Math.PI / 2
    ring.position.y = 0.04
    ring.userData.offset = index * 0.48
    scene.add(ring)
    rings.push(ring)
  })

  const count = 70
  const positions = new Float32Array(count * 3)
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * 14
    positions[i * 3 + 1] = Math.random() * 3.6
    positions[i * 3 + 2] = (Math.random() - 0.5) * 10
  }
  const pointGeo = new THREE.BufferGeometry()
  pointGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  points = new THREE.Points(
    pointGeo,
    new THREE.PointsMaterial({
      color: 0x7ebfd8,
      size: 0.045,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  )
  scene.add(points)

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
    const placed = []
    anchors.forEach((anchor) => {
      const label = anchor.userData.label
      if (!label) return
      scratch.setFromMatrixPosition(anchor.matrixWorld).project(camera)
      const visible = scratch.z < 1
      label.style.display = visible ? 'flex' : 'none'
      if (!visible) return
      placed.push({
        label,
        x: (scratch.x * 0.5 + 0.5) * widthNow,
        y: (-scratch.y * 0.5 + 0.5) * heightNow,
        w: label.offsetWidth || 78,
        h: label.offsetHeight || 24
      })
    })
    for (let pass = 0; pass < 6; pass += 1) {
      for (let i = 0; i < placed.length; i += 1) {
        for (let j = i + 1; j < placed.length; j += 1) {
          const a = placed[i]
          const b = placed[j]
          const dx = b.x - a.x
          const dy = b.y - a.y
          const overlapX = (a.w + b.w) / 2 + 6 - Math.abs(dx)
          const overlapY = (a.h + b.h) / 2 + 4 - Math.abs(dy)
          if (overlapX <= 0 || overlapY <= 0) continue
          if (overlapX < overlapY) {
            const push = overlapX / 2 + 0.5
            const dir = dx === 0 ? (i % 2 === 0 ? 1 : -1) : Math.sign(dx)
            a.x -= dir * push
            b.x += dir * push
          } else {
            const push = overlapY / 2 + 0.5
            const dir = dy === 0 ? (i % 2 === 0 ? 1 : -1) : Math.sign(dy)
            a.y -= dir * push
            b.y += dir * push
          }
        }
      }
    }
    placed.forEach((item) => {
      const half = item.w / 2
      item.x = Math.min(Math.max(item.x, half + 4), widthNow - half - 4)
      item.y = Math.min(Math.max(item.y, item.h + 4), heightNow - 4)
      item.label.style.left = `${item.x}px`
      item.label.style.top = `${item.y}px`
    })
  }

  function animate() {
    frame = requestAnimationFrame(animate)
    const t = clock.getElapsedTime()
    meshes.forEach((mesh) => {
      const item = mesh.userData.item
      const pulse = item.peak || item.id === props.activeId ? Math.sin(t * 2.8) * 0.32 : 0
      mesh.material.emissiveIntensity = (mesh.userData.baseGlow || 0.5) + pulse
    })
    rings.forEach((ring, index) => {
      const p = (t * (0.18 + index * 0.05) + ring.userData.offset) % 1
      const scale = 0.6 + p * 7.4
      ring.scale.set(scale, scale, scale)
      ring.material.opacity = 0.5 * (1 - p)
    })
    if (points) {
      const attr = points.geometry.attributes.position
      for (let i = 0; i < attr.count; i += 1) {
        let y = attr.getY(i) + 0.007
        if (y > 3.3) y = 0
        attr.setY(i, y)
      }
      attr.needsUpdate = true
    }
    controls.autoRotate = !props.paused
  })
  resizeObserver.observe(el)
}

watch(
  () => props.activeId,
  () => {
    meshes.forEach((mesh) => paintMesh(mesh, mesh.userData.item))
  }
)

watch(
  () => props.districts,
  () => {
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

.district-scene__view,
.district-scene__view canvas {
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
  background: rgba(4, 18, 38, 0.78);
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
</style>

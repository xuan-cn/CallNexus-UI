<script setup>
import { ref, onMounted, onUnmounted } from 'vue'

const display = ref('')

function pad(n) {
  return String(n).padStart(2, '0')
}

function tick() {
  const d = new Date()
  display.value = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

let timer
onMounted(() => {
  tick()
  timer = setInterval(tick, 1000)
})
onUnmounted(() => clearInterval(timer))
</script>

<template>
  <time class="live-clock" :datetime="display">{{ display }}</time>
</template>

<style scoped>
.live-clock {
  font-family: var(--font-num);
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  color: #7ea3bd;
  letter-spacing: 0.04em;
}
</style>

<script setup>
defineProps({
  title: { type: String, default: '' }
})
</script>

<template>
  <section class="panel-card">
    <header v-if="title || $slots.title" class="panel-card__head">
      <slot name="title">
        <h3 class="panel-card__title">
          <span class="panel-card__mark" />
          <span class="panel-card__text">{{ title }}</span>
          <span class="panel-card__line" />
        </h3>
      </slot>
    </header>
    <div class="panel-card__body">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.panel-card {
  position: relative;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: #f5f9fc;
  background:
    linear-gradient(165deg, rgba(20, 68, 108, 0.58) 0%, rgba(8, 28, 52, 0.5) 42%, rgba(4, 14, 30, 0.72) 100%);
  border: 1px solid rgba(110, 190, 230, 0.28);
  box-shadow:
    inset 0 1px 0 rgba(214, 236, 255, 0.16),
    inset 0 0 20px rgba(20, 90, 150, 0.12);
  transition: border-color 0.2s ease;
}

.panel-card:hover {
  border-color: rgba(140, 210, 245, 0.42);
}

.panel-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 14%;
  right: 14%;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(185, 243, 255, 0.75), transparent);
  opacity: 0.7;
  z-index: 4;
}

.panel-card.grow {
  flex: 1 1 0;
}

.panel-card__head {
  padding: clamp(8px, 1.1vh, 11px) 14px 0;
  flex-shrink: 0;
}

.panel-card__title {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.panel-card__mark {
  width: 7px;
  height: 7px;
  border-radius: 1px;
  background: linear-gradient(135deg, #f0d7a2, #c9a15b);
  box-shadow: 0 0 8px rgba(228, 194, 122, 0.45);
  flex-shrink: 0;
  transform: rotate(45deg);
}

.panel-card__text {
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.14em;
  color: #f5f9fc;
  white-space: nowrap;
}

.panel-card__line {
  flex: 1;
  height: 1px;
  margin-left: 4px;
  background: linear-gradient(90deg, rgba(62, 200, 255, 0.35), transparent 90%);
  min-width: 24px;
}

.panel-card__body {
  flex: 1;
  min-height: 0;
  padding: 10px 14px 12px;
}
</style>

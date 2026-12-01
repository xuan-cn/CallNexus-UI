<script setup>
defineProps({
  title: { type: String, default: '' }
})
</script>

<template>
  <section class="panel-card">
    <i class="frame frame-tl" aria-hidden="true" />
    <i class="frame frame-tr" aria-hidden="true" />
    <i class="frame frame-bl" aria-hidden="true" />
    <i class="frame frame-br" aria-hidden="true" />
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
  border: 1px solid rgba(120, 214, 255, 0.38);
  box-shadow:
    inset 0 1px 0 rgba(214, 236, 255, 0.28),
    inset 0 0 28px rgba(20, 90, 150, 0.18),
    0 0 22px rgba(30, 140, 210, 0.18);
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.panel-card:hover {
  border-color: rgba(150, 230, 255, 0.55);
  box-shadow:
    inset 0 1px 0 rgba(214, 236, 255, 0.35),
    inset 0 0 28px rgba(20, 90, 150, 0.22),
    0 0 28px rgba(40, 160, 230, 0.22);
}

.panel-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 10%;
  right: 10%;
  height: 1px;
  background: linear-gradient(90deg, transparent, #b9f3ff, transparent);
  box-shadow: 0 0 14px rgba(90, 210, 255, 0.85);
  z-index: 4;
}

.panel-card.grow {
  flex: 1 1 0;
}

.frame {
  position: absolute;
  width: 16px;
  height: 16px;
  pointer-events: none;
  z-index: 3;
}

.frame::before,
.frame::after {
  content: '';
  position: absolute;
  background: #9adfff;
}

.frame::before { height: 1px; width: 16px; }
.frame::after { width: 1px; height: 16px; }

.frame-tl { top: 0; left: 0; }
.frame-tl::before { top: 0; left: 0; }
.frame-tl::after { top: 0; left: 0; }

.frame-tr { top: 0; right: 0; }
.frame-tr::before { top: 0; right: 0; }
.frame-tr::after { top: 0; right: 0; }

.frame-bl { bottom: 0; left: 0; }
.frame-bl::before { bottom: 0; left: 0; }
.frame-bl::after { bottom: 0; left: 0; }

.frame-br { bottom: 0; right: 0; }
.frame-br::before { bottom: 0; right: 0; }
.frame-br::after { bottom: 0; right: 0; }

.panel-card__head {
  padding: 11px 14px 0;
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

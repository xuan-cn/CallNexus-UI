<template>
  <div ref="cover" class="workspace-cover" :class="[workspacePhase, { entering: fromLogin }]">
    <div class="workspace-group">
      <div class="destination">
        <div ref="orb" class="traveller">
          <VoiceOrb v-if="hasWebGL" :loading="active" @unavailable="hasWebGL = false" />
          <svg v-else class="fallback" viewBox="0 0 40 40" aria-hidden="true">
            <rect width="40" height="40" rx="12" fill="#2764ed" />
            <path d="M8 18v5m6-11v16m6-21v26m6-19v12m6-9v6" stroke="white" stroke-width="3" stroke-linecap="round" />
          </svg>
        </div>
      </div>
      <div v-if="active" class="details">
        <div class="wordmark">CallNexus</div>
        <div class="status" role="status">{{ t(failed ? 'workspace.failed' : 'workspace.preparing') }}</div>
        <button v-if="failed" class="reload" type="button" @click="reload">{{ t('workspace.reload') }}</button>
        <div v-else class="track" aria-hidden="true"></div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch, watchPostEffect } from 'vue';
import { useI18n } from 'vue-i18n';
import VoiceOrb from './views/VoiceOrb.vue';
import { orbAnchor, workspacePhase } from './workspaceTransition';

const { t } = useI18n();
const cover = ref<HTMLElement>();
const orb = ref<HTMLElement>();
const active = computed(() => workspacePhase.value !== 'idle');
const failed = computed(() => workspacePhase.value === 'error');
const hasWebGL = ref(true);
const fromLogin = ref(false);
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const reload = () => window.location.reload();
let origin: DOMRect | undefined;
let movement: Animation | undefined;
let exit: Animation | undefined;

// Mirror the login placeholder only while idle. No per-frame measurements.
watchPostEffect((cleanup) => {
  const anchor = orbAnchor.value;
  const el = orb.value;
  if (!anchor || !el || active.value) return;
  const place = () => {
    const { left, top, width } = anchor.getBoundingClientRect();
    Object.assign(el.style, { left: left + 'px', top: top + 'px', width: width + 'px', visibility: width ? 'visible' : 'hidden' });
  };
  place();
  const observer = new ResizeObserver(place);
  observer.observe(anchor);
  const layout = anchor.closest('main');
  if (layout) observer.observe(layout);
  window.addEventListener('resize', place);
  window.addEventListener('scroll', place, true);
  cleanup(() => {
    observer.disconnect();
    window.removeEventListener('resize', place);
    window.removeEventListener('scroll', place, true);
    el.removeAttribute('style');
  });
});

watch(workspacePhase, (phase) => {
  if (phase !== 'loading') return;
  exit?.cancel();
  origin = orbAnchor.value?.getBoundingClientRect();
  fromLogin.value = !!origin;
});

// FLIP only the outer element. The canvas and its own breathing transform never move in the DOM.
watch(
  workspacePhase,
  (phase) => {
    if (phase === 'loading' && origin && orb.value) {
      const el = orb.value;
      el.removeAttribute('style');
      const end = el.getBoundingClientRect();
      if (!el.animate || !end.width) return;
      if (!origin.width || reduced.matches) {
        movement = el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
      } else {
        const x = origin.left - end.left + (origin.width - end.width) / 2;
        const y = origin.top - end.top + (origin.height - end.height) / 2;
        movement = el.animate([{ transform: `translate(${x}px, ${y}px) scale(${origin.width / end.width})` }, { transform: 'none' }], {
          duration: 480,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
        });
      }
    }
    if (phase !== 'leaving') return;
    const finish = () => {
      if (workspacePhase.value === 'leaving') workspacePhase.value = 'idle';
    };
    if (!cover.value?.animate) return finish();
    exit = cover.value.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: reduced.matches ? 120 : 220,
      easing: 'ease-out',
      fill: 'forwards'
    });
    exit.onfinish = finish;
  },
  { flush: 'post' }
);

onBeforeUnmount(() => {
  movement?.cancel();
  exit?.cancel();
});
</script>

<style scoped lang="scss">
.workspace-cover {
  position: fixed;
  inset: 0;
  z-index: 1900;
  overflow: hidden;
  font:
    14px/1.4 Inter,
    'Segoe UI',
    'PingFang SC',
    'Microsoft YaHei',
    sans-serif;
  &::before {
    content: '';
    position: absolute;
    inset: 0;
    background: radial-gradient(ellipse at 50% 47%, #f0f6ff, #f7f9ff 55%, #fff);
  }
  &.idle {
    pointer-events: none;
    z-index: 1;
    &::before {
      opacity: 0;
    }
    .workspace-group {
      position: static;
      transform: none;
    }
    .traveller {
      position: fixed;
      visibility: hidden;
    }
  }
  &.entering::before {
    animation: reveal 200ms ease-out both;
  }
  &.entering .details {
    animation: rise 220ms 280ms ease-out both;
  }
  &.entering.leaving .details {
    animation-play-state: paused;
  }
  &.leaving {
    pointer-events: none;
  }
}
.workspace-group {
  position: absolute;
  top: 47%;
  left: 50%;
  width: min(100%, 420px);
  transform: translate(-50%, -50%);
  text-align: center;
}
.destination {
  width: 128px;
  aspect-ratio: 1;
  margin: auto;
}
.traveller {
  position: relative;
  isolation: isolate;
  width: 100%;
  aspect-ratio: 1;
  transform-origin: center;
  &::before {
    content: '';
    position: absolute;
    inset: -40%;
    z-index: -1;
    background: radial-gradient(closest-side, #94cdff52, transparent);
    pointer-events: none;
  }
  .voice-orb {
    width: 100%;
  }
}
.fallback {
  position: absolute;
  inset: 0;
  margin: auto;
  width: 54%;
}
.wordmark {
  margin-top: 24px;
  font-size: 26px;
  font-weight: 600;
  color: #172b4d;
  letter-spacing: 0.3px;
}
.status {
  margin-top: 10px;
  min-height: 22px;
  line-height: 22px;
  color: #718096;
}
.track {
  margin: 24px auto 0;
  width: 200px;
  height: 3px;
  border-radius: 999px;
  overflow: hidden;
  background: #e3ebf8;
  &::after {
    content: '';
    display: block;
    width: 40%;
    height: 100%;
    border-radius: inherit;
    background: #2563eb;
    animation: travel 1.8s ease-in-out infinite;
  }
}
.reload {
  margin-top: 18px;
  border: none;
  background: none;
  font: inherit;
  color: #2563eb;
  cursor: pointer;
}
@keyframes reveal {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}
@keyframes travel {
  from {
    transform: translateX(-100%);
  }
  to {
    transform: translateX(250%);
  }
}
@media (max-width: 767px) {
  .destination {
    width: 104px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .workspace-cover.entering .details {
    animation: reveal 160ms ease-out both;
  }
  .track::after {
    animation: none;
    margin: auto;
  }
}
</style>

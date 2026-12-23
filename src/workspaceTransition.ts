import { nextTick, ref, shallowRef } from 'vue';

// The login route owns only the placeholder. The renderer lives above router-view.
export const orbAnchor = shallowRef<HTMLElement | null>(null);
export const workspacePhase = ref<'idle' | 'loading' | 'error' | 'leaving'>('idle');

export function beginWorkspace() {
  if (workspacePhase.value !== 'loading') workspacePhase.value = 'loading';
}

export function failWorkspace() {
  if (workspacePhase.value === 'loading') workspacePhase.value = 'error';
}

export async function finishWorkspace() {
  // Vue Router has committed the destination. Wait for its DOM patch, not the animation.
  await nextTick();
  if (workspacePhase.value === 'loading') workspacePhase.value = 'leaving';
}

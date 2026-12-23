<template>
  <div class="voice-orb" aria-hidden="true">
    <canvas ref="surface" width="448" height="448" @webglcontextlost="emit('unavailable')" />
  </div>
</template>

<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, watch } from 'vue';

const props = defineProps<{ loading?: boolean }>();
const emit = defineEmits<{ unavailable: [] }>();
const surface = ref<HTMLCanvasElement>();
const fragment = `
precision highp float;
uniform float time;
varying vec2 point;

float hash(vec2 p) {
  vec3 v = fract(p.xyx * vec3(.1031, .1030, .0973));
  v += dot(v, v.yzx + 33.33);
  return fract((v.x + v.y) * v.z);
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+1.0),f.x),f.y);
}

float clouds(vec2 p) {
  float n = 0.0, weight = .52;
  for(int i=0; i<5; i++) {
    n += weight * noise(p);
    p = mat2(1.68,1.23,-1.23,1.68)*p + 4.1;
    weight *= .5;
  }
  return n;
}

void main() {
  float z = sqrt(max(0.0,1.0-dot(point,point)));
  vec2 p = vec2(point.x, -point.y) / (.75+.38*z);
  float t = time * .23;
  vec2 drift = vec2(t,.38*sin(t));
  vec2 flow = vec2(clouds(p*1.6+drift),clouds(p*1.9-drift+3.1))-.5;
  float mist = clouds(p*2.65 + flow*2.6 - drift);
  float level = p.y + .19*sin(3.7*p.x+t*2.0) + .14*cos(t*2.8)
              + flow.y*.9 + (mist-.5)*.95;
  vec3 blue = mix(vec3(.055,.24,.92),vec3(.12,.74,1.),smoothstep(-1.05,.25,level+.3*p.x));
  vec3 sky = mix(blue,vec3(.89,.98,1.),smoothstep(-.48,.36,level));
  sky = mix(sky,vec3(1.),smoothstep(.17,.88,level+.3*mist));
  sky += .13*(mist-.5);
  sky = mix(sky,vec3(.85,.96,1.),.57*pow(1.0-z,2.5));
  gl_FragColor = vec4(sky,1.);
}`;

let dispose: (() => void) | undefined;
onMounted(() => {
  const visible = window.matchMedia('(min-width: 861px)');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const gl = surface.value?.getContext('webgl', { antialias: false, depth: false });
  const program = gl?.createProgram();
  if (!gl || !program) return emit('unavailable');

  function attach(type: number, source: string) {
    const shader = gl!.createShader(type);
    if (!shader) return;
    gl!.shaderSource(shader, source);
    gl!.compileShader(shader);
    gl!.attachShader(program!, shader);
    gl!.deleteShader(shader);
  }

  attach(gl.VERTEX_SHADER, 'attribute vec2 pos; varying vec2 point; void main(){point=pos;gl_Position=vec4(pos,0.,1.);}');
  attach(gl.FRAGMENT_SHADER, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return emit('unavailable');
  }
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const pos = gl.getAttribLocation(program, 'pos');
  gl.enableVertexAttribArray(pos);
  gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
  const time = gl.getUniformLocation(program, 'time');
  let frame = 0;
  let last = -Infinity;
  const draw = (now: number) => {
    if (now - last >= 1000 / 30 || reduced.matches) {
      gl.uniform1f(time, reduced.matches ? 0 : now / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      last = now;
    }
    if (!reduced.matches) frame = requestAnimationFrame(draw);
  };
  const sync = () => {
    cancelAnimationFrame(frame);
    if ((visible.matches || props.loading) && !document.hidden) draw(performance.now());
  };
  watch(
    () => props.loading,
    () => {
      if (!visible.matches) sync();
    }
  );
  visible.addEventListener('change', sync);
  reduced.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  sync();
  dispose = () => {
    cancelAnimationFrame(frame);
    visible.removeEventListener('change', sync);
    reduced.removeEventListener('change', sync);
    document.removeEventListener('visibilitychange', sync);
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
  };
});
onBeforeUnmount(() => dispose?.());
</script>

<style scoped>
.voice-orb {
  width: min(25vw, 41vh, 350px);
  aspect-ratio: 1;
  margin: auto;
  border-radius: 50%;
  overflow: hidden;
  background: radial-gradient(ellipse at 28% 80%, white 10%, #d9f7ff 35%, #68d5ff 52%, #3078ff 76%);
  box-shadow:
    0 24px 54px #277aff33,
    0 0 90px #71dcff45;
  animation: breathe 5s ease-in-out infinite;
}
canvas {
  display: block;
  width: 100%;
  height: 100%;
}
@keyframes breathe {
  50% {
    transform: translateY(-5px) scale(1.035);
  }
}
@media (prefers-reduced-motion: reduce) {
  .voice-orb {
    animation: none;
  }
}
</style>

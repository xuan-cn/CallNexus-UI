<template>
  <div class="ocm" :class="{ 'ocm--compact': compact }">
    <div class="ocm__conf" :class="`is-${metrics.level}`">
      <el-tooltip :content="METRIC_RULES[0][1] + '；' + METRIC_RULES[1][1]" placement="top">
        <span class="ocm__label">置信度</span>
      </el-tooltip>
      <strong>{{ fmtPct(metrics.confidence) }}</strong>
      <em>{{ metrics.comparable ? `${metrics.levelText}置信` : metrics.levelText }}</em>
    </div>
    <div class="ocm__main">
      <div class="ocm__counts">
        <div>
          <span>人工库</span><b>{{ metrics.manual }}</b>
        </div>
        <div>
          <span>GIS 智能停水库</span><b>{{ metrics.gis }}</b>
        </div>
        <div class="c-both">
          <span>两库一致</span><b>{{ metrics.both }}</b>
        </div>
        <div class="c-manual">
          <span>仅人工库</span><b>{{ metrics.manualOnly }}</b>
        </div>
        <div class="c-gis">
          <span>仅GIS库</span><b>{{ metrics.gisOnly }}</b>
        </div>
      </div>
      <div class="ocm__bar">
        <i v-if="metrics.union" class="b-manual" :style="{ flexGrow: metrics.manualOnly }" />
        <i v-if="metrics.union" class="b-both" :style="{ flexGrow: metrics.both }" />
        <i v-if="metrics.union" class="b-gis" :style="{ flexGrow: metrics.gisOnly }" />
      </div>
      <div class="ocm__rates" :class="{ 'is-three': items.length % 4 !== 0 }">
        <el-tooltip v-for="item in items" :key="item.label" :content="item.tip" placement="top">
          <div class="ocm__rate">
            <span>{{ item.label }}</span>
            <b>{{ fmtPct(item.value) }}</b>
          </div>
        </el-tooltip>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { METRIC_RULES, fmtPct, metricItems, type CompareMetrics, type RateItem } from './outageCompare';

const props = defineProps<{ metrics: CompareMetrics; compact?: boolean; extra?: RateItem[] }>();
const items = computed(() => [...metricItems(props.metrics), ...(props.extra || [])]);
</script>

<style scoped>
.ocm {
  display: flex;
  gap: 12px;
  color: #1f2a37;
}
.ocm__conf {
  display: flex;
  flex: 0 0 128px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 10px;
  border-radius: 8px;
  background: #f3f4f6;
  color: #6b7280;
}
.ocm__conf strong {
  font-size: 26px;
  line-height: 1.2;
}
.ocm--compact .ocm__conf {
  flex-basis: 104px;
}
.ocm--compact .ocm__conf strong {
  font-size: 22px;
}
.ocm__conf em {
  padding: 1px 10px;
  border: 1px solid currentColor;
  border-radius: 999px;
  font-size: 12px;
  font-style: normal;
}
.ocm__conf.is-high {
  background: #ecfdf3;
  color: #15803d;
}
.ocm__conf.is-mid {
  background: #fff7ed;
  color: #c2410c;
}
.ocm__conf.is-low {
  background: #fef2f2;
  color: #b91c1c;
}
.ocm__label {
  font-size: 12px;
  cursor: help;
}
.ocm__main {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
}
.ocm__counts {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 6px;
}
.ocm__counts div {
  display: flex;
  flex-direction: column;
}
.ocm__counts span,
.ocm__rate span {
  color: #6b7280;
  font-size: 12px;
}
.ocm__counts b {
  font-size: 18px;
}
.c-both b {
  color: #16a34a;
}
.c-manual b {
  color: #d97706;
}
.c-gis b {
  color: #2563eb;
}
.ocm__bar {
  display: flex;
  height: 8px;
  overflow: hidden;
  border-radius: 4px;
  background: #eef1f5;
}
.b-manual {
  background: #f59e0b;
}
.b-both {
  background: #22c55e;
}
.b-gis {
  background: #3b82f6;
}
.ocm__rates {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}
.ocm__rates.is-three {
  grid-template-columns: repeat(3, 1fr);
}
.ocm--compact .ocm__rate {
  flex-direction: column;
  gap: 0;
}
.ocm__rate {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 4px;
  padding: 5px 8px;
  border-radius: 6px;
  background: #f5f8fc;
  font-size: 13px;
  cursor: help;
}
</style>

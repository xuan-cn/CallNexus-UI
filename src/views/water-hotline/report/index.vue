<template>
  <div class="report-portal">
    <section class="portal-head">
      <div class="portal-head__main">
        <div class="portal-head__icon">
          <el-icon><DataAnalysis /></el-icon>
        </div>
        <div>
          <h2>报表中心</h2>
        </div>
      </div>
      <el-button type="primary" @click="goScreen">打开数据大屏</el-button>
    </section>

    <section class="portal-grid">
      <article
        v-for="item in reportCatalog"
        :key="item.id"
        class="portal-card"
        :style="{ '--accent': item.color }"
        @click="goDetail(item.id)"
      >
        <div class="portal-card__top">
          <span class="portal-card__index">{{ item.icon }}</span>
          <el-tag size="small" effect="plain" round>{{ item.category }}</el-tag>
        </div>
        <h3>{{ item.name }}</h3>
        <div class="portal-card__foot">
          <em>进入</em>
        </div>
      </article>
    </section>
  </div>
</template>

<script setup name="ReportPortal">
import { DataAnalysis } from '@element-plus/icons-vue'
import { reportCatalog } from './catalog.js'

const router = useRouter()

function goDetail(id) {
  router.push(`/water-hotline/report/${id}`)
}

function goScreen() {
  router.push('/water-hotline/screen')
}
</script>

<style scoped lang="scss">
.report-portal {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
  padding: 12px;
  color: var(--el-text-color-primary);
  background: #ffffff;
}

.portal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 18px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-bg-color);
}

.portal-head__main {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;

  h2 {
    margin: 0;
    font-size: 18px;
    font-weight: 600;
    line-height: 1.3;
  }

  p {
    margin: 4px 0 0;
    color: var(--el-text-color-secondary);
    font-size: 12px;
    line-height: 1.5;
  }
}

.portal-head__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--el-color-primary) 12%, #fff);
  color: var(--el-color-primary);
  font-size: 20px;
  flex-shrink: 0;
}

.portal-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.portal-card {
  display: flex;
  flex-direction: column;
  min-height: 188px;
  padding: 16px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-bg-color);
  box-shadow: inset 3px 0 0 var(--accent);
  cursor: pointer;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease;

  &:hover {
    border-color: color-mix(in srgb, var(--accent) 35%, var(--el-border-color-lighter));
    box-shadow: inset 3px 0 0 var(--accent), 0 8px 20px rgba(15, 23, 42, 0.06);
    transform: translateY(-1px);
  }

  h3 {
    margin: 12px 0 6px;
    font-size: 15px;
    font-weight: 600;
    line-height: 1.4;
  }
}

.portal-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.portal-card__index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--accent) 12%, #fff);
  color: var(--accent);
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.portal-card__dims {
  margin: 0 0 12px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 1.5;
}

.portal-card__metrics {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;

  span {
    padding: 2px 8px;
    border-radius: 4px;
    background: var(--el-fill-color-light);
    color: var(--el-text-color-regular);
    font-size: 12px;
  }

  .is-more {
    color: var(--el-text-color-secondary);
  }
}

.portal-card__foot {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  margin-top: auto;
  padding-top: 14px;

  span {
    min-width: 0;
    color: var(--el-text-color-secondary);
    font-size: 12px;
    line-height: 1.45;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  em {
    flex-shrink: 0;
    font-style: normal;
    color: var(--accent);
    font-size: 13px;
    font-weight: 600;
  }
}

@media (max-width: 1200px) {
  .portal-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .portal-head {
    flex-direction: column;
    align-items: flex-start;
  }

  .portal-grid {
    grid-template-columns: 1fr;
  }
}
</style>

<template>
  <div class="report-portal">
    <section class="portal-head">
      <div class="portal-head__main">
        <div class="portal-head__icon">
          <el-icon><DataAnalysis /></el-icon>
        </div>
        <div>
          <h2>报表中心</h2>
          <p>客服业务与运营分析分栏展示</p>
        </div>
      </div>
      <el-button type="primary" @click="goScreen">打开数据大屏</el-button>
    </section>

    <section v-for="group in reportGroups" :key="group.id" class="portal-group">
      <header class="portal-group__head">
        <h3>{{ group.name }}</h3>
        <span>{{ group.desc }}</span>
      </header>
      <div class="portal-grid">
        <article
          v-for="item in group.items"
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
          <p v-if="item.note" class="portal-card__note">{{ item.note }}</p>
          <div class="portal-card__foot">
            <em>进入</em>
          </div>
        </article>
      </div>
    </section>
  </div>
</template>

<script setup name="ReportPortal">
import { DataAnalysis } from '@element-plus/icons-vue'
import { reportGroups, reportPath } from './catalog.js'

const router = useRouter()

function goDetail(id) {
  router.push(reportPath(id))
}

function goScreen() {
  router.push('/water-report/screen')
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
    font-weight: 650;
  }

  p {
    margin: 4px 0 0;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }
}

.portal-head__icon {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  color: #fff;
  background: linear-gradient(135deg, #2563eb, #0ea5e9);
  font-size: 20px;
}

.portal-group {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.portal-group__head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding: 0 2px;

  h3 {
    margin: 0;
    font-size: 15px;
    font-weight: 650;
  }

  span {
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }
}

.portal-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 12px;
}

.portal-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 132px;
  padding: 14px 14px 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
  background: var(--el-bg-color);
  cursor: pointer;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease;

  &::before {
    content: '';
    position: absolute;
    inset: 0 auto 0 0;
    width: 3px;
    border-radius: 10px 0 0 10px;
    background: var(--accent, #2563eb);
  }

  &:hover {
    border-color: color-mix(in srgb, var(--accent) 45%, #fff);
    box-shadow: 0 8px 20px rgba(15, 23, 42, 0.06);
    transform: translateY(-1px);
  }

  h3 {
    margin: 0;
    font-size: 15px;
    font-weight: 650;
  }
}

.portal-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.portal-card__index {
  font-size: 12px;
  font-weight: 700;
  color: var(--accent);
}

.portal-card__note {
  margin: 0;
  font-size: 12px;
  line-height: 1.45;
  color: var(--el-text-color-secondary);
}

.portal-card__foot {
  margin-top: auto;
  display: flex;
  justify-content: flex-end;

  em {
    font-style: normal;
    font-size: 12px;
    color: var(--accent);
  }
}
</style>

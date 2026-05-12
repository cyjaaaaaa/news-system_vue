<template>
  <div class="page-card">
    <a-row :gutter="16">
      <a-col :span="8">
        <a-card :title="`用户 ${auth.user?.username}`">
          <p>区域：{{ auth.user?.region || '全球' }}</p>
          <p style="margin-bottom: 5px;">角色：{{ auth.user?.role?.roleName }}</p>
        </a-card>
      </a-col>
      <a-col :span="16">
        <a-card title="新闻数据概览">
          <a-row :gutter="16">
            <a-col :span="8"><a-statistic title="新闻总数" :value="stats.total" /></a-col>
            <a-col :span="8"><a-statistic title="待审核" :value="stats.pending" /></a-col>
            <a-col :span="8"><a-statistic title="已发布" :value="stats.published" /></a-col>
          </a-row>
        </a-card>
      </a-col>
    </a-row>
    <a-card title="我的新闻" style="margin-top: 16px">
      <template #extra>共 {{ myNews.length }} 条</template>
      <div class="virtual-list" @scroll="handleScroll">
        <div :style="{ height: `${topPadding}px` }"></div>
        <div v-for="item in visibleNews" :key="item.id" class="virtual-item">
          <router-link class="news-title" :to="`/news-manage/preview/${item.id}`">{{ item.label }}</router-link>
          <a-space>
            <a-tag>{{ item.category?.label || '未分类' }}</a-tag>
            <a-tag :color="item.publishState === 2 ? 'green' : 'orange'">{{ item.publishState === 2 ? '已发布' : '未发布' }}</a-tag>
          </a-space>
        </div>
        <div :style="{ height: `${bottomPadding}px` }"></div>
      </div>
    </a-card>

    <a-card title="数据分析看板" style="margin-top: 16px">
      <template #extra>
        <a-space>
          <a-tag color="blue">原始 {{ analysisMeta.sourceCount }} 条</a-tag>
          <a-tag color="purple">模拟 {{ analysisMeta.simulatedCount }} 条</a-tag>
          <a-tag color="green">Worker {{ analysisMeta.cost }}ms</a-tag>
          <a-button size="small" :loading="analysisLoading" @click="runAnalysis">重新分析</a-button>
        </a-space>
      </template>
      <a-alert
        class="analysis-tip"
        type="info"
        show-icon
        :message="`复杂统计在 Web Worker 中执行，主线程只负责渲染图表；这里会模拟 ${analysisMeta.simulatedCount} 条新闻用于观察大数据分析效果。`"
      />
      <a-spin :spinning="analysisLoading">
        <a-row :gutter="[16, 16]">
          <a-col :xs="24" :lg="12"><div ref="categoryChartRef" class="chart"></div></a-col>
          <a-col :xs="24" :lg="12"><div ref="authorChartRef" class="chart"></div></a-col>
          <a-col :xs="24" :lg="12"><div ref="regionChartRef" class="chart"></div></a-col>
          <a-col :xs="24" :lg="12"><div ref="readTopChartRef" class="chart"></div></a-col>
          <a-col :xs="24" :lg="12"><div ref="auditChartRef" class="chart"></div></a-col>
          <a-col :xs="24" :lg="12"><div ref="trendChartRef" class="chart"></div></a-col>
        </a-row>
      </a-spin>
    </a-card>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, toRaw } from 'vue'
import * as echarts from 'echarts'
import http from '@/api/http'
import { useAuthStore } from '@/stores/auth'
import type { News } from '@/types/models'
import AnalysisWorker from '@/workers/newsAnalysis.worker?worker'
import type { NewsAnalysisResult } from '@/workers/newsAnalysis.worker'

const auth = useAuthStore()
const stats = reactive({ total: 0, pending: 0, published: 0 })
const myNews = ref<News[]>([])
const allNews = ref<News[]>([])
const scrollTop = ref(0)
const analysisLoading = ref(false)
const analysisMeta = reactive({ sourceCount: 0, simulatedCount: 0, cost: 0 })
const categoryChartRef = ref<HTMLDivElement>()
const authorChartRef = ref<HTMLDivElement>()
const regionChartRef = ref<HTMLDivElement>()
const readTopChartRef = ref<HTMLDivElement>()
const auditChartRef = ref<HTMLDivElement>()
const trendChartRef = ref<HTMLDivElement>()
let worker: Worker | null = null
let chartList: echarts.ECharts[] = []
const itemHeight = 56
const containerHeight = 336
const visibleCount = Math.ceil(containerHeight / itemHeight) + 2
const startIndex = computed(() => Math.floor(scrollTop.value / itemHeight))
const endIndex = computed(() => Math.min(startIndex.value + visibleCount, myNews.value.length))
const visibleNews = computed(() => myNews.value.slice(startIndex.value, endIndex.value))
const topPadding = computed(() => startIndex.value * itemHeight)
const bottomPadding = computed(() => Math.max(0, (myNews.value.length - endIndex.value) * itemHeight))
const chartColors = ['#1677ff', '#7c3aed', '#06b6d4', '#22c55e', '#f59e0b', '#f43f5e', '#64748b']
const commonTitle = (text: string) => ({ text, left: 12, top: 10, textStyle: { color: '#0f172a', fontSize: 15, fontWeight: 700 } })
const commonGrid = { left: 46, right: 24, top: 58, bottom: 42 }
const commonTooltip = { backgroundColor: 'rgba(15,23,42,.88)', borderWidth: 0, textStyle: { color: '#fff' } }

const handleScroll = (event: Event) => {
  // 简单虚拟列表：只渲染可视区域附近的数据，新闻很多时也不会一次性生成大量 DOM。
  scrollTop.value = (event.target as HTMLElement).scrollTop
}

/** 创建或复用一个 ECharts 实例，避免重复初始化造成内存浪费。 */
const ensureChart = (el?: HTMLDivElement) => {
  if (!el) return
  const chart = echarts.getInstanceByDom(el) || echarts.init(el)
  if (!chartList.includes(chart)) chartList.push(chart)
  return chart
}

/** 渲染分类新闻数量柱状图。 */
const renderCategoryChart = (data: NewsAnalysisResult) => {
  ensureChart(categoryChartRef.value)?.setOption({
    color: chartColors,
    title: commonTitle('分类新闻数量'),
    tooltip: commonTooltip,
    grid: commonGrid,
    xAxis: { type: 'category', data: data.categoryCounts.map((item) => item.name), axisLabel: { rotate: 25, color: '#64748b' }, axisTick: { show: false } },
    yAxis: { type: 'value', splitLine: { lineStyle: { color: '#e2e8f0', type: 'dashed' } }, axisLabel: { color: '#64748b' } },
    series: [{ type: 'bar', data: data.categoryCounts.map((item) => item.value), barWidth: 18, itemStyle: { borderRadius: [8, 8, 0, 0] } }],
  })
}

/** 渲染作者发布量排行柱状图。 */
const renderAuthorChart = (data: NewsAnalysisResult) => {
  ensureChart(authorChartRef.value)?.setOption({
    color: ['#22c55e'],
    title: commonTitle('作者发布量排行'),
    tooltip: commonTooltip,
    grid: { left: 88, right: 24, top: 58, bottom: 30 },
    xAxis: { type: 'value', splitLine: { lineStyle: { color: '#e2e8f0', type: 'dashed' } }, axisLabel: { color: '#64748b' } },
    yAxis: { type: 'category', data: data.authorRank.map((item) => item.name).reverse(), axisLabel: { color: '#64748b' }, axisTick: { show: false } },
    series: [{ type: 'bar', data: data.authorRank.map((item) => item.value).reverse(), barWidth: 14, itemStyle: { borderRadius: [0, 8, 8, 0] } }],
  })
}

/** 渲染区域新闻分布饼图。 */
const renderRegionChart = (data: NewsAnalysisResult) => {
  ensureChart(regionChartRef.value)?.setOption({
    color: chartColors,
    title: commonTitle('区域新闻分布'),
    tooltip: { trigger: 'item', ...commonTooltip },
    legend: { bottom: 8, type: 'scroll', textStyle: { color: '#64748b' } },
    series: [{ type: 'pie', radius: ['42%', '66%'], center: ['50%', '48%'], avoidLabelOverlap: true, itemStyle: { borderRadius: 8, borderColor: '#fff', borderWidth: 2 }, data: data.regionCounts }],
  })
}

/** 渲染阅读量 TOP10 横向柱状图。 */
const renderReadTopChart = (data: NewsAnalysisResult) => {
  ensureChart(readTopChartRef.value)?.setOption({
    color: ['#f59e0b'],
    title: commonTitle('阅读量 TOP10'),
    tooltip: commonTooltip,
    grid: { left: 96, right: 24, top: 58, bottom: 30 },
    xAxis: { type: 'value', splitLine: { lineStyle: { color: '#e2e8f0', type: 'dashed' } }, axisLabel: { color: '#64748b' } },
    yAxis: { type: 'category', data: data.readTop10.map((item) => item.title.slice(0, 8)).reverse(), axisLabel: { color: '#64748b' }, axisTick: { show: false } },
    series: [{ type: 'bar', data: data.readTop10.map((item) => item.value).reverse(), barWidth: 14, itemStyle: { borderRadius: [0, 8, 8, 0] } }],
  })
}

/** 渲染审核状态分布饼图。 */
const renderAuditChart = (data: NewsAnalysisResult) => {
  ensureChart(auditChartRef.value)?.setOption({
    color: ['#94a3b8', '#f59e0b', '#22c55e', '#ef4444'],
    title: commonTitle('审核状态分布'),
    tooltip: { trigger: 'item', ...commonTooltip },
    legend: { bottom: 8, textStyle: { color: '#64748b' } },
    series: [{ type: 'pie', radius: ['0%', '64%'], center: ['50%', '48%'], itemStyle: { borderRadius: 8, borderColor: '#fff', borderWidth: 2 }, data: data.auditStateCounts }],
  })
}

/** 渲染发布趋势折线图。 */
const renderTrendChart = (data: NewsAnalysisResult) => {
  ensureChart(trendChartRef.value)?.setOption({
    color: ['#7c3aed'],
    title: commonTitle('发布趋势分析'),
    tooltip: { trigger: 'axis', ...commonTooltip },
    grid: commonGrid,
    xAxis: { type: 'category', data: data.publishTrend.map((item) => item.date), boundaryGap: false, axisLabel: { color: '#64748b' }, axisTick: { show: false } },
    yAxis: { type: 'value', splitLine: { lineStyle: { color: '#e2e8f0', type: 'dashed' } }, axisLabel: { color: '#64748b' } },
    series: [{ type: 'line', smooth: true, symbolSize: 6, lineStyle: { width: 3 }, areaStyle: { opacity: 0.14 }, data: data.publishTrend.map((item) => item.count) }],
  })
}

/** 统一渲染所有图表，等待 DOM 更新后再初始化 ECharts。 */
const renderCharts = async (data: NewsAnalysisResult) => {
  await nextTick()
  renderCategoryChart(data)
  renderAuthorChart(data)
  renderRegionChart(data)
  renderReadTopChart(data)
  renderAuditChart(data)
  renderTrendChart(data)
}

/** 监听窗口尺寸变化，让图表在布局变化时自动重绘。 */
const resizeCharts = () => {
  chartList.forEach((chart) => chart.resize())
}

/** 启动 Web Worker，把复杂统计任务丢到子线程，避免阻塞 Vue 主线程。 */
const runAnalysis = () => {
  if (!allNews.value.length) return
  analysisLoading.value = true
  worker?.terminate()
  worker = new AnalysisWorker()

  // postMessage 使用“结构化克隆算法”，不能克隆 Vue 的响应式 Proxy 对象。
  // allNews 是 ref，里面的对象会被 Vue 包装成响应式对象；直接发给 Worker 会报 DataCloneError。
  // 所以这里先 toRaw 拿到原始对象，再 JSON 深拷贝成纯数据，确保 Worker 能正常接收。
  const plainNews = JSON.parse(JSON.stringify(toRaw(allNews.value))) as News[]

  worker.onmessage = async (event: MessageEvent<{ type: 'done'; result: NewsAnalysisResult; cost: number }>) => {
    if (event.data.type !== 'done') return
    analysisMeta.sourceCount = event.data.result.sourceCount
    analysisMeta.simulatedCount = event.data.result.simulatedCount
    analysisMeta.cost = event.data.cost
    await renderCharts(event.data.result)
    analysisLoading.value = false
  }
  worker.onerror = (error) => {
    // Worker 内部出错时也要关闭 loading，否则看板会一直转圈。
    console.error('新闻数据分析 Worker 出错：', error)
    analysisLoading.value = false
  }
  worker.postMessage({ type: 'analyze', payload: { news: plainNews, simulateSize: 1 } })
}

onMounted(async () => {
  const { data } = await http.get<News[]>('/news?_expand=category')
  allNews.value = data
  stats.total = data.length
  stats.pending = data.filter((item) => item.auditState === 1).length
  stats.published = data.filter((item) => item.publishState === 2).length
  myNews.value = data.filter((item) => item.author === auth.user?.username)
  runAnalysis()
  window.addEventListener('resize', resizeCharts)
})

onBeforeUnmount(() => {
  worker?.terminate()
  chartList.forEach((chart) => chart.dispose())
  chartList = []
  window.removeEventListener('resize', resizeCharts)
})
</script>

<style scoped>
.virtual-list {
  height: 336px;
  overflow-y: auto;
  background: linear-gradient(180deg, #fff, #f8fbff);
  border: 1px solid #e2e8f0;
  border-radius: 14px;
}
.virtual-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 56px;
  padding: 0 16px;
  border-bottom: 1px solid #eef2f7;
  transition: background 0.2s;
}
.virtual-item:hover {
  background: #eef6ff;
}
.news-title {
  max-width: 65%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.analysis-tip {
  margin-bottom: 16px;
}
.chart {
  height: 320px;
  padding: 10px;
  background:
    linear-gradient(180deg, rgb(255 255 255 / 92%), rgb(248 251 255 / 92%)),
    radial-gradient(circle at 100% 0%, rgb(22 119 255 / 12%), transparent 30%);
  border: 1px solid #e2e8f0;
  border-radius: 18px;
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 90%);
}
</style>

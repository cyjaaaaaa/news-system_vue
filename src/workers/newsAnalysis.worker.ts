import type { News } from '@/types/models'

type CountItem = { name: string; value: number }
type TrendItem = { date: string; count: number }

interface AnalyzePayload {
  news: News[]
  simulateSize: number
}

export interface NewsAnalysisResult {
  categoryCounts: CountItem[]
  authorRank: CountItem[]
  regionCounts: CountItem[]
  readTop10: Array<{ id: number; title: string; value: number }>
  auditStateCounts: CountItem[]
  publishTrend: TrendItem[]
  sourceCount: number
  simulatedCount: number
}

const auditText = ['草稿箱', '审核中', '已通过', '未通过']

/** 把时间戳格式化成 yyyy-MM-dd，用于按天统计发布趋势。 */
function formatDate(value?: number) {
  if (!value) return '未发布'
  const date = new Date(value)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** 给 Map 的某个 key 计数 +1，避免每个统计函数重复写判断逻辑。 */
function increase(map: Map<string, number>, key = '未知') {
  map.set(key || '未知', (map.get(key || '未知') || 0) + 1)
}

/** 把 Map 转换为 ECharts 常用的 { name, value } 数组。 */
function mapToCountItems(map: Map<string, number>) {
  return [...map.entries()].map(([name, value]) => ({ name, value }))
}

/** 在 Worker 中模拟大数据量：复制新闻并轻微修改 id、阅读量和时间。 */
function simulateLargeData(news: News[], targetSize: number) {
  if (!news.length || targetSize <= news.length) return news
  const result: News[] = []
  for (let index = 0; index < targetSize; index++) {
    const base = news[index % news.length]
    result.push({
      ...base,
      id: base.id + index * 10000,
      view: (base.view || 0) + (index % 97),
      createTime: (base.createTime || Date.now()) + index * 3600 * 1000,
      publishTime: base.publishTime ? base.publishTime + index * 3600 * 1000 : base.publishTime,
    })
  }
  return result
}

/** 统计每个分类下的新闻数量。 */
function countByCategory(news: News[]) {
  const map = new Map<string, number>()
  news.forEach((item) => increase(map, item.category?.label || `分类 ${item.categoryId}`))
  return mapToCountItems(map).sort((a, b) => b.value - a.value)
}

/** 统计作者发布量排行，默认取前 10 名。 */
function rankAuthors(news: News[], limit = 10) {
  const map = new Map<string, number>()
  news.forEach((item) => increase(map, item.author || '未知作者'))
  return mapToCountItems(map).sort((a, b) => b.value - a.value).slice(0, limit)
}

/** 统计不同区域的新闻数量分布。 */
function countByRegion(news: News[]) {
  const map = new Map<string, number>()
  news.forEach((item) => increase(map, item.region || '全球'))
  return mapToCountItems(map).sort((a, b) => b.value - a.value)
}

/** 按阅读量倒序取 TOP10 新闻。 */
function getReadTop10(news: News[]) {
  return [...news]
    .sort((a, b) => (b.view || 0) - (a.view || 0))
    .slice(0, 10)
    .map((item) => ({ id: item.id, title: item.label, value: item.view || 0 }))
}

/** 统计审核状态分布，例如草稿箱、审核中、已通过、未通过。 */
function countByAuditState(news: News[]) {
  const map = new Map<string, number>()
  news.forEach((item) => increase(map, auditText[item.auditState] || `状态 ${item.auditState}`))
  return mapToCountItems(map)
}

/** 按发布日期/创建日期统计新闻发布趋势。 */
function buildPublishTrend(news: News[]) {
  const map = new Map<string, number>()
  news.forEach((item) => increase(map, formatDate(item.publishTime || item.createTime)))
  return [...map.entries()]
    .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
    .map(([date, count]) => ({ date, count }))
}

/** 汇总所有分析函数，生成首页看板需要的一整份结果。 */
function analyzeNews(payload: AnalyzePayload): NewsAnalysisResult {
  const simulatedNews = simulateLargeData(payload.news, payload.simulateSize)
  return {
    categoryCounts: countByCategory(simulatedNews),
    authorRank: rankAuthors(simulatedNews),
    regionCounts: countByRegion(simulatedNews),
    readTop10: getReadTop10(simulatedNews),
    auditStateCounts: countByAuditState(simulatedNews),
    publishTrend: buildPublishTrend(simulatedNews),
    sourceCount: payload.news.length,
    simulatedCount: simulatedNews.length - payload.news.length,
  }
}

/** Worker 入口：接收主线程消息，执行耗时统计，再把结果 postMessage 回主线程。 */
self.onmessage = (event: MessageEvent<{ type: 'analyze'; payload: AnalyzePayload }>) => {
  if (event.data.type !== 'analyze') return
  const startedAt = performance.now()
  const result = analyzeNews(event.data.payload)
  self.postMessage({ type: 'done', result, cost: Math.round(performance.now() - startedAt) })
}

import http from '@/api/http'
import type { Category, News } from '@/types/models'

export type AgentMode = 'rules' | 'api-rag'
type ToolName = 'queryPendingToday' | 'findTopByCategory' | 'findRecentByAuthor' | 'semanticSearch' | 'apiRagQA' | 'help'

export interface AgentAction {
  label: string
  path: string
}

export interface AgentAnswer {
  answer: string
  actions: AgentAction[]
  usedTool: ToolName
}

export interface StreamOptions {
  onDelta?: (delta: string) => void
  signal?: AbortSignal
}

interface NewsKnowledgeBase {
  news: News[]
  categories: Category[]
}

interface VectorizedNews {
  news: News
  text: string
  vector: Map<string, number>
}

// 去掉 HTML 标签并压缩空白，方便后面的关键词匹配和向量化。
const stripHtml = (value = '') => value.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim()

// 计算“今天”的时间范围，供待审核新闻这种时间窗口查询使用。
const todayRange = () => {
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  const end = new Date(start)
  end.setDate(start.getDate() + 1)
  return [start.getTime(), end.getTime()]
}

// 从 json-server 拉取新闻和分类，作为 Agent 的本地知识库。
async function loadKnowledgeBase(): Promise<NewsKnowledgeBase> {
  // 本地知识库：从 json-server 读取新闻和分类。
  // 规则模式直接查这份数据；API RAG 模式也会先在前端对这份数据做向量检索。
  const [newsRes, categoryRes] = await Promise.all([
    http.get<News[]>('/news?_expand=category&_sort=createTime&_order=desc'),
    http.get<Category[]>('/categories'),
  ])
  return { news: newsRes.data, categories: categoryRes.data }
}

// 根据用户提问的关键词，判断更适合调用哪一个固定“工具”。
function detectTool(question: string): ToolName {
  // Tool Calling 思想：先根据用户意图选择一个“工具”，再由工具执行确定性查询。
  if (/待审核|审核中|待审/.test(question)) return 'queryPendingToday'
  if (/(阅读量|访问量|浏览量|最高|最多|排行)/.test(question) && /(分类|体育|科技|经济|军事|游戏|时事|生活)/.test(question)) return 'findTopByCategory'
  if (/(作者|发布了什么|最近发布|谁写的)/.test(question)) return 'findRecentByAuthor'
  if (/帮助|能做什么|怎么问/.test(question)) return 'help'
  return 'semanticSearch'
}

// 从问题中识别新闻分类，并映射到分类 id，兼容同义词与兜底 id。
function findCategoryId(question: string, categories: Category[]) {
  const alias: Record<string, string[]> = {
    体育: ['体育', '世界体育'],
    科技: ['科技', '科学技术'],
    经济: ['经济', '全球经济'],
    军事: ['军事', '军事世界'],
    游戏: ['游戏', '电竞', '游戏竞技'],
    时事: ['时事', '新闻'],
    生活: ['生活', '理财'],
  }
  const matched = Object.entries(alias).find(([key, words]) => question.includes(key) || words.some((word) => question.includes(word)))
  if (!matched) return undefined
  const words = matched[1]
  const category = categories.find((item) => words.some((word) => item.label.includes(word) || item.value.includes(word)))
  if (category) return category.id
  const fallbackIds: Record<string, number> = { 时事: 1, 经济: 2, 科技: 3, 军事: 4, 体育: 5, 生活: 6, 游戏: 7 }
  return fallbackIds[matched[0]]
}

// 优先从“作者xx”这种明确写法里提取作者；否则尝试在文本里直接匹配作者名。
function extractAuthor(question: string, news: News[]) {
  const explicit = question.match(/作者[：:\s]?([\u4e00-\u9fa5\w-]+)/)?.[1]
  if (explicit && !['最近发布了什么', '发布了什么'].includes(explicit)) return explicit
  return news.find((item) => item.author && question.includes(item.author))?.author
}

// 把新闻列表转成前端可点击的操作按钮，方便从答案直接跳到详情页。
function toActions(list: News[]): AgentAction[] {
  return list.slice(0, 5).map((item) => ({
    label: `查看《${item.label}》`,
    path: `/news-manage/preview/${item.id}`,
  }))
}

// 把新闻整理成一行简短文本，适合在问答结果里快速展示。
function formatNewsLine(item: News, index: number) {
  return `${index + 1}. 《${item.label}》｜作者：${item.author || '-'}｜阅读：${item.view || 0}｜创建：${new Date(item.createTime).toLocaleDateString()}`
}

// 查询今天待审核的新闻；如果今天没有数据，则回退到最近的待审核新闻。
function queryPendingToday(kb: NewsKnowledgeBase): AgentAnswer {
  const [start, end] = todayRange()
  const list = kb.news.filter((item) => item.auditState === 1 && item.createTime >= start && item.createTime < end)
  const fallback = kb.news.filter((item) => item.auditState === 1).slice(0, 5)
  const target = list.length ? list : fallback
  const prefix = list.length ? `今天待审核新闻共 ${list.length} 条：` : '今天暂无待审核新闻。下面是最近的待审核新闻：'
  return {
    usedTool: 'queryPendingToday',
    answer: target.length ? `${prefix}\n${target.map(formatNewsLine).join('\n')}` : '当前没有待审核新闻。',
    actions: [{ label: '进入审核新闻页', path: '/audit-manage/audit' }, ...toActions(target)],
  }
}

// 找出某个分类里阅读量最高的新闻。
function findTopByCategory(question: string, kb: NewsKnowledgeBase): AgentAnswer {
  const categoryId = findCategoryId(question, kb.categories)
  const list = kb.news.filter((item) => (categoryId ? item.categoryId === categoryId : true)).sort((a, b) => (b.view || 0) - (a.view || 0))
  const top = list[0]
  return {
    usedTool: 'findTopByCategory',
    answer: top ? `阅读量最高的是：\n${formatNewsLine(top, 0)}\n摘要：${stripHtml(top.summary || top.content).slice(0, 120)}` : '没有找到该分类下的新闻。',
    actions: top ? [{ label: `查看《${top.label}》`, path: `/news-manage/preview/${top.id}` }] : [{ label: '查看新闻分类', path: '/news-manage/category' }],
  }
}

// 找出某位作者最近发布或创建的新闻，默认返回前 5 条。
function findRecentByAuthor(question: string, kb: NewsKnowledgeBase): AgentAnswer {
  const author = extractAuthor(question, kb.news)
  const list = kb.news.filter((item) => (author ? item.author === author : true)).sort((a, b) => b.createTime - a.createTime).slice(0, 5)
  return {
    usedTool: 'findRecentByAuthor',
    answer: author
      ? `作者「${author}」最近发布/创建的新闻：\n${list.map(formatNewsLine).join('\n') || '暂无数据'}`
      : `你没有指定作者，我先列出最近创建的新闻：\n${list.map(formatNewsLine).join('\n')}`,
    actions: toActions(list),
  }
}

// 关键词检索：把问题拆成若干关键词，再在标题、作者、分类和摘要里做简单匹配。
function semanticSearch(question: string, kb: NewsKnowledgeBase): AgentAnswer {
  const keywords = question.replace(/[？?，,。.的了有哪什么帮我找]/g, ' ').split(/\s+/).filter(Boolean)
  const list = kb.news
    .map((item) => {
      const text = `${item.label} ${item.author} ${item.category?.label} ${stripHtml(item.summary || item.content)}`
      return { item, score: keywords.reduce((sum, key) => sum + (text.includes(key) ? 1 : 0), 0) }
    })
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((row) => row.item)
  return {
    usedTool: 'semanticSearch',
    answer: list.length ? `我在本地新闻库中找到这些相关新闻：\n${list.map(formatNewsLine).join('\n')}` : '没有匹配到明确结果。你可以切换到“API RAG 问答”，让大模型结合最相似新闻回答。',
    actions: toActions(list),
  }
}

// 把文本切成可比较的 token，既保留英文/数字词，也补充中文二元词片段。
function tokenize(text: string) {
  const normalized = text.toLowerCase().replace(/[^\u4e00-\u9fa5a-z0-9]+/g, ' ')
  const words = normalized.split(/\s+/).filter(Boolean)
  const chinese = normalized.match(/[\u4e00-\u9fa5]{2}/g) || []
  // 这里用“词 + 中文 bigram”构造前端轻量向量，避免必须额外调用 Embedding 接口。
  return [...words, ...chinese]
}

// 把 token 统计成词频向量，后续用余弦相似度比较文本相似度。
function toVector(text: string) {
  const vector = new Map<string, number>()
  for (const token of tokenize(text)) vector.set(token, (vector.get(token) || 0) + 1)
  return vector
}

// 计算两个词频向量的余弦相似度，用于衡量问题与新闻文本的接近程度。
function cosineSimilarity(a: Map<string, number>, b: Map<string, number>) {
  let dot = 0
  let normA = 0
  let normB = 0
  a.forEach((value, key) => {
    dot += value * (b.get(key) || 0)
    normA += value * value
  })
  b.forEach((value) => {
    normB += value * value
  })
  return normA && normB ? dot / Math.sqrt(normA * normB) : 0
}

// 将一条新闻拼成适合检索的长文本，尽量保留标题、作者、分类、摘要和正文。
function buildNewsText(item: News) {
  return `标题：${item.label}
作者：${item.author || ''}
分类：${item.category?.label || item.categoryId}
摘要：${item.summary || ''}
正文：${stripHtml(item.content || '')}`.slice(0, 6000)
}

// 取出与问题最相似的一条新闻，作为 RAG 的上下文证据。
function retrieveTop1(question: string, news: News[]) {
  const questionVector = toVector(question)
  const rows: VectorizedNews[] = news.map((item) => {
    const text = buildNewsText(item)
    return { news: item, text, vector: toVector(text) }
  })
  // RAG 的 Retrieve 阶段：把用户问题和每篇新闻都向量化，计算余弦相似度，取 top1 作为上下文。
  return rows
    .map((row) => ({ ...row, score: cosineSimilarity(questionVector, row.vector) }))
    .sort((a, b) => b.score - a.score)[0]
}

// 把问题和检索到的 top1 新闻拼成提示词，约束模型优先依据本地新闻回答。
function buildRagPrompt(question: string, top?: VectorizedNews & { score: number }) {
  return `用户问题：
${question}

下面是前端本地 RAG 检索出的 top1 新闻内容，相似度分数为 ${top?.score?.toFixed(3) || 0}：
${top?.text || ''}

请先判断这条本地新闻是否和用户问题相关。
规则：
1. 如果相关，必须严格依据“本地新闻内容”回答，不要编造本地新闻中不存在的事实。
2. 如果不相关，请明确说明“本地新闻库没有找到直接相关内容”，然后你可以基于通用知识自行回答。
3. 如果使用了本地新闻，请在回答末尾写一句：来源：本地新闻《${top?.news.label || '无'}》。`
}

// 解析 OpenAI 兼容 SSE 流中的 data 行，提取每次增量内容。
function parseOpenAIStreamLine(line: string) {
  const data = line.replace(/^data:\s*/, '').trim()
  if (!data || data === '[DONE]') return ''
  try {
    const json = JSON.parse(data)
    return json.choices?.[0]?.delta?.content || ''
  } catch {
    // 兼容自建后端直接用 SSE 推纯文本：data: 文本
    return data
  }
}

// 从一次性 JSON 响应里提取模型回答文本，兼容多种 OpenAI 风格返回。
function getMessageContent(data: any) {
  return data?.choices?.[0]?.message?.content || data?.choices?.[0]?.delta?.content || data?.content || ''
}

// 调用大模型接口，并兼容两种返回方式：一次性 JSON 和 SSE 流式输出。
async function callChatModelStream(prompt: string, options: StreamOptions = {}) {
  const apiUrl = import.meta.env.VITE_AI_API_URL
  const apiKey = import.meta.env.VITE_AI_API_KEY
  const model = import.meta.env.VITE_AI_MODEL || 'gpt-4o-mini'
  if (!apiUrl) throw new Error('请先在项目根目录 .env 中配置 VITE_AI_API_URL')

  const response = await fetch(apiUrl, {
    method: 'POST',
    signal: options.signal,
    headers: {
      'Content-Type': 'application/json',
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
    },
    body: JSON.stringify({
      model,
      stream: true,
      messages: [
        { role: 'system', content: '你是新闻问答助手。回答要清晰、准确，优先遵守用户提供的本地新闻上下文。' },
        { role: 'user', content: prompt },
      ],
    }),
  })
  if (!response.ok) throw new Error(`AI API 请求失败：${response.status}`)
  if (!response.body) return ''

  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    // 有些“兼容 OpenAI”的接口即使传了 stream: true，也会一次性返回 JSON。
    // 这种情况下它不是 SSE，无法真正网络层流式接收；这里把完整文本拆成字符回调，
    // 至少让 UI 仍然能呈现 ChatGPT 式逐字渲染效果。
    const data = await response.json()
    const answer = getMessageContent(data)
    for (const char of answer) options.onDelta?.(char)
    return answer
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8')
  let buffer = ''
  let answer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })

    // SSE 的标准格式通常是：
    // data: {"choices":[{"delta":{"content":"你"}}]}
    //
    // data: {"choices":[{"delta":{"content":"好"}}]}
    //
    // 每个事件之间用空行分隔。这里按行拆分，兼容 OpenAI 和多数代理后端。
    const lines = buffer.split('\n')
    buffer = lines.pop() || ''
    for (const line of lines) {
      const delta = line.startsWith('data:') ? parseOpenAIStreamLine(line) : line
      if (!delta) continue
      answer += delta
      // Streaming 核心：每拿到一小段 delta 就通知组件更新 UI，实现 ChatGPT 式逐字输出。
      options.onDelta?.(delta)
    }
  }
  return answer
}

// API RAG 的主流程：先检索最相关新闻，再把上下文交给模型生成回答。
async function apiRagQA(question: string, kb: NewsKnowledgeBase, options: StreamOptions = {}): Promise<AgentAnswer> {
  const top = retrieveTop1(question, kb.news)
  const answer = await callChatModelStream(buildRagPrompt(question, top), options)
  return {
    usedTool: 'apiRagQA',
    answer,
    actions: top ? [{ label: `查看 RAG 命中的《${top.news.label}》`, path: `/news-manage/preview/${top.news.id}` }] : [],
  }
}

// 规则模式入口：只做确定性查询，不调用大模型。
export async function askNewsAgent(question: string): Promise<AgentAnswer> {
  const kb = await loadKnowledgeBase()
  const tool = detectTool(question)
  // 规则 Agent：意图识别 -> 调用固定工具 -> 返回答案和跳转动作。
  if (tool === 'queryPendingToday') return queryPendingToday(kb)
  if (tool === 'findTopByCategory') return findTopByCategory(question, kb)
  if (tool === 'findRecentByAuthor') return findRecentByAuthor(question, kb)
  if (tool === 'help') {
    return {
      usedTool: 'help',
      answer: '我可以基于本地新闻数据回答：待审核新闻、分类阅读排行、作者最近发布、关键词检索。也可以切换到“API RAG 问答”，把最相关的一篇本地新闻交给大模型流式回答。',
      actions: [
        { label: '审核新闻', path: '/audit-manage/audit' },
        { label: '全球新闻首页', path: '/news' },
      ],
    }
  }
  return semanticSearch(question, kb)
}

// API RAG 模式入口：先检索，再调用模型输出更自然的回答。
export async function askNewsAgentWithApiRag(question: string, options: StreamOptions = {}): Promise<AgentAnswer> {
  const kb = await loadKnowledgeBase()
  return apiRagQA(question, kb, options)
}

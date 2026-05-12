export type AITone = 'formal' | 'concise' | 'media' | 'social'
export type AITask = 'title-to-body' | 'body-to-title' | 'summary' | 'keywords' | 'rewrite-tone'

console.log('AI URL:', import.meta.env.VITE_AI_API_URL)

export interface AIGenerateContext {
  title?: string
  body?: string
  summary?: string
  keywords?: string
  tone?: AITone
}

export interface AIGenerateOptions {
  signal?: AbortSignal
  onDelta?: (delta: string) => void
}

const toneText: Record<AITone, string> = {
  formal: '正式、严谨，适合政务或机构发布',
  concise: '简洁、直接，减少冗余表达',
  media: '媒体风，有导语、有层次，适合新闻网站',
  social: '社交媒体风，轻量、有传播感，但保持事实准确',
}

// Prompt 模板集中管理：以后要调整 AI 输出风格，只改这里，不需要到组件里找字符串。
export const promptTemplates: Record<AITask, (ctx: AIGenerateContext) => string> = {
  'title-to-body': (ctx) => `你是新闻编辑。请根据标题撰写一篇中文新闻正文。
标题：${ctx.title || '（未提供）'}
要求：包含导语、事实背景、影响/后续；语气：${toneText[ctx.tone || 'media']}；不要编造具体数据。`,
  'body-to-title': (ctx) => `你是新闻标题编辑。请根据正文生成 3 个中文新闻标题，每个不超过 28 字，按列表输出。
正文：${ctx.body || '（未提供）'}`,
  summary: (ctx) => `请为下面新闻生成 80 字以内中文摘要，只保留核心事实。
标题：${ctx.title || ''}
正文：${ctx.body || ''}`,
  keywords: (ctx) => `请为下面新闻生成 5-8 个中文关键词/标签，用中文逗号分隔，不要解释。
标题：${ctx.title || ''}
正文：${ctx.body || ''}`,
  'rewrite-tone': (ctx) => `请把下面新闻正文改写为“${toneText[ctx.tone || 'media']}”语气。保留事实，不新增未经证实的信息。
正文：${ctx.body || ''}`,
}

const sleep = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms))

const mockByTask = (task: AITask, ctx: AIGenerateContext) => {
  const title = ctx.title || '示例新闻标题'
  const body = ctx.body || '这是一段待处理的新闻正文。'
  const tone = toneText[ctx.tone || 'media']
  const map: Record<AITask, string> = {
    'title-to-body': `【AI 演示稿】
${title}

近日，围绕“${title}”的相关进展受到关注。多方信息显示，该事件正在持续推进，并对相关领域产生影响。

业内人士认为，后续应继续关注事实变化、政策回应以及公众反馈。本文为本地演示内容；接入真实 AI API 后会返回模型生成结果。`,
    'body-to-title': `1. ${body.slice(0, 18)}引发关注
2. 多方回应相关进展
3. 事件持续推进 后续值得关注`,
    summary: `${body.replace(/<[^>]+>/g, '').slice(0, 78)}${body.length > 78 ? '……' : ''}`,
    keywords: '新闻, 进展, 关注, 影响, 后续',
    'rewrite-tone': `【${tone}】
${body}`,
  }
  return map[task]
}

async function mockStream(text: string, options: AIGenerateOptions = {}) {
  let result = ''
  for (const char of text) {
    if (options.signal?.aborted) throw new DOMException('AI 请求已中断', 'AbortError')
    result += char
    // 调用 options 里的 onDelta 回调，并把当前字符 char 传进去。
    // ?. 是可选链调用，等价于“如果 onDelta 存在就调用，不存在就跳过，不报错”。
    options.onDelta?.(char)
    await sleep(12)
  }
  return result
}

function parseOpenAIChunk(line: string) {
  const data = line.replace(/^data:\s*/, '').trim()
  if (!data || data === '[DONE]') return ''
  try {
    const json = JSON.parse(data)
    return json.choices?.[0]?.delta?.content || json.choices?.[0]?.message?.content || ''
  } catch {
    // 兼容后端直接用 SSE 推纯文本：data: 这里是文本
    return data
  }
}

export async function generateNewsAI(task: AITask, ctx: AIGenerateContext, options: AIGenerateOptions = {}) {
  const prompt = promptTemplates[task](ctx)
  const apiUrl = import.meta.env.VITE_AI_API_URL
  const apiKey = import.meta.env.VITE_AI_API_KEY
  const model = import.meta.env.VITE_AI_MODEL || 'gpt-4o-mini'

  // 未配置接口时启用本地流式 Mock，方便没有后端/密钥时也能学习状态机和 Streaming UI。
  if (!apiUrl) return mockStream(mockByTask(task, ctx), options)

  const response = await fetch(apiUrl, {
    method: 'POST',
    signal: options.signal,
    headers: {
      'Content-Type': 'application/json',
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
    },
    // 这里采用 OpenAI Chat Completions 兼容格式；如果你的后端格式不同，只需在此适配。
    body: JSON.stringify({
      model,
      stream: true,
      messages: [
        { role: 'system', content: '你是专业中文新闻写作助手，输出准确、清晰、可直接编辑的内容。' },
        { role: 'user', content: prompt },
      ],
    }),
  })

  if (!response.ok) throw new Error(`AI 请求失败：${response.status}`)
  if (!response.body) return ''

  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8')
  let buffer = ''
  let result = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() || ''
    for (const line of lines) {
      const delta = line.startsWith('data:') ? parseOpenAIChunk(line) : line
      if (!delta) continue
      result += delta
      options.onDelta?.(delta)
    }
  }
  return result
}

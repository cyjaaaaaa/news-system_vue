<template>
  <div>
    <a-button class="qa-float-btn" type="primary" shape="circle" size="large" @click="open = true">
      AI
    </a-button>

    <a-drawer v-model:open="open" title="新闻智能问答助手" placement="right" width="1020">
      <a-alert class="mb" type="info" show-icon :message="modeTip" />

      <a-segmented
        v-model:value="mode"
        class="mode-switch"
        :options="[
          { label: '规则查询', value: 'rules' },
          { label: 'API RAG 问答', value: 'api-rag' },
        ]"
      />

      <div class="quick-list">
        <a-tag v-for="item in examples" :key="item" class="quick-tag" @click="ask(item)">{{ item }}</a-tag>
      </div>

      <div ref="chatBoxRef" class="chat-box">
        <div v-for="msg in messages" :key="msg.id" :class="['msg', msg.role]">
          <div class="bubble">
            <div class="text">
              {{ msg.content }}<span v-if="msg.streaming" class="cursor">▋</span>
            </div>
            <div v-if="msg.tool" class="tool">调用工具：{{ msg.tool }}</div>
            <a-space v-if="msg.actions?.length" class="actions" direction="vertical">
              <a-button v-for="action in msg.actions" :key="action.path + action.label" size="small" @click="go(action.path)">
                {{ action.label }}
              </a-button>
            </a-space>
          </div>
        </div>
      </div>

      <template #footer>
        <div class="qa-footer">
          <a-input-search
            v-model:value="question"
            class="qa-search"
            enter-button="提问"
            :loading="loading"
            placeholder="例如：帮我找体育分类下阅读量最高的新闻"
            @search="ask()"
          />
        </div>
      </template>
    </a-drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, reactive, ref } from 'vue'
import { message } from 'ant-design-vue'
import { useRouter } from 'vue-router'
import { askNewsAgent, askNewsAgentWithApiRag, type AgentAction, type AgentMode } from '@/api/newsAgent'

interface ChatMessage {
  id: number
  role: 'user' | 'assistant'
  content: string
  tool?: string
  actions?: AgentAction[]
  streaming?: boolean
}

const router = useRouter()
const open = ref(false)
const loading = ref(false)
const question = ref('')
const mode = ref<AgentMode>('rules')
const chatBoxRef = ref<HTMLElement>()
const messages = ref<ChatMessage[]>([
  {
    id: Date.now(),
    role: 'assistant',
    content: '你好，我有两种模式：规则查询用于快速查本地新闻；API RAG 会先检索最相关新闻，再调用大模型流式回答。',
  },
])

const examples = ['今天待审核新闻有哪些？', '帮我找体育分类下阅读量最高的新闻', '作者 admin 最近发布了什么？']

const modeTip = computed(() =>
  mode.value === 'rules'
    ? '规则查询：按照意图匹配本地新闻数据，不调用大模型，适合确定性查询。'
    : 'API RAG：向量检索 top1 本地新闻后调用大模型，并以 Streaming 方式逐字输出。',
)

// 将聊天窗口滚动到底部，确保最新消息始终可见。
const scrollToBottom = async () => {
  await nextTick()
  if (chatBoxRef.value) chatBoxRef.value.scrollTop = chatBoxRef.value.scrollHeight
}

// 返回一个简单的延时 Promise，用来控制打字机动画的节奏。
const sleep = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms))

// 创建一个逐字渲染器，把流式返回的文本拆成队列后慢慢写进消息气泡。
const createTypewriter = (msg: ChatMessage) => {
  let queue = ''
  let running = false

  // 依次消费队列里的字符，模拟逐字输出效果。
  const drain = async () => {
    if (running) return
    running = true
    // 真正的 SSE 可能一次返回 1 个字，也可能一次返回一小段。
    // 为了保证视觉上“一点一点渲染”，这里不直接 msg.content += delta，
    // 而是先放入队列，再按固定节奏逐字符消费。
    while (queue) {
      msg.content += queue[0]
      queue = queue.slice(1)
      await scrollToBottom()
      await sleep(14)
    }
    running = false
  }

  return {
    // 把新的流式片段追加到队列里。
    push(delta: string) {
      queue += delta
      void drain()
    },
    // 等待队列全部渲染完，再结束流式状态。
    async finish() {
      // 等队列全部渲染完，再显示跳转按钮、关闭光标动画。
      while (running || queue) await sleep(20)
    },
  }
}

// 规则查询模式下的打字机输出，保持和流式模式一致的视觉体验。
const typeRulesAnswer = async (msg: ChatMessage, text: string) => {
  // 规则查询本身是同步结果；这里做一个轻量“打字机动画”，让两种模式体验保持一致。
  for (const char of text) {
    msg.content += char
    await scrollToBottom()
    await sleep(8)
  }
}

// 发起一次问答请求：先记录用户消息，再调用规则模式或 API RAG 模式。
const ask = async (preset?: string) => {
  const text = (preset || question.value).trim()
  if (!text) return
  question.value = ''
  messages.value.push({ id: Date.now(), role: 'user', content: text })
  // 注意：这里必须用 reactive 包一层。
  // 如果只是 const assistantMsg = { ... } 后 push 进 ref 数组，再持续修改这个“原始对象”，
  // Vue 不一定会追踪到这些异步流式修改，表现就是：接口明明在流式返回，页面却等最后一次性刷新。
  // reactive 后，后面的 assistantMsg.content += char 会稳定触发视图更新。
  const assistantMsg = reactive<ChatMessage>({ id: Date.now() + 1, role: 'assistant', content: '', streaming: true })
  messages.value.push(assistantMsg)
  loading.value = true
  await scrollToBottom()

  try {
    const typewriter = createTypewriter(assistantMsg)
    if (mode.value === 'rules') {
      const result = await askNewsAgent(text)
      assistantMsg.tool = result.usedTool
      await typeRulesAnswer(assistantMsg, result.answer)
      assistantMsg.actions = result.actions
    } else {
      // API RAG Streaming：
      // 1. newsAgent.ts 使用 fetch 读取 SSE 流；
      // 2. 每收到 data: ... 里的 delta，就触发 onDelta；
      // 3. 这里把 delta 放进打字机队列，逐字渲染到聊天气泡中。
      const result = await askNewsAgentWithApiRag(text, {
        onDelta: (delta) => typewriter.push(delta),
      })
      await typewriter.finish()
      assistantMsg.tool = result.usedTool
      assistantMsg.actions = result.actions
      if (!assistantMsg.content) assistantMsg.content = result.answer
    }
  } catch (error: any) {
    assistantMsg.content = error?.message || '问答助手查询失败'
    message.error(assistantMsg.content)
  } finally {
    assistantMsg.streaming = false
    loading.value = false
    await scrollToBottom()
  }
}

// 让 Agent 返回的推荐路径真正跳转到对应页面。
const go = (path: string) => {
  // 路由跳转联动：Agent 返回的是 path，组件只负责执行跳转，查询逻辑与 UI 解耦。
  router.push(path)
  open.value = false
}
</script>

<style scoped>
.qa-float-btn {
  position: fixed;
  right: 28px;
  bottom: 28px;
  z-index: 1000;
  box-shadow: 0 6px 16px rgb(0 0 0 / 18%);
}
.mb {
  margin-bottom: 12px;
}
.mode-switch {
  width: 100%;
  margin-bottom: 12px;
}
.quick-list {
  margin-bottom: 12px;
}
.quick-tag {
  margin-bottom: 8px;
  cursor: pointer;
}
.chat-box {
  height: calc(100vh - 330px);
  overflow-y: auto;
  padding-right: 4px;
}
.msg {
  display: flex;
  margin-bottom: 12px;
}
.msg.user {
  justify-content: flex-end;
}
.bubble {
  max-width: 88%;
  padding: 10px 12px;
  border-radius: 8px;
  background: #f5f5f5;
}
.user .bubble {
  color: #fff;
  background: #1677ff;
}
.text {
  white-space: pre-wrap;
}
.cursor {
  display: inline-block;
  margin-left: 2px;
  color: #1677ff;
  animation: blink 1s steps(2, start) infinite;
}
.tool {
  margin-top: 8px;
  font-size: 12px;
  color: #999;
}
.actions {
  width: 100%;
  margin-top: 8px;
}
.qa-footer {
  display: flex;
  align-items: center;
  min-height: 72px;
  padding: 10px 4px;
}
.qa-search :deep(.ant-input) {
  height: 42px;
  padding-left: 16px;
  border-radius: 22px 0 0 22px;
}
.qa-search :deep(.ant-input-search-button) {
  height: 42px;
  padding: 0 20px;
  border-radius: 0 22px 22px 0 !important;
}
@keyframes blink {
  0%,
  45% {
    opacity: 1;
  }
  46%,
  100% {
    opacity: 0;
  }
}
</style>

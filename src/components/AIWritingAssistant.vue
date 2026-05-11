<template>
  <a-card class="ai-panel" title="AI 新闻写作助手" size="small">
    <template #extra>
      <a-tag :color="stateTag.color">{{ stateTag.text }}</a-tag>
    </template>

    <a-alert
      class="tip"
      type="info"
      show-icon
      message="未配置 VITE_AI_API_URL 时会使用本地 Mock 流式输出，便于学习前端逻辑。"
    />

    <a-space direction="vertical" class="full">
      <a-radio-group v-model:value="selectedTask" button-style="solid" class="task-group">
        <a-radio-button value="title-to-body">标题生成正文</a-radio-button>
        <a-radio-button value="body-to-title">正文生成标题</a-radio-button>
        <a-radio-button value="summary">生成摘要</a-radio-button>
        <a-radio-button value="keywords">关键词/标签</a-radio-button>
        <a-radio-button value="rewrite-tone">调整语气</a-radio-button>
      </a-radio-group>

      <a-select v-model:value="tone" class="full" :disabled="isGenerating">
        <a-select-option value="formal">正式</a-select-option>
        <a-select-option value="concise">简洁</a-select-option>
        <a-select-option value="media">媒体风</a-select-option>
        <a-select-option value="social">社交媒体风</a-select-option>
      </a-select>

      <a-space wrap>
        <a-button type="primary" :loading="isGenerating" @click="generate">开始生成</a-button>
        <a-button danger :disabled="!isGenerating" @click="abort">中断请求</a-button>
        <a-button :disabled="!result" @click="result = ''">清空结果</a-button>
      </a-space>

      <a-textarea v-model:value="result" :rows="10" placeholder="AI 流式输出会显示在这里，可手动微调后再插入。" />

      <a-space wrap>
        <a-button type="primary" :disabled="!result" @click="insertSmart">一键插入编辑器</a-button>
        <a-button :disabled="!result" @click="insertTitle">插入标题</a-button>
        <a-button :disabled="!result" @click="insertContent">插入正文</a-button>
        <a-button :disabled="!result" @click="insertSummary">插入摘要</a-button>
        <a-button :disabled="!result" @click="insertKeywords">插入关键词</a-button>
      </a-space>
    </a-space>
  </a-card>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { message } from 'ant-design-vue'
import { generateNewsAI, type AITask, type AITone } from '@/api/ai'

const props = defineProps<{
  title?: string
  content?: string
  summary?: string
  keywords?: string
}>()

const emit = defineEmits<{
  'update:title': [value: string]
  'update:content': [value: string]
  'update:summary': [value: string]
  'update:keywords': [value: string]
}>()

type GenerateState = 'idle' | 'generating' | 'success' | 'error' | 'aborted'

const selectedTask = ref<AITask>('title-to-body')
const tone = ref<AITone>('media')
const state = ref<GenerateState>('idle')
const result = ref('')
const abortController = ref<AbortController>()

const isGenerating = computed(() => state.value === 'generating')
const stateTag = computed(() => {
  const map: Record<GenerateState, { text: string; color: string }> = {
    idle: { text: '空闲', color: 'default' },
    generating: { text: '生成中', color: 'processing' },
    success: { text: '已完成', color: 'success' },
    error: { text: '出错', color: 'error' },
    aborted: { text: '已中断', color: 'warning' },
  }
  return map[state.value]
})

const generate = async () => {
  // AbortController：每次生成前创建新的控制器，用户点击“中断请求”时会 abort 当前 fetch/Mock。
  abortController.value?.abort()
  abortController.value = new AbortController()
  result.value = ''
  state.value = 'generating'

  try {
    await generateNewsAI(
      selectedTask.value,
      {
        title: props.title,
        body: props.content,
        summary: props.summary,
        keywords: props.keywords,
        tone: tone.value,
      },
      {
        signal: abortController.value.signal,
        // Streaming 核心：API 每返回一小段 delta，就立即追加到结果区，而不是等全部完成。
        onDelta: (delta) => {
          result.value += delta
        },
      },
    )
    state.value = 'success'
  } catch (error: any) {
    if (error?.name === 'AbortError') {
      state.value = 'aborted'
      message.warning('AI 生成已中断')
      return
    }
    state.value = 'error'
    message.error(error?.message || 'AI 生成失败')
  }
}

const abort = () => abortController.value?.abort()

const insertTitle = () => emit('update:title', cleanupTitle(result.value))
const insertContent = () => emit('update:content', result.value)
const insertSummary = () => emit('update:summary', result.value)
const insertKeywords = () => emit('update:keywords', result.value.replace(/[，\n]/g, ', ').replace(/\s+/g, ' ').trim())

const insertSmart = () => {
  const task = selectedTask.value
  if (task === 'body-to-title') return insertTitle()
  if (task === 'summary') return insertSummary()
  if (task === 'keywords') return insertKeywords()
  return insertContent()
}

const cleanupTitle = (value: string) => {
  // “正文生成标题”可能返回多条候选，这里默认取第一条并去掉序号，方便一键填入标题框。
  return value
    .split('\n')
    .find(Boolean)
    ?.replace(/^\s*\d+[.、]\s*/, '')
    .trim() || value.trim()
}

onBeforeUnmount(() => abortController.value?.abort())
</script>

<style scoped>
.ai-panel {
  height: 100%;
}
.full {
  width: 100%;
}
.tip {
  margin-bottom: 12px;
}
.task-group {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>

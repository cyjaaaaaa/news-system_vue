<template>
  <a-textarea v-model:value="content" :rows="14" placeholder="请输入新闻内容，支持 HTML 标签" />
  <div class="preview html-content" v-html="content"></div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'

const props = defineProps<{ modelValue?: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const content = ref(props.modelValue || '')
watch(() => props.modelValue, (value) => (content.value = value || ''))
// 编辑器内容实时同步给父组件，AI 面板才能拿到最新正文进行摘要/标题生成。
watch(content, (value) => emit('update:modelValue', value))
</script>

<style scoped>
.preview {
  min-height: 120px;
  margin-top: 16px;
  padding: 12px;
  border: 1px solid #f0f0f0;
  /* textarea 中输入的换行符是 \n，普通 div 默认会折叠空白；
     pre-wrap 可以保留换行，同时仍然允许自动换行。 */
  white-space: pre-wrap;
}
</style>

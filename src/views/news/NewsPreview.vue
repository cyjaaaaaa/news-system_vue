<template>
  <div class="page-card">
    <a-page-header :title="news?.label" @back="$router.back()" />
    <a-descriptions bordered :column="3">
      <a-descriptions-item label="作者">{{ news?.author }}</a-descriptions-item>
      <a-descriptions-item label="区域">{{ news?.region }}</a-descriptions-item>
      <a-descriptions-item label="分类">{{ news?.category?.label }}</a-descriptions-item>
      <a-descriptions-item label="创建时间">{{ formatTime(news?.createTime) }}</a-descriptions-item>
      <a-descriptions-item label="审核状态"><a-tag :color="stateColor[news?.auditState || 0]">{{ auditText[news?.auditState || 0] }}</a-tag></a-descriptions-item>
      <a-descriptions-item label="发布状态"><a-tag :color="stateColor[news?.publishState || 0]">{{ publishText[news?.publishState || 0] }}</a-tag></a-descriptions-item>
      <a-descriptions-item label="访问数量">{{ news?.view }}</a-descriptions-item>
      <a-descriptions-item label="点赞数量">{{ news?.star }}</a-descriptions-item>
    </a-descriptions>
    <a-divider />
    <div class="html-content" v-html="news?.content"></div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import http from '@/api/http'
import { auditText, formatTime, publishText, stateColor } from '@/utils/news'
import type { News } from '@/types/models'
const route = useRoute()
const news = ref<News>()
onMounted(async () => { const { data } = await http.get<News>(`/news/${route.params.id}?_expand=category&_expand=role`); news.value = data })
</script>

<template>
  <div class="visit-page">
    <a-page-header :title="news?.label" @back="$router.back()">
      <template #extra><a-button @click="$router.push('/news')">新闻首页</a-button></template>
    </a-page-header>
    <a-card>
      <a-descriptions :column="4">
        <a-descriptions-item label="作者">{{ news?.author }}</a-descriptions-item>
        <a-descriptions-item label="分类">{{ news?.category?.label }}</a-descriptions-item>
        <a-descriptions-item label="访问">{{ news?.view }}</a-descriptions-item>
        <a-descriptions-item label="点赞">{{ news?.star }}</a-descriptions-item>
      </a-descriptions>
      <a-divider />
      <div class="html-content" v-html="news?.content"></div>
      <a-divider />
      <a-button type="primary" @click="star">点赞</a-button>
    </a-card>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import http from '@/api/http'
import type { News } from '@/types/models'
const route = useRoute()
const news = ref<News>()
const load = async () => {
  const { data } = await http.get<News>(`/news/${route.params.id}?_expand=category`)
  news.value = data
  await http.patch(`/news/${route.params.id}`, { view: (data.view || 0) + 1 })
  news.value.view = (data.view || 0) + 1
}
const star = async () => {
  if (!news.value) return
  news.value.star = (news.value.star || 0) + 1
  await http.patch(`/news/${news.value.id}`, { star: news.value.star })
}
onMounted(load)
</script>

<style scoped>
.visit-page { min-height: 100%; padding: 16px 10%; background: #f0f2f5; }
</style>

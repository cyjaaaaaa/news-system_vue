<template>
  <div class="page-card">
    <a-row :gutter="16">
      <a-col :span="8">
        <a-card :title="`用户 ${auth.user?.username}`">
          <p>区域：{{ auth.user?.region || '全球' }}</p>
          <p>角色：{{ auth.user?.role?.roleName }}</p>
          <p>权限数：{{ auth.permissions.length }}</p>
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
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import http from '@/api/http'
import { useAuthStore } from '@/stores/auth'
import type { News } from '@/types/models'

const auth = useAuthStore()
const stats = reactive({ total: 0, pending: 0, published: 0 })
const myNews = ref<News[]>([])
const scrollTop = ref(0)
const itemHeight = 56
const containerHeight = 336
const visibleCount = Math.ceil(containerHeight / itemHeight) + 2
const startIndex = computed(() => Math.floor(scrollTop.value / itemHeight))
const endIndex = computed(() => Math.min(startIndex.value + visibleCount, myNews.value.length))
const visibleNews = computed(() => myNews.value.slice(startIndex.value, endIndex.value))
const topPadding = computed(() => startIndex.value * itemHeight)
const bottomPadding = computed(() => Math.max(0, (myNews.value.length - endIndex.value) * itemHeight))

const handleScroll = (event: Event) => {
  // 简单虚拟列表：只渲染可视区域附近的数据，新闻很多时也不会一次性生成大量 DOM。
  scrollTop.value = (event.target as HTMLElement).scrollTop
  console.log('visible news:', visibleNews.value.map((n) => n.label))
}

onMounted(async () => {
  const { data } = await http.get<News[]>('/news?_expand=category')
  stats.total = data.length
  stats.pending = data.filter((item) => item.auditState === 1).length
  stats.published = data.filter((item) => item.publishState === 2).length
  myNews.value = data.filter((item) => item.author === auth.user?.username)
})
</script>

<style scoped>
.virtual-list {
  height: 336px;
  overflow-y: auto;
  border: 1px solid #f0f0f0;
  border-radius: 6px;
}
.virtual-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 56px;
  padding: 0 16px;
  border-bottom: 1px solid #f5f5f5;
}
.news-title {
  max-width: 65%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>

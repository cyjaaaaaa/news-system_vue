<template>
  <div class="visit-page">
    <a-page-header title="全球新闻" :sub-title="auth.isLogin ? '全球新闻首页' : '游客新闻首页'">
      <template #extra>
        <a-space>
          <a-button v-if="auth.isLogin" @click="$router.push('/home')">返回后台</a-button>
          <a-button v-else type="primary" @click="$router.push('/login')">后台登录</a-button>
        </a-space>
      </template>
    </a-page-header>
    <a-row :gutter="16">
      <a-col :span="16">
        <a-card title="最新新闻">
          <a-list :data-source="news" item-layout="vertical">
            <template #renderItem="{ item }">
              <a-list-item>
                <a-list-item-meta :description="`${item.author} · ${item.category?.label} · ${formatTime(item.publishTime || item.createTime)}`">
                  <template #title><router-link :to="`/detail/${item.id}`">{{ item.label }}</router-link></template>
                </a-list-item-meta>
                <div class="summary" v-html="getSummary(item)"></div>
              </a-list-item>
            </template>
          </a-list>
        </a-card>
      </a-col>
      <a-col :span="8">
        <a-card title="点击排行">
          <a-list :data-source="hotNews">
            <template #renderItem="{ item }"><a-list-item><router-link :to="`/detail/${item.id}`">{{ item.label }}</router-link><a-tag>{{ item.view }}</a-tag></a-list-item></template>
          </a-list>
        </a-card>
      </a-col>
    </a-row>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import http from '@/api/http'
import { useAuthStore } from '@/stores/auth'
import { formatTime } from '@/utils/news'
import type { News } from '@/types/models'
const auth = useAuthStore()
const news = ref<News[]>([])
const hotNews = computed(() => [...news.value].sort((a, b) => b.view - a.view).slice(0, 6))
// 优先展示 AI/人工摘要；老数据没有 summary 时，用正文兜底。
const getSummary = (item: News) => item.summary || item.content
onMounted(async () => { const { data } = await http.get<News[]>('/news?publishState=2&_expand=category&_sort=publishTime&_order=desc'); news.value = data })
</script>

<style scoped>
.visit-page { min-height: 100%; padding: 16px 10%; background: #f0f2f5; }
.summary {
  max-height: 88px; /* 约 4 行：超过 4 行时不截断，改为内部滚动查看。 */
  overflow-y: auto;
  color: #666;
  line-height: 22px;
  white-space: pre-wrap;
}
</style>

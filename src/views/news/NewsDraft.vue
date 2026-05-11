<template>
  <div class="page-card">
    <div class="page-title">草稿箱</div>
    <a-table :columns="columns" :data-source="list" row-key="id" :pagination="{ pageSize: 5 }">
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'label'"><router-link :to="`/news-manage/preview/${record.id}`">{{ record.label }}</router-link></template>
        <template v-if="column.key === 'category'">{{ record.category?.label }}</template>
        <template v-if="column.key === 'action'">
          <a-space>
            <a-button type="primary" size="small" @click="$router.push(`/news-manage/update/${record.id}`)">更新</a-button>
            <a-button size="small" @click="submit(record)">提交审核</a-button>
            <a-popconfirm title="确定删除吗？" @confirm="remove(record)"><a-button danger size="small">删除</a-button></a-popconfirm>
          </a-space>
        </template>
      </template>
    </a-table>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import http from '@/api/http'
import { useAuthStore } from '@/stores/auth'
import type { News } from '@/types/models'

const auth = useAuthStore()
const list = ref<News[]>([])
const columns = [{ title: '新闻标题', key: 'label' }, { title: '作者', dataIndex: 'author' }, { title: '新闻分类', key: 'category' }, { title: '操作', key: 'action' }]
const load = async () => {
  const { data } = await http.get<News[]>('/news', { params: { author: auth.user?.username, auditState: 0, _expand: 'category' } })
  list.value = data
}
const submit = async (news: News) => { await http.patch(`/news/${news.id}`, { auditState: 1 }); list.value = list.value.filter((item) => item.id !== news.id) }
const remove = async (news: News) => { await http.delete(`/news/${news.id}`); list.value = list.value.filter((item) => item.id !== news.id) }
onMounted(load)
</script>

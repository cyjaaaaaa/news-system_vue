<template>
  <div class="page-card">
    <div class="page-title">审核列表</div>
    <a-table :columns="columns" :data-source="list" row-key="id" :pagination="{ pageSize: 5 }">
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'label'"><router-link :to="`/news-manage/preview/${record.id}`">{{ record.label }}</router-link></template>
        <template v-if="column.key === 'category'">{{ record.category?.label }}</template>
        <template v-if="column.key === 'auditState'"><a-tag :color="stateColor[record.auditState]">{{ auditText[record.auditState] }}</a-tag></template>
        <template v-if="column.key === 'action'">
          <a-space>
            <a-button v-if="record.auditState === 1" @click="revoke(record)">撤销</a-button>
            <a-button v-if="record.auditState === 2" danger @click="publish(record)">发布</a-button>
            <a-button v-if="record.auditState === 3" type="primary" @click="$router.push(`/news-manage/update/${record.id}`)">更新</a-button>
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
import { auditText, stateColor } from '@/utils/news'
import type { News } from '@/types/models'
const auth = useAuthStore()
const list = ref<News[]>([])
const columns = [{ title: '新闻标题', key: 'label' }, { title: '作者', dataIndex: 'author' }, { title: '分类', key: 'category' }, { title: '审核状态', key: 'auditState' }, { title: '操作', key: 'action' }]
const load = async () => { const { data } = await http.get<News[]>(`/news?author=${auth.user?.username}&auditState_ne=0&publishState_lte=1&_expand=category`); list.value = data }
const revoke = async (news: News) => { await http.patch(`/news/${news.id}`, { auditState: 0 }); list.value = list.value.filter((item) => item.id !== news.id) }
const publish = async (news: News) => { await http.patch(`/news/${news.id}`, { publishState: 2, publishTime: Date.now() }); list.value = list.value.filter((item) => item.id !== news.id) }
onMounted(load)
</script>

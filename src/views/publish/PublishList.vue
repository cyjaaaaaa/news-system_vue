<template>
  <div class="page-card">
    <div class="page-title">{{ title }}</div>
    <a-table :columns="columns" :data-source="list" row-key="id" :pagination="{ pageSize: 5 }">
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'label'"><router-link :to="`/news-manage/preview/${record.id}`">{{ record.label }}</router-link></template>
        <template v-if="column.key === 'category'">{{ record.category?.label }}</template>
        <template v-if="column.key === 'action'">
          <a-space>
            <a-button v-if="type === 1" type="primary" @click="updateState(record, 2, { publishTime: Date.now() })">发布</a-button>
            <a-button v-if="type === 2" danger @click="updateState(record, 3)">下线</a-button>
            <a-button v-if="type === 3" type="primary" @click="updateState(record, 2)">重新发布</a-button>
            <a-popconfirm v-if="type === 3" title="确定删除吗？" @confirm="remove(record)"><a-button danger>删除</a-button></a-popconfirm>
          </a-space>
        </template>
      </template>
    </a-table>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import http from '@/api/http'
import { useAuthStore } from '@/stores/auth'
import type { News } from '@/types/models'
const props = defineProps<{ type: number }>()
const auth = useAuthStore()
const list = ref<News[]>([])
const title = computed(() => ['未发布', '待发布', '已发布', '已下线'][props.type])
const columns = [{ title: '新闻标题', key: 'label' }, { title: '作者', dataIndex: 'author' }, { title: '分类', key: 'category' }, { title: '操作', key: 'action' }]
const load = async () => { const { data } = await http.get<News[]>(`/news?author=${auth.user?.username}&publishState=${props.type}&_expand=category`); list.value = data }
const updateState = async (news: News, publishState: number, extra = {}) => { await http.patch(`/news/${news.id}`, { publishState, ...extra }); list.value = list.value.filter((item) => item.id !== news.id) }
const remove = async (news: News) => { await http.delete(`/news/${news.id}`); list.value = list.value.filter((item) => item.id !== news.id) }
watch(() => props.type, load)
onMounted(load)
</script>

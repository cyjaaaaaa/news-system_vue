<template>
  <div class="page-card">
    <div class="page-title">审核新闻</div>
    <a-table :columns="columns" :data-source="list" row-key="id" :pagination="{ pageSize: 5 }">
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'label'"><router-link :to="`/news-manage/preview/${record.id}`">{{ record.label }}</router-link></template>
        <template v-if="column.key === 'category'">{{ record.category?.label }}</template>
        <template v-if="column.key === 'action'">
          <a-space>
            <a-button type="primary" @click="audit(record, 2, 1)">通过</a-button>
            <a-button danger @click="audit(record, 3, 0)">驳回</a-button>
          </a-space>
        </template>
      </template>
    </a-table>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Modal, notification } from 'ant-design-vue'
import http from '@/api/http'
import { useAuthStore } from '@/stores/auth'
import { canOperateRegion } from '@/utils/news'
import type { News } from '@/types/models'

const auth = useAuthStore()
const list = ref<News[]>([])
const columns = [{ title: '新闻标题', key: 'label' }, { title: '作者', dataIndex: 'author' }, { title: '分类', key: 'category' }, { title: '操作', key: 'action' }]
const load = async () => {
  const { data } = await http.get<News[]>('/news?auditState=1&_expand=category')
  list.value = data.filter((item) => item.author !== auth.user?.username && canOperateRegion(auth.user?.region || '', item.region) && (auth.user?.roleId || 0) <= item.roleId)
}
const audit = (news: News, auditState: number, publishState: number) => {
  Modal.confirm({
    title: `确定要${publishState ? '通过' : '驳回'}吗？`,
    async onOk() {
      await http.patch(`/news/${news.id}`, { auditState, publishState })
      list.value = list.value.filter((item) => item.id !== news.id)
      notification.info({ message: '通知', description: '可到审核列表中查看新闻审核状态', placement: 'bottomRight' })
    },
  })
}
onMounted(load)
</script>

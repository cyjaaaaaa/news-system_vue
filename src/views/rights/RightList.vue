<template>
  <div class="page-card">
    <div class="page-title">权限列表</div>
    <a-table :columns="columns" :data-source="rights" row-key="id" :pagination="{ pageSize: 5 }">
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'pagepermisson'">
          <a-switch v-if="record.pagepermisson !== undefined" v-model:checked="record.pagepermisson" @change="changePermission(record)" />
        </template>
        <template v-if="column.key === 'action'">
          <a-popconfirm title="确定删除吗？" @confirm="remove(record)">
            <a-button danger size="small">删除</a-button>
          </a-popconfirm>
        </template>
      </template>
    </a-table>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import http from '@/api/http'
import type { RightItem } from '@/types/models'

const rights = ref<RightItem[]>([])
const columns = [
  { title: '权限名称', dataIndex: 'label' },
  { title: '权限路径', dataIndex: 'key' },
  { title: '页面权限', key: 'pagepermisson' },
  { title: '操作', key: 'action' },
]

const load = async () => {
  const { data } = await http.get<RightItem[]>('/rights?_embed=children')
  rights.value = data
}

const changePermission = async (record: RightItem) => {
  await http.patch(`/${record.grade === 1 ? 'rights' : 'children'}/${record.id}`, { pagepermisson: record.pagepermisson })
}

const remove = async (record: RightItem) => {
  await http.delete(`/${record.grade === 1 ? 'rights' : 'children'}/${record.id}`)
  if (record.grade === 1) rights.value = rights.value.filter((item) => item.id !== record.id)
  else rights.value = rights.value.map((item) => ({ ...item, children: item.children?.filter((child) => child.id !== record.id) }))
}

onMounted(load)
</script>

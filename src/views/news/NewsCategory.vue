<template>
  <div class="page-card">
    <div class="page-title">新闻分类</div>
    <a-table :columns="columns" :data-source="list" row-key="id" :pagination="{ pageSize: 5 }">
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'action'">
          <a-popconfirm title="确定删除吗？" @confirm="remove(record)"><a-button danger size="small">删除</a-button></a-popconfirm>
        </template>
      </template>
    </a-table>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import http from '@/api/http'
import type { Category } from '@/types/models'
const list = ref<Category[]>([])
const columns = [{ title: 'ID', dataIndex: 'id' }, { title: '栏目名称', dataIndex: 'label' }, { title: '操作', key: 'action' }]
const load = async () => { const { data } = await http.get<Category[]>('/categories'); list.value = data }
const remove = async (item: Category) => { await http.delete(`/categories/${item.id}`); list.value = list.value.filter((row) => row.id !== item.id) }
onMounted(load)
</script>

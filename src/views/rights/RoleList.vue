<template>
  <div class="page-card">
    <div class="page-title">角色列表</div>
    <a-table :columns="columns" :data-source="roles" row-key="id" :pagination="{ pageSize: 5 }">
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'action'">
          <a-space>
            <a-popconfirm title="确定删除吗？" @confirm="remove(record)">
              <a-button danger size="small">删除</a-button>
            </a-popconfirm>
            <a-button type="primary" size="small" @click="open(record)">权限分配</a-button>
          </a-space>
        </template>
      </template>
    </a-table>
    <a-modal v-model:open="visible" title="权限分配" @ok="save">
      <a-tree v-model:checkedKeys="checkedKeys" checkable :tree-data="rights" :field-names="{ title: 'label', key: 'key', children: 'children' }" />
    </a-modal>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import http from '@/api/http'
import type { RightItem, Role } from '@/types/models'

const roles = ref<Role[]>([])
const rights = ref<RightItem[]>([])
const visible = ref(false)
const current = ref<Role | null>(null)
const checkedKeys = ref<string[]>([])
const columns = [
  { title: 'ID', dataIndex: 'id' },
  { title: '角色名称', dataIndex: 'roleName' },
  { title: '操作', key: 'action' },
]

const load = async () => {
  const [roleRes, rightRes] = await Promise.all([http.get<Role[]>('/roles'), http.get<RightItem[]>('/rights?_embed=children')])
  roles.value = roleRes.data
  rights.value = rightRes.data
}
const open = (role: Role) => {
  current.value = role
  checkedKeys.value = role.rights.checked
  visible.value = true
}
const save = async () => {
  if (!current.value) return
  current.value.rights = { checked: checkedKeys.value, halfChecked: [] }
  await http.patch(`/roles/${current.value.id}`, { rights: current.value.rights })
  visible.value = false
}
const remove = async (role: Role) => {
  await http.delete(`/roles/${role.id}`)
  roles.value = roles.value.filter((item) => item.id !== role.id)
}

onMounted(load)
</script>

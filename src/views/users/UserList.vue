<template>
  <div class="page-card">
    <div class="toolbar">
      <a-button type="primary" @click="openAdd">添加用户</a-button>
    </div>
    <a-table :columns="columns" :data-source="filteredUsers" row-key="id" :pagination="{ pageSize: 5 }">
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'roleState'">
          <a-switch v-model:checked="record.roleState" :disabled="record.default" @change="changeState(record)" />
        </template>
        <template v-if="column.key === 'role'">{{ record.role?.roleName }}</template>
        <template v-if="column.key === 'action'">
          <a-space>
            <a-popconfirm title="确定删除吗？" @confirm="remove(record)">
              <a-button danger size="small" :disabled="record.default">删除</a-button>
            </a-popconfirm>
            <a-button type="primary" size="small" :disabled="record.default" @click="openEdit(record)">更新</a-button>
          </a-space>
        </template>
      </template>
    </a-table>
    <a-modal v-model:open="visible" :title="editing ? '更新用户' : '添加用户'" @ok="save">
      <UserForm ref="userForm" :model="form" :roles="usableRoles" :regions="regions" />
    </a-modal>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import http from '@/api/http'
import { useAuthStore } from '@/stores/auth'
import UserForm from '@/components/UserForm.vue'
import type { Region, Role, User } from '@/types/models'

const auth = useAuthStore()
const users = ref<User[]>([])
const roles = ref<Role[]>([])
const regions = ref<Region[]>([])
const visible = ref(false)
const editing = ref<User | null>(null)
const userForm = ref()
const form = reactive<Partial<User>>({ username: '', password: '', region: '', roleId: undefined, roleState: true, default: false })
const columns = [
  { title: '区域', dataIndex: 'region' },
  { title: '角色名称', key: 'role' },
  { title: '用户名', dataIndex: 'username' },
  { title: '用户状态', key: 'roleState' },
  { title: '操作', key: 'action' },
]

const filteredUsers = computed(() => (auth.user?.roleId === 1 ? users.value : users.value.filter((item) => item.region === auth.user?.region)))
const usableRoles = computed(() => roles.value.filter((role) => role.roleType >= (auth.user?.role?.roleType || 1)))

const resetForm = () => Object.assign(form, { username: '', password: '', region: auth.user?.roleId === 1 ? '' : auth.user?.region, roleId: undefined, roleState: true, default: false })
const load = async () => {
  const [userRes, roleRes, regionRes] = await Promise.all([http.get<User[]>('/users?_expand=role'), http.get<Role[]>('/roles'), http.get<Region[]>('/regions')])
  users.value = userRes.data
  roles.value = roleRes.data
  regions.value = regionRes.data
}
const openAdd = () => { editing.value = null; resetForm(); visible.value = true }
const openEdit = (user: User) => { editing.value = user; Object.assign(form, user); visible.value = true }
const save = async () => {
  await userForm.value?.validate()
  if (editing.value) {
    await http.patch(`/users/${editing.value.id}`, form)
  } else {
    await http.post('/users', form)
  }
  visible.value = false
  await load()
}
const changeState = async (user: User) => http.patch(`/users/${user.id}`, { roleState: user.roleState })
const remove = async (user: User) => {
  await http.delete(`/users/${user.id}`)
  users.value = users.value.filter((item) => item.id !== user.id)
}

onMounted(load)
</script>

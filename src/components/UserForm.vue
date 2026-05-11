<template>
  <a-form ref="formRef" :model="model" layout="vertical">
    <a-form-item label="用户名" name="username" :rules="[{ required: true, message: '请输入用户名' }]">
      <a-input v-model:value="model.username" />
    </a-form-item>
    <a-form-item label="密码" name="password" :rules="[{ required: true, message: '请输入密码' }]">
      <a-input-password v-model:value="model.password" />
    </a-form-item>
    <a-form-item label="区域" name="region">
      <a-select v-model:value="model.region" :disabled="auth.user?.roleId !== 1" allow-clear>
        <a-select-option v-for="region in regions" :key="region.id" :value="region.value">{{ region.title }}</a-select-option>
      </a-select>
    </a-form-item>
    <a-form-item label="角色" name="roleId" :rules="[{ required: true, message: '请选择角色' }]">
      <a-select v-model:value="model.roleId" @change="handleRoleChange">
        <a-select-option v-for="role in roles" :key="role.id" :value="role.id">{{ role.roleName }}</a-select-option>
      </a-select>
    </a-form-item>
  </a-form>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useAuthStore } from '@/stores/auth'
import type { Region, Role, User } from '@/types/models'

const props = defineProps<{ model: Partial<User>; roles: Role[]; regions: Region[] }>()
const formRef = ref()
const auth = useAuthStore()
const handleRoleChange = (roleId: number) => {
  if (roleId === 1) props.model.region = ''
}
defineExpose({ validate: () => formRef.value?.validate() })
</script>

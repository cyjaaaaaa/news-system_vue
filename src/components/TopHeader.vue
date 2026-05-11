<template>
  <a-layout-header class="header">
    <component :is="app.collapsed ? MenuUnfoldOutlined : MenuFoldOutlined" class="trigger" @click="toggle" />
    <div class="right">
      <span>欢迎，{{ auth.user?.username }}（{{ auth.user?.role?.roleName }}）</span>
      <a-dropdown>
        <a-avatar :style="{ backgroundColor: '#1890ff', cursor: 'pointer' }">
          {{ auth.user?.username?.slice(0, 1).toUpperCase() }}
        </a-avatar>
        <template #overlay>
          <a-menu>
            <a-menu-item @click="router.push('/news')">阅读新闻</a-menu-item>
            <a-menu-item @click="logout">退出登录</a-menu-item>
          </a-menu>
        </template>
      </a-dropdown>
    </div>
  </a-layout-header>
</template>

<script setup lang="ts">
import { MenuFoldOutlined, MenuUnfoldOutlined } from '@ant-design/icons-vue'
import { useRouter } from 'vue-router'
import { useAppStore } from '@/stores/app'
import { useAuthStore } from '@/stores/auth'

const app = useAppStore()
const auth = useAuthStore()
const router = useRouter()
const toggle = () => app.setCollapsed(!app.collapsed)
const logout = () => {
  auth.logout()
  router.push('/login')
}
</script>

<style scoped>
.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px 0 0;
  background: #fff;
}
.trigger {
  padding: 0 24px;
  font-size: 18px;
  cursor: pointer;
}
.right {
  display: flex;
  gap: 16px;
  align-items: center;
}
</style>

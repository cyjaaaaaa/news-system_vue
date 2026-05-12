<template>
  <a-layout-header class="header">
    <component :is="app.collapsed ? MenuUnfoldOutlined : MenuFoldOutlined" class="trigger" @click="toggle" />
    <div class="right">
      <span class="welcome">欢迎，{{ auth.user?.username }}（{{ auth.user?.role?.roleName }}）</span>
      <a-dropdown>
        <a-avatar class="avatar">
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
  height: 64px;
  margin: 14px 20px 0;
  padding: 0 18px 0 0;
  background: rgb(255 255 255 / 78%);
  border: 1px solid rgb(226 232 240 / 80%);
  border-radius: 18px;
  box-shadow: 0 12px 30px rgb(15 23 42 / 7%);
  backdrop-filter: blur(14px);
}
.trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  margin-left: 12px;
  font-size: 18px;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s;
}
.trigger:hover {
  color: #1677ff;
  background: #eef5ff;
}
.right {
  display: flex;
  gap: 16px;
  align-items: center;
}
.welcome {
  color: #475569;
  font-weight: 600;
}
.avatar {
  cursor: pointer;
  background: linear-gradient(135deg, #1677ff, #7c3aed);
  box-shadow: 0 8px 18px rgb(22 119 255 / 24%);
}
</style>

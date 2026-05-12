<template>
  <a-layout class="admin-layout">
    <a-layout-sider v-model:collapsed="app.collapsed" class="sider" collapsible :trigger="null">
      <div class="logo">
        <span class="logo-dot"></span>
        <span v-show="!app.collapsed">News System</span>
      </div>
      <SideMenu />
    </a-layout-sider>
    <a-layout>
      <TopHeader />
      <a-layout-content class="content">
        <a-spin :spinning="app.loading" size="large">
          <router-view />
        </a-spin>
      </a-layout-content>
    </a-layout>
    <NewsQAAssistant />
  </a-layout>
</template>

<script setup lang="ts">
import NewsQAAssistant from '@/components/NewsQAAssistant.vue'
import SideMenu from '@/components/SideMenu.vue'
import TopHeader from '@/components/TopHeader.vue'
import { useAppStore } from '@/stores/app'

const app = useAppStore()
</script>

<style scoped>
.admin-layout {
  height: 100vh;
  background: transparent;
}
.sider {
  overflow: hidden;
  background: linear-gradient(180deg, #111827 0%, #172554 55%, #1e1b4b 100%) !important;
  box-shadow: 10px 0 30px rgb(15 23 42 / 16%);
}
.logo {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  height: 42px;
  margin: 16px;
  color: #fff;
  font-weight: 800;
  letter-spacing: 0.4px;
  background: rgb(255 255 255 / 12%);
  border: 1px solid rgb(255 255 255 / 16%);
  border-radius: 14px;
  overflow: hidden;
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 18%);
}
.logo-dot {
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: linear-gradient(135deg, #38bdf8, #a78bfa);
  box-shadow: 0 0 16px rgb(56 189 248 / 80%);
}
.content {
  flex: 1;
  margin: 20px;
  overflow: auto;
}
</style>

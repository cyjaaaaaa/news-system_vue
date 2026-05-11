<template>
  <a-layout class="admin-layout">
    <a-layout-sider v-model:collapsed="app.collapsed" collapsible :trigger="null">
      <div class="logo">News System</div>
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
  </a-layout>
</template>

<script setup lang="ts">
import SideMenu from '@/components/SideMenu.vue'
import TopHeader from '@/components/TopHeader.vue'
import { useAppStore } from '@/stores/app'

const app = useAppStore()
</script>

<style scoped>
.admin-layout {
  min-height: 100vh;
}
.logo {
  height: 32px;
  margin: 16px;
  color: #fff;
  text-align: center;
  line-height: 32px;
  background: rgb(255 255 255 / 20%);
  overflow: hidden;
}
.content {
  margin: 16px;
}
</style>

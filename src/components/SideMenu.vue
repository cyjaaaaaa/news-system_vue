<template>
  <a-menu v-model:selectedKeys="selectedKeys" class="side-menu" theme="dark" mode="inline" @click="handleClick">
    <template v-for="item in menuList" :key="item.key">
      <a-sub-menu v-if="item.children?.length" :key="`sub-${item.key}`">
        <template #title>
          <component :is="iconMap[item.key] || MenuOutlined" />
          <span>{{ item.label }}</span>
        </template>
        <a-menu-item v-for="child in item.children" :key="child.key">
          {{ child.label }}
        </a-menu-item>
      </a-sub-menu>
      <a-menu-item v-else :key="item.key">
        <component :is="iconMap[item.key] || MenuOutlined" />
        <span>{{ item.label }}</span>
      </a-menu-item>
    </template>
  </a-menu>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { HomeOutlined, UserOutlined, KeyOutlined, AuditOutlined, UploadOutlined, MenuOutlined } from '@ant-design/icons-vue'
import http from '@/api/http'
import { useAuthStore } from '@/stores/auth'
import type { RightItem } from '@/types/models'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const menuList = ref<RightItem[]>([])
const selectedKeys = ref<string[]>([route.path])
const iconMap: Record<string, unknown> = {
  '/home': HomeOutlined,
  '/user-manage': UserOutlined,
  '/right-manage': KeyOutlined,
  '/news-manage': MenuOutlined,
  '/audit-manage': AuditOutlined,
  '/publish-manage': UploadOutlined,
}

const permissions = computed(() => auth.permissions)
const check = (item: RightItem) => item.pagepermisson && permissions.value.includes(item.key)

onMounted(async () => {
  const { data } = await http.get<RightItem[]>('/rights?_embed=children')
  menuList.value = data
    .filter(check)
    .map((item) => ({ ...item, children: item.children?.filter(check) }))
})

watch(
  () => route.path,
  (path) => (selectedKeys.value = [path]),
)

const handleClick = ({ key }: { key: string | number }) => {
  if (typeof key === 'string') router.push(key)
}
</script>

<style scoped>
.side-menu {
  padding: 4px 10px;
  background: transparent;
  border-inline-end: none;
}

.side-menu :deep(.ant-menu-item),
.side-menu :deep(.ant-menu-submenu-title) {
  height: 42px;
  margin: 6px 0;
  line-height: 42px;
  border-radius: 12px;
  color: rgb(255 255 255 / 78%);
}

.side-menu :deep(.ant-menu-item-selected) {
  color: #fff;
  background: linear-gradient(135deg, rgb(22 119 255 / 95%), rgb(124 58 237 / 90%));
  box-shadow: 0 10px 20px rgb(30 64 175 / 26%);
}

.side-menu :deep(.ant-menu-submenu-open > .ant-menu-submenu-title),
.side-menu :deep(.ant-menu-item:hover),
.side-menu :deep(.ant-menu-submenu-title:hover) {
  color: #fff;
  background: rgb(255 255 255 / 10%);
}

.side-menu :deep(.ant-menu-sub) {
  background: rgb(0 0 0 / 12%) !important;
  border-radius: 14px;
}
</style>

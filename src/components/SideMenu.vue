<template>
  <a-menu v-model:selectedKeys="selectedKeys" theme="dark" mode="inline" @click="handleClick">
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

<template>
  <div class="login-page">
    <div class="stars"></div>
    <a-card class="login-card" :bordered="false">
      <h1>全球新闻发布管理系统</h1>
      <a-form :model="form" @finish="login">
        <a-form-item name="username" :rules="[{ required: true, message: '请输入用户名' }]">
          <a-input v-model:value="form.username" size="large" placeholder="用户名">
            <template #prefix><UserOutlined /></template>
          </a-input>
        </a-form-item>
        <a-form-item name="password" :rules="[{ required: true, message: '请输入密码' }]">
          <a-input-password v-model:value="form.password" size="large" placeholder="密码">
            <template #prefix><LockOutlined /></template>
          </a-input-password>
        </a-form-item>
        <a-button type="primary" size="large" html-type="submit" block>登录</a-button>
        <a-button type="link" block @click="$router.push('/news')">进入游客新闻首页</a-button>
      </a-form>
    </a-card>
  </div>
</template>

<script setup lang="ts">
import { reactive } from 'vue'
import { useRouter } from 'vue-router'
import { LockOutlined, UserOutlined } from '@ant-design/icons-vue'
import { message } from 'ant-design-vue'
import http from '@/api/http'
import { useAuthStore } from '@/stores/auth'
import type { User } from '@/types/models'

const router = useRouter()
const auth = useAuthStore()
const form = reactive({ username: '', password: '' })

const login = async () => {
  const { data } = await http.get<User[]>('/users', {
    params: { username: form.username, password: form.password, roleState: true, _expand: 'role' },
  })
  if (!data.length) {
    message.error('用户名或密码不匹配')
    return
  }
  auth.setUser(data[0])
  router.push('/')
}
</script>

<style scoped>
.login-page {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  overflow: hidden;
  background: #232741;
}
.login-card {
  z-index: 1;
  width: 420px;
  border-radius: 12px;
  box-shadow: 0 16px 48px rgb(0 0 0 / 35%);
}
h1 {
  margin-bottom: 28px;
  text-align: center;
}
.stars,
.stars::before,
.stars::after {
  position: absolute;
  inset: 0;
  content: '';
  background-image: radial-gradient(#fff 1px, transparent 1px);
  background-size: 36px 36px;
  opacity: 0.25;
  animation: move 20s linear infinite;
}
.stars::before { background-size: 54px 54px; animation-duration: 28s; }
.stars::after { background-size: 72px 72px; animation-duration: 36s; }
@keyframes move { to { transform: translateY(72px); } }
</style>

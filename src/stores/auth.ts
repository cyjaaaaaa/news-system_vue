import { defineStore } from 'pinia'
import type { User } from '@/types/models'

const TOKEN_KEY = 'token'

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null') as User | null,
  }),
  getters: {
    isLogin: (state) => Boolean(state.user),
    permissions: (state) => state.user?.role?.rights?.checked || [],
  },
  actions: {
    setUser(user: User) {
      this.user = user
      localStorage.setItem(TOKEN_KEY, JSON.stringify(user))
    },
    logout() {
      this.user = null
      localStorage.removeItem(TOKEN_KEY)
    },
  },
})

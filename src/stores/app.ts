import { defineStore } from 'pinia'

export const useAppStore = defineStore('app', {
  state: () => ({
    collapsed: JSON.parse(localStorage.getItem('newssystem_collapsed') || 'false') as boolean,
    loading: false,
  }),
  actions: {
    setCollapsed(value: boolean) {
      this.collapsed = value
      localStorage.setItem('newssystem_collapsed', JSON.stringify(value))
    },
    setLoading(value: boolean) {
      this.loading = value
    },
  },
})

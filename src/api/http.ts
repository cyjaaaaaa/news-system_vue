import axios, { type InternalAxiosRequestConfig } from 'axios'
import { message } from 'ant-design-vue'
import { useAppStore } from '@/stores/app'

// 创建统一的请求实例，所有接口请求都通过这里发出，并默认走 /api 前缀。
const http = axios.create({ baseURL: '/api' })
// 记录正在进行中的请求，用于在重复请求时主动取消前一个请求。
const pendingRequestMap = new Map<string, AbortController>()

// 如果传入的是字符串，尝试把它解析成 JSON；解析失败则原样返回。
const safeParse = (value: unknown) => {
  if (typeof value !== 'string') return value
  try {
    return JSON.parse(value)
  } catch {
    return value
  }
}

// 递归按 key 排序对象，保证同一份参数无论顺序如何都能生成一致的结果。
const sortObject = (value: unknown): unknown => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value
  return Object.keys(value as Record<string, unknown>)
    .sort()
    .reduce<Record<string, unknown>>((acc, key) => {
      acc[key] = sortObject((value as Record<string, unknown>)[key])
      return acc
    }, {})
}

// 根据请求方法、地址和参数生成唯一标识，便于判断是否为重复请求。
const getRequestKey = (config: InternalAxiosRequestConfig) => {
  return [config.method, config.url, JSON.stringify(sortObject(config.params)), JSON.stringify(sortObject(safeParse(config.data)))].join('&')
}

// 请求拦截器：重复请求时取消旧请求，并在请求开始时开启全局 loading。
http.interceptors.request.use((config) => {
  const key = getRequestKey(config)
  pendingRequestMap.get(key)?.abort()
  const controller = new AbortController()
  pendingRequestMap.set(key, controller)
  config.signal = controller.signal
  useAppStore().setLoading(true)
  return config
})

// 响应拦截器：请求结束后清理重复请求记录，并关闭全局 loading。
http.interceptors.response.use(
  (response) => {
    pendingRequestMap.delete(getRequestKey(response.config))
    useAppStore().setLoading(false)
    return response
  },
  (error) => {
    if (error.config) pendingRequestMap.delete(getRequestKey(error.config))
    useAppStore().setLoading(false)
    if (error.name !== 'CanceledError') message.error(error.message || '请求失败')
    return Promise.reject(error)
  },
)

export default http

<template>
  <div class="page-card">
    <div class="page-title">{{ isEdit ? '更新新闻' : '撰写新闻' }}</div>
    <a-steps :current="current" :items="steps" />
    <div class="step-box">
      <a-form v-show="current === 0" ref="formRef" :model="form" layout="vertical">
        <a-form-item label="新闻标题" name="label" :rules="[{ required: true, message: '请输入新闻标题' }]">
          <a-input v-model:value="form.label" />
        </a-form-item>
        <a-form-item label="新闻分类" name="categoryId" :rules="[{ required: true, message: '请选择新闻分类' }]">
          <a-select v-model:value="form.categoryId">
            <a-select-option v-for="item in categories" :key="item.id" :value="item.id">{{ item.label }}</a-select-option>
          </a-select>
        </a-form-item>
        <a-form-item label="新闻摘要（可由 AI 自动生成）" name="summary">
          <a-textarea v-model:value="form.summary" :rows="3" placeholder="用于列表/详情页快速概括新闻核心内容" />
        </a-form-item>
        <a-form-item label="关键词 / 标签（可由 AI 自动生成）" name="keywords">
          <a-input v-model:value="form.keywords" placeholder="例如：国际, 科技, 政策" />
        </a-form-item>
      </a-form>
      <a-row v-show="current === 1" :gutter="16">
        <a-col :xs="24" :lg="15">
          <NewsEditor v-model="form.content" />
        </a-col>
        <a-col :xs="24" :lg="9">
          <AIWritingAssistant
            v-model:title="form.label"
            v-model:content="form.content"
            v-model:summary="form.summary"
            v-model:keywords="form.keywords"
          />
        </a-col>
      </a-row>
      <a-result v-show="current === 2" status="info" title="提交新闻" sub-title="可保存到草稿箱，或提交给管理员审核。" />
    </div>
    <a-space>
      <a-button v-if="current > 0" @click="current--">上一步</a-button>
      <a-button v-if="current < 2" type="primary" @click="next">下一步</a-button>
      <template v-else>
        <a-button type="primary" @click="save(0)">保存草稿箱</a-button>
        <a-button danger @click="save(1)">提交审核</a-button>
      </template>
    </a-space>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { notification } from 'ant-design-vue'
import http from '@/api/http'
import AIWritingAssistant from '@/components/AIWritingAssistant.vue'
import NewsEditor from '@/components/NewsEditor.vue'
import { useAuthStore } from '@/stores/auth'
import type { Category, News } from '@/types/models'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const formRef = ref()
const current = ref(0)
const categories = ref<Category[]>([])
const isEdit = computed(() => Boolean(route.params.id))
const steps = [{ title: '基本信息', description: '新闻标题、分类' }, { title: '新闻内容', description: '新闻主体内容' }, { title: '新闻提交', description: '保存或提交审核' }]
const form = reactive<Partial<News>>({ label: '', categoryId: undefined, content: '', summary: '', keywords: '' })

onMounted(async () => {
  const { data } = await http.get<Category[]>('/categories')
  categories.value = data
  if (isEdit.value) {
    const newsRes = await http.get<News>(`/news/${route.params.id}?_expand=category&_expand=role`)
    Object.assign(form, newsRes.data)
  }
})

const next = async () => {
  if (current.value === 0) await formRef.value?.validate()
  current.value++
}
const save = async (auditState: number) => {
  const payload = {
    ...form,
    region: auth.user?.region || '全球',
    author: auth.user?.username,
    roleId: auth.user?.roleId,
    auditState,
    publishState: 0,
    createTime: Date.now(),
    star: form.star ?? 0,
    view: form.view ?? 0,
  }
  if (isEdit.value) await http.patch(`/news/${route.params.id}`, payload)
  else await http.post('/news', payload)
  notification.info({ message: '通知', description: `您可以到${auditState === 0 ? '草稿箱' : '审核列表'}中查看您的新闻`, placement: 'bottomRight' })
  router.push(auditState === 0 ? '/news-manage/draft' : '/audit-manage/list')
}
</script>

<style scoped>
.step-box { margin: 48px 0; }
</style>

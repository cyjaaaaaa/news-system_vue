import NProgress from 'nprogress'
import { createRouter, createWebHashHistory, type RouteRecordRaw } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import LoginView from '@/views/auth/LoginView.vue'
import AdminLayout from '@/layouts/AdminLayout.vue'
import VisitNews from '@/views/visit/VisitNews.vue'
import VisitDetail from '@/views/visit/VisitDetail.vue'
import HomeView from '@/views/dashboard/HomeView.vue'
import UserList from '@/views/users/UserList.vue'
import RoleList from '@/views/rights/RoleList.vue'
import RightList from '@/views/rights/RightList.vue'
import NewsEdit from '@/views/news/NewsEdit.vue'
import NewsDraft from '@/views/news/NewsDraft.vue'
import NewsCategory from '@/views/news/NewsCategory.vue'
import NewsPreview from '@/views/news/NewsPreview.vue'
import AuditView from '@/views/audit/AuditView.vue'
import AuditList from '@/views/audit/AuditList.vue'
import PublishList from '@/views/publish/PublishList.vue'
import NoPermission from '@/views/error/NoPermission.vue'

export const localRouteMap: Record<string, RouteRecordRaw> = {
  '/home': { path: 'home', component: HomeView, meta: { title: '首页', permission: '/home' } },
  '/user-manage/list': { path: 'user-manage/list', component: UserList, meta: { title: '用户列表', permission: '/user-manage/list' } },
  '/right-manage/role/list': { path: 'right-manage/role/list', component: RoleList, meta: { title: '角色列表', permission: '/right-manage/role/list' } },
  '/right-manage/right/list': { path: 'right-manage/right/list', component: RightList, meta: { title: '权限列表', permission: '/right-manage/right/list' } },
  '/news-manage/add': { path: 'news-manage/add', component: NewsEdit, meta: { title: '撰写新闻', permission: '/news-manage/add' } },
  '/news-manage/draft': { path: 'news-manage/draft', component: NewsDraft, meta: { title: '草稿箱', permission: '/news-manage/draft' } },
  '/news-manage/category': { path: 'news-manage/category', component: NewsCategory, meta: { title: '新闻分类', permission: '/news-manage/category' } },
  '/news-manage/preview/:id': { path: 'news-manage/preview/:id', component: NewsPreview, meta: { title: '预览新闻', permission: '/news-manage/preview/:id' } },
  '/news-manage/update/:id': { path: 'news-manage/update/:id', component: NewsEdit, meta: { title: '更新新闻', permission: '/news-manage/update/:id' } },
  '/audit-manage/audit': { path: 'audit-manage/audit', component: AuditView, meta: { title: '审核新闻', permission: '/audit-manage/audit' } },
  '/audit-manage/list': { path: 'audit-manage/list', component: AuditList, meta: { title: '审核列表', permission: '/audit-manage/list' } },
  '/publish-manage/unpublished': { path: 'publish-manage/unpublished', component: PublishList, props: { type: 1 }, meta: { title: '待发布', permission: '/publish-manage/unpublished' } },
  '/publish-manage/published': { path: 'publish-manage/published', component: PublishList, props: { type: 2 }, meta: { title: '已发布', permission: '/publish-manage/published' } },
  '/publish-manage/sunset': { path: 'publish-manage/sunset', component: PublishList, props: { type: 3 }, meta: { title: '已下线', permission: '/publish-manage/sunset' } },
}

const routes: RouteRecordRaw[] = [
  { path: '/login', component: LoginView },
  { path: '/news', component: VisitNews },
  { path: '/detail/:id', component: VisitDetail },
  { path: '/403', component: NoPermission },
  {
    path: '/',
    component: AdminLayout,
    redirect: '/home',
    children: [...Object.values(localRouteMap), { path: ':pathMatch(.*)*', component: NoPermission }],
  },
]

const router = createRouter({ history: createWebHashHistory(), routes })

router.beforeEach((to) => {
  NProgress.start()
  const auth = useAuthStore()
  if (to.path !== '/login' && to.path !== '/news' && !to.path.startsWith('/detail') && !auth.isLogin) return '/login'
  const permission = to.meta.permission as string | undefined
  if (permission && !auth.permissions.includes(permission)) return '/403'
  if (to.path === '/login' && auth.isLogin) return '/home'
  return true
})

router.afterEach(() => NProgress.done())

export default router

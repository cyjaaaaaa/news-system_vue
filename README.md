# newssystem_vue

这是 `newssystem` React 项目的 Vue3 + TypeScript + Pinia 重构版本，原 React 项目未被修改。

## 技术栈

- Vue 3 + Vite + TypeScript
- Pinia 状态管理
- Vue Router Hash 路由
- Ant Design Vue 组件库
- Axios + json-server 接口

## 启动方式

```bash
cd newssystem_vue
npm install
npm run server
npm run dev
```

`npm run server` 使用 `src/json/db.json` 启动 json-server，端口为 `5000`；Vite 会将 `/api` 代理到该服务。

## 已迁移功能

- 登录、权限路由、菜单权限、折叠状态持久化
- 首页数据概览
- 用户管理、角色管理、权限管理
- 新闻撰写、草稿箱、分类、预览、更新
- 审核管理、审核列表
- 发布管理：待发布、已发布、已下线
- 游客新闻首页和新闻详情页

## 说明

React 版使用 `react-draft-wysiwyg` 富文本编辑器；Vue 版为了降低迁移依赖复杂度，当前以支持 HTML 预览的文本编辑器实现新闻内容编辑，数据结构仍兼容原项目的 HTML 内容字段。

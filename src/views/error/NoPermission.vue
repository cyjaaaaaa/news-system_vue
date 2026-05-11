<template>
  <div class="page-card">
    <a-result status="403" title="403" sub-title="抱歉，您没有权限访问该页面。">
      <template #extra>
        <a-button type="primary" @click="$router.push('/home')">返回首页</a-button>
      </template>
    </a-result>
  </div>
</template>

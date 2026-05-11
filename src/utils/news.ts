export const auditText = ['草稿箱', '审核中', '已通过', '未通过']
export const publishText = ['未发布', '待发布', '已发布', '已下线']
export const stateColor = ['', 'orange', 'green', 'red']

export const formatTime = (value?: number) => (value ? new Date(value).toLocaleString() : '-')

export const canOperateRegion = (userRegion: string, recordRegion: string) => {
  return !userRegion || userRegion === recordRegion || recordRegion === '全球'
}

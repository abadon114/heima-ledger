/**
 * 图表角色色。数据色用深琥珀，保证在白色卡片上有足够对比度；
 * 界面强调色仍是 --color-accent（浅琥珀）。
 */
export const CHART_THEME = {
  bar: '#C17D1E',
  barTrack: '#FBF1E2',
  grid: '#E9E9E6',
  axis: '#6B6B6B',
  surface: '#FFFFFF',
  ink: '#1F1F1F',
  cursor: 'rgba(193, 125, 30, 0.08)'
} as const

/** 坐标轴金额：一万元以下显示完整金额，一万元以上用「万」压缩。 */
export function formatCompactYuan(cents: number): string {
  const yuan = cents / 100
  if (yuan >= 10000) {
    return `¥${(yuan / 10000).toFixed(1)}万`
  }
  return `¥${Math.round(yuan).toLocaleString('zh-CN')}`
}

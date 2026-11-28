export interface PresetCategoryGroup {
  name: string
  icon: string
  children: readonly string[]
}

/**
 * 内置分类：10 个一级大类、57 个二级分类。
 * 修改这里时，必须同步更新 CLAUDE.md 的分类表与 tests/preset-categories.test.ts。
 */
export const PRESET_CATEGORIES: readonly PresetCategoryGroup[] = [
  {
    name: '餐饮',
    icon: '🍜',
    children: ['早餐', '午餐', '晚餐', '夜宵', '外卖', '零食饮料', '咖啡奶茶', '聚餐']
  },
  {
    name: '交通',
    icon: '🚇',
    children: ['公交地铁', '打车/网约车', '火车/高铁', '飞机', '加油', '停车', '过路费', '共享单车']
  },
  {
    name: '购物',
    icon: '🛍️',
    children: ['日用百货', '服饰鞋包', '数码电器', '美妆个护', '家居用品', '母婴用品']
  },
  {
    name: '居住',
    icon: '🏠',
    children: ['房租', '房贷', '水电燃气', '物业费', '宽带话费', '维修保洁']
  },
  {
    name: '娱乐',
    icon: '🎮',
    children: ['电影演出', '游戏', '旅游度假', '运动健身', '会员订阅', '兴趣爱好']
  },
  {
    name: '医疗健康',
    icon: '💊',
    children: ['门诊挂号', '买药', '体检', '牙科', '保健品', '住院']
  },
  {
    name: '学习成长',
    icon: '📚',
    children: ['书籍', '课程培训', '文具办公', '考试报名']
  },
  {
    name: '人情往来',
    icon: '🎁',
    children: ['红包礼金', '送礼', '孝敬长辈', '慈善捐赠']
  },
  {
    name: '宠物',
    icon: '🐱',
    children: ['宠物主粮', '宠物零食', '宠物医疗', '宠物用品', '宠物美容']
  },
  {
    name: '其他',
    icon: '📦',
    children: ['其他支出', '手续费', '罚款', '丢失']
  }
]

export const PRESET_TOP_LEVEL_COUNT = PRESET_CATEGORIES.length

export const PRESET_SUBCATEGORY_COUNT = PRESET_CATEGORIES.reduce(
  (total, group) => total + group.children.length,
  0
)

import { describe, expect, it } from 'vitest'
import {
  PRESET_CATEGORIES,
  PRESET_SUBCATEGORY_COUNT,
  PRESET_TOP_LEVEL_COUNT
} from '../src/shared/preset-categories'

describe('内置分类', () => {
  it('包含 10 个一级大类', () => {
    expect(PRESET_TOP_LEVEL_COUNT).toBe(10)
  })

  it('包含 57 个二级分类', () => {
    expect(PRESET_SUBCATEGORY_COUNT).toBe(57)
  })

  it('一级大类名称不重复', () => {
    const names = PRESET_CATEGORIES.map((group) => group.name)
    expect(new Set(names).size).toBe(names.length)
  })

  it('每个大类下都有二级分类，且名称不重复', () => {
    for (const group of PRESET_CATEGORIES) {
      expect(group.children.length).toBeGreaterThan(0)
      const names = [...group.children]
      expect(new Set(names).size).toBe(names.length)
    }
  })

  it('所有分类名称都不为空', () => {
    for (const group of PRESET_CATEGORIES) {
      expect(group.name.trim()).not.toBe('')
      for (const child of group.children) {
        expect(child.trim()).not.toBe('')
      }
    }
  })
})

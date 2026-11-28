export const APP_NAME = '黑马记账'

export const PAYMENT_METHODS = ['微信', '支付宝', '银行卡', '信用卡', '现金', '其他'] as const

export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

/** 单笔金额上限：9,999,999.99 元（以分存储）。 */
export const MAX_AMOUNT_CENTS = 999_999_999

export const MAX_NOTE_LENGTH = 100

export const MAX_CATEGORY_NAME_LENGTH = 10
export const MAX_CATEGORY_ICON_LENGTH = 8

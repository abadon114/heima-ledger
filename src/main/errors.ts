/**
 * 可以直接展示给用户看的错误。
 * 其他异常一律记录日志，并返回统一的中文提示，避免泄露内部细节。
 */
export class UserFacingError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'UserFacingError'
  }
}

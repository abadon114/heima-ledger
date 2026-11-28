import type { HeimaApi } from '../shared/types'

declare global {
  interface Window {
    api: HeimaApi
  }
}

export {}

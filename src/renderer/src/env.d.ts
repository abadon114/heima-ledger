/// <reference types="vite/client" />

import type { HeimaApi } from '@shared/types'

declare global {
  interface Window {
    api: HeimaApi
  }
}

export {}

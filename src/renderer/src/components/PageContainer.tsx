import type { ReactNode } from 'react'

interface PageContainerProps {
  children: ReactNode
}

export function PageContainer({ children }: PageContainerProps) {
  return <div className="mx-auto max-w-[1180px] px-8 py-7">{children}</div>
}

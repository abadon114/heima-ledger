import { Home, PieChart, ReceiptText, Settings, Tags, type LucideIcon } from 'lucide-react'
import type { PageKey } from '../lib/navigation'

interface NavItem {
  key: PageKey
  label: string
  icon: LucideIcon
}

const NAV_ITEMS: NavItem[] = [
  { key: 'home', label: '首页', icon: Home },
  { key: 'ledger', label: '流水', icon: ReceiptText },
  { key: 'stats', label: '统计', icon: PieChart },
  { key: 'categories', label: '分类', icon: Tags },
  { key: 'settings', label: '设置', icon: Settings }
]

interface SidebarProps {
  activePage: PageKey
  onNavigate: (page: PageKey) => void
  version?: string
}

export function Sidebar({ activePage, onNavigate, version }: SidebarProps) {
  return (
    <aside className="flex w-[212px] shrink-0 flex-col border-r border-line bg-[#FBFBFA]">
      <div className="flex items-center gap-3 px-5 pb-5 pt-6">
        <div className="grid h-9 w-9 place-items-center rounded-xl bg-ink text-sm font-bold text-white">
          黑
        </div>
        <div className="min-w-0">
          <div className="text-sm font-semibold tracking-tight text-ink">黑马记账</div>
          <div className="truncate text-[11px] text-muted">每一笔，都心中有数</div>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3" aria-label="主导航">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const active = item.key === activePage

          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onNavigate(item.key)}
              aria-current={active ? 'page' : undefined}
              className={`flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 ${
                active
                  ? 'bg-accent-soft font-medium text-ink'
                  : 'text-muted hover:bg-page hover:text-ink'
              }`}
            >
              <Icon className="h-4 w-4" strokeWidth={active ? 2.2 : 1.8} />
              <span>{item.label}</span>
              {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-accent" />}
            </button>
          )
        })}
      </nav>

      <div className="px-5 py-5 text-[11px] text-muted">
        {version ? `版本 ${version}` : '开发预览版'}
      </div>
    </aside>
  )
}

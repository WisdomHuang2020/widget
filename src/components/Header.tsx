import { useEffect, useRef, useState } from 'react'
import ThemeSwitcher from './ThemeSwitcher'
import { Link, useLocation } from 'react-router-dom'
import { Menu, X, LayoutGrid, Waves, BatteryCharging, Info, MessageSquare, House, Palette, ScanLine, Lightbulb, Calculator, Blend, ChevronDown, Wrench, Zap, Package, ChartColumn } from 'lucide-react'
import BrandMark from './BrandMark'
import { toolHref } from '../lib/toolLinks'

type NavItem = {
  path?: string
  href?: string
  label: string
  desc: string
  icon: typeof LayoutGrid
}

type NavGroup = {
  label: string
  icon: typeof LayoutGrid
  items: NavItem[]
}

// 2026-12-16 方案 B：顶部导航由 10 项平铺改为「在线计算 / 独立工具」两个下拉，
// 首页 / 留言 / 关于保持平铺。分组数据在桌面与移动端共用，避免两处字面量漂移。
const calcGroup: NavGroup = {
  label: '在线计算',
  icon: Calculator,
  items: [
    { path: '/phase', label: '切相调压', desc: '触发角与电压有效值', icon: Waves },
    { path: '/battery', label: '电池估算', desc: '续航与充电时间', icon: BatteryCharging },
    // 2026-12-22：包装工程计算器挂在同域 /packaging/ 子路径（独立仓库 packaging-engineering）。
    // 用绝对 URL 以便 GitHub Pages 兜底站也能跳回正式域名；NavDropdown 对 href 一律新窗口打开。
    { href: 'https://www.widget.power-knowledge.tech/packaging/', label: '包装工程计算器', desc: '装柜优化 / 包装重量', icon: Package },
  ],
}

const toolGroup: NavGroup = {
  label: '独立工具',
  icon: Wrench,
  items: [
    { href: toolHref('color-tolerance.html'), label: '色容差', desc: 'SDCM 色容差计算', icon: Palette },
    { href: toolHref('spectrum-extract.html'), label: '光谱提取', desc: '光谱曲线数据提取', icon: ScanLine },
    { href: toolHref('ugr-calculator.html'), label: 'UGR', desc: '灯具眩光值计算', icon: Lightbulb },
    { href: toolHref('multi-function-lighting-calculator.html'), label: '照明计算', desc: '多功能照明计算器', icon: Calculator },
    { href: toolHref('mixed-color-temperature-calculator.html'), label: '混色温', desc: '混色与色容差', icon: Blend },
    { href: toolHref('mos-loss-calculator.html'), label: 'MOS 损耗', desc: '功率 MOSFET 损耗计算书', icon: Zap },
    { href: toolHref('cpk-calculator.html'), label: 'CPK 分析', desc: '过程能力 Cpk 分析', icon: ChartColumn },
  ],
}

const topLinks: NavItem[] = [
  { path: '/', label: '首页', desc: '', icon: LayoutGrid },
  { path: '/feedback', label: '留言', desc: '', icon: MessageSquare },
  { path: '/about', label: '关于', desc: '', icon: Info },
]

function NavDropdown({ group, mobile, onNavigate }: { group: NavGroup; mobile?: boolean; onNavigate?: () => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  // 点击下拉外部关闭；移动端点击任一项后连同汉堡菜单一起收起
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  const Icon = group.icon
  const closeAll = () => { setOpen(false); onNavigate?.() }
  const menu = (
    <div className={mobile
      ? 'mt-1 space-y-0.5 pl-3'
      : 'absolute left-0 top-full z-50 mt-1 w-60 rounded-lg border border-border bg-surface-elevated p-1.5 shadow-xl'}>
      {group.items.map((item) => {
        const I = item.icon
        const inner = (
          <>
            <I className="w-4 h-4 shrink-0 text-primary-light" />
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">{item.label}</span>
              <span className="block truncate text-[11px] text-text-muted">{item.desc}</span>
            </span>
          </>
        )
        const cls = 'flex items-center gap-2 rounded-md px-2.5 py-2 text-text-secondary transition-colors hover:bg-primary-dark/20 hover:text-primary-light'
        if (item.href) {
          return (
            <a key={item.href} href={item.href} target="_blank" rel="noopener noreferrer" onClick={closeAll} className={cls} title={`${item.label}（新窗口打开）`}>
              {inner}
            </a>
          )
        }
        return (
          <Link key={item.path} to={item.path || '/'} onClick={closeAll} className={cls}>
            {inner}
          </Link>
        )
      })}
    </div>
  )

  if (mobile) {
    return (
      <div ref={ref} className="space-y-1">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-text-secondary transition-all hover:bg-surface-elevated hover:text-text-primary"
        >
          <Icon className="w-5 h-5" />
          {group.label}
          <ChevronDown className={`ml-auto w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
        {open && menu}
      </div>
    )
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium transition-all ${
          open ? 'bg-primary-dark/30 text-primary-light' : 'text-text-secondary hover:bg-surface-elevated hover:text-text-primary'
        }`}
      >
        <Icon className="w-4 h-4" />
        <span className="hidden lg:inline whitespace-nowrap">{group.label}</span>
        <ChevronDown className={`w-3 h-3 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && menu}
    </div>
  )
}

export default function Header() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()

  return (
    <header className="fixed top-0 left-0 right-0 z-50 h-16 bg-surface border-b border-border">
      <div className="max-w-7xl mx-auto px-4 h-full flex items-center justify-between">
        <Link
          to="/"
          className="flex items-center gap-2 text-text-primary hover:text-primary-light transition-colors"
        >
          <BrandMark className="w-6 h-6" />
          <span className="font-bold text-lg tracking-tight">Power Widget</span>
          {/* 版本号在页头与页脚各显示一处，两处共用同一个 __APP_VERSION__ 常量
              （由 vite define 从 package.json 注入），故不存在硬编码各自漂移的风险。
              app-version 为 class 钩子，供线上核验用 querySelectorAll 断言。 */}
          <span className="app-version px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold text-primary-light bg-primary-dark/50 border border-primary-light/30 leading-none">
            v{__APP_VERSION__}
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          {topLinks.slice(0, 1).map((link) => {
            const isActive = location.pathname === link.path
            const Icon = link.icon
            return (
              <Link key={link.path} to={link.path || '/'} className={`flex items-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium transition-all ${isActive ? 'text-primary-light bg-primary-dark/30' : 'text-text-secondary hover:text-text-primary hover:bg-surface-elevated'}`}>
                <Icon className="w-4 h-4" />
                <span className="hidden lg:inline whitespace-nowrap">{link.label}</span>
              </Link>
            )
          })}
          <NavDropdown group={calcGroup} />
          <NavDropdown group={toolGroup} />
          {topLinks.slice(1).map((link) => {
            const isActive = location.pathname === link.path
            const Icon = link.icon
            return (
              <Link key={link.path} to={link.path || '/'} className={`flex items-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium transition-all ${isActive ? 'text-primary-light bg-primary-dark/30' : 'text-text-secondary hover:text-text-primary hover:bg-surface-elevated'}`}>
                <Icon className="w-4 h-4" />
                <span className="hidden lg:inline whitespace-nowrap">{link.label}</span>
              </Link>
            )
          })}
          {/* 站群入口（2026-11-10）：参照 control-mode / motor-lighting / english 三站，
              房子图标 + 「站群入口」，放在页眉右侧主题切换器之前，链接总入口且不开新标签页。
              2026-11-02 加的「返回站群入口」只在页脚，页眉此前没有入口。 */}
          <a
            href="https://power-knowledge.tech/"
            className="flex items-center gap-1.5 rounded-md px-3 py-2 text-sm text-text-secondary transition-colors hover:bg-surface-elevated hover:text-primary-light"
            title="返回 power-knowledge.tech 站群入口"
          >
            <House className="h-4 w-4" />
            <span className="hidden lg:inline whitespace-nowrap">站群入口</span>
          </a>
          <ThemeSwitcher />
        </nav>

        <button
          className="md:hidden p-2 text-text-secondary hover:text-text-primary"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="切换导航菜单"
        >
          {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden bg-surface border-b border-border">
          <div className="px-4 py-3 space-y-1">
            {topLinks.slice(0, 1).map((link) => {
              const isActive = location.pathname === link.path
              const Icon = link.icon
              return (
                <Link key={link.path} to={link.path || '/'} onClick={() => setMobileOpen(false)} className={`flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-all ${isActive ? 'text-primary-light bg-primary-dark/30' : 'text-text-secondary hover:text-text-primary hover:bg-surface-elevated'}`}>
                  <Icon className="w-5 h-5" />
                  {link.label}
                </Link>
              )
            })}
            <NavDropdown group={calcGroup} mobile onNavigate={() => setMobileOpen(false)} />
            <NavDropdown group={toolGroup} mobile onNavigate={() => setMobileOpen(false)} />
            {topLinks.slice(1).map((link) => {
              const isActive = location.pathname === link.path
              const Icon = link.icon
              return (
                <Link key={link.path} to={link.path || '/'} onClick={() => setMobileOpen(false)} className={`flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-all ${isActive ? 'text-primary-light bg-primary-dark/30' : 'text-text-secondary hover:text-text-primary hover:bg-surface-elevated'}`}>
                  <Icon className="w-5 h-5" />
                  {link.label}
                </Link>
              )
            })}
            <a
              href="https://power-knowledge.tech/"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium text-text-secondary transition-all hover:bg-surface-elevated hover:text-text-primary"
            >
              <House className="w-5 h-5" />
              站群入口
            </a>
          </div>
        </div>
      )}
    </header>
  )
}

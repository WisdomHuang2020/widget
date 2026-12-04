import type { LucideIcon } from 'lucide-react'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'

export interface ToolCardProps {
  icon: LucideIcon
  title: string
  subtitle: string
  desc: string
  tags?: string[]
  /** 站内路由；与 href 二选一。 */
  to?: string
  /** 外部单文件工具地址；与 to 二选一。 */
  href?: string
}

/** 首页工具卡：内部工具与独立工具共用同一视觉实现。
 *  class 字符串保持与原内联 JSX 一致，避免重构时引入还原度偏差。 */
export default function ToolCard({ icon: Icon, title, subtitle, desc, tags = [], to, href }: ToolCardProps) {
  const className = 'card-surface card-surface-hover group p-6 flex flex-col'
  const content = (
    <>
      <div className="flex items-start justify-between mb-4">
        <div className="w-11 h-11 rounded-lg bg-primary-dark/50 border border-primary-light/25 flex items-center justify-center">
          <Icon className="w-5 h-5 text-primary-light" />
        </div>
        <ArrowRight className="w-5 h-5 text-text-muted group-hover:text-primary-light group-hover:translate-x-0.5 transition-all" />
      </div>
      <h3 className="text-lg font-semibold text-text-primary mb-1">{title}</h3>
      <p className="text-[11px] text-text-muted font-mono uppercase tracking-wider mb-3">
        {subtitle}
      </p>
      <p className="text-sm text-text-secondary leading-relaxed flex-1">{desc}</p>
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-4">
          {tags.map((tag) => (
            <span
              key={tag}
              className="px-2 py-0.5 rounded text-[11px] bg-surface-elevated border border-border text-text-muted"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </>
  )

  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
        {content}
      </a>
    )
  }

  return (
    <Link to={to || '/'} className={className}>
      {content}
    </Link>
  )
}

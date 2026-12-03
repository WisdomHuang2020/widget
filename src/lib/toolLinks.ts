// 独立工具放在 public/tools/，构建后由 Vite 原样复制到站点根。
// GitHub Pages 的子路径是 /widget/，链接要带首段前缀；自有域名直接用根路径。
export function toolHref(file: string): string {
  if (typeof window === 'undefined') return `/tools/${file}`
  const host = window.location.hostname
  if (host.endsWith('.github.io')) {
    const first = window.location.pathname.split('/').filter(Boolean)[0] || 'widget'
    return `/${first}/tools/${file}`
  }
  return `/tools/${file}`
}

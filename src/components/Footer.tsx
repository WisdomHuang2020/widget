import { Link } from 'react-router-dom'
import { Waves, BatteryCharging, Info, House, Palette, ScanLine, Lightbulb, Calculator, Blend, Zap, ChartColumn } from 'lucide-react'
import BrandMark from './BrandMark'
import { toolHref } from '../lib/toolLinks'

export default function Footer() {
  return (
    <footer className="bg-surface border-t border-border mt-20">
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <div className="flex items-center gap-2 mb-4">
              <BrandMark className="w-5 h-5" />
              <span className="font-bold text-text-primary">Power Widget</span>
            </div>
            <p className="text-text-secondary text-sm leading-relaxed">
              面向电源、照明与光学工程的在线工具集，涵盖切相调压、电池选型、色容差、光谱提取、UGR 眩光、多功能照明、混色温、MOS 损耗与 CPK 过程能力分析。
            </p>
            {/* 返回站群入口（2026-11-02 新增）：本站是 power-knowledge.tech 站群的子站。
                图标用 `House` —— lucide-react 0.487 里 `Home` 已改名，写 `Home` 会构建失败。
                样式全走本站已有 token，不新造颜色。 */}
            <a
              href="https://power-knowledge.tech/"
              className="mt-4 inline-flex items-center gap-2 rounded-lg border border-border bg-surface-elevated px-3.5 py-2 text-sm font-medium text-text-secondary transition-colors hover:border-primary-light/50 hover:text-primary-light"
            >
              <House className="h-4 w-4" />
              返回站群入口
            </a>
          </div>
          <div>
            <h4 className="font-semibold text-text-primary mb-4 text-sm uppercase tracking-wider">
              工具
            </h4>
            <div className="space-y-2">
              <Link
                to="/phase"
                className="flex items-center gap-2 text-text-secondary hover:text-primary-light text-sm transition-colors"
              >
                <Waves className="w-4 h-4" /> 切相调压计算器
              </Link>
              <Link
                to="/battery"
                className="flex items-center gap-2 text-text-secondary hover:text-primary-light text-sm transition-colors"
              >
                <BatteryCharging className="w-4 h-4" /> 锂电池续航与充电时间
              </Link>
              <a
                href={toolHref('color-tolerance.html')}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-text-secondary hover:text-primary-light text-sm transition-colors"
              >
                <Palette className="w-4 h-4" /> 色容差计算
              </a>
              <a
                href={toolHref('spectrum-extract.html')}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-text-secondary hover:text-primary-light text-sm transition-colors"
              >
                <ScanLine className="w-4 h-4" /> 光谱数据提取
              </a>
              <a
                href={toolHref('ugr-calculator.html')}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-text-secondary hover:text-primary-light text-sm transition-colors"
              >
                <Lightbulb className="w-4 h-4" /> UGR 眩光计算
              </a>
              <a
                href={toolHref('multi-function-lighting-calculator.html')}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-text-secondary hover:text-primary-light text-sm transition-colors"
              >
                <Calculator className="w-4 h-4" /> 多功能照明计算
              </a>
              <a
                href={toolHref('mixed-color-temperature-calculator.html')}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-text-secondary hover:text-primary-light text-sm transition-colors"
              >
                <Blend className="w-4 h-4" /> 混色温计算
              </a>
              <a
                href={toolHref('mos-loss-calculator.html')}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-text-secondary hover:text-primary-light text-sm transition-colors"
              >
                <Zap className="w-4 h-4" /> MOS 损耗计算
              </a>
              <a
                href={toolHref('cpk-calculator.html')}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-text-secondary hover:text-primary-light text-sm transition-colors"
              >
                <ChartColumn className="w-4 h-4" /> CPK 过程能力分析
              </a>
            </div>
          </div>
          <div>
            <h4 className="font-semibold text-text-primary mb-4 text-sm uppercase tracking-wider">
              说明
            </h4>
            <div className="space-y-2">
              <Link
                to="/about"
                className="flex items-center gap-2 text-text-secondary hover:text-primary-light text-sm transition-colors"
              >
                <Info className="w-4 h-4" /> 公式出处与假设
              </Link>
            </div>
          </div>
        </div>
        <div className="border-t border-border mt-8 pt-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex flex-col items-center md:items-start gap-1">
            {/* 版本串同时作为线上部署核验的指纹锚点，请勿移除或改写格式。
                与页头徽标共用同一个 __APP_VERSION__，保证两处永远一致。 */}
            <p className="text-text-muted text-sm">
              Power Widget <span className="app-version">v{__APP_VERSION__}</span> · © 2026 仅供工程计算与学习参考
            </p>
            {/* 备案信息：工信部（ICP 备案）与公安部（公安联网备案）均要求网站底部公开展示。
                ICP 在前、公安图标居中、公安备案号在后，同一行排列。
                图标路径用相对 './'：同一份 dist 要同时服务自有域名根路径与 GitHub Pages
                子路径，写成绝对 '/beian.png' 会在 Pages 子路径下 404。 */}
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-2 gap-y-1">
              <a
                href="https://beian.miit.gov.cn/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-text-muted hover:text-text-secondary text-sm transition-colors"
              >
                苏ICP备2026073104号-1
              </a>
              <a
                href="https://beian.mps.gov.cn/#/query/webSearch?code=32021402005238"
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1 text-text-muted hover:text-text-secondary text-sm transition-colors"
              >
                <img src="./beian.png" alt="" className="h-4 w-auto" />
                苏公网安备32021402005238号
              </a>
            </div>
          </div>
          {/* 2026-11-10 站群统一口径：页面上的 GitHub 源码仓库链接与图标全部移除。 */}
        </div>
        {/* 免责声明：分「工程决策」与「知识产权」两段，与站群其余站点保持同一文本。 */}
        <div className="mt-8 border-t border-border pt-6">
          <p className="text-text-muted text-xs leading-relaxed">
            <span className="font-medium text-text-secondary">免责声明：</span>
            本站为个人非商业性技术分享。全部计算结果基于公开理论模型与解析/半解析近似，
            仅供工程计算与学习研究参考，不构成设计保证，亦不替代器件数据手册、实测波形、
            仿真与第三方专业复核。任何主体引用本站内容或据此作出的工程决策，风险与责任
            由该主体自行承担；因使用本站内容所产生的间接损失，本站不予承担。
          </p>
          <p className="mt-2 text-text-muted text-xs leading-relaxed">
            站内图表、公式推导与文字内容为作者原创或基于公开资料整理，著作权归作者所有；
            文中提及的软件、标准、商标与厂商名称，权利均归各自权利人所有，仅作技术说明引用，
            不代表任何隶属、赞助或背书关系。
          </p>
        </div>
      </div>
    </footer>
  )
}

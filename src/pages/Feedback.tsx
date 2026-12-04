import { useState, useEffect, type FormEvent, type ClipboardEvent } from 'react'
import { MessageSquare, Send, CheckCircle2, AlertTriangle, Loader2, ShieldCheck, Paperclip, X, History } from 'lucide-react'
import SectionCard from '../components/SectionCard'
import { submitFeedback, fileToPayload, ApiError } from '../lib/api'
import {
  loadDraft,
  saveTextDraft,
  saveFilesDraft,
  clearDraft,
  fileFromRecord,
} from '../lib/feedbackDraft'

const PAGE_OPTIONS = [
  '首页',
  '切相调压计算器',
  '电池估算计算器',
  '关于页',
  '其它 / 未指明',
]

const MIN_LEN = 10
const MAX_LEN = 4000

// 附件限制与后端 server/index.mjs 的 ATTACH 常量保持一致。
// 前端拦一道不是"防坏人"（那由服务端负责），而是让读者在选文件时就知道超限，
// 而不是写完整篇问题描述、点了提交才被打回。
const MAX_FILES = 3
const MAX_FILE_MB = 2
const ACCEPT = 'image/png,image/jpeg,image/webp,image/gif,application/pdf,text/plain,text/csv'
/** ACCEPT 的集合形式：粘贴进来的文件绕过了 <input accept>，得在这里再拦一道。 */
const ACCEPT_SET = new Set(ACCEPT.split(',').map((s) => s.trim()))

/** 粘贴进来的截图常叫 "image.png"，起个能按时间认出来的名字。 */
function timestampName(): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}

export default function Feedback() {
  // 草稿在首次渲染就地恢复，避免"先空一下再填上"的闪烁。
  // useState 的惰性初始化只跑一次，所以 loadDraft() 全程只解析一回。
  const [draft] = useState(loadDraft)
  const [page, setPage] = useState(draft?.page || PAGE_OPTIONS[0])
  const [content, setContent] = useState(draft?.content || '')
  const [contact, setContact] = useState(draft?.contact || '')
  const [honeypot, setHoneypot] = useState('')
  const [files, setFiles] = useState<File[]>(() =>
    (draft?.files ?? []).map(fileFromRecord).filter((f): f is File => !!f),
  )
  const [fileErr, setFileErr] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [restored, setRestored] = useState(
    () => !!draft && !!(draft.content || draft.contact || draft.files.length),
  )
  const [filesSaved, setFilesSaved] = useState(true)

  // 文字每次输入即落盘：不加防抖，保证读者切走前最后一次敲的字一定存得下。
  useEffect(() => {
    saveTextDraft({ page, content, contact })
  }, [page, content, contact])

  // 附件异步转 base64 再落盘；存不下时如实标出，不假装保住了。
  useEffect(() => {
    let alive = true
    void saveFilesDraft(files).then((ok) => {
      if (alive) setFilesSaved(ok)
    })
    return () => {
      alive = false
    }
  }, [files])

  const tooShort = content.trim().length > 0 && content.trim().length < MIN_LEN

  /** 校验 + 合并附件。文件选择器与粘贴截图共用这一条路径。 */
  function addFiles(picked: File[]) {
    setFileErr('')
    if (picked.length === 0) return

    // 粘贴绕过 <input accept>，必须自己按白名单拒掉
    const badType = picked.find((f) => f.type && !ACCEPT_SET.has(f.type))
    if (badType) {
      setFileErr(`「${badType.name || '该文件'}」类型不支持。支持 PNG / JPEG / WebP / GIF / PDF / TXT / CSV。`)
      return
    }

    const merged = [...files, ...picked]
    if (merged.length > MAX_FILES) {
      setFileErr(`最多 ${MAX_FILES} 个附件。`)
      return
    }
    const tooBig = merged.find((f) => f.size > MAX_FILE_MB * 1024 * 1024)
    if (tooBig) {
      setFileErr(`「${tooBig.name}」超过 ${MAX_FILE_MB} MB，请先压缩或只截取相关部分。`)
      return
    }
    setFiles(merged)
    setRestored(false)
  }

  function handleFiles(list: FileList | null) {
    if (!list || list.length === 0) return
    addFiles(Array.from(list))
  }

  /**
   * Ctrl+V 直接把截图贴进留言区。
   * 剪贴板里有图就当附件收下并拦掉默认粘贴；没有图就让它照常粘贴文字，
   * 免得读者想贴一段日志却被我们吞掉。
   */
  function handlePaste(e: ClipboardEvent<HTMLElement>) {
    const items = e.clipboardData?.items
    if (!items) return
    const images: File[] = []
    for (let i = 0; i < items.length; i++) {
      const it = items[i]
      if (it.kind === 'file' && it.type.startsWith('image/')) {
        const f = it.getAsFile()
        if (f) images.push(f)
      }
    }
    if (images.length === 0) return
    e.preventDefault()
    // 剪贴板里的图常常叫 "image.png" 甚至没有名字，起个能认出的时间戳名
    const stamp = timestampName()
    addFiles(
      images.map((f, i) => {
        const ext = (f.type.split('/')[1] || 'png').replace('jpeg', 'jpg')
        return new File([f], `截图-${stamp}${images.length > 1 ? `-${i + 1}` : ''}.${ext}`, {
          type: f.type,
        })
      }),
    )
  }

  function removeFile(i: number) {
    setFiles(files.filter((_, j) => j !== i))
    setFileErr('')
    setRestored(false)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')

    if (content.trim().length < MIN_LEN) {
      setError(`问题描述至少 ${MIN_LEN} 个字，请写清是哪一项结果、期望值与实际值的差异。`)
      return
    }

    setSubmitting(true)
    try {
      const payloadFiles = files.length ? await Promise.all(files.map(fileToPayload)) : undefined
      await submitFeedback({
        page,
        content: content.trim(),
        contact: contact.trim() || undefined,
        website: honeypot,
        files: payloadFiles,
      })
      setDone(true)
      setContent('')
      setContact('')
      setFiles([])
      setFileErr('')
      setRestored(false)
      setFilesSaved(true)
      // 提交成功即作废草稿，别让下一条留言从上一条的残留文字开始
      clearDraft()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '网络异常，提交未成功，请稍后再试。')
    } finally {
      setSubmitting(false)
    }
  }

  if (done) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10">
        <div className="card-surface p-8 text-center">
          <CheckCircle2 className="w-12 h-12 text-success mx-auto mb-4" />
          <h1 className="text-lg font-semibold text-text-primary mb-2">已收到，谢谢</h1>
          <p className="text-sm text-text-secondary leading-relaxed max-w-md mx-auto">
            留言已提交。你的反馈不会公开展示，仅作者本人可在后台看到。
            如果能复现问题，我会核对公式与边界条件后修正。
          </p>
          <button
            onClick={() => setDone(false)}
            className="mt-6 px-4 py-2 rounded-md text-sm font-medium text-primary-light border border-primary-light/40 hover:bg-primary-dark/30 transition-colors"
          >
            再写一条
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text-primary flex items-center gap-2.5">
          <MessageSquare className="w-6 h-6 text-primary-light" />
          读者留言
        </h1>
        <p className="text-sm text-text-secondary leading-relaxed mt-2">
          本站的计算器都是工程近似工具，公式推导与边界条件可能仍有疏漏。
          如果你发现结果与手算、数据手册或实测不符，请在这里指出——
          <strong className="text-text-primary">具体到哪里不对，比“好像有问题”有用得多。</strong>
        </p>
      </div>

      <div className="p-3.5 rounded-md bg-primary-dark/25 border border-primary-light/25 flex gap-2.5">
        <ShieldCheck className="w-4 h-4 text-primary-light shrink-0 mt-0.5" />
        <p className="text-xs text-text-secondary leading-relaxed">
          留言<strong className="text-text-primary">不会公开展示</strong>，也不会出现在任何页面上。
          只有作者能在后台查看。若你留了联系方式，仅用于回复你的问题。
        </p>
      </div>

      <SectionCard title="填写反馈">
        {restored && (
          <div className="mb-5 p-3 rounded-md bg-primary-dark/25 border border-primary-light/25 flex gap-2.5">
            <History className="w-4 h-4 text-primary-light shrink-0 mt-0.5" />
            <p className="text-xs text-text-secondary leading-relaxed">
              已恢复上次未提交的内容（保存在你自己的浏览器里，7 天后自动清除）。
              不需要的话直接删掉即可。
            </p>
          </div>
        )}
        <form onSubmit={handleSubmit} onPaste={handlePaste} className="space-y-5">
          <div>
            <label htmlFor="fb-page" className="block text-xs font-medium text-text-secondary mb-1.5">
              涉及页面
            </label>
            <select
              id="fb-page"
              value={page}
              onChange={(e) => setPage(e.target.value)}
              className="input-field"
            >
              {PAGE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-baseline justify-between mb-1.5">
              <label htmlFor="fb-content" className="block text-xs font-medium text-text-secondary">
                问题描述 <span className="text-danger">*</span>
              </label>
              <span className={`text-[11px] tabular ${content.length > MAX_LEN ? 'text-danger' : 'text-text-muted'}`}>
                {content.length} / {MAX_LEN}
              </span>
            </div>
            <textarea
              id="fb-content"
              value={content}
              onChange={(e) => setContent(e.target.value.slice(0, MAX_LEN))}
              rows={8}
              placeholder={
                '建议写清四点：\n' +
                '1. 输入了什么（如 α = 60°，U₀ = 220 V）\n' +
                '2. 页面给出的结果\n' +
                '3. 你认为正确的值，以及依据（手算过程 / 数据手册页码 / 实测波形）\n' +
                '4. 若涉及公式，指出哪一步推导有问题'
              }
              className="input-field resize-y leading-relaxed"
              style={{ fontFamily: 'inherit' }}
            />
            {tooShort && (
              <p className="text-[11px] text-accent mt-1.5">再多写几个字，方便定位问题。</p>
            )}
          </div>

          <div>
            <label htmlFor="fb-contact" className="block text-xs font-medium text-text-secondary mb-1.5">
              联系方式 <span className="text-text-muted font-normal">（可选，便于回复你）</span>
            </label>
            <input
              id="fb-contact"
              type="text"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              maxLength={200}
              placeholder="邮箱 / 微信号，留空也可以"
              className="input-field"
              style={{ fontFamily: 'inherit' }}
              autoComplete="off"
            />
          </div>

          <div>
            <label htmlFor="fb-files" className="block text-xs font-medium text-text-secondary mb-1.5">
              附图 / 附件{' '}
              <span className="text-text-muted font-normal">（可选，最多 {MAX_FILES} 个，单个 ≤ {MAX_FILE_MB} MB）</span>
            </label>
            <input
              id="fb-files"
              type="file"
              multiple
              accept={ACCEPT}
              onChange={(e) => {
                handleFiles(e.target.files)
                // 清空 value：同一文件连续选两次不会触发 change，
                // 而用户往往正是在"选错了再选一次"时遇到这个问题
                e.target.value = ''
              }}
              className="block w-full text-xs text-text-secondary file:mr-3 file:cursor-pointer file:rounded-md file:border file:border-border file:bg-surface-elevated file:px-3 file:py-1.5 file:text-xs file:text-text-secondary hover:file:border-primary-light hover:file:text-primary-light"
            />
            <p className="text-[11px] text-text-muted mt-1.5 leading-relaxed">
              支持 PNG / JPEG / WebP / GIF / PDF / TXT / CSV。<strong className="text-text-secondary">截图后按 Ctrl+V 可直接粘贴进来</strong>，
              不用先存成文件。截图比文字更能说明问题，但请只截相关区域。
            </p>

            {!filesSaved && files.length > 0 && (
              <p className="text-[11px] text-accent mt-1.5 leading-relaxed">
                附件较大，未能随草稿一起保存在本地；离开本页后可能需要重新添加。文字内容已保存。
              </p>
            )}

            {files.length > 0 && (
              <ul className="mt-2 space-y-1">
                {files.map((f, i) => (
                  <li key={`${f.name}-${i}`} className="flex items-center gap-2 text-[11px] text-text-secondary">
                    <Paperclip className="w-3 h-3 shrink-0" />
                    <span className="truncate">{f.name}</span>
                    <span className="shrink-0 text-text-muted tabular">{Math.round(f.size / 1024)} KB</span>
                    <button
                      type="button"
                      onClick={() => removeFile(i)}
                      aria-label={`移除 ${f.name}`}
                      className="ml-auto shrink-0 text-text-muted hover:text-danger transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {fileErr && <p className="text-[11px] text-danger mt-1.5">{fileErr}</p>}
          </div>

          {/* 蜜罐：对真人不可见，机器人会填。填了则不计入。 */}
          <div aria-hidden="true" className="absolute opacity-0 pointer-events-none -z-10 h-0 overflow-hidden">
            <label htmlFor="fb-website">Website</label>
            <input
              id="fb-website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />
          </div>

          {error && (
            <div className="p-3 rounded-md bg-danger/10 border border-danger/30 flex gap-2.5">
              <AlertTriangle className="w-4 h-4 text-danger shrink-0 mt-0.5" />
              <p className="text-xs text-text-secondary leading-relaxed">{error}</p>
            </div>
          )}

          <div className="flex items-center justify-between gap-4 pt-1">
            <p className="text-[11px] text-text-muted leading-relaxed">
              提交即为同意作者在改进本站时参考该反馈。
            </p>
            <button
              type="submit"
              disabled={submitting || content.trim().length < MIN_LEN}
              className="shrink-0 flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium bg-primary text-white hover:bg-primary-light disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {submitting ? '提交中…' : '提交'}
            </button>
          </div>
        </form>
      </SectionCard>
    </div>
  )
}

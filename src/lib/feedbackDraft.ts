/**
 * 留言草稿本地留存。
 *
 * 读者在留言页写了一半，往往要跳到别的页面核对参数或去截图，
 * 回来时表单被 React 卸载清空——白白丢掉一整段问题描述。
 * 这里把草稿落 localStorage，路由切换、刷新、关掉浏览器再回来都还在。
 *
 * 两个键、分开存，是为了让「附件存不下」不连累「文字存得下」：
 *   · feedback-draft-v1        文字（页面/问题描述/联系方式），同步写，小 JSON
 *   · feedback-draft-files-v1  附件（base64），异步写，可能撞配额
 *
 * 附件走 localStorage 的配额只有约 5 MB。典型截图一两百 KB 无压力，
 * 但 3 张顶格 2 MB 的大图转 base64 后约 8 MB 会写不进去——这时丢附件、
 * 保文字，并且如实告诉调用方（返回 false）。宁可少留，不可假称留住了。
 *
 * 有效期 7 天：草稿不该在几个月后突然冒出来。
 */

const TEXT_KEY = 'feedback-draft-v1'
const FILES_KEY = 'feedback-draft-files-v1'
const TTL_MS = 7 * 24 * 60 * 60 * 1000

export interface DraftFileRecord {
  name: string
  mime: string
  /** data URL（含 `data:...;base64,` 前缀），便于直接还原成 File */
  dataUrl: string
}

export interface Draft {
  savedAt: number
  page: string
  content: string
  contact: string
  files: DraftFileRecord[]
}

/** 读草稿。过期、损坏、解析失败一律当没有——不留半截脏数据。 */
export function loadDraft(): Draft | null {
  let savedAt = 0
  let text: { page?: string; content?: string; contact?: string } = {}
  try {
    const raw = localStorage.getItem(TEXT_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    savedAt = Number(parsed.savedAt) || 0
    text = parsed
  } catch {
    return null
  }

  // 超期：两个键一起清，避免留下孤儿附件
  if (!savedAt || Date.now() - savedAt > TTL_MS) {
    clearDraft()
    return null
  }

  let files: DraftFileRecord[] = []
  try {
    const rawFiles = localStorage.getItem(FILES_KEY)
    if (rawFiles) {
      const parsedFiles = JSON.parse(rawFiles)
      if (Array.isArray(parsedFiles)) {
        files = parsedFiles.filter(
          (f): f is DraftFileRecord =>
            !!f && typeof f.name === 'string' && typeof f.dataUrl === 'string',
        )
      }
    }
  } catch {
    files = []
  }

  return {
    savedAt,
    page: typeof text.page === 'string' ? text.page : '',
    content: typeof text.content === 'string' ? text.content : '',
    contact: typeof text.contact === 'string' ? text.contact : '',
    files,
  }
}

/** 文字草稿同步落盘。每次输入都调，JSON 很小，写入耗时可忽略。 */
export function saveTextDraft(input: {
  page: string
  content: string
  contact: string
}): void {
  try {
    localStorage.setItem(
      TEXT_KEY,
      JSON.stringify({ savedAt: Date.now(), ...input }),
    )
  } catch {
    // 隐私模式 / 配额满：放弃留存，不影响用户继续写留言
  }
}

/**
 * 附件草稿异步落盘（File → data URL）。返回是否全部存下。
 *
 * 失败不抛错：附件本就是可选项，丢掉不该打断读者写留言，
 * 但调用方需要知道结果，所以用返回值如实告知。
 */
export function saveFilesDraft(files: File[]): Promise<boolean> {
  if (files.length === 0) {
    try {
      localStorage.removeItem(FILES_KEY)
    } catch {
      /* ignore */
    }
    return Promise.resolve(true)
  }

  return Promise.all(files.map(readAsDataUrl))
    .then((records) => {
      try {
        localStorage.setItem(FILES_KEY, JSON.stringify(records))
        return true
      } catch {
        // 配额不够：保住文字（另一个键），附件放弃
        return false
      }
    })
    .catch(() => false)
}

/** 提交成功后清空，下次进来是干净表单。 */
export function clearDraft(): void {
  try {
    localStorage.removeItem(TEXT_KEY)
    localStorage.removeItem(FILES_KEY)
  } catch {
    /* ignore */
  }
}

/** 把草稿里的附件记录还原成可提交的 File。同步：data URL 解码不涉及 I/O。 */
export function fileFromRecord(rec: DraftFileRecord): File | null {
  try {
    const comma = rec.dataUrl.indexOf(',')
    if (comma < 0) return null
    const head = rec.dataUrl.slice(0, comma)
    const mime = /data:([^;,]+)/.exec(head)?.[1] || 'application/octet-stream'
    const bin = atob(rec.dataUrl.slice(comma + 1))
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    return new File([bytes], rec.name, { type: mime })
  } catch {
    return null
  }
}

function readAsDataUrl(f: File): Promise<DraftFileRecord> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () =>
      resolve({
        name: f.name,
        mime: f.type || 'application/octet-stream',
        dataUrl: String(reader.result || ''),
      })
    reader.onerror = () => reject(new Error('读取文件失败'))
    reader.readAsDataURL(f)
  })
}

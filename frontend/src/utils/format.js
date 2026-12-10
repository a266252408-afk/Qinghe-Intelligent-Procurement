const currencyFormatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 })
const numberFormatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 })

/** 金额格式化：140700 -> "¥ 140,700"；空值返回 "-"。 */
export function formatCurrency(value, symbol = '¥') {
  if (value === null || value === undefined || value === '') return '-'
  const num = Number(value)
  if (Number.isNaN(num)) return '-'
  return `${symbol} ${currencyFormatter.format(num)}`
}

/** 普通数字格式化：保留千分位，最多两位小数。 */
export function formatNumber(value) {
  if (value === null || value === undefined || value === '') return '-'
  const num = Number(value)
  if (Number.isNaN(num)) return '-'
  return numberFormatter.format(num)
}

function pad(value) {
  return String(value).padStart(2, '0')
}

// 后端 SQLite 保存 UTC 但返回的时间串不带时区（如 2026-12-10T07:30:00），
// 直接 new Date 会被当成本地时间，需要显式按 UTC 解析
const NAIVE_DATETIME = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/

function toDate(value, assumeUtc = false) {
  if (!value) return null
  let input = value
  if (assumeUtc && typeof value === 'string' && NAIVE_DATETIME.test(value.trim())) {
    input = `${value.trim().replace(' ', 'T')}Z`
  }
  const date = new Date(input)
  return Number.isNaN(date.getTime()) ? null : date
}

/**
 * 设计稿短日期："12-08 09:20"；可选年份输出 "2026-12-08 09:20"。
 * assumeUtc：无时区后缀的服务端时间按 UTC 解析（created_at 等后端生成字段）。
 */
export function formatDate(value, { withYear = false, assumeUtc = false } = {}) {
  const date = toDate(value, assumeUtc)
  if (!date) return '-'
  const monthDay = `${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`
  return withYear ? `${date.getFullYear()}-${monthDay} ${time}` : `${monthDay} ${time}`
}

/** 只要日期："12-08"；可选年份。 */
export function formatDateOnly(value, { withYear = false, assumeUtc = false } = {}) {
  const date = toDate(value, assumeUtc)
  if (!date) return '-'
  const monthDay = `${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  return withYear ? `${date.getFullYear()}-${monthDay}` : monthDay
}

/** 本地当天日期，格式 YYYY-MM-DD，用于日期选择器默认值。 */
export function today() {
  const date = new Date()
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

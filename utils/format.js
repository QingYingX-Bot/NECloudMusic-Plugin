const DATE_FORMATTER = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false
})

export function accountTitle(account) {
  return `${account.label || account.name || account.userId}#${account.id}`
}

export function accountStatusText(account) {
  const login = account.login || {}
  if (login.text) return login.text
  return {
    valid: '已登录',
    invalid: '登录失效',
    pending: '扫码中',
    unchecked: '未验证'
  }[login.status] || login.status || ''
}

export function durationText(ms) {
  if (ms === undefined || ms === null || ms === '') return '未知'
  const number = Number(ms)
  if (!Number.isFinite(number)) return String(ms)
  const total = Math.max(0, Math.floor(number / 1000))
  const days = Math.floor(total / 86400)
  const hours = Math.floor((total % 86400) / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  return `${days}天${hours}小时${minutes}分钟${seconds}秒`
}

export function timeText(ms) {
  if (!ms) return '未知'
  const number = Number(ms)
  const date = Number.isFinite(number) ? new Date(number) : new Date(ms)
  if (Number.isNaN(date.getTime())) return '未知'
  const parts = DATE_FORMATTER.formatToParts(date)
  const map = Object.fromEntries(parts.map((item) => [item.type, item.value]))
  return `${map.year}-${map.month}-${map.day} ${map.hour}:${map.minute}:${map.second}`
}

export function boolText(value) {
  if (value === undefined) return '未知'
  return value ? '是' : '否'
}

export function numberText(value) {
  return value === undefined || value === null ? 0 : value
}

export function objectPayload(value) {
  return value && typeof value === 'object' ? value : {}
}

export function hasObjectKeys(value) {
  return value && typeof value === 'object' && Object.keys(value).length > 0
}

import { apiPost, encodePath, getTask } from './apiClient.js'
import { loadApiConfig } from './configStore.js'
import { getUserState, normalizeAccount } from './accountStore.js'

export const QR_LOGIN_TIMEOUT_SECONDS = 180

export async function createQrLoginSession(ownerId) {
  if (!ownerId) throw new Error('无法获取平台用户ID')
  const data = await apiPost(`/api/users/${encodePath(ownerId)}/qr-login`, {})
  const taskId = data?.task?.id
  const loginUrl = data?.qr?.loginUrl
  if (!taskId || !loginUrl) throw new Error('创建扫码任务失败：后端未返回二维码信息')
  return {
    taskId,
    key: data.qr.key || taskId,
    loginUrl,
    qrImageBase64: normalizeBase64(data.qr.qrImageDataUrl || data.qr.qrImageBase64),
    expiresIn: Number(data.qr.expiresIn || QR_LOGIN_TIMEOUT_SECONDS)
  }
}

export async function waitQrLogin(options = {}) {
  if (!options.taskId) throw new Error('扫码任务不存在')
  const config = loadApiConfig()
  const timeoutMs = Number(options.expiresIn || QR_LOGIN_TIMEOUT_SECONDS) * 1000
  const deadline = Date.now() + timeoutMs
  while (Date.now() <= deadline) {
    const data = await getTask(options.taskId)
    const task = data?.task
    if (!task || typeof task !== 'object') throw new Error('后端任务响应格式异常')
    if (task.status === 'success') {
      const account = data?.result?.account
        ? normalizeAccount(data.result.account, { ownerId: options.ownerId, current: true })
        : (await getUserState(options.ownerId)).account
      if (!account) throw new Error('扫码登录成功但后端未返回当前账号')
      return account
    }
    if (task.status === 'failed') {
      throw new Error(errorMessage(task.error) || task.message || '扫码登录失败')
    }
    await wait(config.taskPollIntervalMs)
  }

  throw new Error(`扫码登录超时，请在 ${QR_LOGIN_TIMEOUT_SECONDS} 秒内完成扫码确认`)
}

function errorMessage(error) {
  if (!error) return ''
  if (typeof error === 'string') return error
  return error.message || error.reason || error.detail || ''
}

function normalizeBase64(value) {
  const text = String(value || '').trim()
  if (!text) return ''
  if (text.startsWith('base64://')) return text
  const dataUrlMatch = text.match(/^data:image\/[^;]+;base64,(.+)$/)
  return `base64://${dataUrlMatch ? dataUrlMatch[1] : text}`
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

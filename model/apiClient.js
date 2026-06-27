import http from 'node:http'
import https from 'node:https'
import { loadApiConfig } from './configStore.js'

export async function apiGet(path, options = {}) {
  return apiRequest('GET', path, options)
}

export async function apiPost(path, body = {}, options = {}) {
  return apiRequest('POST', path, { ...options, body })
}

export async function apiPut(path, body = {}, options = {}) {
  return apiRequest('PUT', path, { ...options, body })
}

export async function apiDelete(path, options = {}) {
  return apiRequest('DELETE', path, options)
}

export async function getTask(taskId) {
  return apiGet(`/api/tasks/${encodePath(taskId)}`)
}

export async function runUserTask(ownerId, type, body = {}, options = {}) {
  const data = await apiPost(`/api/users/${encodePath(ownerId)}/tasks/${encodePath(type)}`, body)
  const task = data?.task
  if (!task?.id || !task?.type) throw new Error('后端未返回任务信息')
  return waitTaskOutcome(task, options)
}

async function waitTask(taskId, options = {}) {
  const config = loadApiConfig()
  const timeoutMs = Number(options.timeoutMs || config.taskTimeoutSeconds * 1000)
  const intervalMs = Number(options.intervalMs || config.taskPollIntervalMs)
  const deadline = Date.now() + timeoutMs
  while (Date.now() <= deadline) {
    const data = await getTask(taskId)
    const task = data?.task
    if (!task || typeof task !== 'object') throw new Error('后端任务响应格式异常')
    if (task.status === 'success') return data.result || {}
    if (task.status === 'failed') throw new Error(errorMessage(task.error) || task.message || '任务执行失败')
    await wait(intervalMs)
  }

  throw new Error('任务等待超时，请稍后查询状态或重试')
}

async function waitTaskOutcome(task, options) {
  try {
    const result = await waitTask(task.id, options)
    return {
      type: task.type,
      taskId: task.id,
      status: 'success',
      result
    }
  } catch (error) {
    return {
      type: task.type,
      taskId: task.id,
      status: 'failed',
      error: error?.message || String(error)
    }
  }
}

function errorMessage(error) {
  if (!error) return ''
  if (typeof error === 'string') return error
  return error.message || error.reason || error.detail || ''
}

export function encodePath(value) {
  return encodeURIComponent(String(value ?? '').trim())
}

async function apiRequest(method, path, options = {}) {
  const config = loadApiConfig()
  if (options.auth !== false && !config.apiKey) {
    throw new Error('API Key 未配置，请编辑 plugins/NECloudMusic-Plugin/config/config.yaml')
  }

  const response = await requestJson(config, method, path, options)
  if (!response || typeof response !== 'object' || !Object.prototype.hasOwnProperty.call(response, 'code')) {
    throw new Error('后端响应格式异常')
  }
  if (Number(response.code) !== 200) {
    throw new Error(response.message || `后端返回错误：${response.code}`)
  }
  return response.data
}

function requestJson(config, method, path, options) {
  return new Promise((resolve, reject) => {
    const url = new URL(`${config.baseUrl}${path}`)
    const body = options.body === undefined ? null : Buffer.from(JSON.stringify(options.body))
    const headers = {
      Accept: 'application/json'
    }
    if (options.auth !== false) headers.Authorization = `Bearer ${config.apiKey}`
    if (body) {
      headers['Content-Type'] = 'application/json'
      headers['Content-Length'] = body.length
    }

    const client = url.protocol === 'https:' ? https : http
    const req = client.request({
      hostname: url.hostname,
      port: url.port,
      path: `${url.pathname}${url.search}`,
      method,
      headers
    }, (res) => {
      const chunks = []
      res.on('data', (chunk) => chunks.push(chunk))
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8')
        try {
          resolve(JSON.parse(text || '{}'))
        } catch {
          reject(new Error(`后端返回非 JSON 响应：HTTP ${res.statusCode}`))
        }
      })
    })
    req.on('error', (error) => {
      reject(new Error(`无法连接 Free30Time 后端：${error.message}`))
    })
    if (body) req.write(body)
    req.end()
  })
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

import { runUserTask } from './apiClient.js'

const TASK_LABELS = {
  'free30-complete': '免费听完整流程',
  'jigsaw-complete': '拼图完整流程'
}

export async function runFreeListenComplete(account, options = {}) {
  return runCompleteTask(account, 'free30', 'free30-complete', {
    adType: options.adType || 'all'
  })
}

export async function runJigsawComplete(account, options = {}) {
  return runCompleteTask(account, 'jigsaw', 'jigsaw-complete', {
    jigsawRounds: options.jigsawRounds || 1
  })
}

async function runCompleteTask(account, type, expectedType, body = {}) {
  const outcome = await runUserTask(account.ownerId, type, body)
  return {
    account,
    ...requiredResult(outcome, expectedType)
  }
}

function requiredResult(outcome, type) {
  if (outcome?.type && outcome.type !== type) {
    throw new Error(`${TASK_LABELS[type]}任务类型异常：${outcome.type}`)
  }
  if (outcome?.status === 'success') return outcome.result
  const message = outcome?.error || '后端未返回任务结果'
  throw new Error(`${TASK_LABELS[type]}查询失败：${message}`)
}

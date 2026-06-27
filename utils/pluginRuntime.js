import { getUserState } from '../model/accountStore.js'

const running = new Set()

const USER_NOTICE_PREFIXES = [
  '暂无当前账号',
  '账号序号不存在',
  '格式：',
  '无法获取平台用户ID',
  '当前账号不存在',
  '当前账号登录状态',
  '当前账号已有同类任务执行中',
  '网易云账号'
]

export function ownerIdFromEvent(event) {
  const id = event?.user_id || event?.sender?.user_id || event?.member?.user_id || event?.member?.uin
  if (!id) throw new Error('无法获取平台用户ID')
  return String(id)
}

export async function requireCurrentAccount(event) {
  const state = await getUserState(ownerIdFromEvent(event))
  const account = state?.account
  if (!account) throw new Error('暂无当前账号，请使用 #ncm登录 添加账号')
  return account
}

export async function safeReply(context, factory) {
  try {
    const message = await factory()
    await context.reply(message, true)
  } catch (error) {
    const message = error?.message || String(error)
    if (isUserNotice(message)) {
      await context.reply(message, true)
      return true
    }
    logger.error(`[NECloudMusic] ${error?.stack || error}`)
    await context.reply(`执行失败：${message}`, true)
  }
  return true
}

export async function runWithLock(key, task) {
  if (running.has(key)) throw new Error('当前账号已有同类任务执行中')
  running.add(key)
  try {
    return await task()
  } finally {
    running.delete(key)
  }
}

export async function recallSentMessage(context, message) {
  const event = context.e
  const messageId = message?.message_id || message?.data?.message_id || message?.id || ''
  if (!messageId) return false
  const recall = event.group?.recallMsg || event.friend?.recallMsg || event.bot?.recallMsg
  if (!recall) return false
  try {
    await recall.call(event.group || event.friend || event.bot, messageId)
    return true
  } catch (error) {
    logger.warn(`[NECloudMusic] 临时消息撤回失败：${error?.message || error}`)
    return false
  }
}

function isUserNotice(message) {
  return USER_NOTICE_PREFIXES.some((item) => String(message || '').startsWith(item))
}

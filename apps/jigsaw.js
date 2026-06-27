import plugin from '../../../lib/plugins/plugin.js'
import { runJigsawComplete } from '../model/taskService.js'
import { accountTitle, durationText, numberText, objectPayload, timeText } from '../utils/format.js'
import { ownerIdFromEvent, requireCurrentAccount, runWithLock, safeReply } from '../utils/pluginRuntime.js'

export class NECloudMusicJigsaw extends plugin {
  constructor() {
    super({
      name: 'NECloudMusicJigsaw',
      dsc: '网易云音乐拼图完整流程',
      event: 'message',
      priority: 50,
      rule: [
        { reg: '^#ncm拼图(?:\\s+.*)?$', fnc: 'claimJigsaw' }
      ]
    })
  }

  async claimJigsaw() {
    return safeReply(this, async () => {
      const ownerId = ownerIdFromEvent(this.e)
      const options = parseJigsawMessage(this.e.msg)
      const account = await requireCurrentAccount(this.e)
      const result = await runWithLock(`jigsaw:${ownerId}:${account.id}`, async () => {
        await this.reply(formatJigsawCompleteStart(account, options), true)
        try {
          return await runJigsawComplete(account, options)
        } catch (error) {
          logger.warn(`[NECloudMusic] 拼图任务失败：${error?.message || error}`)
          return { account, error }
        }
      })
      if (result.error) return formatJigsawCompleteError(result.account)
      return formatJigsawCompleteResult(result)
    })
  }
}

function parseJigsawMessage(msg) {
  const match = String(msg || '').trim().match(/^#ncm拼图(?:\s+([0-9]+))?$/)
  if (!match) throw new Error('格式：#ncm拼图 [轮数]')
  return {
    jigsawRounds: normalizeJigsawRounds(match[1] || 1)
  }
}

function formatJigsawCompleteStart(account, options = {}) {
  return [
    '网易云拼图完整流程开始',
    `当前账号：${accountTitle(account)}`,
    `轮数：${options.jigsawRounds || 1}`,
    '正在检查登录、会员并执行拼图流程，请稍候'
  ].join('\n')
}

function formatJigsawCompleteResult(result) {
  const jigsaw = objectPayload(result.jigsaw)
  const claim = objectPayload(jigsaw.claim)
  const status = objectPayload(jigsaw.status)
  const free = objectPayload(result.free)
  const before = objectPayload(free.before)
  const after = objectPayload(free.after)
  const lines = [
    `当前账号：${accountTitle(result.account)}`,
    `用户ID：${result.account.userId}`
  ]
  if (isJigsawFinished(jigsaw, status)) {
    lines.push('', jigsaw.reason || '拼图今日已结束')
    appendJigsawProgress(lines, status)
    appendFreeBefore(lines, before)
    return lines.join('\n')
  }
  if (claim.success) {
    lines.push('')
    if (claim.amount !== undefined) lines.push(`获得权益：${claim.amount}${claim.unit || ''}`)
    if (before.remainingText || before.remainingMs !== undefined) lines.push(`领取前：${before.remainingText || durationText(before.remainingMs)}`)
    if (after.remainingText || after.remainingMs !== undefined) lines.push(`领取后：${after.remainingText || durationText(after.remainingMs)}`)
    if (after.endTimeText || after.endTime) lines.push(`到期时间：${after.endTimeText || timeText(after.endTime)}`)
    return lines.join('\n')
  }
  lines.push('', '拼图未领取')
  appendJigsawProgress(lines, status)
  if (claim.amount !== undefined) {
    lines.push(`获得权益：${claim.amount}${claim.unit || '小时'}`)
  } else {
    lines.push('获得权益：0小时')
  }
  return lines.join('\n')
}

function formatJigsawCompleteError(account) {
  return [
    `当前账号：${accountTitle(account)}`,
    `用户ID：${account.userId}`,
    '',
    '拼图失败'
  ].join('\n')
}

function isJigsawFinished(jigsaw, status) {
  return jigsaw.finished === true || status.status === 'TOMORROW'
}

function appendJigsawProgress(lines, status) {
  if (status.unlockNum !== undefined || status.total !== undefined) {
    lines.push(`已点亮：${numberText(status.unlockNum)}/${numberText(status.total)}`)
  }
}

function appendFreeBefore(lines, before) {
  if (before.remainingText || before.remainingMs !== undefined) {
    lines.push(`剩余免费听：${before.remainingText || durationText(before.remainingMs)}`)
  }
  if (before.endTimeText || before.endTime) lines.push(`到期时间：${before.endTimeText || timeText(before.endTime)}`)
}

function normalizeJigsawRounds(value) {
  const rounds = Number(value || 1)
  if (!Number.isFinite(rounds) || rounds <= 0) return 1
  return Math.min(Math.floor(rounds), 2)
}

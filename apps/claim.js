import plugin from '../../../lib/plugins/plugin.js'
import { runFreeListenComplete } from '../model/taskService.js'
import { accountTitle, boolText, durationText, hasObjectKeys, numberText, objectPayload, timeText } from '../utils/format.js'
import { ownerIdFromEvent, requireCurrentAccount, runWithLock, safeReply } from '../utils/pluginRuntime.js'

export class NECloudMusicClaim extends plugin {
  constructor() {
    super({
      name: 'NECloudMusicClaim',
      dsc: '网易云音乐免费听完整流程',
      event: 'message',
      priority: 50,
      rule: [
        { reg: '^#ncm领时长(?:\\s+.*)?$', fnc: 'claim' }
      ]
    })
  }

  async claim() {
    return safeReply(this, async () => {
      const ownerId = ownerIdFromEvent(this.e)
      const options = parseClaimMessage(this.e.msg)
      const account = await requireCurrentAccount(this.e)
      const result = await runWithLock(`free30:${ownerId}:${account.id}`, async () => {
        await this.reply(formatFreeCompleteStart(account, options), true)
        try {
          return await runFreeListenComplete(account, options)
        } catch (error) {
          logger.warn(`[NECloudMusic] 领时长任务失败：${error?.message || error}`)
          return { account, error }
        }
      })
      if (result.error) return formatFreeCompleteError(result.account, result.error)
      return formatFreeCompleteResult(result)
    })
  }
}

function parseClaimMessage(msg) {
  const match = String(msg || '').trim().match(/^#ncm领时长(?:\s+(即领|跳转))?$/)
  if (!match) throw new Error('格式：#ncm领时长 [即领|跳转]')
  return {
    adType: claimAdType(match[1] || '')
  }
}

function formatFreeCompleteStart(account, options = {}) {
  return [
    '网易云免费听完整流程开始',
    `当前账号：${accountTitle(account)}`,
    `模式：${claimOptionTypeText(options.adType)}`,
    '正在检查登录、会员并执行免费听领取，请稍候'
  ].join('\n')
}

function formatFreeCompleteResult(result) {
  const free30 = objectPayload(result.free)
  const gain = objectPayload(free30.gain)
  const ad = objectPayload(free30.ad)
  const before = objectPayload(free30.before)
  const after = objectPayload(free30.after)
  const lines = [
    `当前账号：${accountTitle(result.account)}`,
    `用户ID：${result.account.userId}`
  ]
  if (!gain.success && !isNoReward(ad, gain)) {
    lines.push('', '领时长失败')
    return lines.join('\n')
  }
  if (!gain.success) {
    lines.push('', '未命中可领取广告', '')
    appendFreeStatusSummary(lines, before)
    return lines.join('\n')
  }
  lines.push('')
  if (ad.modeText) lines.push(`广告：${ad.modeText}`)
  if (ad.selectedCount !== undefined || ad.candidateCount !== undefined) {
    lines.push(`广告筛选：选中 ${numberText(ad.selectedCount)} / 候选 ${numberText(ad.candidateCount)}`)
  }
  if (gain.totalAmount !== undefined) lines.push(`获得时长：${gain.totalAmount}${gain.unit || ''}`)
  lines.push('')
  if (before.remainingText || before.remainingMs !== undefined) lines.push(`领取前：${before.remainingText || durationText(before.remainingMs)}`)
  if (after.remainingText || after.remainingMs !== undefined) lines.push(`领取后：${after.remainingText || durationText(after.remainingMs)}`)
  if (after.endTimeText || after.endTime) lines.push(`到期时间：${after.endTimeText || timeText(after.endTime)}`)
  if (after.upperLimit !== undefined) lines.push(`达到上限：${boolText(after.upperLimit)}`)
  return lines.join('\n')
}

function formatFreeCompleteError(account, error) {
  return [
    `当前账号：${accountTitle(account)}`,
    `用户ID：${account.userId}`,
    '',
    String(error?.message || error || '').includes('超时') ? '领时长超时' : '领时长失败'
  ].join('\n')
}

function appendFreeStatusSummary(lines, status) {
  if (!hasObjectKeys(status)) return
  if (status.remainingText || status.remainingMs !== undefined) {
    lines.push(`剩余免费听：${status.remainingText || durationText(status.remainingMs)}`)
  }
  if (status.endTimeText || status.endTime) lines.push(`到期时间：${status.endTimeText || timeText(status.endTime)}`)
  if (status.upperLimit !== undefined) lines.push(`达到上限：${boolText(status.upperLimit)}`)
}

function isNoReward(ad, gain) {
  return ad.selectedCount === 0 || gain.count === 0
}

function claimAdType(value) {
  if (value === '即领') return 'click'
  if (value === '跳转') return 'stay'
  return 'all'
}

function claimOptionTypeText(adType = 'all') {
  return {
    click: '即领（点击一下）',
    stay: '跳转（点击后停留）',
    all: '全部可领取广告'
  }[adType] || '全部可领取广告'
}

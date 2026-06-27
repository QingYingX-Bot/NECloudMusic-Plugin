import plugin from '../../../lib/plugins/plugin.js'
import {
  deleteAccount,
  getAccounts,
  getUserState,
  resolveAccountByIndex,
  switchCurrentAccount
} from '../model/accountStore.js'
import { accountStatusText, boolText, durationText, timeText } from '../utils/format.js'
import { ownerIdFromEvent, safeReply } from '../utils/pluginRuntime.js'

export class NECloudMusicAccount extends plugin {
  constructor() {
    super({
      name: 'NECloudMusicAccount',
      dsc: '网易云音乐账号查询',
      event: 'message',
      priority: 50,
      rule: [
        { reg: '^#ncm账号$', fnc: 'currentAccount' },
        { reg: '^#ncm删除账号(?:\\s+.*)?$', fnc: 'deleteAccount' },
        { reg: '^#ncm切换账号(?:\\s+.*)?$', fnc: 'switchAccount' },
        { reg: '^#ncm账号列表$', fnc: 'accounts' }
      ]
    })
  }

  async accounts() {
    return safeReply(this, async () => formatAccountList(await getAccounts(ownerIdFromEvent(this.e))))
  }

  async currentAccount() {
    return safeReply(this, async () => formatUserState(await getUserState(ownerIdFromEvent(this.e))))
  }

  async switchAccount() {
    return safeReply(this, async () => {
      const ownerId = ownerIdFromEvent(this.e)
      const index = parseAccountIndex(this.e.msg, '切换账号')
      const { account } = await resolveAccountByIndex(ownerId, index)
      const current = await switchCurrentAccount(ownerId, account.id)
      return formatSwitchAccount(current)
    })
  }

  async deleteAccount() {
    return safeReply(this, async () => {
      const ownerId = ownerIdFromEvent(this.e)
      const index = parseAccountIndex(this.e.msg, '删除账号')
      const { account } = await resolveAccountByIndex(ownerId, index)
      const result = await deleteAccount(ownerId, account.id)
      return formatDeleteAccount(account, result.currentAccount)
    })
  }
}

function parseAccountIndex(msg, command) {
  const match = String(msg || '').trim().match(new RegExp(`^#ncm${command}\\s+([0-9]+)$`))
  if (!match) throw new Error(`格式：#ncm${command} <序号>`)
  const index = Number(match[1])
  if (!Number.isInteger(index) || index <= 0) throw new Error('账号序号不存在')
  return index
}

function formatAccountList(accounts = []) {
  if (!accounts.length) return '网易云账号列表\n暂无账号\n使用 #ncm登录 添加账号'
  const lines = ['网易云账号列表']
  accounts.forEach((account, index) => {
    lines.push('', `${account.current ? '[当前] ' : ''}${account.index || index + 1}. ${account.name}`)
    appendAccountBaseLines(lines, account)
  })
  return lines.join('\n')
}

function formatUserState(state) {
  const account = state?.account
  if (!account) return '网易云账号\n暂无当前账号\n使用 #ncm登录 添加账号'
  const lines = [
    '网易云账号状态',
    `当前账号：${account.name}`,
    `账号ID：${account.id}`
  ]
  appendAccountStatusLines(lines, account)
  appendVipState(lines, state.vip)
  appendFreeState(lines, state.free)
  appendJigsawState(lines, state.jigsaw)
  appendDiagnosticsState(lines, state.diagnostics)
  return lines.join('\n')
}

function formatSwitchAccount(account) {
  if (!account) return '账号切换完成\n暂无当前账号'
  return [
    '账号切换成功',
    `当前账号：${account.name}`,
    `账号ID：${account.id}`,
    `状态：${accountStatusText(account) || '未知'}`
  ].join('\n')
}

function formatDeleteAccount(deleted, current) {
  const lines = [
    '账号删除成功',
    `已删除：${deleted.name}`,
    `账号ID：${deleted.id}`
  ]
  if (current) {
    lines.push('', `当前账号：${current.name}`, `账号ID：${current.id}`)
    const status = accountStatusText(current)
    if (status) lines.push(`状态：${status}`)
  } else {
    lines.push('', '暂无当前账号')
  }
  return lines.join('\n')
}

function appendAccountBaseLines(lines, account) {
  lines.push(`账号ID：${account.id}`)
  appendAccountStatusLines(lines, account)
}

function appendAccountStatusLines(lines, account) {
  const status = accountStatusText(account)
  if (status) lines.push(`状态：${status}`)
  if (account.credential?.hasCookie !== undefined) lines.push(`Cookie：${account.credential.hasCookie ? '已保存' : '缺失'}`)
  if (account.credential?.hasCheckToken !== undefined) {
    lines.push(`Token：${account.credential.hasCheckToken ? '已保存' : '缺失'}`)
  }
}

function appendVipState(lines, vip = {}) {
  if (!vip) {
    lines.push('', 'VIP状态：未确认')
    return
  }
  lines.push('', `VIP状态：${vip.text || (vip.active ? '是' : '否')}`)
  if (vip.vipType !== null && vip.vipType !== undefined) lines.push(`VIP类型：${vip.vipType}`)
  if (vip.expireTimeText) lines.push(`VIP到期时间：${vip.expireTimeText}`)
}

function appendFreeState(lines, free = {}) {
  lines.push('', '免费听状态：')
  if (!free) {
    lines.push('未确认')
    return
  }
  if (free.title) lines.push(`标题：${free.title}`)
  if (free.actionTitle) lines.push(`操作：${free.actionTitle}`)
  if (free.remainingText || free.remainingMs !== undefined) {
    lines.push(`剩余免费听：${free.remainingText || durationText(free.remainingMs)}`)
  }
  if (free.endTimeText || free.endTime) lines.push(`到期时间：${free.endTimeText || timeText(free.endTime)}`)
  if (free.upperLimit !== undefined) lines.push(`达到上限：${boolText(free.upperLimit)}`)
  const next = free.next && typeof free.next === 'object' ? free.next : {}
  if (next.amount !== undefined) lines.push(`下次可领：${next.amount}${next.unit || ''}`)
  if (next.actionTitle) lines.push(`下次操作：${next.actionTitle}`)
}

function appendJigsawState(lines, jigsaw = {}) {
  lines.push('', '拼图状态：')
  if (!jigsaw) {
    lines.push('未确认')
    return
  }
  if (jigsaw.title) lines.push(`标题：${jigsaw.title}`)
  if (jigsaw.subTitle) lines.push(`说明：${jigsaw.subTitle}`)
  if (jigsaw.unlockNum !== undefined) {
    const total = jigsaw.total !== undefined ? `/${jigsaw.total}` : ''
    lines.push(`已点亮：${jigsaw.unlockNum}${total}`)
  }
  if (jigsaw.status) lines.push(`状态：${jigsawStatusText(jigsaw.status)}`)
  if (jigsaw.actionTitle) lines.push(`操作：${jigsaw.actionTitle}`)
  if (jigsaw.canClaim !== undefined) lines.push(`可领取：${boolText(jigsaw.canClaim)}`)
}

function appendDiagnosticsState(lines, diagnostics = {}) {
  if (!diagnostics || diagnostics.ready !== false) return
  const missing = Array.isArray(diagnostics.missing) ? diagnostics.missing : []
  const warnings = Array.isArray(diagnostics.warnings) ? diagnostics.warnings : []
  lines.push('', '运行配置：缺失')
  if (missing.length) lines.push(`缺失项：${missing.join('，')}`)
  if (warnings.length) lines.push(`提示：${warnings.join('，')}`)
  lines.push('请运行 getconfig 补齐配置')
}

function jigsawStatusText(status) {
  return {
    GAIN: '可领取',
    UNLOCK: '进行中',
    TOMORROW: '今日已结束'
  }[status] || status
}

import plugin from '../../../lib/plugins/plugin.js'
import { segment } from 'oicq'
import { QR_LOGIN_TIMEOUT_SECONDS, createQrLoginSession, waitQrLogin } from '../model/qrLoginService.js'
import { accountStatusText, accountTitle } from '../utils/format.js'
import { ownerIdFromEvent, recallSentMessage, safeReply } from '../utils/pluginRuntime.js'

export class NECloudMusicLogin extends plugin {
  constructor() {
    super({
      name: 'NECloudMusicLogin',
      dsc: '网易云音乐扫码登录',
      event: 'message',
      priority: 50,
      rule: [
        { reg: '^#ncm(?:登录|扫码登[录陆])$', fnc: 'scanLogin' }
      ]
    })
  }

  async scanLogin() {
    return safeReply(this, async () => {
      const ownerId = ownerIdFromEvent(this.e)
      const session = await createQrLoginSession(ownerId)
      let qrMessage = null
      try {
        qrMessage = await this.reply([
          `请使用网易云音乐 App 扫码确认\n请在 ${QR_LOGIN_TIMEOUT_SECONDS} 秒内完成`,
          segment.image(session.qrImageBase64)
        ], true)
      } catch (error) {
        logger.warn(`[NECloudMusic] 二维码图片发送失败，已保留扫码链接：${error?.message || error}`)
        qrMessage = await this.reply(`请使用网易云音乐 App 扫码确认\n请在 ${QR_LOGIN_TIMEOUT_SECONDS} 秒内完成\n扫码链接：${session.loginUrl}`, true)
      }
      let qrRecalled = false
      try {
        const account = await waitQrLogin({
          ownerId,
          taskId: session.taskId,
          expiresIn: session.expiresIn
        })
        if (!qrRecalled) await recallSentMessage(this, qrMessage)
        qrRecalled = true
        return formatScanLoginSuccess(account)
      } catch (error) {
        if (!qrRecalled) await recallSentMessage(this, qrMessage)
        return formatScanLoginError(error)
      }
    })
  }
}

function formatScanLoginSuccess(account) {
  return [
    '扫码登录成功',
    `当前账号：${accountTitle(account)}`,
    `用户ID：${account.userId}`,
    `状态：${accountStatusText(account) || '已登录'}`
  ].join('\n')
}

function formatScanLoginError(error) {
  const message = error?.message || String(error || '')
  if (message.includes('超时')) {
    return [
      '扫码登录超时',
      `请在 ${QR_LOGIN_TIMEOUT_SECONDS} 秒内完成扫码确认`,
      '处理：重新发送 #ncm登录'
    ].join('\n')
  }
  return [
    '扫码登录失败',
    `原因：${message || '扫码登录失败'}`,
    '处理：重新发送 #ncm登录'
  ].join('\n')
}

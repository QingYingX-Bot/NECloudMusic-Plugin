import plugin from '../../../lib/plugins/plugin.js'

const HELP_TEXT = [
  'NECloudMusic 命令',
  '',
  '日常',
  '#ncm帮助',
  '#ncm登录',
  '#ncm领时长 [即领|跳转]',
  '#ncm拼图 [轮数]',
  '',
  '账号',
  '#ncm账号',
  '#ncm删除账号 <序号>',
  '#ncm切换账号 <序号>',
  '#ncm账号列表'
].join('\n')

export class NECloudMusic extends plugin {
  constructor() {
    super({
      name: 'NECloudMusic',
      dsc: '网易云音乐免费听',
      event: 'message',
      priority: 50,
      rule: [
        { reg: '^#ncm帮助$', fnc: 'help' }
      ]
    })
  }

  async help() {
    await this.reply(HELP_TEXT, true)
    return true
  }
}

import fs from 'node:fs'

const appDir = './plugins/NECloudMusic-Plugin/apps'
const files = fs.existsSync(appDir)
  ? fs.readdirSync(appDir).filter((file) => file.endsWith('.js')).sort()
  : []

logger.info('NECloudMusic-Plugin 载入成功')

const loaded = await Promise.allSettled(files.map((file) => import(`./apps/${file}`)))
const apps = {}

for (const index in files) {
  const name = files[index].replace(/\.js$/, '')
  if (loaded[index].status !== 'fulfilled') {
    logger.error(`NECloudMusic-Plugin 载入失败：${logger.red(name)}`)
    logger.error(loaded[index].reason)
    continue
  }
  apps[name] = loaded[index].value[Object.keys(loaded[index].value)[0]]
}

export { apps }

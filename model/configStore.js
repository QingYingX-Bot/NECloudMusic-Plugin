import fs from 'node:fs'
import path from 'node:path'
import YAML from 'yaml'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PLUGIN_ROOT = path.resolve(__dirname, '..')
const CONFIG_FILE = path.join(PLUGIN_ROOT, 'config', 'config.yaml')
const DEFAULT_CONFIG_FILE = path.join(PLUGIN_ROOT, 'config', 'default_config', 'config.yaml')

const DEFAULT_CONFIG = {
  baseUrl: 'http://127.0.0.1:3080',
  taskPollIntervalMs: 2000,
  taskTimeoutSeconds: 600
}

export function loadApiConfig() {
  const raw = readYamlFile(CONFIG_FILE)
  const config = {
    ...DEFAULT_CONFIG,
    ...readYamlFile(DEFAULT_CONFIG_FILE),
    ...raw
  }
  config.baseUrl = normalizeBaseUrl(config.baseUrl || config.url || DEFAULT_CONFIG.baseUrl)
  config.apiKey = String(config.apiKey || config.apikey || config.APIKEY || '').trim()
  config.taskPollIntervalMs = positiveNumber(config.taskPollIntervalMs, DEFAULT_CONFIG.taskPollIntervalMs)
  config.taskTimeoutSeconds = positiveNumber(config.taskTimeoutSeconds, DEFAULT_CONFIG.taskTimeoutSeconds)
  return config
}

function readYamlFile(file) {
  if (!fs.existsSync(file)) return {}
  const value = YAML.parse(fs.readFileSync(file, 'utf8')) || {}
  return value && typeof value === 'object' ? value : {}
}

function normalizeBaseUrl(value) {
  return String(value || '').trim().replace(/\/+$/, '')
}

function positiveNumber(value, fallback) {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? number : fallback
}

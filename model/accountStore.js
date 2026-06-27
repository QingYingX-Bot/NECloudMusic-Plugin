import { apiDelete, apiGet, apiPut, encodePath } from './apiClient.js'

export async function getAccounts(ownerId) {
  const data = await apiGet(`/api/users/${encodePath(ownerId)}/accounts`)
  if (!data || typeof data !== 'object' || !Array.isArray(data.accounts)) throw new Error('后端账号列表响应格式异常')
  return data.accounts.map((account, index) => normalizeAccount(account, {
    ownerId,
    index: index + 1,
    currentAccountId: data.currentAccountId
  }))
}

export async function getUserState(ownerId) {
  const state = await apiGet(`/api/users/${encodePath(ownerId)}/state`)
  if (!state || typeof state !== 'object' || !Object.prototype.hasOwnProperty.call(state, 'account')) {
    throw new Error('后端账号状态响应格式异常')
  }
  return normalizeUserState(state, ownerId)
}

export async function switchCurrentAccount(ownerId, accountId) {
  const data = await apiPut(`/api/users/${encodePath(ownerId)}/current-account`, { accountId })
  if (!data || typeof data !== 'object' || !Object.prototype.hasOwnProperty.call(data, 'account')) {
    throw new Error('后端切换账号响应格式异常')
  }
  return data.account ? normalizeAccount(data.account, { ownerId, current: true }) : null
}

export async function deleteAccount(ownerId, accountId) {
  const data = await apiDelete(`/api/users/${encodePath(ownerId)}/accounts/${encodePath(accountId)}`)
  if (!data || typeof data !== 'object' || !Object.prototype.hasOwnProperty.call(data, 'currentAccount')) {
    throw new Error('后端删除账号响应格式异常')
  }
  return {
    deletedAccountId: data.deletedAccountId,
    currentAccount: data.currentAccount ? normalizeAccount(data.currentAccount, { ownerId, current: true }) : null
  }
}

export async function resolveAccountByIndex(ownerId, index) {
  const accounts = await getAccounts(ownerId)
  const number = Number(index)
  if (!Number.isInteger(number) || number < 1 || number > accounts.length) {
    throw new Error('账号序号不存在')
  }
  return {
    account: accounts[number - 1],
    accounts
  }
}

export function normalizeAccount(account = {}, options = {}) {
  const id = account.id
  const userId = account.userId
  if (id === undefined || id === null || userId === undefined || userId === null || userId === '') {
    throw new Error('后端账号对象响应格式异常')
  }
  const label = account.label || account.name || String(userId)
  const login = account.login && typeof account.login === 'object' ? account.login : {}
  const credential = account.credential && typeof account.credential === 'object' ? account.credential : {}
  return {
    ...account,
    ownerId: String(options.ownerId || ''),
    index: options.index,
    id,
    name: label,
    label,
    userId: String(userId),
    current: options.current ?? account.current ?? id === options.currentAccountId,
    login,
    credential
  }
}

function normalizeUserState(state = {}, ownerId) {
  return {
    ...state,
    ownerId: String(ownerId || ''),
    account: state?.account ? normalizeAccount(state.account, { ownerId, current: true }) : null
  }
}

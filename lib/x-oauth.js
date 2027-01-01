/**
 * X OAuth 1.0a PIN authorization.
 *
 * The app credentials and user access tokens live in one workbench-local
 * file so they never enter project state, model context or chat. Request
 * tokens stay in memory until the PIN is exchanged for an access token.
 */
import { createHmac, randomBytes } from 'node:crypto'
import { chmod, mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { WorkbenchError } from './store.js'

export const X_API_BASE = 'https://api.x.com'
export const X_AUTH_FILE = 'x-auth.json'

const AUTH_VERSION = 1
const REQUEST_TTL_MS = 10 * 60 * 1000
const pending = new Map()

export function rfc3986(value) {
  return encodeURIComponent(String(value)).replace(/[!'()*]/g, (character) => '%' + character.charCodeAt(0).toString(16).toUpperCase())
}

export function oauth1Header(input) {
  const oauth = {
    oauth_consumer_key: input.consumerKey,
    oauth_nonce: input.nonce || randomBytes(16).toString('hex'),
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: String(input.timestamp === undefined ? Math.floor(Date.now() / 1000) : input.timestamp),
    oauth_version: '1.0',
    ...(input.extra || {}),
  }
  if (input.token) oauth.oauth_token = input.token
  const query = Array.isArray(input.query) ? input.query : []
  const pairs = Object.entries(oauth).map(([key, value]) => String(key) + '=' + rfc3986(value))
  for (const [key, value] of query) pairs.push(rfc3986(key) + '=' + rfc3986(value))
  const normalized = pairs.map((pair) => {
    const index = pair.indexOf('=')
    return [pair.slice(0, index), pair.slice(index + 1)]
  }).sort((left, right) => left[0] < right[0] ? -1 : left[0] > right[0] ? 1 : left[1] < right[1] ? -1 : left[1] > right[1] ? 1 : 0)
  const base = String(input.method || 'GET').toUpperCase() + '&' + rfc3986(normalizeBase(input.baseUrl) + input.path) + '&' + rfc3986(normalized.map((pair) => pair[0] + '=' + pair[1]).join('&'))
  const key = rfc3986(input.consumerSecret) + '&' + rfc3986(input.tokenSecret || '')
  oauth.oauth_signature = createHmac('sha1', key).update(base).digest('base64')
  return 'OAuth ' + Object.keys(oauth).sort().map((name) => name + '="' + rfc3986(oauth[name]) + '"').join(', ')
}

function normalizeBase(baseUrl) {
  return String(baseUrl || X_API_BASE).replace(/\/+$/, '')
}

function buildUrl(baseUrl, requestPath, query, encode) {
  const pairs = Array.isArray(query) ? query : []
  const search = pairs.map(([key, value]) => encode(key) + '=' + encode(value)).join('&')
  return normalizeBase(baseUrl) + requestPath + (search.length > 0 ? '?' + search : '')
}

function redact(text, secrets) {
  let out = String(text || '')
  for (const secret of secrets) {
    if (typeof secret === 'string' && secret.length >= 4) out = out.split(secret).join('[redacted]')
  }
  return out
}

function safeText(text, limit = 280) {
  const value = String(text || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
  return value.length > limit ? value.slice(0, limit - 1) + '…' : value
}

function oauthFailure(status, text, secrets) {
  const detail = safeText(redact(text, secrets))
  return new WorkbenchError('x-auth-failed', 'X authorization failed' + (detail ? ': ' + detail : ' (HTTP ' + status + ')'))
}

async function tokenRequest(url, authorization, options, secrets) {
  let response
  try {
    response = await options.fetch(url, {
      method: 'POST',
      headers: { authorization, accept: '*/*' },
      signal: AbortSignal.timeout(30000),
    })
  } catch (error) {
    if (error && error.name === 'TimeoutError') throw new WorkbenchError('x-network-error', 'X did not respond in time. Check your network connection and try again.')
    throw new WorkbenchError('x-network-error', 'Could not reach X. Check your network connection and try again.')
  }
  let text = ''
  try { text = await response.text() } catch { text = '' }
  if (!response.ok) throw oauthFailure(response.status, text, secrets)
  const values = new URLSearchParams(text)
  return {
    token: values.get('oauth_token') || '',
    tokenSecret: values.get('oauth_token_secret') || '',
    callbackConfirmed: values.get('oauth_callback_confirmed') || '',
    screenName: values.get('screen_name') || '',
    userId: values.get('user_id') || '',
  }
}

async function readJsonResponse(response, context) {
  let text = ''
  try { text = await response.text() } catch { text = '' }
  let payload = null
  try { payload = text ? JSON.parse(text) : null } catch { payload = null }
  if (!response.ok) {
    const problem = payload && typeof payload === 'object' ? payload : {}
    const details = []
    if (typeof problem.title === 'string' && problem.title.trim()) details.push(problem.title.trim())
    if (typeof problem.detail === 'string' && problem.detail.trim()) details.push(problem.detail.trim())
    if (typeof problem.error === 'string' && problem.error.trim()) details.push(problem.error.trim())
    if (Array.isArray(problem.errors)) {
      for (const item of problem.errors) {
        if (item && typeof item === 'object') {
          const detail = item.detail || item.message || item.title
          if (typeof detail === 'string' && detail.trim()) details.push(detail.trim())
        }
      }
    }
    const message = details.join(' ').replace(/\s+/g, ' ').trim()
    throw new WorkbenchError('x-api-failed', context + ' failed (HTTP ' + response.status + ')' + (message ? ': ' + safeText(message) : ''))
  }
  return payload && typeof payload === 'object' ? payload : {}
}

async function fetchProfile(record, options) {
  const baseUrl = normalizeBase(options.apiBaseUrl || X_API_BASE)
  const authorization = oauth1Header({
    method: 'GET',
    baseUrl,
    path: '/2/users/me',
    consumerKey: record.consumerKey,
    consumerSecret: record.consumerSecret,
    token: record.accessToken,
    tokenSecret: record.accessTokenSecret,
  })
  let response
  try {
    response = await options.fetch(baseUrl + '/2/users/me', {
      method: 'GET',
      headers: { authorization, accept: 'application/json' },
      signal: AbortSignal.timeout(30000),
    })
  } catch {
    throw new WorkbenchError('x-network-error', 'Could not verify the X profile. The access token was saved.')
  }
  const payload = await readJsonResponse(response, 'X profile request')
  const data = payload.data && typeof payload.data === 'object' ? payload.data : {}
  return {
    username: typeof data.username === 'string' ? data.username.trim() : '',
    name: typeof data.name === 'string' ? data.name.trim() : '',
    userId: typeof data.id === 'string' ? data.id.trim() : '',
  }
}

function validRecord(record) {
  return Boolean(record && typeof record === 'object' && typeof record.consumerKey === 'string' && record.consumerKey.length > 0
    && typeof record.consumerSecret === 'string' && record.consumerSecret.length > 0
    && typeof record.accessToken === 'string' && record.accessToken.length > 0
    && typeof record.accessTokenSecret === 'string' && record.accessTokenSecret.length > 0)
}

/**
 * Read the stored X app and user credentials. Returns null when no complete
 * connection exists. Callers must keep the object server-side.
 */
export async function readXCredentials(root) {
  const file = path.join(root, X_AUTH_FILE)
  let raw
  try {
    raw = await readFile(file, 'utf8')
  } catch (error) {
    if (error && error.code === 'ENOENT') return null
    throw error
  }
  try {
    const record = JSON.parse(raw)
    return validRecord(record) ? record : null
  } catch {
    return null
  }
}

export async function readXAuthStatus(root) {
  const record = await readXCredentials(root)
  if (!record) return { connected: false, handle: '', name: '', userId: '' }
  return {
    connected: true,
    handle: typeof record.username === 'string' ? record.username : '',
    name: typeof record.name === 'string' ? record.name : '',
    userId: typeof record.userId === 'string' ? record.userId : '',
  }
}

async function writeCredentials(root, record) {
  await mkdir(root, { recursive: true })
  const file = path.join(root, X_AUTH_FILE)
  const temporary = path.join(root, '.x-auth-' + process.pid + '-' + randomBytes(8).toString('hex') + '.tmp')
  await writeFile(temporary, JSON.stringify({ version: AUTH_VERSION, ...record }, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 })
  await chmod(temporary, 0o600).catch(() => {})
  await rename(temporary, file)
  await chmod(file, 0o600).catch(() => {})
}

function fetchOptions(options) {
  const fetchImpl = options && typeof options.fetch === 'function' ? options.fetch : globalThis.fetch
  if (typeof fetchImpl !== 'function') {
    throw new WorkbenchError('x-api-unavailable', 'This Node.js runtime does not provide fetch')
  }
  return { ...options, fetch: fetchImpl }
}

function stringField(value, name, maxLength = 512) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new WorkbenchError('invalid-input', name + ' is required')
  }
  const text = value.trim()
  if (text.length > maxLength) throw new WorkbenchError('invalid-input', name + ' is too long')
  return text
}

/**
 * Request an out-of-band OAuth token and return the X authorization URL.
 * Consumer credentials are persisted only after the PIN exchange succeeds.
 */
export async function startXAuthorization(root, input, options = {}) {
  const consumerKey = stringField(input && input.consumerKey, 'X Consumer Key')
  const consumerSecret = stringField(input && input.consumerSecret, 'X Consumer Secret')
  const settings = fetchOptions(options)
  const baseUrl = normalizeBase(options.apiBaseUrl || X_API_BASE)
  const authorization = oauth1Header({
    method: 'POST',
    baseUrl,
    path: '/oauth/request_token',
    consumerKey,
    consumerSecret,
    extra: { oauth_callback: 'oob' },
    nonce: options.nonce,
    timestamp: options.timestamp,
  })
  const token = await tokenRequest(baseUrl + '/oauth/request_token', authorization, settings, [consumerKey, consumerSecret])
  if (!token.token || !token.tokenSecret) throw new WorkbenchError('x-auth-failed', 'X did not return a request token')
  if (token.callbackConfirmed && token.callbackConfirmed !== 'true') {
    throw new WorkbenchError('x-auth-failed', 'X did not confirm the PIN callback. Check the app callback URL and OAuth 1.0a settings.')
  }
  pending.set(root, {
    oauthToken: token.token,
    oauthTokenSecret: token.tokenSecret,
    consumerKey,
    consumerSecret,
    createdAt: Date.now(),
  })
  return { authorizeUrl: buildUrl(baseUrl, '/oauth/authorize', [['oauth_token', token.token]], encodeURIComponent) }
}

/**
 * Exchange the X PIN for a permanent user token. A wrong PIN leaves the
 * pending request token available for one more attempt until it expires.
 */
export async function completeXAuthorization(root, input, options = {}) {
  const pin = String((input && input.pin) || '').trim()
  if (!/^\d{4,10}$/.test(pin)) throw new WorkbenchError('invalid-input', 'Enter the numeric PIN shown by X')
  const request = pending.get(root)
  if (!request || Date.now() - request.createdAt > REQUEST_TTL_MS) {
    pending.delete(root)
    throw new WorkbenchError('x-authorization-expired', 'X authorization expired or was not started. Start again to get a new PIN.')
  }
  const settings = fetchOptions(options)
  const baseUrl = normalizeBase(options.apiBaseUrl || X_API_BASE)
  const authorization = oauth1Header({
    method: 'POST',
    baseUrl,
    path: '/oauth/access_token',
    consumerKey: request.consumerKey,
    consumerSecret: request.consumerSecret,
    token: request.oauthToken,
    tokenSecret: request.oauthTokenSecret,
    extra: { oauth_verifier: pin },
    nonce: options.nonce,
    timestamp: options.timestamp,
  })
  const token = await tokenRequest(baseUrl + '/oauth/access_token', authorization, settings, [request.consumerKey, request.consumerSecret, request.oauthTokenSecret, pin])
  if (!token.token || !token.tokenSecret) throw new WorkbenchError('x-auth-failed', 'X did not return an access token')
  pending.delete(root)
  const record = {
    consumerKey: request.consumerKey,
    consumerSecret: request.consumerSecret,
    accessToken: token.token,
    accessTokenSecret: token.tokenSecret,
    username: token.screenName,
    name: '',
    userId: token.userId,
    authorizedAt: new Date().toISOString(),
  }
  await writeCredentials(root, record)
  let warning = ''
  try {
    const profile = await fetchProfile(record, settings)
    if (profile.username) record.username = profile.username
    if (profile.name) record.name = profile.name
    if (profile.userId) record.userId = profile.userId
    await writeCredentials(root, record)
  } catch (error) {
    warning = error instanceof WorkbenchError ? error.message : 'The X profile could not be verified.'
  }
  return { auth: await readXAuthStatus(root), warning }
}

export async function disconnectXAuthorization(root) {
  pending.delete(root)
  try {
    await unlink(path.join(root, X_AUTH_FILE))
  } catch (error) {
    if (!error || error.code !== 'ENOENT') throw error
  }
  return { auth: await readXAuthStatus(root) }
}

export const __internals = {
  pending,
}

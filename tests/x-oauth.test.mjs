import { test } from 'node:test'
import assert from 'node:assert/strict'
import { access, mkdtemp, readFile, rm, stat } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import {
  oauth1Header,
  readXAuthStatus,
  readXCredentials,
  startXAuthorization,
  completeXAuthorization,
  disconnectXAuthorization,
} from '../lib/x-oauth.js'

async function fixture(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-writing-x-oauth-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  return root
}

function reply(status, text) {
  return { ok: status >= 200 && status < 300, status, async text() { return text } }
}

test('OAuth 1.0a headers match independent reference signatures', () => {
  const requestToken = oauth1Header({
    method: 'POST',
    baseUrl: 'https://photos.example.net',
    path: '/initiate',
    consumerKey: 'dpf43f3p2l4k3l03',
    consumerSecret: 'kd94hf93k423kf44',
    nonce: 'wIjqoS',
    timestamp: 137131200,
    extra: { oauth_callback: 'http://printer.example.com/ready' },
  })
  assert.match(requestToken, /^OAuth /)
  assert.match(requestToken, /oauth_signature="msrTmwtDEKqeVXeJaufuiXOpbJI%3D"/)
  assert.match(requestToken, /oauth_callback="http%3A%2F%2Fprinter.example.com%2Fready"/)

  const queryRequest = oauth1Header({
    method: 'GET',
    baseUrl: 'https://api.x.com',
    path: '/2/users/me',
    query: [['user.fields', 'username,name']],
    consumerKey: 'ck_test',
    consumerSecret: 'cs_test',
    token: 'at_test',
    tokenSecret: 'ats_test',
    nonce: 'fixednonce',
    timestamp: 1700000000,
  })
  assert.match(queryRequest, /oauth_signature="3BX8%2BuUZgEh%2Fp4A5ibWOOMODRgM%3D"/)
  assert.match(queryRequest, /oauth_token="at_test"/)
})

test('PIN authorization stores access credentials privately and disconnect removes them', async (t) => {
  const root = await fixture(t)
  const calls = []
  const fakeFetch = async (url, init) => {
    calls.push({ url, init })
    if (url === 'http://x.test/oauth/request_token') {
      return reply(200, 'oauth_token=request-token&oauth_token_secret=request-secret&oauth_callback_confirmed=true')
    }
    if (url === 'http://x.test/oauth/access_token') {
      return reply(200, 'oauth_token=access-token&oauth_token_secret=access-secret&user_id=42&screen_name=alice')
    }
    if (url === 'http://x.test/2/users/me') {
      return reply(200, JSON.stringify({ data: { id: '42', username: 'alice', name: 'Alice' } }))
    }
    throw new Error('unexpected request: ' + url)
  }
  const started = await startXAuthorization(root, { consumerKey: 'consumer-key', consumerSecret: 'consumer-secret' }, {
    fetch: fakeFetch,
    apiBaseUrl: 'http://x.test',
    nonce: 'fixed-nonce',
    timestamp: 1700000000,
  })
  assert.equal(started.authorizeUrl, 'http://x.test/oauth/authorize?oauth_token=request-token')
  assert.equal(calls.length, 1)
  assert.equal(calls[0].init.method, 'POST')
  assert.match(calls[0].init.headers.authorization, /oauth_callback="oob"/)
  assert.equal((await readXAuthStatus(root)).connected, false)
  assert.equal(await readXCredentials(root), null)

  const completed = await completeXAuthorization(root, { pin: '1234567' }, { fetch: fakeFetch, apiBaseUrl: 'http://x.test' })
  assert.equal(completed.auth.connected, true)
  assert.equal(completed.auth.handle, 'alice')
  assert.equal(completed.auth.name, 'Alice')
  assert.equal(completed.auth.userId, '42')
  assert.equal(completed.warning, '')
  assert.match(calls[1].init.headers.authorization, /oauth_verifier="1234567"/)
  const file = path.join(root, 'x-auth.json')
  const stored = JSON.parse(await readFile(file, 'utf8'))
  assert.equal(stored.version, 1)
  assert.equal(stored.consumerKey, 'consumer-key')
  assert.equal(stored.consumerSecret, 'consumer-secret')
  assert.equal(stored.accessToken, 'access-token')
  assert.equal(stored.accessTokenSecret, 'access-secret')
  if (process.platform !== 'win32') assert.equal((await stat(file)).mode & 0o777, 0o600)
  assert.equal(JSON.stringify(completed.auth).includes('access-token'), false)

  const disconnected = await disconnectXAuthorization(root)
  assert.equal(disconnected.auth.connected, false)
  await assert.rejects(() => access(file), (error) => error.code === 'ENOENT')
})

test('a rejected PIN keeps the pending request token available for another attempt', async (t) => {
  const root = await fixture(t)
  let accessAttempts = 0
  const fakeFetch = async (url) => {
    if (url.endsWith('/oauth/request_token')) {
      return reply(200, 'oauth_token=request-token&oauth_token_secret=request-secret&oauth_callback_confirmed=true')
    }
    if (url.endsWith('/oauth/access_token')) {
      accessAttempts += 1
      if (accessAttempts === 1) return reply(401, 'Failed to validate oauth signature and token')
      return reply(200, 'oauth_token=access-token&oauth_token_secret=access-secret&user_id=42&screen_name=alice')
    }
    if (url.endsWith('/2/users/me')) return reply(200, JSON.stringify({ data: { username: 'alice', name: 'Alice' } }))
    throw new Error('unexpected request: ' + url)
  }
  await startXAuthorization(root, { consumerKey: 'consumer-key', consumerSecret: 'consumer-secret' }, { fetch: fakeFetch, apiBaseUrl: 'http://x.test' })
  await assert.rejects(
    () => completeXAuthorization(root, { pin: '1234567' }, { fetch: fakeFetch, apiBaseUrl: 'http://x.test' }),
    (error) => error.code === 'x-auth-failed',
  )
  const completed = await completeXAuthorization(root, { pin: '1234567' }, { fetch: fakeFetch, apiBaseUrl: 'http://x.test' })
  assert.equal(completed.auth.connected, true)
  assert.equal(accessAttempts, 2)
})

test('PIN authorization validates input and reports missing or cancelled requests', async (t) => {
  const root = await fixture(t)
  await assert.rejects(() => startXAuthorization(root, {}, {}), (error) => error.code === 'invalid-input')
  await assert.rejects(() => completeXAuthorization(root, { pin: '1234567' }, {}), (error) => error.code === 'x-authorization-expired')
  await assert.rejects(() => completeXAuthorization(root, { pin: 'abc' }, {}), (error) => error.code === 'invalid-input')
})

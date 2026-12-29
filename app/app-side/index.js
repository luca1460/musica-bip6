import { BaseSideService } from '@zeppos/zml/base-side'
import { sha256, base64url } from '../lib/sha256'

// Gira nell'app Zepp sul telefono. E' generica di proposito: su iPhone Zepp conserva questa
// parte per ogni appId, quindi se cambia serve un appId nuovo (e un nuovo accesso).
const CLIENT_ID = '2b27065feccc47549634f5ffaf8a2764'
const API = 'https://api.spotify.com/v1'
const PAGE = 'https://luca1460.github.io/musica-bip6/'
const RELAY = 'https://ntfy.sh/'

const store = () => settings.settingsStorage
const get = (key) => store().getItem(key) || ''
const set = (key, value) => store().setItem(key, value)

const parse = (body) => {
  if (typeof body !== 'string') return body || null
  try {
    return JSON.parse(body)
  } catch (e) {
    return null
  }
}

// Riduce la risposta ai soli campi richiesti, perche' il Bluetooth e' lento
const at = (obj, path) => path.split('.').reduce((o, k) => (o === null || o === undefined ? undefined : o[k]), obj)
const pick = (obj, spec) => {
  if (typeof spec === 'string') return at(obj, spec)
  if (spec.each) return (at(obj, spec.each) || []).filter((x) => x).map((x) => pick(x, spec.of))
  const out = {}
  Object.keys(spec).forEach((k) => {
    const v = pick(obj, spec[k])
    if (v !== undefined && v !== null) out[k] = v
  })
  return out
}

const tokenRequest = (body) =>
  fetch({
    url: 'https://accounts.spotify.com/api/token',
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body + '&client_id=' + CLIENT_ID
  })

const keep = (j) => {
  set('access', j.access_token)
  set('expires', String(Date.now() + (j.expires_in || 3600) * 1000 - 60000))
  if (j.refresh_token) set('refresh', j.refresh_token)
  set('status', 'ok')
  return j.access_token
}

// Accesso col QR. La chiave segreta (verifier) resta sul telefono: dal servizio di passaggio
// transita solo un codice usa e getta, che senza quella chiave non serve a nulla.
const login = (seed) => {
  let mix = seed + Date.now()
  for (let i = 0; i < 8; i++) mix += Math.random()
  const verifier = base64url(sha256('v' + mix + get('verifier')))
  const topic = 'w' + base64url(sha256('t' + Math.random() + mix)).replace(/[-_]/g, 'x').slice(0, 30)
  set('verifier', verifier)
  set('topic', topic)
  return { ok: true, url: PAGE + '#' + topic + '.' + base64url(sha256(verifier)) }
}

// Il servizio risponde con un messaggio JSON per riga
const lines = (body) => {
  if (body && typeof body === 'object') return Array.isArray(body) ? body : [body]
  return String(body || '').split('\n').map(parse).filter((x) => x)
}

const loginCheck = () => {
  const topic = get('topic')
  if (!topic) return Promise.resolve({ ok: true, done: !!get('refresh') })
  return fetch({ url: RELAY + topic + '/json?poll=1', method: 'GET' }).then((r) => {
    const found = lines(r.body).filter((m) => m.event === 'message' && m.message).pop()
    if (!found) return { ok: true }
    const note = String(found.message)
    if (note.indexOf('code:') !== 0) {
      set('topic', '')
      return { ok: true, failed: 'Accesso annullato' }
    }
    const body = 'grant_type=authorization_code&code=' + encodeURIComponent(note.slice(5)) +
      '&redirect_uri=' + encodeURIComponent(PAGE) + '&code_verifier=' + get('verifier')
    return tokenRequest(body).then((t) => {
      const j = parse(t.body) || {}
      if (j.refresh_token) {
        keep(j)
        set('topic', '')
        set('verifier', '')
        return { ok: true, done: true }
      }
      if (t.status >= 500 || t.status === 429) return { ok: true }
      set('topic', '')
      return { ok: true, failed: String(j.error || t.status) }
    })
  })
}

let refreshing = null
let checking = null
const refresh = () => {
  if (refreshing) return refreshing
  const used = get('refresh')
  if (!used) return Promise.reject(new Error('login'))
  refreshing = tokenRequest('grant_type=refresh_token&refresh_token=' + encodeURIComponent(used))
    .then((r) => {
      const j = parse(r.body) || {}
      if (j.access_token) return keep(j)
      if (j.error === 'invalid_grant') {
        // Codice scaduto (dopo 6 mesi) o revocato: serve un nuovo accesso
        if (get('refresh') === used) set('refresh', '')
        set('access', '')
        set('status', 'expired')
        throw new Error('login')
      }
      throw new Error('token ' + (r.status || ''))
    })
    .then(
      (t) => {
        refreshing = null
        return t
      },
      (e) => {
        refreshing = null
        throw e
      }
    )
  return refreshing
}

const token = () =>
  get('access') && Number(get('expires')) > Date.now() ? Promise.resolve(get('access')) : refresh()

const call = (p, again) =>
  token().then((t) => {
    const options = { url: API + p.p, method: p.m || 'GET', headers: { Authorization: 'Bearer ' + t } }
    // x: richiesta senza contenuto. Per salvare un brano Spotify rifiuta anche un contenuto vuoto
    if (options.method !== 'GET' && !p.x) {
      options.headers['Content-Type'] = 'application/json'
      options.body = JSON.stringify(p.b || {})
    }
    return fetch(options).then((r) => {
      if (r.status === 401 && !again) {
        set('access', '')
        return call(p, true)
      }
      const body = parse(r.body)
      if (r.status >= 400) {
        const e = (body && body.error) || {}
        return { ok: false, status: r.status, error: e.reason || e.message || 'errore' }
      }
      return { ok: true, status: r.status, data: body && p.pick ? pick(body, p.pick) : null }
    })
  })

const download = (url, filePath) =>
  new Promise((resolve, reject) => {
    const task = network.downloader.downloadFile({ url, headers: {}, timeout: 15000, filePath })
    task.onSuccess = (e) => resolve((e && (e.filePath || e.tempFilePath)) || filePath)
    task.onFail = (e) => reject(new Error((e && e.message) || 'download'))
  })

let slot = 0

AppSideService(
  BaseSideService({
    onInit() {},
    onRun() {},
    onDestroy() {},

    onRequest(req, res) {
      const p = req.params || {}
      const fail = (e) => res(null, { ok: false, status: 0, error: String((e && e.message) || e) })
      if (req.method === 'ping') return res(null, { ok: true, login: !!get('refresh') })
      if (req.method === 'login') return res(null, login(String(p.seed || '')))
      if (req.method === 'login_check') {
        // Un solo controllo alla volta: il codice di accesso vale una volta sola
        if (!checking) {
          checking = loginCheck()
          const free = () => (checking = null)
          checking.then(free, free)
        }
        return checking.then((r) => res(null, r), () => res(null, { ok: true }))
      }
      if (req.method === 'api') return call(p, false).then((r) => res(null, r), fail)
      if (req.method === 'art') return this.art(p).then(() => res(null, { ok: true }), fail)
      return fail('metodo sconosciuto')
    },

    // Copertina: scaricata, convertita nel formato dell'orologio e inviata
    art(p) {
      slot = (slot + 1) % 8
      const name = 'data://download/art' + slot
      return download(p.url, name + '.jpg')
        .then((path) => image.convert({ filePath: path, targetFilePath: name + '.png' }))
        .then((r) => this.sendFile((r && r.targetFilePath) || name + '.png', { type: 'art', key: p.key }))
    }
  })
)

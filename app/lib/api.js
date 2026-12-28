const send = (page, method, params, timeout) => page.request({ method, params }, { timeout })

// iOS puo' mettere in pausa Zepp: se non risponde si ritenta due volte (solo per le letture,
// cosi' un comando come "avanti" non viene eseguito due volte)
export const api = (page, m, p, extra) => {
  const params = Object.assign({ m, p }, extra || {})
  const lost = (e) => ({ ok: false, status: 0, error: 'phone', detail: String((e && (e.message || e.code)) || e || 'vuoto') })
  const once = () => {
    try {
      // Se il telefono dorme si scopre in 2,5 secondi invece di 5
      if (page.messaging) page.messaging.shakeTimeout = 2500
      return send(page, 'api', params, 8000)
    } catch (e) {
      return Promise.reject(e)
    }
  }
  return once()
    .catch((e) => {
      if (m !== 'GET') throw e
      return once().catch(once)
    })
    .catch(lost)
    .then((r) => r || lost())
}

export const art = (page, url, key) => {
  try {
    send(page, 'art', { url, key }, 30000).catch(() => {})
  } catch (e) {}
}

export const message = (r) => {
  if (r.error === 'phone') return 'Il telefono non risponde'
  if (r.error === 'login') return 'Tocca play per collegare Spotify'
  if (r.status === 404 || r.error === 'NO_ACTIVE_DEVICE') return "Apri Spotify sull'iPhone"
  if (r.status === 403) return 'Non permesso da Spotify'
  if (r.status === 429) return 'Troppe richieste, aspetta'
  return 'Errore ' + (r.status || r.error)
}

const DEVICES = { d: { each: 'devices', of: { i: 'id', n: 'name', t: 'type', a: 'is_active', s: 'supports_volume', v: 'volume_percent', r: 'is_restricted' } } }
export const devices = (page) => api(page, 'GET', '/me/player/devices', { pick: DEVICES })

// Avvia la musica; se nessun dispositivo e' attivo sceglie il telefono, altrimenti il primo disponibile
export const play = (page, body) =>
  api(page, 'PUT', '/me/player/play', body ? { b: body } : {}).then((r) => {
    if (r.ok || r.status !== 404) return r
    return devices(page).then((l) => {
      const all = ((l.data && l.data.d) || []).filter((d) => d.i && !d.r)
      const target = all.filter((d) => d.t === 'Smartphone')[0] || all[0]
      if (!target) return r
      return api(page, 'PUT', '/me/player/play?device_id=' + encodeURIComponent(target.i), body ? { b: body } : {})
    })
  })

export const PLAYER = {
  on: 'is_playing', pos: 'progress_ms', sh: 'shuffle_state', rp: 'repeat_state',
  dn: 'device.name', dv: 'device.volume_percent', ds: 'device.supports_volume',
  u: 'item.uri', n: 'item.name', d: 'item.duration_ms',
  a: { each: 'item.artists', of: 'name' }, g: { each: 'item.album.images', of: { u: 'url', w: 'width' } }
}
export const player = (page) => api(page, 'GET', '/me/player', { pick: PLAYER })

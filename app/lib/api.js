const send = (page, method, params, timeout) => page.request({ method, params }, { timeout })
const heard = (page, when) => {
  if (page.messaging) page.messaging.heard = when
}

// iOS puo' mettere in pausa Zepp, e il primo messaggio serve solo a svegliarlo. Le letture si
// ripetono sempre; un comando solo se la stretta di mano e' fallita, cioe' se non e' mai partito:
// cosi' "avanti" non viene eseguito due volte.
export const api = (page, m, p, extra) => {
  const params = Object.assign({ m, p }, extra || {})
  const why = (e) => String((e && (e.message || e.code)) || e || 'vuoto')
  const once = () => {
    try {
      if (page.messaging) page.messaging.shakeTimeout = 2500
      return send(page, 'api', params, 8000).then(
        (r) => {
          heard(page, Date.now())
          return r
        },
        (e) => {
          heard(page, 0)
          throw e
        }
      )
    } catch (e) {
      return Promise.reject(e)
    }
  }
  const again = (e) => {
    if (m === 'GET' || /shake/i.test(why(e))) return once()
    throw e
  }
  const lost = (e) => ({ ok: false, status: 0, error: 'phone', detail: why(e) })
  return once().catch(again).catch(again).catch(lost).then((r) => r || lost())
}

export const art = (page, url, key) => {
  try {
    send(page, 'art', { url, key }, 30000).catch(() => {})
  } catch (e) {}
}

export const message = (r) => {
  if (r.error === 'phone') return "Apri Zepp sull'iPhone"
  if (r.error === 'login') return 'Tocca play e accedi'
  if (r.status === 404 || r.error === 'NO_ACTIVE_DEVICE') return "Apri Spotify sull'iPhone"
  if (r.status === 403) return 'Spotify non lo permette'
  if (r.status === 429) return 'Aspetta un attimo'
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

// I prossimi due brani in coda: servono a mostrare subito il titolo quando si tocca "avanti"
const queued = (i) => ({ u: 'queue.' + i + '.uri', n: 'queue.' + i + '.name', d: 'queue.' + i + '.duration_ms', a: { each: 'queue.' + i + '.artists', of: 'name' } })
export const upcoming = (page) => api(page, 'GET', '/me/player/queue', { pick: { x: queued(0), y: queued(1) } })

// Playlist: solo quelle proprie dichiarano il numero di brani
export const STEP = 20
export const playlists = (page, offset) =>
  api(page, 'GET', '/me/playlists?limit=' + STEP + '&offset=' + offset, {
    pick: { l: { each: 'items', of: { i: 'id', u: 'uri', n: 'name', c: 'items.total', o: 'tracks.total' } }, m: 'next' }
  }).then((r) => (r.ok ? { ok: true, data: { l: (r.data && r.data.l) || [], m: r.data && r.data.m ? 1 : 0 } } : r))

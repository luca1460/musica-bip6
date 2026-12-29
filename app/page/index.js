import { BasePage } from '@zeppos/zml/base-page'
import { createWidget, widget, prop } from '@zos/ui'
import { push } from '@zos/router'
import { C, setup, text, rect, img, icon, params } from '../lib/ui'
import { api, art, message, play, player, upcoming } from '../lib/api'
import { load, save, recall, note } from '../lib/store'
import { safe, detail } from '../lib/safe'

const VERSION = '0.5.0'
const ART = 98
const BAR_X = 88
const BAR_Y = 166
const BAR_W = 214
const clock = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000))
  return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2)
}

Page(
  BasePage(safe({
    state: {},

    onInit() {
      // state contiene anche dati della libreria di comunicazione: si aggiunge, non si sostituisce
      Object.assign(this.state, { p: null, error: null, liked: false, since: 0, artKey: '', alive: true, ticks: 0, loading: false, loaded: false, version: 0, pending: 0, chain: Promise.resolve(), seen: '', next: [], tapped: 0, paused: false, again: false, stale: null, wanted: '' })
      note('home', 1)
    },

    build() {
      setup()
      const w = (this.w = {})
      img(32, 38, 'ico/cover.png')
      w.art = createWidget(widget.IMG, { x: 32, y: 38, w: ART, h: ART, auto_scale: true, src: 'ico/cover.png' })
      w.title = text(146, 50, 220, 40, 28, C.white, 'Musica')
      w.artist = text(146, 90, 220, 30, 21, C.grey, 'Un attimo...')
      rect(BAR_X, BAR_Y, BAR_W, 7, 3, C.card2)
      w.bar = rect(BAR_X, BAR_Y, 7, 7, 3, C.green)
      w.now = text(BAR_X, 176, 80, 22, 16, C.grey, '')
      w.end = text(BAR_X + BAR_W - 40, 176, 60, 22, 16, C.grey, '')

      // Ogni stato e' un pulsante a parte, mostrato o nascosto secondo il caso
      const both = (x, y, bw, bh, names, tap) => names.map((n) => icon(x, y, bw, bh, n, tap))
      w.shuffle = both(22, 143, 56, 52, ['shuffle_off', 'shuffle_on'], () => this.shuffle())
      w.repeat = both(312, 143, 56, 52, ['repeat_off', 'repeat_all', 'repeat_one'], () => this.repeat())
      icon(44, 210, 88, 88, 'prev', () => this.previous())
      w.play = both(144, 203, 102, 102, ['play', 'pause'], () => this.toggle())
      icon(258, 210, 88, 88, 'next', () => this.next())
      w.like = both(23, 322, 80, 62, ['like_off', 'like_on'], () => this.like())
      icon(111, 322, 80, 62, 'queue', () => this.open('page/queue'))
      icon(199, 322, 80, 62, 'list', () => this.open('page/playlists'))
      icon(287, 322, 80, 62, 'devices', () => this.open('page/devices'))
      ;['Salva', 'Coda', 'Playlist', 'Audio'].forEach((n, k) => text(19 + k * 88, 388, 88, 24, 17, C.grey, n, true))
      this.draw()

      this.timer = setInterval(() => this.tick(), 1000)
      const cmd = load('cmd')
      if (cmd) save('cmd', null)
      if (cmd && cmd.u && Date.now() - cmd.t < 15000) this.start(cmd)
      else this.load()
    },

    // Playlist toccata sulla scheda
    start(list) {
      this.command(() => {
        this.state.wanted = list.n
      }, () => play(this, { context_uri: list.u }))
    },

    onResume() {
      this.state.paused = false
      if (!this.w || this.state.pending) return
      // Dopo aver messo in coda qualcosa, i prossimi brani vanno riletti
      if (recall('touched')) {
        note('touched', 0)
        this.state.seen = ''
      }
      this.load()
      // Tornando da playlist o dispositivi Spotify ci mette un attimo a cambiare brano
      this.later(1500)
    },

    // Mentre si guarda un'altra pagina il Bluetooth resta libero per quella
    onPause() {
      this.state.paused = true
    },

    open(url) {
      push({ url })
    },

    onDestroy() {
      this.state.alive = false
      note('home', 0)
      if (this.timer) clearInterval(this.timer)
    },

    position() {
      const s = this.state
      if (!s.p) return 0
      return Math.min(s.p.d || 0, (s.p.pos || 0) + (s.p.on ? Date.now() - s.since : 0))
    },

    tick() {
      const s = this.state
      if (s.paused) return
      s.ticks += 1
      this.progress()
      if (!s.loaded && s.loading) this.w.artist.setProperty(prop.TEXT, 'Un attimo... ' + s.ticks)
      const ended = s.p && s.p.on && s.p.d && this.position() >= s.p.d
      if (!s.pending && (ended || s.ticks % 8 === 0)) this.load()
    },

    // Se nel frattempo e' partito un comando, la lettura vecchia viene ignorata
    load() {
      const s = this.state
      if (s.loading) {
        s.again = true
        return Promise.resolve()
      }
      s.again = false
      s.loading = true
      const version = s.version
      return player(this).then((r) => {
        s.loading = false
        if (!s.alive) return
        if (version !== s.version) {
          if (s.again && !s.pending) return this.load()
          return
        }
        // Per un attimo Spotify risponde ancora col brano di prima: si aspetta senza tornare indietro
        if (r.ok && s.stale && r.data && s.stale.old.indexOf(r.data.u) >= 0 && Date.now() < s.stale.until) {
          this.later(600)
          return
        }
        s.stale = null
        s.loaded = true
        s.error = r.ok ? null : r
        if (r.ok) {
          s.p = r.data && r.data.u ? r.data : null
          s.since = Date.now()
          if (s.p && s.p.u !== s.seen) this.changed()
        }
        this.draw()
        if (r.error === 'login') this.connect(false)
      })
    },

    oops(where, e) {
      console.log(where + ' ' + detail(e))
      if (this.w && this.w.artist) this.w.artist.setProperty(prop.MORE, { text: where + ': ' + detail(e), color: C.red })
      else text(30, 200, 330, 60, 18, C.red, where + ': ' + detail(e), true)
      return null
    },

    // Senza accesso si apre da sola la pagina col QR, ma non subito dopo che la si e' chiusa
    connect(asked) {
      const last = recall('asked') || 0
      if (!asked && Date.now() - last < 60000) return
      note('asked', Date.now())
      push({ url: 'page/login' })
    },

    later(ms) {
      setTimeout(() => {
        if (this.state.alive && !this.state.pending && !this.state.paused) this.load()
      }, ms)
    },

    changed() {
      const s = this.state
      const p = s.p
      s.seen = p.u
      if (s.last !== p.u) s.liked = false
      s.last = p.u
      s.next = []
      save('last', { n: p.n, a: (p.a || []).join(', '), on: p.on })
      const same = () => s.alive && s.p && s.p.u === p.u
      api(this, 'GET', '/me/library/contains?uris=' + encodeURIComponent(p.u), { pick: { l: '0' } }).then((r) => {
        if (!same() || !r.ok) return
        s.liked = !!(r.data && r.data.l)
        this.draw()
        return upcoming(this).then((q) => {
          if (same() && q.ok && q.data) s.next = [q.data.x, q.data.y].filter((t) => t && t.u && t.n)
        })
      })
      const covers = (p.g || []).filter((g) => g.u).sort((a, b) => (a.w || 0) - (b.w || 0))
      // Stesso album: la copertina e' gia' sull'orologio
      if (!covers.length || covers[0].u === s.artKey) return
      const key = (s.artKey = covers[0].u)
      art(this, key, key + '|1')
      const mid = covers.filter((g) => (g.w || 0) >= 200)[0]
      if (mid && mid.u !== key) this.sharpen(mid.u, key)
    },

    // La copertina nitida occupa il Bluetooth per qualche secondo: parte solo quando non si tocca nulla
    sharpen(url, key) {
      setTimeout(() => {
        const s = this.state
        if (!s.alive || s.artKey !== key) return
        if (s.paused || s.pending || Date.now() - s.tapped < 5000) this.sharpen(url, key)
        else art(this, url, key + '|2')
      }, 5000)
    },

    onReceivedFile(file) {
      const key = String(params(file.params).key || '').split('|')
      const show = () => {
        const s = this.state
        if (!s.alive || key[0] !== s.artKey || (s.artShown === key[0] && s.artLevel > Number(key[1]))) return
        s.artShown = key[0]
        s.artLevel = Number(key[1])
        this.w.art.setProperty(prop.MORE, { x: 32, y: 38, w: ART, h: ART, auto_scale: true, src: file.filePath })
      }
      if (file.readyState === 'transferred') return show()
      file.on('change', (e) => {
        if (e.data.readyState === 'transferred') show()
      })
    },

    progress() {
      const p = this.state.p
      const pos = this.position()
      const width = p && p.d ? Math.max(7, Math.round((BAR_W * pos) / p.d)) : 7
      this.w.bar.setProperty(prop.MORE, { x: BAR_X, y: BAR_Y, w: width, h: 7, radius: 3, color: p ? C.green : C.card2 })
      this.w.now.setProperty(prop.TEXT, p ? clock(pos) : 'v' + VERSION)
      if (!p) this.w.end.setProperty(prop.TEXT, '')
    },

    draw() {
      const s = this.state
      const w = this.w
      const p = s.p
      const only = (list, i) => list.forEach((b, k) => b.setProperty(prop.VISIBLE, k === i))
      only(w.shuffle, p && p.sh ? 1 : 0)
      only(w.repeat, p && p.rp === 'context' ? 1 : p && p.rp === 'track' ? 2 : 0)
      only(w.play, p && p.on ? 1 : 0)
      only(w.like, p && s.liked ? 1 : 0)
      w.title.setProperty(prop.TEXT, s.wanted || (p ? p.n : s.loaded || s.error ? 'Nessun brano' : 'Musica'))
      w.artist.setProperty(prop.MORE, {
        text: s.error ? message(s.error) : s.wanted ? 'Avvio...' : p ? (p.a || []).join(', ') : s.loaded ? 'Scegli una playlist' : 'Un attimo...',
        color: s.error ? C.red : C.grey
      })
      w.end.setProperty(prop.TEXT, p ? clock(p.d || 0) : '')
      this.progress()
    },

    // Mostra subito il cambiamento; i comandi toccati in fretta si mettono in fila, nessuno va perso
    command(change, request) {
      const s = this.state
      s.pending += 1
      s.version += 1
      s.tapped = Date.now()
      s.error = null
      if (change) change()
      this.draw()
      s.chain = s.chain
        .then(request)
        .catch((e) => ({ ok: false, status: 0, error: detail(e) }))
        .then((r) => {
          s.pending -= 1
          s.wanted = ''
          s.version += 1
          if (!s.alive) return
          if (r.ok) {
            if (!s.pending) this.later(400)
            return
          }
          s.stale = null
          s.error = r
          this.draw()
          if (s.pending) return
          setTimeout(() => {
            if (!s.alive || s.pending) return
            this.load().then(() => {
              if (!s.alive || s.error || s.pending) return
              // Il telefono intanto si e' svegliato: conta lo stato vero, non l'errore di prima
              if (r.error === 'phone') return
              s.error = r
              this.draw()
            })
          }, 700)
        })
    },

    freeze(on) {
      const s = this.state
      s.p.pos = this.position()
      s.since = Date.now()
      s.p.on = on
    },

    toggle() {
      if (this.state.error && this.state.error.error === 'login') {
        this.connect(true)
        return
      }
      const p = this.state.p
      if (p && p.on) this.command(() => this.freeze(false), () => api(this, 'PUT', '/me/player/pause'))
      else this.command(p ? () => this.freeze(true) : null, () => play(this))
    },

    next() {
      const s = this.state
      const p = s.p
      this.command(() => {
        if (!p) return
        // Con "avanti" il titolo nuovo si conosce gia'
        const t = s.next.shift()
        if (t) s.p = Object.assign({}, p, t, { on: true })
        s.p.pos = 0
        s.since = Date.now()
        s.stale = { old: ((s.stale && s.stale.old) || []).concat(p.u), until: Date.now() + 3000 }
      }, () => api(this, 'POST', '/me/player/next'))
    },

    // Come nell'app di Spotify: dopo i primi secondi, o se non c'e' un brano prima, riparte da capo
    previous() {
      const s = this.state
      const restart = () => api(this, 'PUT', '/me/player/seek?position_ms=0')
      const late = this.position() > 4000
      this.command(() => {
        if (!s.p) return
        s.p.pos = 0
        s.since = Date.now()
      }, () => (late ? restart() : api(this, 'POST', '/me/player/previous').then((r) => (r.ok || r.status !== 403 ? r : restart()))))
    },

    shuffle() {
      const p = this.state.p
      if (!p) return
      const on = !p.sh
      this.command(() => (p.sh = on), () => api(this, 'PUT', '/me/player/shuffle?state=' + on))
    },

    repeat() {
      const p = this.state.p
      if (!p) return
      const mode = { off: 'context', context: 'track', track: 'off' }[p.rp || 'off']
      this.command(() => (p.rp = mode), () => api(this, 'PUT', '/me/player/repeat?state=' + mode))
    },

    like() {
      const s = this.state
      if (!s.p) return
      const on = !s.liked
      const uri = encodeURIComponent(s.p.u)
      this.command(() => (s.liked = on), () => api(this, on ? 'PUT' : 'DELETE', '/me/library?uris=' + uri, { x: 1 }).then((r) => {
        if (!r.ok) s.liked = !on
        return r
      }))
    }
  }))
)

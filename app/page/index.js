import { BasePage } from '@zeppos/zml/base-page'
import { createWidget, widget, prop } from '@zos/ui'
import { push, launchApp, SYSTEM_APP_MUSIC } from '@zos/router'
import { C, setup, text, rect, img, icon, params } from '../lib/ui'
import { api, art, message, play, player } from '../lib/api'
import { load, save, recall, note, storeError } from '../lib/store'
import { safe, detail } from '../lib/safe'

const VERSION = '0.3.5'
const BAR_X = 88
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
      Object.assign(this.state, { p: null, error: null, liked: false, since: 0, artKey: '', busy: false, alive: true, ticks: 0, note: '', loading: false, loaded: false, version: 0 })
    },

    build() {
      setup()
      const w = (this.w = {})
      img(137, 22, 'ico/cover.png')
      w.art = createWidget(widget.IMG, { x: 137, y: 22, w: 116, h: 116, auto_scale: true, src: 'ico/cover.png' })
      w.title = text(30, 142, 330, 38, 28, C.white, 'Musica', true)
      w.artist = text(40, 178, 310, 30, 21, C.grey, 'Un attimo...', true)
      rect(BAR_X, 221, BAR_W, 6, 3, C.card2)
      w.bar = rect(BAR_X, 221, 6, 6, 3, C.green)
      w.now = text(BAR_X, 230, 80, 22, 16, C.grey, '')
      w.end = text(BAR_X + BAR_W - 40, 230, 60, 22, 16, C.grey, '')

      // Ogni stato e' un pulsante a parte, mostrato o nascosto secondo il caso
      const both = (x, y, bw, bh, names, tap) => names.map((n) => icon(x, y, bw, bh, n, tap))
      w.shuffle = both(24, 200, 56, 52, ['shuffle_off', 'shuffle_on'], () => this.shuffle())
      w.repeat = both(310, 200, 56, 52, ['repeat_off', 'repeat_all', 'repeat_one'], () => this.repeat())
      icon(59, 269, 66, 66, 'prev', () => this.skip('previous'))
      w.play = both(154, 261, 82, 82, ['play', 'pause'], () => this.toggle())
      icon(265, 269, 66, 66, 'next', () => this.skip('next'))
      w.like = both(43, 362, 70, 50, ['like_off', 'like_on'], () => this.like())
      icon(121, 362, 70, 50, 'list', () => push({ url: 'page/playlists' }))
      icon(199, 362, 70, 50, 'devices', () => push({ url: 'page/devices' }))
      icon(277, 362, 70, 50, 'volume', () => this.volume())
      w.why = text(60, 414, 270, 22, 14, C.grey, '', true)
      this.draw()

      this.timer = setInterval(() => this.tick(), 1000)
      const cmd = load('cmd')
      if (cmd) save('cmd', null)
      const fresh = cmd && Date.now() - cmd.t < 15000 ? cmd.c : ''
      if (fresh === 'list') push({ url: 'page/playlists' })
      this.load().then(() => {
        if (fresh === 'toggle') this.toggle()
        else if (fresh === 'next' || fresh === 'previous') this.skip(fresh)
      })
    },

    onResume() {
      if (this.w) this.load()
    },

    onDestroy() {
      this.state.alive = false
      if (this.timer) clearInterval(this.timer)
    },

    position() {
      const s = this.state
      if (!s.p) return 0
      return Math.min(s.p.d || 0, (s.p.pos || 0) + (s.p.on ? Date.now() - s.since : 0))
    },

    tick() {
      const s = this.state
      s.ticks += 1
      this.progress()
      if (!s.loaded && s.loading) this.w.artist.setProperty(prop.TEXT, 'Contatto il telefono... ' + s.ticks)
      const ended = s.p && s.p.on && s.p.d && this.position() >= s.p.d
      if (!s.busy && (ended || s.ticks % (s.p && s.p.on ? 6 : 15) === 0)) this.load()
    },

    // Se nel frattempo e' partito un comando, la lettura vecchia viene ignorata
    load() {
      const s = this.state
      if (s.loading) return Promise.resolve()
      s.loading = true
      const version = s.version
      return player(this).then((r) => {
        s.loading = false
        if (!s.alive || version !== s.version) return
        s.loaded = true
        s.error = r.ok ? null : r
        if (r.ok) {
          const before = s.p && s.p.u
          s.p = r.data && r.data.u ? r.data : null
          s.since = Date.now()
          if (s.p && s.p.u !== before) this.changed()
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

    changed() {
      const p = this.state.p
      save('last', { n: p.n, a: (p.a || []).join(', ') })
      this.state.liked = false
      api(this, 'GET', '/me/library/contains?uris=' + encodeURIComponent(p.u), { pick: { l: '0' } }).then((r) => {
        if (!this.state.alive || !this.state.p || this.state.p.u !== p.u || !r.ok) return
        this.state.liked = !!(r.data && r.data.l)
        this.draw()
      })
      const covers = (p.g || []).filter((g) => g.u).sort((a, b) => (a.w || 0) - (b.w || 0))
      if (!covers.length) return
      this.state.artKey = p.u
      const mid = covers.filter((g) => (g.w || 0) >= 200)[0]
      art(this, covers[0].u, p.u + '|1')
      if (mid && mid !== covers[0]) {
        setTimeout(() => {
          if (this.state.alive && this.state.artKey === p.u) art(this, mid.u, p.u + '|2')
        }, 2500)
      }
    },

    onReceivedFile(file) {
      const key = String(params(file.params).key || '').split('|')
      const show = () => {
        const s = this.state
        if (!s.alive || key[0] !== s.artKey || (s.artShown === key[0] && s.artLevel > Number(key[1]))) return
        s.artShown = key[0]
        s.artLevel = Number(key[1])
        this.w.art.setProperty(prop.MORE, { x: 137, y: 22, w: 116, h: 116, auto_scale: true, src: file.filePath })
      }
      if (file.readyState === 'transferred') return show()
      file.on('change', (e) => {
        if (e.data.readyState === 'transferred') show()
      })
    },

    progress() {
      const p = this.state.p
      const pos = this.position()
      const width = p && p.d ? Math.max(6, Math.round((BAR_W * pos) / p.d)) : 6
      this.w.bar.setProperty(prop.MORE, { x: BAR_X, y: 221, w: width, h: 6, radius: 3, color: p ? C.green : C.card2 })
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
      w.title.setProperty(prop.TEXT, p ? p.n : s.loaded || s.error ? 'Niente in riproduzione' : 'Musica')
      w.artist.setProperty(prop.MORE, {
        text: s.error ? message(s.error) : p ? (p.a || []).join(', ') : s.loaded ? 'Scegli una playlist' : 'Un attimo...',
        color: s.error ? C.red : C.grey
      })
      w.end.setProperty(prop.TEXT, p ? clock(p.d || 0) : '')
      const why = (s.error && s.error.detail) || storeError
      this.w.why.setProperty(prop.TEXT, !p && why ? String(why).slice(0, 60) : '')
      this.progress()
    },

    // Mostra subito il cambiamento, poi verifica con Spotify
    command(change, request) {
      const s = this.state
      if (s.busy) return
      s.busy = true
      s.version = (s.version || 0) + 1
      if (change) change()
      this.draw()
      request().then((r) => {
        s.busy = false
        s.version += 1
        if (!s.alive) return
        if (!r.ok) {
          s.error = r
          this.draw()
        }
        setTimeout(() => {
          if (!s.alive || s.busy) return
          if (r.ok) this.load()
          else if (r.error !== 'phone') {
            this.load().then(() => {
              if (!s.alive || s.error) return
              s.error = r
              this.draw()
            })
          }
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

    skip(way) {
      this.command(null, () => api(this, 'POST', '/me/player/' + way))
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
      this.command(() => (s.liked = on), () => api(this, on ? 'PUT' : 'DELETE', '/me/library?uris=' + uri))
    },

    // Cassa e computer: volume nostro. iPhone: Spotify non lo permette, si apre il controller dell'orologio
    volume() {
      const p = this.state.p
      if (p && p.ds) push({ url: 'page/volume', params: { v: p.dv === undefined ? 50 : p.dv, n: p.dn || '' } })
      else launchApp({ appId: SYSTEM_APP_MUSIC, native: true })
    }
  }))
)

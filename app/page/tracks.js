import { BasePage } from '@zeppos/zml/base-page'
import { deleteWidget, event, prop } from '@zos/ui'
import { onGesture, offGesture, GESTURE_LEFT } from '@zos/interaction'
import { back } from '@zos/router'
import { C, setup, text, rect, img, button, icon, title, params } from '../lib/ui'
import { api, message, play } from '../lib/api'
import { note } from '../lib/store'
import { safe, detail } from '../lib/safe'

const STEP = 20
const track = (root) => ({ u: root + '.uri', n: root + '.name', a: { each: root + '.artists', of: 'name' } })
const PICK = { l: { each: 'items', of: { x: track('item'), y: track('track') } }, m: 'next' }

Page(
  BasePage(safe({
    state: {},

    onInit(p) {
      Object.assign(this.state, { alive: true, y: 134, offset: 0, list: params(p), uris: [], busy: false, queued: {}, touch: null, swiped: 0 })
    },

    oops(where, e) {
      console.log(where + ' ' + detail(e))
      try {
        text(30, 200, 330, 60, 18, C.red, where + ': ' + detail(e), true)
      } catch (x) {}
      return null
    },

    build() {
      setup()
      title(this.state.list.n || 'Playlist')
      button(24, 70, 166, 52, '', () => this.start(null, false), { normal_color: C.green, press_color: 0x3fae4d })
      img(56, 84, 'ico/s_play.png')
      text(86, 70, 90, 52, 23, C.ink, 'Play')
      button(200, 70, 166, 52, '', () => this.start(null, true))
      img(217, 84, 'ico/s_shuffle.png')
      text(250, 70, 110, 52, 23, C.white, 'Casuale')
      this.more()
      this.swipes()
    },

    onDestroy() {
      this.state.alive = false
      try {
        offGesture()
      } catch (e) {}
    },

    // Scorrere un brano verso sinistra lo mette in coda. Se l'orologio non lo permette resta il tasto +
    swipes() {
      const s = this.state
      try {
        onGesture({
          callback: (g) => {
            const t = s.touch
            if (g !== GESTURE_LEFT || !t || Date.now() - t.at > 1500) return false
            s.touch = null
            s.swiped = Date.now()
            t.add()
            return true
          }
        })
      } catch (e) {
        console.log('gesti ' + e)
      }
    },

    // Aggiunge alla coda senza interrompere il brano in corso
    queue(t, y, plus) {
      const s = this.state
      if (s.queued[y]) return
      s.queued[y] = 1
      const mark = (name) => img(324, y + 17, 'ico/' + name + '.png')
      const cover = rect(312, y + 6, 58, 60, 12, C.card)
      const wait = text(312, y, 58, 72, 24, C.grey, '...', true)
      api(this, 'POST', '/me/player/queue?uri=' + encodeURIComponent(t.u)).then((r) => {
        if (r.ok) note('touched', 1)
        if (!s.alive) return
        deleteWidget(wait)
        if (r.ok) {
          mark('ok')
          return
        }
        s.queued[y] = 0
        deleteWidget(cover)
        const sub = plus.sub
        sub.setProperty(prop.MORE, { text: message(r), color: C.red })
      })
    },

    note(value, color) {
      if (this.info) deleteWidget(this.info)
      this.info = text(40, this.state.y, 310, 50, 20, color || C.grey, value, true)
    },

    // I brani preferiti non sono una playlist: si inviano i brani gia' caricati nell'elenco
    start(uri, shuffle) {
      const s = this.state
      if (s.busy) return
      let body
      if (s.list.liked) {
        const from = uri ? s.uris.indexOf(uri) : 0
        if (!s.uris.length) return
        body = { uris: s.uris.slice(Math.max(0, from)) }
      } else {
        body = { context_uri: s.list.u }
        if (uri) body.offset = { uri }
      }
      s.busy = true
      this.note('Avvio...')
      const begin = () => play(this, body)
      const mix = () => api(this, 'PUT', '/me/player/shuffle?state=' + !!shuffle)
      // Con un brano preciso si lascia la modalita' casuale com'e'
      const run = uri ? begin() : mix().then((r) => (r.error === 'phone' ? r : begin().then((b) => (b.ok && !r.ok ? mix().then(() => b) : b))))
      run.then((r) => {
        s.busy = false
        if (!s.alive) return
        if (r.ok) {
          // La pagina delle playlist, vedendo questo segno, torna a sua volta al brano in corso
          note('started', Date.now())
          back()
        } else this.note(message(r), C.red)
      })
    },

    row(t) {
      const y = this.state.y
      this.state.uris.push(t.u)
      const s = this.state
      const row = {}
      const add = () => this.queue(t, y, row)
      const bg = button(14, y, 362, 72, '', () => {
        if (Date.now() - s.swiped > 600) this.start(t.u)
      }, { radius: 18 })
      try {
        bg.addEventListener(event.CLICK_DOWN, () => {
          s.touch = { at: Date.now(), add }
        })
      } catch (e) {}
      text(32, y + 6, 272, 34, 24, C.white, t.n)
      row.sub = text(32, y + 38, 272, 26, 18, C.grey, (t.a || []).join(', '))
      icon(308, y, 68, 72, 'plus_row', add)
      this.state.y += 80
    },

    more() {
      const s = this.state
      this.note('Un attimo...')
      const base = s.list.liked ? '/me/tracks' : '/playlists/' + s.list.i + '/items'
      api(this, 'GET', base + '?limit=' + STEP + '&offset=' + s.offset, { pick: PICK }).then((r) => {
        if (!s.alive) return
        const all = r.ok ? r.data.l.map((e) => (e.x && e.x.u ? e.x : e.y)).filter((t) => t && t.u && t.n) : []
        if (!r.ok && r.status !== 403 && r.status !== 404) {
          this.note(message(r), C.red)
          const retry = button(110, s.y + 54, 170, 50, 'Riprova', () => {
            deleteWidget(retry)
            this.more()
          })
          return
        }
        if (!all.length && !s.uris.length) {
          this.note('Elenco non visibile: usa Play')
          return
        }
        deleteWidget(this.info)
        this.info = null
        all.forEach((t) => this.row(t))
        s.offset += STEP
        if (r.ok && r.data.m) {
          const next = button(110, s.y, 170, 50, 'Altri', () => {
            deleteWidget(next)
            this.more()
          })
        }
        rect(194, s.y + 90, 2, 2, 0, 0x000000)
      })
    }
  }))
)

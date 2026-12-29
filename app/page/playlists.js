import { BasePage } from '@zeppos/zml/base-page'
import { deleteWidget } from '@zos/ui'
import { push, back, replace } from '@zos/router'
import { C, setup, text, rect, img, button, icon, title, tint, initial } from '../lib/ui'
import { message, playlists, STEP } from '../lib/api'
import { recall, note, load, save } from '../lib/store'
import { safe, detail } from '../lib/safe'

const LIKED = { liked: 1, n: 'Brani che ti piacciono' }

// Prima le playlist con la stella (le stesse della scheda), poi le altre
Page(
  BasePage(safe({
    state: {},

    onInit() {
      Object.assign(this.state, { alive: true, y: 72, offset: 0, rows: [], all: [], more: 0, shown: '', stars: load('stars') || [] })
    },

    // Musica appena avviata da un elenco: si torna al brano in corso
    leave() {
      const t = recall('started')
      if (!t) return false
      note('started', 0)
      if (Date.now() - t > 5000) return false
      if (recall('home')) back()
      else replace({ url: 'page/index' })
      return true
    },

    onResume() {
      this.leave()
    },

    oops(where, e) {
      console.log(where + ' ' + detail(e))
      try {
        text(30, 200, 330, 60, 18, C.red, where + ': ' + detail(e), true)
      } catch (x) {}
      return null
    },

    build() {
      if (this.leave()) return
      setup()
      title('Playlist')
      // Subito l'elenco dell'ultima volta, poi si aggiorna se e' cambiato
      const old = load('lists')
      if (old && old.l && old.l.length) this.first(old)
      else this.render()
      this.fetch(true)
    },

    onDestroy() {
      this.state.alive = false
    },

    open(p) {
      push({ url: 'page/tracks', params: { i: p.i, u: p.u, n: p.n, liked: p.liked } })
    },

    star(p) {
      const s = this.state
      const on = s.stars.some((x) => x.u === p.u)
      s.stars = on ? s.stars.filter((x) => x.u !== p.u) : s.stars.concat({ i: p.i, u: p.u, n: p.n, c: p.c === undefined ? p.o : p.c })
      save('stars', s.stars)
      // Dopo il tocco: ridisegnando si cancella anche la stella appena toccata
      setTimeout(() => {
        if (s.alive) this.render()
      }, 30)
    },

    row(p, starred) {
      const s = this.state
      const y = s.y
      const count = p.c === undefined ? p.o : p.c
      s.rows.push(button(14, y, 362, 80, '', () => this.open(p), { radius: 20 }))
      if (p.liked) s.rows.push(img(24, y + 10, 'ico/liked.png'))
      else {
        s.rows.push(
          rect(24, y + 10, 60, 60, 9, tint(p.n)),
          text(24, y + 10, 60, 60, 30, C.white, initial(p.n), true),
          icon(312, y, 64, 80, starred ? 'star_on' : 'star_off', () => this.star(p))
        )
      }
      const w = p.liked ? 262 : 212
      if (count === undefined) s.rows.push(text(98, y, w, 80, 24, C.white, p.n || 'Playlist'))
      else s.rows.push(text(98, y + 8, w, 36, 24, C.white, p.n || 'Playlist'), text(98, y + 42, w, 28, 18, C.grey, count + ' brani'))
      s.y += 88
    },

    render() {
      const s = this.state
      s.rows.forEach((w) => deleteWidget(w))
      s.rows = []
      s.y = 72
      const mine = {}
      s.stars.forEach((p) => {
        mine[p.u] = 1
        this.row(s.all.filter((x) => x.u === p.u)[0] || p, true)
      })
      this.row(LIKED)
      s.all.forEach((p) => {
        if (!mine[p.u]) this.row(p, false)
      })
      if (s.more) s.rows.push(button(110, s.y, 170, 50, 'Altre', () => this.fetch(false)))
      s.rows.push(rect(194, s.y + 90, 2, 2, 0, 0x000000))
    },

    first(data) {
      const s = this.state
      const now = JSON.stringify(data)
      if (s.shown === now) return
      Object.assign(s, { shown: now, all: data.l, more: data.m, offset: STEP })
      this.render()
    },

    fetch(first) {
      const s = this.state
      if (s.busy) return
      s.busy = true
      const quiet = first && s.shown
      const info = quiet ? null : text(40, s.y + (s.more ? 56 : 0), 310, 40, 21, C.grey, 'Un attimo...', true)
      playlists(this, first ? 0 : s.offset).then((r) => {
        s.busy = false
        if (!s.alive) return
        if (info) deleteWidget(info)
        if (!r.ok) {
          if (quiet) return
          s.rows.push(text(40, s.y + 56, 310, 40, 21, C.red, message(r), true))
          if (!s.more) s.rows.push(button(110, s.y, 170, 50, 'Riprova', () => this.fetch(first)))
          return
        }
        if (first) {
          save('lists', r.data)
          this.first(r.data)
          return
        }
        s.all = s.all.concat(r.data.l)
        s.offset += STEP
        s.more = r.data.m
        this.render()
      })
    }
  }))
)

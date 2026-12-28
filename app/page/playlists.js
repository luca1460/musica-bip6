import { BasePage } from '@zeppos/zml/base-page'
import { deleteWidget } from '@zos/ui'
import { push, back } from '@zos/router'
import { C, setup, text, rect, img, button, title } from '../lib/ui'
import { api, message } from '../lib/api'
import { recall, note } from '../lib/store'
import { safe, detail } from '../lib/safe'

const STEP = 20
const TINTS = [0x145054, 0x5c224e, 0x463c1e, 0x24346e, 0x3c4a2a, 0x5a2e22]
const PICK = { l: { each: 'items', of: { i: 'id', u: 'uri', n: 'name', c: 'items.total', o: 'tracks.total' } }, m: 'next' }

Page(
  BasePage(safe({
    state: {},

    onInit() {
      Object.assign(this.state, { alive: true, y: 72, offset: 0 })
    },

    // Musica appena avviata da un elenco: si torna al brano in corso
    leave() {
      const t = recall('started')
      if (!t) return false
      note('started', 0)
      if (Date.now() - t > 5000) return false
      back()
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
      this.row({ liked: 1, n: 'Brani che ti piacciono' })
      this.more()
    },

    onDestroy() {
      this.state.alive = false
    },

    row(p) {
      const y = this.state.y
      const count = p.c === undefined ? p.o : p.c
      button(14, y, 362, 80, '', () => push({ url: 'page/tracks', params: { i: p.i, u: p.u, n: p.n, liked: p.liked } }), { radius: 20 })
      if (p.liked) img(24, y + 10, 'ico/liked.png')
      else {
        rect(24, y + 10, 60, 60, 9, TINTS[(p.n || '').length % TINTS.length])
        text(24, y + 10, 60, 60, 30, C.white, (p.n || '?').charAt(0).toUpperCase(), true)
      }
      if (count === undefined) text(98, y, 262, 80, 24, C.white, p.n || 'Playlist')
      else {
        text(98, y + 8, 262, 36, 24, C.white, p.n || 'Playlist')
        text(98, y + 42, 262, 28, 18, C.grey, count + ' brani')
      }
      this.state.y += 88
    },

    more() {
      const s = this.state
      const wait = text(40, s.y, 310, 56, 21, C.grey, 'Un attimo...', true)
      api(this, 'GET', '/me/playlists?limit=' + STEP + '&offset=' + s.offset, { pick: PICK }).then((r) => {
        if (!s.alive) return
        deleteWidget(wait)
        if (!r.ok) {
          const info = text(40, s.y, 310, 40, 21, C.red, message(r), true)
          const retry = button(110, s.y + 44, 170, 50, 'Riprova', () => {
            deleteWidget(info)
            deleteWidget(retry)
            this.more()
          })
          return
        }
        r.data.l.forEach((p) => this.row(p))
        s.offset += STEP
        if (r.data.m) {
          const next = button(110, s.y, 170, 50, 'Altre', () => {
            deleteWidget(next)
            this.more()
          })
        }
        rect(194, s.y + 90, 2, 2, 0, 0x000000)
      })
    }
  }))
)

import { BasePage } from '@zeppos/zml/base-page'
import { deleteWidget } from '@zos/ui'
import { C, setup, text, rect, button, title } from '../lib/ui'
import { api, message } from '../lib/api'
import { safe, detail } from '../lib/safe'

const TRACK = { u: 'uri', n: 'name', a: { each: 'artists', of: 'name' } }
const PICK = { now: 'currently_playing.name', l: { each: 'queue', of: TRACK } }

// Cosa suona dopo. Spotify non permette di riordinare o togliere brani dalla coda
Page(
  BasePage(safe({
    state: {},

    onInit() {
      Object.assign(this.state, { alive: true })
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
      title('In coda')
      this.load()
    },

    onDestroy() {
      this.state.alive = false
    },

    load() {
      const s = this.state
      const info = text(40, 90, 310, 50, 21, C.grey, 'Un attimo...', true)
      api(this, 'GET', '/me/player/queue', { pick: PICK }).then((r) => {
        if (!s.alive) return
        deleteWidget(info)
        if (!r.ok) {
          const why = text(30, 90, 330, 50, 21, C.red, message(r), true)
          const retry = button(110, 150, 170, 50, 'Riprova', () => {
            deleteWidget(why)
            deleteWidget(retry)
            this.load()
          })
          return
        }
        const d = r.data || {}
        const list = (d.l || []).filter((t) => t.n).slice(0, 10)
        let y = 76
        if (d.now) {
          text(32, y, 326, 24, 16, C.green, 'In riproduzione')
          text(32, y + 22, 326, 34, 24, C.white, d.now)
          y += 68
        }
        if (!list.length) text(30, y, 330, 60, 21, C.grey, 'La coda è vuota', true)
        list.forEach((t, k) => {
          rect(14, y, 362, 72, 18, C.card)
          text(20, y, 48, 72, 22, k ? C.grey : C.green, String(k + 1), true)
          text(72, y + 6, 290, 34, 24, C.white, t.n)
          text(72, y + 38, 290, 26, 18, C.grey, (t.a || []).join(', '))
          y += 80
        })
        rect(194, y + 40, 2, 2, 0, 0x000000)
      })
    }
  }))
)

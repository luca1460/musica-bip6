import { BasePage } from '@zeppos/zml/base-page'
import { prop } from '@zos/ui'
import { C, setup, text, rect, icon, params } from '../lib/ui'
import { api, message } from '../lib/api'
import { safe, detail } from '../lib/safe'

const TOP = 112
const H = 226

// Volume di casse e computer, con barra verticale come nel controller dell'orologio
Page(
  BasePage(safe({
    state: {},

    onInit(p) {
      const d = params(p)
      Object.assign(this.state, { alive: true, v: Number(d.v) || 0, n: d.n || '', sending: false, sent: Number(d.v) || 0 })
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
      icon(162, 30, 66, 66, 'vol_up', () => this.change(10))
      rect(167, TOP, 56, H, 28, C.card2)
      this.bar = rect(167, TOP, 56, H, 28, C.white)
      icon(162, 354, 66, 66, 'minus', () => this.change(-10))
      this.label = text(240, 190, 120, 40, 28, C.white, '')
      this.name = text(20, 190, 134, 40, 18, C.grey, this.state.n)
      this.draw()
    },

    onDestroy() {
      this.state.alive = false
    },

    draw() {
      const h = Math.max(56, Math.round((H * this.state.v) / 100))
      this.bar.setProperty(prop.MORE, { x: 167, y: TOP + H - h, w: 56, h, radius: 28, color: this.state.v ? C.white : C.card2 })
      this.label.setProperty(prop.TEXT, this.state.v + '%')
    },

    change(by) {
      this.state.v = Math.max(0, Math.min(100, this.state.v + by))
      this.draw()
      this.send()
    },

    // Tocchi veloci: si invia solo l'ultimo valore
    send() {
      const s = this.state
      if (s.sending || s.sent === s.v) return
      s.sending = true
      const value = s.v
      api(this, 'PUT', '/me/player/volume?volume_percent=' + value).then((r) => {
        s.sending = false
        s.sent = value
        if (!s.alive) return
        if (r.ok) this.send()
        else this.name.setProperty(prop.MORE, { text: message(r), color: C.red })
      })
    }
  }))
)

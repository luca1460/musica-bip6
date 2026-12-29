import { BasePage } from '@zeppos/zml/base-page'
import { deleteWidget } from '@zos/ui'
import { push, back } from '@zos/router'
import { C, setup, text, img, button, title } from '../lib/ui'
import { api, devices, message } from '../lib/api'
import { safe, detail } from '../lib/safe'

const KIND = { Smartphone: 'phone', Tablet: 'phone', Computer: 'computer' }

Page(
  BasePage(safe({
    state: {},

    onInit() {
      Object.assign(this.state, { alive: true, busy: false })
      this.items = []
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
      title('Riproduci su')
      this.load()
    },

    onDestroy() {
      this.state.alive = false
    },

    clear() {
      this.items.forEach((w) => deleteWidget(w))
      this.items = []
    },

    load() {
      const s = this.state
      if (s.busy) return
      s.busy = true
      this.clear()
      this.items.push(text(40, 90, 310, 50, 21, C.grey, 'Un attimo...', true))
      devices(this).then((r) => {
        s.busy = false
        if (!s.alive) return
        this.clear()
        const list = ((r.data && r.data.d) || []).filter((d) => d.i && !d.r)
        let y = 74
        list.forEach((d) => {
          this.items.push(
            button(14, y, 362, 88, '', () => this.choose(d), { radius: 22 }),
            img(32, y + 18, 'ico/d_' + (KIND[d.t] || 'speaker') + (d.a ? '_on' : '') + '.png'),
            text(100, y + 12, 262, 36, 25, C.white, d.n),
            text(100, y + 46, 262, 28, 19, d.a ? C.green : C.grey, d.a ? 'Attivo' : 'Disponibile')
          )
          y += 96
          // Il volume dell'iPhone Spotify non lo fa regolare
          if (d.a && d.s) {
            this.items.push(button(14, y, 362, 60, 'Volume ' + (d.v === undefined ? '' : d.v + '%'), () => push({ url: 'page/volume', params: { v: d.v === undefined ? 50 : d.v, n: d.n } }), { radius: 20 }))
            y += 68
          }
        })
        if (!list.length) {
          this.items.push(text(30, 110, 330, 60, 22, r.ok ? C.grey : C.red, r.ok ? "Apri Spotify sull'iPhone" : message(r), true))
          y = 190
        }
        this.items.push(button(110, y + 8, 170, 50, 'Aggiorna', () => this.load()))
      })
    },

    choose(d) {
      const s = this.state
      if (s.busy) return
      s.busy = true
      api(this, 'PUT', '/me/player', { b: { device_ids: [d.i], play: true } }).then((r) => {
        s.busy = false
        if (!s.alive) return
        if (r.ok) back()
        else {
          this.clear()
          this.items.push(text(30, 110, 330, 60, 22, C.red, message(r), true), button(110, 198, 170, 50, 'Aggiorna', () => this.load()))
        }
      })
    }
  }))
)

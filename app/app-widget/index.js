import { BasePage } from '@zeppos/zml/base-page'
import { createWidget, widget, align, prop, text_style, getAppWidgetSize, setAppWidgetSize } from '@zos/ui'
import { launchApp } from '@zos/router'
import { load, save } from '../lib/store'
import { api, message, play } from '../lib/api'
import { reconnect } from '../lib/link'

const APP_ID = 1097802
const HEIGHT = 200
const BRIEF = { pick: { on: 'is_playing', n: 'item.name', a: { each: 'item.artists', of: 'name' } } }

// Scheda B: comandi al centro, playlist in alto a destra. I tasti parlano direttamente col telefono;
// se dalla scheda non e' raggiungibile si apre l'app, che esegue lei il comando
AppWidget({
  onInit() {
    this.link = ''
    this.on = null
    this.pending = 0
    this.chain = Promise.resolve()
    this.asked = 0
    this.alive = true
    try {
      const phone = BasePage({ state: {} })
      phone.onInit()
      phone.hasty = true
      this.phone = phone
    } catch (e) {
      console.log('scheda ' + e)
      this.phone = null
    }
  },

  build() {
    const size = getAppWidgetSize()
    const x = size.margin || 0
    const w = size.w
    setAppWidgetSize({ h: HEIGHT })
    const label = (y, h, text_size, color) => {
      const t = createWidget(widget.TEXT, {
        x: x + 102, y, w: w - 176, h, text_size, color, text: '',
        align_h: align.LEFT, align_v: align.CENTER_V, text_style: text_style.ELLIPSIS
      })
      try {
        t.setEnable(false)
      } catch (e) {}
      return t
    }
    const icon = (ix, iy, iw, name, tap) =>
      createWidget(widget.BUTTON, {
        x: ix, y: iy, w: iw, h: iw, text: '', normal_src: 'ico/' + name + '.png', press_src: 'ico/' + name + '_p.png', click_func: tap
      })

    createWidget(widget.BUTTON, {
      x, y: 0, w, h: HEIGHT, radius: size.radius || 30, text: '', normal_color: 0x1c1f25, press_color: 0x1c1f25, click_func: () => this.open('page/index')
    })
    createWidget(widget.IMG, { x: x + 16, y: 16, src: 'ico/w_cover.png' })
    this.name = label(18, 36, 24, 0xffffff)
    this.artist = label(54, 28, 19, 0xa5abb6)
    icon(x + w - 68, 18, 52, 'w_list', () => this.open('page/playlists'))
    const mid = x + Math.floor(w / 2)
    icon(mid - 137, 111, 66, 'w_prev', () => this.run('previous', 'Indietro...'))
    icon(mid - 41, 103, 82, 'w_toggle', () => this.run('toggle', this.on ? 'Pausa...' : 'Play...'))
    icon(mid + 71, 111, 66, 'w_next', () => this.run('next', 'Avanti...'))
    this.show()
    this.refresh()
  },

  open(url) {
    launchApp({ appId: APP_ID, url })
  },

  show(note) {
    const last = load('last')
    this.name.setProperty(prop.TEXT, (last && last.n) || 'Musica')
    this.artist.setProperty(prop.TEXT, note || (last && last.a) || 'Tocca per aprire')
  },

  handOver(c) {
    save('cmd', { c, t: Date.now() })
    this.open('page/index')
  },

  // Legge il brano e intanto scopre se il telefono risponde alla scheda
  refresh(again) {
    if (!this.phone || (!again && Date.now() - this.asked < 3000)) return
    this.asked = Date.now()
    api(this.phone, 'GET', '/me/player', BRIEF).then((r) => {
      if (!this.alive || this.pending) return
      if (r.error === 'phone') {
        if (!again && r.unsent && reconnect(this.phone.messaging)) this.refresh(true)
        else this.link = 'no'
        return
      }
      this.link = 'ok'
      if (!r.ok) return
      const d = r.data || {}
      this.on = !!d.on
      if (d.n) save('last', { n: d.n, a: (d.a || []).join(', '), on: d.on })
      this.show()
    })
  },

  ask(c) {
    const p = this.phone
    if (c !== 'toggle') return api(p, 'POST', '/me/player/' + c)
    const go = (on) => (on ? play(p) : api(p, 'PUT', '/me/player/pause'))
    const known = this.on === null ? api(p, 'GET', '/me/player', BRIEF) : Promise.resolve({ ok: true, data: { on: this.on } })
    return known.then((r) => {
      if (!r.ok) return r
      const want = !(r.data && r.data.on)
      const done = (on) => (x) => {
        if (x.ok) this.on = on
        return x
      }
      // 403: era gia' cosi' (pausa data dal telefono), quindi si voleva il contrario
      return go(want).then((x) => (x.status === 403 ? go(!want).then(done(!want)) : done(want)(x)))
    })
  },

  run(c, note) {
    if (!this.phone || this.link === 'no') return this.handOver(c)
    this.pending += 1
    this.show(note)
    this.chain = this.chain
      .then(() => (this.link === 'no' ? { skipped: true } : this.ask(c)))
      .catch((e) => ({ ok: false, error: String(e) }))
      .then((r) => {
        this.pending -= 1
        if (!this.alive || r.skipped) return
        // Mai arrivato al telefono: lo esegue l'app. Se invece manca solo la risposta non si ripete
        if (r.unsent) {
          this.link = 'no'
          this.handOver(c)
          return
        }
        if (r.error === 'login') return this.open('page/index')
        if (!r.ok) return this.show(message(r))
        this.link = 'ok'
        if (!this.pending) {
          // Due letture: a volte Spotify risponde ancora per un attimo col brano di prima
          const again = () => {
            if (this.alive && !this.pending) this.refresh(true)
          }
          setTimeout(again, 600)
          setTimeout(again, 2500)
        }
      })
  },

  onResume() {
    if (!this.name) return
    this.link = ''
    this.show()
    this.refresh()
  },
  onPause() {},
  onDestroy() {
    this.alive = false
    try {
      if (this.phone) this.phone.onDestroy()
    } catch (e) {}
  }
})

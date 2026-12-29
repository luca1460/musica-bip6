import { BasePage } from '@zeppos/zml/base-page'
import { createWidget, deleteWidget, widget, prop } from '@zos/ui'
import { back } from '@zos/router'
import { C, setup, keepOn, text, button, title } from '../lib/ui'
import { safe, detail } from '../lib/safe'
import { load, save } from '../lib/store'

// Se l'app si chiude mentre si usa l'iPhone, riaprendola vale ancora lo stesso QR
const KEEP = 15 * 60000

// Accesso: l'iPhone inquadra il QR, si accede a Spotify e l'orologio riceve la conferma
Page(
  BasePage(safe({
    state: {},

    onInit() {
      Object.assign(this.state, { alive: true, busy: false, ready: false, lost: 0 })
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
      keepOn(300000)
      title('Collega Spotify')
      this.line1 = text(30, 338, 330, 32, 22, C.white, 'Un attimo...', true)
      this.line2 = text(50, 370, 290, 28, 19, C.grey, '', true)
      this.begin()
      this.timer = setInterval(() => this.check(), 4000)
    },

    onDestroy() {
      this.state.alive = false
      if (this.timer) clearInterval(this.timer)
    },

    say(a, b, color) {
      this.line1.setProperty(prop.MORE, { text: a, color: color || C.white })
      this.line2.setProperty(prop.TEXT, b || '')
    },

    ask(method, params) {
      try {
        return this.request({ method, params: params || {} }, { timeout: 12000 }).catch(() => null)
      } catch (e) {
        return Promise.resolve(null)
      }
    },

    begin() {
      const s = this.state
      const old = load('login')
      if (old && old.u && Date.now() - old.t < KEEP) {
        this.show(old.u)
        this.check()
        return
      }
      this.say('Un attimo...')
      this.ask('login', { seed: String(Math.random()) + Date.now() + Math.random() }).then((r) => {
        if (!s.alive) return
        if (!r || !r.url) {
          this.say('Il telefono non risponde', "Apri Zepp sull'iPhone", C.red)
          this.retry()
          return
        }
        save('login', { u: r.url, t: Date.now() })
        this.show(r.url)
      })
    },

    show(url) {
      this.qr = createWidget(widget.QRCODE, { content: url, x: 83, y: 84, w: 224, h: 224, bg_x: 70, bg_y: 71, bg_w: 250, bg_h: 250 })
      this.say('Inquadra con iPhone', 'e segui i passaggi')
      this.state.ready = true
    },

    retry() {
      const again = button(110, 180, 170, 56, 'Riprova', () => {
        deleteWidget(again)
        this.begin()
      })
    },

    // Mentre si usa Safari iOS puo' sospendere Zepp: gli errori si ignorano e si riprova
    check() {
      const s = this.state
      if (!s.ready || s.busy) return
      s.busy = true
      this.ask('login_check').then((r) => {
        s.busy = false
        if (!s.alive || !s.ready) return
        s.lost = r ? 0 : s.lost + 1
        if (r && r.done) {
          s.ready = false
          save('login', null)
          this.say('Collegato!', '', C.green)
          setTimeout(() => {
            if (s.alive) back()
          }, 1200)
        } else if (r && r.done === false) {
          // Il telefono non aspetta piu' questo codice: ne serve uno nuovo
          s.ready = false
          save('login', null)
          deleteWidget(this.qr)
          this.begin()
        } else if (r && r.failed) {
          s.ready = false
          save('login', null)
          deleteWidget(this.qr)
          this.say('Accesso non riuscito', r.failed, C.red)
          this.retry()
        } else if (s.lost === 2) this.say("Apri Zepp sull'iPhone", 'quando hai finito')
        else if (r) this.say('Inquadra con iPhone', 'e segui i passaggi')
      })
    }
  }))
)

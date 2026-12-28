import { BasePage } from '@zeppos/zml/base-page'
import { createWidget, widget, align, prop, text_style, setStatusBarVisible } from '@zos/ui'

const WHITE = 0xffffff
const GREY = 0xa5abb6
const CARD = 0x1c1f25
const GREEN = 0x5fe36f
const RED = 0xff5c4a

const TESTS = [
  { name: 'Telefono', run: (page) => page.request({ method: 'ping' }, { timeout: 15000 }), good: (r) => r.ok },
  {
    name: 'Internet',
    run: (page) =>
      page.request(
        { method: 'http', params: { url: 'https://raw.githubusercontent.com/luca1460/musica-bip6/main/README.md' } },
        { timeout: 20000 }
      ),
    good: (r) => r.ok && r.status === 200
  },
  {
    // Senza accesso Spotify risponde 401: basta per sapere che e' raggiungibile
    name: 'Spotify',
    run: (page) =>
      page.request({ method: 'http', params: { url: 'https://api.spotify.com/v1/me' } }, { timeout: 20000 }),
    good: (r) => r.ok && r.status > 0 && r.status < 500
  }
]

Page(
  BasePage({
    state: { busy: false, rows: [] },

    onInit() {},

    build() {
      setStatusBarVisible(false)
      const text = (x, y, w, h, size, color, align_h, value) =>
        createWidget(widget.TEXT, {
          x, y, w, h, color, align_h,
          text_size: size, align_v: align.CENTER_V, text_style: text_style.ELLIPSIS, text: value
        })

      text(60, 24, 270, 44, 28, WHITE, align.CENTER_H, 'Prova connessione')
      this.state.rows = TESTS.map((t, i) => {
        const y = 80 + i * 80
        createWidget(widget.FILL_RECT, { x: 14, y, w: 362, h: 72, radius: 20, color: CARD })
        text(34, y, 140, 72, 26, WHITE, align.LEFT, t.name)
        return text(170, y, 188, 72, 22, GREY, align.RIGHT, 'da provare')
      })
      createWidget(widget.BUTTON, {
        x: 85, y: 336, w: 220, h: 64, radius: 32,
        normal_color: GREEN, press_color: 0x3fae4d, color: 0x04240a,
        text_size: 28, text: 'Avvia',
        click_func: () => this.start()
      })
    },

    start() {
      if (this.state.busy) return
      this.state.busy = true
      const show = (i, value, color) => this.state.rows[i].setProperty(prop.MORE, { text: value, color })
      TESTS.forEach((t, i) => show(i, 'in attesa', GREY))

      const next = (i) => {
        if (i >= TESTS.length) {
          this.state.busy = false
          return
        }
        const begin = Date.now()
        const done = (value, color) => {
          show(i, value, color)
          next(i + 1)
        }
        show(i, 'provo...', WHITE)
        let request
        try {
          request = TESTS[i].run(this)
        } catch (e) {
          done('ERR ' + e, RED)
          return
        }
        request.then(
          (r) => {
            if (TESTS[i].good(r)) done('OK ' + ((Date.now() - begin) / 1000).toFixed(1) + ' s', GREEN)
            else done('ERR ' + (r.status || r.error), RED)
          },
          (e) => done('ERR ' + ((e && (e.message || e.code)) || e), RED)
        )
      }
      next(0)
    },

    onDestroy() {}
  })
)

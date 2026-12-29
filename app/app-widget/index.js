import { createWidget, widget, align, text_style, getAppWidgetSize, setAppWidgetSize, deleteWidget } from '@zos/ui'
import { launchApp } from '@zos/router'
import { load, save } from '../lib/store'
import { text, button, tint, initial, C } from '../lib/ui'

const APP_ID = 1097903
const HEIGHT = 202

// Scheda: le prime tre playlist con la stella. Un tocco apre l'app, che la fa partire.
// Dalla scheda il telefono non e' raggiungibile, quindi qui non si comunica: si disegna e basta
AppWidget({
  onInit() {
    this.parts = []
    this.shown = ''
  },

  build() {
    setAppWidgetSize({ h: HEIGHT })
    this.draw()
  },

  open(url, list) {
    if (list) save('cmd', { u: list.u, n: list.n, t: Date.now() })
    launchApp({ appId: APP_ID, url })
  },

  draw() {
    const stars = load('stars') || []
    const saved = load('lists')
    const rest = ((saved && saved.l) || []).filter((p) => p.u && !stars.some((x) => x.u === p.u))
    const list = stars.concat(rest).slice(0, 3)
    const last = load('last')
    const now = JSON.stringify([list, last])
    if (now === this.shown) return
    this.shown = now
    this.parts.forEach((w) => deleteWidget(w))
    const size = getAppWidgetSize()
    const x = size.margin || 0
    const w = size.w
    const parts = (this.parts = [])
    parts.push(
      button(x, 0, w, HEIGHT, '', () => this.open('page/index'), { radius: size.radius || 30, press_color: C.card }),
      text(x + 20, 12, 100, 32, 22, C.white, 'Musica'),
      createWidget(widget.TEXT, {
        x: x + 120, y: 12, w: w - 140, h: 32, text_size: 17, color: C.grey, text: (last && last.n) || '',
        align_h: align.RIGHT, align_v: align.CENTER_V, text_style: text_style.ELLIPSIS
      })
    )
    if (!list.length) parts.push(text(x + 20, 70, w - 40, 60, 21, C.grey, 'Tocca per aprire', true))
    const gap = 12
    const side = Math.floor((w - 32 - 2 * gap) / 3)
    list.forEach((p, k) => {
      const tx = x + 16 + k * (side + gap)
      const tap = () => this.open('page/index', p)
      parts.push(
        button(tx, 50, side, 102, initial(p.n), tap, { radius: 14, text_size: 46, normal_color: tint(p.n) }),
        text(tx, 156, side, 28, 17, C.white, p.n || 'Playlist', true)
      )
    })
  },

  onResume() {
    try {
      this.draw()
    } catch (e) {
      console.log('scheda ' + e)
    }
  },
  onPause() {},
  onDestroy() {}
})

import { createWidget, widget, align, prop, text_style, getAppWidgetSize, setAppWidgetSize } from '@zos/ui'
import { launchApp } from '@zos/router'
import { LocalStorage } from '@zos/storage'

const APP_ID = 1097533
const HEIGHT = 200

// Scheda B: comandi al centro, playlist in alto a destra. I tasti aprono l'app, che esegue subito il comando
AppWidget({
  onInit() {
    this.storage = new LocalStorage()
  },

  build() {
    const size = getAppWidgetSize()
    const x = size.margin || 0
    const w = size.w
    setAppWidgetSize({ h: HEIGHT })
    const open = (c) => {
      if (c) this.storage.setItem('cmd', { c, t: Date.now() })
      launchApp({ appId: APP_ID, url: 'page/index' })
    }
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
    const icon = (ix, iy, iw, name, c) =>
      createWidget(widget.BUTTON, {
        x: ix, y: iy, w: iw, h: iw, text: '', normal_src: 'ico/' + name + '.png', press_src: 'ico/' + name + '_p.png',
        click_func: () => open(c)
      })

    createWidget(widget.BUTTON, {
      x, y: 0, w, h: HEIGHT, radius: size.radius || 30, text: '', normal_color: 0x1c1f25, press_color: 0x1c1f25, click_func: () => open('')
    })
    createWidget(widget.IMG, { x: x + 16, y: 16, src: 'ico/w_cover.png' })
    this.name = label(18, 36, 24, 0xffffff)
    this.artist = label(54, 28, 19, 0xa5abb6)
    icon(x + w - 68, 18, 52, 'w_list', 'list')
    const mid = x + Math.floor(w / 2)
    icon(mid - 137, 111, 66, 'w_prev', 'previous')
    icon(mid - 41, 103, 82, 'w_toggle', 'toggle')
    icon(mid + 71, 111, 66, 'w_next', 'next')
    this.refresh()
  },

  refresh() {
    const last = this.storage.getItem('last')
    this.name.setProperty(prop.TEXT, (last && last.n) || 'Musica')
    this.artist.setProperty(prop.TEXT, (last && last.a) || 'Tocca per aprire')
  },

  onResume() {
    if (this.name) this.refresh()
  },
  onPause() {},
  onDestroy() {}
})

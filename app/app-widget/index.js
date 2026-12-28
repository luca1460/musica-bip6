import { createWidget, widget, align, prop, getAppWidgetSize, setAppWidgetSize } from '@zos/ui'
import { launchApp } from '@zos/router'

const APP_ID = 1097421
const HEIGHT = 150

// Scheda di prova: verifica che si possa aggiungere al menu e che i pulsanti rispondano
AppWidget({
  onInit() {},

  build() {
    const size = getAppWidgetSize()
    const x = size.margin || 0
    const w = size.w
    setAppWidgetSize({ h: HEIGHT })

    createWidget(widget.FILL_RECT, { x, y: 0, w, h: HEIGHT, radius: size.radius || 28, color: 0x1c1f25 })
    const label = createWidget(widget.TEXT, {
      x: x + 20, y: 12, w: w - 40, h: 44, text_size: 26, color: 0xffffff,
      align_h: align.LEFT, align_v: align.CENTER_V, text: 'Musica'
    })
    let taps = 0
    const half = Math.floor((w - 52) / 2)
    const button = (bx, text, normal_color, press_color, color, click_func) =>
      createWidget(widget.BUTTON, {
        x: bx, y: 70, w: half, h: 60, radius: 30, text, text_size: 24, normal_color, press_color, color, click_func
      })
    button(x + 20, 'Tocca', 0x30343c, 0x50555f, 0xffffff, () => {
      taps += 1
      label.setProperty(prop.MORE, { text: 'Tocchi: ' + taps })
    })
    button(x + 32 + half, 'Apri', 0x5fe36f, 0x3fae4d, 0x04240a, () => {
      launchApp({ appId: APP_ID, url: 'page/index' })
    })
  },

  onResume() {},
  onPause() {},
  onDestroy() {}
})

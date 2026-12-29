import { createWidget, widget, align, text_style, setStatusBarVisible } from '@zos/ui'
import { setPageBrightTime, pauseDropWristScreenOff, setWakeUpRelaunch } from '@zos/display'

export const C = { white: 0xffffff, grey: 0xa5abb6, card: 0x1c1f25, card2: 0x30343c, press: 0x50555f, green: 0x5fe36f, ink: 0x04240a, red: 0xff5c4a }

// Finche' l'app e' aperta lo schermo resta acceso, anche con lo spegnimento automatico a 5 secondi
export const keepOn = (ms) => {
  const attempt = (f) => {
    try {
      f()
    } catch (e) {
      console.log('schermo ' + e)
    }
  }
  attempt(() => setPageBrightTime({ brightTime: ms }))
  attempt(() => pauseDropWristScreenOff({ duration: ms }))
  attempt(() => setWakeUpRelaunch({ relaunch: true }))
}

export const setup = () => {
  try {
    setStatusBarVisible(false)
  } catch (e) {
    console.log('setup ' + e)
  }
  keepOn(60000)
}

// I testi sopra i pulsanti non devono intercettare il tocco
const passive = (w) => {
  try {
    w.setEnable(false)
  } catch (e) {}
  return w
}

export const text = (x, y, w, h, size, color, value, center) =>
  passive(
    createWidget(widget.TEXT, {
      x, y, w, h, color, text_size: size, text: value,
      align_h: center ? align.CENTER_H : align.LEFT, align_v: align.CENTER_V, text_style: text_style.ELLIPSIS
    })
  )

export const rect = (x, y, w, h, radius, color) => passive(createWidget(widget.FILL_RECT, { x, y, w, h, radius, color }))
export const img = (x, y, src) => passive(createWidget(widget.IMG, { x, y, src }))

export const button = (x, y, w, h, value, click_func, look) =>
  createWidget(widget.BUTTON, Object.assign({
    x, y, w, h, radius: Math.floor(h / 2), text: value, text_size: 24, color: C.white,
    normal_color: C.card, press_color: C.press, click_func
  }, look || {}))

export const icon = (x, y, w, h, name, click_func) =>
  createWidget(widget.BUTTON, {
    x, y, w, h, text: '', normal_src: 'ico/' + name + '.png', press_src: 'ico/' + name + '_p.png', click_func
  })

const TINTS = [0x145054, 0x5c224e, 0x463c1e, 0x24346e, 0x3c4a2a, 0x5a2e22]
export const tint = (name) => TINTS[(name || '').length % TINTS.length]
export const initial = (name) => (name || '?').charAt(0).toUpperCase()

export const title = (value) => text(70, 22, 250, 44, 28, C.white, value, true)

export const params = (p) => {
  if (!p) return {}
  if (typeof p === 'object') return p
  try {
    return JSON.parse(p)
  } catch (e) {
    return {}
  }
}

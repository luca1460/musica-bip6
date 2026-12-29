import { BasePage } from '@zeppos/zml/base-page'
import { deleteWidget } from '@zos/ui'
import { push, back, replace } from '@zos/router'
import { C, setup, text, rect, img, button, title } from '../lib/ui'
import { api, message } from '../lib/api'
import { recall, note, load, save } from '../lib/store'
import { safe, detail } from '../lib/safe'

const STEP = 20
const TINTS = [0x145054, 0x5c224e, 0x463c1e, 0x24346e, 0x3c4a2a, 0x5a2e22]
const PICK = { l: { each: 'items', of: { i: 'id', u: 'uri', n: 'name', c: 'items.total', o: 'tracks.total' } }, m: 'next' }

Page(
  BasePage(safe({
    state: {},

    onInit() {
      Object.assign(this.state, { alive: true, y: 72, offset: 0, rows: [], shown: '' })
    },

    // Musica appena avviata da un elenco: si torna al brano in corso
    leave() {
      const t = recall('started')
      if (!t) return false
      note('started', 0)
      if (Date.now() - t > 5000) return false
      // Se l'elenco e' stato aperto dalla scheda, sotto non c'e' la pagina del brano
      if (recall('home')) back()
      else replace({ url: 'page/index' })
      return true
    },

    onResume() {
      this.leave()
    },

    oops(where, e) {
      console.log(where + ' ' + detail(e))
      try {
        text(30, 200, 330, 60, 18, C.red, where + ': ' + detail(e), true)
      } catch (x) {}
      return null
    },

    build() {
      if (this.leave()) return
      setup()
      title('Playlist')
      this.row({ liked: 1, n: 'Brani che ti piacciono' })
      // Subito l'elenco dell'ultima volta, poi si aggiorna se e' cambiato
      const old = load('lists')
      if (old && old.l && old.l.length) this.fill(old)
      this.more(true)
    },

    onDestroy() {
      this.state.alive = false
    },

    open(p) {
      push({ url: 'page/tracks', params: { i: p.i, u: p.u, n: p.n, liked: p.liked } })
    },

    row(p) {
      const s = this.state
      const y = s.y
      const count = p.c === undefined ? p.o : p.c
      const add = (w) => {
        if (!p.liked) s.rows.push(w)
      }
      add(button(14, y, 362, 80, '', () => this.open(p), { radius: 20 }))
      if (p.liked) img(24, y + 10, 'ico/liked.png')
      else {
        add(rect(24, y + 10, 60, 60, 9, TINTS[(p.n || '').length % TINTS.length]))
        add(text(24, y + 10, 60, 60, 30, C.white, (p.n || '?').charAt(0).toUpperCase(), true))
      }
      if (count === undefined) add(text(98, y, 262, 80, 24, C.white, p.n || 'Playlist'))
      else {
        add(text(98, y + 8, 262, 36, 24, C.white, p.n || 'Playlist'))
        add(text(98, y + 42, 262, 28, 18, C.grey, count + ' brani'))
      }
      s.y += 88
    },

    // Prima parte dell'elenco: sostituisce quella mostrata
    fill(data) {
      const s = this.state
      const now = JSON.stringify(data)
      if (s.shown === now) return
      s.rows.forEach((w) => deleteWidget(w))
      s.rows = []
      s.y = 160
      s.offset = 0
      s.shown = now
      this.append(data)
    },

    append(data) {
      const s = this.state
      data.l.forEach((p) => this.row(p))
      s.offset += STEP
      if (data.m) {
        const next = button(110, s.y, 170, 50, 'Altre', () => {
          s.rows = s.rows.filter((w) => w !== next)
          deleteWidget(next)
          this.more()
        })
        s.rows.push(next)
      }
      s.rows.push(rect(194, s.y + 90, 2, 2, 0, 0x000000))
    },

    more(first) {
      const s = this.state
      const wait = s.shown && first ? null : text(40, s.y, 310, 56, 21, C.grey, 'Un attimo...', true)
      api(this, 'GET', '/me/playlists?limit=' + STEP + '&offset=' + (first ? 0 : s.offset), { pick: PICK }).then((r) => {
        if (!s.alive) return
        if (wait) deleteWidget(wait)
        if (!r.ok) {
          if (!wait) return
          const info = text(40, s.y, 310, 40, 21, C.red, message(r), true)
          const retry = button(110, s.y + 44, 170, 50, 'Riprova', () => {
            deleteWidget(info)
            deleteWidget(retry)
            this.more(first)
          })
          return
        }
        const data = { l: r.data.l || [], m: r.data.m ? 1 : 0 }
        if (!first) this.append(data)
        else {
          save('lists', data)
          // Se intanto si sono caricate altre playlist non si ricomincia da capo
          if (s.offset <= STEP) this.fill(data)
        }
      })
    }
  }))
)

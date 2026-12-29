// La libreria ripete la "stretta di mano" col telefono a ogni richiesta. Se il telefono ha appena
// risposto e' tempo perso: si salta, e si rifa' solo dopo una pausa o un errore.
// Va chiamata da app.js, perche' il collegamento vive quanto l'app e non quanto la pagina.
const FRESH = 10000

export const quicken = (messaging) => {
  const t = messaging && messaging.transport
  if (!t || typeof t.fork !== 'function') return
  const fork = t.fork
  messaging.heard = 0
  t.fork = function (timeout) {
    if (this.shakeStatus === 3 && Date.now() - messaging.heard < FRESH) return this.waitingShakePromise
    return fork.call(this, timeout)
  }
}

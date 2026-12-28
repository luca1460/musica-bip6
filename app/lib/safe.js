// Un errore in una funzione viene mostrato con oops() invece di fermare la pagina in silenzio
export const safe = (page) => {
  Object.keys(page).forEach((name) => {
    const f = page[name]
    if (typeof f !== 'function' || name === 'oops') return
    page[name] = function (...args) {
      try {
        const r = f.apply(this, args)
        if (r && typeof r.then === 'function') return r.then((v) => v, (e) => this.oops(name, e))
        return r
      } catch (e) {
        try {
          this.oops(name, e)
        } catch (x) {
          console.log(name + ' ' + e + ' ' + x)
        }
      }
    }
  })
  return page
}

export const detail = (e) => String((e && (e.message || e.code)) || e)

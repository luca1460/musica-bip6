import { BaseSideService } from '@zeppos/zml/base-side'

// Parte che gira nell'app Zepp sul telefono. Resta volutamente semplice e generica:
// su iPhone Zepp conserva questa parte per ogni appId, quindi se la si modifica serve un appId nuovo.
AppSideService(
  BaseSideService({
    onInit() {},
    onRun() {},
    onDestroy() {},
    onRequest(req, res) {
      if (req.method === 'ping') {
        res(null, { ok: true })
        return
      }
      if (req.method === 'http') {
        const p = req.params || {}
        fetch({ url: p.url, method: p.method || 'GET', headers: p.headers || {}, body: p.body })
          .then((r) => res(null, { ok: true, status: r.status }))
          .catch((e) => res(null, { ok: false, error: String((e && e.message) || e) }))
        return
      }
      res(null, { ok: false, error: 'metodo sconosciuto' })
    }
  })
)

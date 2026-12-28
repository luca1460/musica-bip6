const PAGE = 'https://luca1460.github.io/musica-bip6/'

AppSettingsPage({
  build(props) {
    const s = props.settingsStorage
    const linked = !!s.getItem('refresh')
    const expired = s.getItem('status') === 'expired'
    const text = (value, style) => Text({ style: Object.assign({ display: 'block', fontSize: '16px', marginTop: '12px' }, style || {}) }, value)
    return View({ style: { padding: '24px' } }, [
      text('Musica', { fontSize: '24px', fontWeight: 'bold', marginTop: '0' }),
      text(linked ? 'Codice Spotify salvato' : expired ? 'Accesso scaduto: va rifatto' : 'Spotify non collegato', {
        color: linked ? '#1f9d3a' : '#d0452f',
        fontWeight: 'bold'
      }),
      text('1. Apri questa pagina in Safari, accedi a Spotify e copia il codice:'),
      text(PAGE, { fontWeight: 'bold' }),
      text('2. Tocca qui sotto e incolla il codice:'),
      View({ style: { marginTop: '12px', padding: '12px', border: '1px solid #bbb', borderRadius: '12px' } }, [
        TextInput({
          label: linked ? 'Codice di accesso (salvato, tocca per cambiarlo)' : 'Codice di accesso',
          placeholder: 'Incolla qui',
          value: '',
          onChange: (value) => {
            const code = String(value || '').trim()
            if (code.length < 20) return
            s.setItem('access', '')
            s.setItem('expires', '0')
            s.setItem('status', '')
            s.setItem('refresh', code)
          }
        })
      ]),
      text('Spotify chiede di rifare l\'accesso ogni 6 mesi.', { color: '#777', fontSize: '14px' })
    ])
  }
})

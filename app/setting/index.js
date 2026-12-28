AppSettingsPage({
  build() {
    return View({ style: { padding: '24px' } }, [
      Text({ style: { fontSize: '22px', fontWeight: 'bold', display: 'block' } }, 'Musica'),
      Text(
        { style: { fontSize: '16px', display: 'block', marginTop: '12px' } },
        'La pagina impostazioni funziona. Qui arrivera\' l\'accesso a Spotify.'
      )
    ])
  }
})

# Paraiso Advogados Associados · proposta de site

Site estático (HTML, CSS e JavaScript puro, Lenis via CDN). Abra `index.html` por um servidor local.

- `assets/js/main.js`: abertura, hero em filme guiado pela rolagem (quadros em `assets/filme/`, série `d` para telas deitadas e `m` para telas em pé), visita horizontal, vitral das áreas, mapa, equipe.
- Depois de editar CSS ou JS, suba o `?v=` nos links do `index.html` e do `privacidade.html`.
- `assets/js/relogio.js`: popup de qualificação que encaminha para o WhatsApp. Antes de publicar, ajuste `PARAISO_WHATSAPP` e, se houver, `PARAISO_LEAD_ENDPOINT`.
- `?sem-intro` pula a abertura; `?relogio` abre o popup ao carregar.

A página está com `noindex` e `robots.txt` bloqueando indexação enquanto for proposta.

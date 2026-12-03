/* Paraiso Advogados · popup "O relógio"
   Quatro perguntas, uma por quarto de hora do mostrador. Cada resposta
   avança o ponteiro; "há prazo correndo" deixa o relógio em vermelho-lacre.
   No fim, a ficha vai pronta para o WhatsApp. */
(() => {
  'use strict';

  // >>> Confirmar com o escritório antes de publicar <<<
  // O site atual não informa WhatsApp. Usando o fixo da recepção (WhatsApp Business aceita fixo).
  const PARAISO_WHATSAPP = '556139681485';
  // Opcional: endpoint que recebe a ficha em JSON (Apps Script, CRM). Vazio = não envia.
  const PARAISO_LEAD_ENDPOINT = '';

  const QUEM = [
    { v: 'Empresa', l: 'Uma empresa' },
    { v: 'Pessoa física', l: 'Uma pessoa física' },
    { v: 'Órgão público ou entidade', l: 'Um órgão público ou entidade' },
    { v: 'Escritório de advocacia', l: 'Outro escritório de advocacia', d: 'correspondência ou parceria em um caso' },
  ];
  const ASSUNTO = [
    { v: 'Empresa e operações', ala: 'empresa', l: 'Empresa e operações', d: 'societário, contratos, financeiro, recuperação judicial' },
    { v: 'Estado e regulação', ala: 'estado', l: 'Estado e regulação', d: 'licitações, improbidade, tributário, ambiental' },
    { v: 'Patrimônio e família', ala: 'patrimonio', l: 'Patrimônio e família', d: 'sucessão, imóveis, propriedade rural, blindagem' },
    { v: 'Contencioso', ala: 'litigio', l: 'Um processo ou disputa', d: 'cível, arbitragem, trabalhista, consumidor' },
    { v: 'Ainda não sei', ala: '', l: 'Ainda não sei dizer', d: 'a gente identifica na conversa' },
  ];
  const MOMENTO = [
    { v: 'Prevenir ou estruturar', l: 'Quero prevenir ou estruturar algo' },
    { v: 'Recebi notificação, autuação ou intimação', l: 'Recebi notificação, autuação ou intimação' },
    { v: 'Já existe processo', l: 'Já existe um processo em andamento' },
    { v: 'Há prazo correndo', l: 'Há prazo correndo', urgente: true },
  ];
  const CURTO = { // o que aparece escrito no quarto do mostrador
    'Empresa': 'empresa', 'Pessoa física': 'pessoa física', 'Órgão público ou entidade': 'órgão público',
    'Escritório de advocacia': 'escritório', 'Empresa e operações': 'empresa', 'Estado e regulação': 'Estado',
    'Patrimônio e família': 'patrimônio', 'Contencioso': 'disputa', 'Ainda não sei': 'a definir',
    'Prevenir ou estruturar': 'prevenção', 'Recebi notificação, autuação ou intimação': 'notificação',
    'Já existe processo': 'processo', 'Há prazo correndo': 'prazo!',
  };

  const raiz = document.getElementById('relogio');
  if (!raiz) return;
  const $ = (s, el = raiz) => el.querySelector(s);
  const $$ = (s, el = raiz) => [...el.querySelectorAll(s)];
  const form = $('.relogio__form');
  const telas = $$('[data-passo]');
  const voltar = $('.relogio__voltar');
  const passoTexto = $('.relogio__passo');
  const hora = $('.mostrador__hora');
  const minuto = $('.mostrador__minuto');
  const arco = $('.mostrador__arco');
  const respostas = $$('.mostrador__resp');
  const erro = $('.relogio__erro');
  const html = document.documentElement;

  let estado = {};
  let passo = 0;
  let pulos = new Set(); // passos já respondidos pelo botão de origem
  let historico = [];
  let ultimoFoco = null;
  let voltas = 0;
  let minutoAgora = 0; // o ponteiro dos minutos marca a hora real de Brasília

  /* marcas do mostrador */
  const gMarcas = $('.mostrador__marcas');
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const grande = i % 5 === 0;
    const r1 = 104, r2 = grande ? 95 : 100;
    const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    l.setAttribute('x1', 120 + Math.sin(a) * r1); l.setAttribute('y1', 120 - Math.cos(a) * r1);
    l.setAttribute('x2', 120 + Math.sin(a) * r2); l.setAttribute('y2', 120 - Math.cos(a) * r2);
    l.setAttribute('class', grande ? 'h' : 'm');
    gMarcas.appendChild(l);
  }

  /* opções: cada uma marcada por um traço de hora, como no mostrador */
  function montar(campo, lista) {
    const box = $(`[data-campo="${campo}"]`);
    box.innerHTML = '';
    lista.forEach((o) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'alinea' + (o.urgente ? ' alinea--urgente' : '');
      b.setAttribute('aria-pressed', 'false');
      b.innerHTML = `<span class="alinea__marca" aria-hidden="true"></span><span>${o.l}${o.d ? `<small>${o.d}</small>` : ''}</span>`;
      b.addEventListener('click', () => responder(campo, o, b));
      box.appendChild(b);
    });
  }
  montar('quem', QUEM);
  montar('assunto', ASSUNTO);
  montar('momento', MOMENTO);

  /* hora de Brasília */
  function atualizarHora() {
    const agora = new Date();
    const partes = new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', weekday: 'short', hour12: false,
    }).formatToParts(agora);
    const get = (t) => partes.find((p) => p.type === t)?.value || '';
    const h = parseInt(get('hour'), 10), m = get('minute');
    minutoAgora = parseInt(m, 10) || 0;
    $('.relogio__hora').textContent = `${String(h).padStart(2, '0')}:${m}`;
    const dia = get('weekday').toLowerCase();
    const util = !/s[áa]b|dom/.test(dia);
    const aberto = util && h >= 9 && h < 18;
    $('.relogio__expediente').textContent = aberto
      ? 'Expediente aberto.'
      : 'Fora do expediente. O retorno vem no próximo horário de atendimento.';
  }

  /* ponteiros */
  function ponteiros(n) {
    const ang = n * 90;
    hora.style.transform = `rotate(${ang}deg)`;
    minuto.style.transform = `rotate(${minutoAgora * 6 + voltas * 360}deg)`;
    arco.style.strokeDashoffset = String(100 - n * 25);
  }

  function mostrar(n) {
    passo = n;
    telas.forEach((t) => { t.hidden = Number(t.dataset.passo) !== n; });
    voltar.hidden = n === 0 || n === 4 || historico.length === 0;
    if (n < 4) passoTexto.textContent = `Pergunta ${n + 1} de 4`;
    passoTexto.className = 'relogio__passo sr-only';
    const tela = telas.find((t) => Number(t.dataset.passo) === n);
    if (n === 3) {
      $('.campo--empresa').hidden = estado.quem !== 'Empresa' && estado.quem !== 'Escritório de advocacia';
      $('.campo--empresa span').textContent = estado.quem === 'Escritório de advocacia' ? 'Escritório' : 'Empresa';
      setTimeout(() => $('input[name="nome"]').focus({ preventScroll: true }), 420);
    } else if (n === 4) {
      setTimeout(() => $('.ficha__titulo').focus({ preventScroll: true }), 420);
    } else {
      const primeiro = $('.alinea[aria-pressed="true"]', tela) || $('.alinea', tela);
      setTimeout(() => primeiro?.focus({ preventScroll: true }), 420);
    }
  }

  function proximo(de) {
    let n = de + 1;
    while (pulos.has(n) && n < 3) n++;
    return n;
  }

  function responder(campo, o, botao) {
    $$('.alinea', botao.parentElement).forEach((b) => b.setAttribute('aria-pressed', String(b === botao)));
    const q = { quem: 0, assunto: 1, momento: 2 }[campo];
    if (campo === 'quem') estado.quem = o.v;
    if (campo === 'assunto') { estado.assunto = o.v; estado.ala = o.ala; estado.area = ''; }
    if (campo === 'momento') { estado.momento = o.v; estado.urgente = !!o.urgente; }
    raiz.classList.toggle('relogio--urgente', !!estado.urgente);
    respostas[q].textContent = CURTO[o.v] || '';
    respostas[q].classList.add('on');
    voltas += 1;
    const n = proximo(q); // passos já respondidos pelo botão de origem são pulados
    ponteiros(n);
    historico.push(q);
    setTimeout(() => mostrar(n), 520);
  }

  voltar.addEventListener('click', () => {
    const anterior = historico.pop();
    if (anterior === undefined) return;
    voltas += 1;
    ponteiros(anterior);
    respostas.forEach((r, i) => { if (i >= anterior && !pulos.has(i)) r.classList.remove('on'); });
    if (anterior <= 2 && estado.urgente && anterior === 2) { estado.urgente = false; raiz.classList.remove('relogio--urgente'); }
    mostrar(anterior);
  });

  /* máscara de telefone */
  const zapInput = $('input[name="zap"]');
  zapInput.addEventListener('input', () => {
    let d = zapInput.value.replace(/\D/g, '').slice(0, 11);
    if (d.length > 6) d = `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
    else if (d.length > 2) d = `(${d.slice(0, 2)}) ${d.slice(2)}`;
    else if (d.length) d = `(${d}`;
    zapInput.value = d;
    zapInput.removeAttribute('aria-invalid');
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (passo !== 3) return;
    const nome = form.nome.value.trim();
    const digitos = form.zap.value.replace(/\D/g, '');
    erro.textContent = '';
    if (nome.length < 2) { erro.textContent = 'Escreva seu nome para o escritório saber com quem fala.'; form.nome.setAttribute('aria-invalid', 'true'); form.nome.focus(); return; }
    if (digitos.length < 10) { erro.textContent = 'Confira o WhatsApp: DDD e número, só com dígitos ou no formato (61) 90000-0000.'; form.zap.setAttribute('aria-invalid', 'true'); form.zap.focus(); return; }
    if (!form.aceite.checked) { erro.textContent = 'Marque a autorização de uso dos dados para continuar.'; form.aceite.focus(); return; }
    estado.nome = nome;
    estado.zap = form.zap.value.trim();
    estado.empresa = $('.campo--empresa').hidden ? '' : form.empresa.value.trim();
    estado.cidade = form.cidade.value.trim();
    estado.resumo = form.resumo.value.trim();
    respostas[3].textContent = 'ficha';
    respostas[3].classList.add('on');
    voltas += 2;
    ponteiros(4);
    historico.push(3);
    fecharFicha();
    setTimeout(() => mostrar(4), 520);
  });

  function protocolo() {
    const p = new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
    }).formatToParts(new Date());
    const g = (t) => p.find((x) => x.type === t)?.value || '00';
    return `PA-${g('day')}${g('month')}-${g('hour')}${g('minute')}`;
  }

  function fecharFicha() {
    const num = protocolo();
    estado.protocolo = num;
    const assunto = [estado.assunto, estado.area].filter(Boolean).join(' / ');
    const quem = estado.empresa ? `${estado.quem} (${estado.empresa})` : estado.quem;
    const linhas = [
      ['Quem fala', quem],
      ['Assunto', assunto],
      ['Momento', estado.momento + (estado.urgente ? ' (prioridade)' : '')],
      ['Nome', estado.nome],
      ['WhatsApp', estado.zap],
      ['Cidade', estado.cidade],
      ['Resumo', estado.resumo],
    ].filter(([, v]) => v);

    $('.ficha__numero').textContent = `Ficha ${num}`;
    $('.ficha__titulo').textContent = estado.urgente ? 'Ficha pronta, marcada como prioridade' : 'Sua ficha está pronta';
    $('.ficha__resumo').innerHTML = linhas.map(([k, v]) =>
      `<div><dt>${k}</dt><dd${k === 'Momento' && estado.urgente ? ' class="urg"' : ''}>${escapar(v)}</dd></div>`).join('');

    const msg = [
      'Olá! Vim pelo site do Paraiso Advogados Associados.',
      `Ficha ${num}`,
      '',
      ...linhas.map(([k, v]) => `${k}: ${v}`),
    ].join('\n');
    $('.botao--zap').href = `https://wa.me/${PARAISO_WHATSAPP}?text=${encodeURIComponent(msg)}`;

    if (PARAISO_LEAD_ENDPOINT) {
      try {
        fetch(PARAISO_LEAD_ENDPOINT, {
          method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ ...estado, origem: location.href, enviadoEm: new Date().toISOString() }),
        });
      } catch (_) { /* a conversa segue pelo WhatsApp de qualquer forma */ }
    }
  }

  function escapar(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /* abrir e fechar */
  function abrir(origem) {
    ultimoFoco = origem || document.activeElement;
    estado = {}; historico = []; pulos = new Set(); voltas = 0;
    form.reset();
    erro.textContent = '';
    $$('.alinea').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    respostas.forEach((r) => { r.textContent = ''; r.classList.remove('on'); });
    raiz.classList.remove('relogio--urgente');

    // botão de uma área específica: o assunto já vem respondido
    const area = origem?.dataset?.area;
    const ala = origem?.dataset?.ala;
    let inicio = 0;
    if (area) {
      const op = ASSUNTO.find((o) => o.ala === ala);
      estado.assunto = op ? op.v : '';
      estado.ala = ala;
      estado.area = area;
      pulos.add(1);
      respostas[1].textContent = area.length > 14 ? CURTO[estado.assunto] || 'área' : area.toLowerCase();
      respostas[1].classList.add('on');
    }
    atualizarHora();
    hora.style.transition = 'none'; minuto.style.transition = 'none'; arco.style.transition = 'none';
    ponteiros(inicio);
    void hora.getBoundingClientRect();
    hora.style.transition = ''; minuto.style.transition = ''; arco.style.transition = '';

    atualizarHora();
    raiz.hidden = false;
    html.classList.add('relogio-aberto');
    window.paraisoLenis?.()?.stop();
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => raiz.classList.add('relogio--aberto'));
    mostrar(inicio);
  }

  function fechar() {
    raiz.classList.remove('relogio--aberto');
    html.classList.remove('relogio-aberto');
    document.body.style.overflow = '';
    window.paraisoLenis?.()?.start();
    setTimeout(() => { raiz.hidden = true; }, 380);
    ultimoFoco?.focus?.({ preventScroll: true });
  }

  document.addEventListener('click', (e) => {
    const gatilho = e.target.closest('[data-falar]');
    if (gatilho) { e.preventDefault(); abrir(gatilho); }
  });
  $$('[data-fechar]').forEach((b) => b.addEventListener('click', fechar));
  raiz.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); fechar(); return; }
    if (e.key !== 'Tab') return;
    const foco = $$('button:not([hidden]), a[href], input:not([type="hidden"]), textarea')
      .filter((el) => el.offsetParent !== null && !el.closest('[hidden]'));
    if (!foco.length) return;
    const primeiro = foco[0], ultimo = foco[foco.length - 1];
    if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
    else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
  });

  // ?relogio abre direto (para revisar o popup)
  if (/[?&]relogio\b/.test(location.search)) setTimeout(() => abrir(null), 300);
})();

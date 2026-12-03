/* Paraiso Advogados Associados · interações da página */
(() => {
  'use strict';

  const html = document.documentElement;
  const calmo = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  /* ---------------------------------------------------------------
     Rolagem suave (Lenis) e âncoras
  --------------------------------------------------------------- */
  let lenis = null;
  if (window.Lenis && !calmo) {
    lenis = new window.Lenis({ lerp: 0.11, smoothWheel: true });
    const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }
  const irPara = (alvo) => {
    const el = typeof alvo === 'string' ? $(alvo) : alvo;
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { offset: el.id === 'inicio' ? 0 : -60, duration: 1.4 });
    else el.scrollIntoView({ behavior: calmo ? 'auto' : 'smooth' });
  };
  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      if (id.length < 2 || !$(id)) return;
      e.preventDefault();
      fecharMenu();
      irPara(id);
    });
  });
  window.paraisoLenis = () => lenis;

  /* ---------------------------------------------------------------
     Abertura: letras, fio, a parede se abre
  --------------------------------------------------------------- */
  const abertura = $('.abertura');
  const pronto = () => html.classList.add('pronto');
  if (html.classList.contains('com-abertura') && abertura) {
    sessionStorage.setItem('paraiso-abertura', '1');
    if (lenis) lenis.stop();
    const passos = [
      [60, 'abertura--letras'],
      [650, 'abertura--fio'],
      [1650, 'abertura--abre'],
    ];
    const timers = passos.map(([t, c]) => setTimeout(() => abertura.classList.add(c), t));
    const fim = () => {
      timers.forEach(clearTimeout);
      abertura.classList.add('abertura--letras', 'abertura--fio', 'abertura--abre');
      setTimeout(pronto, 150);
      setTimeout(() => { abertura.remove(); if (lenis) lenis.start(); }, 1300);
    };
    const tFim = setTimeout(fim, 1650);
    abertura.addEventListener('click', () => { clearTimeout(tFim); fim(); }, { once: true });
  } else {
    pronto();
  }

  /* ---------------------------------------------------------------
     Topo e menu móvel
  --------------------------------------------------------------- */
  const topo = $('.topo');
  const abrir = $('.topo__abrir');
  const menuMovel = $('#menu-movel');
  function fecharMenu() {
    if (!menuMovel || menuMovel.hidden) return;
    menuMovel.hidden = true;
    abrir.setAttribute('aria-expanded', 'false');
    abrir.setAttribute('aria-label', 'Abrir menu');
    if (lenis) lenis.start();
  }
  abrir?.addEventListener('click', () => {
    const aberto = abrir.getAttribute('aria-expanded') === 'true';
    if (aberto) return fecharMenu();
    menuMovel.hidden = false;
    abrir.setAttribute('aria-expanded', 'true');
    abrir.setAttribute('aria-label', 'Fechar menu');
    if (lenis) lenis.stop();
  });
  menuMovel?.querySelector('[data-falar]')?.addEventListener('click', fecharMenu);

  const zap = $('.zap');
  let ultimoY = 0;
  function aoRolar() {
    const y = window.scrollY;
    topo.classList.toggle('topo--solido', y > 30);
    const descendo = y > ultimoY + 4;
    const subindo = y < ultimoY - 4;
    if (y > window.innerHeight * 1.2 && descendo) topo.classList.add('topo--escondido');
    else if (subindo || y < window.innerHeight) topo.classList.remove('topo--escondido');
    ultimoY = y;
    zap?.classList.toggle('zap--visivel', y > window.innerHeight * 0.55);
  }
  window.addEventListener('scroll', aoRolar, { passive: true });
  aoRolar();

  // seção atual no menu
  const links = $$('.menu a');
  const secoes = links.map((a) => $(a.getAttribute('href'))).filter(Boolean);
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((ents) => {
      ents.forEach((e) => {
        if (!e.isIntersecting) return;
        links.forEach((a) => a.setAttribute('aria-current', a.getAttribute('href') === '#' + e.target.id ? 'true' : 'false'));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    secoes.forEach((s) => io.observe(s));
  }

  /* ---------------------------------------------------------------
     Hero: a chegada. A rolagem avança o filme quadro a quadro, do
     jardim até o hall. Telas em pé recebem a série recortada (m),
     que acompanha a porta; as deitadas, a série inteira (d).
     No hall, o título vai para a parede branca acima da escada.
  --------------------------------------------------------------- */
  const chegada = $('.chegada');
  const filme = $('.chegada__filme');
  const parede = $('.chegada__parede');
  if (chegada && filme) {
    const N = 193;
    // a parede no último quadro, em pixels do vídeo original (1920×1088):
    // eixo da escada, logo abaixo da sanca, e a largura livre entre os corrimãos.
    // A série m é um recorte de 600 px que no fim do filme começa em x = 660.
    const PAREDE = { x: 940, y: 290, larg: 470, corpo: 31 };
    let medida = '';
    const ctx = filme.getContext('2d');
    const emPe = () => window.innerWidth / window.innerHeight < 0.9;
    let serie = emPe() ? 'm' : 'd';
    let quadros = [];
    let alvo = 0, desenhado = -1;
    const src = (i) => `assets/filme/${serie}${String(i + 1).padStart(3, '0')}.webp`;

    function carregar() {
      quadros = new Array(N);
      desenhado = -1;
      // primeiro quadros espaçados (o filme já anda), depois os do meio
      const ordem = [];
      const visto = new Set();
      for (let passo = 32; passo >= 1; passo = Math.floor(passo / 2)) {
        for (let i = 0; i < N; i += passo) if (!visto.has(i)) { visto.add(i); ordem.push(i); }
      }
      if (!visto.has(N - 1)) ordem.splice(1, 0, N - 1);
      // sem movimento, a hero é só o hall parado com o título: basta o último quadro
      if (calmo) ordem.splice(0, ordem.length, N - 1);
      let k = 0;
      const daSerie = serie;
      const proximo = () => {
        if (k >= ordem.length || daSerie !== serie) return;
        const i = ordem[k++];
        const im = new Image();
        im.decoding = 'async';
        im.onload = () => {
          if (daSerie !== serie) return;
          quadros[i] = im;
          if (desenhado < 0 || Math.abs(i - alvo) < Math.abs(desenhado - alvo)) desenhar(true);
          proximo();
        };
        im.onerror = proximo;
        im.src = src(i);
      };
      for (let p = 0; p < 6; p++) proximo();
    }

    function maisPerto(i) {
      if (quadros[i]) return i;
      for (let d = 1; d < N; d++) {
        if (quadros[i - d]) return i - d;
        if (quadros[i + d]) return i + d;
      }
      return -1;
    }

    function medir() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      filme.width = Math.round(filme.clientWidth * dpr);
      filme.height = Math.round(filme.clientHeight * dpr);
      desenhar(true);
    }

    function desenhar(forcar) {
      const j = maisPerto(Math.round(alvo));
      if (j < 0 || (!forcar && j === desenhado)) return;
      const im = quadros[j];
      const cw = filme.width, ch = filme.height;
      const s = Math.max(cw / im.naturalWidth, ch / im.naturalHeight);
      const w = im.naturalWidth * s, h = im.naturalHeight * s;
      ctx.drawImage(im, (cw - w) / 2, (ch - h) / 2, w, h);
      desenhado = j;
      ancorar(im);
    }

    // põe o título onde a parede do hall cai na tela (mesma conta do desenho)
    function ancorar(im) {
      const vw = filme.clientWidth, vh = filme.clientHeight;
      const chave = `${serie}${vw}x${vh}`;
      if (!parede || chave === medida) return;
      medida = chave;
      const s = Math.max(vw / im.naturalWidth, vh / im.naturalHeight);
      const dx = (vw - im.naturalWidth * s) / 2, dy = (vh - im.naturalHeight * s) / 2;
      const u = serie === 'd' ? s * im.naturalWidth / 1920 : s; // px de tela por px do vídeo
      const x0 = serie === 'd' ? 0 : 660;
      const m = clamp(vw * 0.04, 20, 64); // = --margem
      const larg = Math.min(PAREDE.larg * u, vw - 2 * m);
      const x = clamp(dx + (PAREDE.x - x0) * u, m + larg / 2, vw - m - larg / 2);
      parede.style.setProperty('--px', `${x.toFixed(1)}px`);
      parede.style.setProperty('--py', `${(dy + PAREDE.y * u).toFixed(1)}px`);
      parede.style.setProperty('--pl', `${larg.toFixed(1)}px`);
      parede.style.setProperty('--pf', `${clamp(PAREDE.corpo * u, 20, 38).toFixed(1)}px`);
    }

    function rolar() {
      const total = chegada.offsetHeight - window.innerHeight;
      const p = calmo ? 1 : clamp(-chegada.getBoundingClientRect().top / Math.max(1, total));
      // o filme ocupa 86% do percurso; no resto o hall fica parado com o título
      alvo = clamp(p / 0.86) * (N - 1);
      desenhar();
      const dentro = clamp((p - 0.8) / 0.08);
      chegada.style.setProperty('--fora', calmo ? '1' : (1 - clamp(p / 0.12)).toFixed(3));
      chegada.style.setProperty('--dentro', dentro.toFixed(3));
      chegada.classList.toggle('chegada--dentro', dentro > 0.02);
    }

    let tRedim;
    window.addEventListener('resize', () => {
      clearTimeout(tRedim);
      tRedim = setTimeout(() => {
        const quer = emPe() ? 'm' : 'd';
        if (quer !== serie) { serie = quer; carregar(); }
        medir();
        rolar();
      }, 150);
    });
    window.addEventListener('scroll', rolar, { passive: true });
    carregar();
    medir();
    rolar();
  }

  /* ---------------------------------------------------------------
     Foto da colunata: leve aproximação ao rolar
  --------------------------------------------------------------- */
  const fotoColunata = $('.escritorio__foto');
  const imgColunata = fotoColunata?.querySelector('img');
  function zoomColunata() {
    if (!fotoColunata || calmo) return;
    const r = fotoColunata.getBoundingClientRect();
    const p = clamp(1 - (r.top + r.height) / (window.innerHeight + r.height));
    imgColunata.style.transform = `scale(${1.12 - p * 0.12})`;
  }
  window.addEventListener('scroll', zoomColunata, { passive: true });
  zoomColunata();

  /* ---------------------------------------------------------------
     A casa: visita horizontal com rolagem vertical
  --------------------------------------------------------------- */
  const casa = $('.casa');
  const trilho = $('.casa__trilho');
  const barra = $('.casa__progresso');
  const largo = window.matchMedia('(min-width: 901px)');
  let distancia = 0;
  function medirCasa() {
    if (!casa) return;
    if (!largo.matches) { casa.style.height = ''; trilho.style.transform = ''; return; }
    distancia = Math.max(0, trilho.scrollWidth - window.innerWidth);
    casa.style.height = `${window.innerHeight + distancia}px`;
    moverCasa();
  }
  function moverCasa() {
    if (!casa || !largo.matches) return;
    const r = casa.getBoundingClientRect();
    const p = clamp(-r.top / Math.max(1, casa.offsetHeight - window.innerHeight));
    trilho.style.transform = `translate3d(${-p * distancia}px,0,0)`;
    barra?.style.setProperty('--p', p.toFixed(4));
  }
  if (casa) {
    window.addEventListener('scroll', moverCasa, { passive: true });
    window.addEventListener('resize', medirCasa);
    largo.addEventListener?.('change', medirCasa);
    $$('img', trilho).forEach((img) => { if (!img.complete) img.addEventListener('load', medirCasa); });
    window.addEventListener('load', medirCasa);
    medirCasa();
  }

  /* ---------------------------------------------------------------
     Áreas de atuação: o vitral
     (textos inferidos do site atual e das biografias; confirmar)
  --------------------------------------------------------------- */
  const ALAS = {
    empresa: { nome: 'Empresa e operações', img: 'assets/img/empresa.webp', alt: 'Fachada de vidro de dois edifícios comerciais vista de baixo' },
    estado: { nome: 'Estado e regulação', img: 'assets/img/estado.webp', alt: 'Congresso Nacional em preto e branco, refletido no espelho d’água' },
    patrimonio: { nome: 'Patrimônio e família', img: 'assets/img/terra.webp', alt: 'Vista aérea de lavouras divididas por estradas de terra vermelha' },
    litigio: { nome: 'Contencioso', img: 'assets/img/livros.webp', alt: 'Coleção de livros jurídicos encadernados em azul com letras douradas' },
  };
  const AREAS = [
    { nome: 'Administrativo', ala: 'estado', texto: 'Para quem contrata com o poder público, disputa licitações ou responde a processos da administração.', itens: ['Licitações e contratos administrativos', 'Concursos públicos e servidores', 'Improbidade administrativa', 'Atuação no TCU e nas agências reguladoras'] },
    { nome: 'Agrário e real', ala: 'patrimonio', texto: 'Segurança jurídica para quem tem, compra ou explora terra.', itens: ['Propriedade e posse rural', 'Contratos agrários', 'Direitos reais e garantias', 'Regularização de áreas'] },
    { nome: 'Ambiental e florestal', ala: 'estado', texto: 'Defesa e prevenção em temas ambientais, do licenciamento à autuação.', itens: ['Defesa em autos de infração ambientais e sanitários', 'Licenciamento', 'Regularização florestal', 'Processos administrativos e judiciais'] },
    { nome: 'Arbitragem', ala: 'litigio', texto: 'Disputas resolvidas fora do Judiciário, com sigilo e prazos mais curtos.', itens: ['Representação em procedimentos arbitrais', 'Redação de cláusulas compromissórias', 'Execução e anulação de sentenças arbitrais'] },
    { nome: 'Blindagem patrimonial', ala: 'patrimonio', texto: 'Organização lícita do patrimônio pessoal e empresarial para reduzir riscos.', itens: ['Holdings patrimoniais', 'Separação entre bens pessoais e da empresa', 'Planejamento de garantias', 'Revisão de exposição a riscos'] },
    { nome: 'Consumidor', ala: 'litigio', texto: 'Ações e defesas em relações de consumo, para pessoas e empresas.', itens: ['Ações indenizatórias', 'Defesa de fornecedores', 'Procon e órgãos de defesa do consumidor'] },
    { nome: 'Contencioso civil', ala: 'litigio', texto: 'Processos cíveis do primeiro grau aos Tribunais Superiores.', itens: ['Ações de cobrança e execução', 'Responsabilidade civil e indenizações', 'Recursos ao STJ e ao STF', 'Estratégia processual em casos complexos'] },
    { nome: 'Contratos', ala: 'empresa', texto: 'Contratos que dizem o que as partes combinaram e se sustentam em uma disputa.', itens: ['Redação e revisão', 'Negociação com a outra parte', 'Contratos públicos e privados', 'Rescisões e aditivos'] },
    { nome: 'Empresarial', ala: 'empresa', texto: 'O dia a dia jurídico da empresa e os momentos decisivos dela.', itens: ['Recuperação judicial', 'Sociedades de propósito específico (SPE)', 'Marcas e patentes no INPI', 'Governança e atos societários'] },
    { nome: 'Financeiro', ala: 'empresa', texto: 'Estruturação jurídica de operações financeiras e de crédito.', itens: ['Operações de crédito e garantias', 'Direito financeiro e regulatório', 'Estruturação de investimentos'] },
    { nome: 'Imobiliário', ala: 'patrimonio', texto: 'Compra, venda, incorporação e regularização de imóveis com segurança.', itens: ['Auditoria jurídica de imóveis', 'Compra e venda e incorporação', 'Locações comerciais', 'Regularização registral'] },
    { nome: 'Societário nacional e internacional', ala: 'empresa', texto: 'Estruturas societárias no Brasil e com sócios ou investidores estrangeiros.', itens: ['Cisão, fusão e aquisição', 'Joint ventures', 'Sociedade em conta de participação', 'Acordos de sócios'] },
    { nome: 'Sucessão', ala: 'patrimonio', texto: 'Planejamento para que o patrimônio passe de geração em geração sem disputa.', itens: ['Planejamento sucessório', 'Inventários e partilhas', 'Testamentos', 'Sucessão em empresas familiares'] },
    { nome: 'Trabalhista', ala: 'litigio', texto: 'Prevenção e defesa nas relações de trabalho da empresa.', itens: ['Consultivo trabalhista', 'Defesa em reclamações', 'Recursos ao TST', 'Auditoria de passivo trabalhista'] },
    { nome: 'Tributário', ala: 'estado', texto: 'Planejamento e defesa tributária, na esfera administrativa e no Judiciário.', itens: ['Defesa em autuações fiscais', 'Contencioso no CARF', 'Ações judiciais tributárias', 'Planejamento tributário'] },
  ];

  const vitral = $('.vitral');
  const detalhe = $('.detalhe');
  const botoesAla = $$('.ala');
  let atual = null;

  if (vitral && detalhe) {
    AREAS.forEach((a, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'vidro';
      b.dataset.ala = a.ala;
      b.style.setProperty('--i', i);
      b.setAttribute('aria-current', 'false');
      b.innerHTML = `<span>${a.nome}</span>`;
      b.addEventListener('click', () => {
        escolher(i);
        if (!largo.matches) irPara(detalhe);
      });
      vitral.appendChild(b);
    });

    const dFoto = $('.detalhe__foto img', detalhe);
    const dAla = $('.detalhe__ala', detalhe);
    const dNome = $('.detalhe__nome', detalhe);
    const dTexto = $('.detalhe__texto', detalhe);
    const dItens = $('.detalhe__itens', detalhe);
    const dBotao = $('[data-falar]', detalhe);

    function escolher(i, imediato) {
      if (i === atual) return;
      const a = AREAS[i];
      const ala = ALAS[a.ala];
      const trocarFoto = dFoto.getAttribute('src') !== ala.img;
      $$('.vidro', vitral).forEach((v, k) => v.setAttribute('aria-current', k === i ? 'true' : 'false'));
      const aplicar = () => {
        detalhe.dataset.ala = a.ala;
        dAla.textContent = ala.nome;
        dNome.textContent = a.nome;
        dTexto.textContent = a.texto;
        dItens.innerHTML = a.itens.map((t) => `<li>${t}</li>`).join('');
        dBotao.dataset.area = a.nome;
        dBotao.dataset.ala = a.ala;
        dBotao.textContent = `Falar sobre ${a.nome.toLowerCase()}`;
        if (trocarFoto) {
          dFoto.src = ala.img; dFoto.alt = ala.alt;
          const mostrar = () => dFoto.classList.remove('trocando');
          if (dFoto.complete) requestAnimationFrame(mostrar); else dFoto.onload = mostrar;
        }
        detalhe.classList.remove('trocando');
      };
      atual = i;
      if (imediato || calmo) { aplicar(); return; }
      detalhe.classList.add('trocando');
      if (trocarFoto) dFoto.classList.add('trocando');
      setTimeout(aplicar, 280);
    }

    botoesAla.forEach((b) => {
      b.addEventListener('click', () => {
        const ativo = b.getAttribute('aria-pressed') === 'true';
        botoesAla.forEach((o) => o.setAttribute('aria-pressed', 'false'));
        if (ativo) { delete vitral.dataset.filtro; return; }
        b.setAttribute('aria-pressed', 'true');
        vitral.dataset.filtro = b.dataset.ala;
        const primeira = AREAS.findIndex((a) => a.ala === b.dataset.ala);
        if (AREAS[atual]?.ala !== b.dataset.ala) escolher(primeira);
      });
    });

    escolher(8, true); // Empresarial

    // a luz atravessa o vitral uma vez, quando ele aparece
    if ('IntersectionObserver' in window && !calmo) {
      const io = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        vitral.classList.add('acendendo');
        setTimeout(() => vitral.classList.remove('acendendo'), 3000);
        io.disconnect();
      }, { threshold: 0.45 });
      io.observe(vitral);
    }
  }

  /* ---------------------------------------------------------------
     Mapa: de Brasília às 27 capitais
  --------------------------------------------------------------- */
  const CAPITAIS = [
    ['DF', -15.79, -47.88], ['AC', -9.97, -67.81], ['AL', -9.67, -35.74], ['AP', 0.03, -51.07],
    ['AM', -3.12, -60.02], ['BA', -12.97, -38.5], ['CE', -3.73, -38.52], ['ES', -20.32, -40.34],
    ['GO', -16.69, -49.26], ['MA', -2.53, -44.3], ['MT', -15.6, -56.1], ['MS', -20.47, -54.62],
    ['MG', -19.92, -43.94], ['PA', -1.46, -48.49], ['PB', -7.12, -34.86], ['PR', -25.43, -49.27],
    ['PE', -8.05, -34.88], ['PI', -5.09, -42.8], ['RJ', -22.91, -43.17], ['RN', -5.79, -35.21],
    ['RS', -30.03, -51.23], ['RO', -8.76, -63.9], ['RR', 2.82, -60.67], ['SC', -27.6, -48.55],
    ['SP', -23.55, -46.63], ['SE', -10.91, -37.07], ['TO', -10.18, -48.33],
  ];
  const mapa = $('.mapa svg');
  if (mapa) {
    const NS = 'http://www.w3.org/2000/svg';
    const K = 10, LON0 = -74.5, LAT0 = 6;
    const px = (lon) => (lon - LON0) * K;
    const py = (lat) => (LAT0 - lat) * K;
    const el = (tag, attrs) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };
    const gGrade = $('.mapa__grade', mapa), gLinhas = $('.mapa__linhas', mapa), gPontos = $('.mapa__pontos', mapa);
    for (let lon = -70; lon <= -35; lon += 5) gGrade.appendChild(el('line', { x1: px(lon), y1: 0, x2: px(lon), y2: 410 }));
    for (let lat = 5; lat >= -35; lat -= 5) gGrade.appendChild(el('line', { x1: 0, y1: py(lat), x2: 420, y2: py(lat) }));

    const [, dLat, dLon] = CAPITAIS[0];
    const ox = px(dLon), oy = py(dLat);
    // ordena pela distância: as linhas mais curtas chegam primeiro
    const destinos = CAPITAIS.slice(1).map(([uf, lat, lon]) => {
      const x = px(lon), y = py(lat);
      return { uf, x, y, d: Math.hypot(x - ox, y - oy) };
    }).sort((a, b) => a.d - b.d);

    const linhas = destinos.map((c) => {
      const mxp = (ox + c.x) / 2, myp = (oy + c.y) / 2;
      const nx = -(c.y - oy) / c.d, ny = (c.x - ox) / c.d;
      const curva = c.d * 0.12;
      const p = el('path', { d: `M${ox},${oy} Q${mxp + nx * curva},${myp + ny * curva} ${c.x},${c.y}` });
      gLinhas.appendChild(p);
      const comp = p.getTotalLength();
      p.style.strokeDasharray = comp;
      p.style.strokeDashoffset = comp;
      const g = el('g', {});
      g.appendChild(el('circle', { cx: c.x, cy: c.y, r: 2.4 }));
      const tx = el('text', { x: c.x + 5, y: c.y + 3 }); tx.textContent = c.uf; g.appendChild(tx);
      gPontos.appendChild(g);
      return { p, comp, g };
    });
    const gDF = el('g', { class: 'df chegou' });
    gDF.appendChild(el('circle', { cx: ox, cy: oy, r: 5 }));
    const tDF = el('text', { x: ox + 8, y: oy - 6 }); tDF.textContent = 'Brasília'; gDF.appendChild(tDF);
    gPontos.appendChild(gDF);

    const conta = $('.mapa__conta');
    const secaoPais = $('.pais');
    function desenharMapa() {
      const r = secaoPais.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = calmo ? 1 : clamp((vh * 0.85 - r.top) / (r.height * 0.75));
      let n = 0;
      linhas.forEach((L, i) => {
        const q = clamp(p * 1.7 - (i / linhas.length) * 0.7);
        L.p.style.strokeDashoffset = L.comp * (1 - q);
        const chegou = q > 0.98;
        L.g.classList.toggle('chegou', chegou);
        if (chegou) n++;
      });
      if (conta) conta.textContent = String(n + 1);
    }
    window.addEventListener('scroll', desenharMapa, { passive: true });
    window.addEventListener('resize', desenharMapa);
    desenharMapa();
  }

  /* ---------------------------------------------------------------
     Equipe: abrir biografia
  --------------------------------------------------------------- */
  $$('.pessoa__topo').forEach((b) => {
    b.addEventListener('click', () => {
      const aberto = b.getAttribute('aria-expanded') === 'true';
      b.setAttribute('aria-expanded', String(!aberto));
      b.nextElementSibling.hidden = aberto;
      if (lenis) setTimeout(() => lenis.resize?.(), 50);
    });
  });
  $$('.duvidas details').forEach((d) => d.addEventListener('toggle', () => lenis?.resize?.()));
})();

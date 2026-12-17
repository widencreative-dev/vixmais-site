/* =========================================================
   VIX+ · site.js (base técnica do site da Widen)
   JavaScript puro. Única dependência: Lenis (rolagem suave).
   ========================================================= */

/* ---------- CONFIGURAÇÃO (preencher aqui) ---------- */
// URL que recebe o POST em JSON do formulário. Enquanto não for uma URL http(s), o envio cai direto no WhatsApp.
const WEBHOOK_URL = "";
// Número usado em todos os links de WhatsApp do site (Thiago Libardi, o mesmo do botão do site atual)
const WHATSAPP = "5527998052457";
// Rastreamento: deixe vazio o que ainda não existe; nada é carregado sem ID.
const GA4_ID = "";                 // ex.: "G-XXXXXXXXXX"
const ADS_ID = "";                 // ex.: "AW-123456789"
const ADS_ROTULO_FORM = "";        // rótulo de conversão do Google Ads para o formulário
const ADS_ROTULO_WHATS = "";       // rótulo de conversão do Google Ads para o clique no WhatsApp
const META_PIXEL_ID = "";          // Pixel da Meta, ex.: "123456789012345"

(function () {
  "use strict";

  // avisa o script do <head> que o JS carregou (senão ele desliga o movimento)
  window.__ok = true;

  const html = document.documentElement;
  const temMovimento = () => html.classList.contains("motion");
  const ponteiroFino = window.matchMedia("(pointer: fine)").matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  // roda depois do primeiro layout: medir antes disso força um reflow síncrono
  const aposPrimeiroQuadro = (fn) => requestAnimationFrame(() => setTimeout(fn, 0));

  /* =======================================================
     RASTREAMENTO (Google Tag + Pixel da Meta)
     ======================================================= */
  function carregarScript(src) {
    const s = document.createElement("script");
    s.async = true;
    s.src = src;
    document.head.appendChild(s);
  }

  if (GA4_ID || ADS_ID) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    if (GA4_ID) window.gtag("config", GA4_ID);
    if (ADS_ID) window.gtag("config", ADS_ID);
    carregarScript("https://www.googletagmanager.com/gtag/js?id=" + (GA4_ID || ADS_ID));
  }

  if (META_PIXEL_ID) {
    /* fila do Pixel da Meta (código-padrão, sem o carregamento do script) */
    !function (f, n) {
      if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = [];
    }(window);
    window.fbq("init", META_PIXEL_ID);
    window.fbq("track", "PageView");

    // o fbevents.js (~150 KB) só baixa na primeira interação ou 4 s depois do load;
    // até lá os eventos ficam na fila e são enviados assim que ele chega
    let pixelCarregado = false;
    const eventos = ["pointerdown", "keydown", "scroll", "touchstart", "wheel"];
    const carregarPixel = () => {
      if (pixelCarregado) return;
      pixelCarregado = true;
      eventos.forEach((ev) => window.removeEventListener(ev, carregarPixel));
      carregarScript("https://connect.facebook.net/en_US/fbevents.js");
    };
    eventos.forEach((ev) => window.addEventListener(ev, carregarPixel, { once: true, passive: true }));
    const depoisDoLoad = () => setTimeout(carregarPixel, 4000);
    if (document.readyState === "complete") depoisDoLoad();
    else window.addEventListener("load", depoisDoLoad, { once: true });
  }

  // dispara conversões: tipo "lead" (formulário) ou "whatsapp" (clique)
  function rastrear(tipo, extra) {
    try {
      if (window.gtag) {
        if (tipo === "lead") {
          window.gtag("event", "generate_lead", extra || {});
          if (ADS_ID && ADS_ROTULO_FORM) window.gtag("event", "conversion", { send_to: ADS_ID + "/" + ADS_ROTULO_FORM });
        } else {
          window.gtag("event", "contact", { method: "whatsapp" });
          if (ADS_ID && ADS_ROTULO_WHATS) window.gtag("event", "conversion", { send_to: ADS_ID + "/" + ADS_ROTULO_WHATS });
        }
      }
      if (window.fbq) window.fbq("track", tipo === "lead" ? "Lead" : "Contact");
    } catch (e) { /* rastreamento nunca pode quebrar o site */ }
  }

  document.addEventListener("click", (ev) => {
    const a = ev.target.closest('[data-conversao="whatsapp"]');
    if (a && a.tagName === "A") rastrear("whatsapp");
  });

  /* =======================================================
     WHATSAPP: todos os links com mensagem pronta
     ======================================================= */
  const linkWa = (msg) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`;
  const MSG_PADRAO = "Olá! Vim pelo site da Vix+ e quero falar com um corretor.";
  $$('a[href^="https://wa.me/"]').forEach((a) => {
    if (a.hasAttribute("data-whats-sucesso")) return;
    const imovel = a.dataset.imovel;
    const msg = imovel
      ? `Olá! Vi no site da Vix+ ${imovel} e tenho interesse. Pode me passar mais informações?`
      : a.dataset.whatsMsg || MSG_PADRAO;
    a.href = linkWa(msg);
  });

  /* =======================================================
     ROLAGEM SUAVE (Lenis) + ÂNCORAS
     ======================================================= */
  let lenis = null;
  let travado = false; // abertura em curso: o Lenis nasce parado
  if (temMovimento() && window.Lenis) {
    // o Lenis mede a página ao nascer: cria depois do primeiro layout
    aposPrimeiroQuadro(() => {
      lenis = new window.Lenis({ lerp: 0.12, smoothWheel: true, syncTouch: false });
      if (travado) lenis.stop(); // abertura ainda rodando
      const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    });
  }

  function irPara(alvo) {
    if (lenis) lenis.scrollTo(alvo, { offset: -84, duration: 1.3 });
    else {
      const y = alvo === 0 ? 0 : alvo.getBoundingClientRect().top + window.scrollY - 84;
      window.scrollTo({ top: y, behavior: temMovimento() ? "smooth" : "auto" });
    }
  }

  document.addEventListener("click", (ev) => {
    const a = ev.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute("href");
    if (id === "#" || id.length < 2) return;
    const alvo = id === "#inicio" ? 0 : document.getElementById(id.slice(1));
    if (alvo === null) return;
    ev.preventDefault();
    fecharMenu();
    irPara(alvo);
    history.pushState(null, "", id);
    // leva o foco junto, para quem navega por teclado
    if (alvo !== 0) {
      alvo.setAttribute("tabindex", "-1");
      alvo.focus({ preventScroll: true });
    }
  });

  /* =======================================================
     CABEÇALHO + MENU
     ======================================================= */
  const topo = $("[data-topo]");
  const menu = $("#menu");
  const botaoMenu = $(".hamburguer");

  function atualizarTopo() {
    topo.classList.toggle("compacto", window.scrollY > 40);
  }
  aposPrimeiroQuadro(atualizarTopo);
  window.addEventListener("scroll", atualizarTopo, { passive: true });

  function fecharMenu() {
    if (!menu.classList.contains("aberto")) return;
    menu.classList.remove("aberto");
    botaoMenu.setAttribute("aria-expanded", "false");
    botaoMenu.setAttribute("aria-label", "Abrir menu");
    if (lenis) lenis.start();
  }
  botaoMenu.addEventListener("click", () => {
    const abrir = !menu.classList.contains("aberto");
    menu.classList.toggle("aberto", abrir);
    botaoMenu.setAttribute("aria-expanded", String(abrir));
    botaoMenu.setAttribute("aria-label", abrir ? "Fechar menu" : "Abrir menu");
    if (lenis) abrir ? lenis.stop() : lenis.start();
  });
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && menu.classList.contains("aberto")) {
      fecharMenu();
      botaoMenu.focus();
    }
  });

  /* =======================================================
     ABERTURA
     ======================================================= */
  if (html.classList.contains("com-abertura") && temMovimento()) {
    travado = true;
    if (lenis) lenis.stop();
    setTimeout(() => { travado = false; if (lenis) lenis.start(); }, 1300);
    setTimeout(() => {
      const ab = $(".abertura");
      if (ab) ab.remove();
    }, 2400);
  }
  // libera a entrada do cabeçalho no próximo quadro
  requestAnimationFrame(() => html.classList.add("pronto"));

  /* =======================================================
     DIVISÃO DE TEXTO
     ======================================================= */
  // Títulos [data-split]: cada palavra numa máscara; preserva <em>, <mark> e <br>
  function dividirPalavras(el) {
    let i = 0;
    const percorrer = (no) => {
      Array.from(no.childNodes).forEach((filho) => {
        if (filho.nodeType === 3) {
          const partes = filho.textContent.split(/(\s+)/);
          const frag = document.createDocumentFragment();
          partes.forEach((p) => {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(" ")); return; }
            const w = document.createElement("span");
            w.className = "w";
            const wi = document.createElement("span");
            wi.className = "wi";
            wi.style.setProperty("--i", i++);
            wi.textContent = p;
            w.appendChild(wi);
            frag.appendChild(w);
          });
          no.replaceChild(frag, filho);
        } else if (filho.nodeType === 1 && filho.tagName !== "BR") {
          percorrer(filho);
        }
      });
    };
    el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
    percorrer(el);
    // leitores de tela leem o aria-label, não as palavras soltas
    $$(".w", el).forEach((w) => w.setAttribute("aria-hidden", "true"));
  }
  $$("[data-split]").forEach(dividirPalavras);

  // Parágrafo [data-acender]: palavras acendem em cascata
  $$("[data-acender]").forEach((el) => {
    const palavras = el.textContent.trim().split(/\s+/);
    el.textContent = "";
    palavras.forEach((p, i) => {
      const s = document.createElement("span");
      s.className = "ac";
      s.style.setProperty("--i", i);
      s.textContent = p;
      el.appendChild(s);
      if (i < palavras.length - 1) el.appendChild(document.createTextNode(" "));
    });
  });

  // índices para cascatas
  $$('[data-anim="lista"]').forEach((ul) => $$("li", ul).forEach((li, i) => li.style.setProperty("--i", i)));
  $$('[data-anim="form"]').forEach((f) => $$(":scope > .campo, :scope > .campo-duplo, :scope > .btn-enviar, :scope > .form-aviso", f).forEach((c, i) => c.style.setProperty("--i", i)));
  $$(".etapa").forEach((e, i) => e.style.setProperty("--i", i));
  $$('[data-anim="duvida"]').forEach((d, i) => d.style.setProperty("--d", (i % 2) * 0.14 + Math.floor(i / 2) * 0.08 + "s"));

  /* =======================================================
     CONTADORES
     ======================================================= */
  function contar(el) {
    const fim = parseInt(el.dataset.contar, 10);
    const pre = el.dataset.prefixo || "";
    const suf = el.dataset.sufixo || "";
    if (!temMovimento()) { el.textContent = pre + fim + suf; return; }
    const dur = 1600;
    const t0 = performance.now();
    const passo = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3); // easeOutCubic
      el.textContent = pre + Math.round(fim * e) + suf;
      if (p < 1) requestAnimationFrame(passo);
    };
    el.textContent = pre + "0" + suf;
    requestAnimationFrame(passo);
  }

  /* =======================================================
     COMO FUNCIONA: o "+" percorrendo a linha
     ======================================================= */
  function iniciarToken(trilha) {
    if (!temMovimento()) return;
    const anim = $("animateMotion", trilha);
    setTimeout(() => {
      trilha.classList.add("token-on");
      try { anim && anim.beginElement(); } catch (e) {}
    }, 2200);
  }

  /* =======================================================
     OBSERVADOR DE ENTRADA (uma vez por elemento)
     ======================================================= */
  // as peças do hero começam fora da tela (não dá para observar): entram junto com o hero
  const alvos = $$('[data-anim], [data-split], [data-acender], mark[data-marca], [data-contar], .cta-final').filter((el) => el.dataset.anim !== "hero");

  function entrar(el) {
    el.classList.add("is-in");
    if (el.hasAttribute("data-contar")) contar(el);
    const tipo = el.dataset.anim;
    if (tipo === "trilha") iniciarToken(el);
  }

  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entradas) => {
      entradas.forEach((en) => {
        if (!en.isIntersecting) return;
        entrar(en.target);
        io.unobserve(en.target);
      });
    }, { threshold: 0.16, rootMargin: "0px 0px -6% 0px" });
    alvos.forEach((el) => io.observe(el));
  } else {
    alvos.forEach(entrar);
  }

  // hero: grade de fundo e peças do visual
  const hero = $("[data-hero]");
  requestAnimationFrame(() => {
    if (!hero) return;
    hero.classList.add("is-ready");
    $$('[data-anim="hero"]', hero).forEach((el) => el.classList.add("is-in"));
  });

  /* =======================================================
     PARALLAX DO PONTEIRO NO HERO
     ======================================================= */
  if (hero && ponteiroFino && temMovimento()) {
    const camadas = $$(".camada[data-depth]", hero).map((el) => ({ el, d: parseFloat(el.dataset.depth) || 0 }));
    let alvoX = 0, alvoY = 0, x = 0, y = 0, rodando = false;
    const loop = () => {
      x += (alvoX - x) * 0.08;
      y += (alvoY - y) * 0.08;
      camadas.forEach(({ el, d }) => {
        el.style.transform = `translate3d(${(x * -22 * d).toFixed(2)}px, ${(y * -16 * d).toFixed(2)}px, 0)`;
      });
      if (Math.abs(alvoX - x) > 0.001 || Math.abs(alvoY - y) > 0.001) requestAnimationFrame(loop);
      else rodando = false;
    };
    const iniciar = () => { if (!rodando) { rodando = true; requestAnimationFrame(loop); } };
    hero.addEventListener("pointermove", (ev) => {
      const r = hero.getBoundingClientRect();
      alvoX = ((ev.clientX - r.left) / r.width) * 2 - 1;
      alvoY = ((ev.clientY - r.top) / r.height) * 2 - 1;
      iniciar();
    });
    hero.addEventListener("pointerleave", () => { alvoX = 0; alvoY = 0; iniciar(); });
  }

  /* =======================================================
     WHATSAPP FLUTUANTE: só depois que o hero sai da tela
     ======================================================= */
  const flutuante = $(".whats-flutuante");
  if (hero && flutuante && "IntersectionObserver" in window) {
    new IntersectionObserver(([en]) => {
      flutuante.classList.toggle("visivel", !en.isIntersecting);
    }, { threshold: 0 }).observe(hero);
  } else if (flutuante) {
    flutuante.classList.add("visivel");
  }

  /* =======================================================
     CARROSSEL DE IMÓVEIS: setas, pontos e avanço automático
     (pausa no hover/toque/foco e fora da tela; sem avanço com movimento reduzido)
     ======================================================= */
  /* =======================================================
     IMÓVEIS EM DESTAQUE: o carrossel lê os imóveis com
     "destaque": true do mesmo arquivo da página de imóveis.
     Os cartões escritos no HTML ficam como reserva (sem JS,
     buscadores, ou se o arquivo não carregar).
     ======================================================= */
  const FONTE_IMOVEIS = "/api/imoveis";
  const FONTE_RESERVA = "assets/data/imoveis.json";
  const carregarImoveis = () =>
    fetch(FONTE_IMOVEIS, { cache: "no-cache" })
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .catch(() => fetch(FONTE_RESERVA).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }));
  // ordem do arquivo: o 1º destaque vai para a foto grande, o 2º e o 3º para os cartões
  const principalIm = $("[data-im-principal]");
  const gradeIm = $("[data-im-grade]");
  if (principalIm && gradeIm) {
    const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
    const conteudo = (m, grande) => {
      const nome = m.condominio || m.bairro || m.titulo;
      const lugar = m.cidade ? `${m.cidade}/ES` : "";
      const selo = m.selo ? `<span class="im-status${m.lancamento ? " im-status-destaque" : ""}${m.finalidade === "locacao" ? " im-status-locacao" : ""}">${esc(m.selo)}</span>` : "";
      return `<a class="im-abrir" href="imoveis.html?imovel=${encodeURIComponent(m.id)}" aria-label="Ver fotos e detalhes: ${esc(m.titulo)}">
            <img src="${esc(m.fotos[0])}" width="640" height="793" loading="lazy" decoding="async" alt="${esc(m.foto_alt || m.titulo)}">
            ${selo}
            <span class="im-overlay"><span class="im-nome">${esc(nome)}</span>${lugar ? `<span class="im-cidade">${esc(lugar)}</span>` : ""}</span>
            ${grande ? `<span class="im-ver">Ver imóvel <svg class="i" aria-hidden="true"><use href="#i-seta"/></svg></span>` : `<span class="im-mais" aria-hidden="true"><svg class="i"><use href="#i-mais"/></svg></span>`}
          </a>`;
    };
    carregarImoveis()
      .then((d) => {
        const lista = (Array.isArray(d) ? d : d.imoveis || [])
          .filter((m) => m && m.id && m.ativo !== false && m.destaque === true && (m.fotos || [])[0]);
        if (!lista.length) return; // nenhum destaque marcado: mantém o que está no HTML
        const [primeiro, ...resto] = lista;
        const legenda = $("figcaption", principalIm);
        principalIm.innerHTML = conteudo(primeiro, true);
        if (legenda) principalIm.appendChild(legenda);
        const cta = $(".im-card-cta", gradeIm);
        gradeIm.innerHTML = resto.slice(0, 2).map((m) => `<article class="im-card" data-tipo="${esc(m.tipo)}">${conteudo(m, false)}</article>`).join("");
        if (cta) gradeIm.appendChild(cta);
      })
      .catch(() => {});
  }

  $$(".carrossel").forEach((carrossel) => {
    const trilha = $("[data-trilha]", carrossel);
    if (!trilha) return;
    const visiveis = () => Array.from(trilha.children).filter((c) => !c.hidden);
    const pontos = $(".carrossel-pontos", carrossel);
    const intervalo = Number(carrossel.dataset.intervalo) || 3500;
    const passo = () => {
      const c = visiveis();
      return c[1] ? c[1].offsetLeft - c[0].offsetLeft : trilha.clientWidth;
    };
    const maximo = () => trilha.scrollWidth - trilha.clientWidth;
    const total = () => Math.max(1, Math.round(maximo() / Math.max(1, passo())) + 1);
    const atual = () => Math.round(trilha.scrollLeft / Math.max(1, passo()));

    const marcar = () => $$("i", pontos).forEach((p, k) => p.classList.toggle("ativo", k === Math.min(atual(), total() - 1)));
    const montarPontos = () => {
      pontos.innerHTML = "<i></i>".repeat(total());
      marcar();
    };
    const ir = (k) => {
      const n = total();
      k = ((k % n) + n) % n; // volta ao início depois do último
      trilha.scrollTo({ left: Math.min(k * passo(), maximo()), behavior: "smooth" });
    };

    // avanço automático
    let timer = null, pausado = false, visivel = false;
    const parar = () => { clearInterval(timer); timer = null; };
    const reiniciar = () => {
      parar();
      if (temMovimento() && visivel && !pausado) timer = setInterval(() => ir(atual() + 1), intervalo);
    };

    $$(".carrossel-btn", carrossel).forEach((b) => b.addEventListener("click", () => { ir(atual() + Number(b.dataset.dir)); reiniciar(); }));
    trilha.addEventListener("scroll", marcar, { passive: true });
    trilha.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") { e.preventDefault(); ir(atual() + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); ir(atual() - 1); }
    });
    window.addEventListener("resize", montarPontos);
    carrossel.addEventListener("filtrado", () => { trilha.scrollTo({ left: 0 }); montarPontos(); reiniciar(); });
    aposPrimeiroQuadro(montarPontos);

    carrossel.addEventListener("pointerenter", () => { pausado = true; parar(); });
    carrossel.addEventListener("pointerleave", () => { pausado = false; reiniciar(); });
    carrossel.addEventListener("focusin", () => { pausado = true; parar(); });
    carrossel.addEventListener("focusout", () => { pausado = false; reiniciar(); });
    trilha.addEventListener("touchstart", () => { pausado = true; parar(); }, { passive: true });
    trilha.addEventListener("touchend", () => { pausado = false; setTimeout(reiniciar, 2500); }, { passive: true });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([en]) => { visivel = en.isIntersecting; reiniciar(); }, { threshold: .3 }).observe(carrossel);
    }
  });

  /* =======================================================
     DEPOIMENTOS: parede de cartões em cascata
     Os cartões ficam no HTML (#depWall). Com movimento, viram colunas
     que rolam sozinhas (3 no computador, 1 no celular), cada uma com
     uma cópia escondida para o loop fechar sem emenda.
     ======================================================= */
  const parede = $("#depWall");
  if (parede && temMovimento()) {
    const cartoes = $$(".dep-card", parede);
    const largo = window.matchMedia("(min-width: 860px)");
    const montar = () => {
      parede.textContent = "";
      // no computador, 3 colunas com os cartões distribuídos; no celular, 1 coluna com todos
      const nCol = largo.matches ? 3 : 1;
      for (let c = 0; c < nCol; c++) {
        const itens = cartoes.filter((_, i) => i % nCol === c);
        if (!itens.length) continue;
        const col = document.createElement("div");
        col.className = "dep-col" + (c % 2 ? " rev" : "");
        const trilho = document.createElement("div");
        trilho.className = "dep-track";
        // velocidade proporcional ao número de cartões: o ritmo fica igual em qualquer coluna
        trilho.style.animationDuration = itens.length * 8 + c * 4 + "s";
        trilho.style.animationDelay = -(c * 7) + "s";
        itens.forEach((el) => trilho.appendChild(el));
        // cópia escondida só para o loop fechar sem emenda
        itens.forEach((el) => {
          const k = el.cloneNode(true);
          k.setAttribute("aria-hidden", "true");
          trilho.appendChild(k);
        });
        col.appendChild(trilho);
        parede.appendChild(col);
        if ("IntersectionObserver" in window) {
          trilho.classList.add("pz");
          new IntersectionObserver(([en]) => trilho.classList.toggle("pz", !en.isIntersecting), { rootMargin: "200px 0px" }).observe(col);
        }
      }
    };
    montar();
    largo.addEventListener("change", montar);
  }

  /* =======================================================
     PILHA DE FOTOS ([data-pilha])
     data-pos 0 = frente. "Próxima" manda a da frente para trás;
     "anterior" traz a de trás para a frente. Passa sozinha a cada
     5 s enquanto está na tela (pausa com o mouse em cima).
     ======================================================= */
  $$("[data-pilha]").forEach((pilha) => {
    const fig = pilha.closest("figure");
    const itens = $$(".pilha-item", pilha);
    const contador = $(".pilha-contador b", fig);
    let ordem = itens.slice(); // ordem[0] está na frente
    let ocupado = false;
    const aplicar = () => {
      ordem.forEach((el, i) => {
        el.dataset.pos = i;
        el.setAttribute("aria-hidden", i === 0 ? "false" : "true");
      });
      if (contador) contador.textContent = itens.indexOf(ordem[0]) + 1;
    };
    const proxima = () => {
      if (ocupado) return;
      const frente = ordem[0];
      ordem = ordem.slice(1).concat(frente);
      if (!temMovimento()) { aplicar(); return; }
      ocupado = true;
      frente.classList.add("sai");
      // as outras já avançam enquanto a da frente desliza para fora
      ordem.slice(0, -1).forEach((el, i) => { el.dataset.pos = i; });
      if (contador) contador.textContent = itens.indexOf(ordem[0]) + 1;
      setTimeout(() => {
        frente.classList.remove("sai");
        frente.classList.add("entra-tras");
        frente.dataset.pos = ordem.length - 1;
        void frente.offsetWidth;
        frente.classList.remove("entra-tras");
        aplicar();
        ocupado = false;
      }, 450);
    };
    const anterior = () => {
      if (ocupado) return;
      ordem = [ordem[ordem.length - 1]].concat(ordem.slice(0, -1));
      aplicar();
    };
    aplicar();
    let timer = null;
    let pausado = false;
    const reiniciar = () => {
      clearInterval(timer);
      if (temMovimento() && !pausado) timer = setInterval(proxima, 5000);
    };
    $("[data-pilha-prox]", fig)?.addEventListener("click", () => { proxima(); reiniciar(); });
    $("[data-pilha-ant]", fig)?.addEventListener("click", () => { anterior(); reiniciar(); });
    pilha.addEventListener("click", () => { proxima(); reiniciar(); });
    fig.addEventListener("mouseenter", () => { pausado = true; clearInterval(timer); });
    fig.addEventListener("mouseleave", () => { pausado = false; reiniciar(); });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([en]) => {
        if (en.isIntersecting) reiniciar(); else clearInterval(timer);
      }, { threshold: 0.3 }).observe(fig);
    }
  });

  /* =======================================================
     FRASE DIGITADA ([data-digitar])
     O texto fica no HTML (Google e leitores de tela leem tudo).
     A parte ainda não digitada fica transparente e ocupa o
     espaço final, então a página não pula enquanto digita.
     ======================================================= */
  $$("[data-digitar]").forEach((el) => {
    if (!temMovimento() || !("IntersectionObserver" in window)) return;
    const texto = el.textContent.trim();
    el.setAttribute("aria-label", texto);
    el.textContent = "";
    const feito = document.createElement("span");
    const cursor = document.createElement("span");
    const resto = document.createElement("span");
    feito.setAttribute("aria-hidden", "true");
    resto.setAttribute("aria-hidden", "true");
    cursor.className = "dig-cursor";
    cursor.setAttribute("aria-hidden", "true");
    resto.className = "dig-resto";
    resto.textContent = texto;
    el.append(feito, cursor, resto);
    const obs = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting) return;
      obs.disconnect();
      let n = 0;
      const passo = () => {
        n++;
        feito.textContent = texto.slice(0, n);
        resto.textContent = texto.slice(n);
        if (n < texto.length) {
          const ch = texto[n - 1];
          // pausa um pouco depois de pontuação, como quem digita
          setTimeout(passo, ch === ":" || ch === "," ? 260 : 38 + Math.random() * 40);
        } else {
          setTimeout(() => cursor.classList.add("fim"), 1800);
        }
      };
      setTimeout(passo, 250);
    }, { threshold: 0.9 });
    obs.observe(el);
  });

  /* =======================================================
     FILTROS DOS IMÓVEIS
     ======================================================= */
  const filtros = $$(".filtro");
  const carrosselImoveis = $(".carrossel-imoveis");
  filtros.forEach((b) => b.addEventListener("click", () => {
    const f = b.dataset.filtro;
    filtros.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    $$(".imovel", carrosselImoveis).forEach((card) => {
      const t = card.dataset.tipo;
      card.hidden = !(f === "todos" || t === f || t === "todos");
    });
    carrosselImoveis.dispatchEvent(new Event("filtrado"));
  }));

  /* =======================================================
     DIVISÓRIA ENTRE SEÇÕES: onde a cor de fundo muda, a seção
     de cima "escorre" numa aba curva com uma seta no centro.
     A cor é lida da própria página, então acompanha o CSS.
     ======================================================= */
  (() => {
    const fundo = (el) => {
      for (let e = el; e; e = e.parentElement) {
        const c = getComputedStyle(e).backgroundColor;
        if (c && !/rgba\(0, 0, 0, 0\)|transparent/.test(c)) return c;
      }
      return "rgb(255, 255, 255)";
    };
    const claro = (rgb) => {
      const [r, g, b] = (rgb.match(/\d+(\.\d+)?/g) || [255, 255, 255]).map(Number);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b > 140;
    };
    const blocos = $$("main > section, body > section, body > footer").filter((el, i, a) => a.indexOf(el) === i);
    blocos.forEach((atual, i) => {
      const anterior = blocos[i - 1];
      if (!anterior || anterior.matches(".hero")) return; // o hero é foto: sem aba
      const cor = fundo(anterior);
      if (cor === fundo(atual)) return;
      if (getComputedStyle(atual).position === "static") atual.style.position = "relative";
      const aba = document.createElement("button");
      aba.type = "button";
      aba.className = "divisa" + (claro(cor) ? "" : " divisa-escura");
      aba.tabIndex = -1; // atalho só para o mouse; o teclado já percorre a página
      aba.setAttribute("aria-hidden", "true");
      aba.style.color = cor;
      aba.innerHTML = '<svg class="divisa-forma" viewBox="0 0 120 30" preserveAspectRatio="none"><path d="M0 0C22 0 32 30 60 30S98 0 120 0Z" fill="currentColor"/></svg><svg class="divisa-seta" viewBox="0 0 24 24"><path d="m7 10 5 5 5-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      aba.addEventListener("click", () => irPara(atual));
      atual.prepend(aba);
    });
  })();

  /* =======================================================
     IMAGENS QUE AINDA NÃO EXISTEM → placeholder com o nome
     ======================================================= */
  $$(".ph img").forEach((img) => {
    const marcar = () => img.parentElement.classList.add("ph-vazio");
    if (img.complete && img.naturalWidth === 0) marcar();
    else img.addEventListener("error", marcar, { once: true });
  });

  /* =======================================================
     ANO NO RODAPÉ
     ======================================================= */
  $$("[data-ano]").forEach((el) => (el.textContent = new Date().getFullYear()));

  /* =======================================================
     FORMULÁRIO DE QUALIFICAÇÃO
     ======================================================= */
  const form = $("#form-contato");
  if (form) {
    const campoWhats = $("#f-whats", form);

    // máscara (27) 99999-9999
    campoWhats.addEventListener("input", () => {
      const d = campoWhats.value.replace(/\D/g, "").slice(0, 11);
      let v = d;
      if (d.length > 0) v = "(" + d.slice(0, 2);
      if (d.length >= 3) v += ") " + d.slice(2, d.length > 10 ? 7 : 6);
      if (d.length > 6) v += "-" + d.slice(d.length > 10 ? 7 : 6);
      campoWhats.value = v;
    });

    const regras = {
      nome: (v) => v.trim().length >= 2 || "Digite seu nome.",
      whatsapp: (v) => v.replace(/\D/g, "").length >= 10 || "Digite o DDD + número completo.",
      email: (v) => !v.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) || "Confira o e-mail ou deixe em branco.",
      objetivo: (v) => !!v || "Escolha o que você procura.",
      tipo: (v) => !!v || "Escolha o tipo de imóvel.",
    };
    const ids = { nome: "e-nome", whatsapp: "e-whats", email: "e-email", objetivo: "e-objetivo", tipo: "e-tipo" };

    function valor(nome) {
      if (nome === "objetivo") {
        const r = $('input[name="objetivo"]:checked', form);
        return r ? r.value : "";
      }
      return form.elements[nome].value;
    }
    function validar(nome) {
      const r = regras[nome](valor(nome));
      const erro = document.getElementById(ids[nome]);
      const campo = erro.closest(".campo");
      const ok = r === true;
      erro.textContent = ok ? "" : r;
      campo.classList.toggle("invalido", !ok);
      const input = nome === "objetivo" ? null : form.elements[nome];
      if (input) {
        input.setAttribute("aria-invalid", String(!ok));
        input.setAttribute("aria-describedby", ids[nome]);
      }
      return ok;
    }
    // valida ao sair do campo e limpa o erro enquanto corrige
    Object.keys(regras).forEach((nome) => {
      if (nome === "objetivo") {
        $$('input[name="objetivo"]', form).forEach((r) => r.addEventListener("change", () => validar(nome)));
        return;
      }
      const el = form.elements[nome];
      el.addEventListener("blur", () => { if (el.value) validar(nome); });
      el.addEventListener(el.tagName === "SELECT" ? "change" : "input", () => {
        if (el.closest(".campo").classList.contains("invalido")) validar(nome);
      });
    });

    function utms() {
      const p = new URLSearchParams(location.search);
      const o = {};
      ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "fbclid"].forEach((k) => {
        if (p.get(k)) o[k] = p.get(k);
      });
      return o;
    }

    function linkWhats(d) {
      const msg = `Olá, Vix+! Sou ${d.nome}. Quero: ${d.objetivo.toLowerCase()}. Tipo de imóvel: ${d.tipo}.${d.local ? " Região: " + d.local + "." : ""} Pode me ajudar?`;
      return linkWa(msg);
    }

    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const todos = Object.keys(regras).map(validar);
      if (todos.includes(false)) {
        const primeiro = $(".campo.invalido input, .campo.invalido select", form);
        if (primeiro) primeiro.focus();
        return;
      }

      const dados = {
        nome: valor("nome").trim(),
        whatsapp: valor("whatsapp"),
        email: valor("email").trim(),
        objetivo: valor("objetivo"),
        tipo: valor("tipo"),
        local: form.elements.local.value.trim(),
        pagina: location.href,
        ...utms(),
        enviado_em: new Date().toISOString(),
      };
      const wa = linkWhats(dados);
      const webhookOk = /^https?:\/\//i.test(WEBHOOK_URL);

      // sem webhook configurado: vai direto para o WhatsApp
      if (!webhookOk) {
        rastrear("lead", { objetivo: dados.objetivo, tipo: dados.tipo });
        window.open(wa, "_blank", "noopener");
        mostrarSucesso(wa);
        return;
      }

      form.classList.add("enviando");
      try {
        const r = await fetch(WEBHOOK_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(dados),
        });
        if (!r.ok) throw new Error("HTTP " + r.status);
        rastrear("lead", { objetivo: dados.objetivo, tipo: dados.tipo });
        mostrarSucesso(wa);
      } catch (e) {
        // se o webhook falhar, o lead não se perde: segue pelo WhatsApp
        rastrear("lead", { objetivo: dados.objetivo, tipo: dados.tipo, falha_webhook: true });
        window.open(wa, "_blank", "noopener");
        mostrarSucesso(wa);
      } finally {
        form.classList.remove("enviando");
      }
    });

    function mostrarSucesso(wa) {
      const ok = $(".form-sucesso", form);
      $("[data-whats-sucesso]", ok).href = wa;
      ok.hidden = false;
      $("h3", ok).setAttribute("tabindex", "-1");
      $("h3", ok).focus();
    }
  }
})();

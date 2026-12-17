/* =========================================================
   VIX+ · imoveis.js (página imoveis.html)
   Lista os imóveis a partir de FONTE_IMOVEIS, com filtros por
   finalidade, tipo, cidade e bairro, e uma janela com fotos.
   JavaScript puro, sem dependências.
   ========================================================= */

/* ---------- CONFIGURAÇÃO ---------- */
// De onde vêm os imóveis. Hoje é um arquivo JSON; quando o painel admin
// existir, troque por uma URL da API que devolva o mesmo formato
// ({ "imoveis": [ ... ] }, campos descritos no LEIAME.md).
const FONTE_IMOVEIS = "/api/imoveis";
const FONTE_RESERVA = "assets/data/imoveis.json";
const carregarImoveis = () =>
  fetch(FONTE_IMOVEIS, { cache: "no-cache" })
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .catch(() => fetch(FONTE_RESERVA).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }));
const WHATSAPP = "5527998052457";

(function () {
  "use strict";

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const linkWa = (msg) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`;
  // tudo que vem do cadastro passa por aqui antes de virar HTML
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const TIPOS = { casa: "Casa", apartamento: "Apartamento", comercial: "Comercial e industrial", lote: "Lote ou terreno" };
  const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

  /* ---------- rastreamento (usa o que o site já tiver carregado) ---------- */
  function rastrear() {
    try {
      if (window.gtag) window.gtag("event", "contact", { method: "whatsapp" });
      if (window.fbq) window.fbq("track", "Contact");
    } catch (e) { /* nunca quebra a página */ }
  }
  document.addEventListener("click", (ev) => {
    if (ev.target.closest('[data-conversao="whatsapp"]')) rastrear();
  });

  /* ---------- WhatsApp com mensagem pronta ---------- */
  $$("a[data-whats-msg]").forEach((a) => (a.href = linkWa(a.dataset.whatsMsg)));
  const flutuante = $(".whats-flutuante");
  if (flutuante && !flutuante.dataset.whatsMsg) flutuante.href = linkWa("Olá! Vim pela página de imóveis da Vix+ e quero falar com um corretor.");

  /* ---------- ano do rodapé ---------- */
  $$("[data-ano]").forEach((el) => (el.textContent = new Date().getFullYear()));

  /* ---------- menu do celular ---------- */
  const menu = $("#menu");
  const botaoMenu = $(".hamburguer");
  if (menu && botaoMenu) {
    const fechar = () => {
      menu.classList.remove("aberto");
      botaoMenu.setAttribute("aria-expanded", "false");
      botaoMenu.setAttribute("aria-label", "Abrir menu");
    };
    botaoMenu.addEventListener("click", () => {
      const abrir = !menu.classList.contains("aberto");
      menu.classList.toggle("aberto", abrir);
      botaoMenu.setAttribute("aria-expanded", String(abrir));
      botaoMenu.setAttribute("aria-label", abrir ? "Fechar menu" : "Abrir menu");
    });
    $$("a", menu).forEach((a) => a.addEventListener("click", fechar));
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && menu.classList.contains("aberto")) { fechar(); botaoMenu.focus(); }
    });
  }
  requestAnimationFrame(() => document.documentElement.classList.add("pronto"));

  /* =======================================================
     LISTA DE IMÓVEIS
     ======================================================= */
  const form = $("[data-filtros]");
  const refinar = $("[data-refinar]");
  const lista = $("[data-lista]");
  const contagem = $("[data-contagem]");
  const vazio = $("[data-vazio]");
  if (!form || !lista) return;

  let imoveis = [];

  const precoTexto = (m) => {
    if (m.preco == null || m.preco === "") return "Consulte";
    return brl.format(Number(m.preco)) + (m.finalidade === "locacao" ? "/mês" : "");
  };
  const rotuloPreco = (m) => (m.finalidade === "locacao" ? "Aluguel" : "Valor");
  const localTexto = (m) => {
    const lugar = [m.bairro, m.cidade ? `${m.cidade}/ES` : ""].filter(Boolean).join(" · ");
    return [m.condominio, lugar].filter(Boolean).join(" · ");
  };
  const specs = (m) => {
    const s = [];
    if (m.area_m2) s.push(["i-area", `${m.area_m2} m²`]);
    if (m.quartos) s.push(["i-cama", `${m.quartos} ${m.quartos == 1 ? "quarto" : "quartos"}`]);
    if (m.vagas) s.push(["i-carro", `${m.vagas} ${m.vagas == 1 ? "vaga" : "vagas"}`]);
    (m.caracteristicas || []).forEach((c) => s.push(["i-check", c]));
    return s;
  };
  const specsHtml = (m, max, tag) => {
    const s = specs(m).slice(0, max || 99);
    const [a, b] = tag === "span" ? ["span", "span"] : ["ul", "li"];
    return s.length ? `<${a} class="imovel-specs">${s.map(([ic, t]) => `<${b}><svg aria-hidden="true"><use href="#${ic}"/></svg>${esc(t)}</${b}>`).join("")}</${a}>` : "";
  };
  const textoWa = (m) => m.texto_whatsapp || `${m.titulo}${m.bairro ? " (" + m.bairro + ")" : ""}`;
  // compara sem acento e sem maiúsculas: "jacuhy" acha "Jacuhy", "colina" acha "Colinas"
  const norm = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const normCodigo = (s) => norm(s).replace(/[^a-z0-9]/g, "");
  const unicos = (arr) => Array.from(new Set(arr.filter(Boolean))).sort((a, b) => a.localeCompare(b, "pt-BR"));

  /* ---------- lista suspensa própria (Pretensão e Tipo) ---------- */
  function dropdown(raiz, aoEscolher) {
    const gatilho = $(".bd-gatilho", raiz);
    const listaEl = $(".bd-lista", raiz);
    const valorEl = $(".bd-valor", raiz);
    const campo = $('input[type="hidden"]', raiz);
    const vazioTxt = valorEl.classList.contains("bd-vazio") ? valorEl.textContent : null;
    let ativo = 0;
    const opcoesEl = () => $$('[role="option"]', listaEl);
    const marcarAtivo = (k) => {
      const o = opcoesEl();
      ativo = (k + o.length) % o.length;
      o.forEach((el, n) => el.classList.toggle("ativo", n === ativo));
      listaEl.setAttribute("aria-activedescendant", o[ativo].id);
      // rola só dentro da lista, sem mexer na página
      const el = o[ativo];
      if (el.offsetTop < listaEl.scrollTop) listaEl.scrollTop = el.offsetTop;
      else if (el.offsetTop + el.offsetHeight > listaEl.scrollTop + listaEl.clientHeight) listaEl.scrollTop = el.offsetTop + el.offsetHeight - listaEl.clientHeight;
    };
    const abrir = () => {
      $$("[data-dropdown]").forEach((d) => d !== raiz && d.fechar && d.fechar());
      listaEl.hidden = false;
      gatilho.setAttribute("aria-expanded", "true");
      const o = opcoesEl();
      o.forEach((el, n) => (el.id = el.id || `${listaEl.id}-${n}`));
      marcarAtivo(Math.max(0, o.findIndex((el) => el.getAttribute("aria-selected") === "true")));
      listaEl.focus({ preventScroll: true });
    };
    const fechar = (devolverFoco) => {
      if (listaEl.hidden) return;
      listaEl.hidden = true;
      gatilho.setAttribute("aria-expanded", "false");
      if (devolverFoco) gatilho.focus({ preventScroll: true });
    };
    const definir = (valor, avisar) => {
      const o = opcoesEl();
      const el = o.find((x) => x.dataset.value === valor) || o[0];
      o.forEach((x) => x.setAttribute("aria-selected", String(x === el)));
      campo.value = el.dataset.value;
      // no Tipo, "Todos os tipos" mostra o texto de espera "Tipo imóvel"
      const mostrarVazio = vazioTxt && !el.dataset.value;
      valorEl.textContent = mostrarVazio ? vazioTxt : el.textContent;
      valorEl.classList.toggle("bd-vazio", !!mostrarVazio);
      if (avisar && aoEscolher) aoEscolher(campo.value);
    };
    gatilho.addEventListener("click", () => (listaEl.hidden ? abrir() : fechar(true)));
    gatilho.addEventListener("keydown", (ev) => {
      if (ev.key === "ArrowDown" || ev.key === "ArrowUp") { ev.preventDefault(); abrir(); }
    });
    listaEl.addEventListener("click", (ev) => {
      const el = ev.target.closest('[role="option"]');
      if (!el) return;
      definir(el.dataset.value, true);
      fechar(true);
    });
    listaEl.addEventListener("keydown", (ev) => {
      if (ev.key === "ArrowDown") { ev.preventDefault(); marcarAtivo(ativo + 1); }
      else if (ev.key === "ArrowUp") { ev.preventDefault(); marcarAtivo(ativo - 1); }
      else if (ev.key === "Home") { ev.preventDefault(); marcarAtivo(0); }
      else if (ev.key === "End") { ev.preventDefault(); marcarAtivo(-1); }
      else if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); definir(opcoesEl()[ativo].dataset.value, true); fechar(true); }
      else if (ev.key === "Escape") { ev.preventDefault(); fechar(true); }
      else if (ev.key === "Tab") fechar(false);
    });
    listaEl.addEventListener("mousemove", (ev) => {
      const el = ev.target.closest('[role="option"]');
      if (el) marcarAtivo(opcoesEl().indexOf(el));
    });
    raiz.fechar = () => fechar(false);
    return { definir, campo, listaEl, gatilho };
  }
  document.addEventListener("click", (ev) => {
    $$("[data-dropdown]").forEach((d) => !d.contains(ev.target) && d.fechar && d.fechar());
  });

  const inputQ = form.elements.q;
  const PH_TEXTO = inputQ.placeholder;
  const PH_CODIGO = "Digite o código do imóvel (ex.: VX-003)";
  const ddTipo = dropdown($(".bd-tipo", form));
  const ddPret = dropdown($(".bd-pretensao", form), (v) => modoCodigo(v === "codigo", true));
  function modoCodigo(liga, focar) {
    form.classList.toggle("modo-codigo", liga);
    inputQ.placeholder = liga ? PH_CODIGO : PH_TEXTO;
    $(".bd-tipo .bd-gatilho", form).disabled = liga;
    if (focar) inputQ.focus();
  }
  $("[data-busca-codigo]").addEventListener("click", () => { ddPret.definir("codigo"); modoCodigo(true, true); });

  /* ---------- sugestões ao digitar: cidades, bairros e condomínios cadastrados ---------- */
  const sugLista = $("#bd-sugestoes");
  let sugItens = [], sugAtivo = -1;
  const ICONE_SUG = {
    cidade: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.1-7-11.5A7 7 0 0 1 19 9.5C19 14.9 12 21 12 21Z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="9.5" r="2.5" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
    bairro: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5 12 4l9 6.5M5.5 9v11h13V9" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    condominio: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 21V5.5L11 3v18M11 8h6.5L20 10.5V21M2.5 21h19" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  };
  const GRUPOS = [["cidade", "Cidades"], ["bairro", "Bairros"], ["condominio", "Condomínios"]];
  // destaca o trecho digitado, mesmo quando um tem acento e o outro não
  // posição do termo no começo de uma palavra ("se" acha "Serra", não "Reserva")
  const inicioPalavra = (texto, t) => {
    for (let i = texto.indexOf(t); i >= 0; i = texto.indexOf(t, i + 1)) {
      if (i === 0 || !/[a-z0-9]/.test(texto[i - 1])) return i;
    }
    return -1;
  };
  function destacar(nome, termo) {
    const t = norm(termo);
    if (!t) return esc(nome);
    const chars = Array.from(nome);
    let plano = "", mapa = [];
    chars.forEach((ch, k) => { const n = norm(ch); plano += n; for (let x = 0; x < n.length; x++) mapa.push(k); });
    const i = inicioPalavra(plano, t);
    if (i < 0) return esc(nome);
    const ini = mapa[i], fim = mapa[i + t.length - 1] + 1;
    return esc(chars.slice(0, ini).join("")) + "<mark>" + esc(chars.slice(ini, fim).join("")) + "</mark>" + esc(chars.slice(fim).join(""));
  }
  function sugestoes(termo) {
    const pret = form.elements.pretensao.value;
    const base = imoveis.filter((m) => (pret === "venda" ? m.finalidade === "venda" : pret === "locacao" ? m.finalidade === "locacao" : pret === "novos" ? m.lancamento === true : true));
    const t = norm(termo.trim());
    const mapa = new Map();
    const somar = (tipo, nome, extra) => {
      if (!nome) return;
      const k = tipo + ":" + norm(nome) + ":" + norm(extra);
      const it = mapa.get(k) || { tipo, nome, extra, qtd: 0 };
      it.qtd++; mapa.set(k, it);
    };
    base.forEach((m) => { somar("cidade", m.cidade, ""); somar("bairro", m.bairro, m.cidade); somar("condominio", m.condominio, m.bairro || m.cidade); });
    let itens = Array.from(mapa.values());
    if (!t) itens = itens.filter((it) => it.tipo === "cidade"); // campo vazio: mostra as cidades
    else itens = itens.filter((it) => inicioPalavra(norm(it.nome), t) >= 0);
    // primeiro o que começa com o termo, depois o que tem mais imóveis
    const peso = (it) => (t && norm(it.nome).startsWith(t) ? 0 : 1);
    itens.sort((a, b) => peso(a) - peso(b) || b.qtd - a.qtd || a.nome.localeCompare(b.nome, "pt-BR"));
    const porGrupo = GRUPOS.map(([g]) => itens.filter((it) => it.tipo === g).slice(0, 5));
    return porGrupo.flat();
  }
  function fecharSug() {
    sugLista.hidden = true; sugAtivo = -1;
    inputQ.setAttribute("aria-expanded", "false");
    inputQ.removeAttribute("aria-activedescendant");
  }
  function marcarSug(k) {
    const ops = $$('[role="option"]', sugLista);
    if (!ops.length) return;
    sugAtivo = (k + ops.length) % ops.length;
    ops.forEach((el, n) => el.classList.toggle("ativo", n === sugAtivo));
    inputQ.setAttribute("aria-activedescendant", ops[sugAtivo].id);
    const el = ops[sugAtivo];
    if (el.offsetTop < sugLista.scrollTop) sugLista.scrollTop = el.offsetTop - 30;
    else if (el.offsetTop + el.offsetHeight > sugLista.scrollTop + sugLista.clientHeight) sugLista.scrollTop = el.offsetTop + el.offsetHeight - sugLista.clientHeight;
  }
  function abrirSug() {
    if (form.classList.contains("modo-codigo") || !imoveis.length) return fecharSug();
    const termo = inputQ.value;
    sugItens = sugestoes(termo);
    if (!sugItens.length && !termo.trim()) return fecharSug();
    let html = "", n = 0;
    GRUPOS.forEach(([g, rotulo]) => {
      const doGrupo = sugItens.filter((it) => it.tipo === g);
      if (!doGrupo.length) return;
      html += `<li class="sug-grupo" role="presentation">${rotulo}</li>`;
      doGrupo.forEach((it) => {
        const k = sugItens.indexOf(it);
        html += `<li role="option" id="bd-sug-${n++}" data-k="${k}" aria-selected="false">${ICONE_SUG[g]}<span class="sug-nome">${destacar(it.nome, termo)}${it.extra ? `<small>${esc(it.extra)}</small>` : ""}</span><span class="sug-qtd">${it.qtd} ${it.qtd === 1 ? "imóvel" : "imóveis"}</span></li>`;
      });
    });
    if (!html) html = `<li class="sug-vazio" role="presentation">Nenhuma cidade, bairro ou condomínio com “${esc(termo.trim())}”. Busque assim mesmo ou fale com um corretor.</li>`;
    sugLista.innerHTML = html;
    sugLista.hidden = false; sugAtivo = -1;
    inputQ.setAttribute("aria-expanded", "true");
    inputQ.removeAttribute("aria-activedescendant");
  }
  function escolherSug(it) {
    fecharSug();
    inputQ.value = it.nome;
    // cidade e bairro também ajustam os filtros de baixo
    const cidade = it.tipo === "cidade" ? it.nome : it.tipo === "bairro" ? it.extra : "";
    refinar.elements.cidade.value = cidade && Array.from(refinar.elements.cidade.options).some((o) => o.value === cidade) ? cidade : "";
    montarBairros();
    if (it.tipo === "bairro") refinar.elements.bairro.value = it.nome;
    form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event("submit", { cancelable: true }));
  }
  inputQ.addEventListener("input", abrirSug);
  inputQ.addEventListener("focus", abrirSug);
  inputQ.addEventListener("click", () => sugLista.hidden && abrirSug());
  inputQ.addEventListener("keydown", (ev) => {
    if (ev.key === "ArrowDown") { ev.preventDefault(); if (sugLista.hidden) abrirSug(); marcarSug(sugAtivo + 1); }
    else if (ev.key === "ArrowUp") { ev.preventDefault(); marcarSug(sugAtivo - 1); }
    else if (ev.key === "Escape" && !sugLista.hidden) { ev.preventDefault(); fecharSug(); }
    else if (ev.key === "Enter" && !sugLista.hidden && sugAtivo >= 0) {
      ev.preventDefault();
      const el = $$('[role="option"]', sugLista)[sugAtivo];
      escolherSug(sugItens[Number(el.dataset.k)]);
    } else if (ev.key === "Tab") fecharSug();
  });
  // mousedown (e não click) para escolher antes de o campo perder o foco
  sugLista.addEventListener("mousedown", (ev) => {
    const el = ev.target.closest('[role="option"]');
    ev.preventDefault();
    if (el) escolherSug(sugItens[Number(el.dataset.k)]);
  });
  sugLista.addEventListener("mousemove", (ev) => {
    const el = ev.target.closest('[role="option"]');
    if (el) marcarSug($$('[role="option"]', sugLista).indexOf(el));
  });
  document.addEventListener("click", (ev) => { if (!ev.target.closest(".bd-busca-wrap")) fecharSug(); });

  /* ---------- opções que saem dos dados ---------- */
  function montarTipos() {
    const tipos = unicos(imoveis.map((m) => m.tipo));
    ddTipo.listaEl.innerHTML = `<li role="option" data-value="" aria-selected="true">Todos os tipos</li>` +
      tipos.map((t) => `<li role="option" data-value="${esc(t)}">${esc(TIPOS[t] || t)}</li>`).join("");
  }
  function opcoes(select, itens, primeiro) {
    const atual = select.value;
    select.innerHTML = `<option value="">${primeiro}</option>` + itens.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join("");
    select.value = itens.some(([v]) => v === atual) ? atual : "";
  }
  function montarCidades() {
    opcoes(refinar.elements.cidade, unicos(imoveis.map((m) => m.cidade)).map((c) => [c, c]), "Todas as cidades");
  }
  function montarBairros() {
    const cidade = refinar.elements.cidade.value;
    const base = imoveis.filter((m) => m.bairro && (!cidade || m.cidade === cidade));
    const itens = unicos(base.map((m) => m.bairro)).map((b) => {
      const c = unicos(base.filter((m) => m.bairro === b).map((m) => m.cidade));
      return [b, !cidade && c.length ? `${b} (${c.join(", ")})` : b];
    });
    opcoes(refinar.elements.bairro, itens, itens.length ? "Todos os bairros" : "Nenhum bairro cadastrado");
    refinar.elements.bairro.disabled = !itens.length;
  }

  /* ---------- filtros <-> endereço da página ---------- */
  // o que vale é o que foi buscado (botão "Encontrar imóvel"); cidade, bairro e ordem valem na hora
  let busca = { pretensao: "venda", tipo: "", q: "" };
  const lerTudo = () => ({ ...busca, cidade: refinar.elements.cidade.value, bairro: refinar.elements.bairro.value, ordem: refinar.elements.ordem.value });
  function gravarUrl(f, imovelId) {
    const p = new URLSearchParams();
    if (f.pretensao && f.pretensao !== "venda") p.set("pretensao", f.pretensao);
    ["tipo", "q", "cidade", "bairro", "ordem"].forEach((k) => f[k] && p.set(k, f[k]));
    if (imovelId) p.set("imovel", imovelId);
    const q = p.toString();
    history.replaceState(null, "", location.pathname + (q ? "?" + q : ""));
  }
  function aplicarUrl() {
    const p = new URLSearchParams(location.search);
    // links antigos usavam ?finalidade=
    const pret = p.get("pretensao") || p.get("finalidade") || "venda";
    busca = { pretensao: ["venda", "locacao", "novos", "codigo"].includes(pret) ? pret : "venda", tipo: p.get("tipo") || "", q: p.get("q") || "" };
    ddPret.definir(busca.pretensao);
    ddTipo.definir(busca.tipo);
    inputQ.value = busca.q;
    modoCodigo(busca.pretensao === "codigo", false);
    if (p.get("cidade")) refinar.elements.cidade.value = p.get("cidade");
    montarBairros();
    if (p.get("bairro")) refinar.elements.bairro.value = p.get("bairro");
    if (p.get("ordem")) refinar.elements.ordem.value = p.get("ordem");
    return p.get("imovel");
  }

  /* ---------- filtragem ---------- */
  function filtrar(f) {
    let r;
    if (f.pretensao === "codigo") {
      const c = normCodigo(f.q);
      // "vx 7", "VX-007" e "7" acham o mesmo imóvel
      const num = (s) => { const d = String(s ?? "").match(/\d+/); return d ? Number(d[0]) : null; };
      const nq = num(f.q);
      r = c ? imoveis.filter((m) => normCodigo(m.codigo).includes(c) || (nq !== null && num(m.codigo) === nq)) : imoveis.slice();
    } else {
      const termos = norm(f.q).split(/\s+/).filter(Boolean);
      r = imoveis.filter((m) => {
        if (f.pretensao === "venda" && m.finalidade !== "venda") return false;
        if (f.pretensao === "locacao" && m.finalidade !== "locacao") return false;
        if (f.pretensao === "novos" && m.lancamento !== true) return false;
        if (f.tipo && m.tipo !== f.tipo) return false;
        if (!termos.length) return true;
        const texto = norm([m.titulo, m.condominio, m.bairro, m.cidade, TIPOS[m.tipo], m.codigo, ...(m.caracteristicas || [])].join(" "));
        return termos.every((t) => texto.includes(t));
      });
    }
    r = r.filter((m) => (!f.cidade || m.cidade === f.cidade) && (!f.bairro || m.bairro === f.bairro));
    const preco = (m) => (m.preco == null || m.preco === "" ? null : Number(m.preco));
    if (f.ordem === "menor" || f.ordem === "maior") {
      const s = f.ordem === "menor" ? 1 : -1;
      // "Consulte" (sem preço) vai sempre para o fim
      r = r.slice().sort((a, b) => (preco(a) == null) - (preco(b) == null) || s * ((preco(a) || 0) - (preco(b) || 0)));
    } else {
      r = r.slice().sort((a, b) => (b.destaque === true) - (a.destaque === true));
    }
    return r;
  }

  function cartao(m) {
    const foto = (m.fotos || [])[0];
    const n = (m.fotos || []).length;
    return `
      <article class="lista-card" data-id="${esc(m.id)}">
        <button type="button" class="lista-abrir" aria-haspopup="dialog" aria-label="Ver fotos e detalhes: ${esc(m.titulo)}">
          <span class="lista-foto">
            ${foto ? `<img src="${esc(foto)}" alt="${esc(m.titulo)}" loading="lazy" decoding="async">` : ""}
            ${m.selo ? `<span class="im-status${m.finalidade === "locacao" ? " im-status-locacao" : ""}">${esc(m.selo)}</span>` : ""}
            ${n > 1 ? `<span class="lista-nfotos"><svg class="i" aria-hidden="true"><use href="#i-mais"/></svg>${n} fotos</span>` : ""}
          </span>
          <span class="lista-corpo">
            <span class="im-local"><svg class="i" aria-hidden="true"><use href="#i-pin"/></svg>${esc(localTexto(m) || "Local a confirmar")}</span>
            <span class="lista-titulo">${esc(m.titulo)}</span>
            ${specsHtml(m, 3, "span")}
            <span class="lista-rodape">
              <span class="imovel-preco"><small>${rotuloPreco(m)}</small>${esc(precoTexto(m))}</span>
              <span class="lista-ver">${m.codigo ? `<span class="lista-codigo">Cód. ${esc(m.codigo)}</span>` : ""}Ver detalhes <svg class="i" aria-hidden="true"><use href="#i-seta"/></svg></span>
            </span>
          </span>
        </button>
      </article>`;
  }

  const NOMES_PRET = { venda: ["à venda", "à venda"], locacao: ["para alugar", "para alugar"], novos: ["novo", "novos"], codigo: ["", ""] };
  function render(manterUrl) {
    const f = lerTudo();
    const r = filtrar(f);
    lista.innerHTML = r.map(cartao).join("");
    const nomePret = (NOMES_PRET[f.pretensao] || ["", ""])[r.length === 1 ? 0 : 1];
    const sufixo = nomePret ? ` ${nomePret}` : "";
    contagem.textContent = f.pretensao === "codigo" && f.q
      ? `${r.length} ${r.length === 1 ? "imóvel" : "imóveis"} com o código “${f.q}”`
      : `${r.length} ${r.length === 1 ? "imóvel" : "imóveis"}${sufixo}${f.q && f.pretensao !== "codigo" ? ` para “${f.q}”` : ""}`;
    vazio.hidden = r.length > 0;
    const temFiltro = f.pretensao !== "venda" || f.tipo || f.q || f.cidade || f.bairro || f.ordem;
    $("[data-limpar-tudo]").hidden = !temFiltro;
    const pedido = [TIPOS[f.tipo], f.q && f.pretensao !== "codigo" ? f.q : "", f.bairro, f.cidade].filter(Boolean).join(", ");
    const quer = f.pretensao === "locacao" ? "alugar" : "comprar";
    $("[data-whats-vazio]").href = linkWa(f.pretensao === "codigo" && f.q
      ? `Olá! Vim pela página de imóveis da Vix+ e procuro o imóvel de código ${f.q}. Pode me ajudar?`
      : `Olá! Vim pela página de imóveis da Vix+ e quero ${quer} um imóvel${pedido ? " (" + pedido + ")" : ""}. Podem me enviar opções?`);
    if (!manterUrl) gravarUrl(f);
  }

  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    fecharSug();
    busca = { pretensao: form.elements.pretensao.value, tipo: form.elements.pretensao.value === "codigo" ? "" : form.elements.tipo.value, q: inputQ.value.trim() };
    render();
    $(".lista").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  });
  refinar.addEventListener("change", (ev) => {
    if (ev.target.name === "cidade") montarBairros();
    if (ev.target.name === "bairro" && ev.target.value && !refinar.elements.cidade.value) {
      // escolheu o bairro primeiro: preenche a cidade dele
      const m = imoveis.find((x) => x.bairro === ev.target.value);
      if (m && m.cidade) { const b = ev.target.value; refinar.elements.cidade.value = m.cidade; montarBairros(); refinar.elements.bairro.value = b; }
    }
    render();
  });
  const limparTudo = () => {
    busca = { pretensao: "venda", tipo: "", q: "" };
    ddPret.definir("venda"); ddTipo.definir(""); inputQ.value = ""; modoCodigo(false, false);
    refinar.reset(); montarBairros();
    render();
  };
  $("[data-limpar-tudo]").addEventListener("click", limparTudo);
  $("[data-limpar]").addEventListener("click", limparTudo);

  /* =======================================================
     JANELA: fotos e detalhes
     ======================================================= */
  const janela = $(".im-janela");
  const galeria = $("[data-galeria]", janela);
  const info = $("[data-info]", janela);
  let origem = null;

  function montarGaleria(m) {
    const fotos = (m.fotos || []).filter(Boolean);
    let i = 0;
    galeria.innerHTML = `
      <div class="galeria-palco">${fotos.length ? `<img src="${esc(fotos[0])}" alt="${esc(m.titulo)}, foto 1 de ${fotos.length}">` : ""}</div>
      ${m.selo ? `<span class="im-status${m.finalidade === "locacao" ? " im-status-locacao" : ""}">${esc(m.selo)}</span>` : ""}
      ${fotos.length > 1 ? `
        <button type="button" class="galeria-seta galeria-ant" aria-label="Foto anterior"><svg class="i" aria-hidden="true"><use href="#i-seta"/></svg></button>
        <button type="button" class="galeria-seta galeria-prox" aria-label="Próxima foto"><svg class="i" aria-hidden="true"><use href="#i-seta"/></svg></button>
        <span class="galeria-contador" aria-live="polite">1 / ${fotos.length}</span>
        <div class="galeria-miniaturas">${fotos.map((f, k) => `<button type="button" data-k="${k}" aria-label="Ver foto ${k + 1}"${k === 0 ? ' aria-current="true"' : ""}><img src="${esc(f)}" alt="" loading="lazy"></button>`).join("")}</div>` : ""}`;
    if (fotos.length < 2) return;
    const img = $(".galeria-palco img", galeria);
    const ir = (k) => {
      i = (k + fotos.length) % fotos.length;
      img.src = fotos[i];
      img.alt = `${m.titulo}, foto ${i + 1} de ${fotos.length}`;
      $(".galeria-contador", galeria).textContent = `${i + 1} / ${fotos.length}`;
      $$(".galeria-miniaturas button", galeria).forEach((b, k2) => b.toggleAttribute("aria-current", k2 === i));
    };
    $(".galeria-ant", galeria).addEventListener("click", () => ir(i - 1));
    $(".galeria-prox", galeria).addEventListener("click", () => ir(i + 1));
    $$(".galeria-miniaturas button", galeria).forEach((b) => b.addEventListener("click", () => ir(Number(b.dataset.k))));
    janela.onkeydown = (ev) => {
      if (ev.key === "ArrowRight") ir(i + 1);
      if (ev.key === "ArrowLeft") ir(i - 1);
    };
  }

  function abrir(m, botao) {
    if (!janela || typeof janela.showModal !== "function") return;
    origem = botao || null;
    janela.onkeydown = null;
    montarGaleria(m);
    info.innerHTML = `
      <p class="im-local"><svg class="i" aria-hidden="true"><use href="#i-pin"/></svg>${esc(localTexto(m) || "Local a confirmar")}</p>
      <h2 class="im-janela-titulo">${esc(m.titulo)}</h2>
      <p class="im-tipo">${esc(TIPOS[m.tipo] || "")}${m.finalidade === "locacao" ? " · Locação" : " · Venda"}${m.codigo ? ` · Cód. ${esc(m.codigo)}` : ""}</p>
      ${specsHtml(m)}
      ${m.descricao ? `<p class="im-descricao">${esc(m.descricao)}</p>` : ""}
      <p class="imovel-preco"><small>${rotuloPreco(m)}</small>${esc(precoTexto(m))}</p>
      <a class="btn btn-ouro" href="${linkWa(`Olá! Vi no site da Vix+ ${textoWa(m)} e tenho interesse. Pode me passar mais informações?`)}" target="_blank" rel="noopener" data-conversao="whatsapp">Tenho interesse <svg class="i" aria-hidden="true"><use href="#i-whats"/></svg></a>`;
    janela.showModal();
    gravarUrl(lerTudo(), m.id);
  }
  lista.addEventListener("click", (ev) => {
    const b = ev.target.closest(".lista-abrir");
    if (!b) return;
    const m = imoveis.find((x) => String(x.id) === b.closest(".lista-card").dataset.id);
    if (m) abrir(m, b);
  });
  if (janela) {
    $("[data-fechar-janela]", janela).addEventListener("click", () => janela.close());
    janela.addEventListener("click", (ev) => { if (ev.target === janela) janela.close(); });
    janela.addEventListener("close", () => {
      gravarUrl(lerTudo());
      if (origem && document.contains(origem)) origem.focus({ preventScroll: true });
    });
  }

  /* ---------- carregar ---------- */
  carregarImoveis()
    .then((d) => {
      imoveis = (Array.isArray(d) ? d : d.imoveis || []).filter((m) => m && m.id && m.ativo !== false);
      // "Serra", "serra " e "SERRA" viram a mesma cidade (vale a primeira grafia);
      // erro de digitação ("Sera") não tem como corrigir aqui: o painel deve escolher de uma lista
      // fica a grafia que começa com maiúscula e, entre essas, a mais usada
      const limpar = (v) => String(v ?? "").replace(/\s+/g, " ").trim();
      const unificar = (campo, chaveExtra) => {
        const votos = {};
        imoveis.forEach((m) => {
          const v = limpar(m[campo]);
          if (!v) return;
          const k = chaveExtra(m) + ":" + norm(v);
          (votos[k] = votos[k] || {})[v] = (votos[k][v] || 0) + 1;
        });
        const nota = (v, n) => (/^\p{Lu}/u.test(v) ? 1000 : 0) + n;
        imoveis.forEach((m) => {
          const v = limpar(m[campo]);
          if (!v) { m[campo] = ""; return; }
          const opcoes = votos[chaveExtra(m) + ":" + norm(v)];
          m[campo] = Object.keys(opcoes).sort((a, b) => nota(b, opcoes[b]) - nota(a, opcoes[a]))[0];
        });
      };
      unificar("cidade", () => "");
      unificar("bairro", (m) => norm(m.cidade));
      montarTipos();
      montarCidades();
      const abrirId = aplicarUrl();
      const m = abrirId && imoveis.find((x) => String(x.id) === abrirId);
      // veio de um cartão (ex.: página inicial) sem pretensão no link:
      // a lista atrás da janela segue o imóvel (o galpão abre em "Alugar")
      if (m && !new URLSearchParams(location.search).has("pretensao")) {
        busca.pretensao = m.finalidade === "locacao" ? "locacao" : "venda";
        ddPret.definir(busca.pretensao);
      }
      render(true);
      if (m) abrir(m, null);
    })
    .catch(() => {
      contagem.innerHTML = `Não foi possível carregar os imóveis agora. <a href="${linkWa("Olá! Vim pela página de imóveis da Vix+ e quero ver os imóveis disponíveis.")}" target="_blank" rel="noopener">Fale com um corretor no WhatsApp</a>.`;
    });
})();

/* =========================================================
   Painel Vix+ · imóveis do site
   Telas: primeiro acesso, entrar, lista, cadastro/edição.
   Os dados vão e voltam pela api.php; o site lê o
   assets/data/imoveis.json que ela grava.
   ========================================================= */
(() => {
  "use strict";

  const app = document.getElementById("app");
  const API = "/admin/api.php";
  const TIPOS = { casa: "Casa", apartamento: "Apartamento", comercial: "Comercial e industrial", lote: "Lote ou terreno" };
  const FINALIDADES = { venda: "Venda", locacao: "Locação" };
  const SELOS = ["À venda", "Locação", "Lançamento", "Oportunidade", "Porteira fechada", "Exclusivo"];
  const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

  let csrf = "";
  let usuario = null;
  let dados = { imoveis: [] };
  let filtro = { busca: "", ver: "todos" };
  let sujo = false; // formulário com mudanças não salvas

  /* ---------- utilidades ---------- */
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const chave = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
  const unicos = (arr) => Array.from(new Set(arr.filter(Boolean))).sort((a, b) => a.localeCompare(b, "pt-BR"));
  const foto = (f) => (/^https?:\/\//.test(f) ? f : "../" + f);
  function distancia(a, b) { // Levenshtein, para avisar de "Sera" x "Serra"
    const m = a.length, n = b.length;
    if (!m || !n) return m || n;
    let ant = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const at = [i];
      for (let j = 1; j <= n; j++) at[j] = Math.min(ant[j] + 1, at[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      ant = at;
    }
    return ant[n];
  }

  async function api(acao, corpo, metodo) {
    const op = { method: metodo || (corpo === undefined ? "GET" : "POST"), headers: { "X-CSRF": csrf }, credentials: "same-origin" };
    if (corpo instanceof FormData) op.body = corpo;
    else if (corpo !== undefined) { op.body = JSON.stringify(corpo); op.headers["Content-Type"] = "application/json"; }
    let r, d;
    try {
      r = await fetch(`${API}?acao=${acao}`, op);
      d = await r.json();
    } catch (e) {
      throw new Error("Sem resposta do servidor. Confira a internet e tente de novo.");
    }
    if (r.status === 401 && acao !== "entrar") { usuario = null; avisar("Sua sessão terminou. Entre de novo.", "erro"); telaEntrar(); throw new Error("sessão"); }
    if (!d.ok) throw new Error(d.erro || "Algo deu errado.");
    if (d.csrf) csrf = d.csrf;
    return d;
  }

  /* ---------- aviso flutuante ---------- */
  let avisoTimer;
  function avisar(msg, tipo = "ok") {
    let el = $(".aviso");
    if (!el) { el = document.createElement("div"); el.className = "aviso"; el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite"); document.body.appendChild(el); }
    el.textContent = msg;
    el.className = `aviso aviso-${tipo} visivel`;
    clearTimeout(avisoTimer);
    avisoTimer = setTimeout(() => el.classList.remove("visivel"), tipo === "erro" ? 6000 : 3200);
  }
  function erroNoForm(form, msg) {
    const el = $(".form-erro", form);
    if (el) { el.textContent = msg; el.hidden = !msg; if (msg) el.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
  }
  function ocupado(btn, sim, txt) {
    if (!btn) return;
    if (sim) { btn.dataset.txt = btn.textContent; btn.textContent = txt || "Salvando…"; btn.disabled = true; }
    else { btn.textContent = btn.dataset.txt || btn.textContent; btn.disabled = false; }
  }
  function confirmar(titulo, texto, sim = "Confirmar", perigo = false) {
    return new Promise((ok) => {
      const d = document.createElement("dialog");
      d.className = "dialogo";
      d.innerHTML = `<h2>${esc(titulo)}</h2><p>${esc(texto)}</p>
        <div class="dialogo-botoes"><button type="button" class="btn btn-claro" value="nao">Cancelar</button>
        <button type="button" class="btn ${perigo ? "btn-perigo" : "btn-ouro"}" value="sim">${esc(sim)}</button></div>`;
      document.body.appendChild(d);
      d.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) d.close(b.value); else if (e.target === d) d.close("nao"); });
      d.addEventListener("close", () => { ok(d.returnValue === "sim"); d.remove(); });
      d.showModal();
      $(`button[value="${perigo ? "nao" : "sim"}"]`, d).focus();
    });
  }

  const LOGO = `<img class="logo" src="../assets/img/logo-vix-escuro-280.webp" width="140" height="64" alt="Vix+ Negócios Imobiliários">`;
  function pronto() { app.classList.remove("carregando"); app.removeAttribute("aria-busy"); }

  /* =======================================================
     PRIMEIRO ACESSO e ENTRAR
     ======================================================= */
  function telaConfigurar() {
    pronto();
    document.title = "Primeiro acesso · Painel Vix+";
    app.innerHTML = `
      <main class="entrada">
        <form class="cartao entrada-cartao" novalidate>
          ${LOGO}
          <h1>Primeiro acesso</h1>
          <p class="sub">Crie a conta de quem vai cuidar dos imóveis do site. Use a chave de configuração que veio com o painel (está no arquivo <code>admin/config.php</code>). Depois disso, esta tela não abre mais.</p>
          <label class="campo"><span>Chave de configuração</span><input name="chave" required autocomplete="off" spellcheck="false"></label>
          <label class="campo"><span>Seu nome</span><input name="nome" required autocomplete="name"></label>
          <label class="campo"><span>E-mail</span><input name="email" type="email" required autocomplete="username"></label>
          <label class="campo"><span>Senha <small>(mínimo 10 caracteres)</small></span><input name="senha" type="password" required minlength="10" autocomplete="new-password"></label>
          <label class="campo"><span>Repita a senha</span><input name="senha2" type="password" required autocomplete="new-password"></label>
          <p class="form-erro" role="alert" hidden></p>
          <button class="btn btn-ouro btn-largo" type="submit">Criar conta e entrar</button>
        </form>
      </main>`;
    const f = $("form", app);
    $("[name=chave]", f).focus();
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(f));
      if (v.senha !== v.senha2) return erroNoForm(f, "As duas senhas não são iguais.");
      if (v.senha.length < 10) return erroNoForm(f, "A senha precisa ter pelo menos 10 caracteres.");
      const b = $("button[type=submit]", f);
      ocupado(b, true, "Criando…");
      try {
        await api("configurar", { chave: v.chave.trim(), nome: v.nome, email: v.email, senha: v.senha });
        await iniciar();
        avisar("Conta criada. Bem-vindo ao painel!");
      } catch (err) { erroNoForm(f, err.message); ocupado(b, false); }
    });
  }

  function telaEntrar() {
    pronto();
    document.title = "Entrar · Painel Vix+";
    app.innerHTML = `
      <main class="entrada">
        <form class="cartao entrada-cartao" novalidate>
          ${LOGO}
          <h1>Painel de imóveis</h1>
          <p class="sub">Entre para cadastrar, editar e escolher os destaques do site.</p>
          <label class="campo"><span>E-mail</span><input name="email" type="email" required autocomplete="username"></label>
          <label class="campo"><span>Senha</span>
            <span class="senha-wrap"><input name="senha" type="password" required autocomplete="current-password"><button type="button" class="ver-senha" aria-label="Mostrar senha" aria-pressed="false">Mostrar</button></span>
          </label>
          <p class="form-erro" role="alert" hidden></p>
          <button class="btn btn-ouro btn-largo" type="submit">Entrar</button>
          <a class="voltar-site" href="../">← Voltar ao site</a>
        </form>
      </main>`;
    const f = $("form", app);
    $("[name=email]", f).focus();
    $(".ver-senha", f).addEventListener("click", (e) => {
      const i = $("[name=senha]", f), mostrar = i.type === "password";
      i.type = mostrar ? "text" : "password";
      e.currentTarget.textContent = mostrar ? "Ocultar" : "Mostrar";
      e.currentTarget.setAttribute("aria-pressed", String(mostrar));
    });
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(f));
      if (!v.email || !v.senha) return erroNoForm(f, "Preencha e-mail e senha.");
      const b = $("button[type=submit]", f);
      ocupado(b, true, "Entrando…");
      try { await api("entrar", v); await iniciar(); }
      catch (err) { erroNoForm(f, err.message); ocupado(b, false); $("[name=senha]", f).select(); }
    });
  }

  /* =======================================================
     ESTRUTURA (topo do painel)
     ======================================================= */
  function moldura(conteudo) {
    pronto();
    app.innerHTML = `
      <header class="topo">
        <a class="topo-marca" href="#/">${LOGO}<span>Painel</span></a>
        <nav class="topo-acoes" aria-label="Conta">
          <a class="topo-link" href="../" target="_blank" rel="noopener">Ver site ↗</a>
          <a class="topo-link" href="../imoveis.html" target="_blank" rel="noopener">Página de imóveis ↗</a>
          <button type="button" class="topo-link" data-senha>Trocar senha</button>
          <span class="topo-usuario" title="${esc(usuario.email)}">${esc(usuario.nome)}</span>
          <button type="button" class="btn btn-claro btn-p" data-sair>Sair</button>
        </nav>
      </header>
      <main class="conteudo">${conteudo}</main>`;
    $("[data-sair]", app).addEventListener("click", async () => {
      if (sujo && !(await confirmar("Sair sem salvar?", "As mudanças deste imóvel ainda não foram salvas.", "Sair mesmo assim", true))) return;
      sujo = false;
      try { await api("sair", {}); } catch (e) {}
      usuario = null; location.hash = ""; telaEntrar();
    });
    $("[data-senha]", app).addEventListener("click", trocarSenha);
  }

  function trocarSenha() {
    const d = document.createElement("dialog");
    d.className = "dialogo";
    d.innerHTML = `<form method="dialog" novalidate>
      <h2>Trocar senha</h2>
      <label class="campo"><span>Senha atual</span><input name="atual" type="password" required autocomplete="current-password"></label>
      <label class="campo"><span>Nova senha <small>(mínimo 10 caracteres)</small></span><input name="nova" type="password" required minlength="10" autocomplete="new-password"></label>
      <label class="campo"><span>Repita a nova senha</span><input name="nova2" type="password" required autocomplete="new-password"></label>
      <p class="form-erro" role="alert" hidden></p>
      <div class="dialogo-botoes"><button type="button" class="btn btn-claro" data-fechar>Cancelar</button><button type="submit" class="btn btn-ouro">Salvar senha</button></div>
    </form>`;
    document.body.appendChild(d);
    const f = $("form", d);
    $("[data-fechar]", d).addEventListener("click", () => d.close());
    d.addEventListener("close", () => d.remove());
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(f));
      if (v.nova !== v.nova2) return erroNoForm(f, "As duas senhas novas não são iguais.");
      if (v.nova.length < 10) return erroNoForm(f, "A nova senha precisa ter pelo menos 10 caracteres.");
      const b = $("button[type=submit]", f);
      ocupado(b, true);
      try { await api("senha", { atual: v.atual, nova: v.nova }); d.close(); avisar("Senha trocada."); }
      catch (err) { erroNoForm(f, err.message); ocupado(b, false); }
    });
    d.showModal();
    $("[name=atual]", f).focus();
  }

  /* =======================================================
     LISTA DE IMÓVEIS
     ======================================================= */
  const precoTxt = (m) => (m.preco == null || m.preco === "" ? "Consulte" : brl.format(m.preco) + (m.finalidade === "locacao" ? "/mês" : ""));
  const localTxt = (m) => [m.condominio, m.bairro, m.cidade].filter(Boolean).join(" · ");

  // lugar na página inicial: 1º destaque ativo = foto grande, 2º e 3º = cartões
  function lugarInicial() {
    const mapa = {};
    dados.imoveis.filter((m) => m.ativo !== false && m.destaque === true && (m.fotos || [])[0]).slice(0, 3)
      .forEach((m, i) => (mapa[m.id] = ["Foto grande", "Cartão 1", "Cartão 2"][i]));
    return mapa;
  }

  function visiveis() {
    const t = chave(filtro.busca);
    return dados.imoveis.filter((m) => {
      if (filtro.ver === "ativos" && m.ativo === false) return false;
      if (filtro.ver === "inativos" && m.ativo !== false) return false;
      if (filtro.ver === "destaques" && m.destaque !== true) return false;
      if (filtro.ver === "venda" && m.finalidade !== "venda") return false;
      if (filtro.ver === "locacao" && m.finalidade !== "locacao") return false;
      if (!t) return true;
      return chave([m.codigo, m.titulo, m.cidade, m.bairro, m.condominio, TIPOS[m.tipo]].join(" ")).includes(t);
    });
  }

  function telaLista() {
    document.title = "Imóveis · Painel Vix+";
    const total = dados.imoveis.length;
    const ativos = dados.imoveis.filter((m) => m.ativo !== false).length;
    const dest = dados.imoveis.filter((m) => m.destaque === true && m.ativo !== false).length;
    moldura(`
      <div class="lista-cabeca">
        <div>
          <h1>Imóveis</h1>
          <p class="sub">${total} cadastrados · ${ativos} no site · ${dest} em destaque</p>
        </div>
        <a class="btn btn-ouro" href="#/novo">+ Novo imóvel</a>
      </div>
      <aside class="dica">
        <strong>Página inicial do site:</strong> mostra os 3 primeiros imóveis marcados como <em>destaque</em>, na ordem desta lista. O 1º vai para a foto grande e o 2º e o 3º para os cartões. Use as setas ↑ ↓ para mudar a ordem.
      </aside>
      <div class="lista-filtros">
        <label class="busca"><span class="sr">Buscar</span><input type="search" placeholder="Buscar por código, título, cidade, bairro…" value="${esc(filtro.busca)}" data-busca></label>
        <div class="pilulas" role="group" aria-label="Mostrar">
          ${[["todos", "Todos"], ["ativos", "No site"], ["inativos", "Escondidos"], ["destaques", "Destaques"], ["venda", "Venda"], ["locacao", "Locação"]]
            .map(([v, t]) => `<button type="button" data-ver="${v}" aria-pressed="${filtro.ver === v}">${t}</button>`).join("")}
        </div>
      </div>
      <div class="lista" data-lista></div>`);
    desenharLista();
    const b = $("[data-busca]", app);
    b.addEventListener("input", () => { filtro.busca = b.value; desenharLista(); });
    $$("[data-ver]", app).forEach((el) => el.addEventListener("click", () => {
      filtro.ver = el.dataset.ver;
      $$("[data-ver]", app).forEach((x) => x.setAttribute("aria-pressed", String(x === el)));
      desenharLista();
    }));
  }

  function desenharLista() {
    const caixa = $("[data-lista]", app);
    const itens = visiveis();
    const filtrado = filtro.ver !== "todos" || chave(filtro.busca) !== "";
    const lugar = lugarInicial();
    if (!itens.length) {
      caixa.innerHTML = `<div class="vazio"><p>${dados.imoveis.length ? "Nenhum imóvel com esse filtro." : "Nenhum imóvel cadastrado ainda."}</p>${dados.imoveis.length ? "" : `<a class="btn btn-ouro" href="#/novo">Cadastrar o primeiro</a>`}</div>`;
      return;
    }
    caixa.innerHTML = itens.map((m) => {
      const i = dados.imoveis.indexOf(m);
      const capa = (m.fotos || [])[0];
      return `
      <article class="item${m.ativo === false ? " item-inativo" : ""}" data-id="${esc(m.id)}">
        <a class="item-foto" href="#/editar/${encodeURIComponent(m.id)}" tabindex="-1" aria-hidden="true">${capa ? `<img src="${esc(foto(capa))}" alt="" loading="lazy">` : ""}</a>
        <div class="item-corpo">
          <p class="item-meta"><span class="cod">${esc(m.codigo || "sem código")}</span> · ${esc(TIPOS[m.tipo] || m.tipo)} · ${esc(FINALIDADES[m.finalidade] || "")}</p>
          <h2 class="item-titulo"><a href="#/editar/${encodeURIComponent(m.id)}">${esc(m.titulo)}</a></h2>
          <p class="item-local">${esc(localTxt(m) || "Sem local")}</p>
          <p class="item-tags">
            ${m.ativo === false ? `<span class="tag tag-cinza">Escondido do site</span>` : `<span class="tag tag-verde">No site</span>`}
            ${m.destaque ? `<span class="tag tag-ouro">Destaque</span>` : ""}
            ${lugar[m.id] ? `<span class="tag tag-escuro">Página inicial: ${lugar[m.id]}</span>` : ""}
            ${m.lancamento ? `<span class="tag">Lançamento</span>` : ""}
          </p>
        </div>
        <p class="item-preco">${esc(precoTxt(m))}</p>
        <div class="item-acoes">
          <button type="button" class="ico" data-mover="-1" aria-label="Subir ${esc(m.titulo)}" ${filtrado || i === 0 ? "disabled" : ""} title="${filtrado ? "Limpe a busca e o filtro para mudar a ordem" : "Subir"}">↑</button>
          <button type="button" class="ico" data-mover="1" aria-label="Descer ${esc(m.titulo)}" ${filtrado || i === dados.imoveis.length - 1 ? "disabled" : ""} title="${filtrado ? "Limpe a busca e o filtro para mudar a ordem" : "Descer"}">↓</button>
          <button type="button" class="btn btn-claro btn-p" data-alternar="destaque">${m.destaque ? "Tirar destaque" : "Destacar"}</button>
          <button type="button" class="btn btn-claro btn-p" data-alternar="ativo">${m.ativo === false ? "Mostrar no site" : "Esconder"}</button>
          <a class="btn btn-claro btn-p" href="#/editar/${encodeURIComponent(m.id)}">Editar</a>
          <button type="button" class="btn btn-perigo-claro btn-p" data-excluir>Excluir</button>
        </div>
      </article>`;
    }).join("");

    $$("[data-mover]", caixa).forEach((b) => b.addEventListener("click", () => mover(b.closest(".item").dataset.id, Number(b.dataset.mover))));
    $$("[data-alternar]", caixa).forEach((b) => b.addEventListener("click", () => alternar(b.closest(".item").dataset.id, b.dataset.alternar, b)));
    $$("[data-excluir]", caixa).forEach((b) => b.addEventListener("click", () => excluir(b.closest(".item").dataset.id)));
  }

  async function mover(id, dir) {
    const lista = dados.imoveis.slice();
    const i = lista.findIndex((m) => m.id === id), j = i + dir;
    if (i < 0 || j < 0 || j >= lista.length) return;
    [lista[i], lista[j]] = [lista[j], lista[i]];
    try {
      await api("ordenar", { ids: lista.map((m) => m.id) });
      dados.imoveis = lista;
      telaLista();
      const el = $(`.item[data-id="${CSS.escape(id)}"] [data-mover="${dir}"]`, app) || $(`.item[data-id="${CSS.escape(id)}"] .ico`, app);
      if (el && !el.disabled) el.focus();
    } catch (e) { if (e.message !== "sessão") avisar(e.message, "erro"); }
  }

  async function alternar(id, campo, btn) {
    const m = dados.imoveis.find((x) => x.id === id);
    if (!m) return;
    const novo = { ...m, [campo]: campo === "ativo" ? m.ativo === false : !m.destaque };
    ocupado(btn, true, "…");
    try {
      const r = await api("salvar", { imovel: novo });
      dados.imoveis[dados.imoveis.indexOf(m)] = r.imovel;
      avisar(campo === "ativo" ? (r.imovel.ativo ? "Imóvel de volta no site." : "Imóvel escondido do site.") : (r.imovel.destaque ? "Marcado como destaque." : "Destaque retirado."));
      telaLista();
    } catch (e) { ocupado(btn, false); if (e.message !== "sessão") avisar(e.message, "erro"); }
  }

  async function excluir(id) {
    const m = dados.imoveis.find((x) => x.id === id);
    if (!m) return;
    const ok = await confirmar("Excluir imóvel?", `“${m.titulo}” sai do site e as fotos enviadas por este painel são apagadas. Para tirar só por um tempo, use “Esconder”.`, "Excluir", true);
    if (!ok) return;
    try {
      await api("excluir", { id });
      dados.imoveis = dados.imoveis.filter((x) => x.id !== id);
      avisar("Imóvel excluído.");
      telaLista();
    } catch (e) { if (e.message !== "sessão") avisar(e.message, "erro"); }
  }

  /* =======================================================
     CADASTRO / EDIÇÃO
     ======================================================= */
  function telaForm(id) {
    const original = id ? dados.imoveis.find((m) => m.id === id) : null;
    if (id && !original) { avisar("Esse imóvel não existe mais.", "erro"); location.hash = "#/"; return; }
    const m = original ? structuredClone(original) : { tipo: "casa", finalidade: "venda", selo: "À venda", ativo: true, destaque: false, lancamento: false, fotos: [], caracteristicas: [] };
    document.title = (original ? "Editar" : "Novo imóvel") + " · Painel Vix+";

    const outros = dados.imoveis.filter((x) => x.id !== id);
    const cidades = unicos(outros.map((x) => x.cidade).concat(m.cidade || []));
    const condominios = unicos(outros.map((x) => x.condominio));
    const opt = (lista, atual) => lista.map((v) => `<option value="${esc(v)}" ${v === atual ? "selected" : ""}>${esc(v)}</option>`).join("");

    moldura(`
      <form class="form" novalidate>
        <div class="form-cabeca">
          <a class="voltar" href="#/">← Imóveis</a>
          <h1>${original ? esc(original.titulo) : "Novo imóvel"}</h1>
          ${original ? `<a class="topo-link" href="../imoveis.html?imovel=${encodeURIComponent(original.id)}" target="_blank" rel="noopener">Ver no site ↗</a>` : ""}
        </div>

        <section class="cartao bloco">
          <h2>Principal</h2>
          <div class="grade">
            <label class="campo col-2"><span>Título do anúncio *</span><input name="titulo" required maxlength="140" value="${esc(m.titulo)}" placeholder="Ex.: Casa com piscina e espaço gourmet"></label>
            <label class="campo"><span>Código</span><input name="codigo" maxlength="20" value="${esc(m.codigo)}" placeholder="Automático (ex.: VX-009)"></label>
            <label class="campo"><span>Tipo *</span><select name="tipo">${Object.entries(TIPOS).map(([v, t]) => `<option value="${v}" ${m.tipo === v ? "selected" : ""}>${t}</option>`).join("")}</select></label>
            <label class="campo"><span>Finalidade *</span><select name="finalidade">${Object.entries(FINALIDADES).map(([v, t]) => `<option value="${v}" ${m.finalidade === v ? "selected" : ""}>${t}</option>`).join("")}</select></label>
            <label class="campo"><span>Selo na foto</span><input name="selo" list="lista-selos" maxlength="30" value="${esc(m.selo)}" placeholder="Ex.: À venda"></label>
            <datalist id="lista-selos">${SELOS.map((s) => `<option value="${esc(s)}">`).join("")}</datalist>
          </div>
        </section>

        <section class="cartao bloco">
          <h2>Localização</h2>
          <p class="ajuda">Escolha da lista para não duplicar (“Serra” e “Sera” virariam duas cidades no filtro do site). Só use “nova” se ainda não existir.</p>
          <div class="grade">
            <div class="campo">
              <label for="f-cidade">Cidade *</label>
              <select id="f-cidade" data-cidade-sel>
                <option value="">Escolha…</option>${opt(cidades, m.cidade)}<option value="__nova">+ Nova cidade…</option>
              </select>
              <input class="novo-valor" data-cidade-nova maxlength="80" placeholder="Nome da nova cidade" hidden>
            </div>
            <div class="campo">
              <label for="f-bairro">Bairro</label>
              <select id="f-bairro" data-bairro-sel></select>
              <input class="novo-valor" data-bairro-novo maxlength="80" placeholder="Nome do novo bairro" hidden>
            </div>
            <label class="campo"><span>Condomínio ou empreendimento</span><input name="condominio" list="lista-cond" maxlength="80" value="${esc(m.condominio)}" placeholder="Opcional"></label>
            <datalist id="lista-cond">${condominios.map((s) => `<option value="${esc(s)}">`).join("")}</datalist>
          </div>
          <p class="aviso-parecido" data-parecido hidden></p>
        </section>

        <section class="cartao bloco">
          <h2>Detalhes</h2>
          <div class="grade grade-4">
            <label class="campo"><span>Área (m²)</span><input name="area_m2" inputmode="numeric" value="${esc(m.area_m2 ?? "")}"></label>
            <label class="campo"><span>Quartos</span><input name="quartos" inputmode="numeric" value="${esc(m.quartos ?? "")}"></label>
            <label class="campo"><span>Vagas</span><input name="vagas" inputmode="numeric" value="${esc(m.vagas ?? "")}"></label>
            <label class="campo"><span>Preço (R$)</span><input name="preco" inputmode="decimal" value="${m.preco == null ? "" : esc(String(m.preco).replace(".", ","))}" placeholder="Vazio = Consulte"></label>
          </div>
          <div class="campo">
            <label for="f-car">Características <small>(Enter para adicionar, até 12)</small></label>
            <div class="tags-campo" data-tags>
              <input id="f-car" maxlength="40" placeholder="Ex.: Piscina, Varanda gourmet…">
            </div>
          </div>
          <label class="campo"><span>Descrição</span><textarea name="descricao" rows="6" maxlength="3000" placeholder="Conte o que o imóvel tem de melhor.">${esc(m.descricao)}</textarea></label>
        </section>

        <section class="cartao bloco">
          <h2>Fotos *</h2>
          <p class="ajuda">A primeira é a capa (aparece nos cartões e na página inicial). Fotos horizontais e sem texto por cima ficam melhores. As fotos são reduzidas para no máximo 1600 px antes de enviar.</p>
          <div class="fotos" data-fotos></div>
          <label class="enviar-fotos">
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple data-arquivo>
            <span>+ Adicionar fotos</span>
          </label>
          <p class="progresso" data-progresso hidden></p>
          <label class="campo"><span>Descrição da capa para acessibilidade</span><input name="foto_alt" maxlength="160" value="${esc(m.foto_alt)}" placeholder="Ex.: Fachada da casa com piscina e jardim"></label>
        </section>

        <section class="cartao bloco">
          <h2>No site</h2>
          <div class="chaves">
            <label class="chave"><input type="checkbox" name="ativo" ${m.ativo !== false ? "checked" : ""}><span><strong>Mostrar no site</strong><small>Desmarque para esconder sem apagar.</small></span></label>
            <label class="chave"><input type="checkbox" name="destaque" ${m.destaque ? "checked" : ""}><span><strong>Destaque</strong><small>Vem primeiro na página de imóveis e pode ir para a página inicial.</small></span></label>
            <label class="chave"><input type="checkbox" name="lancamento" ${m.lancamento ? "checked" : ""}><span><strong>Lançamento</strong><small>Aparece em “Novos” na busca.</small></span></label>
          </div>
          <label class="campo"><span>Nome do imóvel na mensagem do WhatsApp</span><input name="texto_whatsapp" maxlength="120" value="${esc(m.texto_whatsapp)}" placeholder="Ex.: a casa no Bosque dos Ipês"></label>
          <p class="ajuda">A mensagem fica: “Vi no site da Vix+ <em>___</em> e tenho interesse”. Vazio usa o título.</p>
        </section>

        <p class="form-erro" role="alert" hidden></p>
        <div class="form-barra">
          <a class="btn btn-claro" href="#/">Cancelar</a>
          <button class="btn btn-ouro" type="submit">${original ? "Salvar alterações" : "Cadastrar imóvel"}</button>
        </div>
      </form>`);

    const f = $("form.form", app);
    sujo = false;
    f.addEventListener("input", () => (sujo = true));
    f.addEventListener("change", () => (sujo = true));

    /* ---- cidade e bairro: escolhidos da lista, com "nova" conferindo parecidos ---- */
    const selC = $("[data-cidade-sel]", f), novaC = $("[data-cidade-nova]", f);
    const selB = $("[data-bairro-sel]", f), novoB = $("[data-bairro-novo]", f);
    const parecido = $("[data-parecido]", f);
    const cidadeAtual = () => (selC.value === "__nova" ? novaC.value.trim() : selC.value);
    const bairroAtual = () => (selB.value === "__novo" ? novoB.value.trim() : selB.value);

    function montarBairros(manter) {
      const c = chave(cidadeAtual());
      const lista = unicos(outros.filter((x) => c && chave(x.cidade) === c).map((x) => x.bairro).concat(manter && chave(m.cidade) === c ? m.bairro || [] : []));
      const atual = manter ? m.bairro : "";
      selB.innerHTML = `<option value="">${c ? "Sem bairro" : "Escolha a cidade primeiro"}</option>${opt(lista, atual)}${c ? `<option value="__novo">+ Novo bairro…</option>` : ""}`;
      selB.disabled = !c;
      novoB.hidden = true; novoB.value = "";
    }
    // avisa quando o nome novo parece com um que já existe
    function conferirParecido(valor, existentes, rotulo, aoUsar) {
      parecido.hidden = true;
      const k = chave(valor);
      if (!k) return;
      const igual = existentes.find((e) => chave(e) === k);
      const perto = igual || existentes.find((e) => distancia(chave(e), k) <= 2 && Math.min(k.length, chave(e).length) >= 4);
      if (!perto) return;
      parecido.innerHTML = `${igual ? "Já existe" : "Parece com"} ${rotulo} <strong>${esc(perto)}</strong>. <button type="button" class="link">Usar “${esc(perto)}”</button>`;
      parecido.hidden = false;
      $("button", parecido).addEventListener("click", () => { aoUsar(perto); parecido.hidden = true; });
    }
    selC.addEventListener("change", () => {
      novaC.hidden = selC.value !== "__nova";
      if (!novaC.hidden) novaC.focus();
      parecido.hidden = true;
      montarBairros(false);
    });
    novaC.addEventListener("input", () => {
      montarBairros(false);
      conferirParecido(novaC.value, cidades, "a cidade", (v) => { selC.value = v; novaC.hidden = true; novaC.value = ""; montarBairros(false); });
    });
    selB.addEventListener("change", () => {
      novoB.hidden = selB.value !== "__novo";
      if (!novoB.hidden) novoB.focus();
      parecido.hidden = true;
    });
    novoB.addEventListener("input", () => {
      const existentes = $$("option", selB).map((o) => o.value).filter((v) => v && v !== "__novo");
      conferirParecido(novoB.value, existentes, "o bairro", (v) => { selB.value = v; novoB.hidden = true; novoB.value = ""; });
    });
    montarBairros(true);

    /* ---- características (etiquetas) ---- */
    const tagsBox = $("[data-tags]", f), tagIn = $("#f-car", f);
    let car = (m.caracteristicas || []).slice();
    function desenharTags() {
      $$(".tag-item", tagsBox).forEach((x) => x.remove());
      car.forEach((c, i) => {
        const s = document.createElement("span");
        s.className = "tag-item";
        s.innerHTML = `${esc(c)} <button type="button" aria-label="Remover ${esc(c)}">×</button>`;
        $("button", s).addEventListener("click", () => { car.splice(i, 1); sujo = true; desenharTags(); tagIn.focus(); });
        tagsBox.insertBefore(s, tagIn);
      });
      tagIn.disabled = car.length >= 12;
    }
    function addTag() {
      const v = tagIn.value.replace(/[,;]+$/, "").trim();
      if (v && car.length < 12 && !car.some((c) => chave(c) === chave(v))) { car.push(v); sujo = true; desenharTags(); }
      tagIn.value = "";
    }
    tagIn.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTag(); }
      else if (e.key === "Backspace" && !tagIn.value && car.length) { car.pop(); sujo = true; desenharTags(); }
    });
    tagIn.addEventListener("blur", addTag);
    tagsBox.addEventListener("click", (e) => { if (e.target === tagsBox) tagIn.focus(); });
    desenharTags();

    /* ---- fotos ---- */
    let fotos = (m.fotos || []).slice();
    const fotosBox = $("[data-fotos]", f), prog = $("[data-progresso]", f);
    function desenharFotos() {
      if (!fotos.length) { fotosBox.innerHTML = `<p class="fotos-vazio">Nenhuma foto ainda.</p>`; return; }
      fotosBox.innerHTML = fotos.map((p, i) => `
        <figure class="foto${i === 0 ? " foto-capa" : ""}">
          <img src="${esc(foto(p))}" alt="Foto ${i + 1}" loading="lazy">
          ${i === 0 ? `<span class="foto-selo">Capa</span>` : ""}
          <figcaption>
            <button type="button" class="ico" data-f="esq" data-i="${i}" aria-label="Mover foto ${i + 1} para a esquerda" ${i === 0 ? "disabled" : ""}>←</button>
            ${i ? `<button type="button" class="link" data-f="capa" data-i="${i}">Usar como capa</button>` : `<span></span>`}
            <button type="button" class="ico" data-f="dir" data-i="${i}" aria-label="Mover foto ${i + 1} para a direita" ${i === fotos.length - 1 ? "disabled" : ""}>→</button>
            <button type="button" class="ico ico-perigo" data-f="tirar" data-i="${i}" aria-label="Tirar foto ${i + 1}">×</button>
          </figcaption>
        </figure>`).join("");
      $$("[data-f]", fotosBox).forEach((b) => b.addEventListener("click", () => {
        const i = Number(b.dataset.i);
        const acao = b.dataset.f;
        if (acao === "esq" && i > 0) [fotos[i - 1], fotos[i]] = [fotos[i], fotos[i - 1]];
        if (acao === "dir" && i < fotos.length - 1) [fotos[i + 1], fotos[i]] = [fotos[i], fotos[i + 1]];
        if (acao === "capa") fotos.unshift(fotos.splice(i, 1)[0]);
        if (acao === "tirar") fotos.splice(i, 1);
        sujo = true;
        desenharFotos();
      }));
    }
    desenharFotos();

    // reduz no navegador antes de enviar (mais rápido e não passa do limite do servidor)
    async function reduzir(arquivo) {
      const max = 1600;
      let img;
      try { img = await createImageBitmap(arquivo, { imageOrientation: "from-image" }); }
      catch (e) { return arquivo; }
      const r = Math.min(1, max / Math.max(img.width, img.height));
      if (r === 1 && arquivo.size < 1.5 * 1024 * 1024) return arquivo;
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      const blob = await new Promise((ok) => c.toBlob(ok, "image/webp", 0.86));
      if (blob && blob.type === "image/webp") return new File([blob], "foto.webp", { type: "image/webp" });
      const jpg = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.86));
      return jpg ? new File([jpg], "foto.jpg", { type: "image/jpeg" }) : arquivo;
    }
    $("[data-arquivo]", f).addEventListener("change", async (e) => {
      const arquivos = Array.from(e.target.files || []);
      e.target.value = "";
      if (!arquivos.length) return;
      prog.hidden = false;
      let feitas = 0, falhas = [];
      for (const a of arquivos) {
        prog.textContent = `Enviando foto ${feitas + falhas.length + 1} de ${arquivos.length}…`;
        try {
          const fd = new FormData();
          fd.append("foto", await reduzir(a));
          const r = await api("foto", fd);
          fotos.push(r.caminho);
          feitas++;
          sujo = true;
          desenharFotos();
        } catch (err) { if (err.message === "sessão") return; falhas.push(`${a.name}: ${err.message}`); }
      }
      prog.textContent = falhas.length ? `${feitas} enviada(s). Com problema: ${falhas.join(" · ")}` : `${feitas} foto(s) enviada(s). Lembre de salvar o imóvel.`;
      prog.classList.toggle("progresso-erro", falhas.length > 0);
    });

    /* ---- salvar ---- */
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      addTag();
      const v = Object.fromEntries(new FormData(f));
      const cidade = cidadeAtual();
      if (!v.titulo.trim()) return erroNoForm(f, "Dê um título ao imóvel.");
      if (!cidade) return erroNoForm(f, "Escolha a cidade.");
      if (!fotos.length) return erroNoForm(f, "Envie pelo menos uma foto.");
      erroNoForm(f, "");
      const imovel = {
        id: original ? original.id : "",
        titulo: v.titulo, codigo: v.codigo, tipo: v.tipo, finalidade: v.finalidade, selo: v.selo,
        cidade, bairro: bairroAtual(), condominio: v.condominio,
        area_m2: v.area_m2, quartos: v.quartos, vagas: v.vagas, preco: v.preco.trim(),
        caracteristicas: car, descricao: v.descricao, fotos, foto_alt: v.foto_alt,
        ativo: !!v.ativo, destaque: !!v.destaque, lancamento: !!v.lancamento, texto_whatsapp: v.texto_whatsapp,
      };
      const b = $("button[type=submit]", f);
      ocupado(b, true);
      try {
        const r = await api("salvar", { imovel });
        if (original) dados.imoveis[dados.imoveis.findIndex((x) => x.id === original.id)] = r.imovel;
        else dados.imoveis.unshift(r.imovel);
        sujo = false;
        avisar(original ? "Alterações salvas. O site já mostra a versão nova." : "Imóvel cadastrado e publicado no site.");
        location.hash = "#/";
      } catch (err) { ocupado(b, false); if (err.message !== "sessão") erroNoForm(f, err.message); }
    });
    $("[name=titulo]", f).focus();
  }

  /* =======================================================
     ROTAS (#/, #/novo, #/editar/<id>)
     ======================================================= */
  let rotaAnterior = location.hash;
  async function rotear() {
    if (!usuario) return;
    const h = location.hash.replace(/^#/, "") || "/";
    if (sujo && h !== rotaAnterior.replace(/^#/, "")) {
      const ok = await confirmar("Sair sem salvar?", "As mudanças deste imóvel ainda não foram salvas.", "Sair sem salvar", true);
      if (!ok) { history.replaceState(null, "", rotaAnterior || "#/"); return; }
      sujo = false;
    }
    rotaAnterior = location.hash;
    window.scrollTo(0, 0);
    if (h === "/novo") return telaForm(null);
    const ed = h.match(/^\/editar\/(.+)$/);
    if (ed) return telaForm(decodeURIComponent(ed[1]));
    telaLista();
  }
  window.addEventListener("hashchange", rotear);
  window.addEventListener("beforeunload", (e) => { if (sujo) { e.preventDefault(); e.returnValue = ""; } });

  async function iniciar() {
    try {
      const s = await api("estado");
      if (s.configurar) return telaConfigurar();
      if (!s.usuario) return telaEntrar();
      usuario = s.usuario;
      dados = await api("imoveis");
      rotear();
    } catch (e) {
      if (e.message === "sessão") return;
      pronto();
      app.innerHTML = `<main class="entrada"><div class="cartao entrada-cartao">${LOGO}<h1>Não foi possível abrir o painel</h1><p class="sub">${esc(e.message)}</p><button class="btn btn-ouro" type="button" data-recarregar>Tentar de novo</button></div></main>`;
      $("[data-recarregar]", app).addEventListener("click", () => location.reload());
    }
  }
  iniciar();
})();

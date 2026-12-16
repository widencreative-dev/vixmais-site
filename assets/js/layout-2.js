// Vix+ · Layout 2 (página de comparação)
(() => {
  const WHATSAPP = "5527998052457";
  const wa = (msg) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  // ano no rodapé
  $$("[data-ano]").forEach((el) => (el.textContent = new Date().getFullYear()));

  // links de WhatsApp com mensagem pronta
  $$("[data-whats-msg]").forEach((a) => (a.href = wa(a.dataset.whatsMsg)));
  $$("[data-imovel]").forEach((a) => (a.href = wa(`Olá! Vi no site da Vix+ ${a.dataset.imovel} e tenho interesse.`)));

  // menu mobile
  const nav = $(".nav");
  const ham = $(".hamburguer");
  ham?.addEventListener("click", () => {
    const aberto = nav.classList.toggle("aberto");
    ham.setAttribute("aria-expanded", aberto);
  });
  $$(".nav-links a", nav).forEach((a) => a.addEventListener("click", () => { nav.classList.remove("aberto"); ham.setAttribute("aria-expanded", "false"); }));

  // menu fixo aparece depois do hero
  const fixa = $("[data-nav-fixa]");
  const hero = $(".hero");
  if (fixa && hero && "IntersectionObserver" in window) {
    new IntersectionObserver(([e]) => {
      const on = !e.isIntersecting;
      fixa.classList.toggle("on", on);
      fixa.setAttribute("aria-hidden", !on);
      $$("a", fixa).forEach((a) => (on ? a.removeAttribute("tabindex") : a.setAttribute("tabindex", "-1")));
    }, { rootMargin: "-120px 0px 0px 0px" }).observe(hero);
  }

  // busca do hero → WhatsApp
  $("[data-busca]")?.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    const partes = [`Olá! Vim pelo site da Vix+ e quero ${f.get("objetivo")}`];
    if (f.get("tipo")) partes.push(`tipo: ${f.get("tipo")}`);
    if (f.get("local")) partes.push(`região: ${f.get("local")}`);
    if (f.get("quartos")) partes.push(`quartos: ${f.get("quartos")}`);
    window.open(wa(partes.join(", ") + "."), "_blank", "noopener");
  });

  // entrada ao rolar (?estatico mostra tudo de uma vez, para capturas de tela)
  const estatico = location.search.includes("estatico");
  const revelar = $$("[data-r]");
  if (!estatico && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((ents) => ents.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add("visto");
      io.unobserve(e.target);
    }), { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    // pequeno atraso em cascata entre irmãos
    revelar.forEach((el) => {
      const irmaos = [...el.parentElement.children].filter((c) => c.hasAttribute("data-r"));
      const i = irmaos.indexOf(el);
      if (i > 0) el.style.setProperty("--d", `${Math.min(i, 5) * 0.08}s`);
      io.observe(el);
    });
  } else revelar.forEach((el) => el.classList.add("visto"));

  // contadores
  const contar = (el) => {
    const alvo = +el.dataset.contar, t0 = performance.now(), dur = 1600;
    const passo = (t) => {
      const p = Math.min((t - t0) / dur, 1);
      el.textContent = Math.round(alvo * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  };
  if (!estatico && !matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window) {
    const ioC = new IntersectionObserver((ents) => ents.forEach((e) => {
      if (e.isIntersecting) { contar(e.target); ioC.unobserve(e.target); }
    }), { threshold: 0.6 });
    $$("[data-contar]").forEach((el) => { el.textContent = "0"; ioC.observe(el); });
  }

  // trilha de imóveis: setas e filtro
  const trilha = $("[data-trilha]");
  if (trilha) {
    const passo = () => {
      const card = $(".imovel:not([hidden])", trilha);
      return card ? card.getBoundingClientRect().width + 16 : 320;
    };
    $$("[data-dir]").forEach((b) => b.addEventListener("click", () => trilha.scrollBy({ left: passo() * +b.dataset.dir, behavior: "smooth" })));
    const filtro = $("[data-filtro]");
    const aplicar = (tipo) => {
      $$(".imovel[data-tipo]", trilha).forEach((c) => (c.hidden = tipo !== "todos" && c.dataset.tipo !== tipo));
      trilha.scrollTo({ left: 0, behavior: "smooth" });
    };
    filtro?.addEventListener("change", () => aplicar(filtro.value));
    // cards do bento abrem a trilha já filtrada
    $$("[data-filtro-ir]").forEach((a) => a.addEventListener("click", () => {
      if (filtro) filtro.value = a.dataset.filtroIr;
      aplicar(a.dataset.filtroIr);
    }));
  }

  // abas de serviços
  const abas = $$("[data-aba]");
  const foto = $("[data-aba-foto]");
  const ativar = (btn, foco) => {
    abas.forEach((b) => {
      const sel = b === btn;
      b.setAttribute("aria-selected", sel);
      b.tabIndex = sel ? 0 : -1;
      $("#" + b.getAttribute("aria-controls")).hidden = !sel;
    });
    if (foco) btn.focus();
    const painel = $("#" + btn.getAttribute("aria-controls"));
    if (foto && painel.dataset.foto && !foto.src.endsWith(painel.dataset.foto)) {
      foto.classList.add("trocando");
      setTimeout(() => {
        foto.src = painel.dataset.foto;
        foto.onload = () => foto.classList.remove("trocando");
      }, 280);
    }
  };
  abas.forEach((b, i) => {
    b.addEventListener("click", () => ativar(b));
    b.addEventListener("keydown", (e) => {
      const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      ativar(abas[(i + d + abas.length) % abas.length], true);
    });
  });

  // formulário → WhatsApp
  const form = $("[data-form]");
  const tel = form?.querySelector("[name=whatsapp]");
  tel?.addEventListener("input", () => {
    const d = tel.value.replace(/\D/g, "").slice(0, 11);
    tel.value = d.length > 6 ? `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}` : d.length > 2 ? `(${d.slice(0, 2)}) ${d.slice(2)}` : d;
  });
  form?.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const f = new FormData(form);
    const erro = $(".form-erro", form);
    const nome = (f.get("nome") || "").trim();
    const fone = (f.get("whatsapp") || "").replace(/\D/g, "");
    form.nome.classList.toggle("erro", !nome);
    form.whatsapp.classList.toggle("erro", fone.length < 10);
    if (!nome || fone.length < 10) {
      erro.textContent = !nome ? "Escreva o seu nome." : "Confira o WhatsApp com DDD.";
      (!nome ? form.nome : form.whatsapp).focus();
      return;
    }
    erro.textContent = "";
    let msg = `Olá! Sou ${nome} e vim pelo site da Vix+. Quero: ${f.get("objetivo")}.`;
    if (f.get("mensagem").trim()) msg += ` ${f.get("mensagem").trim()}`;
    msg += ` Meu WhatsApp: ${f.get("whatsapp")}.`;
    if (f.get("email").trim()) msg += ` E-mail: ${f.get("email").trim()}.`;
    window.open(wa(msg), "_blank", "noopener");
  });
})();

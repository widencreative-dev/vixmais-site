/* =========================================================
   Painel Vix+ · API usada pelo painel (admin/painel.js).
   Chega aqui por /admin/api.php (rewrite no vercel.json).
   GET  ?acao=estado | imoveis
   POST ?acao=configurar | entrar | sair | salvar | excluir | ordenar | foto | senha
   Toda ação que muda algo exige login e o token CSRF (cabeçalho X-CSRF).
   ========================================================= */
import Busboy from "busboy";
import sharp from "sharp";
import {
  Erro, erro, responder, cabecalhosSeguranca, comTrava,
  hashSenha, conferirSenha, iguais, novaFicha,
  iniciarSessao, gravarSessao, renovarSessao, conferirCsrf,
  usuarios, gravarUsuarios, criarPrimeiroUsuario, usuarioLogado, exigirLogin,
  bloqueadoAte, registrarFalha, limparFalhas,
  limpar, lerImoveis, gravarImoveis, montarImovel, guardarFoto, limparFotosOrfas,
} from "./_lib/nucleo.js";

const LIMITE_FOTO = 4 * 1024 * 1024;   // a Vercel aceita no máximo ~4,5 MB por envio

/* lê o arquivo "foto" de um envio multipart */
function lerFoto(req) {
  return new Promise((resolve, reject) => {
    let bb;
    try { bb = Busboy({ headers: req.headers, limits: { files: 1, fileSize: LIMITE_FOTO } }); }
    catch { return reject(new Erro("Envio inválido.")); }
    let partes = [], grande = false, achou = false;
    bb.on("file", (campo, arq) => {
      if (campo !== "foto") return arq.resume();
      achou = true;
      arq.on("data", (c) => partes.push(c));
      arq.on("limit", () => { grande = true; });
    });
    bb.on("error", () => reject(new Erro("Envio inválido.")));
    bb.on("close", () => {
      if (grande) return reject(new Erro("Foto grande demais para o servidor (máximo 4 MB). O painel reduz sozinho; tente outra foto."));
      if (!achou) return reject(new Erro("A foto não chegou. Tente de novo."));
      resolve(Buffer.concat(partes));
    });
    req.pipe(bb);
  });
}

export default async function handler(req, res) {
  cabecalhosSeguranca(res);
  let sessao;
  try {
    sessao = await iniciarSessao(req, res);
    const acao = String(req.query?.acao ?? "");
    const metodo = req.method || "GET";
    const exigirPost = () => { if (metodo !== "POST") erro("Método inválido.", 405); };

    let entrada = {};
    const tipo = String(req.headers["content-type"] || "");
    if (metodo === "POST" && tipo.includes("application/json")) {
      entrada = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body;
      if (!entrada || typeof entrada !== "object" || Array.isArray(entrada)) erro("Dados inválidos.");
    }
    if (metodo === "POST") conferirCsrf(req, sessao);

    switch (acao) {

      /* ---------- situação da sessão ---------- */
      case "estado": {
        const u = await usuarioLogado(sessao);
        return responder(res, {
          ok: true,
          csrf: sessao.dados.csrf,
          configurar: (await usuarios()).length === 0,
          usuario: u ? { nome: u.nome, email: u.email } : null,
        });
      }

      /* ---------- primeiro acesso: cria a conta (só enquanto não houver nenhuma) ---------- */
      case "configurar": {
        exigirPost();
        if ((await usuarios()).length > 0) erro("O painel já foi configurado.", 403);
        if (await bloqueadoAte(req)) erro("Muitas tentativas. Espere 15 minutos.", 429);
        const esperada = process.env.CHAVE_CONFIGURACAO || "";
        if (!esperada) erro("A chave de configuração não está definida no servidor (variável CHAVE_CONFIGURACAO).", 500);
        if (!iguais(esperada, String(entrada.chave ?? ""))) { await registrarFalha(req); erro("Chave de configuração incorreta.", 403); }
        const nome = limpar(entrada.nome, 60);
        const email = limpar(entrada.email, 120).toLowerCase();
        const senha = String(entrada.senha ?? "");
        if (!nome || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) erro("Informe nome e e-mail válidos.");
        if (Array.from(senha).length < 10) erro("A senha precisa ter pelo menos 10 caracteres.");
        const criou = await criarPrimeiroUsuario({ nome, email, senha: await hashSenha(senha), criado_em: new Date().toISOString() });
        if (!criou) erro("O painel já foi configurado.", 403);
        await limparFalhas(req);
        await renovarSessao(req, res, sessao, { usuario: email, csrf: sessao.dados.csrf });
        return responder(res, { ok: true, csrf: sessao.dados.csrf });
      }

      /* ---------- entrar e sair ---------- */
      case "entrar": {
        exigirPost();
        const ate = await bloqueadoAte(req);
        if (ate) erro(`Muitas tentativas erradas. Tente de novo em ${Math.max(1, Math.ceil((ate - Date.now() / 1000) / 60))} min.`, 429);
        const email = limpar(entrada.email, 120).toLowerCase();
        const senha = String(entrada.senha ?? "");
        const achou = (await usuarios()).find((u) => iguais(u.email, email));
        // compara mesmo sem usuário, para não revelar quais e-mails existem
        const ok = await conferirSenha(senha, achou?.senha);
        if (!achou || !ok) { await registrarFalha(req); erro("E-mail ou senha incorretos.", 401); }
        await limparFalhas(req);
        await renovarSessao(req, res, sessao, { usuario: achou.email, csrf: novaFicha() });
        return responder(res, { ok: true, csrf: sessao.dados.csrf });
      }

      case "sair": {
        exigirPost();
        await renovarSessao(req, res, sessao, { usuario: null, csrf: novaFicha() });
        return responder(res, { ok: true, csrf: sessao.dados.csrf });
      }

      /* ---------- imóveis ---------- */
      case "imoveis": {
        await exigirLogin(sessao);
        return responder(res, { ok: true, ...(await lerImoveis()) });
      }

      case "salvar": {
        exigirPost();
        await exigirLogin(sessao);
        const novo = await comTrava(async () => {
          const d = await lerImoveis();
          const e = entrada.imovel && typeof entrada.imovel === "object" ? entrada.imovel : {};
          const id = e.id !== undefined && e.id !== null && e.id !== "" ? String(e.id) : null;
          let pos = null;
          if (id !== null) {
            pos = d.imoveis.findIndex((m) => m.id === id);
            if (pos < 0) erro("Esse imóvel não existe mais. Recarregue a página.", 404);
          }
          const m = montarImovel(e, d.imoveis, id);
          const fotosAntes = pos !== null ? [...(d.imoveis[pos].fotos || [])] : [];
          if (pos === null) d.imoveis.unshift(m);   // novo entra no topo da lista
          else d.imoveis[pos] = m;
          await gravarImoveis(d);
          await limparFotosOrfas(d.imoveis, fotosAntes.filter((f) => !m.fotos.includes(f)));
          return m;
        });
        return responder(res, { ok: true, imovel: novo });
      }

      case "excluir": {
        exigirPost();
        await exigirLogin(sessao);
        await comTrava(async () => {
          const d = await lerImoveis();
          const id = String(entrada.id ?? "");
          const alvo = d.imoveis.find((m) => m.id === id);
          if (!alvo) erro("Imóvel não encontrado.", 404);
          d.imoveis = d.imoveis.filter((m) => m.id !== id);
          await gravarImoveis(d);
          await limparFotosOrfas(d.imoveis, alvo.fotos || []);
        });
        return responder(res, { ok: true });
      }

      case "ordenar": {   // a ordem define quem vai para a página inicial (1º = foto grande, 2º e 3º = cartões)
        exigirPost();
        await exigirLogin(sessao);
        await comTrava(async () => {
          const d = await lerImoveis();
          const ids = (Array.isArray(entrada.ids) ? entrada.ids : []).map(String);
          const porId = new Map(d.imoveis.map((m) => [m.id, m]));
          if (ids.length !== porId.size || new Set(ids).size !== ids.length || ids.some((i) => !porId.has(i))) erro("A lista mudou. Recarregue a página.", 409);
          d.imoveis = ids.map((i) => porId.get(i));
          await gravarImoveis(d);
        });
        return responder(res, { ok: true });
      }

      /* ---------- envio de foto: reprocessada no servidor (tira qualquer código escondido) ---------- */
      case "foto": {
        exigirPost();
        await exigirLogin(sessao);
        if (!tipo.includes("multipart/form-data")) erro("A foto não chegou. Tente de novo.");
        const bruto = await lerFoto(req);
        let saida;
        try {
          const meta = await sharp(bruto, { failOn: "error" }).metadata();
          if (!["jpeg", "png", "webp"].includes(meta.format)) erro("Envie uma foto JPG, PNG ou WebP.");
          saida = await sharp(bruto, { failOn: "error" })
            .rotate()   // gira conforme o celular gravou (EXIF)
            .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
            .webp({ quality: 82 })
            .toBuffer({ resolveWithObject: true });
        } catch (e) {
          if (e instanceof Erro) throw e;
          erro("Não consegui abrir essa foto.");
        }
        let r;
        try { r = await guardarFoto(saida.data, saida.info.width, saida.info.height); }
        catch { erro("Não consegui salvar a foto no armazenamento (Vercel Blob).", 500); }
        return responder(res, { ok: true, ...r });
      }

      /* ---------- trocar a própria senha ---------- */
      case "senha": {
        exigirPost();
        const eu = await exigirLogin(sessao);
        const atual = String(entrada.atual ?? "");
        const nova = String(entrada.nova ?? "");
        if (!(await conferirSenha(atual, eu.senha))) erro("A senha atual está errada.");
        if (Array.from(nova).length < 10) erro("A nova senha precisa ter pelo menos 10 caracteres.");
        const hash = await hashSenha(nova);
        await gravarUsuarios((await usuarios()).map((u) => (u.email === eu.email ? { ...u, senha: hash } : u)));
        await renovarSessao(req, res, sessao, { usuario: eu.email, csrf: sessao.dados.csrf });
        return responder(res, { ok: true });
      }

      default:
        erro("Ação desconhecida.", 404);
    }
  } catch (e) {
    if (e instanceof Erro) return responder(res, { ok: false, erro: e.message }, e.status);
    console.error("[admin]", e);
    return responder(res, { ok: false, erro: "Erro no servidor. Tente de novo em instantes." }, 500);
  } finally {
    if (sessao) { try { await gravarSessao(sessao); } catch (e) { console.error("[sessao]", e); } }
  }
}

export const config = { api: { bodyParser: true } };

/* =========================================================
   Painel Vix+ · núcleo (Vercel): Redis (Upstash) para dados e sessões,
   Vercel Blob para as fotos. Substitui o antigo admin/inc/nucleo.php.
   Variáveis de ambiente: veja o LEIAME.md (seção "Vercel").
   ========================================================= */
import { Redis } from "@upstash/redis";
import { put, del } from "@vercel/blob";
import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import { readFile } from "node:fs/promises";
import path from "node:path";

const scrypt = promisify(scryptCb);

export const TIPOS = ["casa", "apartamento", "comercial", "lote"];
export const FINALIDADES = ["venda", "locacao"];
export const SESSAO_MAX = 8 * 3600;   // sai sozinho depois de 8 h sem uso
export const SESSAO_ANON = 3600;      // sessão de quem ainda não entrou
export const TENTATIVAS = 5;          // erros de senha antes de bloquear
export const BLOQUEIO = 15 * 60;      // bloqueio de 15 min
export const COPIAS = 40;             // cópias de segurança guardadas do imoveis.json
const COOKIE = "vixadmin";

const K_IMOVEIS = "vix:imoveis";
const K_USUARIOS = "vix:usuarios";
const K_COPIAS = "vix:copias";
const K_TRAVA = "vix:trava";

let _redis;
export const redis = () => (_redis ??= Redis.fromEnv());

/* ---------- respostas ---------- */
export class Erro extends Error {
  constructor(msg, status = 400) { super(msg); this.status = status; }
}
export const erro = (msg, status = 400) => { throw new Erro(msg, status); };

export function responder(res, dados, status = 200) {
  res.status(status);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.send(JSON.stringify(dados));
}

export function cabecalhosSeguranca(res) {
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "same-origin");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
}

/* ---------- trava: só uma gravação por vez (evita perder edição de dois admins) ---------- */
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
export async function comTrava(fn) {
  const r = redis();
  const ficha = randomBytes(8).toString("hex");
  for (let i = 0; i < 60; i++) {
    if (await r.set(K_TRAVA, ficha, { nx: true, ex: 15 })) {
      try { return await fn(); }
      finally { if ((await r.get(K_TRAVA)) === ficha) await r.del(K_TRAVA); }
    }
    await dormir(150);
  }
  return erro("O painel está ocupado salvando outra mudança. Tente de novo.", 503);
}

/* ---------- senha (scrypt, sem dependência nativa) ---------- */
export async function hashSenha(senha) {
  const sal = randomBytes(16);
  const h = await scrypt(senha, sal, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${sal.toString("base64")}$${h.toString("base64")}`;
}
const HASH_FALSO = "scrypt$AAAAAAAAAAAAAAAAAAAAAA==$" + Buffer.alloc(64).toString("base64");
export async function conferirSenha(senha, hash) {
  const [alg, sal, h] = String(hash || HASH_FALSO).split("$");
  if (alg !== "scrypt" || !sal || !h) return false;
  const esperado = Buffer.from(h, "base64");
  const obtido = await scrypt(senha, Buffer.from(sal, "base64"), esperado.length, { N: 16384, r: 8, p: 1 });
  return timingSafeEqual(esperado, obtido);
}
export function iguais(a, b) {
  const ha = createHash("sha256").update(String(a)).digest();
  const hb = createHash("sha256").update(String(b)).digest();
  return timingSafeEqual(ha, hb);
}

/* ---------- sessão (cookie HttpOnly + registro no Redis) ---------- */
function lerCookie(req, nome) {
  for (const p of String(req.headers.cookie || "").split(";")) {
    const [k, ...v] = p.trim().split("=");
    if (k === nome) return decodeURIComponent(v.join("="));
  }
  return "";
}
function pôrCookie(req, res, token, maxAge) {
  const https = (req.headers["x-forwarded-proto"] || "https") === "https";
  const partes = [`${COOKIE}=${token}`, "Path=/", "HttpOnly", "SameSite=Strict"];
  if (https) partes.push("Secure");
  if (maxAge !== undefined) partes.push(`Max-Age=${maxAge}`);
  res.setHeader("Set-Cookie", partes.join("; "));
}
export const novaFicha = () => randomBytes(32).toString("hex");

export async function iniciarSessao(req, res) {
  const r = redis();
  let token = lerCookie(req, COOKIE);
  let s = /^[a-f0-9]{64}$/.test(token) ? await r.get(`vix:sessao:${token}`) : null;
  if (!s || typeof s !== "object") {
    token = novaFicha();
    s = { usuario: null, csrf: novaFicha() };
    pôrCookie(req, res, token);
  }
  return { token, dados: s };
}
export async function gravarSessao(sessao) {
  await redis().set(`vix:sessao:${sessao.token}`, sessao.dados, { ex: sessao.dados.usuario ? SESSAO_MAX : SESSAO_ANON });
}
/* troca o token (ao entrar e ao sair), contra fixação de sessão */
export async function renovarSessao(req, res, sessao, dados) {
  await redis().del(`vix:sessao:${sessao.token}`);
  sessao.token = novaFicha();
  sessao.dados = dados;
  pôrCookie(req, res, sessao.token);
}

export function conferirCsrf(req, sessao) {
  const t = req.headers["x-csrf"];
  if (typeof t !== "string" || !sessao.dados.csrf || !iguais(sessao.dados.csrf, t)) erro("Página desatualizada. Recarregue e tente de novo.", 403);
}

/* ---------- usuários ---------- */
export async function usuarios() { return (await redis().get(K_USUARIOS)) || []; }
export async function gravarUsuarios(lista) { await redis().set(K_USUARIOS, lista); }
/* cria o 1º usuário só se ainda não existir nenhum (sem corrida) */
export async function criarPrimeiroUsuario(u) { return !!(await redis().set(K_USUARIOS, [u], { nx: true })); }
export async function usuarioLogado(sessao) {
  if (!sessao.dados.usuario) return null;
  return (await usuarios()).find((u) => iguais(u.email, sessao.dados.usuario)) || null;
}
export async function exigirLogin(sessao) {
  const u = await usuarioLogado(sessao);
  if (!u) erro("Sua sessão terminou. Entre de novo.", 401);
  return u;
}

/* ---------- limite de tentativas de login (por IP) ---------- */
export function ip(req) {
  const xff = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return (xff || req.socket?.remoteAddress || "0").slice(0, 64);
}
const kTent = (req) => `vix:tent:${ip(req)}`;
export async function bloqueadoAte(req) {
  const r = redis();
  const n = Number(await r.get(kTent(req))) || 0;
  if (n < TENTATIVAS) return 0;
  const ttl = await r.ttl(kTent(req));
  return Math.floor(Date.now() / 1000) + Math.max(ttl, 1);
}
export async function registrarFalha(req) {
  const r = redis();
  await r.incr(kTent(req));
  await r.expire(kTent(req), BLOQUEIO);
}
export const limparFalhas = (req) => redis().del(kTent(req));

/* ---------- texto ---------- */
export function limpar(v, max = 200) {
  let s = typeof v === "string" || typeof v === "number" ? String(v) : "";
  s = s.replace(/<[^>]*>/g, "").replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "").replace(/[ \t]+/g, " ").trim();
  return Array.from(s).slice(0, max).join("");
}
export function chave(s) {   // sem acento, minúsculo, sem espaço extra
  return String(s ?? "").replace(/\s+/g, " ").trim().toLowerCase().normalize("NFD").replace(/\p{Mn}/gu, "");
}
export function slug(s) {
  return chave(s).replace(/[^a-z0-9]+/g, "-").slice(0, 60).replace(/^-+|-+$/g, "") || "imovel";
}
function inteiroOuNulo(v) {
  if (v === null || v === undefined || v === "") return null;
  const t = String(v).replace(/[. ]/g, "");
  return /^\d+$/.test(t) ? Number(t) : null;
}

/* ---------- imóveis ---------- */
async function semente() {
  try { return JSON.parse(await readFile(path.join(process.cwd(), "assets/data/imoveis.json"), "utf8")); }
  catch { return { imoveis: [] }; }
}
export async function lerImoveis() {
  const d = (await redis().get(K_IMOVEIS)) || (await semente());
  if (!d || !Array.isArray(d.imoveis)) return { imoveis: [] };
  return d;
}
const hoje = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date());
export async function gravarImoveis(d) {
  const r = redis();
  const antes = await r.get(K_IMOVEIS);
  if (antes) {   // cópia de segurança antes de mudar
    await r.lpush(K_COPIAS, { em: new Date().toISOString(), dados: antes });
    await r.ltrim(K_COPIAS, 0, COPIAS - 1);
  }
  d.atualizado_em = hoje();
  await r.set(K_IMOVEIS, d);
}

/* grafia única de cidade e bairro: "serra " vira a "Serra" já cadastrada */
function grafiaExistente(imoveis, campo, valor, cidade = null, ignorarId = null) {
  if (!valor) return "";
  const k = chave(valor);
  for (const m of imoveis) {
    if (ignorarId !== null && m.id === ignorarId) continue;
    if (cidade !== null && chave(m.cidade) !== chave(cidade)) continue;
    const v = String(m[campo] ?? "");
    if (v && chave(v) === k) return v;
  }
  return valor;
}
function proximoCodigo(imoveis) {
  let max = 0;
  for (const m of imoveis) { const x = /(\d+)/.exec(String(m.codigo ?? "")); if (x) max = Math.max(max, Number(x[1])); }
  return "VX-" + String(max + 1).padStart(3, "0");
}

const FOTO_SITE = /^assets\/img\/[A-Za-z0-9/_\-.]+\.(webp|jpe?g|png)$/i;
const FOTO_BLOB = /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/imoveis\/[A-Za-z0-9._\-]+\.(webp|jpe?g)$/i;
export const ehFotoBlob = (f) => FOTO_BLOB.test(String(f));

/* valida e monta um imóvel a partir do que veio do painel */
export function montarImovel(e, imoveis, idAtual) {
  const titulo = limpar(e.titulo, 140);
  if (!titulo) erro("Dê um título ao imóvel.");
  if (!TIPOS.includes(e.tipo)) erro("Escolha o tipo do imóvel.");
  if (!FINALIDADES.includes(e.finalidade)) erro("Escolha se é venda ou locação.");
  let cidade = limpar(e.cidade, 80);
  if (!cidade) erro("Informe a cidade.");
  cidade = grafiaExistente(imoveis, "cidade", cidade, null, idAtual);
  const bairro = grafiaExistente(imoveis, "bairro", limpar(e.bairro, 80), cidade, idAtual);

  let codigo = limpar(e.codigo, 20).toUpperCase();
  if (!codigo && idAtual !== null) codigo = String(imoveis.find((m) => m.id === idAtual)?.codigo ?? "");
  if (!codigo) codigo = proximoCodigo(imoveis);
  if (imoveis.some((m) => m.id !== idAtual && String(m.codigo ?? "").toLowerCase() === codigo.toLowerCase())) erro(`O código ${codigo} já está em outro imóvel.`);

  let preco = e.preco ?? null;
  if (preco !== null && preco !== "") {
    if (typeof preco !== "number") preco = Number(String(preco).replace(/R\$|\s|\./g, "").replace(",", "."));
    if (!Number.isFinite(preco) || preco < 0) erro('Preço inválido. Deixe em branco para "Consulte".');
    preco = Math.round(preco * 100) / 100;
  } else preco = null;

  const car = [];
  for (const c of Array.isArray(e.caracteristicas) ? e.caracteristicas : []) {
    const t = limpar(c, 40);
    if (t && car.length < 12) car.push(t);
  }

  const fotos = [];
  for (const f of Array.isArray(e.fotos) ? e.fotos : []) {
    const t = limpar(f, 300);
    // só fotos do próprio site ou as enviadas pelo painel (Blob)
    if ((FOTO_SITE.test(t) && !t.includes("..")) || FOTO_BLOB.test(t)) fotos.push(t);
  }
  if (!fotos.length) erro("Envie pelo menos uma foto.");

  let id = idAtual;
  if (id === null) {
    const base = slug(`${titulo} ${bairro}`);
    const ids = new Set(imoveis.map((m) => m.id));
    id = base;
    for (let n = 2; ids.has(id); n++) id = `${base}-${n}`;
  }

  return {
    id, codigo, titulo,
    tipo: e.tipo,
    finalidade: e.finalidade,
    selo: limpar(e.selo, 30),
    destaque: !!e.destaque,
    lancamento: !!e.lancamento,
    ativo: !("ativo" in e) || !!e.ativo,
    cidade, bairro,
    condominio: limpar(e.condominio, 80),
    area_m2: inteiroOuNulo(e.area_m2),
    quartos: inteiroOuNulo(e.quartos),
    vagas: inteiroOuNulo(e.vagas),
    caracteristicas: car,
    preco,
    descricao: Array.from(String(typeof e.descricao === "string" ? e.descricao : "").replace(/\r/g, "").replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "").replace(/<[^>]*>/g, "").trim()).slice(0, 3000).join(""),
    fotos: [...new Set(fotos)],
    foto_alt: limpar(e.foto_alt, 160),
    texto_whatsapp: limpar(e.texto_whatsapp, 120),
  };
}

/* fotos */
export async function guardarFoto(buffer, largura, altura) {
  const nome = `${hoje().replaceAll("-", "")}-${Date.now().toString(36)}-${randomBytes(4).toString("hex")}.webp`;
  const r = await put(`imoveis/${nome}`, buffer, { access: "public", contentType: "image/webp", addRandomSuffix: false, cacheControlMaxAge: 31536000 });
  return { caminho: r.url, largura, altura };
}
/* apaga as fotos enviadas pelo painel que nenhum imóvel usa mais */
export async function limparFotosOrfas(imoveis, candidatas) {
  const usadas = new Set(imoveis.flatMap((m) => m.fotos || []));
  const apagar = candidatas.filter((f) => ehFotoBlob(f) && !usadas.has(f));
  if (apagar.length) { try { await del(apagar); } catch { /* foto fica órfã; não trava o salvamento */ } }
}

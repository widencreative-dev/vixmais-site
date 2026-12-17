/* Lista pública de imóveis (substitui a leitura direta de assets/data/imoveis.json).
   Só entram os imóveis ativos; o painel admin lê a lista completa pela api/admin. */
import { lerImoveis } from "./_lib/nucleo.js";

export default async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") return res.status(405).json({ ok: false });
  try {
    const d = await lerImoveis();
    res.setHeader("Cache-Control", "public, s-maxage=15, stale-while-revalidate=60");
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.status(200).send(JSON.stringify({ atualizado_em: d.atualizado_em, imoveis: d.imoveis.filter((m) => m && m.ativo !== false) }));
  } catch (e) {
    console.error("[imoveis]", e);
    res.setHeader("Cache-Control", "no-store");
    res.status(500).json({ ok: false });
  }
}

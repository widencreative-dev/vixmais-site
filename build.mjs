// Gera site.min.css, site.min.js e imoveis.min.js e atualiza o ?v= deles no index.html e no imoveis.html.
// Rode depois de editar site.css, site.js ou imoveis.js:  node build.mjs
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const esbuild = "npx -y esbuild@0.25.0";
const arquivos = [
  ["assets/css/site.css", "assets/css/site.min.css"],
  ["assets/js/site.js", "assets/js/site.min.js"],
  ["assets/js/imoveis.js", "assets/js/imoveis.min.js"],
];
// páginas que carregam esses arquivos (o ?v= é atualizado em todas)
const paginas = ["index.html", "imoveis.html"];

const htmls = Object.fromEntries(paginas.map((p) => [p, readFileSync(p, "utf8")]));
for (const [origem, destino] of arquivos) {
  execSync(`${esbuild} ${origem} --minify --target=es2020,chrome90,safari14 --outfile=${destino} --log-level=warning`, { stdio: "inherit" });
  const v = createHash("sha1").update(readFileSync(destino)).digest("hex").slice(0, 8);
  const ref = new RegExp(destino.replace(/[.]/g, "\\.") + "(\\?v=[0-9a-f]+)?", "g");
  for (const p of paginas) htmls[p] = htmls[p].replace(ref, `${destino}?v=${v}`);
  console.log(`${destino}  v=${v}`);
}
for (const p of paginas) writeFileSync(p, htmls[p]);

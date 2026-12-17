# Site Vix+ Negócios Imobiliários (one-page)

Refeito em 2026-12-16 a partir da base técnica do novo site da Widen (`Downloads\novo site widen`): HTML + CSS + JavaScript puro, com o Lenis 1.1.20 para a rolagem suave (`assets/js/lenis.min.js`). As fontes Outfit e Inter ficam em `assets/fonts/`.
Os textos, os contatos, as avaliações do Google e as fotos dos imóveis vieram do site atual (vixmaisimoveis.com.br) e do Instagram @vixnegocios.

## Ver no computador
Rode um servidor local nesta pasta. Abrir o `index.html` direto não serve: o logotipo gigante do rodapé usa máscara CSS, e ela não carrega em `file://`.

    npx serve .
    # ou: python -m http.server

## Depois de editar CSS ou JS
As páginas carregam `site.min.css`, `site.min.js` e (a de imóveis) `imoveis.min.js`. Depois de mexer em `assets/css/site.css`, `assets/js/site.js` ou `assets/js/imoveis.js`, rode nesta pasta:

    node build.mjs

## Publicar
- Publicação na Vercel: veja "Publicar na Vercel" mais abaixo, na seção do painel. Cache e cabeçalhos ficam no `vercel.json` (o `.htaccess` foi removido).
- As imagens ficam 1 ano em cache. Para trocar uma imagem, salve com outro nome.

## Foto do hero
A foto é o recorte sem fundo do Thiago (`assets/img/hero-thiago*.webp`, gerado de `Downloads\Retrato corporativo com fundo transparente.png`). Para trocar, use um PNG com fundo transparente e gere de novo as 3 larguras: 480, 700 e 1000 px.

O fundo do hero é a foto da casa ao entardecer, sem desfoque (`assets/img/hero-fundo-casa.webp`, e `hero-fundo-casa-800.webp` no celular), com um véu branco do lado do texto no `site.css`.

## Imóveis em destaque
A seção `#imoveis` do `index.html` tem o texto à esquerda e, à direita, uma **foto grande que é um imóvel** (com o selo "+235 imóveis vendidos"). Embaixo ficam **3 cartões**: dois imóveis e o cartão escuro "Quer ver mais opções?", que leva à página de imóveis. Clicar num imóvel abre a página de imóveis com a janela dele aberta (`imoveis.html?imovel=<id>`).
**Quem aparece:** os imóveis com `"destaque": true` (e `ativo` diferente de `false`) em `assets/data/imoveis.json`, **na ordem do arquivo**: o 1º vai para a foto grande, o 2º e o 3º para os cartões. Os outros destaques só aparecem primeiro na página de imóveis. É assim que o painel admin troca os imóveis da página inicial (marcar destaque e definir a ordem).
O que está escrito no HTML é só reserva: aparece para buscadores, sem JavaScript ou se o arquivo não carregar. Quando os destaques mudarem, vale atualizar essa reserva.
Foto: a primeira de `fotos`. Os cartões e a foto grande mostram a parte de cima. O nome exibido é o `condominio` (ou o `bairro`, ou o `titulo`).

## Página de imóveis (`imoveis.html`)
No topo, sobre a foto da casa ao entardecer, fica a busca: **Pretensão** (Comprar, Alugar, Novos, Código), **Tipo imóvel** e um campo de texto ("condomínio, região, bairro ou cidade"), com o botão **Encontrar imóvel**. A busca por texto ignora acentos e maiúsculas e procura no título, condomínio, bairro, cidade, tipo e características. "Novos" mostra os imóveis com `lancamento: true`. "Código" (ou o botão "Busca por código") procura pelo campo `codigo`; "vx 7", "VX-007" e "7" acham o mesmo imóvel.
Ao clicar no campo de texto aparecem as cidades cadastradas; ao digitar, a lista sugere cidades, bairros e condomínios que começam com o que foi digitado, com a quantidade de imóveis de cada (conforme a Pretensão escolhida). Escolher uma cidade ou um bairro também ajusta os filtros de Cidade e Bairro e já busca. Funciona com setas, Enter e Esc.
Acima da lista ficam **Cidade**, **Bairro** e **Ordenar**, que valem na hora. As opções de cidade e bairro saem dos próprios imóveis cadastrados: um bairro novo aparece no filtro assim que um imóvel com ele for salvo.
Tudo fica no endereço (ex.: `imoveis.html?pretensao=locacao&cidade=Serra`), então dá para mandar o link já filtrado. `?imovel=<id>` abre direto a janela de um imóvel.
O botão "Ver todos os imóveis" da seção `#imoveis` do `index.html` leva para esta página.

### Dados (para o painel admin)
A página lê `assets/data/imoveis.json` (constante `FONTE_IMOVEIS` no topo do `assets/js/imoveis.js`). Quando o painel admin existir, ele pode gravar esse arquivo ou servir uma API que devolva o mesmo formato: `{ "imoveis": [ ... ] }`. Cada imóvel:

| Campo | Tipo | Observação |
|---|---|---|
| `id` | texto | único, sem espaços (vai no endereço `?imovel=`) |
| `codigo` | texto | código do imóvel (ex.: VX-003), aparece no cartão e na janela e serve para a "Busca por código" |
| `titulo` | texto | |
| `tipo` | `casa`, `apartamento`, `comercial` ou `lote` | define o filtro "Tipo" |
| `finalidade` | `venda` ou `locacao` | filtro Comprar/Alugar; em `locacao` o preço sai com "/mês" |
| `selo` | texto | etiqueta na foto (ex.: "À venda", "Lançamento") |
| `destaque` | sim/não | os 3 primeiros (na ordem do arquivo) vão para a página inicial; todos vêm primeiro na página de imóveis |
| `lancamento` | sim/não | entra em "Novos" |
| `ativo` | sim/não (opcional) | `false` esconde o imóvel sem apagar |
| `cidade` | texto | filtro "Cidade" (ex.: "Serra") |
| `bairro` | texto | filtro "Bairro" (depende da cidade) |
| `condominio` | texto | opcional |
| `area_m2`, `quartos`, `vagas` | número ou `null` | `null` não aparece |
| `caracteristicas` | lista de textos | etiquetas extras (ex.: "Varanda") |
| `preco` | número ou `null` | `null` mostra "Consulte" |
| `descricao` | texto | aparece na janela; quebras de linha são mantidas |
| `fotos` | lista de caminhos ou URLs | a primeira é a capa; com 2 ou mais, a janela vira galeria |
| `texto_whatsapp` | texto | entra em "Vi no site da Vix+ ___ e tenho interesse" |

Os textos são escapados antes de entrar na página, então o que o admin digitar não vira HTML.

**Falta preencher:** os códigos VX-001 a VX-008 são provisórios (a Vix+ pode ter os seus). Só 2 dos 8 imóveis atuais têm bairro (Alphaville Jacuhy e Colinas de Laranjeiras), e a sala no Ative está sem cidade. O site antigo não informava. Sem bairro, o imóvel aparece só no filtro de cidade.

**Cidade e bairro no painel admin:** o filtro agrupa pelo texto. A página já junta grafias que só mudam em espaço, maiúscula ou acento ("Serra", "serra " e "SERRA" viram "Serra", preferindo a grafia com maiúscula). Erro de digitação ("Sera") ela não tem como corrigir. Por isso, no painel, cidade e bairro devem ser **escolhidos de uma lista** montada com os já cadastrados, com um botão "adicionar nova cidade/bairro" que confere se já existe um parecido antes de criar. O bairro deve ficar ligado à cidade (a lista de bairros muda conforme a cidade escolhida).

## Depoimentos
Ficam no HTML, em `#depWall`, um `<figure class="dep-card">` por avaliação. O `site.js` monta as 3 colunas que rolam sozinhas, como no site do Widen Club. Para incluir uma avaliação nova do Google, copie um `<figure>` e troque as iniciais, o nome e o texto. As 10 avaliações atuais foram transcritas do Google em 2026-12-16. Sem data, porque o Google só mostra datas aproximadas ("um ano atrás"). Mantenha pelo menos 6 avaliações, senão a coluna fica mais curta que a janela e a volta do loop aparece.

## Configuração (`assets/js/site.js`, no topo)
| O quê | Situação |
|---|---|
| `WHATSAPP` | 5527998052457 (Thiago). Todos os botões usam esse número. |
| `WEBHOOK_URL` | Vazio: o formulário abre o WhatsApp com os dados preenchidos. Para receber os leads em CRM ou planilha, coloque a URL do webhook (n8n etc.). |
| `META_PIXEL_ID`, `GA4_ID`, `ADS_*` | Vazios: o site atual não tem rastreamento. Preencha quando houver. |

## O que falta validar com o cliente
| O quê | Onde |
|---|---|
| Cidade da sala no Ative Centro Empresarial | card "Sala comercial premium" |
| Texto do "Como funciona" (escrito a partir dos serviços do site atual) | `#como-funciona` |
| Endereço do perfil no Google, para linkar as avaliações | seção `#depoimentos` |
| E-mail: o site atual usa Libardiimoveis@gmail.com | rodapé, chamada final e JSON-LD |

## SEO, GEO e AEO
- `<head>`: título, descrição, canonical, Open Graph (`assets/img/og-image.jpg`) e SEO local (Serra/ES).
- JSON-LD: `WebSite`, `WebPage`, `RealEstateAgent` (endereço, horário, telefones, serviços).
- `llms.txt`, `robots.txt` e `sitemap.xml`.
Ao mudar telefone ou serviços, atualize juntos o texto da página, o JSON-LD e o `llms.txt`.

## Layout 2 (comparação, 2026-12-16)
`layout-2.html` é uma segunda versão do site para comparar com o `index.html`: cartões arredondados, vidro fosco (glassmorphism) sobre as fotos e destaques em dourado, com as mesmas fontes do site atual (Outfit e Inter). Usa só `assets/css/layout-2.css` e `assets/js/layout-2.js`, sem build, e está com `noindex`. Os textos, os imóveis e os contatos são os mesmos do `index.html`. Se esta versão for a escolhida, ela passa a ser o `index.html` e precisa receber o SEO, o JSON-LD e o rastreamento da versão atual.
Para tirar uma captura de tela com tudo já visível, abra com `?estatico` no fim do endereço.

## Servidor local
O `serve.json` deixa o `npx serve -l 4321 .` abrir `index.html` em `/` sem trocar os links `.html?imovel=` (a configuração padrão do serve apagava o `?imovel=` ao redirecionar). Não afeta a Locaweb.

## Painel admin (`/admin`) · na Vercel
Endereço: **vixmaisimoveis.com.br/admin**. A interface (`admin/painel.js` e `painel.css`) é estática. A API é uma função Node em `api/admin.js` (chamada pelo painel em `/admin/api.php`, por um rewrite do `vercel.json`). O código compartilhado fica em `api/_lib/nucleo.js`.

**Onde ficam os dados** (a Vercel não grava em disco):
| O quê | Onde |
|---|---|
| Imóveis, usuários, sessões, tentativas de login e as 40 últimas cópias | Redis (Upstash), pela integração da Vercel |
| Fotos enviadas pelo painel | Vercel Blob (loja **pública**), pasta `imoveis/` |
| Imóveis iniciais (semente) | `assets/data/imoveis.json`: só é usado enquanto o Redis está vazio e como reserva se a API cair |

O site lê os imóveis em `/api/imoveis` (só os ativos; cache de 15 s no CDN, então uma mudança no painel aparece em até ~15 s, sem novo deploy). `assets/data/imoveis.json` **não é mais atualizado pelo painel**: depois do primeiro salvamento ele fica desatualizado, e serve só de reserva.

**O que dá para fazer:** igual ao painel antigo: cadastrar, editar, esconder e excluir imóveis; enviar várias fotos, escolher a capa e a ordem; destaque e lançamento; ordem com ↑ ↓ (os 3 primeiros destaques vão para a página inicial); trocar a senha. Cidade e bairro são escolhidos de uma lista, com aviso de grafia parecida.

**Segurança:** senha com scrypt; sessão em cookie HttpOnly/Secure/SameSite=Strict (registro no Redis, expira em 8 h sem uso; o token troca ao entrar e ao sair); token CSRF em toda mudança; 5 senhas erradas bloqueiam o IP por 15 min; CSP restritivo e `noindex` no `/admin`; fotos reprocessadas no servidor (`sharp`: gira pelo EXIF, reduz para 1600 px e converte para WebP); só entram fotos do próprio site ou do Blob da Vix+. As gravações têm trava no Redis, então dois admins salvando juntos não perdem edição.

### Publicar na Vercel (uma vez)
1. Importe o repositório `widencreative-dev/vixmais-site` na Vercel (framework: *Other*, sem build command e sem output directory).
2. Em **Storage**, crie e conecte ao projeto: **Upstash Redis** (Marketplace) e **Blob** com acesso **público**. Isso cria sozinho as variáveis `KV_REST_API_URL`, `KV_REST_API_TOKEN` e `BLOB_READ_WRITE_TOKEN`.
3. Em **Settings → Environment Variables**, crie `CHAVE_CONFIGURACAO` com um texto longo e aleatório (ex.: `openssl rand -hex 16`). **Não coloque essa chave no Git.**
4. Faça o deploy, abra `/admin` e crie a conta (chave, nome, e-mail e senha de no mínimo 10 caracteres). Depois disso a tela de primeiro acesso fecha, mesmo com a chave. Se quiser, apague `CHAVE_CONFIGURACAO` em seguida.
5. Em **Domains**, adicione `vixmaisimoveis.com.br` e `www` e aponte o DNS como a Vercel indicar. O site atual é WordPress: guarde um backup antes de trocar.
6. Confira em produção: `/admin` abre e entra; enviar uma foto e salvar um imóvel; o imóvel aparece em `/imoveis.html` em até ~15 s.

Rodar local: `npx vercel dev` (precisa de `vercel link` e `vercel env pull` para trazer as variáveis). Com `npx serve .` o site abre, mas `/api/*` não existe: ele cai na reserva `assets/data/imoveis.json` e o painel não funciona.
**Limite:** a Vercel aceita ~4,5 MB por envio. O painel reduz a foto no navegador antes de enviar, então isso não costuma aparecer.

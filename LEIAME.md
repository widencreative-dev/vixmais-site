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
- Suba tudo, inclusive o `.htaccess` (compressão e cache em Apache/LiteSpeed). O site atual é WordPress: guarde um backup antes de trocar.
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

## Painel admin (`/admin`)
Endereço: **vixmaisimoveis.com.br/admin**. Feito em PHP, na mesma hospedagem do site, sem banco de dados: o painel grava o `assets/data/imoveis.json` que o site já lê, e as fotos em `assets/img/imoveis/enviadas/`.

**O que dá para fazer:** cadastrar, editar, esconder (sem apagar) e excluir imóveis; enviar várias fotos de uma vez, escolher a capa e a ordem; marcar destaque e lançamento; mudar a ordem com ↑ ↓ (os 3 primeiros destaques vão para a página inicial: foto grande, cartão 1, cartão 2); trocar a senha. Imóvel novo entra no topo da lista.
**Cidade e bairro:** escolhidos de uma lista com os já cadastrados; o bairro depende da cidade. Ao digitar uma cidade ou bairro novo, o painel avisa se já existe um igual ou parecido ("Sera" × "Serra") e oferece usar o existente. O servidor também junta grafias que só mudam em maiúscula, acento ou espaço.

**Primeiro acesso:** abra `/admin` e informe a chave de configuração (está em `admin/config.php`, campo `chave_configuracao`), nome, e-mail e senha (mínimo 10 caracteres). Depois que a primeira conta existe, essa tela fecha, mesmo com a chave.

**Segurança:** senha guardada com hash (`password_hash`); sessão com cookie HttpOnly/SameSite=Strict que expira em 8 h sem uso; token CSRF em toda mudança; 5 senhas erradas bloqueiam o IP por 15 min; o painel não abre dentro de outro site; `noindex` para o Google. As fotos são reprocessadas no servidor (o arquivo enviado nunca fica como veio) e a pasta delas não executa scripts. `admin/inc/`, `admin/dados/` e `admin/config.php` não abrem pelo navegador (`.htaccess`).
**Cópias de segurança:** antes de cada mudança, o `imoveis.json` anterior é copiado para `admin/dados/copias/` (ficam as 40 últimas). Para voltar uma versão, copie uma delas por cima de `assets/data/imoveis.json`.

**Requisitos da hospedagem:** PHP 8.1 ou mais novo, extensão GD com WebP (sem WebP, salva em JPG), Apache com `.htaccess` liberado. O PHP precisa poder gravar em `assets/data/`, `assets/img/imoveis/enviadas/` e `admin/dados/`. Em Nginx, as regras dos `.htaccess` precisam ir para a configuração do servidor.
**Não vão para o GitHub:** `admin/dados/usuarios.json`, `tentativas.json` e `copias/` (ver `admin/dados/.gitignore`). Ao publicar por FTP depois que o painel estiver em uso, **não sobrescreva** `assets/data/imoveis.json` nem `assets/img/imoveis/enviadas/` do servidor, senão os cadastros feitos lá se perdem.
**Testado em 2026-12-16** com PHP 8.3 (servidor embutido, numa cópia do site): primeiro acesso, login, bloqueio após 5 senhas erradas, CSRF, cadastro com foto pela tela, edição, ordem, esconder, exclusão (apaga a foto), foto falsa recusada e foto de fora do site recusada. As regras dos `.htaccess` não foram testadas, porque o servidor embutido do PHP não lê `.htaccess`: depois de subir, confira que `/admin/dados/usuarios.json` e `/admin/config.php` dão erro 403.

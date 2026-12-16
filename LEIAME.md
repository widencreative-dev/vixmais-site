# Site Vix+ Negócios Imobiliários (one-page)

Refeito em 2026-12-16 a partir da base técnica do novo site da Widen (`Downloads\novo site widen`): HTML + CSS + JavaScript puro, com o Lenis 1.1.20 para a rolagem suave (`assets/js/lenis.min.js`). As fontes Outfit e Inter ficam em `assets/fonts/`.
Os textos, os contatos, as avaliações do Google e as fotos dos imóveis vieram do site atual (vixmaisimoveis.com.br) e do Instagram @vixnegocios.

## Ver no computador
Rode um servidor local nesta pasta. Abrir o `index.html` direto não serve: o logotipo gigante do rodapé usa máscara CSS, e ela não carrega em `file://`.

    npx serve .
    # ou: python -m http.server

## Depois de editar CSS ou JS
A página carrega `site.min.css` e `site.min.js`. Depois de mexer em `assets/css/site.css` ou `assets/js/site.js`, rode nesta pasta:

    node build.mjs

## Publicar
- Suba tudo, inclusive o `.htaccess` (compressão e cache em Apache/LiteSpeed). O site atual é WordPress: guarde um backup antes de trocar.
- As imagens ficam 1 ano em cache. Para trocar uma imagem, salve com outro nome.

## Foto do hero
A foto é o recorte sem fundo do Thiago (`assets/img/hero-thiago*.webp`, gerado de `Downloads\Retrato corporativo com fundo transparente.png`). Para trocar, use um PNG com fundo transparente e gere de novo as 3 larguras: 480, 700 e 1000 px.

O fundo do hero é a foto da casa ao entardecer, sem desfoque (`assets/img/hero-fundo-casa.webp`, e `hero-fundo-casa-800.webp` no celular), com um véu branco do lado do texto no `site.css`.

## Imóveis em destaque
Cada imóvel é um `<article class="imovel">` dentro de `#imoveis` no `index.html`. Para trocar um imóvel:
1. Salve a foto em formato 4:5 (por exemplo, 640×800) em `assets/img/imoveis/`.
2. Copie um `<article>` e ajuste a foto, o status, o local, o título, as características e o preço.
3. Ajuste o `data-imovel`: é o texto que entra na mensagem do WhatsApp ("Vi no site da Vix+ ___ e tenho interesse").
4. Ajuste o `data-tipo`, que define o filtro do imóvel: `casa`, `apartamento`, `comercial` ou `lote`.

As fotos atuais são as artes do Instagram, com texto por cima. Fotos limpas do imóvel ficam melhores nos cards.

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

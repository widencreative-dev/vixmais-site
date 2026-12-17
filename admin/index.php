<?php
/* Painel Vix+ · página do painel (login, lista e cadastro de imóveis).
   Tudo o que muda dados passa pela api.php. */
declare(strict_types=1);
require __DIR__ . '/inc/nucleo.php';
cabecalhos_seguranca();
header('Cache-Control: no-store');
$v = (string)@filemtime(__DIR__ . '/painel.js') . (string)@filemtime(__DIR__ . '/painel.css');
?><!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Painel · Vix+ Negócios Imobiliários</title>
<link rel="icon" type="image/png" href="../assets/img/favicon-32.png">
<link rel="stylesheet" href="painel.css?v=<?= htmlspecialchars($v) ?>">
</head>
<body>
<div id="app" class="carregando" aria-busy="true">
  <p class="carregando-txt">Carregando o painel…</p>
</div>
<noscript><p class="aviso-js">O painel precisa do JavaScript ligado no navegador.</p></noscript>
<script src="painel.js?v=<?= htmlspecialchars($v) ?>" defer></script>
</body>
</html>

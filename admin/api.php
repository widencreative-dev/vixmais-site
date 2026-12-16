<?php
/* =========================================================
   Painel Vix+ · API usada pelo painel (admin/painel.js).
   GET  ?acao=estado | imoveis
   POST ?acao=configurar | entrar | sair | salvar | excluir | ordenar | foto | senha
   Toda ação que muda algo exige login e o token CSRF.
   ========================================================= */
declare(strict_types=1);
require __DIR__ . '/inc/nucleo.php';

cabecalhos_seguranca();
iniciar_sessao();

$acao = (string)($_GET['acao'] ?? '');
$metodo = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$entrada = [];
if ($metodo === 'POST' && str_contains((string)($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json')) {
    $entrada = json_decode((string)file_get_contents('php://input'), true);
    if (!is_array($entrada)) erro('Dados inválidos.');
}
if ($metodo === 'POST') conferir_csrf();

switch ($acao) {

/* ---------- situação da sessão ---------- */
case 'estado':
    $u = usuario_logado();
    responder([
        'ok' => true,
        'csrf' => $_SESSION['csrf'],
        'configurar' => count(usuarios()) === 0,
        'usuario' => $u ? ['nome' => $u['nome'], 'email' => $u['email']] : null,
    ]);

/* ---------- primeiro acesso: cria a conta (só enquanto não houver nenhuma) ---------- */
case 'configurar':
    if ($metodo !== 'POST') erro('Método inválido.', 405);
    if (count(usuarios()) > 0) erro('O painel já foi configurado.', 403);
    if (bloqueado_ate()) erro('Muitas tentativas. Espere 15 minutos.', 429);
    $chave = (string)($entrada['chave'] ?? '');
    if ($CONFIG['chave_configuracao'] === '' || !hash_equals($CONFIG['chave_configuracao'], $chave)) { registrar_falha(); erro('Chave de configuração incorreta.', 403); }
    $nome = limpar($entrada['nome'] ?? '', 60);
    $email = mb_strtolower(limpar($entrada['email'] ?? '', 120));
    $senha = (string)($entrada['senha'] ?? '');
    if ($nome === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) erro('Informe nome e e-mail válidos.');
    if (mb_strlen($senha) < 10) erro('A senha precisa ter pelo menos 10 caracteres.');
    gravar_usuarios([['nome' => $nome, 'email' => $email, 'senha' => password_hash($senha, PASSWORD_DEFAULT), 'criado_em' => date('c')]]);
    limpar_falhas();
    session_regenerate_id(true);
    $_SESSION['usuario'] = $email;
    responder(['ok' => true]);

/* ---------- entrar e sair ---------- */
case 'entrar':
    if ($metodo !== 'POST') erro('Método inválido.', 405);
    if ($ate = bloqueado_ate()) erro('Muitas tentativas erradas. Tente de novo em ' . max(1, (int)ceil(($ate - time()) / 60)) . ' min.', 429);
    $email = mb_strtolower(limpar($entrada['email'] ?? '', 120));
    $senha = (string)($entrada['senha'] ?? '');
    $achou = null;
    foreach (usuarios() as $u) if (hash_equals($u['email'], $email)) $achou = $u;
    // compara mesmo sem usuário, para não revelar quais e-mails existem
    $ok = password_verify($senha, $achou['senha'] ?? password_hash('-', PASSWORD_DEFAULT));
    if (!$achou || !$ok) { registrar_falha(); erro('E-mail ou senha incorretos.', 401); }
    limpar_falhas();
    if (password_needs_rehash($achou['senha'], PASSWORD_DEFAULT)) {
        $todos = usuarios();
        foreach ($todos as &$u) if ($u['email'] === $email) $u['senha'] = password_hash($senha, PASSWORD_DEFAULT);
        unset($u);
        gravar_usuarios($todos);
    }
    session_regenerate_id(true);
    $_SESSION['usuario'] = $email;
    $_SESSION['csrf'] = bin2hex(random_bytes(32));
    responder(['ok' => true, 'csrf' => $_SESSION['csrf']]);

case 'sair':
    $_SESSION = [];
    session_regenerate_id(true);
    responder(['ok' => true]);

/* ---------- imóveis ---------- */
case 'imoveis':
    exigir_login();
    responder(['ok' => true] + ler_imoveis());

case 'salvar':
    if ($metodo !== 'POST') erro('Método inválido.', 405);
    exigir_login();
    $d = ler_imoveis();
    $e = (array)($entrada['imovel'] ?? []);
    $id = isset($e['id']) && $e['id'] !== '' ? (string)$e['id'] : null;
    $pos = null;
    if ($id !== null) {
        foreach ($d['imoveis'] as $k => $m) if (($m['id'] ?? '') === $id) $pos = $k;
        if ($pos === null) erro('Esse imóvel não existe mais. Recarregue a página.', 404);
    }
    $novo = montar_imovel($e, $d['imoveis'], $id);
    $fotosAntes = $pos !== null ? (array)($d['imoveis'][$pos]['fotos'] ?? []) : [];
    if ($pos === null) array_unshift($d['imoveis'], $novo);   // novo entra no topo da lista
    else $d['imoveis'][$pos] = $novo;
    gravar_imoveis($d);
    limpar_fotos_orfas($d['imoveis'], array_diff($fotosAntes, $novo['fotos']));
    responder(['ok' => true, 'imovel' => $novo]);

case 'excluir':
    if ($metodo !== 'POST') erro('Método inválido.', 405);
    exigir_login();
    $d = ler_imoveis();
    $id = (string)($entrada['id'] ?? '');
    $fotos = [];
    $antes = count($d['imoveis']);
    $d['imoveis'] = array_values(array_filter($d['imoveis'], function ($m) use ($id, &$fotos) {
        if (($m['id'] ?? '') !== $id) return true;
        $fotos = (array)($m['fotos'] ?? []);
        return false;
    }));
    if (count($d['imoveis']) === $antes) erro('Imóvel não encontrado.', 404);
    gravar_imoveis($d);
    limpar_fotos_orfas($d['imoveis'], $fotos);
    responder(['ok' => true]);

case 'ordenar':   // a ordem define quem vai para a página inicial (1º = foto grande, 2º e 3º = cartões)
    if ($metodo !== 'POST') erro('Método inválido.', 405);
    exigir_login();
    $d = ler_imoveis();
    $ids = array_map('strval', (array)($entrada['ids'] ?? []));
    $porId = [];
    foreach ($d['imoveis'] as $m) $porId[$m['id']] = $m;
    if (count($ids) !== count($porId) || array_diff($ids, array_keys($porId))) erro('A lista mudou. Recarregue a página.', 409);
    $d['imoveis'] = array_map(fn($i) => $porId[$i], $ids);
    gravar_imoveis($d);
    responder(['ok' => true]);

/* ---------- envio de foto: reprocessada no servidor (tira qualquer código escondido) ---------- */
case 'foto':
    if ($metodo !== 'POST') erro('Método inválido.', 405);
    exigir_login();
    $f = $_FILES['foto'] ?? null;
    if (!$f || ($f['error'] ?? 1) !== UPLOAD_ERR_OK) {
        $limite = ini_get('upload_max_filesize');
        erro(($f['error'] ?? 0) === UPLOAD_ERR_INI_SIZE ? "A foto passou do limite do servidor ({$limite})." : 'A foto não chegou. Tente de novo.');
    }
    if ($f['size'] > 15 * 1024 * 1024) erro('Foto grande demais (máximo 15 MB).');
    $info = @getimagesize($f['tmp_name']);
    if (!$info || !in_array($info[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP], true)) erro('Envie uma foto JPG, PNG ou WebP.');
    if (!function_exists('imagecreatefromstring')) erro('O servidor não tem a extensão GD do PHP para tratar fotos.', 500);
    $img = @imagecreatefromstring((string)file_get_contents($f['tmp_name']));
    if (!$img) erro('Não consegui abrir essa foto.');
    // gira conforme o celular gravou (EXIF)
    if ($info[2] === IMAGETYPE_JPEG && function_exists('exif_read_data')) {
        $o = @exif_read_data($f['tmp_name'])['Orientation'] ?? 1;
        $giro = [3 => 180, 6 => -90, 8 => 90][$o] ?? 0;
        if ($giro) { $g = imagerotate($img, $giro, 0); if ($g) { imagedestroy($img); $img = $g; } }
    }
    $w = imagesx($img); $h = imagesy($img); $max = 1600;
    if ($w > $max || $h > $max) {
        $r = min($max / $w, $max / $h);
        $nw = (int)round($w * $r); $nh = (int)round($h * $r);
        $nova = imagecreatetruecolor($nw, $nh);
        imagealphablending($nova, false); imagesavealpha($nova, true);
        imagecopyresampled($nova, $img, 0, 0, 0, 0, $nw, $nh, $w, $h);
        imagedestroy($img); $img = $nova; $w = $nw; $h = $nh;
    }
    if (!is_dir(PASTA_FOTOS) && !mkdir(PASTA_FOTOS, 0755, true)) erro('Não consegui criar a pasta de fotos.', 500);
    $nome = date('Ymd-His') . '-' . bin2hex(random_bytes(4));
    $webp = function_exists('imagewebp');
    $arq = PASTA_FOTOS . '/' . $nome . ($webp ? '.webp' : '.jpg');
    $ok = $webp ? imagewebp($img, $arq, 82) : imagejpeg($img, $arq, 85);
    imagedestroy($img);
    if (!$ok) erro('Não consegui salvar a foto.', 500);
    responder(['ok' => true, 'caminho' => URL_FOTOS . '/' . basename($arq), 'largura' => $w, 'altura' => $h]);

/* ---------- trocar a própria senha ---------- */
case 'senha':
    if ($metodo !== 'POST') erro('Método inválido.', 405);
    $eu = exigir_login();
    $atual = (string)($entrada['atual'] ?? '');
    $nova = (string)($entrada['nova'] ?? '');
    if (!password_verify($atual, $eu['senha'])) erro('A senha atual está errada.');
    if (mb_strlen($nova) < 10) erro('A nova senha precisa ter pelo menos 10 caracteres.');
    $todos = usuarios();
    foreach ($todos as &$u) if ($u['email'] === $eu['email']) $u['senha'] = password_hash($nova, PASSWORD_DEFAULT);
    unset($u);
    gravar_usuarios($todos);
    session_regenerate_id(true);
    responder(['ok' => true]);

default:
    erro('Ação desconhecida.', 404);
}

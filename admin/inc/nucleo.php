<?php
/* =========================================================
   Painel Vix+ · núcleo: configuração, sessão, segurança,
   leitura e gravação dos imóveis.
   Este arquivo não é acessível pela web (admin/inc/.htaccess).
   ========================================================= */
declare(strict_types=1);

const RAIZ_SITE   = __DIR__ . '/../..';                       // pasta do site
const ARQ_IMOVEIS = RAIZ_SITE . '/assets/data/imoveis.json';  // o que o site lê
const PASTA_DADOS = __DIR__ . '/../dados';                    // usuários, tentativas, cópias
const PASTA_FOTOS = RAIZ_SITE . '/assets/img/imoveis/enviadas';
const URL_FOTOS   = 'assets/img/imoveis/enviadas';
const TIPOS       = ['casa', 'apartamento', 'comercial', 'lote'];
const FINALIDADES = ['venda', 'locacao'];
const SESSAO_MAX  = 8 * 3600;   // sai sozinho depois de 8 h sem uso
const TENTATIVAS  = 5;          // erros de senha antes de bloquear
const BLOQUEIO    = 15 * 60;    // bloqueio de 15 min
const COPIAS      = 40;         // cópias de segurança guardadas do imoveis.json

date_default_timezone_set('America/Sao_Paulo');
$CONFIG = require __DIR__ . '/../config.php';

/* ---------- respostas ---------- */
function responder(array $dados, int $status = 200): never {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($dados, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function erro(string $msg, int $status = 400): never { responder(['ok' => false, 'erro' => $msg], $status); }

function cabecalhos_seguranca(): void {
    header('X-Frame-Options: DENY');
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: same-origin');
    header('X-Robots-Tag: noindex, nofollow');
    header("Content-Security-Policy: default-src 'self'; img-src 'self' data: blob:; style-src 'self'; script-src 'self'; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
}

/* ---------- arquivos JSON com trava ---------- */
function ler_json(string $arq, $padrao) {
    if (!is_file($arq)) return $padrao;
    $txt = file_get_contents($arq);
    $d = json_decode($txt === false ? '' : $txt, true);
    return is_array($d) ? $d : $padrao;
}
function gravar_json(string $arq, $dados): void {
    $dir = dirname($arq);
    if (!is_dir($dir) && !mkdir($dir, 0755, true)) erro('Não consegui criar a pasta de dados.', 500);
    $tmp = $arq . '.tmp-' . bin2hex(random_bytes(4));
    $json = json_encode($dados, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false || file_put_contents($tmp, $json . "\n", LOCK_EX) === false) erro('Não consegui gravar os dados.', 500);
    if (!rename($tmp, $arq)) { @unlink($tmp); erro('Não consegui gravar os dados.', 500); }
}

/* ---------- sessão ---------- */
function iniciar_sessao(): void {
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    session_name('vixadmin');
    session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Strict']);
    ini_set('session.use_strict_mode', '1');
    session_start();
    if (!empty($_SESSION['usuario']) && (time() - ($_SESSION['visto'] ?? 0)) > SESSAO_MAX) {
        $_SESSION = [];
        session_regenerate_id(true);
    }
    $_SESSION['visto'] = time();
    if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(32));
}
function usuario_logado(): ?array {
    if (empty($_SESSION['usuario'])) return null;
    foreach (usuarios() as $u) if (hash_equals($u['email'], $_SESSION['usuario'])) return $u;
    return null;
}
function exigir_login(): array {
    $u = usuario_logado();
    if (!$u) erro('Sua sessão terminou. Entre de novo.', 401);
    return $u;
}
function conferir_csrf(): void {
    $t = $_SERVER['HTTP_X_CSRF'] ?? ($_POST['csrf'] ?? '');
    if (!is_string($t) || empty($_SESSION['csrf']) || !hash_equals($_SESSION['csrf'], $t)) erro('Página desatualizada. Recarregue e tente de novo.', 403);
}

/* ---------- usuários ---------- */
function usuarios(): array { return ler_json(PASTA_DADOS . '/usuarios.json', []); }
function gravar_usuarios(array $u): void { gravar_json(PASTA_DADOS . '/usuarios.json', array_values($u)); }

/* ---------- limite de tentativas de login (por IP) ---------- */
function ip(): string { return substr((string)($_SERVER['REMOTE_ADDR'] ?? '0'), 0, 64); }
function bloqueado_ate(): int {
    $t = ler_json(PASTA_DADOS . '/tentativas.json', []);
    $r = $t[ip()] ?? null;
    return ($r && ($r['n'] ?? 0) >= TENTATIVAS && ($r['ate'] ?? 0) > time()) ? (int)$r['ate'] : 0;
}
function registrar_falha(): void {
    $arq = PASTA_DADOS . '/tentativas.json';
    $t = ler_json($arq, []);
    foreach ($t as $k => $r) if (($r['ate'] ?? 0) < time() - 86400) unset($t[$k]);   // limpa antigos
    $r = $t[ip()] ?? ['n' => 0, 'ate' => 0];
    if (($r['ate'] ?? 0) < time()) $r['n'] = 0;
    $r['n']++;
    $r['ate'] = time() + BLOQUEIO;
    $t[ip()] = $r;
    gravar_json($arq, $t);
}
function limpar_falhas(): void {
    $arq = PASTA_DADOS . '/tentativas.json';
    $t = ler_json($arq, []);
    unset($t[ip()]);
    gravar_json($arq, $t);
}

/* ---------- texto ---------- */
function limpar(mixed $v, int $max = 200): string {
    $s = is_scalar($v) ? strip_tags((string)$v) : '';
    $s = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $s) ?? '';
    $s = trim(preg_replace('/[ \t]+/u', ' ', $s) ?? '');
    return mb_substr($s, 0, $max);
}
function chave(string $s): string {   // sem acento, minúsculo, sem espaço extra
    $s = mb_strtolower(trim(preg_replace('/\s+/u', ' ', $s) ?? ''));
    if (class_exists('Normalizer')) $s = preg_replace('/\p{Mn}/u', '', Normalizer::normalize($s, Normalizer::FORM_D)) ?? $s;
    else $s = strtr($s, ['á'=>'a','à'=>'a','â'=>'a','ã'=>'a','ä'=>'a','é'=>'e','ê'=>'e','è'=>'e','í'=>'i','ì'=>'i','î'=>'i','ó'=>'o','ô'=>'o','õ'=>'o','ò'=>'o','ú'=>'u','ù'=>'u','û'=>'u','ü'=>'u','ç'=>'c']);
    return $s;
}
function slug(string $s): string {
    $s = preg_replace('/[^a-z0-9]+/', '-', chave($s)) ?? '';
    return trim(substr($s, 0, 60), '-') ?: 'imovel';
}
function inteiro_ou_nulo(mixed $v): ?int {
    if ($v === null || $v === '') return null;
    $n = filter_var(str_replace(['.', ' '], '', (string)$v), FILTER_VALIDATE_INT);
    return ($n === false || $n < 0) ? null : $n;
}

/* ---------- imóveis ---------- */
function ler_imoveis(): array {
    $d = ler_json(ARQ_IMOVEIS, ['imoveis' => []]);
    if (!isset($d['imoveis']) || !is_array($d['imoveis'])) $d['imoveis'] = [];
    return $d;
}
function gravar_imoveis(array $d): void {
    // cópia de segurança antes de mudar
    if (is_file(ARQ_IMOVEIS)) {
        $pasta = PASTA_DADOS . '/copias';
        if (!is_dir($pasta)) mkdir($pasta, 0755, true);
        copy(ARQ_IMOVEIS, $pasta . '/imoveis-' . date('Ymd-His') . '-' . bin2hex(random_bytes(2)) . '.json');
        $copias = glob($pasta . '/imoveis-*.json') ?: [];
        sort($copias);
        while (count($copias) > COPIAS) @unlink(array_shift($copias));
    }
    $d['atualizado_em'] = date('Y-m-d');
    gravar_json(ARQ_IMOVEIS, $d);
}

/* grafia única de cidade e bairro: "serra " vira a "Serra" já cadastrada */
function grafia_existente(array $imoveis, string $campo, string $valor, ?string $cidade = null, ?string $ignorarId = null): string {
    if ($valor === '') return '';
    $k = chave($valor);
    foreach ($imoveis as $m) {
        if ($ignorarId !== null && ($m['id'] ?? '') === $ignorarId) continue;
        if ($cidade !== null && chave((string)($m['cidade'] ?? '')) !== chave($cidade)) continue;
        $v = (string)($m[$campo] ?? '');
        if ($v !== '' && chave($v) === $k) return $v;
    }
    return $valor;
}

function proximo_codigo(array $imoveis): string {
    $max = 0;
    foreach ($imoveis as $m) if (preg_match('/(\d+)/', (string)($m['codigo'] ?? ''), $r)) $max = max($max, (int)$r[1]);
    return sprintf('VX-%03d', $max + 1);
}

/* valida e monta um imóvel a partir do que veio do painel */
function montar_imovel(array $e, array $imoveis, ?string $idAtual): array {
    $titulo = limpar($e['titulo'] ?? '', 140);
    if ($titulo === '') erro('Dê um título ao imóvel.');
    $tipo = in_array($e['tipo'] ?? '', TIPOS, true) ? $e['tipo'] : erro('Escolha o tipo do imóvel.');
    $finalidade = in_array($e['finalidade'] ?? '', FINALIDADES, true) ? $e['finalidade'] : erro('Escolha se é venda ou locação.');
    $cidade = limpar($e['cidade'] ?? '', 80);
    if ($cidade === '') erro('Informe a cidade.');
    $cidade = grafia_existente($imoveis, 'cidade', $cidade, null, $idAtual);
    $bairro = grafia_existente($imoveis, 'bairro', limpar($e['bairro'] ?? '', 80), $cidade, $idAtual);

    $codigo = strtoupper(limpar($e['codigo'] ?? '', 20));
    if ($codigo === '' && $idAtual !== null) {   // editando sem código: mantém o que já tinha
        foreach ($imoveis as $m) if (($m['id'] ?? '') === $idAtual) $codigo = (string)($m['codigo'] ?? '');
    }
    if ($codigo === '') $codigo = proximo_codigo($imoveis);
    foreach ($imoveis as $m) if (($m['id'] ?? '') !== $idAtual && strcasecmp((string)($m['codigo'] ?? ''), $codigo) === 0) erro("O código {$codigo} já está em outro imóvel.");

    $preco = $e['preco'] ?? null;
    if ($preco !== null && $preco !== '') {
        $preco = str_replace(['R$', ' ', '.'], '', (string)$preco);
        $preco = str_replace(',', '.', $preco);
        if (!is_numeric($preco) || (float)$preco < 0) erro('Preço inválido. Deixe em branco para "Consulte".');
        $preco = round((float)$preco, 2);
        if ($preco == floor($preco)) $preco = (int)$preco;
    } else $preco = null;

    $car = [];
    foreach ((array)($e['caracteristicas'] ?? []) as $c) { $c = limpar($c, 40); if ($c !== '' && count($car) < 12) $car[] = $c; }

    $fotos = [];
    foreach ((array)($e['fotos'] ?? []) as $f) {
        $f = limpar($f, 200);
        // só fotos do próprio site
        if (preg_match('#^assets/img/[A-Za-z0-9/_\-.]+\.(webp|jpe?g|png)$#i', $f) && !str_contains($f, '..') && is_file(RAIZ_SITE . '/' . $f)) $fotos[] = $f;
    }
    if (!$fotos) erro('Envie pelo menos uma foto.');

    $id = $idAtual;
    if ($id === null) {
        $base = slug($titulo . ' ' . $bairro);
        $id = $base; $n = 2;
        $ids = array_column($imoveis, 'id');
        while (in_array($id, $ids, true)) $id = $base . '-' . $n++;
    }

    return [
        'id' => $id,
        'codigo' => $codigo,
        'titulo' => $titulo,
        'tipo' => $tipo,
        'finalidade' => $finalidade,
        'selo' => limpar($e['selo'] ?? '', 30),
        'destaque' => !empty($e['destaque']),
        'lancamento' => !empty($e['lancamento']),
        'ativo' => !array_key_exists('ativo', $e) || !empty($e['ativo']),
        'cidade' => $cidade,
        'bairro' => $bairro,
        'condominio' => limpar($e['condominio'] ?? '', 80),
        'area_m2' => inteiro_ou_nulo($e['area_m2'] ?? null),
        'quartos' => inteiro_ou_nulo($e['quartos'] ?? null),
        'vagas' => inteiro_ou_nulo($e['vagas'] ?? null),
        'caracteristicas' => $car,
        'preco' => $preco,
        'descricao' => mb_substr(trim(str_replace("\r", '', preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', strip_tags((string)($e['descricao'] ?? ''))) ?? '')), 0, 3000),
        'fotos' => array_values(array_unique($fotos)),
        'foto_alt' => limpar($e['foto_alt'] ?? '', 160),
        'texto_whatsapp' => limpar($e['texto_whatsapp'] ?? '', 120),
    ];
}

/* apaga fotos enviadas pelo painel que nenhum imóvel usa mais */
function limpar_fotos_orfas(array $imoveis, array $candidatas): void {
    $usadas = [];
    foreach ($imoveis as $m) foreach ((array)($m['fotos'] ?? []) as $f) $usadas[$f] = true;
    foreach ($candidatas as $f) {
        if (isset($usadas[$f]) || !str_starts_with($f, URL_FOTOS . '/') || str_contains($f, '..')) continue;
        $arq = RAIZ_SITE . '/' . $f;
        if (is_file($arq)) @unlink($arq);
    }
}

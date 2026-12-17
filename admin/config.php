<?php
/* =========================================================
   Painel Vix+ · configuração
   chave_configuracao: usada UMA vez, no primeiro acesso a /admin,
   para criar a conta do administrador. Depois disso o primeiro
   acesso fica fechado, mesmo com a chave.
   ========================================================= */
return [
    // vem da variável de ambiente CHAVE_CONFIGURACAO (não guarde a chave no Git)
    'chave_configuracao' => (string)(getenv('CHAVE_CONFIGURACAO') ?: ''),
];

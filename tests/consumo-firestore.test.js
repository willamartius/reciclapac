const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('sincronização pública não relê as coleções de origem', () => {
  const auth = read('js/auth.js');
  const inicio = auth.indexOf('async function sincronizarRankingsPublicos()');
  const fim = auth.indexOf('function abrirAjuda()', inicio);
  assert.ok(inicio >= 0 && fim > inicio);
  const sync = auth.slice(inicio, fim);
  assert.doesNotMatch(sync, /storageGet\(/);
  assert.match(sync, /rankingsPublicosBrutosCompletos/);
});

test('login não lê a lixeira nem repete a verificação de migração', () => {
  const core = read('js/core.js');
  const inicio = core.indexOf('async function carregarDados()');
  const fim = core.indexOf('async function salvarColaboradores()', inicio);
  assert.ok(inicio >= 0 && fim > inicio);
  assert.doesNotMatch(core.slice(inicio, fim), /storageGet\('lixeira'/);
  assert.match(core, /async function carregarLixeiraSeNecessario\(\)/);
  assert.match(core, /migracaoLegadaJaVerificada\(\)/);
  const main = read('js/main.js');
  assert.match(main, /carregarLixeiraSeNecessario\(\)\.then/);
  assert.doesNotMatch(main, /verificarInstalacaoFirestore/);
});

test('ranking público do visitante lê só anos recentes e histórico é sob demanda', () => {
  const main = read('js/main.js');
  const views = read('js/views.js');
  assert.match(main, /where\('ano','>=',mesAnoAtual\(\)\.ano-1\)/);
  assert.match(main, /function carregarHistoricoCompletoRankingPublico\(\)/);
  assert.match(main, /campanhaStatus:data\.campanhaStatus/);
  assert.match(views, /Ver meses anteriores/);
  assert.match(views, /carregarHistoricoCompletoRankingPublico\(\)/);
});

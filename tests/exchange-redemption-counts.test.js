const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const auth = fs.readFileSync(path.join(__dirname, '..', 'js', 'auth.js'), 'utf8');
const views = fs.readFileSync(path.join(__dirname, '..', 'js', 'views.js'), 'utf8');
const main = fs.readFileSync(path.join(__dirname, '..', 'js', 'main.js'), 'utf8');

test('public exchange ranking separates issued cartelas from kit redemptions', () => {
  assert.match(auth, /quantidade:montarResumoKitColaborador\(campanha,cfgTroca,resultado,chave,categorias\)\.cartelasMes/);
  assert.match(views, /cartelasMes:trocas\.filter\(t=>t\.data\.slice\(0,7\)===chave\)/);
  assert.match(views, /resgatesMes:trocas\.filter\(t=>t\.data\.slice\(0,7\)===chave\)/);
  assert.match(views, /item\.kit\?\.cartelasMes/);
  assert.match(views, /cartelasMes=Number\(item\.kit\?\.cartelasMes\?\?\(\(Number\(item\.kit\?\.resgatesMes\)\|\|0\)\*\(Number\(item\.kit\?\.cartelasPorKit\)\|\|1\)\)\)\|\|0/);
  assert.match(views, /fmt\(kit\.resgatesMes\|\|0\)\} resgates/);
});

test('monthly delivery summary counts kits as redemptions, not redemption records', () => {
  assert.match(main, /resgates:trocasDoMes\(campanhaId,m,a\).*\.reduce\(\(total,t\)=>total\+\(Number\(t\.quantidadeKits\)/);
});

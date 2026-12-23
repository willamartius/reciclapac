const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

function carregarLogicaCampanha(referencia, confirmacao = true) {
  const core = read('js/core.js');
  const inicio = core.indexOf('function periodoFimCampanha(');
  const fim = core.indexOf('function campanhaAtiva()', inicio);
  assert.ok(inicio >= 0 && fim > inicio);
  const perguntas = [];
  const sandbox = {
    STATE: { campanhas: [] },
    mesAnoAtual: () => referencia,
    hoje: () => new Date(referencia.ano, referencia.mes - 1, referencia.dia || 1),
    nomeMes: mes => ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'][mes - 1],
    confirm: pergunta => { perguntas.push(pergunta); return confirmacao; },
    campanhaPorId: id => sandbox.STATE.campanhas.find(c => c.id === id) || null,
    perguntas,
  };
  vm.createContext(sandbox);
  new vm.Script(core.slice(inicio, fim), { filename: 'campanha-encerrada.js' }).runInContext(sandbox);
  return sandbox;
}

test('campanha com data de encerramento passada aparece encerrada mesmo com status ativa', () => {
  const { statusEfetivoCampanha } = carregarLogicaCampanha({ mes: 1, ano: 2027 });
  assert.equal(statusEfetivoCampanha({ status: 'ativa', mesFim: 12, anoFim: 2026 }), 'encerrada');
  assert.equal(statusEfetivoCampanha({ status: 'planejada', mesFim: 12, anoFim: 2026 }), 'encerrada');
});

test('encerramento vale pelo dia escolhido', () => {
  const { statusEfetivoCampanha } = carregarLogicaCampanha({ mes: 12, ano: 2026, dia: 22 });
  assert.equal(statusEfetivoCampanha({ status: 'ativa', mesFim: 12, anoFim: 2026, diaFim: 1 }), 'encerrada');
  assert.equal(statusEfetivoCampanha({ status: 'ativa', mesFim: 12, anoFim: 2026 }), 'encerrada');
  assert.equal(statusEfetivoCampanha({ status: 'ativa', mesFim: 12, anoFim: 2026, diaFim: 31 }), 'ativa');
  assert.equal(statusEfetivoCampanha({ status: 'ativa', mesFim: null, anoFim: null }), 'ativa');
  assert.equal(statusEfetivoCampanha({ status: 'encerrada', mesFim: 6, anoFim: 2027 }), 'encerrada');
  assert.equal(statusEfetivoCampanha({ status: 'planejada', mesFim: 6, anoFim: 2027 }), 'planejada');
});

test('editar campanha encerrada pede confirmação e respeita a recusa', () => {
  const recusando = carregarLogicaCampanha({ mes: 1, ano: 2027 }, false);
  recusando.STATE.campanhas = [{ id: 'c1', nome: 'Campanha 2026', status: 'ativa', mesFim: 12, anoFim: 2026 }];
  assert.equal(recusando.confirmarEdicaoCampanhaEncerrada('c1', 'registrar uma entrega'), false);
  assert.match(recusando.perguntas[0], /Campanha 2026.*encerrada em 01\/12\/2026/);
  assert.match(recusando.perguntas[0], /registrar uma entrega mesmo assim/);

  const aceitando = carregarLogicaCampanha({ mes: 1, ano: 2027 }, true);
  aceitando.STATE.campanhas = [
    { id: 'c1', nome: 'Campanha 2026', status: 'ativa', mesFim: 12, anoFim: 2026 },
    { id: 'c2', nome: 'Campanha 2027', status: 'ativa', mesFim: null, anoFim: null },
  ];
  assert.equal(aceitando.confirmarEdicaoCampanhaEncerrada(['c1', 'c2'], 'registrar esta transferência'), true);
  assert.equal(aceitando.perguntas.length, 1);
  assert.equal(aceitando.confirmarEdicaoCampanhaEncerrada('c2', 'registrar uma entrega'), true);
  assert.equal(aceitando.perguntas.length, 1, 'campanha ativa não pede confirmação extra');
});

test('painel e ranking público exibem o status efetivo da campanha', () => {
  const views = read('js/views.js');
  const auth = read('js/auth.js');
  const main = read('js/main.js');
  assert.match(views, /rotuloStatusCampanha\(c\)\.toLowerCase\(\)/);
  assert.match(views, /avisoCampanhaEncerradaHtml\(STATE\.campanhaSelecionadaId\)/);
  assert.match(views, /badge badge-red">Campanha encerrada/);
  assert.match(views, /statusCampanhaRankingPublico\(ranking\)==='ativa'/);
  assert.match(auth, /campanhaStatus=statusEfetivoCampanha\(campanha\)/);
  assert.match(auth, /campanhaMesFim/);
  assert.match(main, /statusEfetivoCampanha\(c\)===filtro/);
  assert.match(main, /statusEfetivoCampanha\(c\)==='encerrada'/);
});

test('toda gravação em campanha encerrada passa por confirmação', () => {
  const esperado = {
    'js/auth.js': ['confirmarEdicaoCampanhaEncerrada(campanhaId, id?'],
    'js/transfers-exchange.js': [
      'confirmarEdicaoCampanhaEncerrada(\n    entreCampanhas?',
      'confirmarEdicaoCampanhaEncerrada(pedido.campanhaId,',
      "confirmarEdicaoCampanhaEncerrada(campanhaId,'registrar este resgate')",
    ],
    'js/main.js': ['confirmarEdicaoCampanhaEncerrada(campanhaOriginal,'],
    'js/fichas.js': ["confirmarEdicaoCampanhaEncerrada(campanhaId,'emitir fichas')"],
    'js/registro-express.js': ["confirmarEdicaoCampanhaEncerrada(ficha.campanhaId, 'registrar esta ficha')"],
    'js/core.js': ["confirmarEdicaoCampanhaEncerrada(campanhaDoItemLixeira(registroLixeira),'restaurar este item')"],
  };
  for (const [arquivo, trechos] of Object.entries(esperado)) {
    const fonte = read(arquivo);
    for (const trecho of trechos) assert.ok(fonte.includes(trecho), `${arquivo}: ${trecho}`);
  }
  // Exclusões e fechamento mensal já têm modal de confirmação próprio;
  // ele precisa avisar que a campanha está encerrada.
  for (const arquivo of ['js/auth.js', 'js/transfers-exchange.js', 'js/main.js', 'js/monthly-close.js', 'js/core.js']) {
    assert.match(read(arquivo), /encerrada\. Confirmar abaixo também confirma a alteração nela/,
      arquivo);
  }
});

test('regras do Firestore aceitam status e encerramento no ranking público', () => {
  const rules = read('firestore.rules');
  assert.match(rules, /'campanhaStatus', 'campanhaMesFim', 'campanhaAnoFim', 'campanhaDiaFim'/);
  assert.match(rules, /campanhaStatus in \['ativa', 'planejada', 'encerrada'\]/);
});

test('ranking público lê o status do documento mais recente de cada campanha', () => {
  const views = read('js/views.js');
  const inicio = views.indexOf('function statusCampanhaRankingPublico(');
  const fim = views.indexOf('function renderRankingPublico()', inicio);
  assert.ok(inicio >= 0 && fim > inicio);
  const sandbox = {
    mesAnoAtual: () => ({ mes: 12, ano: 2026 }),
    statusEfetivoCampanha: campanha => {
      if (campanha.status === 'encerrada') return 'encerrada';
      const fimPeriodo = campanha.anoFim ? campanha.anoFim * 12 + campanha.mesFim : null;
      return fimPeriodo !== null && fimPeriodo < 2026 * 12 + 12 ? 'encerrada' : campanha.status;
    },
  };
  vm.createContext(sandbox);
  new vm.Script(views.slice(inicio, fim), { filename: 'ranking-publico.js' }).runInContext(sandbox);

  // Documentos antigos sem status não podem marcar a campanha como encerrada
  // quando o documento do mês atual diz que ela está ativa.
  const campanhas = sandbox.campanhasPublicasDoRanking([
    { campanhaId: 'principal', campanhaNome: 'Reciclar é Cuidar da Casa Comum', mes: 5, ano: 2026 },
    { campanhaId: 'principal', campanhaNome: 'Reciclar é Cuidar da Casa Comum', mes: 12, ano: 2026, campanhaStatus: 'ativa', campanhaMesFim: null, campanhaAnoFim: null },
    { campanhaId: 'premios', campanhaNome: 'Show de Prêmios', mes: 8, ano: 2026 },
    { campanhaId: 'premios', campanhaNome: 'Show de Prêmios', mes: 12, ano: 2026, campanhaStatus: 'ativa', campanhaMesFim: 12, campanhaAnoFim: 2026 },
    { campanhaId: 'antiga', campanhaNome: 'Campanha antiga', mes: 3, ano: 2026, campanhaStatus: 'ativa', campanhaMesFim: 3, campanhaAnoFim: 2026 },
  ]);
  const porId = Object.fromEntries(campanhas.map(c => [c.id, c]));
  assert.equal(porId.principal.status, 'ativa');
  assert.equal(porId.premios.status, 'ativa');
  assert.equal(porId.premios.mesFim, 12);
  assert.equal(porId.antiga.status, 'encerrada');
});

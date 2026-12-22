const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const authSource = fs.readFileSync(path.join(__dirname, '..', 'js', 'auth.js'), 'utf8');

test('public ranking publishes from memory without rereading source collections', async () => {
  const remote = {
    colaboradores: [{id: 'remoto', nome: 'Ana Remota', status: 'ativo'}],
    entregas: [{id: 'entrega-remota', campanhaId: 'campanha', data: '2026-10-01'}],
    transferencias: [],
    trocas: [],
    fechamentos: [{campanhaId:'campanha',mes:9,ano:2026,colaboradorId:'remoto',decisao:'meia-folga'}],
    campanhas: [{
      id: 'campanha', nome: 'Campanha remota', mesInicio: 10, anoInicio: 2026,
      mesFim: null, anoFim: null, status: 'ativa', trocaCartela: {ativo: false},
    }],
    metas: [{id: 'meta-remota', campanhaId: 'campanha', chave: '2026-10', metas: {papel: 1}}],
  };
  const reads = [];
  const published = [];
  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    document: {addEventListener() {}},
    window: {addEventListener() {}},
    remote,
    reads,
    published,
  };

  vm.createContext(sandbox);
  new vm.Script(`
    const remote = globalThis.remote;
    let rankingPublicoSyncAtivo = true;
    let rankingPublicoSyncPromise = null;
    let rankingPublicoSyncPendente = false;
    let rankingPublicoSyncTimer = null;
    let rankingPublicoSyncMesTimer = null;
    let rankingPublicoUltimoMesSincronizado = '';
    let rankingsPublicosBrutos = null;
    let rankingsPublicosBrutosCompletos = false;
    const STORAGE_MODE = 'firestore';
    const PUBLIC_RANKING_SOURCE_KEYS = new Set();
    const STATE = {
      colaboradores: remote.colaboradores,
      entregas: remote.entregas, transferencias: [], trocas: [],
      fechamentosMensais: remote.fechamentos, campanhas: remote.campanhas, metasSnapshots: remote.metas,
      isAdmin: true, isOperator: false, authUser: null,
    };
    const FIREBASE_DB = {
      collection(nome) {
        if (nome !== 'reciclar-apac-public-ranking') throw new Error('Coleção inesperada: ' + nome);
        return {
          get: async () => { reads.push('public-ranking'); return {docs: []}; },
          doc: id => ({set: async documento => published.push({id, documento})}),
        };
      },
    };
    function podeEditarDados() { return true; }
    async function storageGet(chave) { reads.push(chave); throw new Error('Sincronização não deve reler ' + chave); }
    function mesAnoAtual() { return {mes: 10, ano: 2026}; }
    function chaveMA(mes, ano) { return ano + '-' + String(mes).padStart(2, '0'); }
    function todosMesesEntre(mes, ano) { return [{mes, ano}]; }
    function mesesComDados() { return []; }
    function categoriasDaCampanha() { return [{key: 'papel', label: 'Papel', unidade: 'unidades'}]; }
    function calcularResultadosMes() {
      return STATE.colaboradores.map(colaborador => ({
        colaborador, posicao: 1, pontuacao: 100, mediaReal: 100, totalMateriais: 1,
        totais: {papel: 1}, carryInsPorCategoria: {}, metasPorCategoria: {papel: 1},
      }));
    }
    const ReciclarFechamentoLogic = {
      encontrarFechamento(registros,campanhaId,mes,ano,colaboradorId) {
        return registros.find(item=>item.campanhaId===campanhaId&&item.mes===mes&&item.ano===ano&&item.colaboradorId===colaboradorId)||null;
      },
      fechamentoAtivo(fechamento) {
        return !!fechamento && ['meia-folga','zerar'].includes(fechamento.decisao);
      },
    };
    const ReciclarRankingLogic = {
      deveIncluirNoRankingPublico: () => true,
      somarItensTrocados: () => 0,
    };
    function dataDentroDaCampanha() { return {ok: true}; }
    function periodoFimCampanha(campanha) {
      return campanha && campanha.anoFim ? campanha.anoFim * 12 + campanha.mesFim : null;
    }
    function statusEfetivoCampanha(campanha) {
      const fim = periodoFimCampanha(campanha);
      if (campanha.status === 'encerrada' || (fim !== null && fim < 2026 * 12 + 10)) return 'encerrada';
      return campanha.status;
    }
    function dataCivilHojeISO() { return '2026-10-15'; }
    function serializarEstavel(valor) { return JSON.stringify(valor); }
    function renderApp() {}
    const reads = globalThis.reads;
    const published = globalThis.published;
  `, {filename: 'ranking-public-sync-setup.js'}).runInContext(sandbox);
  new vm.Script(authSource, {filename: 'js/auth.js'}).runInContext(sandbox);
  new vm.Script('globalThis.executarSync = sincronizarRankingsPublicos; globalThis.estado = STATE;').runInContext(sandbox);

  await sandbox.executarSync();
  await sandbox.executarSync();

  assert.deepEqual(reads, ['public-ranking']);
  assert.equal(published.length, 1);
  assert.equal(published[0].documento.ranking[0].nome, 'Ana Remota');
  assert.equal(published[0].documento.campanhaNome, 'Campanha remota');
  assert.equal(published[0].documento.campanhaStatus, 'ativa');
  assert.equal(published[0].documento.campanhaMesFim, null);
  assert.equal(published[0].documento.campanhaAnoFim, null);
  assert.equal(published[0].documento.solicitacoesPermitidas, true);
  assert.equal(published[0].documento.ranking[0].meiaFolgaAnterior, true);
});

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
  assert.doesNotMatch(views, /Ver meses anteriores/);
  assert.match(views, /abrirCalendarioRankingPublico/);
  assert.match(views, /carregarHistoricoCompletoRankingPublico\(\)/);
});

test('cache local sincronizado liga fora do emulador e limpa ao sair', () => {
  const core = read('js/core.js');
  const auth = read('js/auth.js');
  assert.match(core, /enablePersistence\(\{synchronizeTabs:true\}\)/);
  assert.match(core, /!localEmulatorsAtivos && typeof FIREBASE_DB\.enablePersistence/);
  assert.match(auth, /clearPersistence\(\)/);
  assert.match(auth, /FIREBASE_DB\.terminate\(\)/);
});

test('menu agrupado com nomes curtos e rotina primeiro', () => {
  const views = read('js/views.js');
  assert.match(views, /grupo:'Rotina'/);
  assert.match(views, /grupo:'Acompanhamento'/);
  assert.match(views, /grupo:'Sistema'/);
  assert.match(views, /label:'Painel'/);
  assert.match(views, /label:'Ranking'/);
  assert.match(views, /label:'Lixeira'/);
  assert.ok(views.indexOf("key:'entregas'") < views.indexOf("key:'ranking'"));
});


test('ajuda fica nas configurações e express dentro de entregas', () => {
  const views = read('js/views.js');
  const auth = read('js/auth.js');
  const main = read('js/main.js');
  assert.doesNotMatch(views, /nav-group">Ajuda/);
  assert.match(main, /data-settings-tab="ajuda"/);
  assert.match(auth, /Registro rápido/);
  assert.match(auth, /Nova entrega/);
  assert.match(auth, /abrirMenuFichas/);
  assert.doesNotMatch(auth, /Fichas comuns para preenchimento manual<\/b>/);
});

test('notificação de troca adapta singular e plural do material', () => {
  const views = read('js/views.js');
  assert.match(views, /function nomeMaterialPorQuantidade/);
  assert.match(views, /nomeMaterialPorQuantidade\(nomeMaterialOrigem,pedido\.quantidadeOrigem\)/);
  assert.match(views, /nomeMaterialPorQuantidade\(nomeMaterialDestino,pedido\.quantidadeDestino\)/);
  assert.match(views, /'latinha':'latinhas'/);
  assert.match(views, /'cartela de ovos':'cartelas de ovos'/);
});

test('ajuda é página nas configurações com privacidade e termos', () => {
  const auth = read('js/auth.js');
  const main = read('js/main.js');
  assert.match(auth, /function conteudoAjuda/);
  assert.match(auth, /href="privacidade\.html"/);
  assert.match(auth, /href="termos\.html"/);
  assert.match(main, /conteudoAjuda\(\)/);
  assert.doesNotMatch(main, /onclick="abrirAjuda\(\)">Como usar o painel/);
});

test('autoria discreta carimbada só no registro alterado', () => {
  const core = read('js/core.js');
  const auth = read('js/auth.js');
  const main = read('js/main.js');
  assert.match(core, /registradoPorNome/);
  assert.match(core, /function autorRegistroHtml/);
  assert.match(auth, /autorRegistroHtml\(e\)/);
  assert.match(auth, /autorRegistroHtml\(t\)/);
  assert.match(main, /autorRegistroHtml\(ev\.autor\)/);
});

test('ficha comum impressa tem nome e número no rodapé', () => {
  const fichas = read('js/fichas.js');
  assert.match(fichas, /Nome:<\/span><span class="nome-linha">/);
  assert.match(fichas, /nº \$\{String\(i\+1\)/);
  assert.doesNotMatch(fichas, /Ficha comum \$\{String/);
});

test('menu fichas sem botão redundante e relatórios com autoria', () => {
  const auth = read('js/auth.js');
  const main = read('js/main.js');
  const core = read('js/core.js');
  assert.doesNotMatch(auth, /Emitir fichas com ID/);
  assert.match(auth, /Registro rápido de ficha com ID/);
  assert.match(main, /Últimos registros do período/);
  assert.match(main, /RegistradoPor/);
  assert.match(core, /autor não registrado/);
});

test('ranking com linhas padronizadas e folga na mesma linha', () => {
  const css = read('css/styles.css');
  const transfers = read('js/transfers-exchange.js');
  assert.match(css, /\.ranking-table tbody tr\{height:42px;\}/);
  assert.match(transfers, /ranking-score/);
  assert.match(transfers, /badge-vazia/);
});

test('histórico mostra só o dia corrente com calendário para dias anteriores', () => {
  const main = read('js/main.js');
  const core = read('js/core.js');
  assert.match(core, /histDia: ''/);
  assert.match(main, /Movimentações do dia/);
  assert.match(main, /abrirCalendarioHistorico/);
  assert.match(main, /mudarDiaHistoricoRelativo\(-1\)/);
  assert.match(main, /mudarDiaHistoricoRelativo\(1\)/);
  assert.match(main, /diaDoEvento\(evento\)===diaSelecionado/);
});

test('modal de fichas mantém tamanho ao trocar de guia e ajuda sem sublinhado', () => {
  const css = read('css/styles.css');
  const auth = read('js/auth.js');
  assert.match(css, /\.modal-express,\.modal-public-details\{[^}]*height:min\(92dvh,680px\)/);
  assert.match(css, /\.help-guide-item a\{text-decoration:none;\}/);
  assert.ok(auth.indexOf('Termos de Uso') < auth.indexOf('Política de Privacidade'));
});

test('pódio moderno com iniciais e compartilhamento segmentado', () => {
  const transfers = read('js/transfers-exchange.js');
  const share = read('js/share.js');
  const css = read('css/styles.css');
  assert.match(transfers, /podium-avatar/);
  assert.match(share, /share-toggle/);
  assert.match(css, /\.podium-1\{[^}]*translateY\(-6px\)/);
});

test('compartilhar quem bateu a meta no texto e card baixando direto', () => {
  const share = read('js/share.js');
  const main = read('js/main.js');
  assert.match(share, /montarMensagemMeta/);
  assert.match(share, /Bateram a meta/);
  assert.match(main, /abrirOpcoesCardRanking/);
  assert.match(main, /BATERAM A META/);
  assert.doesNotMatch(main, /navigator\.share/);
});

test('guias de entregas estáveis e share com materiais e meta opcional', () => {
  const css = read('css/styles.css');
  const share = read('js/share.js');
  const main = read('js/main.js');
  assert.match(css, /\.entregas-conteudo\{min-height:420px;\}/);
  assert.match(share, /Mostrar também quem bateu a meta/);
  assert.match(share, /materiais arrecadados/);
  assert.doesNotMatch(share, /pontos/);
  assert.match(main, /Baixar imagem/);
  assert.match(main, /\$\{nomeMes\(mes\)\} \$\{ano\}/);
});

test('botões de entregas sem código vazando e card baixa automático', () => {
  const auth = read('js/auth.js');
  const main = read('js/main.js');
  assert.doesNotMatch(auth, /'\+icon\('registro'\)\+'Fichas/);
  assert.match(main, /canvas\.toDataURL/);
});

test('card mostra imagem com copiar e calendário de mês em entregas', () => {
  const main = read('js/main.js');
  const auth = read('js/auth.js');
  assert.match(main, /Copiar imagem/);
  assert.match(main, /ClipboardItem/);
  assert.match(auth, /abrirCalendarioEntregas/);
  assert.match(auth, /escolherMesEntregas/);
});

test('card tem helpers de desenho definidos', () => {
  const main = read('js/main.js');
  assert.match(main, /function roundRect\(/);
  assert.match(main, /function truncar\(/);
  assert.match(main, /function wrapText\(/);
});

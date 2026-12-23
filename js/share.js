/* ---------- COMPARTILHAMENTO WHATSAPP ---------- */
function linhaResultadoShare(r){ return `${r.totalMateriais.toLocaleString('pt-BR')} materiais arrecadados · ${r.mediaReal.toFixed(0)}% da meta`; }
function montarMensagemTop3(mes,ano,incluirMeta=false){
  const resultados = calcularResultadosMes(STATE.campanhaSelecionadaId, mes,ano);
  const top3 = resultados.filter(r=> r.pontuacao>0 || r.totalMateriais>0).slice(0,3);
  const medalhas = ['🥇 1º lugar','🥈 2º lugar','🥉 3º lugar'];
  const campanha=campanhaPorId(STATE.campanhaSelecionadaId);
  let msg = `♻️ *RANKING DA CAMPANHA*\n${campanha?campanha.nome:'Reciclar é Cuidar da Casa Comum'} · APAC de Imperatriz\n`;
  msg += `${nomeMes(mes)} de ${ano}\n\n🏆 *TOP 3*\n`;
  if(!top3.length) msg += '\nNenhum colaborador pontuou neste mês.\n';
  top3.forEach((r,i)=>{
    msg += `\n${medalhas[i]}: *${r.colaborador.nome}*\n${linhaResultadoShare(r)}\n`;
  });
  const atingiramMeta = resultados.filter(r=>r.metaAtingida).length;
  if(incluirMeta){
    const outrosMeta=resultados.filter(r=>r.metaAtingida && !top3.includes(r));
    if(outrosMeta.length){
      msg += `\n🏅 *TAMBÉM BATERAM A META*\n`;
      outrosMeta.forEach(r=>{ msg += `\n*${r.colaborador.nome}*\n${linhaResultadoShare(r)}\n`; });
    }
  }
  msg += `\n📊 ${atingiramMeta} de ${resultados.length} colaboradores atingiram a meta.\n`;
  msg += `\n🌱 Obrigado a todos que contribuíram!\n\nAcompanhe o ranking: ${linkPaginaPublicaRanking()}`;
  return msg;
}
function linkPaginaPublicaRanking(){
  return window.location.origin+window.location.pathname;
}
function montarMensagemCompleta(mes,ano){
  const resultados = calcularResultadosMes(STATE.campanhaSelecionadaId, mes,ano);
  const comPosicao = resultados.filter(r=>r.posicao);
  const campanha=campanhaPorId(STATE.campanhaSelecionadaId);
  let msg = `♻️ *RANKING COMPLETO*\n${campanha?campanha.nome:'Reciclar é Cuidar da Casa Comum'} · APAC de Imperatriz\n${nomeMes(mes)} de ${ano}\n`;
  if(comPosicao.length){
    msg+='\n';
    comPosicao.forEach(r=>{ msg += `${r.posicao}º · *${r.colaborador.nome}* — ${linhaResultadoShare(r)}\n`; });
  } else {
    msg+='\nNenhum colaborador pontuou neste mês.\n';
  }
  msg += `\n🌱 Cuidar da casa comum é responsabilidade de todos!\n\nAcompanhe o ranking: ${linkPaginaPublicaRanking()}`;
  return msg;
}
function montarMensagemMeta(mes,ano){
  const resultados = calcularResultadosMes(STATE.campanhaSelecionadaId, mes,ano);
  const bateram = resultados.filter(r=>r.metaAtingida);
  const campanha=campanhaPorId(STATE.campanhaSelecionadaId);
  let msg = `♻️ *BATERAM A META*\n${campanha?campanha.nome:'Reciclar é Cuidar da Casa Comum'} · APAC de Imperatriz\n${nomeMes(mes)} de ${ano}\n`;
  if(bateram.length){
    msg+='\n';
    bateram.forEach(r=>{ msg += `🏅 *${r.colaborador.nome}* — ${linhaResultadoShare(r)}\n`; });
  } else {
    msg+='\nNinguém bateu a meta neste mês ainda.\n';
  }
  msg += `\n📊 ${bateram.length} de ${resultados.length} colaboradores atingiram a meta.\n\n🌱 Parabéns a todos que contribuíram!\n\nAcompanhe o ranking: ${linkPaginaPublicaRanking()}`;
  return msg;
}
function abrirCompartilhamentoRanking(mes,ano){
  if(!exigirAdmin()) return;
  abrirPreviaCompartilhamento('top3',mes,ano);
}
function abrirPreviaCompartilhamento(formato,mes,ano,incluirMeta=false){
  const texto=formato==='completo' ? montarMensagemCompleta(mes,ano) : formato==='meta' ? montarMensagemMeta(mes,ano) : montarMensagemTop3(mes,ano,incluirMeta);
  abrirModal(`
    <div class="modal-head"><h3>Compartilhar ranking</h3><button class="modal-close" onclick="fecharModal()">${icon('x')}</button></div>
    <div class="share-toggle" role="tablist" aria-label="Formato do compartilhamento">
      <button type="button" class="${formato==='top3'?'ativo':''}" onclick="abrirPreviaCompartilhamento('top3',${mes},${ano})">Resumo · Top 3</button>
      <button type="button" class="${formato==='completo'?'ativo':''}" onclick="abrirPreviaCompartilhamento('completo',${mes},${ano})">Completo</button>
      <button type="button" class="${formato==='meta'?'ativo':''}" onclick="abrirPreviaCompartilhamento('meta',${mes},${ano})">Bateram a meta</button>
      <button type="button" onclick="abrirOpcoesCardRanking(${mes},${ano})">Card imagem</button>
    </div>
    ${formato==='top3'?`<label class="share-meta-opcao"><input type="checkbox" ${incluirMeta?'checked':''} onchange="abrirPreviaCompartilhamento('top3',${mes},${ano},this.checked)"> Mostrar também quem bateu a meta</label>`:''}
    <textarea id="textoCompartilhar" class="share-preview" rows="10">${escapeHtml(texto)}</textarea>
    <p class="small-note" style="margin-top:8px;">Revise o texto. O WhatsApp será aberto para você escolher a conversa e confirmar o envio.</p>
    <div class="modal-actions">
      <button class="btn btn-outline btn-block" onclick="copiarTextoCompartilhar()">Copiar texto</button>
      <button class="btn btn-outline btn-block" onclick="abrirOpcoesCardRanking(${mes},${ano})">Gerar card imagem</button>
      <button class="btn btn-primary btn-block" onclick="enviarParaWhatsapp()">Abrir no WhatsApp</button>
    </div>
  `, true);
}
function atualizarPreviaCompartilhamento(formato,mes,ano){
  const texto=document.getElementById('textoCompartilhar');
  if(texto) texto.value=formato==='completo' ? montarMensagemCompleta(mes,ano) : formato==='meta' ? montarMensagemMeta(mes,ano) : montarMensagemTop3(mes,ano);
}
function copiarTextoCompartilhar(){
  const campo=document.getElementById('textoCompartilhar');
  if(!campo) return;
  const texto=campo.value;
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(texto)
      .then(()=>alert('Texto copiado!'))
      .catch(()=>copiarTextoManualmente(campo));
    return;
  }
  copiarTextoManualmente(campo);
}
function copiarTextoManualmente(campo){
  campo.focus();
  campo.select();
  const copiado=document.execCommand('copy');
  alert(copiado?'Texto copiado!':'Não foi possível copiar automaticamente. Selecione o texto e copie manualmente.');
}
function enviarParaWhatsapp(){
  const campo=document.getElementById('textoCompartilhar');
  if(!campo) return;
  const link=document.createElement('a');
  link.href='https://wa.me/?text='+encodeURIComponent(campo.value);
  link.target='_blank';
  link.rel='noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  link.remove();
}
window.abrirCompartilhamentoRanking=abrirCompartilhamentoRanking;
window.atualizarPreviaCompartilhamento=atualizarPreviaCompartilhamento;
window.copiarTextoCompartilhar=copiarTextoCompartilhar; window.enviarParaWhatsapp=enviarParaWhatsapp;


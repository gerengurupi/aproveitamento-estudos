// Página do professor. O link (parecer.html#chave) chega por e-mail; a cada entrada, um código de 6 números vai para o mesmo e-mail.
// Usa area.js, processo.js, word.js e pacote.js.
var P = null, CHAVE = '';

function comecar() {
  CHAVE = (location.hash.match(/^#([0-9a-f]{32})$/) || [])[1] || ''; P = null; retomar('ae_parecer_' + CHAVE);
  if (!CHAVE) return mostrar(h('div', { class: 'fechado' }, [h('h1', { style: 'font-size:1.6rem;margin-bottom:10px', text: 'Abra pelo link do seu e-mail' }), h('p', { text: 'Cada professor recebe um link pessoal no e-mail institucional. Abra a mensagem e toque no link inteiro.' }), h('p', { text: 'Não achou? Peça à coordenação do curso para enviar de novo.' })]));
  if (TOKEN) return carregar();
  telaEntrada();
}

/* ---------- entrada: o código por e-mail ---------- */
function telaDoCodigo(titulo, nos, rotulo, enviar, pe, erro) {
  var aviso = novoRecado(), b = h('button', { type: 'submit', class: 'btn cheio', text: rotulo }), falhou = function (e) { recado(aviso, 'ruim', motivo(e)); b.disabled = false; };
  mostrar(h('form', { class: 'parte entrada', onsubmit: function (ev) { ev.preventDefault(); b.disabled = true; recado(aviso, ''); Promise.resolve().then(enviar).catch(falhou); } }, [h('h1', { text: titulo })].concat(nos, aviso, b, pe || [])));
  if (erro) recado(aviso, 'ruim', erro);
}
function pedirCodigo() { return api('pedirCodigo', { chave: CHAVE }, 40).then(function (r) { if (!r.ok) throw new Error(r.erro); digitarCodigo(r.para); }); }
function telaEntrada(erro) {
  telaDoCodigo('Parecer do professor', [h('p', { style: 'margin:12px 0 0', text: 'Para confirmar que é você, o site manda um código de 6 números para o seu e-mail institucional.' })], 'Receber o código', pedirCodigo, null, erro);
}
function digitarCodigo(para) {
  var i = h('input', { id: 'c-codigo', type: 'text', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 8, class: 'codigo' }), outro = novoRecado();
  telaDoCodigo('Digite o código', [h('p', { style: 'margin:12px 0 0', text: 'Mandamos para ' + para + '. Ele vale por 10 minutos. Se não chegar, olhe também no spam.' }), h('div', { class: 'campo' }, [h('label', { 'for': 'c-codigo', text: 'Código de 6 números' }), i])], 'Entrar', function () {
    if (soDigitos(i.value).length !== 6) throw new Error('O código tem 6 números.');
    return api('entrarProfessor', { chave: CHAVE, codigo: i.value }, 40).then(function (r) { if (!r.ok) throw new Error(r.erro); lembrar(r.token); return carregar(); });
  }, [h('p', { class: 'pe' }, [botao('Mandar outro código', 'link', pedirCodigo, outro)]), outro]);
  i.focus();
}
function carregar() {
  mostrar(h('div', { class: 'carrega', text: 'Carregando os seus pedidos…' }));
  return chamar('meusPareceres').then(function (r) { P = r; pintar(); }, function (e) {
    if (TOKEN) mostrar(h('div', { class: 'fechado' }, [h('h2', { text: 'Os pedidos não carregaram' }), h('p', { text: motivo(e) }), h('button', { class: 'btn', text: 'Tentar de novo', onclick: function () { carregar(); } })]));
  });
}

/* ---------- os pedidos deste professor ---------- */
function respondido(o) { return o.parecer && o.parecer.respondido; }
function pintar(recem) {
  var falta = P.itens.filter(function (o) { return !respondido(o); }).sort(function (a, b) { return b.recurso - a.recurso; }), feitos = P.itens.filter(respondido), rec = falta.some(function (o) { return o.recurso; });
  mostrar([h('div', { class: 'cabeca' }, [h('div', {}, [h('h1', { text: 'Olá, ' + P.nome }), h('p', { class: 'sub', text: falta.length ? 'Falta o seu parecer em ' + plural(falta.length, 'pedido', 'pedidos') + '. ' + (rec ? 'A decisão dos recursos sai em ' + CFG.decisaoRecursos : (agora() >= dataMs(CFG.pareceresFim) + 864e5 ? 'O prazo era ' + CFG.pareceresFim + ': responda o quanto antes' : 'Responda até ' + CFG.pareceresFim) + '. O resultado preliminar sai em ' + CFG.resultadoPreliminar) + '.' : '' })]),
    h('div', { class: 'cabeca-acoes' }, [h('button', { class: 'btn sec', text: 'Sair', onclick: function () { lembrar(''); telaEntrada(); } })])]),
    recem ? h('div', { class: 'recado bom', role: 'status', id: 'recem' }, [h('p', { text: 'Parecer registrado: ' + recem.nome + ', ' + recem.parecer.resultado + '.' })]) : null,
    P.encerrado ? h('p', { class: 'alerta', text: 'O resultado final já saiu, e os pareceres estão encerrados.' }) : null,
    falta.length ? null : h('div', { class: 'parte' }, [h('h2', { text: feitos.length ? 'Você respondeu a todos os pedidos' : 'Nenhum pedido com você' }), h('p', { style: 'margin:8px 0 0', text: feitos.length ? 'Uma cópia foi para o seu e-mail. Agora a coordenação confere e confirma. Não precisa fazer mais nada.' : 'A coordenação pode ter indicado outra pessoa.' })])]
    .concat(falta.map(cartao), feitos.length ? h('h2', { class: 'curso', text: 'Já respondidos' }) : null, feitos.map(cartao)));
}
function fatos(l) { return h('dl', { class: 'fatos' }, l.filter(function (x) { return x && x[1]; }).map(function (x) { return h('div', {}, [h('dt', { text: x[0] }), h('dd', {}, [x[1]])]); })); }
/** O telefone do estudante, com o atalho para o WhatsApp. Só aparece no exame. */
function telefone(t) {
  var d = soDigitos(t); if (!d) return '';
  return h('span', {}, [h('a', { href: 'tel:' + d, text: t }), d.length === 10 || d.length === 11 ? ' ou ' : '', d.length === 10 || d.length === 11 ? h('a', { href: 'https://wa.me/55' + d, target: '_blank', rel: 'noopener noreferrer', text: 'abrir no WhatsApp' }) : null]);
}
function detalhes(o) {
  if (o.recurso) { var de = o.pedidoOriginal || {}, x = de.parecer || {}; return [['Fundamentação', o.fundamentacao], ['Primeiro parecer', x.respondido ? x.resultado + (x.nota ? ', nota ' + x.nota : '') + (x.observacao ? '. ' + x.observacao : '') + ' (' + x.professor + ')' : ''], ['Tipo de pedido', TIPOS[o.tipo]]].concat(de.id ? detalhes(de) : []); }
  return o.tipo === 'aproveitamento' ? [['Onde cursou', o.instituicao + ', ' + o.cursoOrigem]].concat(o.disciplinas.map(function (d, i) { return ['Disciplina ' + (i + 1), d.nome + ', nota ' + d.nota + ', ' + d.ch + ' h']; }), [['Carga horária', cargaHoraria(o)]]) :
    [['Telefone', telefone(o.telefone)], ['E-mail', o.email], ['Justificativa', o.justificativa]];
}
var SUGESTOES = { aproveitamento: ['A ementa não foi enviada.', 'O conteúdo não chega a 75% do componente.', 'A carga horária não chega a 75% do componente.'], proficiencia: ['Não compareceu ao exame.', 'O documento enviado não comprova o conhecimento.'], recurso: [] };
var OPCOES = { aproveitamento: ['O componente é aproveitado.', 'O estudante precisa cursar o componente.'], proficiencia: ['Nota 60 ou mais.', 'Nota abaixo de 60 ou não compareceu.'], recurso: ['O recurso é aceito e o pedido fica deferido.', 'Continua o primeiro resultado.'] };
function cartao(o) {
  var aviso = novoRecado(), x = o.parecer || {}, tipo = o.recurso ? 'recurso' : o.tipo;
  return h('article', { class: 'parte parecer', 'data-id': o.id }, [h('p', { class: 'marcas' }, [h('span', { class: 'selo ' + tipo, text: o.recurso ? 'Recurso' : TIPOS[o.tipo] })]), h('h2', { text: o.componente }), h('p', { class: 'sub', text: o.nome + ', matrícula ' + o.matricula + '. ' + o.curso + (o.periodo ? ', ' + o.periodo : '') + '.' }),
    tipo === 'proficiencia' && !x.respondido && !P.encerrado ? h('p', { class: 'alerta', text: 'A coordenação do curso marca o horário com o estudante. Combine com ela o dia e a hora. Período dos exames: ' + CFG.examesInicio + ' a ' + CFG.examesFim + ', no Campus Gurupi.' }) : null,
    fatos(detalhes(o)), h('div', { class: 'baixar' }, [botao('Baixar os documentos (PDF)', 'sec', function () { return documentos(o, aviso); }, aviso), o.recurso && o.pedidoOriginal ? botao('Baixar o pedido original (PDF)', 'sec', function () { return documentos(o.pedidoOriginal, aviso); }, aviso) : null]), aviso,
    x.respondido ? h('div', { class: 'resposta fim' }, [h('b', { class: x.resultado === 'Deferido' ? 'sim' : 'nao', text: x.resultado + (x.nota ? ', nota ' + x.nota : '') }), x.observacao ? h('p', { text: x.observacao }) : null, h('p', { class: 'sub', text: 'Registrado em ' + x.respondido + '. ' + (x.confirmado ? 'A coordenação já confirmou.' : 'Para mudar, fale com a Gerência de Ensino: ' + CFG.contato + '.') })]) : P.encerrado ? null : resposta(o, tipo)]);
}
async function documentos(o, aviso) {
  recado(aviso, '', 'Buscando os documentos…');
  var u = await pdfDosItens(pegarPdfLib, [o], buscarArquivos);
  baixar(u.bytes, nomeDoArquivo(o.nome + ' - ' + o.componente) + '.pdf', 'application/pdf');
  recado(aviso, u.faltaram.length ? 'ruim' : 'bom', u.faltaram.length ? 'O PDF foi baixado sem estes arquivos, que têm senha ou defeito: ' + u.faltaram.join(', ') + '. Peça os originais à coordenação.' : 'PDF baixado (' + mega(u.bytes.length) + ').');
}
/** Os campos do parecer. A nota só existe no exame. */
function resposta(o, tipo) {
  var exame = tipo === 'proficiencia', aviso = novoRecado(), campos = {}, campo = function (k, nos) { var f = h('p', { class: 'falha', hidden: true, role: 'alert' }), el = h(k === 'resultado' ? 'fieldset' : 'div', { class: 'campo' }, nos.concat(f)); campos[k] = function (m) { el.classList.toggle('ruim', !!m); f.hidden = !m; f.textContent = m || ''; }; return el; };
  var opcoes = ['Deferido', 'Indeferido'].map(function (v, i) { var r = h('input', { type: 'radio', name: 'r-' + o.id, value: v }); r.onchange = function () { campos.resultado(''); }; return { r: r, el: h('label', { class: 'cartao-op' }, [r, h('span', {}, [h('b', { text: v }), h('span', { text: OPCOES[tipo][i] })])]) }; });
  var nota = h('input', { type: 'text', id: 'n-' + o.id, inputmode: 'decimal', maxlength: 5, autocomplete: 'off', class: 'nota' }), ob = h('textarea', { id: 'o-' + o.id, maxlength: 600 });
  return h('div', { class: 'responder' }, [h('h3', { text: 'Seu parecer' }), campo('resultado', [h('div', { class: 'dupla' }, opcoes.map(function (x) { return x.el; }))]),
    exame ? campo('nota', [h('label', { 'for': nota.id, text: 'Nota do exame' }), h('p', { class: 'dica', text: 'De 0 a 100. A mínima é 60. Ela sai no resultado publicado. Em branco se o estudante não fez o exame.' }), nota]) : null,
    campo('observacao', [h('label', { 'for': ob.id, text: 'Observação' }), h('p', { class: 'dica', text: (exame ? 'Obrigatória se não houver nota.' : 'Obrigatória se for indeferido.') + ' Ela sai no resultado publicado: não escreva dados pessoais.' + (o.recurso && o.tipo === 'proficiencia' ? ' Se a nota do exame mudou, escreva a nova aqui.' : '') }),
      SUGESTOES[tipo].length ? h('div', { class: 'sugestoes' }, SUGESTOES[tipo].map(function (s) { return h('button', { type: 'button', text: s, onclick: function () { if (ob.value.indexOf(s) < 0) ob.value = limpa(ob.value + ' ' + s); campos.observacao(''); } }); })) : null, ob]),
    h('div', { class: 'baixar' }, [botao('Registrar o parecer', '', function () {
      var d = { resultado: (opcoes.filter(function (x) { return x.r.checked; })[0] || { r: {} }).r.value || '', nota: exame ? nota.value : '', observacao: ob.value }, marcar = function (e) { Object.keys(campos).forEach(function (k) { campos[k](e[k]); }); }, e = errosParecer(d, exame);
      marcar(e); if (Object.keys(e).length) throw new Error('Confira os campos marcados.');
      if (!confirm('Registrar "' + d.resultado + '"' + (limpa(d.nota) ? ', nota ' + limpa(d.nota).replace('.', ',') + ' de 100,' : '') + ' para ' + o.nome + ', em ' + o.componente + '? Depois, só a Gerência de Ensino pode reabrir.')) return;
      return chamar('darParecer', Object.assign({ id: o.id }, d)).then(function (r) { o.parecer = r.parecer; pintar(o); document.getElementById('recem').scrollIntoView({ block: 'center' }); }, function (er) { marcar(er.erros || {}); throw er; });
    }, aviso)]), aviso]);
}

window.onhashchange = function () { if (CFG) comecar(); };
iniciar(comecar);

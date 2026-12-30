// Área da Gerência e das coordenações: pedidos e pareceres dos professores. Só para a Gerência: resultado em Word para o SEI, estudantes, coordenações e datas.
// Usa area.js, processo.js, word.js e pacote.js.
var P = null, ABA = 'pedidos', FILTRO = { curso: '', tipo: '', busca: '' };
retomar('ae_area');

/* ---------- entrada (como no site do TCC) ---------- */
function senhaEm(id, rotulo, dica, auto) { return { el: h('div', { class: 'campo' }, [h('label', { 'for': id, text: rotulo }), dica ? h('p', { class: 'dica', text: dica }) : null, h('input', { id: id, type: 'password', autocomplete: auto || 'current-password' })]), valor: function () { return document.getElementById(id).value; } }; }
function formulario(titulo, texto, campos, botaoTexto, enviar, pe, erro) {
  var aviso = novoRecado(), b = h('button', { type: 'submit', class: 'btn cheio', text: botaoTexto });
  mostrar(h('form', { class: 'parte entrada', onsubmit: function (ev) {
    ev.preventDefault(); b.disabled = true; recado(aviso, '');
    Promise.resolve().then(enviar).then(function (r) { if (!r.ok) throw new Error(r.erro); lembrar(r.token); return carregar(); }).catch(function (e) { recado(aviso, 'ruim', motivo(e)); b.disabled = false; });
  } }, [h('h1', { text: titulo }), texto ? h('p', { class: 'sub', style: 'margin-top:8px', text: texto }) : null].concat(campos).concat([aviso, b, pe])));
  if (erro) recado(aviso, 'ruim', erro);
  var i = document.querySelector('form input'); if (i) i.focus();
}
function telaEntrada(erro) {
  P = null;
  if (location.hash === '#gerencia') return telaGerencia(erro);
  var m = h('div', { class: 'campo' }, [h('label', { 'for': 'g-matricula', text: 'Matrícula' }), h('input', { id: 'g-matricula', type: 'text', autocomplete: 'username', maxlength: 30 })]), s = senhaEm('g-senha', 'Senha');
  formulario('Área da coordenação', 'No primeiro acesso, use a senha provisória que chegou no seu e-mail.', [m, s.el], 'Entrar', function () { return api('entrarCoordenacao', { matricula: document.getElementById('g-matricula').value, senha: s.valor() }, 40); },
    h('p', { class: 'pe' }, [h('a', { href: '#gerencia', text: 'Sou da Gerência de Ensino' })]), erro);
}
function telaGerencia(erro) {
  mostrar(h('div', { class: 'carrega', text: 'Carregando…' }));
  api('temSenha', {}, 40).then(function (t) {
    var s = senhaEm('g-senha', t.tem ? 'Senha' : 'Crie a senha', t.tem ? null : 'Pelo menos 8 caracteres.', t.tem ? null : 'new-password');
    formulario('Gerência de Ensino', t.tem ? 'Esqueceu? Na planilha dos pedidos, abra o menu Aproveitamento e escolha "Esqueci a senha da Gerência".' : 'Primeiro acesso: a senha criada aqui passa a valer para a Gerência.', [s.el], t.tem ? 'Entrar' : 'Criar senha e entrar',
      function () { return api(t.tem ? 'entrar' : 'criarSenha', { senha: s.valor() }, 40); }, h('p', { class: 'pe' }, [h('a', { href: '#', text: 'Sou coordenador(a) de curso' })]), erro);
  }).catch(function (e) { mostrar(h('div', { class: 'fechado' }, [h('h2', { text: 'A página não carregou' }), h('p', { text: motivo(e) }), h('button', { class: 'btn', text: 'Tentar de novo', onclick: function () { telaGerencia(); } })])); });
}
function telaNovaSenha(nome) {
  var a = senhaEm('g-nova', 'Senha nova', 'Pelo menos 8 caracteres.', 'new-password'), b = senhaEm('g-repete', 'Repita a senha nova', null, 'new-password');
  formulario('Crie a sua senha', (nome ? 'Olá, ' + nome + '. ' : '') + 'Este é o seu primeiro acesso.', [a.el, b.el], 'Salvar e entrar', function () {
    if (a.valor() !== b.valor()) throw new Error('As duas senhas estão diferentes.');
    return api('trocarSenha', { token: TOKEN, nova: a.valor() }, 40);
  }, h('p', { class: 'pe' }, [h('a', { href: '#', text: 'Sair', onclick: function (ev) { ev.preventDefault(); sair(); } })]));
}
function sair() { lembrar(''); FILTRO = { curso: '', tipo: '', busca: '' }; ABA = 'pedidos'; telaEntrada(); }

function carregar() {
  if (!TOKEN) { telaEntrada(); return Promise.resolve(); }
  mostrar(h('div', { class: 'carrega', text: 'Carregando os pedidos…' }));
  return chamar('painel').then(function (r) { if (r.trocar) return telaNovaSenha(r.nome); var nova = !P; P = r; usarDatas(r); faixa(); if (nova && !r.gestor && r.podeIndicar && r.podeIndicar.pedidos && r.pedidos.length) ABA = 'pareceres'; pintar(); }, function (e) {
    if (TOKEN) mostrar(h('div', { class: 'fechado' }, [h('h2', { text: 'Os pedidos não carregaram' }), h('p', { text: motivo(e) }), h('button', { class: 'btn', text: 'Tentar de novo', onclick: function () { carregar(); } })]));
  });
}
function pintar() {
  var abas = [['pedidos', 'Pedidos'], ['pareceres', 'Pareceres']].concat(P.gestor ? [['estudantes', 'Estudantes'], ['coordenacoes', 'Coordenações'], ['datas', 'Datas']] : []);
  mostrar([h('div', { class: 'cabeca' }, [h('div', {}, [h('h1', { text: P.gestor ? 'Gerência de Ensino' : P.cursos.join(' e ') }), h('p', { class: 'sub', text: (P.gestor ? '' : P.nome ? P.nome + '. ' : '') + 'Atualizado em ' + P.atualizado + '.' })]),
    h('div', { class: 'cabeca-acoes' }, [h('button', { class: 'btn sec', text: 'Atualizar', onclick: function () { carregar(); } }), h('button', { class: 'btn sec', text: 'Sair', onclick: sair })])]),
    h('nav', { class: 'abas' }, abas.map(function (a) { return h('button', { type: 'button', 'aria-current': a[0] === ABA ? 'page' : null, text: a[1], onclick: function () { ABA = a[0]; pintar(); } }); }))]
    .concat(ABA === 'pareceres' ? abaPareceres() : ABA === 'estudantes' ? abaEstudantes() : ABA === 'coordenacoes' ? abaCoordenacoes() : ABA === 'datas' ? abaDatas() : abaPedidos()));
}

/* ---------- pedidos de teste (só a Gerência, antes de as inscrições abrirem) ---------- */
function blocoTestes() {
  var aviso = novoRecado();
  return h('section', { class: 'parte testes' }, [h('h2', { text: 'Pedidos de teste' }), h('p', { style: 'margin:8px 0 0', text: 'As inscrições abrem em ' + dataHora(CFG.requerimentoInicio) + '. O que chegou antes disso é teste: apague antes dessa data. A lista de estudantes, as coordenações e as senhas continuam.' }),
    h('div', { class: 'baixar' }, [botao('Apagar os pedidos de teste', '', function () {
      if (!confirm('Apagar todos os pedidos e recursos de teste? Os documentos vão para a lixeira do Drive.')) return;
      return chamar('apagarTestes', {}, 120).then(carregar).then(function () { var r = novoRecado(); recado(r, 'bom', 'Pedidos de teste apagados.'); document.querySelector('.abas').after(r); });
    }, aviso)]), aviso]);
}

/** As datas foram mudadas para testar: apaga tudo e volta às do edital. O servidor só deixa antes da abertura do edital. */
function blocoRecomecar() {
  var aviso = novoRecado(), n = P.pedidos.length + P.recursos.length;
  return h('section', { class: 'parte testes recomecar' }, [h('h2', { text: 'Mudou as datas para testar?' }), h('p', { style: 'margin:8px 0 0', text: 'Este botão apaga todos os pedidos, recursos e pareceres e volta às datas do edital: as inscrições abrem em ' + dataHora(P.podeRecomecar) + '. A lista de estudantes, as coordenações e as senhas continuam. Se já chegou pedido de verdade, não use.' }),
    h('div', { class: 'baixar' }, [botao('Apagar tudo e voltar as datas', '', function () {
      var r = prompt((n ? 'Isto apaga ' + plural(P.pedidos.length, 'pedido', 'pedidos') + ' e ' + plural(P.recursos.length, 'recurso', 'recursos') + '. ' : '') + 'Para confirmar, digite APAGAR:'); if (r === null) return;
      if (semAcento(r) !== 'apagar') throw new Error('Nada foi apagado. Para confirmar, digite APAGAR.');
      return chamar('recomecar', {}, 120).then(carregar).then(function () { var x = novoRecado(); recado(x, 'bom', 'Tudo apagado. As datas do edital voltaram: as inscrições abrem em ' + dataHora(CFG.requerimentoInicio) + '.'); document.querySelector('.abas').after(x); });
    }, aviso)]), aviso]);
}

/* ---------- o que vai para o SEI (só a Gerência) ---------- */
/** O Word com todos os cursos. Busca a lista de novo, para não faltar quem enviou com a página aberta. */
async function baixarResultado(k, aviso) {
  recado(aviso, '', 'Buscando a lista…');
  var r = await chamar('painel'), c = contaDoResultado(r.pedidos, r.recursos, k);
  baixar(await resultadoDocx(await lib('jszip.min.js', 'JSZip'), r.cursos, porEstudante(r.pedidos, r.recursos), k, CFG), RESULTADO[k].titulo + ' ' + CFG.semestre.replace('/', '.') + '.docx', TIPO_WORD);
  recado(aviso, c.falta ? 'ruim' : 'bom', ['Baixado. Abra no Word, copie tudo e cole no SEI.', c.falta ? plural(c.falta, 'linha saiu', 'linhas saíram') + ' em branco, porque o parecer ainda não foi confirmado.' : 'Todos os resultados estão preenchidos.', CFG.edital ? '' : 'O número do edital está em branco: complete antes de publicar.'].filter(Boolean));
}
/** O comprovante para o processo: quem deu cada parecer, quando, e quem confirmou. */
async function baixarPareceres(aviso) {
  recado(aviso, '', 'Buscando a lista…');
  var r = await chamar('painel'), l = r.pedidos.map(function (p) { return Object.assign({ recurso: false }, p); }).concat(r.recursos.map(function (p) { return Object.assign({ recurso: true }, p); })).filter(function (x) { return x.parecer && x.parecer.respondido; });
  if (!l.length) throw new Error('Nenhum professor respondeu ainda.');
  l.sort(function (a, b) { return r.cursos.indexOf(a.curso) - r.cursos.indexOf(b.curso) || a.nome.localeCompare(b.nome, 'pt-BR'); });
  var brasao = await fetch('brasao.jpg').then(function (x) { return x.ok ? x.arrayBuffer() : null; }).then(function (b) { return b && new Uint8Array(b); }, function () { return null; });
  baixar(await montarProcesso(await pegarPdfLib(), folhaDosPareceres(l, CFG, r.atualizado), [], brasao), nomeDoArquivo('Pareceres dos professores ' + CFG.semestre.replace('/', '.') + (r.cursos.length === 1 ? ' - ' + r.cursos[0] : '')) + '.pdf', 'application/pdf');
  recado(aviso, 'bom', 'PDF baixado, com ' + plural(l.length, 'parecer', 'pareceres') + '.');
}
async function baixarPdfs(curso, k, aviso) {
  recado(aviso, '', 'Buscando a lista…');
  var Z = await lib('jszip.min.js', 'JSZip'), r = await chamar('painel'), es = porEstudante(r.pedidos, r.recursos).filter(function (e) { return e.curso === curso && e[k].length; });
  var p = await montarPacote(pegarPdfLib, es, k, buscarArquivos, function (i, n, nome) { recado(aviso, '', 'Montando o PDF ' + i + ' de ' + n + ': ' + nome + '. Não feche esta página.'); });
  var z = new Z(); p.arquivos.forEach(function (a) { z.file(a.nome, a.bytes); });
  baixar(await z.generateAsync({ type: 'blob' }), nomeDoArquivo((k === 'recursos' ? 'Recursos ' : 'PDFs dos estudantes ') + CFG.semestre.replace('/', '.') + ' - ' + curso) + '.zip', 'application/zip');
  var maior = Math.max.apply(null, p.arquivos.map(function (a) { return a.bytes.length; })), t = ['Pronto: ' + plural(es.length, 'PDF de estudante', 'PDFs de estudantes') + '.' + (maior > 1048576 ? ' O maior PDF tem ' + mega(maior) + '.' : '')];
  if (p.faltaram.length) recado(aviso, 'ruim', t.concat('Estes arquivos têm senha ou defeito e ficaram fora do PDF. Abra os originais na pasta do curso, no Drive:', p.faltaram)); else recado(aviso, 'bom', t);
}
function blocoProcessos() {
  var es = porEstudante(P.pedidos, P.recursos), aberto = function (ini, fim) { return janela(CFG[ini], CFG[fim], agora()) === 'aberta'; };
  var linha = function (dados, titulo, texto, botoes, aviso) { return h('li', dados, [h('span', { class: 'oque' }, [h('b', { text: titulo }), h('span', { text: texto })]), h('span', { class: 'acao' }, botoes), aviso]); };
  var documento = function (k, texto, rotulo) { var aviso = novoRecado(), c = contaDoResultado(P.pedidos, P.recursos, k); return linha({ 'data-documento': k }, RESULTADO[k].titulo, texto + ' ' + (c.falta ? 'Confirmados: ' + (c.total - c.falta) + ' de ' + c.total + '. O resto sai em branco.' : 'Tudo confirmado.'), [botao(rotulo, '', function () { return baixarResultado(k, aviso); }, aviso)], aviso); }, avisoPdf = novoRecado();
  return h('section', { class: 'parte processos' }, [h('h2', { text: 'Para levar ao SEI' }), h('p', { style: 'margin:8px 0 0', text: 'O resultado sai pronto em Word, com todos os cursos, já com o que os professores responderam e as coordenações confirmaram.' }),
    aberto('requerimentoInicio', 'requerimentoFim') ? h('p', { class: 'alerta', text: 'O prazo vai até ' + dataHora(CFG.requerimentoFim) + '. Baixe depois, para não faltar ninguém.' }) : aberto('recursoInicio', 'recursoFim') ? h('p', { class: 'alerta', text: 'O prazo do recurso vai até ' + dataHora(CFG.recursoFim) + '. Baixe os recursos depois.' }) : null,
    h('ul', { class: 'itens' }, [documento('pedidos', 'Uma tabela por curso.', 'Baixar o resultado (Word)'), P.recursos.length ? documento('recursos', 'Só os pedidos com recurso.', 'Baixar a decisão (Word)') : null, documento('final', janela(CFG.recursoInicio, CFG.recursoFim, agora()) === 'encerrada' ? 'O preliminar, com o que mudou nos recursos.' : 'O preliminar, com o que mudar nos recursos. Baixe depois do recurso, que fecha em ' + dataHora(CFG.recursoFim) + '.', 'Baixar o resultado final (Word)'),
      linha({ 'data-documento': 'pareceres' }, 'Pareceres dos professores', 'Quem respondeu, quando, e quem confirmou. É o comprovante para o processo.', [botao('Baixar os pareceres (PDF)', 'sec', function () { return baixarPareceres(avisoPdf); }, avisoPdf)], avisoPdf)].filter(Boolean)),
    h('details', { class: 'como' }, [h('summary', { text: 'PDFs dos estudantes, por curso' }), h('p', { class: 'sub', style: 'margin:8px 0 0', text: 'Os professores já abrem os documentos pelo link. Baixe se quiser guardar no processo.' }), h('ul', { class: 'itens' }, P.cursos.map(function (c) {
      var d = es.filter(function (e) { return e.curso === c; }), aviso = novoRecado(), soma = function (k) { return d.reduce(function (s, e) { return s + e[k].length; }, 0); }, np = soma('pedidos'), nr = soma('recursos'); if (!np && !nr) return null;
      return linha({ 'data-curso': c }, c, plural(d.length, 'estudante', 'estudantes') + ', ' + plural(np, 'pedido', 'pedidos') + (nr ? ' e ' + plural(nr, 'recurso', 'recursos') : ''),
        [np ? botao('Baixar os PDFs', 'sec', function () { return baixarPdfs(c, 'pedidos', aviso); }, aviso) : null, nr ? botao('Baixar os recursos', 'sec', function () { return baixarPdfs(c, 'recursos', aviso); }, aviso) : null], aviso);
    }).filter(Boolean))]),
    h('details', { class: 'como' }, [h('summary', { text: 'Passo a passo no SEI' }), h('ol', {}, ['A qualquer momento, cada coordenação indica os professores na aba Pareceres. O site manda o link a cada um.', 'O professor responde pelo link e a coordenação confirma.', 'Com tudo confirmado, baixe o resultado preliminar em Word e os pareceres em PDF.', 'No SEI, crie o documento do resultado, copie tudo do Word e cole. Confira o número do edital.', 'Inclua o PDF dos pareceres como documento externo, com acesso restrito: ele tem dados pessoais.', 'A Direção-Geral assina e o resultado é publicado.', 'Depois do prazo do recurso, faça o mesmo com a decisão dos recursos e o resultado final.'].map(function (t) { return h('li', { text: t }); }))])]);
}

/* ---------- pedidos ---------- */
/** O filtro escolhe os estudantes; de cada um aparecem todos os pedidos, para o Word e o PDF nunca saírem pela metade. */
function filtrados() {
  var b = semAcento(FILTRO.busca), serve = function (o) { return (!FILTRO.curso || o.curso === FILTRO.curso) && (!FILTRO.tipo || o.tipo === FILTRO.tipo) && (!b || semAcento(o.nome + ' ' + o.matricula + ' ' + o.componente).indexOf(b) >= 0); };
  var es = porEstudante(P.pedidos, P.recursos).filter(function (e) { return e.pedidos.concat(e.recursos).some(serve); }), soma = function (k) { return es.reduce(function (l, e) { return l.concat(e[k]); }, []); };
  return { es: es, pedidos: soma('pedidos'), recursos: soma('recursos') };
}
function lista(id, rotulo, opcoes, valor, mudar) {
  var s = h('select', { id: id }, opcoes.map(function (o) { return h('option', { value: o[0], text: o[1] }); })); s.value = valor; s.onchange = function () { mudar(s.value); };
  return h('div', { class: 'campo' }, [h('label', { 'for': id, text: rotulo }), s]);
}
function abaPedidos() {
  var corpo = h('div'), aviso = novoRecado(), conta = h('p', { class: 'conta', role: 'status' });
  var busca = h('input', { id: 'f-busca', type: 'text', value: FILTRO.busca, autocomplete: 'off' }); busca.oninput = function () { FILTRO.busca = busca.value; refazer(); };
  function refazer() {
    var f = filtrados(), es = f.es; corpo.innerHTML = '';
    conta.textContent = !P.pedidos.length ? '' : es.length ? plural(es.length, 'estudante', 'estudantes') + ', ' + plural(f.pedidos.length, 'pedido', 'pedidos') + (f.recursos.length ? ' e ' + plural(f.recursos.length, 'recurso', 'recursos') : '') + '.' : 'Nada com este filtro.';
    P.cursos.forEach(function (c) {
      var l = es.filter(function (e) { return e.curso === c; }); if (!l.length) return;
      if (P.cursos.length > 1) corpo.appendChild(h('h2', { class: 'curso', text: c })); l.forEach(function (e) { corpo.appendChild(cartao(e)); });
    });
    if (!P.pedidos.length) corpo.appendChild(h('div', { class: 'parte' }, [h('h2', { text: 'Nenhum pedido ainda' }), h('p', { style: 'margin:8px 0 0', text: 'O requerimento fica aberto de ' + dataHora(CFG.requerimentoInicio) + ' até ' + dataHora(CFG.requerimentoFim) + '. Os pedidos aparecem aqui assim que chegam.' })]));
  }
  refazer();
  return [!(P.pedidos.length + P.recursos.length) ? null : P.soTestes ? blocoTestes() : P.podeRecomecar ? blocoRecomecar() : null, P.gestor && P.pedidos.length ? blocoProcessos() : null, P.pedidos.length ? h('section', { class: 'parte' }, [P.gestor ? h('h2', { style: 'margin-bottom:12px', text: 'Todos os pedidos' }) : h('p', { style: 'margin:0 0 14px', text: 'Aqui você consulta os pedidos. Os professores são indicados na aba Pareceres.' }),
    h('div', { class: 'filtros' }, [P.cursos.length > 1 ? lista('f-curso', 'Curso', [['', 'Todos os cursos']].concat(P.cursos.map(function (c) { return [c, c]; })), FILTRO.curso, function (v) { FILTRO.curso = v; refazer(); }) : null,
      lista('f-tipo', 'Tipo de pedido', [['', 'Os dois']].concat(Object.keys(TIPOS).map(function (t) { return [t, TIPOS[t]]; })), FILTRO.tipo, function (v) { FILTRO.tipo = v; refazer(); }), h('div', { class: 'campo' }, [h('label', { 'for': 'f-busca', text: 'Procurar' }), busca])]),
    h('div', { class: 'baixar' }, [botao('Baixar a planilha (Excel)', '', function () { return baixarPlanilha(filtrados()); }, aviso), botao('Word de cada estudante (.zip)', 'sec', function () { return baixarTodos(filtrados(), aviso); }, aviso)]), aviso, conta]) : null,
    corpo];
}
function cartao(e) {
  var aviso = novoRecado(), unico = e.pedidos.length + e.recursos.length === 1;
  return h('article', { class: 'parte estudante' }, [h('div', { class: 'quem' }, [h('h3', { text: e.nome }), h('p', { class: 'sub' }, ['Matrícula ' + e.matricula + (e.telefone ? ', telefone ' + e.telefone : '') + (e.email ? ', ' + e.email : '')])]),
    e.lista && e.lista !== 'Sim' ? h('p', { class: 'alerta', text: e.lista === 'Não' ? 'Esta matrícula não está na lista de estudantes. Confira no SUAP.' : e.lista.replace('Conferir: ', 'Confira no SUAP: ') + '.' }) : null,
    e.representante ? h('p', { class: 'sub', text: 'Pedido feito pelo representante legal: ' + e.representante + '.' }) : null,
    h('ul', { class: 'itens' }, e.pedidos.map(function (p) { return item(p, TIPOS[p.tipo], p.tipo, p.componente + (p.periodo ? ', ' + p.periodo : ''), unico, aviso, e); }).concat(e.recursos.map(function (r) { return item(r, 'Recurso', 'recurso', r.componente, unico, aviso, e); }))),
    h('div', { class: 'baixar' }, [botao('PDF do estudante', '', function () { return baixarPdf(e, e.pedidos.concat(e.recursos), aviso, ''); }, aviso),
      botao('Word do estudante', 'sec', function () { return lib('jszip.min.js', 'JSZip').then(function (z) { return fichaDocx(z, e, CFG); }).then(function (b) { baixar(b, nomeDoArquivo(e.nome + ' - ' + e.matricula) + '.docx', TIPO_WORD); recado(aviso, 'bom', 'Word baixado.'); }); }, aviso)]), aviso]);
}
function item(o, tipo, classe, texto, unico, aviso, e) {
  return h('li', {}, [h('span', { class: 'selo ' + classe, text: tipo }), h('span', { class: 'oque' }, [h('b', { text: texto }), h('span', { text: 'Enviado em ' + o.data + '. ' + (o.status || SITUACAO[situacao(o)][0]) + (o.parecer && o.parecer.respondido ? ': ' + o.parecer.resultado : '') + '.' })]), unico ? null : botao('Só este PDF', 'link', function () { return baixarPdf(e, [o], aviso, ' - ' + (classe === 'recurso' ? 'Recurso ' : '') + o.componente); }, aviso)]);
}
async function baixarPdf(e, itens, aviso, sufixo) {
  recado(aviso, '', 'Buscando os documentos…');
  var u = await pdfDosItens(pegarPdfLib, itens, buscarArquivos);
  baixar(u.bytes, nomeDoArquivo(e.nome + ' - ' + e.matricula + sufixo) + '.pdf', 'application/pdf');
  if (u.faltaram.length) recado(aviso, 'ruim', 'O PDF foi baixado sem estes arquivos, que têm senha ou defeito: ' + u.faltaram.join(', ') + '. Abra os originais na pasta do curso, no Drive.');
  else recado(aviso, 'bom', 'PDF baixado (' + mega(u.bytes.length) + ').');
}
async function baixarTodos(f, aviso) {
  var Z = await lib('jszip.min.js', 'JSZip'), z = new Z(), es = f.es, cursos = es.map(function (e) { return e.curso; }).filter(function (c, i, l) { return l.indexOf(c) === i; });
  if (!es.length) throw new Error('Nenhum pedido com este filtro.');
  for (var i = 0; i < es.length; i++) z.file((cursos.length > 1 ? nomeDoArquivo(es[i].curso) + '/' : '') + nomeDoArquivo(es[i].nome + ' - ' + es[i].matricula) + '.docx', await fichaDocx(Z, es[i], CFG));
  baixar(await z.generateAsync({ type: 'uint8array' }), nomeDoArquivo('Pedidos em Word ' + CFG.semestre.replace('/', '.') + (cursos.length === 1 ? ' - ' + cursos[0] : '')) + '.zip', 'application/zip');
  recado(aviso, 'bom', plural(es.length, 'arquivo Word', 'arquivos Word') + ' no .zip, um por estudante.');
}
/** Uma linha por pedido, pronta para filtrar, com o parecer no fim. */
function linhasDaPlanilha(f) {
  var rec = {}; f.recursos.forEach(function (r) { rec[r.pedido] = r; });
  var d = function (p, i, k) { return p.disciplinas[i] ? p.disciplinas[i][k] : ''; }, doParecer = function (o, nota) { var x = o.parecer || {}; return [x.professor || '', x.resultado || o.status].concat(nota ? [x.nota || ''] : [], x.observacao || '', SITUACAO[situacao(o)][0]); };
  return { Pedidos: [['Protocolo (matrícula)', 'Estudante', 'Curso', 'Tipo de pedido', 'Componente curricular', 'Ano/Período', 'Data e hora', 'Telefone', 'E-mail', 'Representante legal', 'Instituição', 'Sigla', 'Curso de origem', 'Disciplina 1', 'Nota 1', 'CH 1', 'Disciplina 2', 'Nota 2', 'CH 2', 'Justificativa', 'Na lista de estudantes', 'Recurso', 'Professor(a)', 'Resultado', 'Nota do exame', 'Observações', 'Situação do parecer']]
    .concat(f.pedidos.map(function (p) { return [p.matricula, p.nome, p.curso, TIPOS[p.tipo], p.componente, p.periodo, p.data, p.telefone, p.email, p.representante, p.instituicao, p.sigla, p.cursoOrigem, d(p, 0, 'nome'), d(p, 0, 'nota'), d(p, 0, 'ch'), d(p, 1, 'nome'), d(p, 1, 'nota'), d(p, 1, 'ch'), p.justificativa, p.lista, rec[p.id] ? 'Sim, em ' + rec[p.id].data : ''].concat(doParecer(p, true)); })),
    Recursos: [['Protocolo (matrícula)', 'Estudante', 'Curso', 'Tipo de pedido', 'Componente curricular', 'Data e hora', 'Fundamentação', 'Professor(a)', 'Decisão', 'Justificativa da decisão', 'Situação do parecer']].concat(f.recursos.map(function (r) { return [r.matricula, r.nome, r.curso, TIPOS[r.tipo], r.componente, r.data, r.fundamentacao].concat(doParecer(r)); })) };
}
function baixarPlanilha(f) {
  return lib('xlsx.full.min.js', 'XLSX').then(function (X) {
    var w = X.utils.book_new(), l = linhasDaPlanilha(f);
    Object.keys(l).forEach(function (nome) { if (nome === 'Recursos' && l[nome].length < 2) return; var s = X.utils.aoa_to_sheet(l[nome]); s['!cols'] = l[nome][0].map(function (_, i) { return { wch: Math.min(45, 2 + Math.max.apply(null, l[nome].map(function (x) { return String(x[i] || '').length; }))) }; }); s['!autofilter'] = { ref: s['!ref'] }; X.utils.book_append_sheet(w, s, nome); });
    baixar(X.write(w, { type: 'array', bookType: 'xlsx' }), nomeDoArquivo('Pedidos de aproveitamento e proficiência ' + CFG.semestre.replace('/', '.') + (FILTRO.curso || P.cursos.length === 1 ? ' - ' + (FILTRO.curso || P.cursos[0]) : '')) + '.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  });
}

/* ---------- pareceres: a coordenação indica o professor e confirma a resposta ---------- */
var SITUACAO = [['Sem professor', 'nada'], ['Resposta para confirmar', 'recurso'], ['Esperando o professor', 'proficiencia'], ['Parecer confirmado', '']];
function situacao(o) { var x = o.parecer; return !x || !x.email ? 0 : x.confirmado ? 3 : x.respondido ? 1 : 2; }
/** Os pedidos e recursos do filtro, juntos quando são do mesmo componente e do mesmo professor: a indicação vale para o grupo. */
function gruposDePareceres() {
  var r = {}, original = {}; P.pedidos.forEach(function (p) { original[p.id] = p.parecer; });
  [P.pedidos, P.recursos].forEach(function (l, rec) { l.forEach(function (o) {
    if (FILTRO.curso && o.curso !== FILTRO.curso) return;
    var x = o.parecer || {}, de = rec && !x.email && original[o.pedido] || {}, k = [rec, o.curso, o.tipo, o.componente, x.email || '', de.email || ''].join('|');
    (r[k] = r[k] || { recurso: !!rec, curso: o.curso, tipo: o.tipo, componente: o.componente, email: x.email || '', nome: x.professor || '', sugestao: de.email ? de : null, itens: [] }).itens.push(o);
  }); });
  // os recursos na frente (são o assunto do momento quando existem) e, em cada curso, primeiro o que pede uma ação
  return Object.keys(r).map(function (k) { return r[k]; }).sort(function (a, b) { var s = function (g) { return Math.min.apply(null, g.itens.map(situacao)); }; return b.recurso - a.recurso || P.cursos.indexOf(a.curso) - P.cursos.indexOf(b.curso) || s(a) - s(b) || a.componente.localeCompare(b.componente, 'pt-BR'); });
}
function contagem(l) { return SITUACAO.map(function (_, i) { return l.filter(function (o) { return situacao(o) === i; }).length; }); }
function abaPareceres() {
  if (!P.podeIndicar) return [h('section', { class: 'parte' }, [h('h2', { text: 'Falta atualizar o servidor' }), h('p', { style: 'margin:8px 0 0', text: 'O parecer pelo site começa a funcionar quando a Gerência de Ensino publicar a versão nova do servidor.' })])];
  var aviso = novoRecado(), gs = gruposDePareceres(), l = gs.reduce(function (s, g) { return s.concat(g.itens); }, []), n = contagem(l), conhecidos = {}, blocos = [], curso = '', fase = null;
  aviso.id = 'p-aviso'; P.pedidos.concat(P.recursos).forEach(function (o) { if (o.parecer && o.parecer.email) conhecidos[o.parecer.email] = o.parecer.professor; });
  /** Refaz a lista com o que o servidor tem agora e mostra o recado. */
  var refaz = function (classe, textos) { return chamar('painel').then(function (r) { P = r; pintar(); var a = document.getElementById('p-aviso'); recado(a, classe, textos); a.scrollIntoView({ block: 'center' }); }); };
  var enviados = function (r, nada) { return r.falhas.length ? refaz('ruim', ['O e-mail não saiu para: ' + r.falhas.join(', ') + '. Toque em "Lembrar" mais tarde: o site tenta de novo.']) : refaz('bom', r.enviados ? 'Pronto: ' + plural(r.enviados, 'professor recebeu', 'professores receberam') + ' o link por e-mail.' : nada); };
  var confirmar = function (ids) { return chamar('confirmarPareceres', { ids: ids }).then(function (r) { return refaz('bom', plural(r.confirmados, 'parecer confirmado', 'pareceres confirmados') + '.'); }); };
  gs.forEach(function (g, i) {
    if (g.recurso !== fase) { fase = g.recurso; curso = ''; if (P.recursos.length) blocos.push(h('h2', { class: 'curso', text: fase ? 'Recursos' : 'Pedidos' })); }
    if (P.cursos.length > 1 && g.curso !== curso) { curso = g.curso; blocos.push(h('h3', { class: 'curso', text: curso })); }
    blocos.push(blocoDoGrupo(g, i, conhecidos, confirmar, refaz));
  });
  var salvar = botao('Salvar e enviar os links', '', function () {
    var x = gs.filter(function (g) { return g.ler; }).map(function (g) { g.falha.hidden = true; return g.ler(); }).filter(function (v) { return v.nome || v.email; });
    if (!x.length) throw new Error('Escreva o nome e o e-mail de pelo menos um professor.');
    return chamar('indicarProfessores', { indicacoes: x }, 120).then(function (r) { return enviados(r, 'Salvo. Nenhum e-mail novo precisou sair.'); }, function (e) {
      gs.forEach(function (g) { var m = (e.erros || {})[g.itens[0].id]; if (m && g.falha) { g.falha.textContent = m; g.falha.hidden = false; } }); throw e;
    });
  }, aviso);
  var podem = l.filter(function (o) { return situacao(o) === 1; }).map(function (o) { return o.id; }), pode = P.podeIndicar.pedidos;
  return [h('section', { class: 'parte' }, [h('h2', { text: 'Pareceres dos professores' }), h('p', { style: 'margin:8px 0 0', text: 'Escreva o nome e o e-mail institucional do professor de cada componente e salve. O site manda o link para ele, que lê os documentos e responde. Depois, confirme: só o que está confirmado entra no resultado.' }),
    gs.some(function (g) { return !g.recurso && g.tipo === 'proficiencia'; }) ? h('p', { style: 'margin:8px 0 0', text: 'Exame de proficiência: entre em contato com o estudante para marcar o dia e a hora, e combine com o professor. O estudante também foi orientado a procurar a coordenação.' }) : null,
    pode ? null : h('p', { class: 'alerta', text: 'A indicação começa quando as inscrições abrirem: ' + dataHora(CFG.requerimentoInicio) + '.' }), pode && P.recursos.length && !P.podeIndicar.recursos ? h('p', { class: 'alerta', text: 'O professor dos recursos pode ser indicado a partir de ' + dataHora(CFG.recursoInicio) + '.' }) : null,
    pode && janela(CFG.requerimentoInicio, CFG.requerimentoFim, agora()) === 'aberta' ? h('p', { class: 'alerta', text: 'As inscrições vão até ' + dataHora(CFG.requerimentoFim) + ': ainda podem chegar pedidos. Se o estudante enviar um pedido de novo, ele volta para o mesmo professor.' }) : null,
    P.cursos.length > 1 ? h('div', { class: 'filtros', style: 'margin-top:14px' }, [lista('p-curso', 'Curso', [['', 'Todos os cursos']].concat(P.cursos.map(function (c) { return [c, c]; })), FILTRO.curso, function (v) { FILTRO.curso = v; pintar(); })]) : null,
    l.length ? h('ul', { class: 'placar' }, SITUACAO.map(function (s, i) { return h('li', { class: i === 1 && n[1] || i === 0 && n[0] && pode ? 'pede' : null }, [h('b', { text: String(n[i]) }), h('span', { text: s[0] })]); })) : h('p', { class: 'conta', text: 'Nenhum pedido ainda.' }),
    h('div', { class: 'baixar' }, [podem.length ? botao(podem.length === 1 ? 'Confirmar a resposta' : 'Confirmar as ' + podem.length + ' respostas', '', function () { if (confirm('Confirmar ' + plural(podem.length, 'parecer', 'pareceres') + '? Leia as respostas antes: elas vão para o resultado.')) return confirmar(podem); }, aviso) : null,
      n[2] ? botao('Lembrar quem falta', 'sec', function () { return chamar('lembrarProfessores', { curso: FILTRO.curso }, 120).then(function (r) { return enviados(r, 'Ninguém para lembrar.'); }); }, aviso) : null,
      !P.gestor && l.some(function (o) { return o.parecer && o.parecer.respondido; }) ? botao('Baixar os pareceres (PDF)', 'sec', function () { return baixarPareceres(aviso); }, aviso) : null])])]
    .concat(blocos, h('datalist', { id: 'p-emails' }, Object.keys(conhecidos).map(function (e) { return h('option', { value: e, text: conhecidos[e] }); })), h('section', { id: 'p-barra', class: 'parte fixo' + (gs.some(function (g) { return g.ler; }) ? '' : ' so-recado') }, [h('div', { class: 'baixar' }, [salvar]), aviso]));
}
function blocoDoGrupo(g, i, conhecidos, confirmar, refaz) {
  var pode = P.podeIndicar[g.recurso ? 'recursos' : 'pedidos'], abertos = g.itens.filter(function (o) { return !(o.parecer && o.parecer.respondido); }), caixa = h('div');
  /** Os campos do professor. Cada grupo aberto ganha g.ler, que o botão de salvar usa. */
  function campos(nome, email, foco) {
    var campo = function (k, rotulo, valor, tipo) { var x = h('input', { id: 'p-' + k + i, type: tipo, value: valor, autocomplete: 'off', list: tipo === 'email' ? 'p-emails' : null }); return { x: x, el: h('div', { class: 'campo' }, [h('label', { 'for': x.id, text: rotulo }), x]) }; }, a = campo('nome', 'Professor(a)', nome, 'text'), b = campo('email', 'E-mail institucional', email, 'email');
    b.x.onchange = function () { var n = conhecidos[limpa(b.x.value).toLowerCase()]; if (n && !limpa(a.x.value)) a.x.value = n; };
    g.falha = h('p', { class: 'falha', hidden: true, role: 'alert' }); g.ler = function () { return { ids: abertos.map(function (o) { return o.id; }), nome: a.x.value, email: b.x.value }; };
    caixa.innerHTML = ''; caixa.appendChild(h('div', { class: 'dupla' }, [a.el, b.el])); if (g.sugestao) caixa.appendChild(h('p', { class: 'sub', text: 'Já preenchido com quem deu o primeiro parecer. Pode trocar.' })); caixa.appendChild(g.falha);
    if (foco) a.x.focus();
  }
  if (!g.email) { if (pode) campos(g.sugestao ? g.sugestao.professor : '', g.sugestao ? g.sugestao.email : ''); }
  else {
    var quando = (abertos[0] || {}).parecer;
    caixa.appendChild(h('p', { class: 'prof' }, [h('b', { text: g.nome }), ' ' + g.email + '.' + (quando ? quando.enviado ? ' Link enviado em ' + quando.enviado + '. ' : ' O link ainda não saiu. ' : ' '), quando ? h('button', { type: 'button', class: 'btn link', text: 'Trocar o professor', onclick: function () { campos('', '', true); document.getElementById('p-barra').classList.remove('so-recado'); } }) : null]));
  }
  return h('section', { class: 'parte parecer', 'data-grupo': i }, [h('h3', { text: g.componente }), h('p', { class: 'sub', text: (g.recurso ? 'Recurso, ' : '') + TIPOS[g.tipo] }), caixa, h('ul', { class: 'itens' }, g.itens.map(function (o) {
    var x = o.parecer || {}, s = situacao(o), aviso = novoRecado();
    return h('li', { 'data-id': o.id }, [h('span', { class: 'selo ' + SITUACAO[s][1], text: SITUACAO[s][0] }), h('span', { class: 'oque' }, [h('b', { text: o.nome }), h('span', { text: 'Matrícula ' + o.matricula + (!g.recurso && g.tipo === 'proficiencia' && o.telefone ? '. Telefone ' + o.telefone : '') + (x.respondido ? '. Respondido em ' + x.respondido : '') + (x.confirmado ? '. Confirmado por ' + x.por + ', em ' + x.confirmado : '') }),
      x.respondido ? h('span', { class: 'resposta' }, [h('b', { class: x.resultado === 'Deferido' ? 'sim' : 'nao', text: x.resultado + (x.nota ? ', nota ' + x.nota : '') }), x.observacao ? h('span', { text: x.observacao }) : null]) : null]),
      s === 1 ? botao('Confirmar', 'sec', function () { return confirmar([o.id]); }, aviso) : null,
      P.gestor && x.respondido ? botao('Reabrir', 'link', function () { var m = prompt('O parecer volta para ' + x.professor + ' responder de novo. Escreva o motivo, que vai no e-mail:'); if (m === null) return; return chamar('reabrirParecer', { id: o.id, motivo: m }).then(function (r) { return refaz(r.enviado ? 'bom' : 'ruim', r.enviado ? 'Parecer reaberto. O professor recebeu o link de novo.' : 'Parecer reaberto, mas o e-mail não saiu. Toque em "Lembrar quem falta" mais tarde.'); }); }, aviso) : null, aviso]);
  }))]);
}

/* ---------- estudantes (só a Gerência) ---------- */
function dataDaPlanilha(v) {
  var dois = function (n) { return (n < 10 ? '0' : '') + n; };
  if (v instanceof Date) { var d = new Date(v.getTime() + 432e5); return dois(d.getDate()) + '/' + dois(d.getMonth() + 1) + '/' + d.getFullYear(); }
  var s = limpa(v), m = s.match(/^(\d{4})-(\d\d)-(\d\d)/); return m ? m[3] + '/' + m[2] + '/' + m[1] : s;
}
/** O relatório de alunos do SUAP -> [[matrícula, nome, curso, nascimento, e-mail, telefone]] de quem está ativo. O resto do arquivo não sai do computador. */
function lerRelatorio(X, dados, csv) {
  var w = X.read(dados, { type: 'array', cellDates: true, raw: csv }), m = X.utils.sheet_to_json(w.Sheets[w.SheetNames[0]], { header: 1, raw: true, defval: '' }), li = -1;
  for (var i = 0; i < Math.min(m.length, 15) && li < 0; i++) if (m[i].map(semAcento).indexOf('matricula') >= 0) li = i;
  if (li < 0) throw new Error('Não achei a coluna Matrícula neste arquivo.');
  var c = m[li].map(semAcento), acha = function (ns) { return ns.map(function (n) { return c.indexOf(n); }).filter(function (x) { return x >= 0; }).concat(-1)[0]; };
  var k = [['matricula'], ['nome', 'nome do aluno', 'aluno', 'estudante'], ['descricao do curso', 'curso'], ['data de nascimento', 'nascimento'], ['e-mail pessoal', 'email pessoal', 'e-mail', 'email', 'e-mail academico', 'email academico', 'e-mail institucional'], ['telefone', 'telefones', 'celular', 'telefone principal']].map(acha), sit = acha(['situacao no curso', 'situacao']);
  [[k[1], 'Nome'], [k[2], 'Descrição do Curso'], [k[3], 'Data de Nascimento']].forEach(function (x) { if (x[0] < 0) throw new Error('Falta a coluna ' + x[1] + ' neste arquivo.'); });
  return m.slice(li + 1).filter(function (l) { return limpa(l[k[0]]) && (sit < 0 || ['matriculado', 'matricula vinculo institucional'].indexOf(semAcento(l[sit])) >= 0); }).map(function (l) { return k.map(function (j, i) { return j < 0 ? '' : i === 3 ? dataDaPlanilha(l[j]) : limpa(l[j]); }); });
}
function abaEstudantes() {
  var total = Object.keys(P.estudantes).reduce(function (s, k) { return s + P.estudantes[k]; }, 0), aviso = novoRecado(), arq = h('input', { type: 'file', id: 'e-arquivo', accept: '.xlsx,.xls,.csv' }), zera = h('input', { type: 'checkbox', id: 'e-zera' });
  var b = botao('Importar', '', function () {
    var f = arq.files[0]; if (!f) throw new Error('Escolha o arquivo do SUAP.');
    recado(aviso, '', 'Lendo o arquivo…');
    return Promise.all([lib('xlsx.full.min.js', 'XLSX'), f.arrayBuffer()]).then(function (x) { var l = lerRelatorio(x[0], x[1], /\.csv$/i.test(f.name)); recado(aviso, '', 'Gravando ' + l.length + ' linhas…'); return chamar('importar', { lista: l, apagar: zera.checked }, 180); }).then(function (r) {
      var x = r.resultado; P.estudantes = x.porCurso; pintar(); var a = document.getElementById('e-aviso');
      recado(a, 'bom', ['Pronto: ' + plural(x.total, 'estudante', 'estudantes') + ' na lista (' + plural(x.novos, 'novo', 'novos') + ').', x.semNascimento ? x.semNascimento + ' sem data de nascimento: o site não preenche os dados deles.' : '', x.outrosCursos ? x.outrosCursos + ' de cursos fora deste edital ficaram de fora.' : ''].filter(Boolean));
    });
  }, aviso); aviso.id = 'e-aviso';
  return [h('section', { class: 'parte' }, [h('h2', { text: 'Importar a lista de estudantes' }), h('p', { style: 'margin-top:8px', text: 'É ela que preenche os dados quando o estudante digita a matrícula e a data de nascimento. Use o relatório de alunos do SUAP (Excel), com as colunas Matrícula, Nome, Descrição do Curso, Data de Nascimento e Situação no Curso. Se o relatório tiver E-mail e Telefone, eles também entram.' }),
    h('p', { class: 'sub', text: 'Entram só os matriculados dos cursos do edital. Importar de novo acrescenta e atualiza.' }), h('div', { class: 'campo' }, [h('label', { 'for': 'e-arquivo', text: 'Arquivo do SUAP' }), arq]), h('div', { class: 'campo' }, [h('label', { class: 'caixa' }, [zera, h('span', { text: 'Apagar a lista atual antes de importar' })])]), h('div', { class: 'baixar' }, [b]), aviso]),
    h('section', { class: 'parte' }, [h('h2', { text: total ? plural(total, 'estudante', 'estudantes') + ' na lista' : 'A lista está vazia' }), total ? h('table', { class: 'quadro' }, P.cursos.map(function (c) { return h('tr', {}, [h('td', { text: c }), h('td', { text: String(P.estudantes[c] || 0) })]); })) : h('p', { style: 'margin:8px 0 0', text: 'Sem a lista o formulário funciona, mas cada estudante digita todos os dados.' })]), total ? blocoRemover() : null];
}
/** Tira uma pessoa da lista. Os pedidos dela continuam. */
function blocoRemover() {
  var aviso = novoRecado(), i = h('input', { type: 'text', id: 'r-busca', maxlength: 80, autocomplete: 'off' }), ul = h('ul', { class: 'itens', id: 'r-achados' }); aviso.id = 'r-aviso';
  var procurar = botao('Procurar', 'sec', function () {
    ul.innerHTML = '';
    return chamar('procurarEstudantes', { busca: i.value }).then(function (r) {
      if (!r.total) return recado(aviso, 'ruim', 'Ninguém na lista com esse nome ou matrícula.');
      if (r.total > r.achados.length) recado(aviso, '', 'Mostrando ' + r.achados.length + ' de ' + r.total + '. Escreva mais do nome para achar a pessoa.');
      r.achados.forEach(function (e) {
        ul.appendChild(h('li', {}, [h('span', { class: 'oque' }, [h('b', { text: e.nome }), h('span', { text: 'Matrícula ' + e.matricula + '. ' + e.curso + (e.pedidos ? '. Tem ' + plural(e.pedidos, 'pedido', 'pedidos') : '') + '.' })]), botao('Remover', 'sec', function () {
          if (!confirm('Remover ' + e.nome + ' (' + e.matricula + ') da lista de estudantes?' + (e.pedidos ? ' ' + (e.pedidos === 1 ? 'O pedido que já foi enviado continua.' : 'Os ' + e.pedidos + ' pedidos que já foram enviados continuam.') : ''))) return;
          return chamar('removerEstudante', { matricula: e.matricula }).then(function (x) { P.estudantes = x.porCurso; pintar(); var a = document.getElementById('r-aviso') || document.getElementById('e-aviso'); recado(a, 'bom', x.nome + ' saiu da lista.'); a.scrollIntoView({ block: 'center' }); });
        }, aviso)]));
      });
    });
  }, aviso);
  i.onkeydown = function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); procurar.click(); } };
  return h('section', { class: 'parte' }, [h('h2', { text: 'Remover um estudante' }), h('p', { style: 'margin:8px 0 0', text: 'Tira a pessoa só da lista. Os pedidos que ela já fez continuam, e ela ainda pode enviar pedido digitando os dados: a planilha marca que não está na lista. Se estiver no próximo relatório do SUAP, volta ao importar.' }),
    h('div', { class: 'campo' }, [h('label', { 'for': 'r-busca', text: 'Nome ou matrícula' }), i]), h('div', { class: 'baixar' }, [procurar]), aviso, ul]);
}

/* ---------- coordenações (só a Gerência) ---------- */
function mostrarSenhas(aviso, r, inicio) {
  recado(aviso, 'bom', [inicio].concat(r.novos.map(function (n) { return h('p', {}, ['Senha provisória de ' + (n.nome || n.matricula) + ': ', h('b', { class: 'senha', text: n.senha }), n.enviado ? '. Foi enviada por e-mail.' : '. O e-mail não saiu: passe a senha para a pessoa.']); }), r.falhas && r.falhas.length ? ['O Drive não aceitou dar acesso à pasta para: ' + r.falhas.join(', ') + '.'] : []).filter(Boolean));
}
function abaCoordenacoes() {
  var aviso = novoRecado(), linhas = P.coordenacoes.map(function (c, i) {
    var campo = function (k, rotulo, dica) { var x = h('input', { id: 'k-' + k + i, type: 'text', value: c[k], autocomplete: 'off' }); return { k: k, i: x, el: h('div', { class: 'campo' }, [h('label', { 'for': 'k-' + k + i, text: rotulo }), x]) }; }, cs = [campo('nome', 'Nome'), campo('matricula', 'Matrícula'), campo('emails', 'E-mail')], falha = h('p', { class: 'falha', hidden: true, role: 'alert' }), av = novoRecado();
    var el = h('section', { class: 'parte coord' }, [h('h3', { text: c.curso }), h('div', { class: 'trio' }, cs.map(function (x) { return x.el; })), falha, c.matricula ? botao('Criar outra senha provisória', 'link', function () { if (!confirm('Criar outra senha para ' + (c.nome || c.matricula) + '? A senha atual deixa de valer.')) return; return chamar('novaSenha', { matricula: c.matricula }).then(function (r) { mostrarSenhas(av, r, ''); }); }, av) : null, av]);
    return { el: el, falha: falha, curso: c.curso, ler: function () { var r = { curso: c.curso }; cs.forEach(function (x) { r[x.k] = x.i.value; }); return r; } };
  });
  aviso.id = 'k-aviso';
  var salvar = botao('Salvar as coordenações', '', function () {
    linhas.forEach(function (l) { l.falha.hidden = true; });
    return chamar('salvarCoordenacoes', { coordenacoes: linhas.map(function (l) { return l.ler(); }) }, 120).then(function (r) { return chamar('painel').then(function (p) { P = p; pintar(); var a = document.getElementById('k-aviso'); mostrarSenhas(a, r, 'Coordenações salvas.'); a.scrollIntoView({ block: 'center' }); }); }).catch(function (e) {
      linhas.forEach(function (l) { var m = (e.erros || {})[l.curso]; if (m) { l.falha.textContent = m; l.falha.hidden = false; } }); throw e;
    });
  }, aviso);
  return [h('section', { class: 'parte' }, [h('h2', { text: 'Quem coordena cada curso' }), h('p', { style: 'margin:8px 0 0', text: 'A pessoa entra em ' + location.href.split('#')[0] + ' com a matrícula e vê só os pedidos do seu curso. Ao salvar alguém novo, o site cria uma senha provisória e manda por e-mail. No dia seguinte ao fim do prazo, o mesmo e-mail recebe a lista de pedidos e o aviso para indicar os professores. Pode pôr mais de um e-mail, separados por vírgula.' })])]
    .concat(linhas.map(function (l) { return l.el; }), h('section', { class: 'parte fixo' }, [h('div', { class: 'baixar' }, [salvar]), aviso]));
}

/* ---------- datas (só a Gerência) ---------- */
/** '13/01/2027 00:00' <-> '2027-01-13T00:00', o formato dos campos de data do navegador */
function paraCampo(v) { return v.slice(6, 10) + '-' + v.slice(3, 5) + '-' + v.slice(0, 2) + (v.length > 10 ? 'T' + v.slice(11) : ''); }
function doCampo(v) { var m = v.match(/^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d:\d\d))?/); return m ? m[3] + '/' + m[2] + '/' + m[1] + (m[4] ? ' ' + m[4] : '') : ''; }
var GRUPOS = [['Inscrições (requerimento)', [['requerimentoInicio', 'Abrem em'], ['requerimentoFim', 'Fecham em']]], ['Exames de proficiência', [['examesInicio', 'Primeiro dia'], ['examesFim', 'Último dia']], 'Podem ser a qualquer momento, desde a abertura das inscrições até o resultado preliminar.'], ['Pareceres dos professores', [['pareceresFim', 'Responder até']], 'O professor pode responder a qualquer momento. Esta data vai no e-mail dele. Quem atrasar ainda consegue responder, até o resultado final.'], ['Recurso', [['recursoInicio', 'Abre em'], ['recursoFim', 'Fecha em']]],
  ['Publicações no portal', [['publicacao', 'Edital'], ['resultadoPreliminar', 'Resultado preliminar'], ['decisaoRecursos', 'Decisão dos recursos'], ['resultadoFinal', 'Resultado final']]]];
function abaDatas() {
  if (!P.datas) return [h('section', { class: 'parte' }, [h('h2', { text: 'Falta atualizar o servidor' }), h('p', { style: 'margin:8px 0 0', text: 'Para mudar as datas por aqui, cole o Codigo.gs novo no Apps Script da planilha e publique: Implantar, Gerenciar implantações, lápis, Nova versão, Implantar. Depois, toque em Atualizar.' })])];
  var campos = [], aviso = novoRecado(); aviso.id = 'd-aviso';
  var campo = function (k, rotulo) {
    var v = P.datas[k] || CFG[k], i = h('input', { id: 'd-' + k, type: v.length > 10 ? 'datetime-local' : 'date', value: paraCampo(v) }), falha = h('p', { class: 'falha', hidden: true, role: 'alert' }), el = h('div', { class: 'campo' }, [h('label', { 'for': 'd-' + k, text: rotulo }), i, falha]);
    campos.push({ k: k, i: i, marcar: function (m) { el.classList.toggle('ruim', !!m); falha.hidden = !m; falha.textContent = m || ''; } }); return el;
  };
  var marcar = function (e) { campos.forEach(function (c) { c.marcar(e[c.k]); }); }, salvar = botao('Salvar as datas', '', function () {
    var d = {}; campos.forEach(function (c) { d[c.k] = doCampo(c.i.value); });
    var e = errosDatas(d); marcar(e);
    if (Object.keys(e).length) throw new Error('Nada foi salvo. Confira as datas marcadas.');
    return chamar('salvarDatas', { datas: d }).then(function (r) {
      P.datas = r.datas; P.soTestes = r.soTestes; P.podeRecomecar = r.podeRecomecar; usarDatas(r); faixa(); pintar();
      recado(document.getElementById('d-aviso'), 'bom', ['Datas salvas. Já valem no site.', 'Inscrições de ' + dataHora(r.datas.requerimentoInicio) + ' até ' + dataHora(r.datas.requerimentoFim) + ': ' + { antes: 'ainda não abriram.', aberta: 'abertas agora.', encerrada: 'encerradas.' }[janela(r.datas.requerimentoInicio, r.datas.requerimentoFim, agora())]]);
    });
  }, aviso);
  return [h('section', { class: 'parte datas' }, [h('h2', { text: 'Datas do edital' }), h('p', { style: 'margin:8px 0 0', text: 'Valem para o site inteiro assim que você salva: formulários, cronograma e e-mails. O edital publicado não muda: se ele já saiu, publique também a retificação.' })]
    .concat(GRUPOS.map(function (g) { return h('div', {}, [h('h3', { text: g[0] }), g[2] ? h('p', { class: 'sub', text: g[2] }) : null, h('div', { class: 'dupla' }, g[1].map(function (x) { return campo(x[0], x[1]); }))]); }), h('div', { class: 'baixar' }, [salvar]), aviso)), P.podeRecomecar ? blocoRecomecar() : null];
}

window.onhashchange = function () { if (CFG && !TOKEN) telaEntrada(); };
iniciar(carregar);

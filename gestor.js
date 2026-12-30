// Área da Gerência e das coordenações: pedidos, planilha, PDF e Word de cada estudante. Só para a Gerência: resultado em Word e PDFs para o SEI, estudantes, coordenações e datas.
var TOKEN = '', P = null, ABA = 'pedidos', FILTRO = { curso: '', tipo: '', busca: '' };
try { TOKEN = sessionStorage.getItem('ae_area') || ''; } catch (e) { /* sem espaço: pede a senha de novo */ }

function lembrar(t) { TOKEN = t || ''; try { if (t) sessionStorage.setItem('ae_area', t); else sessionStorage.removeItem('ae_area'); } catch (e) { /* só não lembra */ } }
function recado(onde, classe, nos) { onde.className = 'recado ' + classe; onde.innerHTML = ''; [].concat(nos || []).forEach(function (n) { onde.appendChild(typeof n === 'string' ? h('p', { text: n }) : n); }); }
function novoRecado() { return h('div', { class: 'recado', role: 'status' }); }
function motivo(e) { return e && e.rede ? 'Sem resposta do servidor. Verifique a internet e tente de novo.' : e && e.message || String(e); }

/** Chamada com login. Sessão vencida volta para a entrada. */
function chamar(acao, dados, segundos) {
  return api(acao, Object.assign({ token: TOKEN }, dados || {}), segundos || 60).then(function (r) {
    if (r.sair) { lembrar(''); telaEntrada(r.erro); throw new Error(r.erro); }
    if (!r.ok) { var e = new Error(r.erro); e.erros = r.erros; throw e; }
    return r;
  });
}
/** Botão que trava enquanto trabalha e mostra o que deu errado. */
function botao(texto, classe, fazer, aviso) {
  var b = h('button', { type: 'button', class: 'btn ' + classe, text: texto });
  b.onclick = function () { b.disabled = true; if (aviso) recado(aviso, ''); Promise.resolve().then(fazer).catch(function (e) { if (aviso) recado(aviso, 'ruim', motivo(e)); }).then(function () { b.disabled = false; }); };
  return b;
}
function baixar(conteudo, nome, tipo) {
  var a = h('a', { href: URL.createObjectURL(new Blob([conteudo], { type: tipo })), download: nome });
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
}
/** As bibliotecas só descem quando são usadas. */
var LIBS = {};
function lib(arquivo, nome) {
  return LIBS[nome] = LIBS[nome] || new Promise(function (ok, ruim) { document.head.appendChild(h('script', { src: 'lib/' + arquivo, onload: function () { ok(window[nome]); }, onerror: function () { delete LIBS[nome]; ruim(new Error('Não deu para carregar uma parte da página. Verifique a internet e tente de novo.')); } })); });
}
function bytesDe(b64) { var s = atob(b64), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }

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
  return chamar('painel').then(function (r) { if (r.trocar) return telaNovaSenha(r.nome); P = r; usarDatas(r); faixa(); if (!r.gestor) ABA = 'pedidos'; pintar(); }, function (e) {
    if (TOKEN) mostrar(h('div', { class: 'fechado' }, [h('h2', { text: 'Os pedidos não carregaram' }), h('p', { text: motivo(e) }), h('button', { class: 'btn', text: 'Tentar de novo', onclick: function () { carregar(); } })]));
  });
}
function pintar() {
  var abas = P.gestor ? [['pedidos', 'Pedidos'], ['estudantes', 'Estudantes'], ['coordenacoes', 'Coordenações'], ['datas', 'Datas']] : [];
  mostrar([h('div', { class: 'cabeca' }, [h('div', {}, [h('h1', { text: P.gestor ? 'Gerência de Ensino' : P.cursos.join(' e ') }), h('p', { class: 'sub', text: (P.gestor ? '' : P.nome ? P.nome + '. ' : '') + 'Atualizado em ' + P.atualizado + '.' })]),
    h('div', { class: 'cabeca-acoes' }, [h('button', { class: 'btn sec', text: 'Atualizar', onclick: function () { carregar(); } }), h('button', { class: 'btn sec', text: 'Sair', onclick: sair })])]),
    abas.length ? h('nav', { class: 'abas' }, abas.map(function (a) { return h('button', { type: 'button', 'aria-current': a[0] === ABA ? 'page' : null, text: a[1], onclick: function () { ABA = a[0]; pintar(); } }); })) : null]
    .concat(ABA === 'estudantes' ? abaEstudantes() : ABA === 'coordenacoes' ? abaCoordenacoes() : ABA === 'datas' ? abaDatas() : abaPedidos()));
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

/* ---------- o que vai para o SEI (só a Gerência) ---------- */
function buscarArquivos(id) {
  var pedir = function (vez) { return chamar('arquivos', { id: id }, 180).catch(function (e) { if (!e.rede || vez > 2) throw e; return new Promise(function (ok) { setTimeout(ok, 1500 * vez); }).then(function () { return pedir(vez + 1); }); }); };
  return pedir(1).then(function (r) { return r.arquivos.map(function (a) { return { nome: a.nome, bytes: bytesDe(a.base64) }; }); });
}
function pegarPdfLib() { return lib('pdf-lib.min.js', 'PDFLib'); }
function mega(n) { return (n / 1048576).toFixed(1).replace('.', ',') + ' MB'; }
/** O Word com todos os cursos. Busca a lista de novo, para não faltar quem enviou com a página aberta. */
async function baixarResultado(k, aviso) {
  recado(aviso, '', 'Buscando a lista…');
  var r = await chamar('painel');
  baixar(await resultadoDocx(await lib('jszip.min.js', 'JSZip'), r.cursos, porEstudante(r.pedidos, r.recursos), k, CFG), RESULTADO[k].titulo + ' ' + CFG.semestre.replace('/', '.') + '.docx', TIPO_WORD);
  recado(aviso, 'bom', 'Baixado. Abra no Word, copie tudo e cole no SEI.' + (CFG.edital ? '' : ' O número do edital está em branco: complete antes de publicar.'));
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
  var documento = function (k, titulo, texto, rotulo) { var aviso = novoRecado(); return linha({ 'data-documento': k }, titulo, texto, [botao(rotulo, '', function () { return baixarResultado(k, aviso); }, aviso)], aviso); };
  return h('section', { class: 'parte processos' }, [h('h2', { text: 'Para levar ao SEI' }), h('p', { style: 'margin:8px 0 0', text: 'O resultado sai pronto em Word, com todos os cursos, no formato do que é publicado. Os professores preenchem no SEI e a comissão publica o mesmo documento.' }),
    aberto('requerimentoInicio', 'requerimentoFim') ? h('p', { class: 'alerta', text: 'O prazo vai até ' + dataHora(CFG.requerimentoFim) + '. Baixe depois, para não faltar ninguém.' }) : aberto('recursoInicio', 'recursoFim') ? h('p', { class: 'alerta', text: 'O prazo do recurso vai até ' + dataHora(CFG.recursoFim) + '. Baixe os recursos depois.' }) : null,
    h('ul', { class: 'itens' }, [documento('pedidos', 'Resultado preliminar', 'Uma tabela por curso, com Resultado e Observação em branco.', 'Baixar o resultado (Word)'), P.recursos.length ? documento('recursos', 'Decisão dos recursos', 'Só os pedidos com recurso, no mesmo formato.', 'Baixar a decisão (Word)') : null].filter(Boolean)),
    h('h3', { text: 'PDFs dos estudantes, por curso' }),
    h('ul', { class: 'itens' }, P.cursos.map(function (c) {
      var d = es.filter(function (e) { return e.curso === c; }), aviso = novoRecado(), soma = function (k) { return d.reduce(function (s, e) { return s + e[k].length; }, 0); }, np = soma('pedidos'), nr = soma('recursos'); if (!np && !nr) return null;
      return linha({ 'data-curso': c }, c, plural(d.length, 'estudante', 'estudantes') + ', ' + plural(np, 'pedido', 'pedidos') + (nr ? ' e ' + plural(nr, 'recurso', 'recursos') : ''),
        [np ? botao('Baixar os PDFs', 'sec', function () { return baixarPdfs(c, 'pedidos', aviso); }, aviso) : null, nr ? botao('Baixar os recursos', 'sec', function () { return baixarPdfs(c, 'recursos', aviso); }, aviso) : null], aviso);
    }).filter(Boolean)),
    h('details', { class: 'como' }, [h('summary', { text: 'Passo a passo no SEI' }), h('ol', {}, ['Baixe o resultado preliminar em Word e os PDFs de cada curso. Os PDFs vêm em um .zip: extraia.', 'No SEI, crie o documento do resultado, copie tudo do Word e cole.', 'Inclua os PDFs dos estudantes como documentos externos, com acesso restrito: eles têm CPF e dados pessoais.', 'Cada professor escreve DEFERIDO ou INDEFERIDO em Resultado e, se precisar, explica em Observação.', 'Com tudo preenchido, a comissão confere o número do edital, a Direção-Geral assina e o resultado é publicado.', 'Se houver recursos, "Decisão dos recursos" e "Baixar os recursos" aparecem aqui.', 'Para o resultado final, copie o preliminar, troque PRELIMINAR por FINAL e atualize o que mudou com os recursos.'].map(function (t) { return h('li', { text: t }); }))])]);
}

/* ---------- pedidos ---------- */
/** O filtro escolhe os estudantes; de cada um aparecem todos os pedidos, para o Word e o PDF nunca saírem pela metade. */
function filtrados() {
  var b = semAcento(FILTRO.busca), serve = function (o) { return (!FILTRO.curso || o.curso === FILTRO.curso) && (!FILTRO.tipo || o.tipo === FILTRO.tipo) && (!b || semAcento(o.nome + ' ' + o.matricula + ' ' + o.componente).indexOf(b) >= 0); };
  var es = porEstudante(P.pedidos, P.recursos).filter(function (e) { return e.pedidos.concat(e.recursos).some(serve); }), soma = function (k) { return es.reduce(function (l, e) { return l.concat(e[k]); }, []); };
  return { es: es, pedidos: soma('pedidos'), recursos: soma('recursos') };
}
function plural(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }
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
  return [P.soTestes && P.pedidos.length + P.recursos.length ? blocoTestes() : null, P.gestor && P.pedidos.length ? blocoProcessos() : null, P.pedidos.length ? h('section', { class: 'parte' }, [P.gestor ? h('h2', { style: 'margin-bottom:12px', text: 'Todos os pedidos' }) : h('p', { style: 'margin:0 0 14px', text: 'A Gerência de Ensino leva ao SEI o PDF de cada estudante e a planilha do resultado, onde os professores escrevem Deferido ou Indeferido. Aqui você consulta os pedidos.' }),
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
  return h('li', {}, [h('span', { class: 'selo ' + classe, text: tipo }), h('span', { class: 'oque' }, [h('b', { text: texto }), h('span', { text: 'Enviado em ' + o.data + (o.status ? '. ' + o.status : '') })]), unico ? null : botao('Só este PDF', 'link', function () { return baixarPdf(e, [o], aviso, ' - ' + (classe === 'recurso' ? 'Recurso ' : '') + o.componente); }, aviso)]);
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
/** Uma linha por pedido, pronta para filtrar, com as colunas da avaliação em branco. */
function linhasDaPlanilha(f) {
  var rec = {}; f.recursos.forEach(function (r) { rec[r.pedido] = r; });
  var d = function (p, i, k) { return p.disciplinas[i] ? p.disciplinas[i][k] : ''; };
  return { Pedidos: [['Protocolo (matrícula)', 'Estudante', 'Curso', 'Tipo de pedido', 'Componente curricular', 'Ano/Período', 'Data e hora', 'Telefone', 'E-mail', 'Representante legal', 'Instituição', 'Sigla', 'Curso de origem', 'Disciplina 1', 'Nota 1', 'CH 1', 'Disciplina 2', 'Nota 2', 'CH 2', 'Justificativa', 'Na lista de estudantes', 'Recurso', 'Professor(a)', 'Resultado', 'Observações']]
    .concat(f.pedidos.map(function (p) { return [p.matricula, p.nome, p.curso, TIPOS[p.tipo], p.componente, p.periodo, p.data, p.telefone, p.email, p.representante, p.instituicao, p.sigla, p.cursoOrigem, d(p, 0, 'nome'), d(p, 0, 'nota'), d(p, 0, 'ch'), d(p, 1, 'nome'), d(p, 1, 'nota'), d(p, 1, 'ch'), p.justificativa, p.lista, rec[p.id] ? 'Sim, em ' + rec[p.id].data : '', '', p.status, '']; })),
    Recursos: [['Protocolo (matrícula)', 'Estudante', 'Curso', 'Tipo de pedido', 'Componente curricular', 'Data e hora', 'Fundamentação', 'Decisão', 'Justificativa da decisão']].concat(f.recursos.map(function (r) { return [r.matricula, r.nome, r.curso, TIPOS[r.tipo], r.componente, r.data, r.fundamentacao, r.status, '']; })) };
}
function baixarPlanilha(f) {
  return lib('xlsx.full.min.js', 'XLSX').then(function (X) {
    var w = X.utils.book_new(), l = linhasDaPlanilha(f);
    Object.keys(l).forEach(function (nome) { if (nome === 'Recursos' && l[nome].length < 2) return; var s = X.utils.aoa_to_sheet(l[nome]); s['!cols'] = l[nome][0].map(function (_, i) { return { wch: Math.min(45, 2 + Math.max.apply(null, l[nome].map(function (x) { return String(x[i] || '').length; }))) }; }); s['!autofilter'] = { ref: s['!ref'] }; X.utils.book_append_sheet(w, s, nome); });
    baixar(X.write(w, { type: 'array', bookType: 'xlsx' }), nomeDoArquivo('Pedidos de aproveitamento e proficiência ' + CFG.semestre.replace('/', '.') + (FILTRO.curso || P.cursos.length === 1 ? ' - ' + (FILTRO.curso || P.cursos[0]) : '')) + '.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  });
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
    h('section', { class: 'parte' }, [h('h2', { text: total ? plural(total, 'estudante', 'estudantes') + ' na lista' : 'A lista está vazia' }), total ? h('table', { class: 'quadro' }, P.cursos.map(function (c) { return h('tr', {}, [h('td', { text: c }), h('td', { text: String(P.estudantes[c] || 0) })]); })) : h('p', { style: 'margin:8px 0 0', text: 'Sem a lista o formulário funciona, mas cada estudante digita todos os dados.' })])];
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
  return [h('section', { class: 'parte' }, [h('h2', { text: 'Quem coordena cada curso' }), h('p', { style: 'margin:8px 0 0', text: 'A pessoa entra em ' + location.href.split('#')[0] + ' com a matrícula e vê só os pedidos do seu curso. Ao salvar alguém novo, o site cria uma senha provisória e manda por e-mail. No dia seguinte ao fim do prazo, o mesmo e-mail recebe a lista de pedidos. Pode pôr mais de um e-mail, separados por vírgula.' })])]
    .concat(linhas.map(function (l) { return l.el; }), h('section', { class: 'parte fixo' }, [h('div', { class: 'baixar' }, [salvar]), aviso]));
}

/* ---------- datas (só a Gerência) ---------- */
/** '13/01/2027 00:00' <-> '2027-01-13T00:00', o formato dos campos de data do navegador */
function paraCampo(v) { return v.slice(6, 10) + '-' + v.slice(3, 5) + '-' + v.slice(0, 2) + (v.length > 10 ? 'T' + v.slice(11) : ''); }
function doCampo(v) { var m = v.match(/^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d:\d\d))?/); return m ? m[3] + '/' + m[2] + '/' + m[1] + (m[4] ? ' ' + m[4] : '') : ''; }
var GRUPOS = [['Inscrições (requerimento)', [['requerimentoInicio', 'Abrem em'], ['requerimentoFim', 'Fecham em']]], ['Exames de proficiência', [['examesInicio', 'Primeiro dia'], ['examesFim', 'Último dia']]], ['Recurso', [['recursoInicio', 'Abre em'], ['recursoFim', 'Fecha em']]],
  ['Publicações no portal', [['publicacao', 'Edital'], ['resultadoPreliminar', 'Resultado preliminar'], ['decisaoRecursos', 'Decisão dos recursos'], ['resultadoFinal', 'Resultado final']]]];
function abaDatas() {
  if (!P.datas) return [h('section', { class: 'parte' }, [h('h2', { text: 'Falta atualizar o servidor' }), h('p', { style: 'margin:8px 0 0', text: 'Para mudar as datas por aqui, cole o Codigo.gs novo no Apps Script da planilha e publique: Implantar, Gerenciar implantações, lápis, Nova versão, Implantar. Depois, toque em Atualizar.' })])];
  var campos = [], aviso = novoRecado(); aviso.id = 'd-aviso';
  var campo = function (k, rotulo) {
    var v = P.datas[k], i = h('input', { id: 'd-' + k, type: v.length > 10 ? 'datetime-local' : 'date', value: paraCampo(v) }), falha = h('p', { class: 'falha', hidden: true, role: 'alert' }), el = h('div', { class: 'campo' }, [h('label', { 'for': 'd-' + k, text: rotulo }), i, falha]);
    campos.push({ k: k, i: i, marcar: function (m) { el.classList.toggle('ruim', !!m); falha.hidden = !m; falha.textContent = m || ''; } }); return el;
  };
  var marcar = function (e) { campos.forEach(function (c) { c.marcar(e[c.k]); }); }, salvar = botao('Salvar as datas', '', function () {
    var d = {}; campos.forEach(function (c) { d[c.k] = doCampo(c.i.value); });
    var e = errosDatas(d); marcar(e);
    if (Object.keys(e).length) throw new Error('Nada foi salvo. Confira as datas marcadas.');
    return chamar('salvarDatas', { datas: d }).then(function (r) {
      P.datas = r.datas; P.soTestes = r.soTestes; usarDatas(r); faixa(); pintar();
      recado(document.getElementById('d-aviso'), 'bom', ['Datas salvas. Já valem no site.', 'Inscrições de ' + dataHora(r.datas.requerimentoInicio) + ' até ' + dataHora(r.datas.requerimentoFim) + ': ' + { antes: 'ainda não abriram.', aberta: 'abertas agora.', encerrada: 'encerradas.' }[janela(r.datas.requerimentoInicio, r.datas.requerimentoFim, agora())]]);
    });
  }, aviso);
  return [h('section', { class: 'parte datas' }, [h('h2', { text: 'Datas do edital' }), h('p', { style: 'margin:8px 0 0', text: 'Valem para o site inteiro assim que você salva: formulários, cronograma e e-mails. O edital publicado não muda: se ele já saiu, publique também a retificação.' })]
    .concat(GRUPOS.map(function (g) { return h('div', {}, [h('h3', { text: g[0] }), h('div', { class: 'dupla' }, g[1].map(function (x) { return campo(x[0], x[1]); }))]); }), h('div', { class: 'baixar' }, [salvar]), aviso))];
}

window.onhashchange = function () { if (CFG && !TOKEN) telaEntrada(); };
iniciar(carregar);

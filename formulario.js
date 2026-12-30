// Motor dos dois formulários: campos com aviso próprio, documentos, envio e confirmação.
// F = { chave, acao, regra, docs: [tipos], partes: fn() -> [elementos], resumo: fn(dados) -> [[rótulo, valor]], folha: fn -> a folha do PDF único, ... }
// O protocolo é a matrícula do estudante.
var F = null, D = {}, ARQ = {}, CAMPOS = {}, ERROS = {}, ULTIMO = { assinatura: '', envio: '' };

function guardarRascunho() { try { sessionStorage.setItem(F.chave, JSON.stringify(D)); } catch (e) { /* sem espaço: só não lembra */ } }
function lerGuardado(k) { try { return JSON.parse(sessionStorage.getItem(k)) || null; } catch (e) { return null; } }
function esquecer() { try { sessionStorage.removeItem(F.chave); sessionStorage.removeItem(F.chave + '_recibo'); } catch (e) { /* nada guardado */ } }

/** O que será conferido e enviado: só os documentos do tipo escolhido. */
function dadosAtuais() {
  var d = Object.assign({}, D); d.arquivos = [];
  F.docs().forEach(function (t) { (ARQ[t] || []).forEach(function (a) { d.arquivos.push({ tipo: t, nome: a.nome, tamanho: a.blob.size, blob: a.blob }); }); });
  return d;
}

/* ---------- avisos ---------- */
function avisar(id, msg) {
  var c = CAMPOS[id]; if (!c) return;
  c.falha.textContent = msg || ''; c.falha.hidden = !msg;
  c.el.classList.toggle('ruim', !!msg);
  (c.alvo || []).forEach(function (a) { if (msg) a.setAttribute('aria-invalid', 'true'); else a.removeAttribute('aria-invalid'); });
  if (msg) ERROS[id] = msg; else if (ERROS[id]) { delete ERROS[id]; resumirErros(false); }
}
/** Confere um campo só. aoSair: aponta o que está errado; digitando, só tira o aviso que já não vale (o de TCC aparece na hora). */
function conferirCampo(id, aoSair) {
  var msg = F.regra(dadosAtuais(), CFG.cursos)[id], vazio = !String(D[id] || '').trim();
  if (!msg) avisar(id, '');
  else if (ERROS[id] || (aoSair && !vazio) || (id === 'componente' && componenteVedado(D[id]))) avisar(id, msg);
}
function mudou(id) { guardarRascunho(); conferirCampo(id, false); }

/* ---------- campos ---------- */
function campo(id, rotulo, dica, conteudo, alvos, grupo) {
  var falha = h('p', { class: 'falha', id: 'falha-' + id, role: 'alert', hidden: true });
  var el = h(grupo ? 'fieldset' : 'div', { class: 'campo', id: 'campo-' + id }, [rotulo ? h(grupo ? 'legend' : alvos.length ? 'label' : 'span', { 'for': grupo || !alvos.length ? null : 'c-' + id, 'class': alvos.length ? null : 'rotulo', text: rotulo }) : null, dica ? h('p', { class: 'dica', id: 'dica-' + id, text: dica }) : null].concat(conteudo).concat([falha]));
  alvos.forEach(function (a) { a.setAttribute('aria-describedby', (dica ? 'dica-' + id + ' ' : '') + 'falha-' + id); });
  CAMPOS[id] = { el: el, falha: falha, alvo: alvos, nome: rotulo || 'Tamanho dos arquivos' };
  return el;
}
function texto(id, rotulo, o) {
  o = o || {};
  var i = h(o.linhas ? 'textarea' : 'input', { id: 'c-' + id, type: o.linhas ? null : o.tipo || 'text', maxlength: o.max || 200, inputmode: o.teclado, autocomplete: o.auto || 'off', autocapitalize: o.maiusculas, value: D[id] || '' });
  i.oninput = function () { if (o.formato) i.value = o.formato(i.value); D[id] = i.value; mudou(id); };
  i.onblur = function () { conferirCampo(id, true); if (o.aoSair) o.aoSair(); };
  if (o.aoDigitar) i.addEventListener('input', o.aoDigitar);
  return campo(id, rotulo, o.dica, [i], [i]);
}
function listaDe(id, rotulo, opcoes, o) {
  o = o || {};
  var s = h('select', { id: 'c-' + id, disabled: !!o.travada }, [h('option', { value: '', text: o.vazia || 'Escolha' })].concat(opcoes.map(function (x) { return h('option', { value: x, text: x }); })));
  s.value = D[id] || '';
  s.onchange = function () { D[id] = s.value; mudou(id); if (o.aoMudar) o.aoMudar(); };
  return campo(id, rotulo, o.dica, [s], [s]);
}
/** opcoes = [[valor, título, explicação]] */
function escolha(id, rotulo, opcoes, aoMudar) {
  var ins = [], cartoes = opcoes.map(function (o) {
    var i = h('input', { type: 'radio', name: id, value: o[0], checked: D[id] === o[0] }); ins.push(i);
    i.onchange = function () { D[id] = o[0]; mudou(id); if (aoMudar) aoMudar(); };
    return h('label', { class: 'cartao-op' }, [i, h('span', {}, [h('b', { text: o[1] }), o[2] ? h('span', { text: o[2] }) : null])]);
  });
  return campo(id, rotulo, null, cartoes, ins, true);
}
function caixa(id, frase) {
  var i = h('input', { type: 'checkbox', id: 'c-' + id, checked: D[id] === true });
  i.onchange = function () { D[id] = i.checked; mudou(id); };
  var falha = h('p', { class: 'falha', id: 'falha-' + id, role: 'alert', hidden: true });
  i.setAttribute('aria-describedby', 'falha-' + id);
  var el = h('div', { class: 'campo', id: 'campo-' + id, style: 'margin-top:10px' }, [h('label', { class: 'caixa' }, [i, h('span', { text: frase })]), falha]);
  CAMPOS[id] = { el: el, falha: falha, alvo: [i], nome: frase };
  return el;
}

/* ---------- documentos ---------- */
function tamanho(n) { return n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1).replace('.', ',') + ' MB'; }
/** Foto de celular passa de 5 MB: vira um JPG de até 2000 px, legível e leve. PDF vai como está. */
function prepararArquivo(f) {
  if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') return f.slice(0, 5).text().then(function (t) { if (t.slice(0, 4) !== '%PDF') throw new Error(f.name + ' não é um PDF de verdade. Abra o arquivo para conferir.'); return { nome: f.name, blob: f }; });
  if (!/^image\//.test(f.type)) return Promise.reject(new Error(f.name + ': envie em PDF ou foto (JPG ou PNG).'));
  return new Promise(function (certo, ruim) {
    var url = URL.createObjectURL(f), img = new Image();
    img.onerror = function () { URL.revokeObjectURL(url); ruim(new Error(f.name + ': esta foto não abriu. Tire outra ou envie em PDF.')); };
    img.onload = function () {
      var e = Math.min(1, 2000 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * e); c.height = Math.round(img.naturalHeight * e);
      var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob(function (b) { if (b) certo({ nome: f.name.replace(/\.[^.]+$/, '') + '.jpg', blob: b }); else ruim(new Error(f.name + ': esta foto não abriu. Envie em PDF.')); }, 'image/jpeg', .85);
    };
    img.src = url;
  });
}
function anexo(tipo, rotulo, dica) {
  var id = 'doc_' + tipo, lista = h('div'), entrada = h('input', { type: 'file', accept: 'application/pdf,image/*', multiple: true, hidden: true, id: 'arq-' + tipo });
  var botao = h('button', { type: 'button', class: 'btn sec', id: 'c-' + id, onclick: function () { entrada.click(); } });
  var pintar = function () {
    lista.innerHTML = '';
    (ARQ[tipo] || []).forEach(function (a, i) {
      lista.appendChild(h('div', { class: 'arq' }, [h('span', { text: a.nome + ' (' + tamanho(a.blob.size) + ')' }), h('button', { type: 'button', 'aria-label': 'Tirar ' + a.nome, text: 'Tirar', onclick: function () { ARQ[tipo].splice(i, 1); pintar(); conferirCampo(id, false); conferirCampo('arquivos', false); botao.focus(); } })]));
    });
    botao.textContent = (ARQ[tipo] || []).length ? 'Anexar mais um arquivo' : 'Anexar PDF ou foto';
  };
  entrada.onchange = function () {
    var fs = Array.prototype.slice.call(entrada.files); entrada.value = ''; botao.disabled = true;
    fs.reduce(function (p, f) { return p.then(function (msg) { return prepararArquivo(f).then(function (a) {
      if (a.blob.size > LIMITE.arquivo) return a.nome + ' passa de 10 MB. Envie um arquivo menor.';
      (ARQ[tipo] = ARQ[tipo] || []).push(a); return msg;
    }, function (e) { return e.message; }); }); }, Promise.resolve('')).then(function (msg) { botao.disabled = false; pintar(); avisar(id, ''); conferirCampo('arquivos', true); if (msg) avisar(id, msg); });
  };
  pintar();
  return campo(id, rotulo, dica, [h('div', { class: 'anexo' }, [lista, entrada, botao])], [botao]);
}

/* ---------- enviar ---------- */
function pintarErros(erros) {
  Object.keys(CAMPOS).forEach(function (id) { avisar(id, erros[id]); });
  var ids = resumirErros(true);
  if (ids.length) irPara(ids[0]);
}
/** O quadro acima do botão: nomes dos campos com erro, na ordem da tela. Depois de aberto, encolhe conforme a pessoa corrige. */
function resumirErros(abrir) {
  var ids = Array.prototype.map.call(document.querySelectorAll('.campo.ruim'), function (e) { return e.id.slice(6); }), cx = document.getElementById('resumo-erros');
  if (!cx || (cx.hidden && !abrir)) return ids;
  cx.innerHTML = ''; cx.hidden = !ids.length;
  if (!ids.length) return ids;
  cx.appendChild(h('b', { text: ids.length === 1 ? 'Falta preencher ou corrigir 1 item:' : 'Falta preencher ou corrigir ' + ids.length + ' itens:' }));
  cx.appendChild(h('ul', {}, ids.map(function (id) { return h('li', {}, [h('a', { href: '#campo-' + id, text: CAMPOS[id].nome, onclick: function (ev) { ev.preventDefault(); irPara(id); } })]); })));
  return ids;
}
function irPara(id) { var c = CAMPOS[id]; c.el.scrollIntoView({ block: 'center' }); if (c.alvo[0]) c.alvo[0].focus({ preventScroll: true }); }
function falhaGeral(msg) { var cx = document.getElementById('resumo-erros'); cx.innerHTML = ''; cx.hidden = false; cx.appendChild(h('b', { text: msg })); cx.scrollIntoView({ block: 'center' }); }

function base64(blob) { return new Promise(function (ok, ruim) { var r = new FileReader(); r.onload = function () { ok(String(r.result).split(',')[1] || ''); }; r.onerror = function () { ruim(new Error('leitura')); }; r.readAsDataURL(blob); }); }
/** A biblioteca do PDF (cerca de 200 KB) só desce quando a pessoa começa a preencher. */
var PDF_LIB = null;
function carregarPdf() {
  return PDF_LIB = PDF_LIB || new Promise(function (ok, ruim) { document.head.appendChild(h('script', { src: 'lib/pdf-lib.min.js', onload: function () { ok(window.PDFLib); }, onerror: function () { PDF_LIB = null; ruim(new Error('pdf')); } })); });
}
/** Folha do pedido e documentos num PDF só, em base64. Se não der para montar, vai vazio: o pedido segue com os originais. */
async function pdfUnico(d) {
  try {
    var P = await carregarPdf(), brasao = await fetch('brasao.jpg').then(function (r) { return r.ok ? r.arrayBuffer() : null; }).catch(function () { return null; }), arqs = [];
    for (var i = 0; i < d.arquivos.length; i++) arqs.push({ rotulo: DOCS[d.arquivos[i].tipo], nome: d.arquivos[i].nome, bytes: new Uint8Array(await d.arquivos[i].blob.arrayBuffer()) });
    var quando = new Date(agora() - 3 * 3600000).toISOString().replace(/^(\d+)-(\d+)-(\d+)T(\d+:\d+).*/, '$3/$2/$1 $4');
    var u = await montarProcesso(P, F.folha(d, CFG, quando), arqs, brasao && new Uint8Array(brasao));
    return u.length > LIMITE.unico ? '' : await base64(new Blob([u]));
  } catch (e) { console.warn('PDF único não montado: ' + (e && e.message)); return ''; }
}
/** O mesmo conteúdo enviado de novo usa o mesmo código (o servidor não duplica); mudou alguma coisa, é outro envio. */
function codigoDoEnvio(d) {
  var a = JSON.stringify(d, function (k, v) { return k === 'blob' ? undefined : v; });
  if (a !== ULTIMO.assinatura) ULTIMO = { assinatura: a, envio: Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(16)), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('') };
  return ULTIMO.envio;
}
function enviar() {
  var d = dadosAtuais(), erros = F.regra(d, CFG.cursos);
  pintarErros(erros);
  if (Object.keys(erros).length) { if (!document.querySelector('.campo.ruim')) falhaGeral(erros[Object.keys(erros)[0]]); return; }
  var veu = h('div', { class: 'enviando', role: 'alertdialog', 'aria-label': 'Enviando' }, [h('div', {}, [h('div', { class: 'carrega', text: 'Enviando…' }), h('p', { style: 'margin:8px 0 0', text: d.arquivos.length ? 'Os documentos podem levar até 2 minutos para subir. Não feche esta página.' : 'Não feche esta página.' })])]);
  document.body.appendChild(veu);
  var pacote = { envio: codigoDoEnvio(d), dados: Object.assign({}, D), arquivos: [] };
  Promise.all(d.arquivos.map(function (a) { return base64(a.blob).then(function (b) { return { tipo: a.tipo, nome: a.nome, base64: b }; }); })).then(function (arqs) {
    pacote.arquivos = arqs;
    return pdfUnico(d);
  }).then(function (unico) {
    pacote.unico = unico;
    var tentar = function (n) { return api(F.acao, pacote, 180).then(function (r) { return r.ocupado && n < 3 ? new Promise(function (ok) { setTimeout(ok, 3000 + Math.random() * 3000); }).then(function () { return tentar(n + 1); }) : r; }); };
    return tentar(0);
  }).then(function (r) {
    veu.remove();
    if (r.erros) { pintarErros(r.erros); if (!document.querySelector('.campo.ruim')) falhaGeral(r.erro); return; }
    if (!r.ok) return falhaGeral(r.erro || 'O envio não foi gravado. Tente de novo.');
    var recibo = { protocolo: r.protocolo, data: r.data, email: D.email, emailEnviado: r.emailEnviado !== false, substituiu: !!r.substituiu, linhas: [['Data e hora', r.data]].concat(F.resumo(d)) };
    try { sessionStorage.setItem(F.chave + '_recibo', JSON.stringify(recibo)); } catch (e) { /* a confirmação também vai por e-mail */ }
    ULTIMO = { assinatura: '', envio: '' };
    F.depois(); guardarRascunho();
    history.pushState({}, '', '#confirmacao'); telaRecibo(recibo);
  }).catch(function (e) {
    veu.remove();
    falhaGeral(e && e.message === 'leitura' ? 'Um dos arquivos não pôde ser lido. Tire e anexe de novo.' : e && !e.rede ? e.message : 'A confirmação não chegou. Verifique a internet e toque em enviar de novo: se o primeiro envio já tiver chegado, nada fica repetido.');
  });
}

/* ---------- telas ---------- */
function telaRecibo(r) {
  mostrar([h('div', { class: 'recibo' }, [
    h('h1', { id: 'recibo', tabindex: '-1', text: F.recebido }), h('p', { style: 'margin:8px 0 0', text: 'Seu protocolo é a sua matrícula:' }), h('div', { class: 'cod', text: r.protocolo }),
    r.substituiu ? h('p', {}, [h('b', { text: 'Este envio ficou no lugar do anterior, do mesmo componente.' })]) : null,
    h('p', { text: r.emailEnviado ? 'Mandamos a confirmação para ' + r.email + '. Se não achar, olhe a caixa de spam.' : 'O e-mail de confirmação não saiu, mas o envio está gravado. Salve esta página.' }),
    h('p', { text: F.aviso() }),
    h('dl', {}, r.linhas.filter(function (l) { return l[1]; }).map(function (l) { return h('div', {}, [h('dt', { text: l[0] }), h('dd', { text: l[1] })]); }))]),
    h('div', { class: 'acoes' }, [h('button', { class: 'btn sec', text: 'Imprimir ou salvar em PDF', onclick: function () { window.print(); } }),
      h('button', { class: 'btn', text: F.outro, onclick: function () { history.replaceState({}, '', location.pathname); telaFormulario(); window.scrollTo(0, 0); } }),
      h('a', { class: 'btn sec', href: './', text: 'Terminei', onclick: esquecer })])]);
  window.scrollTo(0, 0); document.getElementById('recibo').focus({ preventScroll: true });
}
function telaFormulario() {
  if (janelaDe(CFG, F.nome, agora()) !== 'aberta') return telaFechada(F.nome, F.ini, F.fim, telaFormulario);
  CAMPOS = {}; ERROS = {};
  var f = h('form', { novalidate: true, onsubmit: function (ev) { ev.preventDefault(); enviar(); } }, F.partes().concat([
    h('div', { class: 'resumo-erros', id: 'resumo-erros', role: 'alert', hidden: true }), h('button', { class: 'btn cheio', type: 'submit', text: F.botao })]));
  mostrar([h('div', { class: 'titulo' }, [h('h1', { text: F.titulo }), h('p', { class: 'sub', text: F.explica() })]), f]);
  f.addEventListener('input', function () { carregarPdf().catch(function () { /* tenta de novo ao enviar */ }); }, { once: true });
  if (F.aoAbrir) F.aoAbrir();
}
function abrirFormulario(def) {
  F = def;
  iniciar(function () {
    D = lerGuardado(F.chave) || {};
    var r = lerGuardado(F.chave + '_recibo');
    if (location.hash === '#confirmacao' && r) return telaRecibo(r);
    if (location.hash) history.replaceState({}, '', location.pathname);
    telaFormulario();
  });
  window.onpopstate = function () { var r = lerGuardado(F.chave + '_recibo'); if (!CFG) return; if (location.hash === '#confirmacao' && r) telaRecibo(r); else if (!location.hash) telaFormulario(); };
}

/* ---------- identificação: matrícula e data de nascimento trazem os dados do estudante ---------- */
// ID.o = { achou(r): preenche a página; esquecer(): tira os dados do estudante anterior; lembra(): tenta usar o rascunho; nao: [título, texto]; semRede: texto }
var ID = { chave: '', caixa: null, o: null };
function chaveDoEstudante() { var e = errosDeQuem(D); return e.matricula || e.nascimento ? '' : normMatricula(D.matricula) + ' ' + soDigitos(D.nascimento); }
function mostrarBusca(classe, titulo, textos) { ID.caixa.className = 'busca ' + classe; ID.caixa.innerHTML = ''; [titulo ? h('b', { text: titulo }) : null].concat((textos || []).map(function (t) { return t ? h('span', { text: t }) : null; })).forEach(function (n) { if (n) ID.caixa.appendChild(n); }); }
function procurar() {
  var k = chaveDoEstudante(), o = ID.o;
  if (k === ID.chave) return;
  ID.chave = k;
  if (D.achado && D.achado !== k) { delete D.achado; o.esquecer(); guardarRascunho(); }
  if (!k) return mostrarBusca('');
  if (D.achado === k && o.lembra && o.lembra()) return;
  mostrarBusca('', '', ['Procurando seus dados…']);
  api('identificar', { para: F.acao, matricula: D.matricula, nascimento: D.nascimento }, 15).then(function (r) {
    if (ID.chave !== k) return;      // a pessoa já mudou os números
    if (r.fechado) return telaFormulario();
    if (r.achou) { D.achado = k; o.achou(r); guardarRascunho(); }
    else if (r.travado) mostrarBusca('nao', 'Muitas tentativas com esta matrícula.', ['Espere 10 minutos e tente de novo.']);
    else mostrarBusca('nao', o.nao[0], [o.nao[1]]);
  }).catch(function () { if (ID.chave === k) { ID.chave = ''; mostrarBusca('nao', 'Não deu para buscar seus dados agora.', [o.semRede]); } });
}
function identificacao(o) {
  ID = { chave: '', caixa: h('div', { class: 'busca', role: 'status' }), o: o };
  return h('section', { class: 'parte' }, [h('h2', { text: '1. Identificação' }), h('p', { class: 'dica', style: 'margin:6px 0 0', text: o.dica }),
    texto('matricula', 'Matrícula', { max: 30, maiusculas: 'characters', dica: 'O número que aparece no SUAP. Ela também é o seu protocolo.', aoSair: procurar }),
    texto('nascimento', 'Data de nascimento', { teclado: 'numeric', max: 10, auto: 'bday', formato: mascaraData, dica: 'Só os números. Exemplo: 05/03/2006.', aoDigitar: function () { if ((D.nascimento || '').length === 10) procurar(); }, aoSair: procurar }), ID.caixa]);
}
/** Põe o que veio do servidor nos campos da tela. */
function pintarCampos(ids) { ids.forEach(function (k) { var i = document.getElementById('c-' + k); if (!i) return; i.value = D[k] || ''; if (D[k]) conferirCampo(k, false); }); }

/* ---------- partes comuns aos dois formulários ---------- */
function mascaraCpf(v) { var d = v.replace(/\D/g, '').slice(0, 11); return d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3}\.\d{3})(\d)/, '$1.$2').replace(/^(\d{3}\.\d{3}\.\d{3})(\d)/, '$1-$2'); }
function mascaraData(v) { var d = v.replace(/\D/g, '').slice(0, 8); return d.replace(/^(\d{2})(\d)/, '$1/$2').replace(/^(\d{2}\/\d{2})(\d)/, '$1/$2'); }
function privacidade() {
  return h('div', { class: 'aviso privado' }, [h('p', {}, [h('b', { text: 'Seus dados (LGPD). ' }), 'Usamos os dados e os documentos só para este edital. Eles ficam em uma conta institucional da Gerência de Ensino, com acesso da Gerência, da coordenação do curso e do colegiado. Para corrigir ou tirar dúvidas, escreva para ' + CFG.contato + '.'])]);
}

// Funções usadas por todas as páginas.
var CFG = null, DIF = 0, ESPERA = null;       // DIF: relógio do servidor menos o do aparelho; ESPERA: página fechada esperando a hora de abrir

/** Cria um elemento: h('div', {class:'x', text:'oi', onclick: f}, [filhos]) */
function h(tag, attrs, filhos) {
  var el = document.createElement(tag);
  Object.keys(attrs || {}).forEach(function (k) {
    var v = attrs[k];
    if (v === null || v === undefined || v === false) return;
    if (k.slice(0, 2) === 'on') el[k] = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'value' || k === 'checked' || k === 'disabled') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  });
  [].concat(filhos || []).forEach(function (f) { if (f) el.appendChild(typeof f === 'string' ? document.createTextNode(f) : f); });
  return el;
}
function mostrar(nos) { var m = document.querySelector('main'); m.innerHTML = ''; [].concat(nos).forEach(function (n) { if (n) m.appendChild(n); }); }
function agora() { return Date.now() + DIF; }
function semestreTexto() { var p = CFG.semestre.split('/'); return p[1] + 'º semestre de ' + p[0]; }
/** '13/01/2027 00:00' -> '13/01/2027, 0h'; '22/01/2027 23:59' -> '22/01/2027, 23h59' */
function dataHora(t) { var m = t.match(/^(\S+) (\d\d):(\d\d)$/); return m ? m[1] + ', ' + Number(m[2]) + 'h' + (m[3] === '00' ? '' : m[3]) : t; }
/** '13/01/2027 00:00' e '22/01/2027 23:59' -> '13/01 a 22/01/2027'; o mesmo dia -> '23/02/2027' */
function deAte(a, b) { a = a.slice(0, 10); b = b.slice(0, 10); return a === b ? a : (a.slice(6) === b.slice(6) ? a.slice(0, 5) : a) + ' a ' + b; }

/** Chama o servidor. Texto JSON simples, sem cabeçalhos especiais, para o navegador não bloquear. */
function api(acao, dados, segundos) {
  if (!CFG.servidor || /COLE_AQUI/.test(CFG.servidor)) return Promise.reject(new Error('O servidor do site ainda não foi ligado.'));
  var ctrl = new AbortController(), t = setTimeout(function () { ctrl.abort(); }, (segundos || 20) * 1000);
  return fetch(CFG.servidor, { method: 'POST', body: JSON.stringify(Object.assign({ acao: acao }, dados || {})), signal: ctrl.signal })
    .then(function (r) { if (!r.ok) throw new Error('resposta ' + r.status); return r.json(); })
    .then(function (j) { clearTimeout(t); return j; }, function (e) { clearTimeout(t); e.rede = true; throw e; });
}

/** A faixa amarela do modo de teste, só enquanto ele vale. */
function faixa() {
  var f = document.querySelector('.faixa-teste'), v = emTeste(CFG, agora());
  if (f && !v) f.remove();
  if (v && !f) document.querySelector('main').before(h('p', { class: 'faixa-teste', text: 'Site em teste. O que for enviado agora não vale como pedido.' }));
}
/** As datas do servidor (a Gerência pode mudá-las em gestor.html) valem mais do que as do config.json. Diz se algo mudou. */
function usarDatas(r) {
  var antes = JSON.stringify(CFG);
  Object.assign(CFG, r.datas || {}); if (r.teste === false) CFG.teste = false;
  return JSON.stringify(CFG) !== antes;
}
/** Lê o config.json, monta topo e rodapé e chama desenhar(). */
function iniciar(desenhar, inicio) {
  mostrar(h('div', { class: 'carrega', text: 'Carregando…' }));
  fetch('config.json?' + Date.now()).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (c) {
    CFG = c;
    document.body.insertBefore(h('header', { class: 'topo' }, [h('a', { href: './' }, [h('b', { text: inicio ? 'IFTO Campus Gurupi' : 'Aproveitamento de Estudos e Exame de Proficiência' }), h('span', { text: inicio ? 'Gerência de Ensino' : 'IFTO Campus Gurupi, ' + semestreTexto() })])]), document.body.firstChild);
    document.body.appendChild(h('footer', {}, ['Dúvidas: ', h('a', { href: 'mailto:' + c.contato, text: c.contato })]));
    var pronto = false, mexeu = false, desenha = function () { pronto = true; clearInterval(ESPERA); faixa(); desenhar(); }, abre = function () { if (!pronto) desenha(); };
    ['input', 'click'].forEach(function (x) { document.addEventListener(x, function () { mexeu = true; }, { once: true }); });
    // o relógio e as datas que valem são os do servidor; sem resposta em 3 segundos, a página abre com o que tem (o servidor confere de novo no envio)
    setTimeout(abre, 3000);
    api('hora').then(function (r) { if (r.agora) DIF = r.agora - Date.now(); var mudou = usarDatas(r); if (!pronto || (mudou && !mexeu)) desenha(); }, abre);
  }).catch(function () {
    mostrar(h('div', { class: 'fechado' }, [h('h2', { text: 'A página não carregou' }), h('p', { text: 'Verifique a internet e tente de novo.' }), h('button', { class: 'btn', text: 'Tentar de novo', onclick: function () { location.reload(); } })]));
  });
}

/** Página do formulário fora do prazo. Se a pessoa chegou antes da hora, a página abre sozinha na hora certa. */
function telaFechada(nome, ini, fim, abrir) {
  var j = janela(CFG[ini], CFG[fim], agora());
  mostrar(h('div', { class: 'fechado' }, [
    h('h1', { style: 'font-size:1.6rem;margin-bottom:10px', text: j === 'antes' ? 'O ' + nome + ' ainda não abriu' : 'O prazo do ' + nome + ' terminou' }),
    h('p', { text: j === 'antes' ? 'Abre em ' + dataHora(CFG[ini]) + ' e vai até ' + dataHora(CFG[fim]) + '.' : 'Ficou aberto de ' + dataHora(CFG[ini]) + ' até ' + dataHora(CFG[fim]) + '. Não aceitamos pedidos por e-mail nem presenciais.' }),
    h('p', { text: 'Os resultados saem no portal do Campus Gurupi.' }),
    h('div', { class: 'acoes' }, [h('a', { class: 'btn', href: './', text: 'Ver o cronograma' }), h('a', { class: 'btn sec', href: CFG.portal, text: 'Ir para o portal' })])
  ]));
  clearInterval(ESPERA);
  if (j === 'antes') ESPERA = setInterval(function () { if (janela(CFG[ini], CFG[fim], agora()) === 'aberta') { clearInterval(ESPERA); abrir(); } }, 5000);
}

// O que as páginas com login (gestor.html e parecer.html) têm em comum: sessão, avisos, botões e arquivos para baixar.
// Cada página define telaEntrada(erro), para onde a sessão vencida volta.
var TOKEN = '', SESSAO = 'ae_area';

/** Retoma a sessão guardada nesta aba do navegador. nome = onde ela fica guardada. */
function retomar(nome) { SESSAO = nome; try { TOKEN = sessionStorage.getItem(SESSAO) || ''; } catch (e) { TOKEN = ''; } }
function lembrar(t) { TOKEN = t || ''; try { if (t) sessionStorage.setItem(SESSAO, t); else sessionStorage.removeItem(SESSAO); } catch (e) { /* só não lembra */ } }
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
function buscarArquivos(id) {
  var pedir = function (vez) { return chamar('arquivos', { id: id }, 180).catch(function (e) { if (!e.rede || vez > 2) throw e; return new Promise(function (ok) { setTimeout(ok, 1500 * vez); }).then(function () { return pedir(vez + 1); }); }); };
  return pedir(1).then(function (r) { return r.arquivos.map(function (a) { return { nome: a.nome, bytes: bytesDe(a.base64) }; }); });
}
function pegarPdfLib() { return lib('pdf-lib.min.js', 'PDFLib'); }
function mega(n) { return (n / 1048576).toFixed(1).replace('.', ',') + ' MB'; }
function plural(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }

// O PDF único que vai para o SEI: folha do pedido (com o índice das páginas) e os documentos em ordem.
// Usa a biblioteca lib/pdf-lib.min.js. Funciona no navegador e no Node (testes e prévia).

var ORGAO = ['MINISTÉRIO DA EDUCAÇÃO', 'SECRETARIA DE EDUCAÇÃO PROFISSIONAL E TECNOLÓGICA', 'INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO TOCANTINS', 'CAMPUS GURUPI'];

// O protocolo é a matrícula do estudante.
function folhaDoRequerimento(d, c, quando) {
  var ae = d.tipo === 'aproveitamento', disc = function (k) { return limpa(d[k + 'nome']) ? limpa(d[k + 'nome']) + ' (nota ' + limpa(d[k + 'nota']) + ', carga horária ' + limpa(d[k + 'ch']) + ' h)' : ''; };
  return { titulo: ae ? 'REQUERIMENTO DE APROVEITAMENTO DE ESTUDOS' : 'REQUERIMENTO DE EXAME DE PROFICIÊNCIA', protocolo: normMatricula(d.matricula), quando: quando, edital: textoDoEdital(c), partes: [
    ['Estudante', [['Nome completo', limpa(d.nome)], ['Data de nascimento', d.nascimento], ['CPF', d.cpf], ['Curso', d.curso], ['Endereço de e-mail', limpa(d.email)], ['Telefone (WhatsApp)', limpa(d.telefone)],
      ['Pedido feito por', d.solicitante === 'representante' ? limpa(d.repNome) + ', representante legal. Documento: ' + limpa(d.repDocumento) : 'Estudante']]],
    ['Pedido', [['Tipo', TIPOS[d.tipo]], ['Componente curricular', limpa(d.componente)], ['Ano ou período', limpa(d.periodo)]].concat(ae ? [] : [['Justificativa', d.justificativa], ['Confirmações', Object.keys(CONFIRMACOES).map(function (k) { return CONFIRMACOES[k]; }).join('.\n') + '.']])],
    ae ? ['O que foi cursado', [['Instituição de ensino', limpa(d.instituicao) + ' (' + limpa(d.sigla) + ')'], ['Curso de origem', limpa(d.cursoOrigem)], ['Disciplina 1', disc('d1')], ['Disciplina 2', disc('d2')]]] : null,
    ['Declarações', [['O requerente marcou', 'Li as orientações.\nLi o edital e aceito suas normas.']]]].filter(Boolean) };
}
function folhaDoRecurso(d, c, quando) {
  return { titulo: 'RECURSO CONTRA O RESULTADO PRELIMINAR', protocolo: normMatricula(d.matricula), quando: quando, edital: textoDoEdital(c), partes: [
    ['Estudante', [['Nome completo', limpa(d.nome)], ['Curso', d.curso], ['Endereço de e-mail', limpa(d.email)]]],
    ['Recurso', [['Tipo de pedido', TIPOS[d.tipo]], ['Componente curricular', limpa(d.componente)], ['Requerimento enviado em', d.enviado], ['Fundamentação', d.fundamentacao]]]] };
}
/** O comprovante dos pareceres. l = pedidos e recursos já respondidos (com recurso: sim ou não), na ordem em que saem. */
function folhaDosPareceres(l, c, quando) {
  return { titulo: 'PARECERES DOS PROFESSORES', rotulo: 'Pareceres', protocolo: String(l.length), quando: quando, verbo: 'Gerado em ', pe: 'Pareceres dos professores', edital: textoDoEdital(c), partes: l.map(function (o, i) {
    var x = o.parecer;
    return [(i + 1) + '. ' + o.nome.slice(0, 70), [['Matrícula e curso', o.matricula + ', ' + o.curso], [o.recurso ? 'Recurso' : 'Pedido', TIPOS[o.tipo] + ': ' + o.componente], ['Resultado', x.resultado + (x.nota ? ', nota ' + x.nota : '')], ['Observação', x.observacao],
      ['Professor(a)', x.professor + ' (' + x.email + '), em ' + x.respondido], ['Coordenação', x.confirmado ? 'Confirmado por ' + x.por + ', em ' + x.confirmado : 'Ainda não confirmou']]];
  }) };
}
function textoDoEdital(c) { return c.edital || 'Edital de Aproveitamento de Estudos e Exame de Proficiência, semestre ' + c.semestre; }

/**
 * P = PDFLib; folha = acima; arquivos = [{rotulo, nome, bytes: Uint8Array}]; brasao = Uint8Array de um JPG, ou nada.
 * Arquivo protegido por senha ou com defeito não entra: a folha diz qual foi, e ele continua na pasta, como original.
 */
async function montarProcesso(P, folha, arquivos, brasao) {
  var saida = await P.PDFDocument.create(), itens = [];
  for (var i = 0; i < arquivos.length; i++) itens.push(await abrirArquivo(P, saida, arquivos[i]));
  var fontes = { n: await saida.embedFont(P.StandardFonts.Helvetica), b: await saida.embedFont(P.StandardFonts.HelveticaBold) }, img = brasao ? await saida.embedJpg(brasao).catch(function () { return null; }) : null;
  // a folha é desenhada duas vezes: a primeira só para saber quantas páginas ela ocupa e numerar o índice
  var ocupa = desenharFolha(P, await P.PDFDocument.create(), fontes, null, folha, itens, 1, true);
  desenharFolha(P, saida, fontes, img, folha, itens, ocupa, false);
  itens.forEach(function (it) { it.paginas.forEach(function (pg) { saida.addPage(pg); }); if (it.foto) paginaDaFoto(saida, it.foto); });
  saida.setTitle(folha.titulo + ' - ' + folha.protocolo); saida.setProducer('Site do edital de Aproveitamento de Estudos - IFTO Campus Gurupi');
  return saida.save();
}
/** Vários PDFs num só, na ordem (os documentos de todos os pedidos de um estudante). O que não abrir volta em "faltaram". */
async function juntarPdfs(P, arquivos) {
  var saida = await P.PDFDocument.create(), faltaram = [];
  for (var i = 0; i < arquivos.length; i++) {
    var it = await abrirArquivo(P, saida, arquivos[i]);
    it.paginas.forEach(function (pg) { saida.addPage(pg); }); if (it.foto) paginaDaFoto(saida, it.foto);
    if (!it.quantas) faltaram.push(it.nome);
  }
  return { bytes: await saida.save(), faltaram: faltaram };
}
async function abrirArquivo(P, saida, a) {
  var it = { rotulo: a.rotulo, nome: a.nome, paginas: [], foto: null };
  try {
    if (a.bytes[0] === 0x25) { var org = await P.PDFDocument.load(a.bytes); it.paginas = await saida.copyPages(org, org.getPageIndices()); }
    else it.foto = a.bytes[0] === 0xFF ? await saida.embedJpg(a.bytes) : await saida.embedPng(a.bytes);
  } catch (e) { it.paginas = []; it.foto = null; }
  it.quantas = it.foto ? 1 : it.paginas.length;
  return it;
}
/** Foto numa página A4, deitada quando a foto é deitada. */
function paginaDaFoto(saida, foto) {
  var deitada = foto.width > foto.height, L = deitada ? 842 : 595, A = deitada ? 595 : 842, e = Math.min((L - 40) / foto.width, (A - 40) / foto.height), w = foto.width * e, h = foto.height * e;
  saida.addPage([L, A]).drawImage(foto, { x: (L - w) / 2, y: (A - h) / 2, width: w, height: h });
}

/** Desenha a folha e devolve quantas páginas ela ocupa. */
function desenharFolha(P, doc, F, img, folha, itens, ocupa, ensaio) {
  var L = 595, A = 842, M = 56, COL = 138, verde = P.rgb(.12, .43, .18), preto = P.rgb(.1, .1, .1), cinza = P.rgb(.35, .35, .35), linha = P.rgb(.8, .84, .8), pgs = [], pg, y;
  var sabe = {}; F.n.getCharacterSet().forEach(function (k) { sabe[k] = 1; });
  var limpo = function (t) { return Array.from(String(t == null ? '' : t).normalize('NFC').replace(/[\t\u00a0]/g, ' ').replace(/\u2011/g, '-')).map(function (x) { return sabe[x.codePointAt(0)] ? x : x === '\n' ? x : /\p{M}|\u200d|\ufe0f|\r/u.test(x) ? '' : '?'; }).join(''); };
  var nova = function () { pg = ensaio ? null : doc.addPage([L, A]); pgs.push(pg); y = A - 50; };
  var escreve = function (t, x, yy, tam, f, cor) { if (pg) pg.drawText(t, { x: x, y: yy, size: tam, font: f, color: cor || preto }); };
  var centro = function (t, tam, f, cor) { t = limpo(t); escreve(t, (L - f.widthOfTextAtSize(t, tam)) / 2, y, tam, f, cor); };
  var quebrar = function (t, larg, tam, f) {
    var r = [];
    limpo(t).split('\n').forEach(function (p) {
      var l = '';
      p.split(' ').forEach(function (w) {
        while (f.widthOfTextAtSize(w, tam) > larg) { var n = w.length; while (n > 1 && f.widthOfTextAtSize(w.slice(0, n), tam) > larg) n--; if (l) { r.push(l); l = ''; } r.push(w.slice(0, n)); w = w.slice(n); }
        if (f.widthOfTextAtSize(l ? l + ' ' + w : w, tam) > larg) { r.push(l); l = w; } else l = l ? l + ' ' + w : w;
      });
      r.push(l);
    });
    return r;
  };
  var cabe = function (alt) { if (y - alt < 62) nova(); };
  var titulo = function (t) { cabe(60); y -= 9; if (pg) pg.drawRectangle({ x: M, y: y - 6, width: L - 2 * M, height: 20, color: P.rgb(.91, .96, .91) }); escreve(limpo(t), M + 8, y, 11, F.b, verde); y -= 21; };
  var par = function (rotulo, valor) {
    if (!String(valor || '').trim()) return;
    var ls = quebrar(valor, L - 2 * M - COL - 8, 10.5, F.n), lr = quebrar(rotulo, COL - 14, 9.5, F.n);
    cabe(Math.min(ls.length, 3) * 14 + 6);
    lr.forEach(function (l, i) { escreve(l, M + 8, y - i * 12, 9.5, F.n, cinza); });
    ls.forEach(function (l, i) { if (i) { y -= 14; if (y < 62) nova(); } escreve(l, M + COL, y, 10.5, F.n); });
    y -= Math.max(0, (lr.length - ls.length) * 12) + 5.5;
    if (pg) pg.drawLine({ start: { x: M, y: y }, end: { x: L - M, y: y }, thickness: .5, color: linha });
    y -= 12.5;
  };
  nova();
  if (img && pg) pg.drawImage(img, { x: L / 2 - 20, y: y - 34, width: 40, height: 40 * img.height / img.width });
  y -= 48; ORGAO.forEach(function (t) { centro(t, 8, F.n, cinza); y -= 11; });
  y -= 14; centro(folha.titulo, 13.5, F.b); y -= 16; centro(folha.edital, 9.5, F.n, cinza); y -= 18;
  if (pg) pg.drawRectangle({ x: M, y: y - 26, width: L - 2 * M, height: 34, borderColor: verde, borderWidth: 1.2 });
  escreve(folha.rotulo || 'Protocolo (matrícula)', M + 10, y - 13, 9.5, F.n, cinza); escreve(limpo(folha.protocolo), M + 112, y - 15, 15, F.b, verde);
  var q = limpo((folha.verbo || 'Enviado em ') + folha.quando); escreve(q, L - M - 10 - F.n.widthOfTextAtSize(q, 10.5), y - 13, 10.5, F.n); y -= 40;
  folha.partes.forEach(function (p) { titulo(p[0]); p[1].forEach(function (x) { par(x[0], x[1]); }); });
  if (itens.length) {
    titulo('Documentos deste arquivo'); var n = ocupa;
    itens.forEach(function (it) {
      var onde = it.quantas === 0 ? 'NÃO ENTROU neste PDF (arquivo protegido ou com defeito). Abra o original na pasta do pedido.' : it.quantas === 1 ? 'página ' + (n + 1) : 'páginas ' + (n + 1) + ' a ' + (n + it.quantas);
      n += it.quantas; par(it.rotulo, it.nome + (it.quantas ? ' (' + onde + ')' : '\n' + onde));
    });
  }
  pgs.forEach(function (p, i) { if (p) { var t = limpo('Folha ' + (i + 1) + ' de ' + pgs.length + '. ' + (folha.pe || 'Matrícula ' + folha.protocolo) + '. Contém dados pessoais: no SEI, use acesso restrito.'); p.drawText(t, { x: (L - F.n.widthOfTextAtSize(t, 8)) / 2, y: 34, size: 8, font: F.n, color: cinza }); } });
  return pgs.length;
}
if (typeof module !== 'undefined') module.exports = { montarProcesso: montarProcesso, juntarPdfs: juntarPdfs, textoDoEdital: textoDoEdital, folhaDoRequerimento: folhaDoRequerimento, folhaDoRecurso: folhaDoRecurso, folhaDosPareceres: folhaDosPareceres };

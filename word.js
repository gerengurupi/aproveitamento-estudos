// Os arquivos Word (.docx): o resultado de todos os cursos, no formato do publicado em 2026/2, e a ficha de um estudante.
// Feitos para copiar e colar no SEI: Times New Roman 12 e tabelas simples. O .docx é um zip de XML, montado com lib/jszip.min.js.
// Funciona no navegador e no Node (testes e pasta de exemplos).

var TIPO_WORD = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

function xmlWord(s) { return String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function trecho(t, negrito, tam, italico) {
  return String(t == null ? '' : t).split('\n').map(function (l, i) {
    return '<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>' + (negrito ? '<w:b/>' : '') + (italico ? '<w:i/>' : '') + '<w:sz w:val="' + (tam || 24) + '"/></w:rPr>' + (i ? '<w:br/>' : '') + '<w:t xml:space="preserve">' + xmlWord(l) + '</w:t></w:r>';
  }).join('');
}
/** o = {alinhar, antes, depois, fundo, junto: não separar do próximo parágrafo} */
function paragrafo(conteudo, o) {
  o = o || {};
  return '<w:p><w:pPr>' + (o.junto ? '<w:keepNext/>' : '') + (o.fundo ? '<w:shd w:val="clear" w:color="auto" w:fill="E6E6E6"/>' : '') + '<w:spacing w:before="' + (o.antes || 0) + '" w:after="' + (o.depois === undefined ? 120 : o.depois) + '"/><w:jc w:val="' + (o.alinhar || 'left') + '"/></w:pPr>' + conteudo + '</w:p>';
}
/** L = larguras das colunas (somam 9600, a largura útil da folha). linhas = [[{ t: texto, negrito, fundo, meio: centrado na altura, junta: 'inicio' ou 'segue' (células unidas para baixo) }]]. cabecalho = true repete a primeira linha em cada página. */
function grade(L, linhas, tam, cabecalho) {
  var borda = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(function (l) { return '<w:' + l + ' w:val="single" w:sz="4" w:space="0" w:color="000000"/>'; }).join(''), lado = tam ? 60 : 100;
  var celula = function (c, i) { return '<w:tc><w:tcPr><w:tcW w:w="' + L[i] + '" w:type="dxa"/>' + (c.junta ? '<w:vMerge' + (c.junta === 'inicio' ? ' w:val="restart"' : '') + '/>' : '') + (c.fundo ? '<w:shd w:val="clear" w:color="auto" w:fill="F2F2F2"/>' : '') + (c.meio ? '<w:vAlign w:val="center"/>' : '') + '</w:tcPr>' + paragrafo(trecho(c.t, c.negrito, tam), { depois: 0 }) + '</w:tc>'; };
  return '<w:tbl><w:tblPr><w:tblW w:w="9600" w:type="dxa"/><w:tblBorders>' + borda + '</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="40" w:type="dxa"/><w:left w:w="' + lado + '" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="' + lado + '" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>' + L.map(function (x) { return '<w:gridCol w:w="' + x + '"/>'; }).join('') + '</w:tblGrid>' +
    linhas.map(function (l, i) { return '<w:tr><w:trPr><w:cantSplit/>' + (cabecalho && !i ? '<w:tblHeader/>' : '') + '</w:trPr>' + l.map(celula).join('') + '</w:tr>'; }).join('') + '</w:tbl>';
}
/** linhas = [[rótulo, valor]]. As sem valor ficam de fora, a não ser no quadro para preencher (branco = true). */
function tabelaWord(linhas, branco) {
  return grade([3300, 6300], linhas.filter(function (l) { return l && (branco || String(l[1] || '').trim()); }).map(function (l) { return [{ t: l[0], negrito: true, fundo: true }, { t: l[1] }]; }));
}

/** 'Física Aplicada I (60h)' e 60 + 30 horas cursadas -> '90 h cursadas para um componente de 60 h (150%)' */
function cargaHoraria(p) {
  var m = /\((\d+)\s*h\)\s*$/i.exec(p.componente), feitas = p.disciplinas.reduce(function (s, d) { return s + (Number(d.ch) || 0); }, 0);
  return !feitas ? '' : m ? feitas + ' h cursadas para um componente de ' + Number(m[1]) + ' h (' + Math.floor(feitas / Number(m[1]) * 100) + '%)' : feitas + ' h cursadas';
}
function linhasDoPedido(p) {
  return [[/ano/.test(p.periodo) ? 'Ano' : 'Período', p.periodo], ['Data do pedido', p.data]].concat(p.tipo === 'aproveitamento' ?
    [['Instituição de ensino', p.instituicao + (p.sigla ? ' (' + p.sigla + ')' : '')], ['Curso de origem', p.cursoOrigem]].concat(p.disciplinas.map(function (d, i) { return ['Disciplina ' + (i + 1), d.nome + '\nNota: ' + d.nota + '. Carga horária: ' + d.ch + ' h.']; }), [['Carga horária informada', cargaHoraria(p)]]) :
    [['Justificativa', p.justificativa], ['O estudante confirmou', String(p.confirmacoes || '').split('; ').filter(Boolean).join('\n')]], [['Documentos enviados', p.docs.join('\n')]]);
}
/** O que o professor respondeu no site ou, se ainda não respondeu, o quadro em branco. Os mínimos são os do edital. */
function quadroDoProfessor(p) {
  if (p.parecer && p.parecer.respondido) return linhasDoParecer(p.parecer);
  return (p.tipo === 'aproveitamento' ? [['Carga horária equivalente (mínimo de 75%)', '(   ) Sim   (   ) Não'], ['Conteúdo equivalente (mínimo de 75%)', '(   ) Sim   (   ) Não'], ['Parecer', '(   ) Deferido   (   ) Indeferido'], ['Justificativa', '\n']] :
    [['Data e horário do exame', ''], ['Nota (mínimo de 6,0)', ''], ['Resultado', '(   ) Aprovado   (   ) Reprovado   (   ) Não compareceu'], ['Observações', '\n']]).concat([['Professor(a)', '']]);
}

function linhasDoParecer(x) {
  return [['Resultado', x.resultado], ['Nota', x.nota], ['Observação', x.observacao], ['Professor(a)', x.professor + ' (' + x.email + '), em ' + x.respondido], ['Coordenação', x.confirmado ? 'Confirmado por ' + x.por + ', em ' + x.confirmado : 'Ainda não confirmou']].filter(function (l) { return l[1]; });
}

/**
 * e = { nome, matricula, curso, email, telefone, representante, docRepresentante, pedidos: [...], recursos: [...] } (como vêm do servidor)
 * c = o config.json. Devolve Promise de Uint8Array.
 */
function fichaDocx(JSZip, e, c) {
  var varios = e.pedidos.length > 1, tipos = Object.keys(TIPOS).filter(function (t) { return e.pedidos.some(function (p) { return p.tipo === t; }); }), n = 2;
  var corpo = paragrafo(trecho(textoDoEdital(c).toUpperCase(), true), { alinhar: 'center' }) + paragrafo(trecho((varios ? 'PEDIDOS' : 'PEDIDO') + ' DE ' + tipos.map(function (t) { return TIPOS[t]; }).join(' E ').toUpperCase(), true), { alinhar: 'center', depois: 240 }) +
    paragrafo(trecho('1. DADOS DO ESTUDANTE', true), { fundo: true, junto: true }) +
    tabelaWord([['Nome', e.nome], ['Protocolo (matrícula)', e.matricula], ['Curso', e.curso], ['Telefone (WhatsApp)', e.telefone], ['E-mail', e.email], ['Pedido feito por', e.representante ? e.representante + ', representante legal. Documento: ' + e.docRepresentante : '']]);
  e.pedidos.forEach(function (p) {
    corpo += paragrafo(trecho((n++) + '. ' + TIPOS[p.tipo].toUpperCase() + ': ' + p.componente, true), { fundo: true, antes: 360, junto: true }) + tabelaWord(linhasDoPedido(p)) +
      paragrafo(trecho(p.tipo === 'aproveitamento' ? 'Avaliação do professor' : 'Exame de proficiência', true), { antes: 240, junto: true }) + tabelaWord(quadroDoProfessor(p), true);
  });
  (e.recursos || []).forEach(function (r) {
    corpo += paragrafo(trecho((n++) + '. RECURSO: ' + r.componente, true), { fundo: true, antes: 360, junto: true }) + tabelaWord([['Tipo de pedido', TIPOS[r.tipo]], ['Data do recurso', r.data], ['Fundamentação', r.fundamentacao], ['Documentos enviados', r.docs.join('\n')]]) +
      paragrafo(trecho('Decisão do recurso', true), { antes: 240, junto: true }) + tabelaWord(r.parecer && r.parecer.respondido ? linhasDoParecer(r.parecer) : [['Decisão', '(   ) Deferido   (   ) Indeferido'], ['Justificativa', '\n'], ['Responsável', '']], true);
  });
  return docxDe(JSZip, corpo);
}

// como no resultado final do Edital 32/2026: o exame vem antes do aproveitamento
var SOLICITACAO = { proficiencia: 'Exame de Proficiência', aproveitamento: 'Aproveitamento de Componente Curricular' };
/** 'Bacharelado em X' -> 'Curso de Bacharelado em X'; 'Tecnólogo em X' -> 'Curso Tecnológico em X'; 'Técnico em X' -> 'Curso Técnico em X' */
function tituloDoCurso(c) { return 'Curso ' + (/^T[eé]c/.test(c) ? c.replace(/^Tecnólogo/, 'Tecnológico') : 'de ' + c); }
/** O que sai na tabela para um parecer confirmado; null se ainda falta. A nota do exame vai na Observação (escolha do dono, 30/12/2026). */
function saidaDoParecer(o) {
  var x = o.parecer; if (!x || !x.confirmado) return null;
  var nota = x.nota && 'Nota: ' + (/,/.test(x.nota) ? x.nota : x.nota + ',0') + (x.resultado === 'Indeferido' ? ' (mínimo de 6,0).' : '.');
  return { resultado: x.resultado.toUpperCase(), observacao: [nota, x.observacao].filter(Boolean).join(' ') };
}
/** k = 'pedidos', 'recursos' ou 'final' (o pedido, com o que mudou no recurso dele). */
function resultadoDe(o, k, recursos) {
  var s = saidaDoParecer(o), r = k === 'final' && recursos.filter(function (x) { return x.pedido === o.id; })[0]; if (!r) return s;
  var d = saidaDoParecer(r); if (!d || !s) return null;
  return d.resultado === 'DEFERIDO' ? { resultado: 'DEFERIDO', observacao: ('Recurso deferido. ' + d.observacao).trim() } : { resultado: s.resultado, observacao: (s.observacao + ' Recurso indeferido.').trim() };
}
function listaDo(k) { return k === 'recursos' ? 'recursos' : 'pedidos'; }
/** Quantas linhas o documento tem e quantas ainda saem em branco. */
function contaDoResultado(pedidos, recursos, k) { var l = k === 'recursos' ? recursos : pedidos; return { total: l.length, falta: l.filter(function (o) { return !resultadoDe(o, k, recursos); }).length }; }
/** Um número de ordem por estudante e tipo de pedido, uma linha por disciplina. Resultado e Observação só com o que já foi confirmado. */
function tabelaDoCurso(es, k) {
  var ordem = 0, linhas = [['Ordem', 'Nome', 'Solicitação', 'Disciplina', 'Resultado', 'Observação'].map(function (t) { return { t: t, negrito: true }; })];
  es.forEach(function (e) {
    Object.keys(SOLICITACAO).forEach(function (tipo) {
      e[listaDo(k)].filter(function (o) { return o.tipo === tipo; }).forEach(function (o, i, todos) {
        if (!i) ordem++;
        var s = resultadoDe(o, k, e.recursos) || { resultado: '', observacao: '' };
        var unida = function (x, negrito) { return { t: i ? '' : x, negrito: negrito, meio: true, junta: todos.length < 2 ? '' : i ? 'segue' : 'inicio' }; };
        linhas.push([unida(String(ordem)), unida(e.nome, true), unida(SOLICITACAO[tipo], true), { t: o.componente.replace(/ *\(\d+ *h\)$/i, ''), meio: true }, { t: s.resultado, negrito: true, meio: true }, { t: s.observacao, meio: true }]);
      });
    });
  });
  return grade([830, 1450, 1750, 1900, 1650, 2020], linhas, 22, true);
}
/** 'EDITAL Nº 32/2026/REI/IFTO, DE 13 DE JULHO DE 2026'. Enquanto o config.json não tem o edital, o número sai como lacuna. */
function tituloDoEdital(c) {
  var d = c.publicacao.split('/'), mes = 'janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro'.split(' ')[d[1] - 1];
  return (c.edital || 'Edital nº ____/' + d[2] + '/REI/IFTO, de ' + Number(d[0]) + ' de ' + mes + ' de ' + d[2]).toUpperCase();
}
var RESULTADO = { pedidos: { titulo: 'Resultado Preliminar', torna: 'torna público o ' }, recursos: { titulo: 'Decisão dos Recursos', torna: 'torna pública a ' }, final: { titulo: 'Resultado Final', torna: 'torna público o ' } };
/**
 * O documento do resultado, igual ao de 2026/2 (SEI 3299921), já com os pareceres confirmados. O que falta sai em branco.
 * cursos = na ordem do config.json (só entram os que têm k). es = todos os estudantes. k = 'pedidos' (preliminar), 'recursos' ou 'final'. c = o config.json. Devolve Promise de Uint8Array.
 */
function resultadoDocx(JSZip, cursos, es, k, c) {
  var R = RESULTADO[k], d = c.direcao, s = c.semestre.split('/'), n = 0, centro = function (x, o) { return paragrafo(x, Object.assign({ alinhar: 'center' }, o)); };
  var corpo = centro(trecho(tituloDoEdital(c), true), { depois: 360 }) + centro(trecho(R.titulo.toUpperCase(), true), { depois: 360 }) +
    paragrafo(trecho((/^Diretora/.test(d.cargo) ? 'A ' : 'O ') + d.cargo.toUpperCase() + ' DO ', true) + trecho('CAMPUS', true, 24, true) + trecho(' GURUPI, DO INSTITUTO FEDERAL DE EDUCAÇÃO, CIÊNCIA E TECNOLOGIA DO TOCANTINS', true) +
      trecho((d.ato ? ', ' + d.ato : '') + ', no uso de suas atribuições legais e regimentais, ' + R.torna) + trecho(R.titulo + ' do Edital de Aproveitamento de Estudos e Exame de Proficiência', true) +
      trecho(' nos cursos ofertados pelo ') + trecho('Campus', false, 24, true) + trecho(' Gurupi do Instituto Federal do Tocantins para o ') + trecho(s[1] + 'º semestre de ' + s[0], true) + trecho(':'), { alinhar: 'both', depois: 360 }) +
    paragrafo(trecho('1. ') + trecho(R.titulo.toUpperCase(), true), { fundo: true, junto: true });
  cursos.forEach(function (curso) {
    var l = es.filter(function (e) { return e.curso === curso && e[listaDo(k)].length; }); if (!l.length) return;
    corpo += paragrafo(trecho('1.' + (++n) + '. ') + trecho(tituloDoCurso(curso), true), { antes: n > 1 ? 240 : 0, junto: true }) + tabelaDoCurso(l, k);
  });
  return docxDe(JSZip, corpo + centro(trecho(d.nome.toUpperCase()), { antes: 600, depois: 0, junto: true }) + centro(trecho(d.cargo), { depois: 0 }));
}

function docxDe(JSZip, corpo) {
  var XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', z = new JSZip(), R = 'http://schemas.openxmlformats.org/', por = function (nome, t) { z.file(nome, XML + t, { createFolders: false }); };
  por('[Content_Types].xml', '<Types xmlns="' + R + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="' + TIPO_WORD + '.main+xml"/></Types>');
  por('_rels/.rels', '<Relationships xmlns="' + R + 'package/2006/relationships"><Relationship Id="rId1" Type="' + R + 'officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  por('word/document.xml', '<w:document xmlns:w="' + R + 'wordprocessingml/2006/main"><w:body>' + corpo + paragrafo('', { depois: 0 }) + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>');
  return z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

/** Junta os pedidos e recursos de cada estudante: um cartão na tela e um arquivo Word por pessoa e curso, em ordem alfabética. */
function porEstudante(pedidos, recursos) {
  var r = {}, de = function (o) { var k = o.curso + '|' + o.matricula; return r[k] = r[k] || { matricula: o.matricula, curso: o.curso, nome: o.nome, email: '', telefone: '', representante: '', docRepresentante: '', lista: '', pedidos: [], recursos: [] }; };
  pedidos.forEach(function (p) { var e = de(p); ['nome', 'email', 'telefone', 'lista'].forEach(function (k) { e[k] = p[k]; }); if (p.representante) { e.representante = p.representante; e.docRepresentante = p.docRepresentante; } e.pedidos.push(p); });
  recursos.forEach(function (x) { de(x).recursos.push(x); });
  return Object.keys(r).map(function (k) { return r[k]; }).sort(function (a, b) { return a.curso.localeCompare(b.curso, 'pt-BR') || a.nome.localeCompare(b.nome, 'pt-BR'); });
}
function nomeDoArquivo(t) { return limpa(String(t).replace(/[\\\/:*?"<>|#%]+/g, ' ')).slice(0, 120); }
if (typeof module !== 'undefined') module.exports = { fichaDocx: fichaDocx, resultadoDocx: resultadoDocx, tituloDoEdital: tituloDoEdital, tituloDoCurso: tituloDoCurso, porEstudante: porEstudante, contaDoResultado: contaDoResultado, resultadoDe: resultadoDe, cargaHoraria: cargaHoraria, nomeDoArquivo: nomeDoArquivo };

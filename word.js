// Os arquivos Word (.docx): o quadro do curso, onde os professores marcam Deferido ou Indeferido, e a ficha de um estudante.
// Feitos para copiar e colar no SEI: Times New Roman 12 e tabelas simples. O .docx é um zip de XML, montado com lib/jszip.min.js.
// Funciona no navegador e no Node (testes e pasta de exemplos).

var TIPO_WORD = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

function xmlWord(s) { return String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function trecho(t, negrito, tam) {
  return String(t == null ? '' : t).split('\n').map(function (l, i) {
    return '<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>' + (negrito ? '<w:b/>' : '') + '<w:sz w:val="' + (tam || 24) + '"/></w:rPr>' + (i ? '<w:br/>' : '') + '<w:t xml:space="preserve">' + xmlWord(l) + '</w:t></w:r>';
  }).join('');
}
/** o = {alinhar, antes, depois, fundo, junto: não separar do próximo parágrafo} */
function paragrafo(conteudo, o) {
  o = o || {};
  return '<w:p><w:pPr>' + (o.junto ? '<w:keepNext/>' : '') + (o.fundo ? '<w:shd w:val="clear" w:color="auto" w:fill="E6E6E6"/>' : '') + '<w:spacing w:before="' + (o.antes || 0) + '" w:after="' + (o.depois === undefined ? 120 : o.depois) + '"/><w:jc w:val="' + (o.alinhar || 'left') + '"/></w:pPr>' + conteudo + '</w:p>';
}
/** L = larguras das colunas (somam 9600, a largura útil da folha). linhas = [[{ t: texto, negrito, fundo }]]. cabecalho = true repete a primeira linha em cada página. */
function grade(L, linhas, tam, cabecalho) {
  var borda = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(function (l) { return '<w:' + l + ' w:val="single" w:sz="4" w:space="0" w:color="000000"/>'; }).join(''), lado = tam ? 60 : 100;
  var celula = function (c, i) { return '<w:tc><w:tcPr><w:tcW w:w="' + L[i] + '" w:type="dxa"/>' + (c.fundo ? '<w:shd w:val="clear" w:color="auto" w:fill="F2F2F2"/>' : '') + '</w:tcPr>' + paragrafo(trecho(c.t, c.negrito, tam), { depois: 0 }) + '</w:tc>'; };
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
/** O que o professor preenche. Os mínimos são os do edital. */
function quadroDoProfessor(p) {
  return (p.tipo === 'aproveitamento' ? [['Carga horária equivalente (mínimo de 75%)', '(   ) Sim   (   ) Não'], ['Conteúdo equivalente (mínimo de 75%)', '(   ) Sim   (   ) Não'], ['Parecer', '(   ) Deferido   (   ) Indeferido'], ['Justificativa', '\n']] :
    [['Data e horário do exame', ''], ['Nota (mínimo de 6,0)', ''], ['Resultado', '(   ) Aprovado   (   ) Reprovado   (   ) Não compareceu'], ['Observações', '\n']]).concat([['Professor(a)', '']]);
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
      paragrafo(trecho('Decisão do recurso', true), { antes: 240, junto: true }) + tabelaWord([['Decisão', '(   ) Deferido   (   ) Indeferido'], ['Justificativa', '\n'], ['Responsável', '']], true);
  });
  return docxDe(JSZip, corpo);
}

/** Dentro da célula: um pedido de aproveitamento visto pelo professor. */
function oQueCursou(p) {
  var total = /\((\d+%)\)$/.exec(cargaHoraria(p));
  return p.disciplinas.map(function (d) { return d.nome + ' (' + d.ch + ' h, nota ' + d.nota + ')'; }).concat([p.instituicao, total ? 'Carga horária: ' + total[1] : '']).filter(Boolean).join('\n');
}
var SITUACAO = '(   ) Deferido\n(   ) Indeferido';
function numero(i) { return (i < 9 ? '0' : '') + (i + 1); }
/**
 * O quadro de avaliação de um curso, para colar no SEI: uma linha por pedido, com o número do PDF do estudante.
 * es = estudantes do curso, na ordem dos PDFs. k = 'pedidos' ou 'recursos'. Devolve Promise de Uint8Array.
 */
function quadroDocx(JSZip, curso, es, k, c) {
  var texto = function (t, o) { return paragrafo(trecho(t), Object.assign({ alinhar: 'both' }, o)); }, n = 1;
  var linhas = function (serve) { return es.reduce(function (l, e, i) { return l.concat(e[k].filter(serve).map(function (o) { return { n: numero(i), quem: e.nome + '\nMatrícula ' + e.matricula, fone: e.telefone, o: o }; })); }, []); };
  var tabela = function (titulo, L, colunas, l, celulas) {
    if (!l.length) return '';
    return paragrafo(trecho((n++) + '. ' + titulo.toUpperCase(), true), { fundo: true, antes: 240, junto: true }) + grade(L, [colunas.map(function (t) { return { t: t, negrito: true, fundo: true }; })].concat(l.map(function (x) { return celulas(x).map(function (t) { return { t: t }; }); })), 20, true);
  };
  var doTipo = function (t) { return function (o) { return o.tipo === t; }; }, rec = k === 'recursos';
  var corpo = paragrafo(trecho(textoDoEdital(c).toUpperCase(), true), { alinhar: 'center' }) + paragrafo(trecho(rec ? 'RECURSOS: QUADRO DE DECISÃO' : 'PEDIDOS: QUADRO DE AVALIAÇÃO', true), { alinhar: 'center' }) + paragrafo(trecho(curso, true), { alinhar: 'center', depois: 240 }) +
    texto('O número de cada linha é o mesmo do arquivo PDF do estudante neste processo.') +
    (rec ? texto('Marque Deferido ou Indeferido na coluna Situação e escreva o motivo na coluna Justificativa. A decisão sai em ' + c.decisaoRecursos + '.') :
      texto('A coordenação indica o professor de cada componente. O professor confere os documentos e marca Deferido ou Indeferido na coluna Situação. Se indeferir, escreve o motivo na coluna Observação.') + texto('O resultado preliminar sai em ' + c.resultadoPreliminar + '.')) +
    texto('Assine somente depois que todas as linhas estiverem preenchidas.');
  corpo += rec ? tabela('Recursos', [560, 1900, 1750, 2590, 1400, 1400], ['Nº', 'Estudante', 'Componente', 'Fundamentação', 'Situação', 'Justificativa'], linhas(Boolean), function (x) { return [x.n, x.quem, x.o.componente + '\n' + TIPOS[x.o.tipo], x.o.fundamentacao, SITUACAO, '']; }) :
    tabela(TIPOS.aproveitamento, [560, 1740, 1650, 2050, 1400, 1200, 1000], ['Nº', 'Estudante', 'Componente pedido', 'O que cursou', 'Situação', 'Observação', 'Professor'], linhas(doTipo('aproveitamento')), function (x) { return [x.n, x.quem, x.o.componente, oQueCursou(x.o), SITUACAO, '', '']; }) +
    tabela(TIPOS.proficiencia, [560, 1990, 1700, 1050, 700, 1400, 1200, 1000], ['Nº', 'Estudante', 'Componente pedido', 'Data do exame', 'Nota', 'Situação', 'Observação', 'Professor'], linhas(doTipo('proficiencia')), function (x) { return [x.n, x.quem + (x.fone ? '\nTelefone ' + x.fone : ''), x.o.componente, '', '', SITUACAO, '', '']; });
  if (!rec) corpo += texto('Aproveitamento: carga horária e conteúdo com pelo menos 75% de equivalência. Exame: nota mínima 6,0, aplicado de ' + c.examesInicio + ' a ' + c.examesFim + ', com horário combinado por telefone.', { antes: 200 });
  return docxDe(JSZip, corpo);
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
if (typeof module !== 'undefined') module.exports = { fichaDocx: fichaDocx, quadroDocx: quadroDocx, numero: numero, porEstudante: porEstudante, cargaHoraria: cargaHoraria, nomeDoArquivo: nomeDoArquivo };

// O pacote do processo do SEI de um curso (.zip): um PDF por estudante, numerado, e o quadro em Word com os mesmos números.
// Usa processo.js e word.js. Funciona no navegador e no Node (testes e pasta de exemplos).

/** Os documentos de vários pedidos num PDF só. buscar(id) devolve Promise de [{ nome, bytes }]. Resultado: { bytes, faltaram }. */
async function pdfDosItens(pegarPdfLib, itens, buscar) {
  var arqs = [];
  for (var i = 0; i < itens.length; i++) arqs = arqs.concat(await buscar(itens[i].id));
  return arqs.length === 1 && arqs[0].bytes[0] === 0x25 ? { bytes: arqs[0].bytes, faltaram: [] } : juntarPdfs(await pegarPdfLib(), arqs);
}
/**
 * es = estudantes do curso que têm k ('pedidos' ou 'recursos'), em ordem alfabética: a posição é o número do PDF.
 * Devolve { arquivos: [{ nome, bytes }], faltaram: ['Nome do estudante: arquivo'] }.
 */
async function montarPacote(JSZip, pegarPdfLib, curso, es, k, c, buscar, andamento) {
  var r = { arquivos: [], faltaram: [] };
  for (var i = 0; i < es.length; i++) {
    andamento(i + 1, es.length, es[i].nome);
    var u = await pdfDosItens(pegarPdfLib, es[i][k], buscar);
    u.faltaram.forEach(function (n) { r.faltaram.push(es[i].nome + ': ' + n); });
    r.arquivos.push({ nome: numero(i) + ' - ' + nomeDoArquivo(es[i].nome + ' - ' + es[i].matricula) + '.pdf', bytes: u.bytes });
  }
  r.arquivos.unshift({ nome: '00 - Quadro para colar no SEI.docx', bytes: await quadroDocx(JSZip, curso, es, k, c) });
  return r;
}
if (typeof module !== 'undefined') module.exports = { montarPacote: montarPacote, pdfDosItens: pdfDosItens };

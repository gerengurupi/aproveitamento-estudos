// Os PDFs de um curso para o SEI (.zip): um por estudante.
// Usa processo.js e word.js. Funciona no navegador e no Node (testes e pasta de exemplos).

/** Os documentos de vários pedidos num PDF só. buscar(id) devolve Promise de [{ nome, bytes }]. Resultado: { bytes, faltaram }. */
async function pdfDosItens(pegarPdfLib, itens, buscar) {
  var arqs = [];
  for (var i = 0; i < itens.length; i++) arqs = arqs.concat(await buscar(itens[i].id));
  return arqs.length === 1 && arqs[0].bytes[0] === 0x25 ? { bytes: arqs[0].bytes, faltaram: [] } : juntarPdfs(await pegarPdfLib(), arqs);
}
/**
 * es = estudantes do curso que têm k ('pedidos' ou 'recursos').
 * Devolve { arquivos: [{ nome, bytes }], faltaram: ['Nome do estudante: arquivo'] }.
 */
async function montarPacote(pegarPdfLib, es, k, buscar, andamento) {
  var r = { arquivos: [], faltaram: [] };
  for (var i = 0; i < es.length; i++) {
    andamento(i + 1, es.length, es[i].nome);
    var u = await pdfDosItens(pegarPdfLib, es[i][k], buscar);
    u.faltaram.forEach(function (n) { r.faltaram.push(es[i].nome + ': ' + n); });
    r.arquivos.push({ nome: nomeDoArquivo(es[i].nome + ' - ' + es[i].matricula) + '.pdf', bytes: u.bytes });
  }
  return r;
}
if (typeof module !== 'undefined') module.exports = { montarPacote: montarPacote, pdfDosItens: pdfDosItens };

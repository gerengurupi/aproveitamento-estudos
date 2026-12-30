// REGRAS-INICIO: este bloco é igual em Codigo.gs e em web/regras.js (testes/teste.js confere). Mudou um, copie no outro.
var TIPOS = { aproveitamento: 'Aproveitamento de Estudos', proficiencia: 'Exame de Proficiência' };
var DOCS = { historico: 'Histórico Acadêmico', ementa: 'Plano de Ensino (Ementas)', autorizacao: 'Autorização ou reconhecimento do curso de origem', comprovante: 'Documento que comprova o conhecimento adquirido', apoio: 'Documento de apoio' };
var DOCS_DO_TIPO = { aproveitamento: ['historico', 'ementa', 'autorizacao'], proficiencia: ['comprovante'] };
var CONFIRMACOES = { matriculado: 'Estou matriculado neste componente no semestre', nuncaReprovou: 'Nunca reprovei neste componente', nuncaPediu: 'Nunca pedi exame de proficiência neste componente' };
var LIMITE = { arquivo: 10 * 1024 * 1024, total: 15 * 1024 * 1024, unico: 18 * 1024 * 1024, quantos: 12, texto: 3000 };

function limpa(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
function semAcento(s) { return limpa(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
function soDigitos(s) { return String(s == null ? '' : s).replace(/\D/g, ''); }
function normMatricula(s) { return String(s == null ? '' : s).toUpperCase().replace(/[^A-Z0-9]/g, ''); }

function cpfValido(v) {
  var c = soDigitos(v);
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  return [9, 10].every(function (n) {
    for (var i = 0, s = 0; i < n; i++) s += Number(c[i]) * (n + 1 - i);
    return (s * 10) % 11 % 10 === Number(c[n]);
  });
}

/** 'dd/mm/aaaa' ou 'dd/mm/aaaa hh:mm', na hora do Tocantins (UTC-3 o ano todo) -> milissegundos; inválida -> null */
function dataMs(v) {
  var m = limpa(v).match(/^(\d{2})\/(\d{2})\/(\d{4})(?: (\d{2}):(\d{2}))?$/);
  if (!m) return null;
  var d = new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
  if (d.getUTCDate() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || +(m[4] || 0) > 23 || +(m[5] || 0) > 59) return null;
  return d.getTime() + (3 + Number(m[4] || 0)) * 3600000 + Number(m[5] || 0) * 60000;
}
/** 'antes', 'aberta' ou 'encerrada'. O último minuto conta inteiro: até 23:59 vale até 23:59:59. */
function janela(inicio, fim, agora) {
  var a = dataMs(inicio), b = dataMs(fim);
  if (a === null || b === null || agora < a) return 'antes';
  return agora >= b + 60000 ? 'encerrada' : 'aberta';
}
/** "teste": true no config.json abre os formulários para conferência. Deixa de valer sozinho quando o prazo de verdade começa. */
function emTeste(c, agora) { return c.teste === true && agora < dataMs(c.requerimentoInicio); }
/** nome = 'requerimento' ou 'recurso' -> 'antes', 'aberta' ou 'encerrada' */
function janelaDe(c, nome, agora) { return emTeste(c, agora) ? 'aberta' : janela(c[nome + 'Inicio'], c[nome + 'Fim'], agora); }

/** O cronograma, na ordem. Requerimento e recurso têm hora; as outras datas valem o dia inteiro. */
var DATAS = { publicacao: 'Publicação do edital', requerimentoInicio: 'Abertura das inscrições', requerimentoFim: 'Fim das inscrições', examesInicio: 'Primeiro dia dos exames', examesFim: 'Último dia dos exames', pareceresFim: 'Prazo dos professores', resultadoPreliminar: 'Resultado preliminar',
  recursoInicio: 'Abertura do recurso', recursoFim: 'Fim do recurso', decisaoRecursos: 'Decisão dos recursos', resultadoFinal: 'Resultado final' };
/** Cada data não pode ficar antes destas. Exames e pareceres podem ser a qualquer momento entre a abertura das inscrições e o resultado preliminar. */
var DEPOIS_DE = { requerimentoInicio: ['publicacao'], requerimentoFim: ['requerimentoInicio'], examesInicio: ['requerimentoInicio'], examesFim: ['examesInicio'], pareceresFim: ['requerimentoInicio'], resultadoPreliminar: ['requerimentoFim', 'examesFim', 'pareceresFim'],
  recursoInicio: ['resultadoPreliminar'], recursoFim: ['recursoInicio'], decisaoRecursos: ['recursoFim'], resultadoFinal: ['decisaoRecursos'] };
function errosDatas(d) {
  var e = {}, dia = function (k) { return dataMs(limpa(d[k]).slice(0, 10)); };
  Object.keys(DATAS).forEach(function (k) {
    var v = limpa(d[k]), comHora = /^re(querimento|curso)(Inicio|Fim)$/.test(k);
    if (dataMs(v) === null || !/^.{6}20/.test(v) || comHora !== v.length > 10) e[k] = comHora ? 'Escolha a data e a hora.' : 'Escolha a data.';
  });
  Object.keys(DEPOIS_DE).forEach(function (k) {
    var a = e[k] ? null : DEPOIS_DE[k].filter(function (x) { return dia(x) !== null && dia(k) < dia(x); })[0];
    if (a) e[k] = 'Esta data ficou antes de "' + DATAS[a] + '" (' + limpa(d[a]).slice(0, 10) + ').';
  });
  ['requerimento', 'recurso'].forEach(function (q) { var a = q + 'Inicio', b = q + 'Fim'; if (!e[a] && !e[b] && dataMs(d[b]) <= dataMs(d[a])) e[b] = 'O fim precisa ser depois da abertura.'; });
  return e;
}

/** O edital não aceita TCC, estágio nem atividades complementares, em nenhum dos dois pedidos. */
function componenteVedado(nome) { return /\btcc|trabalhos? de conclus|\bestagios?\b|atividades? complementar/.test(semAcento(nome)); }

/** Matrícula e nascimento dizem quem é o estudante nos dois formulários. O protocolo é a própria matrícula. Devolve {campo: mensagem}. */
function errosDeQuem(d) {
  var e = {}, mat = normMatricula(d.matricula), nasc = dataMs(d.nascimento), anos = (Date.now() - nasc) / 31557600000;
  if (!mat) e.matricula = 'Digite sua matrícula.';
  else if (mat.length < 6 || mat.length > 30) e.matricula = 'A matrícula está incompleta. Ela aparece no SUAP.';
  if (!limpa(d.nascimento)) e.nascimento = 'Digite sua data de nascimento.';
  else if (nasc === null || anos < 10 || anos > 100) e.nascimento = 'Esta data não existe. Digite dia, mês e ano. Exemplo: 05/03/2006';
  return e;
}
function erroDoEmail(v) {
  var em = limpa(v);
  if (!em) return 'Digite seu e-mail. A confirmação vai para ele.';
  return em.length > 120 || !/^[^\s@,;<>"']+@[^\s@,;<>"']+\.[A-Za-z]{2,}$/.test(em) ? 'Este e-mail parece errado. Exemplo: nome@gmail.com' : '';
}

/** d.arquivos = [{tipo, nome, tamanho}] */
function errosDocumentos(e, d, obrigatorios) {
  var arqs = d.arquivos || [], total = 0;
  obrigatorios.forEach(function (t) { if (!arqs.some(function (a) { return a.tipo === t; })) e['doc_' + t] = 'Anexe este documento em PDF ou foto.'; });
  arqs.forEach(function (a) { total += a.tamanho || 0; if (a.tamanho > LIMITE.arquivo) e['doc_' + a.tipo] = a.nome + ' passa de 10 MB. Envie um arquivo menor.'; });
  if (arqs.length > LIMITE.quantos) e.arquivos = 'São no máximo ' + LIMITE.quantos + ' arquivos. Junte as páginas em um PDF só.';
  else if (total > LIMITE.total) e.arquivos = 'Os arquivos juntos passam de 15 MB. Envie arquivos menores ou menos fotos.';
}

function errosRequerimento(d, cursos) {
  var e = errosDeQuem(d), nome = limpa(d.nome), em = erroDoEmail(d.email), comp = limpa(d.componente), curto = function (k, msg) { var t = limpa(d[k]); if (t.length < 2) e[k] = msg; else if (t.length > 200) e[k] = 'O texto está muito longo.'; };
  if (!nome) e.nome = 'Escreva seu nome completo.';
  else if (nome.length < 5 || nome.indexOf(' ') < 0 || nome.length > 120 || /[\d<>@\/]/.test(nome)) e.nome = 'Escreva o nome e o sobrenome, como estão no documento.';
  if (cursos.indexOf(d.curso) < 0) e.curso = 'Escolha o seu curso.';
  if (em) e.email = em;
  if (!Object.prototype.hasOwnProperty.call(TIPOS, d.tipo)) e.tipo = 'Escolha uma das duas opções.';
  if (comp.length < 3) e.componente = 'Diga qual é o componente curricular.';
  else if (comp.length > 150) e.componente = 'O nome está muito longo. Escreva um componente só.';
  else if (componenteVedado(comp)) e.componente = 'O edital não aceita TCC, Estágio Curricular Supervisionado nem Atividades Complementares.';
  if (!soDigitos(d.cpf)) e.cpf = 'Digite seu CPF.';
  else if (!cpfValido(d.cpf)) e.cpf = 'Este CPF não existe. Confira os 11 números.';
  if (!/^\d{1,2}º (ano|período)$/.test(limpa(d.periodo))) e.periodo = 'Escolha o ano ou o período do componente.';
  var tel = soDigitos(d.telefone).replace(/^55(?=\d{10,11}$)/, '');
  if (!tel) e.telefone = 'Digite seu telefone com WhatsApp.';
  else if (tel.length < 10 || tel.length > 11) e.telefone = 'Digite o telefone com o DDD. Exemplo: 63 99999-0000';
  if (d.solicitante !== 'estudante' && d.solicitante !== 'representante') e.solicitante = 'Diga quem está fazendo o pedido.';
  if (d.solicitante === 'representante') {
    curto('repNome', 'Escreva o nome do representante legal.');
    curto('repDocumento', 'Escreva o RG ou o CPF do representante legal.');
  }
  if (d.tipo === 'aproveitamento') {
    curto('instituicao', 'Escreva o nome da instituição onde você cursou.');
    curto('sigla', 'Escreva a sigla. Exemplo: UFT.');
    curto('cursoOrigem', 'Escreva o curso em que você estava.');
    ['d1', 'd2'].forEach(function (k) {      // a segunda disciplina é opcional: se começou a preencher, completa
      if (k === 'd2' && !limpa(d.d2nome) && !limpa(d.d2nota) && !limpa(d.d2ch)) return;
      curto(k + 'nome', 'Escreva o nome da disciplina, como está no histórico.');
      if (!limpa(d[k + 'nota']) || limpa(d[k + 'nota']).length > 15) e[k + 'nota'] = 'Escreva a nota ou o conceito do histórico.';
      if (!/^\d{1,4}$/.test(limpa(d[k + 'ch'])) || Number(d[k + 'ch']) < 1) e[k + 'ch'] = 'Escreva só o número de horas. Exemplo: 60';
    });
  }
  if (d.tipo === 'proficiencia') {
    var j = limpa(d.justificativa);
    if (j.length < 20) e.justificativa = 'Conte por que você já domina o conteúdo (pelo menos 20 letras).';
    else if (j.length > LIMITE.texto) e.justificativa = 'A justificativa pode ter até ' + LIMITE.texto + ' letras.';
    Object.keys(CONFIRMACOES).forEach(function (k) { if (d[k] !== true) e[k] = 'Sem esta confirmação o edital não permite pedir o exame.'; });
  }
  errosDocumentos(e, d, DOCS_DO_TIPO[d.tipo] || []);
  if (d.orientacoes !== true) e.orientacoes = 'Leia as orientações e marque para continuar.';
  if (d.aceite !== true) e.aceite = 'Marque para enviar o requerimento.';
  return e;
}

/** d.registro = o requerimento escolhido na lista que aparece depois da matrícula e do nascimento. */
function errosRecurso(d) {
  var e = errosDeQuem(d), f = limpa(d.fundamentacao), em = erroDoEmail(d.email);
  if (em) e.email = em;
  if (!limpa(d.registro)) e.registro = 'Escolha o requerimento. A lista aparece depois da matrícula e da data de nascimento.';
  if (f.length < 20) e.fundamentacao = 'Explique o que está sendo questionado e por quê (pelo menos 20 letras).';
  else if (f.length > LIMITE.texto) e.fundamentacao = 'O texto pode ter até ' + LIMITE.texto + ' letras.';
  errosDocumentos(e, d, []);
  return e;
}
/** O professor é indicado com o e-mail institucional: é ele que prova quem respondeu. x = {nome, email} */
function erroDoProfessor(x) {
  if (!/^\S{2,} .*\S/.test(limpa(x.nome))) return 'Escreva o nome e o sobrenome do professor.';
  return /^[a-z0-9._%+-]+@([a-z0-9-]+\.)*ifto\.edu\.br$/.test(limpa(x.email).toLowerCase()) ? '' : 'Use o e-mail institucional do professor, que termina com @ifto.edu.br.';
}
/** d = {resultado: 'Deferido' ou 'Indeferido', nota, observacao}. exame = é um pedido de exame (recurso não tem nota). A nota vai de 0 a 100, e a mínima é 60. */
function errosParecer(d, exame) {
  var e = {}, ob = limpa(d.observacao), n = exame ? limpa(d.nota).replace(',', '.') : '', sim = d.resultado === 'Deferido';
  if (!sim && d.resultado !== 'Indeferido') e.resultado = 'Escolha Deferido ou Indeferido.';
  if (n && (!/^(0|[1-9]\d{0,2})(\.\d{1,2})?$/.test(n) || Number(n) > 100)) e.nota = 'Escreva a nota de 0 a 100. Exemplo: 75';
  else if (exame && sim && !n) e.nota = 'Escreva a nota do exame.';
  else if (n && sim && Number(n) < 60) e.nota = 'Com nota abaixo de 60, o resultado é Indeferido. A nota vai de 0 a 100.';
  else if (n && d.resultado === 'Indeferido' && Number(n) >= 60) e.nota = 'Com nota 60 ou mais, o resultado é Deferido.';
  if (d.resultado === 'Indeferido' && !n && ob.length < 5) e.observacao = 'Escreva o motivo. Ele sai no resultado.';
  else if (ob.length > 600) e.observacao = 'O texto pode ter até 600 letras.';
  return e;
}
// REGRAS-FIM
if (typeof module !== 'undefined' && typeof SpreadsheetApp === 'undefined') module.exports = { limpa: limpa, normMatricula: normMatricula, CONFIRMACOES: CONFIRMACOES, LIMITE: LIMITE, errosRequerimento: errosRequerimento, errosRecurso: errosRecurso, dataMs: dataMs, janela: janela, emTeste: emTeste, janelaDe: janelaDe, DATAS: DATAS, errosDatas: errosDatas, erroDoProfessor: erroDoProfessor, errosParecer: errosParecer, cpfValido: cpfValido, componenteVedado: componenteVedado, soDigitos: soDigitos, TIPOS: TIPOS, DOCS: DOCS };

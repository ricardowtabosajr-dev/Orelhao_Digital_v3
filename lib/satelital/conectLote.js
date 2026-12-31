// Projeto de Conectividade: o robô monta a fila sozinho a partir da base de provedores do Swap COLR.
// Usa EXATAMENTE as mesmas regras do Painel (público, e-mail escolhido, texto com o nome, município e coordenadas),
// então o e-mail que o robô coloca na fila é o mesmo que sairia pelo botão "Colocar na fila".
import { montarPontos, juntarEmailsManuais } from './swapColr';
import { MODELO_PADRAO, montarPublico, variaveisDe, renderizar, pendencias } from './conectividade';

const TESTE_MARCA = 'Enviado em modo de teste';

// público padrão do piloto: todos os provedores com e-mail comercial (como o Painel abre)
export const PUBLICO_PADRAO = { uf: '', soMaior: false, pessoal: false };
export const descreverPublico = (p = PUBLICO_PADRAO, ufNome = {}) =>
  [p.uf ? `só ${ufNome[p.uf] || p.uf}` : 'todos os estados', p.soMaior ? 'só o maior provedor de algum município' : '', p.pessoal ? 'aceitando e-mail pessoal' : 'só e-mail comercial']
    .filter(Boolean).join(', ');

// um ponto por município (prefere o que o time localizou à mão), igual ao Painel
export function pontosPorIbge(pontos) {
  const m = new Map();
  (pontos || []).forEach((p) => {
    const k = String(p.ibge);
    if (!Number.isFinite(Number(p.lat)) || !Number.isFinite(Number(p.lng))) return;
    const a = m.get(k); if (!a || (!a.marcadoEm && p.marcadoEm)) m.set(k, p);
  });
  return m;
}

// Texto salvo no Painel (ou o inicial) e o que ainda falta preencher nele.
export function modeloDaCampanha(cfg) {
  const modelo = { ...MODELO_PADRAO, ...(cfg?.modelo || {}) };
  const p = pendencias(modelo);
  return { modelo, faltas: [...p.colchetes, ...p.desconhecidos.map((x) => `{${x}}`)] };
}

// Escolhe os próximos "quantos" provedores do público que ainda não estão na campanha e monta o e-mail de cada um.
//  swap: resultado de swap_colr_ler ({ tups, isps, marcas }); manuais: e-mails digitados à mão; campanha: conectividade_ler.
//  Em modo de teste, quem já recebeu teste é pulado (o piloto avança na lista). Valendo, quem só recebeu teste entra de novo.
export function proximoLote({ swap, manuais, campanha, quantos, teste }) {
  const cfg = campanha.config || {};
  const { modelo, faltas } = modeloDaCampanha(cfg);
  if (faltas.length) return { faltas, lote: [], restantes: 0 };
  if (!swap?.isps || !swap?.tups) return { erro: 'A base de ISPs do Swap COLR ainda não foi carregada.', lote: [], restantes: 0 };
  const isps = juntarEmailsManuais(swap.isps, manuais);
  const pontos = montarPontos(swap.tups, swap.marcas);
  const contagem = new Map(); pontos.forEach((p) => { const k = String(p.ibge); contagem.set(k, (contagem.get(k) || 0) + 1); });
  const porIbge = pontosPorIbge(pontos);
  const pub = { ...PUBLICO_PADRAO, ...(cfg.auto_publico || {}) };
  const publico = montarPublico(isps, contagem, { uf: pub.uf || '', soMaior: !!pub.soMaior, pessoal: !!pub.pessoal, pontoPorIbge: porIbge });

  const chave = (cnpj, email) => `${cnpj}|${String(email).toLowerCase()}`;
  const naCampanha = new Map((campanha.envios || []).map((e) => [chave(e.cnpj, e.email), e]));
  const saida = new Set((campanha.saidas || []).flatMap((s) => [String(s.email).toLowerCase(), s.cnpj ? `cnpj:${s.cnpj}` : '']).filter(Boolean));
  const livre = (x) => {
    if (saida.has(String(x.email).toLowerCase()) || saida.has(`cnpj:${x.cnpj}`)) return false;
    const e = naCampanha.get(chave(x.cnpj, x.email));
    if (!e) return true;
    return !teste && e.detalhe === TESTE_MARCA; // valendo: quem só recebeu e-mail de teste recebe o de verdade
  };
  const disponiveis = publico.filter(livre);
  const lote = disponiveis.slice(0, Math.max(0, quantos)).map((x) => {
    const r = renderizar(modelo, variaveisDe(x.cnpj, isps, contagem, porIbge));
    return { cnpj: x.cnpj, nome: x.nome, email: x.email, email_tipo: x.email_tipo, assunto: r.assunto, corpo: r.html };
  });
  return { lote, restantes: disponiveis.length - lote.length, totalPublico: publico.length };
}

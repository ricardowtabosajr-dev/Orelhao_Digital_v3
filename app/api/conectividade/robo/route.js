// Projeto de Conectividade: o PILOTO AUTOMÁTICO. Chamado pelo relógio do Supabase (pg_cron, migração 036)
// a cada 15 minutos em dias úteis. Ninguém precisa clicar em nada:
//   1) sempre confere a caixa (respostas, "REMOVER", devolvidos, avisos de positivo e do SDR) e avisa na hora
//      os responsáveis de cada resposta nova;
//   2) se o piloto estiver LIGADO e for dia útil dentro da janela de horário, envia os próximos da fila
//      (poucos por vez, com intervalo), sem passar do limite do dia. A FILA É MONTADA PELO PRÓPRIO ROBÔ, a partir da
//      base de provedores do Swap COLR, com o público e o texto salvos no Painel (ninguém precisa colocar na fila);
//   3) para sozinho (e avisa) diante de sinal de problema: caixa bloqueada, erros seguidos, muitos devolvidos,
//      ou resposta reclamando de spam;
//   4) avisa por e-mail a cada disparo e registra tudo no histórico (aba Resultados do Painel).
// Autenticação: "Authorization: Bearer <chave do robô>", conferida pelo banco (perfil de gestão "robo").
import { NextResponse } from 'next/server';
import { criarCorreio } from '../../../../lib/satelital/correio';
import { rpc, semCache } from '../../../../lib/satelital/conectServidor';
import { enviarFila, conferirCaixa, enviadosHoje, ER } from '../../../../lib/satelital/conectNucleo';
import { avaliarJanela, motivoParada, quantosNestaRodada, CODIGOS_FATAIS, PADRAO_AUTO } from '../../../../lib/satelital/conectRobo';
import { proximoLote } from '../../../../lib/satelital/conectLote';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const DEV = process.env.NODE_ENV !== 'production'; // só no computador: o teste pode fingir a hora (x-robo-agora) e encurtar o intervalo (x-robo-rapido)
const fmt = (n) => Number(n || 0).toLocaleString('pt-BR');
const htmlTexto = (t) => '<div style="font:14px Arial;white-space:pre-wrap">' + String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</div>';

export async function POST(req) {
  const chave = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (chave.length < 32 || chave.length > 200) return NextResponse.json({ erro: 'Acesso negado.' }, { status: 401, headers: semCache });
  let dados;
  try { dados = await rpc('conectividade_ler', { p_senha: chave }); }
  catch (e) { return NextResponse.json({ erro: 'Banco indisponível: ' + e.message }, { status: 503, headers: semCache }); }
  if (!dados || dados.erro) return NextResponse.json({ erro: 'Acesso negado.' }, { status: 401, headers: semCache });

  const cfg = dados.config || {};
  if (cfg.auto_ligado !== true) return NextResponse.json({ ok: true, parado: 'Piloto automático desligado.' }, { headers: semCache });

  // uma execução por vez (o relógio não deve encavalar com outra chamada)
  const trava = await rpc('conectividade_robo_trava', { p_senha: chave, p_segundos: 300 }).catch(() => null);
  if (!trava?.vez) return NextResponse.json({ ok: true, parado: 'Outra execução em andamento.' }, { headers: semCache });

  const correio = criarCorreio();
  const teste = cfg.modo_teste !== false;
  const notificar = [cfg.notificar_para, cfg.confirmacao_para, cfg.email_teste].map((x) => String(x || '').trim()).find((x) => ER.test(x)) || '';
  const avisar = async (assunto, texto) => { if (!notificar) return; try { await correio.enviar({ para: notificar, assunto: (teste ? '[TESTE] ' : '') + assunto, html: htmlTexto(texto), texto }); } catch { /* o histórico mostra */ } };
  const registrar = (tipo, enviados, resumo, extra) => rpc('conectividade_execucao_registrar', { p_senha: chave, p_origem: 'robo', p_tipo: tipo, p_enviados: enviados, p_resumo: resumo, p_dados: extra || null }).catch(() => null);
  let parou = '';
  const desligar = async (motivo) => {
    parou = motivo;
    await rpc('conectividade_config_gravar', { p_senha: chave, p_chave: 'auto_ligado', p_valor: false }).catch(() => null);
    await rpc('conectividade_config_gravar', { p_senha: chave, p_chave: 'auto_parada', p_valor: { em: new Date().toISOString(), motivo } }).catch(() => null);
    await registrar('parada', 0, motivo);
    await avisar('Projeto de Conectividade: piloto automático PAROU', `O piloto automático da campanha parou sozinho.\n\nMotivo: ${motivo}\n\nNada mais será enviado até alguém conferir e ligar de novo no Painel (aba Resultados > Piloto automático).`);
  };

  // 1) caixa: respostas e avisos (sempre, mesmo fora da janela de envio)
  const caixa = await conferirCaixa({ senha: chave, dados, correio, avisarResposta: true });
  let atual = dados;
  if (caixa.respostas || caixa.removidos || caixa.devolvidos || caixa.avisosSdr || caixa.avisosPositivo) {
    atual = (await rpc('conectividade_ler', { p_senha: chave }).catch(() => null)) || dados;
  }

  // 2) sinais de problema antes de enviar (devolvidos demais, reclamação de spam)
  const motivo = motivoParada(atual.envios || []);
  if (motivo) {
    await desligar(motivo);
    return NextResponse.json({ ok: true, parou: motivo, caixa }, { headers: semCache });
  }

  // 3) janela de envio (dia útil, horário, sem feriado nem recesso)
  const agora = DEV && req.headers.get('x-robo-agora') ? new Date(req.headers.get('x-robo-agora')) : new Date();
  const janela = avaliarJanela(agora, cfg.auto_janelas || PADRAO_AUTO.janelas);
  const temAlgo = caixa.respostas || caixa.removidos || caixa.devolvidos || caixa.avisosSdr || caixa.avisosPositivo || caixa.erros.length;
  if (!janela.aberta) {
    if (temAlgo) await registrar('caixa', 0, `Fora da janela de envio (${janela.motivo}). Caixa: ${resumoCaixa(caixa)}`, { caixa });
    return NextResponse.json({ ok: true, fora: janela.motivo, caixa }, { headers: semCache });
  }

  // 4) envio: poucos por vez, um de cada vez, com intervalo sorteado entre 90 e 150 segundos
  // ritmo: espalha o limite do dia pelas rodadas que ainda restam hoje (em teste, conta os de teste para o ritmo ser o mesmo)
  const limiteDia = Math.max(1, Math.min(200, Number(cfg.limite_diario) || 25));
  const hojeStr = agora.toDateString();
  const contaHoje = (lista) => (teste ? (lista || []).filter((e) => e.enviado_em && new Date(e.enviado_em).toDateString() === hojeStr).length : enviadosHoje(lista || []));
  const jaHoje = contaHoje(atual.envios);
  const porVez = quantosNestaRodada({ config: cfg.auto_por_execucao ?? PADRAO_AUTO.porExecucao, agora, jaHoje, limite: limiteDia, janelas: cfg.auto_janelas || PADRAO_AUTO.janelas });
  if (porVez < 1) return NextResponse.json({ ok: true, fora: `limite de ${limiteDia} por dia atingido`, caixa }, { headers: semCache });

  // 4a) a fila se monta sozinha: completa com os próximos provedores do público que ainda não receberam
  let restantes = null;
  const naFilaAgora = (atual.envios || []).filter((e) => e.status === 'pendente').length;
  if (naFilaAgora < porVez) {
    const swap = await rpc('swap_colr_ler', { p_senha: chave }).catch(() => null);
    const manuais = await rpc('swap_colr_email_manual_ler', { p_senha: chave }).catch(() => null);
    if (!swap || swap.erro) {
      await registrar('caixa', 0, 'Não consegui ler a base de provedores agora; tento de novo na próxima rodada.');
      return NextResponse.json({ ok: true, erro: 'base indisponível', caixa }, { headers: semCache });
    }
    const lote = proximoLote({ swap, manuais: manuais && !manuais.erro ? manuais : null, campanha: atual, quantos: porVez - naFilaAgora, teste });
    if (lote.faltas?.length) { await desligar(`O texto salvo do e-mail ainda tem campos por preencher: ${lote.faltas.join('  ')}. Preencha no Painel (Configurar e enviar > Texto do e-mail), salve e ligue o piloto de novo.`); return NextResponse.json({ ok: true, parou: parou }, { headers: semCache }); }
    if (lote.erro) { await desligar(lote.erro); return NextResponse.json({ ok: true, parou: parou }, { headers: semCache }); }
    restantes = lote.restantes;
    if (lote.lote.length) {
      const sel = await rpc('conectividade_selecionar', { p_senha: chave, p_itens: lote.lote }).catch((e) => ({ erro: e.message }));
      if (sel?.erro) { await registrar('caixa', 0, `Não consegui montar a fila agora (${sel.erro}); tento de novo na próxima rodada.`); return NextResponse.json({ ok: true, erro: sel.erro, caixa }, { headers: semCache }); }
      atual = (await rpc('conectividade_ler', { p_senha: chave }).catch(() => null)) || atual;
    }
  }
  const enviados = [], problemas = [];
  for (let i = 0; i < porVez; i++) {
    if (i > 0) { await espera(DEV && req.headers.get('x-robo-rapido') ? 500 : 90000 + Math.floor(Math.random() * 60000)); atual = (await rpc('conectividade_ler', { p_senha: chave }).catch(() => null)) || atual; }
    const r = await enviarFila({ senha: chave, dados: atual, correio, max: 1, por: 'Piloto automático' });
    if (r.erro) { await desligar(r.erro); return NextResponse.json({ ok: true, parou: r.erro }, { headers: semCache }); }
    if (!r.resultado.length) { if (!enviados.length && !problemas.length && restantes === 0) await avisoSemFila(r, atual); break; }
    for (const x of r.resultado) (x.status === 'enviado' ? enviados : problemas).push(x);
    const fatal = r.resultado.find((x) => CODIGOS_FATAIS.test(`${x.codigo} ${x.detalhe}`));
    if (fatal) { await desligar(`A Microsoft recusou o envio (${fatal.detalhe || fatal.codigo}). A caixa pode estar bloqueada: peça à TI para conferir.`); break; }
  }

  // texto com campo por preencher: todos os próximos falhariam também -> para e avisa
  const semTexto = problemas.find((x) => /campos por preencher/.test(x.detalhe));
  if (semTexto) await desligar('O texto do e-mail ainda tem campos por preencher (por exemplo, a assinatura entre colchetes). Corrija o texto, salve, limpe e refaça a fila.');
  // 3 erros de envio seguidos (contando execuções anteriores) param o piloto
  const errosEnvio = problemas.filter((x) => x.status === 'erro' && !/campos por preencher/.test(x.detalhe));
  if (!semTexto && errosEnvio.length && !enviados.length) {
    const seguidos = errosSeguidos([...errosEnvio.map(() => 'erro'), ...ultimosResultados(atual.execucoes)]);
    if (seguidos >= 3) await desligar(`${seguidos} erros seguidos no envio. Último: ${errosEnvio[errosEnvio.length - 1].detalhe || 'sem detalhe'}.`);
  }

  if (!parou && (enviados.length || problemas.length || temAlgo)) {
    const hoje = contaHoje((await rpc('conectividade_ler', { p_senha: chave }).catch(() => null))?.envios || atual.envios);
    const limite = Math.max(1, Math.min(200, Number(cfg.limite_diario) || 25));
    const texto = `${enviados.length ? `Enviado(s) agora: ${enviados.map((x) => x.nome).join(', ')}.` : 'Nenhum e-mail enviado nesta rodada.'}${problemas.length ? `\nCom problema: ${problemas.map((x) => `${x.nome} (${x.detalhe || x.status})`).join('; ')}.` : ''}\nHoje: ${fmt(hoje)} de ${fmt(limite)}.${restantes != null ? ` Provedores do público ainda sem convite: ${fmt(restantes)}.` : ''}\nCaixa: ${resumoCaixa(caixa)}`;
    await registrar(enviados.length ? 'disparo' : 'caixa', enviados.length, texto, { enviados, problemas, caixa });
    if (enviados.length) await avisar(`Projeto de Conectividade: campanha disparada (${fmt(enviados.length)} e-mail${enviados.length > 1 ? 's' : ''})`, `${texto}\n\nAcompanhe no Painel: Swap COLR > Painel > Projeto de Conectividade > Resultados.`);
  }
  return NextResponse.json({ ok: true, enviados: enviados.length, problemas: problemas.length, ...(parou ? { parou } : {}), caixa }, { headers: semCache });

  // fila vazia: avisa uma vez só (enquanto não houver disparo novo)
  async function avisoSemFila(r, d) {
    if (r.aviso && /Limite/.test(r.aviso)) return; // limite do dia: normal, sem aviso
    const ult = (d.execucoes || []).find((x) => ['disparo', 'fila_vazia'].includes(x.tipo));
    if (ult?.tipo === 'fila_vazia') return;
    await registrar('fila_vazia', 0, `Todos os provedores do público já receberam o convite${teste ? ' (de teste)' : ''}.`);
    await avisar('Projeto de Conectividade: todos os provedores já receberam', `O piloto automático enviou o convite a todos os provedores do público${teste ? ' (em modo de teste: tudo foi para a caixa de teste)' : ''}.\n\nEle continua conferindo a caixa e avisando as respostas. Provedores novos que entrarem na base (ou e-mails digitados à mão) entram na fila sozinhos na próxima rodada.`);
  }
}

const resumoCaixa = (c) => `${fmt(c.respostas)} resposta(s), ${fmt(c.removidos)} pedido(s) para sair, ${fmt(c.devolvidos)} devolvido(s), ${fmt(c.avisosSdr)} aviso(s) ao SDR${c.erros?.length ? `. Atenção: ${c.erros.join(' / ')}` : ''}.`;
// resultado de cada envio nas execuções anteriores, do mais novo para o mais antigo ('ok' ou 'erro')
function ultimosResultados(execucoes) {
  const out = [];
  for (const x of execucoes || []) {
    if (x.tipo !== 'disparo' && x.tipo !== 'caixa') continue;
    const d = x.dados || {};
    (d.problemas || []).filter((p) => p.status === 'erro' && !/campos por preencher/.test(p.detalhe || '')).forEach(() => out.push('erro'));
    (d.enviados || []).forEach(() => out.push('ok'));
    if (out.length > 10) break;
  }
  return out;
}
function errosSeguidos(lista) { let n = 0; for (const s of lista) { if (s !== 'erro') break; n++; } return n; }

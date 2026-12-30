import { createClient } from '@supabase/supabase-js';
import { erroSenha, trataErroSenha, esquecerSenha } from './senha';

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

// Toda chamada com senha passa por aqui (regra única: lib/senha.js e migração 012).
//   nulaEhSenha / falsoEhSenha: quando null / false é a resposta "senha errada" daquela função.
export async function rpcSenha(nome, args, { nulaEhSenha = false, falsoEhSenha = false } = {}) {
  const { data, error } = await supabase.rpc(nome, args);
  if (error) { const e = trataErroSenha(error); if (e.senha) esquecerSenha(args.p_senha); throw e; }
  if ((data && typeof data === 'object' && data.erro === 'senha') || (nulaEhSenha && data == null) || (falsoEhSenha && data === false)) {
    esquecerSenha(args.p_senha);
    throw erroSenha();
  }
  return data;
}

const COLS = 'id,localidade,regiao,uf,municipio,cod_localidade,cod_ibge,lat,lng,origem,origem_desc,status,cod_tup,rota';

/** Busca todos os orelhões paginando de 1000 em 1000 (limite do PostgREST). */
export async function fetchOrelhoes(onProgress) {
  const page = 1000;
  const { count } = await supabase.from('orelhoes').select('id', { count: 'exact', head: true });
  const total = count ?? 0;
  // sem_street_view (migração 011): se o banco ainda não tem a coluna, carrega sem ela
  let cols = COLS + ',sem_street_view';
  const teste = await supabase.from('orelhoes').select('sem_street_view').limit(1);
  if (teste.error) cols = COLS;
  const requests = [];
  for (let from = 0; from < total; from += page) {
    requests.push(
      supabase.from('orelhoes').select(cols).order('id').range(from, from + page - 1)
        .then(({ data, error }) => { if (error) throw error; onProgress?.(data.length, total, data); return data; })
    );
  }
  return (await Promise.all(requests)).flat();
}

// orelhão sem Street View por perto (migração 011): fica marcado para todos
export async function marcarSemStreetView(id) {
  const { data, error } = await supabase.rpc('marcar_sem_street_view', { p_id: id });
  if (error) throw error;
  return !!data;
}

export async function fetchProximos(lat, lng, limite = 15) {
  const { data, error } = await supabase.rpc('orelhoes_proximos', { p_lat: lat, p_lng: lng, p_limite: limite });
  if (error) throw error;
  return data;
}

/**
 * Salva os dados editáveis de um orelhão. `pos` é { lat, lng } ou null se a posição
 * não mudou. Retorna false se a senha de edição estiver errada.
 */
export async function atualizarOrelhao(id, senha, pos, dados) {
  return rpcSenha('atualizar_orelhao', {
    p_id: id, p_senha: senha, p_lat: pos?.lat ?? null, p_lng: pos?.lng ?? null,
    p_cod_localidade: dados.cod_localidade, p_cod_ibge: dados.cod_ibge, p_status: dados.status, p_cod_tup: dados.cod_tup,
  });
}
/**
 * Salva só a posição (sem senha — migration 006) e relê do banco para conferir.
 * Retorna { lat, lng } gravados, ou lança erro.
 */
export async function marcarPosicao(id, lat, lng, fonte, vista) {
  const args = { p_id: id, p_lat: lat, p_lng: lng, p_fonte: fonte || null };
  // vista da câmera do Street View (migration 007); sem ela, usa a função da 006
  let semVista = false;
  if (vista) Object.assign(args, { p_sv_lat: vista.lat, p_sv_lng: vista.lng, p_sv_heading: vista.heading, p_sv_pitch: vista.pitch });
  let { data, error } = await supabase.rpc('marcar_posicao', args);
  if (error && vista) { // banco ainda sem a 007: salva só a posição
    ({ data, error } = await supabase.rpc('marcar_posicao', { p_id: id, p_lat: lat, p_lng: lng, p_fonte: fonte || null }));
    semVista = true;
  }
  if (error) throw error;
  if (!data) throw new Error('orelhão não encontrado');
  const { data: o, error: e2 } = await supabase.from('orelhoes').select('lat,lng').eq('id', id).single();
  if (e2) throw e2;
  if (Math.abs(o.lat - lat) > 1e-6 || Math.abs(o.lng - lng) > 1e-6) throw new Error('o banco não gravou a posição nova');
  return { ...o, semVista };
}

/** Vista do Street View guardada (migration 007): { lat, lng, heading, pitch } ou null (também se a coluna ainda não existir). */
export async function fetchVista(id) {
  const { data, error } = await supabase.from('orelhoes').select('sv_lat,sv_lng,sv_heading,sv_pitch').eq('id', id).maybeSingle();
  if (error || data?.sv_lat == null) return null;
  return { lat: data.sv_lat, lng: data.sv_lng, heading: data.sv_heading ?? 0, pitch: data.sv_pitch ?? 0 };
}

// --- Fotos (migration 004) ---

const urlFoto = (caminho) => supabase.storage.from('fotos').getPublicUrl(caminho).data.publicUrl;

/** Fotos de um orelhão, da mais nova para a mais antiga: [{ id, url, legenda, criado_em }] */
export async function fetchFotos(orelhaoId) {
  const { data, error } = await supabase.from('orelhoes_fotos').select('id,caminho,legenda,criado_em')
    .eq('orelhao_id', orelhaoId).order('criado_em', { ascending: false });
  if (error) throw error;
  return data.map((f) => ({ ...f, url: urlFoto(f.caminho) }));
}

/** Envia uma foto (Blob JPEG). Retorna false se a senha estiver errada. */
export async function enviarFoto(orelhaoId, senha, blob, legenda) {
  const token = await rpcSenha('autorizar_foto', { p_id: orelhaoId, p_senha: senha });
  if (!token) return false;
  const caminho = `${orelhaoId}/${token}.jpg`;
  const { error: e2 } = await supabase.storage.from('fotos').upload(caminho, blob, { contentType: 'image/jpeg', upsert: false });
  if (e2) throw e2;
  const { data: id, error: e3 } = await supabase.rpc('registrar_foto', { p_token: token, p_caminho: caminho, p_legenda: legenda || null });
  if (e3) throw e3;
  if (!id) throw new Error('A foto foi enviada mas não pôde ser registrada.');
  return true;
}

/** Apaga uma foto (do app e do Storage). Retorna false se a senha estiver errada. */
export async function apagarFoto(fotoId, senha) {
  const caminho = await rpcSenha('apagar_foto', { p_foto_id: fotoId, p_senha: senha });
  if (!caminho) return false;
  await supabase.storage.from('fotos').remove([caminho]); // se falhar, só sobra o arquivo solto
  return true;
}

// --- Vídeos oficiais da Mandala (migrações 021/022): até 6 por painel, enviados pela senha de gestão geral ---

const urlVideoMandala = (caminho) => supabase.storage.from('mandala-videos').getPublicUrl(caminho).data.publicUrl;
export const MAX_VIDEOS_PAINEL = 6; // o mesmo limite da migração 022

/** { painel: [{ id, url, titulo, ordem, atualizado_em }, ...] } na ordem do painel. Sem a migração: {} (a Mandala fica só com as fotos).
 *  Com a 021 e sem a 022 (sem id/ordem) ainda funciona, com um vídeo por painel. */
export async function fetchVideosMandala({ estrito = false } = {}) {
  let { data, error } = await supabase.from('mandala_videos').select('id,painel,caminho,titulo,ordem,atualizado_em');
  if (error) ({ data, error } = await supabase.from('mandala_videos').select('painel,caminho,titulo,atualizado_em'));
  if (error) { if (estrito) throw error; return {}; }
  const r = {};
  [...data].sort((x, y) => (x.ordem ?? 1) - (y.ordem ?? 1) || String(x.atualizado_em).localeCompare(String(y.atualizado_em)))
    .forEach((v) => { (r[v.painel] ||= []).push({ ...v, url: urlVideoMandala(v.caminho) }); });
  return r;
}

/** Acrescenta um vídeo no fim da lista do painel. Senha errada: erro com .senha (rpcSenha). */
export async function enviarVideoMandala(painel, senha, arquivo, titulo) {
  const ext = /webm/i.test(arquivo.type) ? 'webm' : 'mp4';
  const token = await rpcSenha('mandala_video_autorizar', { p_painel: painel, p_senha: senha }, { nulaEhSenha: true });
  const caminho = `${painel}/${token}.${ext}`;
  const { error: e2 } = await supabase.storage.from('mandala-videos').upload(caminho, arquivo, { contentType: arquivo.type || 'video/mp4', upsert: false });
  if (e2) throw new Error(/row-level|policy|security/i.test(e2.message) ? `O painel já tem ${MAX_VIDEOS_PAINEL} vídeos.` : e2.message);
  const { data, error: e3 } = await supabase.rpc('mandala_video_registrar', { p_token: token, p_caminho: caminho, p_titulo: titulo || null });
  if (e3) throw e3;
  if (!data) throw new Error('O vídeo foi enviado mas não pôde ser registrado.');
  return data.id;
}

/** Tira um vídeo (pelo id) do site e do Storage. */
export async function apagarVideoMandala(id, senha) {
  const r = await rpcSenha('mandala_video_apagar', { p_id: id, p_senha: senha });
  if (r?.caminho) await supabase.storage.from('mandala-videos').remove([r.caminho]);
  return true;
}

/** Nova ordem dos vídeos de um painel (ids na ordem desejada). */
export async function ordenarVideosMandala(painel, ids, senha) {
  await rpcSenha('mandala_video_ordenar', { p_painel: painel, p_ids: ids, p_senha: senha });
  return true;
}

/** Muda o título de um vídeo (aparece na faixa "2 de 3 · título" da Mandala). */
export async function renomearVideoMandala(id, titulo, senha) {
  await rpcSenha('mandala_video_titulo', { p_id: id, p_titulo: titulo, p_senha: senha });
  return true;
}

// ---- Ação TUPs (Administração): leitura da planilha, protegida pela senha do SDR (migração 008) ----
// erro "função não existe" = migração ainda não rodada no Supabase
const semFuncao = (e) => e && (e.code === 'PGRST202' || /Could not find the function|does not exist/i.test(e.message || ''));
export async function acaoEntrar(senha) {
  let data;
  try { data = await rpcSenha('acao_tups_entrar', { p_senha: senha }); } catch (e) { if (semFuncao(e)) return 'sem-banco'; throw e; }
  if (!data) esquecerSenha(senha);
  return data ? 'ok' : 'senha';
}
// só o consultor de cada município (sem senha) — migração 010; null se a função ainda não existe
export async function acaoConsultores() {
  const { data, error } = await supabase.rpc('acao_tups_consultores');
  if (error) { if (semFuncao(error)) return null; throw error; }
  return data || [];
}
export async function acaoLer(senha) {
  try { return await rpcSenha('acao_tups_ler', { p_senha: senha }); } catch (e) { if (semFuncao(e)) return { semBanco: true }; throw e; } // { dados, atualizado_por, arquivo, gravado_em, tem_anterior } ou null
}
export async function acaoGravar(senha, dados) {
  try { return { gravadoEm: await rpcSenha('acao_tups_gravar', { p_senha: senha, p_dados: dados }, { nulaEhSenha: true }) }; }
  catch (e) { if (semFuncao(e)) return { semBanco: true }; throw e; }
}
export async function acaoDesfazer(senha) {
  return rpcSenha('acao_tups_desfazer', { p_senha: senha }, { nulaEhSenha: true });
}

// ---- Ferramenta SDR (Administração): pesquisa coletiva por município (migração 009) ----
async function rpcSdr(nome, args, opcoes) {
  try { return await rpcSenha(nome, args, opcoes); }
  catch (error) { if (semFuncao(error)) { const e = new Error('Banco da Ferramenta SDR não configurado (migração 009).'); e.semBanco = true; throw e; } throw error; }
}
export const sdrLer = (senha, desde = null) => rpcSdr('sdr_ler', { p_senha: senha, p_desde: desde });
export const sdrEntrar = (senha, nome, papel) => rpcSdr('sdr_entrar', { p_senha: senha, p_nome: nome, p_papel: papel }, { falsoEhSenha: true });
export const sdrSalvar = (senha, chave, uf, municipio, campos, atendente, status = null) =>
  rpcSdr('sdr_salvar', { p_senha: senha, p_chave: chave, p_uf: uf, p_municipio: municipio, p_campos: campos || {}, p_atendente: atendente, p_status: status });
export const sdrDesfazer = (senha, acaoId, atendente) => rpcSdr('sdr_desfazer', { p_senha: senha, p_acao: acaoId, p_atendente: atendente });
export const sdrImportar = (senha, estado) => rpcSdr('sdr_importar', { p_senha: senha, p_estado: estado }, { nulaEhSenha: true });

// ---- Uso do sistema (Administração): registro de uso do mapa, com a senha da Ação TUPs (migração 014) ----
export async function usoLer(senha, dias = 30) {
  try { return await rpcSenha('uso_ler', { p_senha: senha, p_dias: dias }, { nulaEhSenha: true }); } // [{ a, s, tp, uf, mun, d, ip, iu, ic, em }]
  catch (e) { if (semFuncao(e)) return { semBanco: true }; throw e; }
}
export async function usoPlanilha(senha) {
  try { return await rpcSenha('uso_planilha', { p_senha: senha }); } catch (e) { if (semFuncao(e)) return null; throw e; } // { dados } ou null
}

// ---- Gestão (Administração): a senha decide qual painel abre (migração 015) ----
// devolve o perfil ('acao' | 'geral' | …), 'senha' se errada, 'sem-banco' se a 015 não foi rodada
export async function gestaoPerfil(senha) {
  let data;
  try { data = await rpcSenha('gestao_perfil', { p_senha: senha }); } catch (e) { if (semFuncao(e)) return 'sem-banco'; throw e; }
  if (!data) esquecerSenha(senha);
  return data || 'senha';
}

// ---- Obrigação TUP (Gestão): Apresentação + Central, dados protegidos pela senha (migração 017) ----
export async function obrigacaoLer(senha) {
  let data;
  try { data = await rpcSenha('obrigacao_ler', { p_senha: senha }); } catch (e) { if (semFuncao(e)) return { semBanco: true }; throw e; }
  if (data == null) esquecerSenha(senha);
  return data; // { apresentacao, central (gzip+base64), arquivo, atualizado_em } | {} | null (senha)
}
export async function obrigacaoGravar(senha, apresentacao, centralGz, arquivo) {
  return rpcSenha('obrigacao_gravar', {
    p_senha: senha, p_apresentacao: apresentacao ?? null, p_central: centralGz ?? null, p_arquivo: arquivo ?? null,
  }); // data da gravação ou null (senha)
}

// ---- Frente de Vendas (Gestão): municípios e carteira por regional, protegidos pela senha (migração 018) ----
export async function vendasLer(senha) {
  let data;
  try { data = await rpcSenha('vendas_ler', { p_senha: senha }); } catch (e) { if (semFuncao(e)) return { semBanco: true }; throw e; }
  if (data == null) esquecerSenha(senha);
  return data; // { dados, arquivo, atualizado_em } | {} | null (senha)
}
export async function vendasGravar(senha, dados, arquivo) {
  return rpcSenha('vendas_gravar', { p_senha: senha, p_dados: dados, p_arquivo: arquivo ?? null }); // data da gravação ou null (senha)
}

// ---- Regionalização dos consultores (Frente de Vendas › Ação TUPs por consultor, migração 019) ----
export async function consultorRegionalLer(senha) {
  let data;
  try { data = await rpcSenha('consultor_regional_ler', { p_senha: senha }); } catch (e) { if (semFuncao(e)) return { semBanco: true }; throw e; }
  if (data == null) esquecerSenha(senha);
  return data; // [{ chave, nome, regional, em }] | null (senha)
}
export async function consultorRegionalGravar(senha, lista) {
  return rpcSenha('consultor_regional_gravar', { p_senha: senha, p_lista: lista }, { nulaEhSenha: true }); // data da gravação
}

// ---- Gerentes das regionais (Frente de Vendas, migração 020) ----
export async function gerenteRegionalLer(senha) {
  let data;
  try { data = await rpcSenha('gerente_regional_ler', { p_senha: senha }); } catch (e) { if (semFuncao(e)) return { semBanco: true }; throw e; }
  if (data == null) esquecerSenha(senha);
  return data; // [{ chave, nome, regional }] | null (senha)
}
export async function gerenteRegionalGravar(senha, lista) {
  return rpcSenha('gerente_regional_gravar', { p_senha: senha, p_lista: lista }, { nulaEhSenha: true });
}

// ---- Log do telefone (migrações 013 e 016): null = senha errada ----
export async function telefoneLogLer(senha, limite = 60) {
  const data = await rpcSenha('telefone_log_ler', { p_senha: senha, p_limite: limite });
  if (data == null) esquecerSenha(senha);
  return data;
}

// ---- Método Satelital (Painel de Gestão, migração 023): tabelas próprias, senha de gestão geral ----
async function rpcSatelital(nome, args) {
  try { return await rpcSenha(nome, args, { nulaEhSenha: true }); }
  catch (error) { if (semFuncao(error)) { const e = new Error('Banco do Método Satelital ainda não configurado (migração 023).'); e.semBanco = true; throw e; } throw error; }
}
export const satelitalLer = (senha) => rpcSatelital('satelital_ler', { p_senha: senha }); // { config: { chave: valor } }
export const satelitalGravar = (senha, chave, valor) => rpcSatelital('satelital_gravar', { p_senha: senha, p_chave: chave, p_valor: valor });
export const satelitalRegistrar = (senha, dados) => rpcSatelital('satelital_proposta_registrar', { p_senha: senha, p_dados: dados }); // { id, versao }
export const satelitalPropostas = (senha) => rpcSatelital('satelital_propostas', { p_senha: senha }); // { lista }
export const satelitalAprovar = (senha, id, valor) => rpcSatelital('satelital_proposta_aprovar', { p_senha: senha, p_id: id, p_valor: valor });
// migração 025: histórico das mudanças de preço e recusa de desconto pela diretoria
export const satelitalHistorico = (senha) => rpcSatelital('satelital_historico', { p_senha: senha }); // { lista: [{ chave, antes, depois, em }] }
export const satelitalRecusar = (senha, id) => rpcSatelital('satelital_proposta_recusar', { p_senha: senha, p_id: id });
// Swap COLR (22/12/2026, migração 027): bases próprias do projeto (orelhões COLR com tráfego e, depois, ISPs)
// e as posições marcadas no Swap (ficam à parte: nunca gravam na base principal de orelhões).
// Enquanto a migração não roda, a leitura volta null.
export async function swapColrLer(senha) {
  try { return await rpcSenha('swap_colr_ler', { p_senha: senha }); } // { tups, tups_info, isps, marcas }
  catch (e) { if (semFuncao(e)) return null; throw e; }
}
async function rpcSwap(nome, args) {
  try { return await rpcSenha(nome, args); }
  catch (e) { if (semFuncao(e)) { const x = new Error('Banco do Swap COLR ainda não configurado (migração 027).'); x.semBanco = true; throw x; } throw e; }
}
export const swapColrGravar = (senha, chave, dados, arquivo, por) => rpcSwap('swap_colr_gravar', { p_senha: senha, p_chave: chave, p_dados: dados, p_arquivo: arquivo || '', p_por: por || '' });
export const swapColrMarcar = (senha, m) => rpcSwap('swap_colr_marcar', { p_senha: senha, p_term: String(m.term), p_lat: m.lat, p_lng: m.lng,
  p_sv_lat: m.vista?.lat ?? null, p_sv_lng: m.vista?.lng ?? null, p_sv_heading: m.vista?.heading ?? null, p_sv_pitch: m.vista?.pitch ?? null, p_fonte: m.fonte || '', p_por: m.por || '' });

// Projeto de Conectividade (23/12/2026, migração 028): campanha de e-mail para os provedores (ISP).
async function rpcConect(nome, args) {
  try { return await rpcSenha(nome, args); }
  catch (e) { if (semFuncao(e)) { const x = new Error('Banco da campanha ainda não configurado (migração 028).'); x.semBanco = true; throw x; } throw e; }
}
export async function conectividadeLer(senha) { // { config, envios, saidas }; null enquanto a migração não rodou
  try { return await rpcSenha('conectividade_ler', { p_senha: senha }); }
  catch (e) { if (semFuncao(e)) return null; throw e; }
}
export const conectividadeConfig = (senha, chave, valor) => rpcConect('conectividade_config_gravar', { p_senha: senha, p_chave: chave, p_valor: valor });
export const conectividadeSelecionar = (senha, itens) => rpcConect('conectividade_selecionar', { p_senha: senha, p_itens: itens });
export const conectividadeMarcar = (senha, id, status, dados, por) => rpcConect('conectividade_marcar', { p_senha: senha, p_id: id, p_status: status, p_dados: dados || {}, p_por: por || 'Painel' });
export const conectividadeSaida = (senha, email, cnpj, motivo) => rpcConect('conectividade_saida_registrar', { p_senha: senha, p_email: email, p_cnpj: cnpj || null, p_motivo: motivo || '' });

// E-mail de provedor digitado à mão (30/12/2026, migração 030): um por CNPJ, em tabela própria (a base de ISPs é trocada inteira).
// Leitura: { "<cnpj>": { e, por, em } }; null enquanto a migração não rodou.
export async function swapColrEmailManualLer(senha) {
  try { return await rpcSenha('swap_colr_email_manual_ler', { p_senha: senha }); }
  catch (e) { if (semFuncao(e)) return null; throw e; }
}
// Grava (ou troca) o e-mail do CNPJ; e-mail vazio remove. Devolve { ok } ou { erro: 'email' | 'cnpj' }.
export async function swapColrEmailManualGravar(senha, cnpj, email, por) {
  try { return await rpcSenha('swap_colr_email_manual_gravar', { p_senha: senha, p_cnpj: cnpj, p_email: email || '', p_por: por || 'Painel' }); }
  catch (e) { if (semFuncao(e)) { const x = new Error('Banco ainda não configurado (migração 030).'); x.semBanco = true; throw x; } throw e; }
}
// Apaga de uma vez os envios pendentes da campanha (migração 032). Devolve { ok, removidos }.
export const conectividadeLimparFila = (senha) => rpcConect('conectividade_limpar_fila', { p_senha: senha });

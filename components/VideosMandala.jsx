'use client';

// Painel de Gestão › Vídeos da Mandala (migrações 021/022): os vídeos oficiais de cada painel do Portfólio de Soluções.
// Até 6 por painel, com título e ordem, iguais para todos os consultores; aparecem na hora, sem publicar o site.
// Na Mandala, o painel só mostra "Assistir vídeo(s)" quando tem vídeo aqui. Senha: a de gestão geral (já guardada na aba).

import { useCallback, useEffect, useRef, useState } from 'react';
import { GROUPS, NODES, COLR, QR, VIVO, TPLINK, STARLINK, FIBRA, OI } from '@/components/mandala/data';
import { fetchVideosMandala, enviarVideoMandala, apagarVideoMandala, ordenarVideosMandala, renomearVideoMandala, MAX_VIDEOS_PAINEL } from '@/lib/supabase';
import { BotoesTopo, useSenhaGestao } from '@/components/GestaoGeral';

const LIMITE = 50 * 1024 * 1024; // o mesmo do bucket (migração 021)
const TIPOS = ['video/mp4', 'video/webm'];

// painéis que têm foto (é nela que o vídeo toca), na ordem da roda e depois os satélites
const PAINEIS = [...NODES, COLR, QR, VIVO, TPLINK, STARLINK, FIBRA, OI]
  .filter((d) => d.img && !d.videoDe) // COLR da roda usa o vídeo do COLR: não entra duas vezes
  .map((d) => ({ id: d.id, nome: d.title.replace(/\s+/g, ' '), grupo: GROUPS[d.group]?.name || '', cor: GROUPS[d.group]?.color || '#94a3b8' }));

const mb = (n) => (n / 1024 / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' MB';
const data = (s) => { try { return new Date(s).toLocaleDateString('pt-BR'); } catch { return ''; } };

export default function VideosMandala({ onVoltar, onFechar }) {
  const [senha, erroAcesso] = useSenhaGestao(onFechar);
  const [videos, setVideos] = useState(null);
  const [semBanco, setSemBanco] = useState(false);
  const [ocupado, setOcupado] = useState(''); // id do painel em envio/remoção
  const [aviso, setAviso] = useState({ id: '', txt: '', erro: false });
  const arquivo = useRef(null), alvo = useRef('');

  const carregar = useCallback(() => fetchVideosMandala({ estrito: true })
    .then((v) => { setVideos(v); setSemBanco(false); })
    .catch(() => { setVideos({}); setSemBanco(true); }), []);
  useEffect(() => { if (senha) carregar(); }, [senha, carregar]);

  const falha = (id, e) => setAviso({ id, erro: true, txt: e?.bloqueado || e?.senha ? e.message : 'Não deu certo: ' + (e?.message || e) });

  const escolher = (id) => { alvo.current = id; setAviso({ id: '', txt: '' }); arquivo.current?.click(); };
  const enviar = async (f) => {
    const id = alvo.current;
    if (!f || !id) return;
    if (!TIPOS.includes(f.type)) { setAviso({ id, erro: true, txt: 'Use um vídeo MP4 ou WebM.' }); return; }
    if (f.size > LIMITE) { setAviso({ id, erro: true, txt: `O vídeo tem ${mb(f.size)}; o limite é 50 MB. Diminua a qualidade ou a duração.` }); return; }
    const titulo = prompt('Título do vídeo (aparece na Mandala, na faixa "1 de 2 · título"):', f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
    if (titulo === null) return;
    setOcupado(id); setAviso({ id, txt: `Enviando ${mb(f.size)}… pode levar alguns minutos, não feche esta tela.` });
    try {
      await enviarVideoMandala(id, senha, f, titulo.trim());
      await carregar();
      setAviso({ id, txt: 'Vídeo publicado: já aparece na Mandala para todos.' });
    } catch (e) { falha(id, e); }
    setOcupado('');
  };
  // ações num vídeo já publicado: roda, recarrega a lista e mostra o aviso
  const acao = async (painel, fn, ok) => {
    setOcupado(painel); setAviso({ id: '', txt: '' });
    try { await fn(); await carregar(); if (ok) setAviso({ id: painel, txt: ok }); } catch (e) { falha(painel, e); }
    setOcupado('');
  };
  const tirar = (p, v) => confirm(`Tirar o vídeo "${v.titulo || 'sem título'}" do painel "${p.nome}"?`)
    && acao(p.id, () => apagarVideoMandala(v.id, senha), 'Vídeo retirado.');
  const renomear = (p, v) => { const t = prompt('Novo título do vídeo:', v.titulo || ''); if (t !== null) acao(p.id, () => renomearVideoMandala(v.id, t.trim(), senha)); };
  const mover = (p, lista, k, d) => {
    const ids = lista.map((v) => v.id); [ids[k], ids[k + d]] = [ids[k + d], ids[k]];
    acao(p.id, () => ordenarVideosMandala(p.id, ids, senha));
  };

  const total = videos ? PAINEIS.filter((p) => videos[p.id]?.length).length : 0;
  const soma = videos ? PAINEIS.reduce((n, p) => n + (videos[p.id]?.length || 0), 0) : 0;
  const semId = videos && Object.values(videos).some((l) => l.some((v) => !v.id)); // banco ainda sem a 022
  return (
    <>
      <div className="admin-fundo prop-fundo" />
      <section className="prop-tela acao-tela a2-tela gestao-tela" role="dialog" aria-label="Vídeos da Mandala">
        <BotoesTopo onVoltar={onVoltar} onFechar={onFechar} />
        <main className="a2 mv">
          <span className="admin-selo">Área de gestão</span>
          <h2 className="gestao-hub-titulo">Vídeos da Mandala</h2>
          <p className="a2-note">
            Os vídeos oficiais de cada painel do Portfólio de Soluções (até {MAX_VIDEOS_PAINEL} por painel). Aparecem para todos na hora,
            com o botão &ldquo;Assistir vídeo&rdquo; sobre a foto do painel; com mais de um, o consultor troca de vídeo pelas setas
            (o seguinte nunca começa sozinho). Painel sem vídeo fica só com a foto. MP4 ou WebM, até 50 MB cada
            (cerca de 2 a 3 minutos em boa qualidade).
          </p>
          {!senha ? <p className="a2-note">{erroAcesso || 'Conferindo o acesso…'}</p>
            : !videos ? <p className="a2-note">Carregando…</p>
            : semBanco ? <p className="a2-note mv-erro">O banco ainda não tem a migração 021 (vídeos da Mandala). Rode a migração no Supabase e abra esta tela de novo.</p>
            : (
              <>
                <p className="mv-conta">{soma} {soma === 1 ? 'vídeo' : 'vídeos'} em {total} de {PAINEIS.length} painéis</p>
                {semId && <p className="a2-note mv-erro">Falta rodar a migração 022 no Supabase: até lá, cada painel aceita um vídeo só.</p>}
                <ul className="mv-lista">
                  {PAINEIS.map((p) => {
                    const lista = videos[p.id] || [], ocup = ocupado === p.id, cheio = lista.length >= MAX_VIDEOS_PAINEL || (semId && lista.length > 0);
                    return (
                      <li key={p.id} className={lista.length ? 'com' : ''} style={{ '--k': p.cor }}>
                        <span className="mv-nome"><b>{p.nome}</b><small>{p.grupo}</small></span>
                        <span className="mv-estado">{lista.length ? <>&#9654; {lista.length} {lista.length === 1 ? 'vídeo' : 'vídeos'}</> : <small>Sem vídeo</small>}</span>
                        <span className="mv-botoes">
                          <button type="button" className="cta" disabled={!!ocupado || cheio} title={cheio ? `Limite de ${MAX_VIDEOS_PAINEL} vídeos` : ''}
                            onClick={() => escolher(p.id)}>{ocup ? 'Aguarde…' : '+ Adicionar vídeo'}</button>
                        </span>
                        {lista.length > 0 && (
                          <ol className="mv-videos">
                            {lista.map((v, k) => (
                              <li key={v.id || v.caminho}>
                                <span className="mv-n">{k + 1}</span>
                                <span className="mv-titulo">{v.titulo || <i>sem título</i>} <small>desde {data(v.atualizado_em)}</small></span>
                                <span className="mv-botoes">
                                  {lista.length > 1 && v.id && <>
                                    <button type="button" className="cta mv-mini" disabled={!!ocupado || k === 0} title="Subir" onClick={() => mover(p, lista, k, -1)}>&#8593;</button>
                                    <button type="button" className="cta mv-mini" disabled={!!ocupado || k === lista.length - 1} title="Descer" onClick={() => mover(p, lista, k, 1)}>&#8595;</button>
                                  </>}
                                  <a className="cta" href={v.url} target="_blank" rel="noreferrer">Assistir</a>
                                  {v.id && <button type="button" className="cta" disabled={!!ocupado} onClick={() => renomear(p, v)}>Renomear</button>}
                                  {v.id && <button type="button" className="cta mv-tirar" disabled={!!ocupado} onClick={() => tirar(p, v)}>Tirar</button>}
                                </span>
                              </li>
                            ))}
                          </ol>
                        )}
                        {aviso.id === p.id && aviso.txt && <span className={`mv-aviso ${aviso.erro ? 'mv-erro' : ''}`}>{aviso.txt}</span>}
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          <input ref={arquivo} type="file" accept="video/mp4,video/webm" hidden onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; enviar(f); }} />
        </main>
      </section>
    </>
  );
}

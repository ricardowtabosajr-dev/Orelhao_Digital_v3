'use client';

// Painel de Gestão (senha de gestão geral, perfil 'geral' — migração 015): página com os ícones das
// ferramentas de gestão. Cada ícone abre a sua tela (adminTela em Home), que tem "Voltar" para cá.
// Para uma ferramenta nova: acrescentar em ITENS e tratar o id em Home.

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import dynamic from 'next/dynamic';
import { gestaoPerfil } from '@/lib/supabase';
import { useSenhaEsquecida } from '@/lib/senha';

const TelefoneLog = dynamic(() => import('@/components/TelefoneLog'), { ssr: false });

export const SESSAO_GESTAO = 'gestaoSenha'; // a mesma de components/UsoSistema.jsx e GestaoEntrada.jsx
const lerSessao = () => { try { return sessionStorage.getItem(SESSAO_GESTAO) || ''; } catch { return ''; } };
const esquecer = () => { try { sessionStorage.removeItem(SESSAO_GESTAO); } catch {} };

const ITENS = [
  {
    id: 'uso', nome: 'Uso do sistema', desc: 'Quem usa o mapa, de onde e o que consulta, cruzado com a planilha da Ação TUPs', cor: '#5cc3c5', cor2: '#2f9496',
    icone: (
      <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <circle cx="32" cy="32" r="23" fill="#fff" />
        <circle cx="25" cy="27" r="6" fill="#2f9496" /><path d="M14 44c1.5-6.5 6-10 11-10s9.5 3.5 11 10" fill="#5cc3c5" />
        <path d="M38 22l3 6 6.5 1-4.7 4.6 1.1 6.4-5.9-3.1" fill="#fbbf24" />
        <circle cx="44" cy="44" r="7" fill="#0d3b3c" /><path d="M41 44l2 2 4-4" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'tlog', nome: 'Log do telefone', desc: 'Linha do tempo das ligações feitas pelo QR Code, com as falhas destacadas', cor: '#38bdf8', cor2: '#0e7490',
    icone: (
      <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="9" y="9" width="46" height="46" rx="8" fill="#fff" />
        <path d="M19 17h7l3 8-4 2.5a18 18 0 0 0 8.5 8.5L36 32l8 3v7a2 2 0 0 1-2 2A27 27 0 0 1 17 19a2 2 0 0 1 2-2Z" fill="#0e7490" />
        <rect x="36" y="15" width="13" height="3" rx="1.5" fill="#38bdf8" /><rect x="40" y="21" width="9" height="3" rx="1.5" fill="#38bdf8" /><rect x="43" y="27" width="6" height="3" rx="1.5" fill="#22c55e" />
      </svg>
    ),
  },
  {
    id: 'obrigG', nome: 'Obrigação TUP', desc: 'Quantos orelhões a Método é obrigada a manter: apresentação e Central com a comprovação', cor: '#fbbf24', cor2: '#e8621b',
    icone: (
      <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="9" y="9" width="46" height="46" rx="8" fill="#fff" />
        <rect x="16" y="34" width="7" height="14" rx="1.5" fill="#1f6ad0" /><rect x="28.5" y="24" width="7" height="24" rx="1.5" fill="#e8621b" /><rect x="41" y="16" width="7" height="32" rx="1.5" fill="#14a04f" />
        <path d="M15 22l6 5 10-11" stroke="#2d8a8a" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'vendas', nome: 'Frente de Vendas', desc: 'Municípios, orelhões, localidades e clientes de carteira por regional', cor: '#2dd4bf', cor2: '#0f766e',
    icone: (
      <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="9" y="9" width="46" height="46" rx="8" fill="#fff" />
        <circle cx="32" cy="32" r="6" fill="#0f766e" />
        <path d="M32 26 22 18M32 26l10-8M32 38l-10 8M32 38l10 8" stroke="#94a3b8" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="14" y="13" width="12" height="9" rx="2" fill="#f59e0b" /><rect x="38" y="13" width="12" height="9" rx="2" fill="#a78bfa" />
        <rect x="14" y="42" width="12" height="9" rx="2" fill="#f472b6" /><rect x="38" y="42" width="12" height="9" rx="2" fill="#38bdf8" />
      </svg>
    ),
  },
  {
    // 20/12/2026: sistema de vendas da antena satelital (projeto Starlink-Vendas), em teste (components/Satelital.jsx)
    id: 'satelital', nome: 'Método Satelital', desc: 'Venda da antena satelital com telefone e Webex: cliente, apresentação, preços e proposta Word', cor: '#89ccd0', cor2: '#2a8a8e',
    icone: (
      <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="9" y="9" width="46" height="46" rx="8" fill="#fff" />
        <g transform="rotate(-35 44 20)"><rect x="40" y="16" width="8" height="8" rx="1.5" fill="#2a8a8e" /><rect x="31" y="17.5" width="8" height="5" rx="1" fill="#89ccd0" /><rect x="49" y="17.5" width="8" height="5" rx="1" fill="#89ccd0" /></g>
        <path d="M38 27 27 37" stroke="#89ccd0" strokeWidth="2" strokeDasharray="2.5 2.5" strokeLinecap="round" />
        <path d="M15 33a12 12 0 0 0 16 16Z" fill="#2a8a8e" />
        <path d="M23 41l-4 9M17 50h8" stroke="#929497" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'mvideos', nome: 'Vídeos da Mandala', desc: 'O vídeo oficial de cada painel do Portfólio de Soluções, igual para todos', cor: '#2dd4bf', cor2: '#0e7490',
    icone: (
      <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="9" y="13" width="46" height="34" rx="6" fill="#fff" />
        <path d="M28 22v16l13-8Z" fill="#0e7490" />
        <rect x="20" y="51" width="24" height="3" rx="1.5" fill="#2dd4bf" />
        <circle cx="48" cy="17" r="7" fill="#fbbf24" /><path d="M48 13.5v7M44.5 17h7" stroke="#0d3b3c" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    ),
  },
];

const IcoVoltar = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M15 6l-6 6 6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const IcoSair = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M9 8l-4 4 4 4M5 12h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const IcoFechar = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>;

// botões no topo (faixa principal): Voltar ao painel (opcional), Sair (esquece a senha e volta ao mapa), Fechar
export function BotoesTopo({ onVoltar, onFechar }) {
  const [slot, setSlot] = useState(null);
  useEffect(() => { setSlot(document.getElementById('topbar-acao')); }, []);
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') onFechar(); };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [onFechar]);
  if (!slot) return null;
  return createPortal(
    <>
      {onVoltar && <button type="button" className="cta" onClick={onVoltar} title="Voltar ao Painel de Gestão"><IcoVoltar /><span className="rotulo">Painel de Gestão</span></button>}
      <button type="button" className="cta" onClick={() => { esquecer(); onFechar(); }} title="Sair e voltar ao mapa"><IcoSair /><span className="rotulo">Sair</span></button>
      <button type="button" className="cta fechar-acao" onClick={onFechar} aria-label="Fechar" title="Fechar (Esc)"><IcoFechar /></button>
    </>,
    slot,
  );
}

// confere a senha guardada nesta aba; sem ela (ou vencida), volta ao mapa
export function useSenhaGestao(onFechar) {
  const [senha] = useState(lerSessao);
  const [ok, setOk] = useState(false);
  const [erro, setErro] = useState('');
  useSenhaEsquecida(SESSAO_GESTAO, onFechar); // deixou de valer em outra tela da aba
  useEffect(() => {
    if (!senha) { onFechar(); return; }
    gestaoPerfil(senha).then((r) => { if (r === 'geral') setOk(true); else { esquecer(); onFechar(); } })
      .catch((e) => { if (e?.bloqueado) setErro(e.message); else setOk(true); });
  }, [senha]); // eslint-disable-line react-hooks/exhaustive-deps
  return [ok ? senha : '', erro];
}

export default function GestaoGeral({ onAbrir, onFechar }) {
  const [senha, erroAcesso] = useSenhaGestao(onFechar);
  return (
    <>
      <div className="admin-fundo prop-fundo" />
      <section className="prop-tela acao-tela a2-tela gestao-tela" role="dialog" aria-label="Painel de Gestão">
        <BotoesTopo onFechar={onFechar} />
        <main className="a2 gestao-hub">
          <span className="admin-selo">Área de gestão</span>
          <h2 className="gestao-hub-titulo">Painel de Gestão</h2>
          <p className="a2-note">Escolha a ferramenta.</p>
          {!senha ? <p className="a2-note">{erroAcesso || 'Conferindo o acesso…'}</p> : (
            <div className="gestao-grade">
              {ITENS.map((f) => (
                <button key={f.id} id={`gestao-${f.id}`} type="button" className="admin-item" style={{ '--cor': f.cor, '--cor2': f.cor2 }} onClick={() => onAbrir(f.id)}>
                  <i className="admin-icone">{f.icone}</i>
                  <span className="admin-txt"><b>{f.nome}</b><small>{f.desc}</small></span>
                </button>
              ))}
            </div>
          )}
        </main>
      </section>
    </>
  );
}

// Log do telefone dentro do Painel de Gestão (mesma tela de /telefone/log, sem pedir outra senha)
export function TelefoneLogGestao({ onVoltar, onFechar }) {
  const [senha, erroAcesso] = useSenhaGestao(onFechar);
  return (
    <>
      <div className="admin-fundo prop-fundo" />
      <section className="prop-tela acao-tela a2-tela gestao-tela" role="dialog" aria-label="Log do telefone">
        <BotoesTopo onVoltar={onVoltar} onFechar={onFechar} />
        {senha ? <TelefoneLog senhaInicial={senha} embutido /> : <main className="a2"><p className="a2-note">{erroAcesso || 'Conferindo o acesso…'}</p></main>}
      </section>
    </>
  );
}

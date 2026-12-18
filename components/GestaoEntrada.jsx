'use client';

// Botão "Gestão" da Administração: pede uma senha e abre o painel que ela libera (migração 015).
//   perfil 'acao'  (senha da Ação TUPs)  → Ação TUPs
//   perfil 'geral' (senha de gestão)     → Painel de Gestão (Uso do sistema, Log do telefone, Obrigação TUP…)
//   perfil 'obrigacao'                   → Obrigação TUP (Apresentação + Central)
//   perfil 'portfolio' (18/12/2026)      → só o Portfólio de Soluções (Mandala), sem o Painel de Gestão
// Com `so` (ex.: so="geral" ou so={['geral','portfolio']}, destino="portfolio"), a janela só aceita esses perfis e abre `destino`
// (assim uma ferramenta do Apoio fica travada pela senha de gestão). Se a aba já guarda essa senha, entra direto.
// Para um perfil novo: cadastrar 'gestao_senha:<perfil>' no app_config e acrescentar aqui a tela.

import { useEffect, useState } from 'react';
import { gestaoPerfil } from '@/lib/supabase';
const SESSAO_GESTAO = 'gestaoSenha'; // a mesma de components/UsoSistema.jsx

// perfil → tela (adminTela em Home) e onde a senha fica guardada nesta aba do navegador
const PERFIS = {
  acao: { tela: 'acao', sessao: 'acaoTupsSenha' },
  geral: { tela: 'gestao', sessao: SESSAO_GESTAO }, // Painel de Gestão (components/GestaoGeral.jsx)
  obrigacao: { tela: 'obrig', sessao: 'obrigSenha' }, // Obrigação TUP (components/ObrigacaoTup.jsx)
  portfolio: { tela: 'portfolio', sessao: 'portfolioSenha' }, // só o Portfólio de Soluções (app_config 'gestao_senha:portfolio')
};

export default function GestaoEntrada({ onAbrir, onCancelar, so = null, destino = null, titulo = 'Gestão', texto = null }) {
  const [s, setS] = useState('');
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  const aceitos = so ? [].concat(so) : null; // perfis que esta janela aceita (null = qualquer um)
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onCancelar(); } };
    addEventListener('keydown', esc, true);
    return () => removeEventListener('keydown', esc, true);
  }, [onCancelar]);

  const conferir = async (senha, guardada = false) => {
    setErro(''); setIndo(true);
    try {
      const r = await gestaoPerfil(senha);
      const p = PERFIS[r];
      if (p && (!aceitos || aceitos.includes(r))) { try { sessionStorage.setItem(p.sessao, senha); } catch {} onAbrir(so ? destino : p.tela); return; }
      if (guardada) { setIndo(false); return; } // senha guardada que não serve: só pede a senha
      setErro(r === 'sem-banco' ? 'Banco ainda não configurado (migração 015).' : r === 'senha' ? 'Senha incorreta.'
        : so ? 'Esta senha não libera esta área.' : 'Esta senha ainda não tem um painel.');
    } catch (err) { setErro(err.bloqueado ? err.message : 'Não foi possível conferir a senha: ' + (err.message || err)); }
    setIndo(false);
  };
  const entrar = (e) => { e.preventDefault(); conferir(s); };
  // perfil exigido e senha dele já guardada nesta aba: entra sem pedir de novo
  useEffect(() => {
    if (!aceitos) return;
    let g = ''; try { for (const a of aceitos) { g = sessionStorage.getItem(PERFIS[a]?.sessao) || ''; if (g) break; } } catch {}
    if (g) conferir(g, true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <div className="admin-fundo gestao-fundo" onClick={onCancelar} />
      <div className="gestao-janela" role="dialog" aria-label={titulo}>
        <form className="a2-gate-box gestao-box" onSubmit={entrar} autoComplete="off">
          <div className="gestao-cab">
            <h2>{titulo}</h2>
            <button type="button" className="admin-x" onClick={onCancelar} aria-label="Fechar" title="Fechar (Esc)">×</button>
          </div>
          <p>{texto || 'Informe a sua senha: ela abre o painel de gestão correspondente.'}</p>
          <input type="password" value={s} onChange={(e) => setS(e.target.value)} placeholder="Senha" autoFocus />
          <div className="a2-gate-err">{erro}</div>
          <button type="submit" disabled={!s || indo}>{indo ? 'Conferindo…' : 'Entrar'}</button>
        </form>
      </div>
    </>
  );
}

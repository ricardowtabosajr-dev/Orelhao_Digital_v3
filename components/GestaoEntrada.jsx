'use client';

// Botão "Gestão" da Administração: pede uma senha e abre o painel que ela libera (migração 015).
//   perfil 'acao'  (senha da Ação TUPs)  → Ação TUPs
//   perfil 'geral' (senha de gestão)     → Painel de Gestão (Uso do sistema, Log do telefone, Obrigação TUP…)
//   perfil 'obrigacao'                   → Obrigação TUP (Apresentação + Central)
// Para um perfil novo: cadastrar 'gestao_senha:<perfil>' no app_config e acrescentar aqui a tela.

import { useEffect, useState } from 'react';
import { gestaoPerfil } from '@/lib/supabase';
const SESSAO_GESTAO = 'gestaoSenha'; // a mesma de components/UsoSistema.jsx

// perfil → tela (adminTela em Home) e onde a senha fica guardada nesta aba do navegador
const PERFIS = {
  acao: { tela: 'acao', sessao: 'acaoTupsSenha' },
  geral: { tela: 'gestao', sessao: SESSAO_GESTAO }, // Painel de Gestão (components/GestaoGeral.jsx)
  obrigacao: { tela: 'obrig', sessao: 'obrigSenha' }, // Obrigação TUP (components/ObrigacaoTup.jsx)
};

export default function GestaoEntrada({ onAbrir, onCancelar }) {
  const [s, setS] = useState('');
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onCancelar(); } };
    addEventListener('keydown', esc, true);
    return () => removeEventListener('keydown', esc, true);
  }, [onCancelar]);

  const entrar = async (e) => {
    e.preventDefault(); setErro(''); setIndo(true);
    try {
      const r = await gestaoPerfil(s);
      const p = PERFIS[r];
      if (p) { try { sessionStorage.setItem(p.sessao, s); } catch {} onAbrir(p.tela); return; }
      setErro(r === 'sem-banco' ? 'Banco ainda não configurado (migração 015).' : r === 'senha' ? 'Senha incorreta.' : 'Esta senha ainda não tem um painel.');
    } catch (err) { setErro(err.bloqueado ? err.message : 'Não foi possível conferir a senha: ' + (err.message || err)); }
    setIndo(false);
  };

  return (
    <>
      <div className="admin-fundo gestao-fundo" onClick={onCancelar} />
      <div className="gestao-janela" role="dialog" aria-label="Gestão">
        <form className="a2-gate-box gestao-box" onSubmit={entrar} autoComplete="off">
          <div className="gestao-cab">
            <h2>Gestão</h2>
            <button type="button" className="admin-x" onClick={onCancelar} aria-label="Fechar" title="Fechar (Esc)">×</button>
          </div>
          <p>Informe a sua senha: ela abre o painel de gestão correspondente.</p>
          <input type="password" value={s} onChange={(e) => setS(e.target.value)} placeholder="Senha" autoFocus />
          <div className="a2-gate-err">{erro}</div>
          <button type="submit" disabled={!s || indo}>{indo ? 'Conferindo…' : 'Entrar'}</button>
        </form>
      </div>
    </>
  );
}

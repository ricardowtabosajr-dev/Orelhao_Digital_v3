// Regra única das senhas (migração 012). Vale para TODAS as senhas do sistema, as de hoje e as que vierem:
//   * No banco, toda função com senha confere pela senha_valida(chave, senha) ou pela senha_freio(grupo, ok):
//     8 erros em 10 min no mesmo IP -> bloqueio de 15 min naquele grupo de senha.
//   * Com senha errada a função DEVOLVE null / false / {"erro":"senha"} (não levanta erro, senão o erro não fica contado).
//   * No site, toda chamada com senha passa por rpcSenha (lib/supabase.js), que:
//       - transforma a resposta "senha errada" em erro com .senha = true ("Senha incorreta.");
//       - transforma o bloqueio em erro com .bloqueado = true (mensagem amigável);
//       - esquece a senha guardada na aba quando ela não serve mais (evita somar erros sozinha).
//   * A tela que guarda a senha na aba usa useSenhaEsquecida(chave, ...) para voltar à tela de senha.
import { useEffect, useRef } from 'react';

export const MSG_SENHA = 'Senha incorreta.';
export const MSG_BLOQUEIO = 'Muitas tentativas com senha errada. Aguarde 15 minutos e tente de novo.';

export function erroSenha() {
  const e = new Error(MSG_SENHA);
  e.senha = true;
  return e;
}

// erro vindo do banco -> erro com a mensagem certa (o resto passa como está)
export function trataErroSenha(error) {
  const m = error?.message || '';
  if (/Muitas tentativas/i.test(m)) { const e = new Error(MSG_BLOQUEIO); e.bloqueado = true; return e; }
  if (error?.code === '28P01' || /senha incorreta/i.test(m)) return erroSenha(); // banco ainda sem a 012
  return error;
}

// apaga desta aba toda senha guardada igual à que não serve mais e avisa as telas abertas
export function esquecerSenha(senha) {
  if (!senha) return;
  const fora = [];
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const k = sessionStorage.key(i);
      if (k && sessionStorage.getItem(k) === senha) { sessionStorage.removeItem(k); fora.push(k); }
    }
  } catch {}
  if (fora.length) try { dispatchEvent(new CustomEvent('senha-esquecida', { detail: fora })); } catch {}
}

// a tela que guarda a senha em sessionStorage[chave] chama aoEsquecer quando ela deixa de servir
export function useSenhaEsquecida(chave, aoEsquecer) {
  const cb = useRef(aoEsquecer);
  cb.current = aoEsquecer;
  useEffect(() => {
    const f = (e) => { if (e.detail?.includes(chave)) cb.current(); };
    addEventListener('senha-esquecida', f);
    return () => removeEventListener('senha-esquecida', f);
  }, [chave]);
}

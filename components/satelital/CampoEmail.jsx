'use client';
// Campo de e-mail do provedor (digitado à mão). Usado no cartão do mapa e na lista de provedores do Painel.
// valor = e-mail que o provedor tem hoje (da base ou digitado); manual = true quando foi digitado à mão.
import { useState } from 'react';

export default function CampoEmail({ valor, manual, onSalvar, compacto = false }) {
  const [edit, setEdit] = useState(false);
  const [txt, setTxt] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');

  const abrir = () => { setTxt(manual ? valor : ''); setErro(''); setEdit(true); };
  const gravar = async (v) => {
    setOcupado(true); setErro('');
    try { const msg = await onSalvar(v); if (msg) setErro(msg); else setEdit(false); }
    catch (e) { setErro(e?.message || 'Não foi possível salvar.'); }
    setOcupado(false);
  };
  const enviar = (ev) => { ev.preventDefault(); ev.stopPropagation(); gravar(txt.trim()); };

  if (!edit) {
    return (
      <span className={`cm-campo${compacto ? ' cm-cp' : ''}`}>
        {valor ? <small className="cm-valor">{valor}{manual ? <i className="cm-tag">manual</i> : null}</small> : <small className="cm-vazio">sem e-mail</small>}
        <button type="button" className="sat-orl-um cm-bt" onClick={abrir} title={valor ? 'Trocar o e-mail deste provedor' : 'Digitar o e-mail deste provedor'}>{manual ? 'Trocar' : valor ? 'Usar outro' : 'Adicionar e-mail'}</button>
      </span>
    );
  }
  return (
    <form className={`cm-campo cm-edit${compacto ? ' cm-cp' : ''}`} onSubmit={enviar}>
      <input type="email" className="cm-in" value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="nome@provedor.com.br" aria-label="E-mail do provedor" autoFocus disabled={ocupado} />
      <button type="submit" className="sat-orl-um cm-bt" disabled={ocupado || !txt.trim()}>{ocupado ? 'Salvando…' : 'Salvar'}</button>
      {manual && <button type="button" className="sat-orl-um cm-bt" disabled={ocupado} onClick={() => gravar('')} title="Apaga o e-mail digitado (volta ao da base, se houver)">Remover</button>}
      <button type="button" className="sat-orl-um cm-bt" disabled={ocupado} onClick={() => setEdit(false)}>Cancelar</button>
      {erro && <small className="cm-erro" role="alert">{erro}</small>}
    </form>
  );
}

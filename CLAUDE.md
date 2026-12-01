# Orelhão Digital: regras do projeto

## Senhas: uma regra só, para as de hoje e as que vierem

Toda senha digitada por uma pessoa segue a mesma regra (migração 012, `lib/senha.js`):
8 erros em 10 minutos no mesmo IP bloqueiam aquele grupo de senha por 15 minutos, e acertar zera a contagem.

**No banco (migração nova com senha):**
- A senha fica no `app_config`, nunca no código nem no repositório (o repositório é público).
- A função confere com `public.senha_valida('<chave>', p_senha)`. Para um perfil de Gestão novo basta a linha
  `gestao_senha:<perfil>` no `app_config`: o `gestao_perfil` já aplica o freio.
- Com senha errada, a função **devolve** `null`, `false` ou `{"erro":"senha"}`. Nunca levanta erro (`raise`),
  porque o erro desfaz a contagem e a senha fica sem limite.
- Função interna (auxiliar) leva `revoke all on function ... from public, anon, authenticated;`. No Supabase,
  `from public` sozinho não fecha, porque toda função nova já nasce liberada para a chave pública.
- Depois de rodar a migração: `select * from public.auditoria_senhas();` tem de voltar vazio.

**No site:**
- Toda chamada com senha passa por `rpcSenha` (`lib/supabase.js`), nunca `supabase.rpc` direto.
- A tela que guarda a senha na aba (`sessionStorage`) usa `useSenhaEsquecida(chave, ...)` para voltar à tela
  de senha quando ela deixar de valer.
- Erro com `.bloqueado` mostra a própria mensagem ("Muitas tentativas…"); erro com `.senha` é "Senha incorreta.".

**Fora do banco:** o token do telefone (`TELEFONE_TOKEN`, na Vercel) não é senha digitada: é uma chave longa e
aleatória, por isso fica fora do freio. Uma senha curta, que alguém digita, nunca vai para variável da Vercel;
vai para o `app_config` e segue a regra acima.

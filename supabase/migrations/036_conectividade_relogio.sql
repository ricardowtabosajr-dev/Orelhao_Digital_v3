-- Projeto de Conectividade: piloto automático (parte 2 de 2: o relógio).
-- O próprio Supabase chama o site a cada 15 minutos, de segunda a sexta, das 8h às 17h45 (Brasília = UTC-3).
-- Cada chamada confere a caixa; o envio só acontece se o piloto estiver LIGADO no Painel e dentro da janela de horário.
-- A chave do robô é criada aqui mesmo, aleatória (64 caracteres), e guardada no app_config e no cofre (Vault):
-- ninguém precisa ver nem digitar. Para desligar o relógio: select cron.unschedule('conectividade-robo');

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

do $$
declare v text; v_id uuid;
begin
  select value into v from public.app_config where key = 'gestao_senha:robo';
  if v is null then
    v := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
    insert into public.app_config (key, value) values ('gestao_senha:robo', v);
  end if;
  select id into v_id from vault.secrets where name = 'conectividade_robo';
  if v_id is null then
    perform vault.create_secret(v, 'conectividade_robo', 'Chave do robô do Projeto de Conectividade');
  else
    perform vault.update_secret(v_id, v);
  end if;
end $$;

select cron.unschedule(jobid) from cron.job where jobname = 'conectividade-robo';

select cron.schedule('conectividade-robo', '*/15 11-20 * * 1-5', $job$
  select net.http_post(
    url := 'https://orelhao-digital-v3.vercel.app/api/conectividade/robo',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'conectividade_robo')),
    body := '{}'::jsonb,
    timeout_milliseconds := 300000)
$job$);

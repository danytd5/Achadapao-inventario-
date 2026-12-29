# Achadapão · Inventário

## 1. Supabase
1. Criar um projeto em supabase.com (região europeia).
2. SQL Editor: correr `supabase/1_schema.sql` e depois `supabase/2_catalogo_2025.sql`.
3. SQL Editor: correr `supabase/4_sem_login.sql`.
4. Authentication > Users > Add user (com "Auto Confirm"): só `admin@achadapao.app`. A palavra-passe é o PIN da Gestão (use um longo).
5. Depois correr `supabase/3_perfis.sql` e desligar novos registos em Authentication > Sign In / Providers.
6. Em Project Settings (API Keys / Data API), copiar o URL do projeto e a chave publishable (ou anon). Nunca usar a chave secreta / service_role.

## 2. Colocar online (Vercel)
1. Pôr esta pasta num repositório GitHub.
2. vercel.com > Add New > Project > importar o repositório (deteta Vite).
3. Environment Variables: `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
4. Deploy. No telemóvel, abrir o endereço e "Adicionar ao ecrã principal".

No computador: copiar `.env.example` para `.env`, preencher, `npm install`, `npm run dev`.

## 3. Utilização
- Ligação direta por local: acrescentar ao endereço `?local=fabrica`, `?local=memmartins` ou `?local=merces`.
- Testar: em Gestão, "Novo inventário" > "Teste". Para a contagem oficial, criar outro (o teste fica fechado) ou usar o "Inventário 2026" antes de testar.
- Campo vazio = por contar; 0 = contado, sem stock.
- É preciso rede para gravar: confirmar que aparece "Guardado".

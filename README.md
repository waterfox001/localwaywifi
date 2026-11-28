# LOCALWAY Wi-Fi

Painel para cadastrar estabelecimentos, compartilhar redes de convidados e gerar endereços públicos para plaquinhas NFC. O frontend usa React, TypeScript, Tailwind CSS e Vite. O Supabase fornece autenticação, API e banco PostgreSQL.

## Configurar o Supabase

1. Crie um projeto no Supabase. No **SQL Editor**, execute todo o arquivo [supabase/migrations/202611280001_localway_wifi.sql](supabase/migrations/202611280001_localway_wifi.sql) uma vez. A migração cria a tabela, a lista de administradores, a política de acesso e a consulta pública.
2. Em **Authentication → Users**, adicione um usuário com e-mail e senha. Confirme o e-mail na criação para permitir a entrada imediata. Copie o UUID do usuário.
3. Autorize esse usuário no **SQL Editor**, substituindo o UUID de exemplo pelo UUID cadastrado.

   ```sql
   insert into localway_private.admin_users (user_id)
   values ('00000000-0000-0000-0000-000000000000')
   on conflict (user_id) do nothing;
   ```

   Repita para cada administrador. Para revogar o acesso, remova o UUID dessa tabela. Desative o cadastro público de novas contas nas configurações do Supabase Auth se o projeto for dedicado a este sistema.
4. Copie a URL do projeto e a chave **Publishable**. A chave legada **anon** também funciona. As variáveis VITE são incorporadas ao frontend e devem conter somente credenciais públicas. Use as chaves Secret e service_role exclusivamente em ambientes de servidor autorizados.

Referências oficiais do Supabase [chaves de API](https://supabase.com/docs/guides/getting-started/api-keys), [usuários](https://supabase.com/docs/guides/auth/users) e [configuração de autenticação](https://supabase.com/docs/guides/auth/general-configuration).

## Executar localmente

Use Node.js 22.12 ou superior. No PowerShell, a partir da raiz do projeto:

```powershell
Copy-Item .env.example .env.local
npm ci
npm run dev
```

Preencha **.env.local** com VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY antes de iniciar o Vite, ou reinicie o servidor após editar as variáveis. O painel fica em **/** e **/admin**. Para validar os tipos e gerar a versão de produção, execute `npm run build`.

## Publicar na Vercel

1. Envie o conteúdo desta pasta a um repositório Git e importe o repositório na Vercel. Se o projeto estiver dentro de um monorepo, selecione a pasta que contém o package.json como **Root Directory**.
2. Adicione VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY às variáveis de ambiente de produção. Caso configure um domínio definitivo, defina também VITE_PUBLIC_SITE_URL com a origem HTTPS, por exemplo `https://wifi.exemplo.com.br`. O painel usará esse domínio ao visualizar ou copiar links. Sem essa variável, o painel usa a origem atual.
3. Faça o deploy. O **vercel.json** configura a compilação e o acesso direto a **/admin** e **/wifi/:slug**. Alterações nas variáveis VITE exigem novo deploy.
4. Abra o painel na URL publicada, entre com a conta autorizada e cadastre uma rede de teste. Em uma janela anônima ou outro dispositivo, abra o link público e teste a cópia do nome da rede e da senha.
5. Confirme o endereço definitivo e grave-o como URL na plaquinha NFC. Teste a leitura da plaquinha e a cópia em Android e iOS usando o endereço HTTPS de produção.

[Vite na Vercel](https://vercel.com/docs/frameworks/frontend/vite)

## Operação

- O nome do estabelecimento sugere um identificador. É possível ajustá-lo antes do cadastro. Quando há conflito, o painel pede outro identificador e o banco impede a duplicidade.
- Alterar o nome do estabelecimento, o SSID, a senha ou o logo preserva o endereço publicado. Alterar o identificador manualmente muda o endereço. Excluir o cadastro desativa o link.
- Use apenas redes de convidados. Qualquer pessoa que conheça ou adivinhe um link pode ver os dados daquela rede. A API pública consulta um identificador por vez e devolve somente nome, SSID, senha e logo.
- O PostgreSQL persiste os cadastros, inclusive o logo, redimensionado no navegador. O SDK do Supabase pode guardar a sessão de login no navegador para manter o administrador conectado.
- A função de cópia usa a área de transferência do navegador em HTTPS. Se o navegador bloquear o acesso, selecione e copie o conteúdo manualmente.

# Portal de Chamados

## Acesso e Deploy

- **Backend (Render):** https://portal-chamados-6qm3.onrender.com/

- **Frontend (Firebase Hosting):** https://portal-chamados-dev.web.app/

### Credenciais de acesso (ambiente de testes)

- **Senha padrão:** `Senha@123`

- **Usuário `agent`:** `chamado_agent@email.com`

- **Usuário `user`:** `chamado_user@email.com`

- **Usuário `admin`:** `chamado_admin@email.com`

### Como acessar o projeto

1. Acesse <https://portal-chamados-dev.web.app/> (ou abra diretamente `/login.html`).

2. Autentique-se com um dos perfis listados acima e a senha padrão `Senha@123`.

3. A aplicação consumirá a API em `https://portal-chamados-6qm3.onrender.com` (endpoint de saúde disponível em `/health`).

> **Cold start / hibernação:** em planos gratuitos ou após inatividade, a primeira requisição pode demorar alguns segundos. Acesse https://portal-chamados-6qm3.onrender.com/health e aguarde o retorno `{"ok":true}`.

## Como rodar localmente

### Pré-requisitos

- Node.js (versão 20+ recomendada)

- npm

- Firebase CLI (opcional, apenas para deploys manuais no Hosting)

### 1. Backend (Node.js / Express)

```
cd backend
npm install
npm start

```

- Certifique-se de configurar as variáveis de ambiente necessárias (como credenciais do Firebase Admin e `CORS_ORIGIN`, por exemplo `http://localhost:5308` ou `https://portal-chamados-dev.web.app`).

- Verifique se o serviço responde em `http://localhost:<PORT>/health`.

### 2. Frontend (estático)

Sirva a pasta `frontend/` usando o servidor estático de sua preferência (ex.: Live Server no VS Code ou `npx serve`):

```
cd frontend
npx serve .

```

- Confirme em `frontend/js/config.js` se `API_BASE_URL` aponta para o backend desejado (local ou Render).

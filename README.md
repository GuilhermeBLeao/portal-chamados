# 🎫 Portal de Chamados

Sistema web full-stack de Help Desk para abertura, acompanhamento, interação e resolução de chamados técnicos, com controle de acesso baseado em perfis (**RBAC**) e gestão administrativa de usuários.

---

## 🚀 Principais Funcionalidades

- **Chamados:** abertura com prioridade (`Baixa`, `Média`, `Alta`, `Crítica`), busca em tempo real, filtros combinados, histórico de interações e edição.
- **Fluxo de Encerramento:** resolução com parecer técnico (exclusiva para `Admin`) e cancelamento com justificativa obrigatória, bloqueando alterações em estados finais.
- **Gestão de Usuários (`Admin`):** criação de contas, atribuição de perfis (`User`, `Agent`, `Admin`), edição de nome (`displayName`) e redefinição de senha.
- **Identidade Unificada:** exibição prioritária do `displayName` do usuário no cabeçalho, nos cartões de chamados e nas interações.

---

## 🛠 Stack Tecnológica

- **Backend:** Node.js, Express, Firebase Admin SDK (Auth + Cloud Firestore).
- **Frontend:** HTML5, CSS3 (Dark UI responsivo), JavaScript (Vanilla ES Modules), Firebase Web SDK v10.

---

## ⚙️ Instalação e Execução Rápida

### 1. Backend
```bash
cd backend
npm install
```
Configure o arquivo `backend/.env` com as credenciais do seu projeto Firebase (`PORT`, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`) e inicie o servidor:
```bash
npm run dev
```

### 2. Frontend
Insira as chaves públicas do Firebase Web App em `frontend/js/config.js` e suba um servidor estático:
```bash
cd frontend
npx serve . -p 5500
```
Acesse `http://localhost:5500/login.html`.

---

## 📚 Documentação Completa

Para detalhes sobre **arquitetura, matriz de permissões (RBAC), endpoints da API REST e modelo de dados no Firestore**, consulte:

👉 **[Documentação Técnica Completa](./docs/DOCUMENTACAO.md)**
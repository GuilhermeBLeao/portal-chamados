# 📚 Documentação Técnica — Portal de Chamados

Esta documentação detalha a arquitetura, regras de negócio, matriz de controle de acesso (RBAC), contratos da API REST e estrutura de dados do **Portal de Chamados**.

---

## 1. Arquitetura e Estrutura de Pastas

A aplicação segue uma arquitetura cliente-servidor desacoplada, onde o **Frontend** autentica o usuário diretamente no **Firebase Authentication** e envia o `ID Token` (JWT) no cabeçalho `Authorization` para o **Backend**, que valida a assinatura e aplica as regras de autorização via **Firebase Admin SDK**.

```text
portal-chamados/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   └── firebase.js            # Inicialização do Firebase Admin SDK e Firestore
│   │   ├── controllers/
│   │   │   ├── tickets.controller.js  # Handlers HTTP de chamados
│   │   │   └── users.controller.js    # Handlers HTTP de usuários (Admin)
│   │   ├── middlewares/
│   │   │   ├── auth.middleware.js     # Validação do Bearer Token (Firebase Auth)
│   │   │   └── rbac.middleware.js     # Restrição de acesso por perfil (requireRole)
│   │   ├── routes/
│   │   │   ├── tickets.routes.js      # Definição das rotas /api/tickets
│   │   │   └── users.routes.js        # Definição das rotas /api/users
│   │   ├── services/
│   │   │   ├── tickets.service.js     # Regras de negócio, RBAC e resolução de nomes
│   │   │   └── users.service.js       # CRUD de usuários no Auth + Firestore
│   │   └── app.js                     # Configuração do Express e middlewares globais
│   ├── server.js                      # Ponto de entrada do servidor HTTP
│   └── package.json
│
├── frontend/
│   ├── css/
│   │   └── styles.css                 # Folha de estilos global, badges, cards e modais
│   ├── js/
│   │   ├── api.js                     # Cliente HTTP (fetch) com injeção automática de Token
│   │   ├── auth.js                    # Gerenciamento de sessão Firebase Auth e reload()
│   │   ├── config.js                  # Credenciais públicas do Firebase Web App
│   │   ├── login.js                   # Lógica da tela de autenticação
│   │   ├── tickets.js                 # Listagem, filtros, modais e ações de chamados
│   │   └── users.js                   # Tela administrativa de cadastro e edição de usuários
│   ├── index.html                     # Dashboard principal de chamados
│   ├── login.html                     # Tela de login
│   └── users.html                     # Painel administrativo de usuários
│
├── docs/
│   └── DOCUMENTACAO.md                # Esta documentação técnica
├── .gitignore
└── README.md
```

---

## 2. Controle de Acesso (RBAC) e Regras de Negócio

Os perfis são armazenados via `Custom Claims` (`role`) no Firebase Authentication e espelhados na coleção `users` do Firestore.

### Matriz de Permissões

| Funcionalidade / Endpoint | `User` | `Agent` | `Admin` |
| :--- | :---: | :---: | :---: |
| Abrir novos chamados | ✅ | ✅ | ✅ |
| Listar chamados | Apenas próprios | Apenas próprios | Todos (global) |
| Editar título, descrição, status e prioridade | Apenas próprios (ativos) | Apenas próprios (ativos) | Todos (ativos) |
| Adicionar interações no chamado | Apenas próprios (ativos) | Apenas próprios (ativos) | Todos (ativos) |
| Cancelar chamado (exige motivo) | Apenas próprios (ativos) | Apenas próprios (ativos) | Todos (ativos) |
| **Resolver chamado (exige solução)** | ❌ | ❌ | ✅ (ativos) |
| **Excluir chamado** | ❌ | ❌ | ✅ |
| **Acessar painel e API de usuários (`/users`)** | ❌ | ❌ | ✅ |

### Regras de Estado dos Chamados
- **Estados ativos:** `aberto` e `em_andamento`. Permitem edição, troca de prioridade, interações, resolução (`admin`) e cancelamento.
- **Estados terminais:** `resolvido` e `cancelado`. Bloqueiam qualquer edição posterior, mudança de status ou inclusão de novas interações tanto no backend quanto na interface.

### Sincronização de Identidade (`displayName`)
- Ao criar ou editar um usuário pelo painel administrativo, o backend atualiza o `displayName` no Firebase Auth e sincroniza o documento correspondente no Firestore.
- Na listagem de chamados (`GET /api/tickets`), o serviço cruza os UIDs/e-mails dos solicitantes e dos autores das interações com a base de usuários para exibir sempre o `displayName` atualizado.
- No frontend (`auth.js`), o observador `onAuthChange` executa `reload(user)` para garantir que alterações feitas pelo administrador apareçam no cabeçalho sem exigir novo login.

---

## 3. Configuração do Ambiente

### Variáveis de Ambiente (`backend/.env`)
```env
PORT=3000
FIREBASE_PROJECT_ID=seu-project-id
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxxx@seu-project-id.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nSUA_CHAVE_PRIVADA_AQUI\n-----END PRIVATE KEY-----\n"
```

### Primeiro Administrador
Para liberar o acesso inicial à página `users.html`, atribua a `Custom Claim` `{ "role": "admin" }` a um usuário criado no Firebase Authentication (via console ou script administrativo usando `admin.auth().setCustomUserClaims(uid, { role: "admin" })`).

---

## 4. Referência da API REST

Todas as requisições devem incluir o token JWT do usuário autenticado:
```http
Authorization: Bearer <FIREBASE_ID_TOKEN>
Content-Type: application/json
```

### Endpoints de Chamados (`/api/tickets`)

#### `GET /api/tickets`
- **Permissão:** Qualquer usuário autenticado.
- **Comportamento:** Retorna todos os chamados ordenados por data de criação decrescente para `admin`, ou filtrados por `requesterId == uid` para `user` e `agent`.

#### `POST /api/tickets`
- **Permissão:** Qualquer usuário autenticado.
- **Payload:**
  ```json
  {
    "title": "Erro ao emitir relatório",
    "description": "O sistema retorna timeout ao gerar o PDF mensal.",
    "priority": "alta"
  }
  ```

#### `PATCH /api/tickets/:id`
- **Permissão:** Dono do chamado ou `admin` (apenas se o status atual não for `resolvido` nem `cancelado`).
- **Payload (exemplos):**
  ```json
  {
    "status": "em_andamento",
    "priority": "critica"
  }
  ```
  *Para resolução (`admin` apenas):*
  ```json
  {
    "status": "resolvido",
    "resolution": "Ajustado índice da consulta no banco de dados."
  }
  ```
  *Para cancelamento:*
  ```json
  {
    "status": "cancelado",
    "cancelReason": "Chamado aberto em duplicidade pelo solicitante."
  }
  ```

#### `POST /api/tickets/:id/interactions`
- **Permissão:** Dono do chamado ou `admin` (apenas em chamados ativos).
- **Payload:**
  ```json
  {
    "message": "Poderia informar o horário aproximado em que o erro ocorreu?"
  }
  ```

#### `DELETE /api/tickets/:id`
- **Permissão:** Exclusivo `admin`.
- **Comportamento:** Remove definitivamente o documento do chamado no Firestore.

---

### Endpoints de Usuários (`/api/users`)

#### `GET /api/users`
- **Permissão:** Exclusivo `admin`.
- **Comportamento:** Lista todos os usuários cadastrados mesclando dados do Firebase Auth e da coleção `users`.

#### `POST /api/users`
- **Permissão:** Exclusivo `admin`.
- **Payload:**
  ```json
  {
    "displayName": "Maria Silva",
    "email": "maria.silva@empresa.com",
    "password": "SenhaForte123",
    "role": "agent"
  }
  ```

#### `PATCH /api/users/:uid`
- **Permissão:** Exclusivo `admin`.
- **Payload (campos opcionais, mínimo um obrigatório):**
  ```json
  {
    "displayName": "Maria Oliveira Silva",
    "password": "NovaSenha456"
  }
  ```

---

## 5. Modelo de Dados (Cloud Firestore)

### Coleção `tickets`
```json
{
  "title": "Sem acesso aos arquivos compartilhados",
  "description": "Sem acesso aos arquivos compartilhados na rede.",
  "priority": "alta",
  "status": "resolvido",
  "requesterId": "uid_do_usuario",
  "requesterEmail": "usuario@empresa.com",
  "requesterName": "Maria Silva",
  "resolution": "Permissões de rede redefinidas no servidor.",
  "cancelReason": "",
  "interactions": [
    {
      "message": "Verificando mapeamento da unidade de rede.",
      "authorUid": "uid_do_admin",
      "authorName": "Guilherme Leão",
      "authorEmail": "admin@empresa.com",
      "createdAt": "2026-12-28T21:57:00.000Z"
    }
  ],
  "createdAt": "Timestamp",
  "updatedAt": "Timestamp"
}
```

### Coleção `users`
```json
{
  "email": "usuario@empresa.com",
  "displayName": "Maria Silva",
  "role": "user",
  "createdAt": "Timestamp",
  "updatedAt": "Timestamp"
}
```

---

## 6. Segurança

- **Prevenção contra XSS:** Toda renderização de conteúdo dinâmico no frontend utiliza `textContent` e criação via DOM API (`document.createElement`), evitando injeção de scripts via `innerHTML`.
- **Isolamento de Segredos:** Credenciais sensíveis (`.env`, chaves privadas de Service Account e scripts locais `.bat`) são bloqueadas pelo `.gitignore`.
- **Validação em Dupla Camada:** Restrições de interface no frontend são sempre acompanhadas por validações estritas nos middlewares `authMiddleware` e `requireRole` no backend.
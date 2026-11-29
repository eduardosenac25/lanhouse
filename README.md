# 🎮 API Arena Lan House

> **Trabalho #2 e #3– Desenvolvimento de Serviços e APIs** • UniSenac Pelotas

API completa para controle de jogadores, estações, recargas e sessões de uma lan house. Desenvolvida com as melhores práticas modernas de desenvolvimento backend.

---

## ✨ Tecnologias Utilizadas

| Tecnologia | Versão | Descrição |
|------------|--------|-----------|
| ![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat&logo=node.js&logoColor=white) | LTS | Runtime JavaScript |
| ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white) | 5.x | Tipagem estática |
| ![Express](https://img.shields.io/badge/Express-000000?style=flat&logo=express&logoColor=white) | 5.x | Framework web rápido e minimalista |
| ![Prisma](https://img.shields.io/badge/Prisma-2D3748?style=flat&logo=prisma&logoColor=white) | 7.x | ORM type-safe para banco de dados |
| ![MySQL](https://img.shields.io/badge/MySQL-4479A1?style=flat&logo=mysql&logoColor=white) ![MariaDB](https://img.shields.io/badge/MariaDB-003545?style=flat&logo=mariadb&logoColor=white) | Latest | Banco de dados relacional |
| ![Zod](https://img.shields.io/badge/Zod-3E67B1?style=flat&logo=zod&logoColor=white) | Latest | Validação de esquemas TypeScript-first |
| ![JWT](https://img.shields.io/badge/JWT-000000?style=flat&logo=jsonwebtokens&logoColor=white) | Latest | Autenticação stateless |
| ![Nodemailer](https://img.shields.io/badge/Nodemailer-000000?style=flat&logo=nodemailer&logoColor=white) | Latest | Envio de e-mails |
| ![Swagger](https://img.shields.io/badge/Swagger-85EA2D?style=flat&logo=swagger&logoColor=black) | Latest | Documentação interativa da API |

---

## 📋 Pré-requisitos

Antes de começar, certifique-se de ter instalado:

- ✅ **Node.js** (versão LTS recomendada) + **npm**
- ✅ **MySQL** ou **MariaDB** (no Windows, use o MariaDB incluído no **XAMPP**)
- ✅ **Bruno** (opcional, para testar a coleção de requisições)

---

## 🚀 Instalação no Windows com XAMPP

### 1️⃣ Inicie o banco de dados

Abra o **XAMPP Control Panel** e clique em **Start** na linha **MySQL** (executa MariaDB).

> **Dica:** Para acessar via PowerShell:
> ```powershell
> & "C:\xampp\mysql\bin\mysql.exe" -u root -p
> ```
> Se o usuário `root` não tiver senha, apenas pressione **Enter**.

---

### 2️⃣ Crie ou selecione o banco

No prompt `MariaDB>`, execute:

```sql
CREATE DATABASE IF NOT EXISTS lanhouse;
USE lanhouse;
SHOW TABLES;
EXIT;
```

- `IF NOT EXISTS` evita erro se o banco já existir
- As tabelas da aplicação e `__prisma_migrations` aparecerão após aplicar as migrações

---

### 3️⃣ Configure as variáveis de ambiente

Na raiz do projeto, crie ou ajuste o arquivo **`.env`**.

> ⚠️ **IMPORTANTE:** Nunca compartilhe nem publique este arquivo! Ele contém credenciais sensíveis.

```env
# Banco de Dados (Prisma CLI)
DATABASE_URL="mysql://root:@localhost:3306/lanhouse"

# Banco de Dados (Conexão da aplicação)
DATABASE_HOST="localhost"
DATABASE_USER="root"
DATABASE_PASSWORD=""
DATABASE_NAME="lanhouse"

# Autenticação JWT
JWT_SECRET="troque-por-uma-chave-secreta-forte-aqui"

# E-mail (Mailtrap - ambiente de testes)
SMTP_USER="seu-usuario-mailtrap"
SMTP_PASS="sua-senha-mailtrap"
```

> **Notas:**
> - A `DATABASE_URL` é usada pelo Prisma CLI
> - `DATABASE_HOST`, `DATABASE_USER`, `DATABASE_PASSWORD`, `DATABASE_NAME` são usados pela aplicação
> - A conexão usa a porta padrão `3306`
> - Configure `SMTP_USER` e `SMTP_PASS` com credenciais do **Mailtrap** para testar envio de e-mails

---

### 4️⃣ Instale dependências e prepare o Prisma

```powershell
npm install
npx prisma migrate status
npx prisma migrate deploy
npx prisma generate
```

| Comando | Função |
|---------|--------|
| `migrate status` | Verifica estado das migrações |
| `migrate deploy` | Aplica migrações pendentes (não cria nova) |
| `generate` | Gera o Prisma Client tipado |

---

### 5️⃣ Crie o administrador (apenas na primeira vez)

```powershell
npx tsx test-create-user.ts
```

**Credenciais criadas:**
- 📧 **E-mail:** `admin@lanhouse.com`
- 🔑 **Senha:** `123456`
- 👑 **Nível de acesso:** 3 (Administrador)

> ⚠️ **Execute apenas uma vez!** Se aparecer erro `P2002` ou `usuarios_email_key`, o usuário já existe.
> Esta senha é **apenas para desenvolvimento** — altere antes de uso real.

---

### 6️⃣ Inicie a API

```powershell
npm run dev
```

Mantenha o terminal aberto. A API estará disponível em:

| Endpoint | URL |
|----------|-----|
| 🏠 **Raiz** | http://localhost:3000 |
| 📚 **Swagger UI** | http://localhost:3000/docs |

Para parar: `Ctrl + C` no terminal.

---

## 🔐 Login e Autenticação

O login retorna um **token JWT** que deve ser enviado no header `Authorization`.

### Obter token via PowerShell

Abra **outro terminal** (sem parar o servidor):

```powershell
$body = @{
    email = "admin@lanhouse.com"
    senha = "123456"
} | ConvertTo-Json

$resultado = Invoke-RestMethod `
    -Uri "http://localhost:3000/auth/login" `
    -Method POST `
    -ContentType "application/json" `
    -Body $body

$token = $resultado.token

# Testa o token
Invoke-RestMethod `
    -Uri "http://localhost:3000/auth/me" `
    -Headers @{ Authorization = "Bearer $token" }

# Copia para área de transferência
Set-Clipboard -Value $token
```

- `/auth/me` confirma se o token é válido
- `Set-Clipboard` copia o token (não exibe no terminal)

---

### Usar token no Bruno

1. Abra a requisição que retornou `401 Token não fornecido`
2. Na aba **Headers**, adicione/edite:
   - **Name:** `Authorization`
   - **Value:** `Bearer ` + token (com espaço após "Bearer")
3. No campo **Value**: `Ctrl+A` → digite `Bearer ` → `Ctrl+V`
4. Verifique se o header está **habilitado** e envie

> ⚠️ **Importante:** O valor deve começar **exatamente** com `Bearer ` (com espaço). Não escreva `Bearer` duas vezes.
> Se receber `Token inválido ou expirado`, gere um novo token.
> 🔒 **O token é uma credencial — não compartilhe, não tire print, não version!**

---

## 🧪 Testando com Bruno

1. Abra a pasta `bruno-lanhouse` como coleção no Bruno
2. Selecione o ambiente **`local`** (aponta para `http://localhost:3000`)
3. Faça login e configure o header de autenticação nas requisições protegidas
5. Execute na ordem sugerida:

| Ordem | Ação | Descrição |
|-------|------|-----------|
| 1️⃣ | **Criar jogador** | Cadastra um novo jogador |
| 2️⃣ | **Criar estação** | PC ou Console |
| 3️⃣ | **Registrar recarga** | Adiciona saldo ao jogador |
| 4️⃣ | **Abrir sessão** | Usa jogador + estação |
| 5️⃣ | **Consultar sessões** | Lista sessões ativas/histórico |
| 6️⃣ | **Enviar extrato** | E-mail via Mailtrap (precisa configurar) |
| 7️⃣ | **Cancelar sessão** | Devolve saldo + libera estação |

> 💡 Use os **IDs** retornados nas respostas anteriores.
> Se rodar a coleção mais de uma vez, ajuste dados únicos (nick do jogador, nome da estação).

---

## 🗺️ Rotas Principais

| Recurso | Base Path | Descrição |
|---------|-----------|-----------|
| 👤 **Jogadores** | `/jogadores` | CRUD de jogadores |
| 🖥️ **Estações** | `/estacoes` | CRUD de estações (PC/Console) |
| 💰 **Recargas** | `/recargas` | Gestão de recargas de saldo |
| 🎯 **Sessões** | `/sessoes` | Controle de sessões de jogo |
| 👥 **Usuários** | `/usuarios` | Gestão de usuários do sistema |
| 🔑 **Auth** | `/auth` | Login, perfil, desbloqueio |

> 📖 **Documentação completa:** http://localhost:3000/docs (Swagger UI)
> - Métodos HTTP, parâmetros, exemplos de request/response
> - Schemas Zod validados
> - Teste direto pelo navegador

---

## 🔄 Transações e Regras de Negócio

| Rota | O que acontece (Transação Atômica) |
|------|-------------------------------------|
| `POST /sessoes` | ✅ Valida jogador e estação<br>✅ Ocupa estação livre<br>✅ Debita saldo suficiente<br>✅ Grava sessão |
| `DELETE /sessoes/:id` | ✅ Exclui sessão<br>✅ Devolve valor ao jogador<br>✅ Libera estação |
| `POST /recargas` | ✅ Registra recarga<br>✅ Soma valor ao saldo do jogador |
| `DELETE /recargas/:id` | ✅ Estorna recarga (se saldo suficiente)<br>✅ Exclui registro |

> ⚡ Todas as operações críticas usam **transações do Prisma** para garantir consistência.

---

## 🛠️ Comandos Úteis

```powershell
# Verificar tipos TypeScript
npm run typecheck

# Verificar estado das migrações
npx prisma migrate status

# Regenerar documentação Swagger
npm run swagger

# Abrir Prisma Studio (interface visual do banco)
npx prisma studio
```

---

## 📁 Estrutura do Projeto

```
src/
├── config/         # Configurações (env, database, swagger)
├── controllers/    # Controladores das rotas
├── middlewares/    # Middlewares (auth, validation, errors)
├── models/         # Modelos/Interfaces TypeScript
├── routes/         # Definição das rotas
├── services/       # Lógica de negócio
├── utils/          # Utilitários (email, jwt, helpers)
├── validators/     # Schemas Zod
├── app.ts          # Configuração do Express
└── server.ts       # Entry point

prisma/
├── schema.prisma   # Schema do banco de dados
└── migrations/     # Histórico de migrações

bruno-lanhouse/     # Coleção de testes Bruno
test-create-user.ts # Script de seed do admin
```

---

## 🤝 Contribuindo

1. Faça um fork do projeto
2. Crie uma branch: `git checkout -b feature/nova-funcionalidade`
3. Commit suas mudanças: `git commit -m 'feat: adiciona nova funcionalidade'`
4. Push para a branch: `git push origin feature/nova-funcionalidade`
5. Abra um Pull Request

---

## 📄 Licença

Este projeto foi desenvolvido para fins educacionais como **Trabalho #2 e #3 da disciplina Desenvolvimento de Serviços e APIs** na **UniSenac Pelotas**.

---

## 👨‍💻 Autor

Desenvolvido por Eduardo Perleberg Heckler para a disciplina de **Desenvolvimento de Serviços e APIs**

---

<div align="center">

**⭐ Se este projeto te ajudou, considere dar uma estrela!**

</div>
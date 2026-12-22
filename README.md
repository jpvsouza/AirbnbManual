# StayGuide — SaaS Multi-Tenant de Hospitalidade & Guia Digital do Hóspede (PWA)

Aplicação full-stack pronta para produção para anfitriões, gestores de temporada (Airbnb/Booking), pousadas e hotéis boutique criarem e distribuírem **guias digitais interativos (PWA)** com isolamento **multi-tenant**, armazenamento no **Cloudflare R2**, **RBAC granular** e estrutura preparada para assinaturas no **Stripe**.

---

## Stack Tecnológico

- **Backend (`/backend`)**: Node.js, Express, TypeScript, Mongoose (MongoDB), Zod, JWT (Access + Refresh com rotação), bcryptjs, Helmet, Rate Limit, `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner` (Cloudflare R2).
- **Frontend (`/frontend`)**: React 19, Vite, TypeScript, Tailwind CSS v4, React Router, Lucide Icons, `qrcode`, PWA completo (`manifest.json` + Service Worker offline-first).
- **Infra Local**: `docker-compose.yml` com MongoDB 7 + Mongo Express.

---

## Estrutura de Pastas

```text
.
├── docker-compose.yml
├── .env.example
├── README.md
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── app.ts
│       ├── server.ts
│       ├── config/
│       │   ├── database.ts
│       │   └── env.ts
│       ├── middlewares/
│       │   ├── errorHandler.ts
│       │   └── validate.ts
│       ├── models/
│       │   ├── AuditLog.ts
│       │   ├── MediaAsset.ts
│       │   ├── Property.ts
│       │   ├── Tenant.ts
│       │   └── User.ts
│       ├── modules/
│       │   ├── audit/audit.service.ts
│       │   ├── auth/ (routes, service, validation)
│       │   ├── billing/ (routes, types, stripe.stub.ts)
│       │   ├── media/ (routes, r2.service.ts)
│       │   ├── properties/ (routes, validation)
│       │   ├── rbac/ (permissions.ts, rbac.middleware.ts)
│       │   ├── superadmin/ (routes, validation)
│       │   └── tenants/ (routes, validation)
│       ├── scripts/seed.ts
│       ├── types/express.d.ts
│       ├── utils/ (AppError.ts, helpers.ts)
│       └── __tests__/core.test.ts
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── vite.config.ts
    ├── public/
    │   ├── manifest.json
    │   ├── sw.js
    │   └── icons/icon.svg
    └── src/
        ├── App.tsx
        ├── main.tsx
        ├── index.css
        ├── components/ (ImageUploadField, PropertyEditorModal, ProtectedRoute, QrCodeBox)
        ├── context/AuthContext.tsx
        ├── lib/ (api.ts, formatters.ts)
        ├── pages/ (LandingPage, GuestGuidePage, AdminDashboardPage, SuperadminPage, LoginPage, RegisterPage)
        ├── pwa/registerSw.ts
        └── types/index.ts
```

---

## Rotas REST Principais

| Módulo | Método & Rota | Acesso | Descrição |
|---|---|---|---|
| **Health** | `GET /api/health` | Público | Status da API |
| **Auth** | `POST /api/auth/register` | Público | Cria Tenant + Admin e retorna Access/Refresh JWT |
| **Auth** | `POST /api/auth/login` | Público | Autentica usuário e rotaciona Refresh Token |
| **Auth** | `POST /api/auth/refresh` | Público | Rotaciona Access + Refresh Token |
| **Auth** | `POST /api/auth/logout` | Autenticado | Revoga Refresh Token |
| **Auth** | `GET /api/auth/me` | Autenticado | Perfil do usuário + Tenant atual |
| **Public Guide** | `GET /api/public/guides/:slug` | Público | Retorna dados do guia publicado + branding do tenant |
| **Properties** | `GET / POST /api/properties` | Tenant (`property:read/write`) | Lista/cria imóveis isolados por `tenantId` |
| **Properties** | `GET / PATCH / DELETE /api/properties/:id` | Tenant (RBAC) | Detalha, atualiza ou exclui imóvel do tenant |
| **Properties** | `PATCH /api/properties/:id/publish` | Tenant (`property:publish`) | Publica ou coloca guia em rascunho |
| **Tenants** | `GET /api/tenants/current` | Tenant (`tenant:read`) | Resumo do tenant, branding e métricas |
| **Tenants** | `PATCH /api/tenants/current/branding` | Tenant (`tenant:update`) | Atualiza logo, cores, WhatsApp e rodapé |
| **Tenants** | `GET / POST /api/tenants/current/team` | Tenant (`tenant:users:manage`) | Gestão de equipe com RBAC |
| **Media (R2)** | `POST /api/media/presign` | Tenant (`media:upload`) | Gera URL pré-assinada PUT no Cloudflare R2 |
| **Media (R2)** | `POST /api/media/:assetId/confirm` | Tenant (`media:upload`) | Confirma upload e contabiliza uso em `storageBytesUsed` |
| **Media (R2)** | `GET / DELETE /api/media` | Tenant (RBAC) | Lista ou remove mídias no R2 |
| **Billing** | `GET /api/billing/plans` | Público | Catálogo de planos SaaS |
| **Billing** | `GET /api/billing/subscription` | Tenant (`billing:read`) | Assinatura atual + cotas de imóveis/R2 |
| **Billing** | `POST /api/billing/checkout-session` | Tenant (`billing:manage`) | Stub pronto para Stripe Checkout |
| **Billing** | `POST /api/billing/webhook` | Stripe | Stub pronto para webhooks Stripe |
| **Superadmin** | `GET /api/superadmin/metrics` | `superadmin` | Métricas globais (tenants, guias, R2, MRR) |
| **Superadmin** | `GET / POST / PATCH /api/superadmin/tenants` | `superadmin` | Gestão global de tenants, status e planos |
| **Superadmin** | `GET /api/superadmin/users` | `superadmin` | Lista global de usuários |
| **Superadmin** | `GET /api/superadmin/audit-logs` | `superadmin` | Logs de auditoria da plataforma |

---

## Como Instalar e Executar Localmente

### 1. Subir MongoDB (opcional via Docker Compose)
```bash
docker compose up -d
```

### 2. Configurar e iniciar o Backend
```bash
cd backend
cp .env.example .env
npm install
npm run seed      # Popula Superadmin, 2 Tenants e 2 Guias Públicos de demonstração
npm run dev       # API em http://localhost:4000
```

### 3. Iniciar o Frontend (React + Vite + PWA)
```bash
cd frontend
npm install
npm run dev       # App em http://localhost:5173
```

### 4. Credenciais de Demonstração (após `npm run seed`)
- **Superadmin (`/superadmin`)**: `superadmin@stayguide.app` / `SuperAdmin@2026`
- **Anfitrião Admin (`/admin`)**: `anfitriao@litoralstay.com.br` / `Host@2026`
- **Guia do Hóspede (Público PWA)**: `http://localhost:5173/g/casa-vista-mar`

---

## Configuração do Cloudflare R2
1. Crie um bucket no Cloudflare R2 e habilite o domínio público (ou `r2.dev`).
2. Configure uma regra CORS no bucket permitindo `PUT` e `GET` da origem do frontend.
3. Preencha `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME` e `R2_PUBLIC_BASE_URL` no `backend/.env`.

---

## Testes e Verificação de Build

```bash
# Backend: TypeScript + Testes Unitários (Vitest)
cd backend
npm run typecheck
npm test
npm run build

# Frontend: TypeScript + Build de Produção Vite
cd frontend
npm run typecheck
npm run build
```

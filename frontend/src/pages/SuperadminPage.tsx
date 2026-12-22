import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Building2,
  DollarSign,
  HardDrive,
  Home,
  Loader2,
  LogOut,
  Plus,
  Search,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { formatBytes, formatCurrencyBrl } from '../lib/formatters';
import {
  AuditLogEntry,
  SuperadminMetrics,
  SuperadminTenantRow,
  TenantPlan,
  TenantStatus,
} from '../types';
import { ThemeToggle } from '../components/ThemeToggle';

type SuperTab = 'tenants' | 'users' | 'audit';

interface SuperadminUserRow {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  lastLoginAt: string | null;
  tenant: { id?: string; name?: string; plan?: string; status?: string } | null;
}

export function SuperadminPage() {
  const { user, logout } = useAuth();
  const [tab, setTab] = useState<SuperTab>('tenants');
  const [metrics, setMetrics] = useState<SuperadminMetrics | null>(null);
  const [tenants, setTenants] = useState<SuperadminTenantRow[]>([]);
  const [users, setUsers] = useState<SuperadminUserRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  // Create Tenant Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPlan, setNewPlan] = useState<TenantPlan>('starter');
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [creating, setCreating] = useState(false);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [m, t, u, logs] = await Promise.all([
        apiRequest<SuperadminMetrics>('/superadmin/metrics'),
        apiRequest<SuperadminTenantRow[]>('/superadmin/tenants'),
        apiRequest<SuperadminUserRow[]>('/superadmin/users'),
        apiRequest<AuditLogEntry[]>('/superadmin/audit-logs?limit=60'),
      ]);
      setMetrics(m);
      setTenants(t);
      setUsers(u);
      setAuditLogs(logs);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao carregar métricas globais.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function updateTenant(
    id: string,
    patch: { status?: TenantStatus; plan?: TenantPlan }
  ) {
    try {
      await apiRequest(`/superadmin/tenants/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      await loadAll();
      notify('Tenant atualizado com sucesso.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Falha ao atualizar tenant.');
    }
  }

  async function handleCreateTenant(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      await apiRequest('/superadmin/tenants', {
        method: 'POST',
        body: JSON.stringify({
          name: newName,
          plan: newPlan,
          adminName,
          adminEmail,
          adminPassword,
        }),
      });
      setCreateOpen(false);
      setNewName('');
      setAdminName('');
      setAdminEmail('');
      setAdminPassword('');
      await loadAll();
      notify('Novo tenant criado com sucesso!');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao criar tenant.');
    } finally {
      setCreating(false);
    }
  }

  const filteredTenants = tenants.filter(
    (t) =>
      t.name.toLowerCase().includes(search.toLowerCase()) ||
      t.slug.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-slate-50 transition-colors dark:bg-slate-950">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-slate-950 text-white dark:border-slate-800">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold leading-none">StayGuide · Superadmin</p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Controle global multi-tenant, R2 & assinaturas
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <ThemeToggle compact />
            <Link
              to="/"
              className="rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/20"
            >
              Landing
            </Link>
            <span className="hidden text-xs text-slate-400 sm:inline">{user?.email}</span>
            <button
              type="button"
              onClick={() => logout()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/20"
            >
              <LogOut className="h-3.5 w-3.5" /> Sair
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {toast && (
          <div className="mb-6 rounded-2xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200">
            {toast}
          </div>
        )}

        {/* Global KPIs */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
              Tenants ativos
              <Building2 className="h-4 w-4 text-teal-700 dark:text-teal-400" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
              {metrics?.tenants.active ?? 0}{' '}
              <span className="text-xs font-normal text-slate-400">
                / {metrics?.tenants.total ?? 0}
              </span>
            </p>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
              Imóveis / Guias
              <Home className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
              {metrics?.properties.published ?? 0}{' '}
              <span className="text-xs font-normal text-slate-400">
                / {metrics?.properties.total ?? 0}
              </span>
            </p>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
              Uso Cloudflare R2
              <HardDrive className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
              {formatBytes(metrics?.storage.totalBytesUsed ?? 0)}
            </p>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
              Usuários
              <Users className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
              {metrics?.users.total ?? 0}
            </p>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
              MRR Estimado
              <DollarSign className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
              {formatCurrencyBrl(metrics?.billing.estimatedMrrBrl ?? 0)}
            </p>
          </div>
        </section>

        {/* Tabs */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex gap-2">
            {[
              { id: 'tenants' as SuperTab, label: 'Tenants', icon: Building2 },
              { id: 'users' as SuperTab, label: 'Usuários', icon: Users },
              { id: 'audit' as SuperTab, label: 'Auditoria', icon: Activity },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold ${
                    tab === item.id
                      ? 'bg-slate-900 text-white dark:bg-teal-700'
                      : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-800 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </button>
              );
            })}
          </div>

          {tab === 'tenants' && (
            <div className="flex items-center gap-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar tenant..."
                  className="rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
              >
                <Plus className="h-4 w-4" /> Novo Tenant
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20 text-slate-500 dark:text-slate-400">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-teal-700 dark:text-teal-400" />
            Carregando plataforma...
          </div>
        ) : tab === 'tenants' ? (
          <div className="mt-5 overflow-x-auto rounded-3xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3.5">Tenant</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Plano</th>
                  <th className="px-4 py-3.5">Imóveis (Pub.)</th>
                  <th className="px-4 py-3.5">Uso R2</th>
                  <th className="px-4 py-3.5">Acessos</th>
                  <th className="px-5 py-3.5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredTenants.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3.5">
                      <p className="font-bold text-slate-900 dark:text-white">{t.name}</p>
                      <p className="font-mono text-xs text-slate-400">
                        {t.slug} · {t.userCount} usuário(s)
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          t.status === 'active'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : t.status === 'suspended'
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        }`}
                      >
                        {t.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <select
                        value={t.plan}
                        onChange={(e) =>
                          updateTenant(t.id, { plan: e.target.value as TenantPlan })
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      >
                        <option value="free">free</option>
                        <option value="starter">starter</option>
                        <option value="pro">pro</option>
                        <option value="enterprise">enterprise</option>
                      </select>
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-700 dark:text-slate-300">
                      {t.totalProperties} ({t.publishedProperties})
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-700 dark:text-slate-300">
                      {formatBytes(t.storageBytesUsed)}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600 dark:text-slate-400">{t.totalGuideViews}</td>
                    <td className="px-5 py-3.5 text-right">
                      {t.status === 'suspended' ? (
                        <button
                          type="button"
                          onClick={() => updateTenant(t.id, { status: 'active' })}
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          Ativar
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => updateTenant(t.id, { status: 'suspended' })}
                          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-950"
                        >
                          Suspender
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : tab === 'users' ? (
          <div className="mt-5 overflow-x-auto rounded-3xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3.5">Usuário</th>
                  <th className="px-4 py-3.5">Papel (RBAC)</th>
                  <th className="px-4 py-3.5">Tenant</th>
                  <th className="px-4 py-3.5">Último acesso</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900 dark:text-white">{u.name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{u.email}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold uppercase text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">
                      {u.tenant?.name ?? 'Global (Plataforma)'}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                      {u.lastLoginAt
                        ? new Date(u.lastLoginAt).toLocaleString('pt-BR')
                        : 'Nunca'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-5 overflow-x-auto rounded-3xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3.5">Data</th>
                  <th className="px-4 py-3.5">Ação</th>
                  <th className="px-4 py-3.5">Ator</th>
                  <th className="px-4 py-3.5">Recurso</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {auditLogs.map((log) => (
                  <tr key={log._id}>
                    <td className="px-5 py-3 text-xs text-slate-500 dark:text-slate-400">
                      {new Date(log.createdAt).toLocaleString('pt-BR')}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-800 dark:text-teal-400">
                      {log.action}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                      {log.actorEmail || 'system'} ({log.actorRole || 'n/a'})
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                      {log.resource} {log.resourceId ? `#${log.resourceId.slice(-6)}` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {/* Create Tenant Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl dark:border dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Criar Novo Tenant</h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTenant} className="mt-5 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Nome da Empresa / Anfitrião
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Plano</label>
                <select
                  value={newPlan}
                  onChange={(e) => setNewPlan(e.target.value as TenantPlan)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="free">Grátis</option>
                  <option value="starter">Anfitrião (Starter)</option>
                  <option value="pro">Profissional (Pro)</option>
                  <option value="enterprise">Imobiliária & Hotel (Enterprise)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Nome do Admin inicial
                </label>
                <input
                  type="text"
                  required
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  E-mail do Admin inicial
                </label>
                <input
                  type="email"
                  required
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Senha inicial (mín. 8 caracteres)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
              <button
                type="submit"
                disabled={creating}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {creating && <Loader2 className="h-4 w-4 animate-spin" />}
                Criar tenant e administrador
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

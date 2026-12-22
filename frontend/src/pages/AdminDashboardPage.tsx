import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  Eye,
  HardDrive,
  Home,
  Loader2,
  LogOut,
  Palette,
  Pencil,
  Plus,
  QrCode,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { formatBytes, formatCurrencyBrl } from '../lib/formatters';
import { PlanDefinition, PropertyRecord, TenantSummary } from '../types';
import { PropertyEditorModal } from '../components/PropertyEditorModal';
import { QrCodeBox } from '../components/QrCodeBox';
import { ImageUploadField } from '../components/ImageUploadField';
import { ThemeToggle } from '../components/ThemeToggle';

type AdminTab = 'properties' | 'branding' | 'billing';

export function AdminDashboardPage() {
  const { user, logout, refreshProfile } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('properties');
  const [tenantData, setTenantData] = useState<TenantSummary | null>(null);
  const [properties, setProperties] = useState<PropertyRecord[]>([]);
  const [plans, setPlans] = useState<PlanDefinition[]>([]);
  const [loading, setLoading] = useState(true);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState<PropertyRecord | null>(null);
  const [qrProperty, setQrProperty] = useState<PropertyRecord | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Branding state
  const [brandName, setBrandName] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#0F766E');
  const [accentColor, setAccentColor] = useState('#F59E0B');
  const [defaultWhatsapp, setDefaultWhatsapp] = useState('');
  const [footerText, setFooterText] = useState('');
  const [savingBrand, setSavingBrand] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const [tData, propsData, plansData] = await Promise.all([
        apiRequest<TenantSummary>('/tenants/current'),
        apiRequest<PropertyRecord[]>('/properties'),
        apiRequest<PlanDefinition[]>('/billing/plans', { skipAuth: true }),
      ]);
      setTenantData(tData);
      setProperties(propsData);
      setPlans(plansData);

      setBrandName(tData.branding?.displayName || tData.name);
      setLogoUrl(tData.branding?.logoUrl || '');
      setPrimaryColor(tData.branding?.primaryColor || '#0F766E');
      setAccentColor(tData.branding?.accentColor || '#F59E0B');
      setDefaultWhatsapp(tData.branding?.defaultWhatsapp || '');
      setFooterText(tData.branding?.footerText || '');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao carregar painel.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function handleTogglePublish(prop: PropertyRecord) {
    try {
      await apiRequest(`/properties/${prop._id}/publish`, {
        method: 'PATCH',
        body: JSON.stringify({ isPublished: !prop.isPublished }),
      });
      await loadDashboard();
      showToast(prop.isPublished ? 'Guia ocultado (rascunho).' : 'Guia publicado com sucesso!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao alterar status.');
    }
  }

  async function handleDeleteProperty(prop: PropertyRecord) {
    if (!window.confirm(`Remover definitivamente o imóvel "${prop.title}"?`)) return;
    try {
      await apiRequest(`/properties/${prop._id}`, { method: 'DELETE' });
      await loadDashboard();
      showToast('Imóvel removido.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao remover imóvel.');
    }
  }

  async function handleCopyLink(slug: string) {
    const url = `${window.location.origin}/g/${slug}`;
    await navigator.clipboard.writeText(url);
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 2000);
  }

  async function handleSaveBranding(e: React.FormEvent) {
    e.preventDefault();
    setSavingBrand(true);
    try {
      await apiRequest('/tenants/current/branding', {
        method: 'PATCH',
        body: JSON.stringify({
          branding: {
            displayName: brandName,
            logoUrl,
            primaryColor,
            accentColor,
            defaultWhatsapp,
            footerText,
          },
        }),
      });
      await Promise.all([loadDashboard(), refreshProfile()]);
      showToast('Configurações de marca atualizadas!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao salvar marca.');
    } finally {
      setSavingBrand(false);
    }
  }

  async function handleUpgradePlan(planId: string) {
    try {
      const session = await apiRequest<{ provider: string; checkoutUrl: string }>(
        '/billing/checkout-session',
        {
          method: 'POST',
          body: JSON.stringify({ planId }),
        }
      );
      showToast(
        `Sessão Stripe (${session.provider}) preparada para o plano "${planId}". Configure STRIPE_SECRET_KEY para ativar checkout real.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao iniciar checkout.');
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 transition-colors dark:bg-slate-950">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white">
                <Home className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold leading-none text-slate-900 dark:text-white">
                  {tenantData?.name || 'StayGuide Admin'}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Painel do Anfitrião · Plano{' '}
                  <span className="font-semibold uppercase text-teal-700 dark:text-teal-400">
                    {tenantData?.plan || 'starter'}
                  </span>
                </p>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeToggle compact />
            {user?.role === 'superadmin' && (
              <Link
                to="/superadmin"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Shield className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                Superadmin
              </Link>
            )}
            <span className="hidden text-xs text-slate-500 sm:inline dark:text-slate-400">{user?.email}</span>
            <button
              type="button"
              onClick={() => logout()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sair
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {toast && (
          <div className="mb-6 rounded-2xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200">
            {toast}
          </div>
        )}

        {/* KPI Cards */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span className="text-xs font-semibold">Imóveis cadastrados</span>
              <Building2 className="h-4 w-4 text-teal-700 dark:text-teal-400" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
              {tenantData?.stats?.totalProperties ?? properties.length}
            </p>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span className="text-xs font-semibold">Guias publicados</span>
              <ExternalLink className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
              {tenantData?.stats?.publishedProperties ??
                properties.filter((p) => p.isPublished).length}
            </p>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span className="text-xs font-semibold">Acessos de hóspedes</span>
              <Eye className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
              {tenantData?.stats?.totalGuideViews ?? 0}
            </p>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span className="text-xs font-semibold">Mídia no Cloudflare R2</span>
              <HardDrive className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
              {formatBytes(tenantData?.storageBytesUsed ?? 0)}
            </p>
          </div>
        </section>

        {/* Tabs */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="flex gap-2">
            {[
              { id: 'properties' as AdminTab, label: 'Meus Imóveis', icon: Home },
              { id: 'branding' as AdminTab, label: 'Marca & Personalização', icon: Palette },
              { id: 'billing' as AdminTab, label: 'Plano & Stripe', icon: CreditCard },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                    activeTab === tab.id
                      ? 'bg-slate-900 text-white dark:bg-teal-700'
                      : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-800 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {activeTab === 'properties' && (
            <button
              type="button"
              onClick={() => {
                setEditingProperty(null);
                setEditorOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-teal-800"
            >
              <Plus className="h-4 w-4" />
              Novo imóvel
            </button>
          )}
        </div>

        {/* TAB CONTENT */}
        {loading ? (
          <div className="flex items-center justify-center py-20 text-slate-500 dark:text-slate-400">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-teal-700 dark:text-teal-400" />
            Carregando dados...
          </div>
        ) : activeTab === 'properties' ? (
          <section className="mt-6">
            {properties.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
                <Home className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
                <h3 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">
                  Nenhum imóvel cadastrado ainda
                </h3>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Crie seu primeiro guia digital para gerar o link público e o QR Code do hóspede.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingProperty(null);
                    setEditorOpen(true);
                  }}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
                >
                  <Plus className="h-4 w-4" /> Criar primeiro imóvel
                </button>
              </div>
            ) : (
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {properties.map((prop) => (
                  <article
                    key={prop._id}
                    className="flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="relative h-40 bg-slate-200 dark:bg-slate-800">
                      {prop.coverImageUrl ? (
                        <img
                          src={prop.coverImageUrl}
                          alt={prop.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center bg-gradient-to-br from-teal-700 to-slate-800 text-white">
                          <Home className="h-8 w-8 opacity-70" />
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => handleTogglePublish(prop)}
                        className={`absolute right-3 top-3 rounded-full px-3 py-1 text-[11px] font-bold shadow-xs ${
                          prop.isPublished
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-900/80 text-slate-100'
                        }`}
                      >
                        {prop.isPublished ? 'Publicado' : 'Rascunho'}
                      </button>
                    </div>

                    <div className="flex flex-1 flex-col p-5">
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">{prop.title}</h3>
                      <p className="mt-1 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                        {prop.address?.formatted}
                      </p>

                      <div className="mt-3 flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                        <span>/g/{prop.slug}</span>
                        <span>·</span>
                        <span>{prop.viewCount ?? 0} acessos</span>
                      </div>

                      <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProperty(prop);
                            setEditorOpen(true);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-teal-700 dark:hover:bg-teal-600"
                        >
                          <Pencil className="h-3.5 w-3.5" /> Editar
                        </button>

                        <button
                          type="button"
                          onClick={() => setQrProperty(prop)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <QrCode className="h-3.5 w-3.5" /> QR Code
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyLink(prop.slug)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          {copiedSlug === prop.slug ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" /> Copiado
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" /> Link
                            </>
                          )}
                        </button>

                        <Link
                          to={`/g/${prop.slug}`}
                          target="_blank"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-50 dark:border-slate-700 dark:text-teal-400 dark:hover:bg-teal-950/50"
                        >
                          <ExternalLink className="h-3.5 w-3.5" /> Ver
                        </Link>

                        <button
                          type="button"
                          onClick={() => handleDeleteProperty(prop)}
                          className="ml-auto rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                          title="Excluir imóvel"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : activeTab === 'branding' ? (
          <form
            onSubmit={handleSaveBranding}
            className="mt-6 max-w-2xl space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Identidade visual dos seus guias</h2>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Nome público da marca / anfitrião
              </label>
              <input
                type="text"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <ImageUploadField
              label="Logo da marca"
              value={logoUrl}
              onChange={setLogoUrl}
              purpose="logo"
              helperText="Exibido no topo de todos os guias digitais dos seus imóveis."
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Cor primária
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="h-10 w-14 cursor-pointer rounded-lg border border-slate-300 dark:border-slate-700"
                  />
                  <input
                    type="text"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Cor de destaque
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="h-10 w-14 cursor-pointer rounded-lg border border-slate-300 dark:border-slate-700"
                  />
                  <input
                    type="text"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                WhatsApp padrão (fallback para imóveis)
              </label>
              <input
                type="tel"
                value={defaultWhatsapp}
                onChange={(e) => setDefaultWhatsapp(e.target.value)}
                placeholder="+5548999887766"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Texto de rodapé do guia
              </label>
              <input
                type="text"
                value={footerText}
                onChange={(e) => setFooterText(e.target.value)}
                placeholder="Atendimento diário das 08h às 22h"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <button
              type="submit"
              disabled={savingBrand}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {savingBrand && <Loader2 className="h-4 w-4 animate-spin" />}
              Salvar identidade visual
            </button>
          </form>
        ) : (
          <section className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {plans.map((plan) => {
              const isCurrent = tenantData?.plan === plan.id;
              return (
                <div
                  key={plan.id}
                  className={`flex flex-col rounded-3xl border p-5 ${
                    isCurrent
                      ? 'border-teal-600 bg-teal-50/50 ring-2 ring-teal-600/20 dark:bg-teal-950/30'
                      : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-slate-900 dark:text-white">{plan.name}</h3>
                    {isCurrent && (
                      <span className="rounded-full bg-teal-700 px-2.5 py-0.5 text-[10px] font-bold text-white">
                        Atual
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
                    {plan.priceMonthlyBrl === 0
                      ? 'Grátis'
                      : `${formatCurrencyBrl(plan.priceMonthlyBrl)}/mês`}
                  </p>
                  <ul className="mt-4 flex-1 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-1.5">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    disabled={isCurrent}
                    onClick={() => handleUpgradePlan(plan.id)}
                    className="mt-5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:bg-slate-300 dark:bg-teal-700 dark:hover:bg-teal-600 dark:disabled:bg-slate-800 dark:disabled:text-slate-500"
                  >
                    {isCurrent ? 'Plano ativo' : 'Selecionar via Stripe'}
                  </button>
                </div>
              );
            })}
          </section>
        )}
      </main>

      {/* Property CRUD Modal */}
      {editorOpen && (
        <PropertyEditorModal
          property={editingProperty}
          defaultWhatsapp={defaultWhatsapp}
          onClose={() => setEditorOpen(false)}
          onSaved={() => {
            setEditorOpen(false);
            loadDashboard();
            showToast(editingProperty ? 'Imóvel atualizado!' : 'Novo imóvel criado!');
          }}
        />
      )}

      {/* QR Code Download Modal */}
      {qrProperty && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl dark:border dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">QR Code do Guia</h3>
              <button
                type="button"
                onClick={() => setQrProperty(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{qrProperty.title}</p>

            <div className="mt-5 flex justify-center">
              <QrCodeBox
                value={`${window.location.origin}/g/${qrProperty.slug}`}
                size={210}
                downloadFileName={`qrcode-${qrProperty.slug}.png`}
                caption={`${window.location.origin}/g/${qrProperty.slug}`}
              />
            </div>

            <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
              Imprima e coloque em um porta-retrato na sala ou entrada do imóvel para acesso imediato
              do hóspede.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

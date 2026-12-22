import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Cloud,
  Compass,
  Home,
  MapPin,
  MessageCircle,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wifi,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatCurrencyBrl } from '../lib/formatters';
import { PlanDefinition } from '../types';
import { useAuth } from '../context/AuthContext';
import { ThemeToggle } from '../components/ThemeToggle';

const FALLBACK_PLANS: PlanDefinition[] = [
  {
    id: 'free',
    name: 'Grátis',
    tagline: 'Para testar com seu primeiro imóvel',
    priceMonthlyBrl: 0,
    priceYearlyBrl: 0,
    maxProperties: 1,
    maxStorageMb: 100,
    stripePriceId: '',
    features: [
      '1 guia digital publicado',
      'Wi-Fi com QR Code instantâneo',
      'Botão flutuante de WhatsApp',
      '100 MB de mídia no Cloudflare R2',
    ],
  },
  {
    id: 'starter',
    name: 'Anfitrião',
    tagline: 'Ideal para anfitriões independentes',
    priceMonthlyBrl: 49,
    priceYearlyBrl: 39,
    maxProperties: 5,
    maxStorageMb: 1024,
    stripePriceId: 'price_starter_placeholder',
    features: [
      'Até 5 imóveis e guias digitais',
      'Personalização de marca (logo e cores)',
      'Recomendações locais com Google Maps',
      'QR Code para impressão em alta resolução',
      '1 GB de armazenamento R2',
    ],
  },
  {
    id: 'pro',
    name: 'Profissional',
    tagline: 'Para superhosts e gestores de carteira',
    priceMonthlyBrl: 129,
    priceYearlyBrl: 99,
    maxProperties: 25,
    maxStorageMb: 10240,
    stripePriceId: 'price_pro_placeholder',
    highlighted: true,
    features: [
      'Até 25 imóveis publicados',
      'Múltiplos usuários com RBAC',
      'PWA offline-first com sua marca',
      'Métricas de visualizações por guia',
      '10 GB de armazenamento R2',
      'Suporte prioritário',
    ],
  },
  {
    id: 'enterprise',
    name: 'Imobiliária & Hotel',
    tagline: 'Operação de alta escala e white-label',
    priceMonthlyBrl: 349,
    priceYearlyBrl: 279,
    maxProperties: null,
    maxStorageMb: 102400,
    stripePriceId: 'price_enterprise_placeholder',
    features: [
      'Imóveis ilimitados',
      'RBAC granular por equipe',
      '100 GB de armazenamento R2',
      'SLA dedicado e onboarding assistido',
    ],
  },
];

const FAQ_ITEMS = [
  {
    q: 'O hóspede precisa baixar algum aplicativo ou criar conta?',
    a: 'Não! O guia abre instantaneamente no navegador do celular via link ou QR Code. Como é um PWA, o hóspede pode adicioná-lo à tela inicial e consultar Wi-Fi, endereço e regras mesmo sem sinal de internet.',
  },
  {
    q: 'Como funciona o QR Code de conexão direta ao Wi-Fi?',
    a: 'Geramos automaticamente um QR Code no padrão internacional WIFI:T:WPA;S:<SSID>;P:<SENHA>;;. Basta o hóspede apontar a câmera do iPhone ou Android para conectar sem digitar a senha, ou copiar com um toque.',
  },
  {
    q: 'Meus dados e os dos meus imóveis ficam isolados de outros anfitriões?',
    a: 'Sim. A arquitetura é multi-tenant com isolamento rigoroso por tenantId em todas as consultas, controle de acesso baseado em papéis (RBAC) e pastas isoladas por locatário no Cloudflare R2.',
  },
  {
    q: 'Posso cancelar ou mudar de plano quando quiser?',
    a: 'Sim. A plataforma já nasce estruturada para faturamento recorrente via Stripe, permitindo upgrade, downgrade e gestão de assinaturas diretamente pelo painel do anfitrião.',
  },
];

export function LandingPage() {
  const { user } = useAuth();
  const [plans, setPlans] = useState<PlanDefinition[]>(FALLBACK_PLANS);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('yearly');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [previewBlock, setPreviewBlock] = useState<'wifi' | 'checkin' | 'recs'>('wifi');

  useEffect(() => {
    apiRequest<PlanDefinition[]>('/billing/plans', { skipAuth: true })
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) setPlans(data);
      })
      .catch(() => undefined);
  }, []);

  return (
    <div className="min-h-screen bg-white text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/85">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white shadow-xs">
              <Home className="h-5 w-5" />
            </div>
            <span className="text-xl font-bold tracking-tight">
              Stay<span className="text-teal-700 dark:text-teal-400">Guide</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex dark:text-slate-300">
            <a href="#recursos" className="hover:text-teal-700 dark:hover:text-teal-400">
              Recursos
            </a>
            <a href="#demo" className="hover:text-teal-700 dark:hover:text-teal-400">
              Demonstração
            </a>
            <a href="#planos" className="hover:text-teal-700 dark:hover:text-teal-400">
              Planos
            </a>
            <a href="#faq" className="hover:text-teal-700 dark:hover:text-teal-400">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <ThemeToggle compact />
            {user ? (
              <Link
                to={user.role === 'superadmin' ? '/superadmin' : '/admin'}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-800"
              >
                Ir para o Painel
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Entrar
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-800"
                >
                  Começar grátis
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-teal-50/60 via-white to-white pt-16 pb-20 sm:pt-24 dark:from-teal-950/30 dark:via-slate-950 dark:to-slate-950">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3.5 py-1 text-xs font-semibold text-teal-800 dark:border-teal-800 dark:bg-teal-950/70 dark:text-teal-300">
              <Sparkles className="h-3.5 w-3.5" />
              SaaS Multi-Tenant de Hospitalidade · PWA Offline-First
            </div>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-[3.35rem] lg:leading-[1.08] dark:text-white">
              Transforme cada estadia em uma experiência{' '}
              <span className="text-teal-700 dark:text-teal-400">5 estrelas</span> sem perguntas repetitivas.
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate-600 dark:text-slate-300">
              Crie guias digitais interativos para seus imóveis de temporada, pousadas ou hotéis
              boutique. Wi-Fi por QR Code, check-in passo a passo, mapa de recomendações e botão do
              WhatsApp em um único link rápido que funciona até offline.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-2xl bg-teal-700 px-6 py-3.5 text-base font-semibold text-white shadow-lg shadow-teal-700/20 transition hover:bg-teal-800"
              >
                Criar meu primeiro guia
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/g/casa-vista-mar"
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-300 bg-white px-5 py-3.5 text-base font-semibold text-slate-800 transition hover:border-teal-600 hover:text-teal-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-teal-500 dark:hover:text-teal-400"
              >
                <Smartphone className="h-4 w-4" />
                Ver guia ao vivo
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-teal-600 dark:text-teal-400" /> Sem app para instalar
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-teal-600 dark:text-teal-400" /> Funciona offline (PWA)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-teal-600 dark:text-teal-400" /> Marca própria do anfitrião
              </span>
            </div>
          </div>

          {/* Interactive Phone Mockup */}
          <div id="demo" className="lg:col-span-5">
            <div className="mx-auto max-w-[330px] rounded-[2.6rem] border-[8px] border-slate-900 bg-slate-50 p-3 shadow-2xl shadow-slate-900/15 dark:border-slate-700 dark:bg-slate-900">
              <div className="mx-auto mb-3 h-1.5 w-20 rounded-full bg-slate-300 dark:bg-slate-700" />
              <div className="overflow-hidden rounded-[1.8rem] bg-white shadow-xs dark:bg-slate-950">
                <div className="relative h-36 bg-gradient-to-br from-teal-700 to-emerald-900 p-4 text-white">
                  <span className="inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-semibold backdrop-blur-xs">
                    Litoral Stay Collection
                  </span>
                  <h3 className="mt-6 text-lg font-bold leading-tight">Casa Vista Mar · Jurerê</h3>
                  <p className="mt-0.5 text-xs text-teal-100">Guia digital do hóspede</p>
                </div>

                <div className="space-y-2.5 p-3.5">
                  <button
                    type="button"
                    onClick={() => setPreviewBlock('wifi')}
                    className={`w-full rounded-2xl border p-3 text-left transition ${
                      previewBlock === 'wifi'
                        ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/50'
                        : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                        <Wifi className="h-4 w-4 text-teal-700 dark:text-teal-400" /> Wi-Fi com QR Direto
                      </span>
                      <ChevronDown className="h-4 w-4 text-slate-400" />
                    </div>
                    {previewBlock === 'wifi' && (
                      <div className="mt-2.5 flex items-center justify-between rounded-xl bg-white p-2.5 text-[11px] shadow-2xs dark:bg-slate-900">
                        <div>
                          <p className="font-semibold text-slate-800 dark:text-slate-200">CasaVistaMar_5G</p>
                          <p className="font-mono text-slate-500 dark:text-slate-400">Jurere2026#Mar</p>
                        </div>
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-white dark:bg-teal-700">
                          <QrCode className="h-6 w-6" />
                        </div>
                      </div>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setPreviewBlock('checkin')}
                    className={`w-full rounded-2xl border p-3 text-left transition ${
                      previewBlock === 'checkin'
                        ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/50'
                        : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                        <MapPin className="h-4 w-4 text-teal-700 dark:text-teal-400" /> Check-in & Como Chegar
                      </span>
                      <ChevronDown className="h-4 w-4 text-slate-400" />
                    </div>
                    {previewBlock === 'checkin' && (
                      <div className="mt-2 space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                        <p>Fechadura eletrônica · Código: <strong>4829#</strong></p>
                        <div className="flex gap-1.5">
                          <span className="rounded-md bg-teal-700 px-2 py-1 text-[10px] font-semibold text-white">
                            Google Maps
                          </span>
                          <span className="rounded-md bg-sky-600 px-2 py-1 text-[10px] font-semibold text-white">
                            Waze
                          </span>
                        </div>
                      </div>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setPreviewBlock('recs')}
                    className={`w-full rounded-2xl border p-3 text-left transition ${
                      previewBlock === 'recs'
                        ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/50'
                        : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                        <Compass className="h-4 w-4 text-teal-700 dark:text-teal-400" /> Recomendações Locais
                      </span>
                      <ChevronDown className="h-4 w-4 text-slate-400" />
                    </div>
                    {previewBlock === 'recs' && (
                      <p className="mt-2 text-[11px] text-slate-600 dark:text-slate-300">
                        Padaria Artesanal Brisa (4 min a pé) · Restaurantes, farmácias e passeios com rota direta.
                      </p>
                    )}
                  </button>

                  <div className="flex items-center justify-end pt-1">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-md">
                      <MessageCircle className="h-3.5 w-3.5" /> Falar no WhatsApp
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="recursos" className="border-y border-slate-100 bg-slate-50/70 py-20 dark:border-slate-800 dark:bg-slate-900/50">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
              Tudo o que anfitriões modernos precisam
            </h2>
            <p className="mt-3 text-base text-slate-600 dark:text-slate-300">
              Arquitetura pensada para escalar de 1 apartamento a centenas de unidades com isolamento total por locatário.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Wifi,
                title: 'Wi-Fi com Conexão por QR Code',
                desc: 'Padrão WIFI:T:WPA pronto para câmera do celular e botão de copiar senha em um toque.',
              },
              {
                icon: Smartphone,
                title: 'PWA Mobile-First & Offline',
                desc: 'Carregamento instantâneo com Service Worker para consultar regras e acessos sem sinal.',
              },
              {
                icon: Compass,
                title: 'Dicas Locais com Google Maps & Waze',
                desc: 'Restaurantes, cafés, mercados e passeios categorizados com link direto de navegação.',
              },
              {
                icon: MessageCircle,
                title: 'Botão Flutuante do WhatsApp',
                desc: 'Atendimento rápido com mensagem automática identificando exatamente qual imóvel o hóspede está.',
              },
              {
                icon: Cloud,
                title: 'Mídias Rápidas no Cloudflare R2',
                desc: 'Upload direto via URLs pré-assinadas com controle de cota e métricas de armazenamento por tenant.',
              },
              {
                icon: ShieldCheck,
                title: 'Multi-Tenant, RBAC & Stripe Ready',
                desc: 'Isolamento rigoroso por tenantId, permissões granulares e módulos prontos para cobrança recorrente.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Pricing (Stripe structured) */}
      <section id="planos" className="py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
              Planos transparentes para cada fase
            </h2>
            <p className="mt-3 text-base text-slate-600 dark:text-slate-300">
              Comece gratuitamente e evolua conforme sua carteira de imóveis cresce.
            </p>

            <div className="mt-6 inline-flex rounded-full border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  billingCycle === 'monthly'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Mensal
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('yearly')}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  billingCycle === 'yearly'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Anual (economize 20%)
              </button>
            </div>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {plans.map((plan) => {
              const price =
                billingCycle === 'yearly' ? plan.priceYearlyBrl : plan.priceMonthlyBrl;
              return (
                <div
                  key={plan.id}
                  className={`flex flex-col rounded-3xl border p-6 ${
                    plan.highlighted
                      ? 'border-teal-600 bg-teal-950 text-white shadow-xl shadow-teal-950/15'
                      : 'border-slate-200 bg-white text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100'
                  }`}
                >
                  {plan.highlighted && (
                    <span className="mb-3 inline-flex w-fit rounded-full bg-amber-400 px-3 py-0.5 text-[11px] font-bold text-slate-950">
                      Mais popular
                    </span>
                  )}
                  <h3 className="text-lg font-bold">{plan.name}</h3>
                  <p
                    className={`mt-1 text-xs ${
                      plan.highlighted ? 'text-teal-200' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {plan.tagline}
                  </p>

                  <div className="mt-5 flex items-baseline gap-1">
                    <span className="text-3xl font-extrabold">
                      {price === 0 ? 'Grátis' : formatCurrencyBrl(price)}
                    </span>
                    {price > 0 && (
                      <span
                        className={`text-xs ${
                          plan.highlighted ? 'text-teal-200' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        /mês
                      </span>
                    )}
                  </div>

                  <ul className="mt-6 flex-1 space-y-2.5 text-sm">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            plan.highlighted ? 'text-amber-400' : 'text-teal-600 dark:text-teal-400'
                          }`}
                        />
                        <span className={plan.highlighted ? 'text-teal-50' : 'text-slate-600 dark:text-slate-300'}>
                          {feat}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <Link
                    to={`/register?plan=${plan.id}`}
                    className={`mt-7 block rounded-xl px-4 py-2.5 text-center text-sm font-semibold transition ${
                      plan.highlighted
                        ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                        : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-teal-700 dark:hover:bg-teal-600'
                    }`}
                  >
                    Começar com {plan.name}
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="border-t border-slate-100 bg-slate-50/70 py-20 dark:border-slate-800 dark:bg-slate-900/50">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <h2 className="text-center text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Perguntas frequentes
          </h2>
          <div className="mt-10 space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-semibold text-slate-900 dark:text-white"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-slate-100 px-5 py-4 text-sm leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-10 dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-sm text-slate-500 sm:flex-row sm:px-6 dark:text-slate-400">
          <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
            <Home className="h-4 w-4 text-teal-700 dark:text-teal-400" />
            StayGuide SaaS
          </div>
          <p>Plataforma multi-tenant de hospitalidade e guias digitais PWA.</p>
          <div className="flex gap-4">
            <Link to="/login" className="hover:text-teal-700 dark:hover:text-teal-400">
              Login
            </Link>
            <Link to="/register" className="hover:text-teal-700 dark:hover:text-teal-400">
              Cadastro
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

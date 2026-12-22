import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Coffee,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Home,
  KeyRound,
  Loader2,
  MapPin,
  MessageCircle,
  Navigation,
  Pill,
  ShieldAlert,
  ShoppingBag,
  Utensils,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import {
  buildGoogleMapsLink,
  buildWazeLink,
  buildWhatsappLink,
  buildWifiQrPayload,
} from '../lib/formatters';
import { LocalRecommendation, PublicGuestGuide } from '../types';
import { QrCodeBox } from '../components/QrCodeBox';
import { ThemeToggle } from '../components/ThemeToggle';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const RECOMMENDATION_CATEGORY_LABELS: Record<LocalRecommendation['category'], string> = {
  restaurant: 'Restaurantes',
  cafe: 'Cafés & Padarias',
  market: 'Mercados',
  pharmacy: 'Farmácias',
  tour: 'Passeios',
  other: 'Outros',
};

function CategoryIcon({ category }: { category: LocalRecommendation['category'] }) {
  switch (category) {
    case 'restaurant':
      return <Utensils className="h-3.5 w-3.5" />;
    case 'cafe':
      return <Coffee className="h-3.5 w-3.5" />;
    case 'market':
      return <ShoppingBag className="h-3.5 w-3.5" />;
    case 'pharmacy':
      return <Pill className="h-3.5 w-3.5" />;
    default:
      return <Compass className="h-3.5 w-3.5" />;
  }
}

interface AccordionBlockProps {
  id: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  accentColor: string;
  children: React.ReactNode;
}

function AccordionBlock({
  title,
  subtitle,
  icon,
  open,
  onToggle,
  accentColor,
  children,
}: AccordionBlockProps) {
  return (
    <section className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xs transition dark:border-slate-800 dark:bg-slate-900">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
      >
        <div className="flex items-center gap-3.5">
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-xs"
            style={{ backgroundColor: accentColor }}
          >
            {icon}
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">{title}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
          </div>
        </div>
        <ChevronDown
          className={`h-5 w-5 shrink-0 text-slate-400 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="border-t border-slate-100 px-5 pb-5 pt-4 dark:border-slate-800">{children}</div>
      )}
    </section>
  );
}

export function GuestGuidePage() {
  const { slug } = useParams<{ slug: string }>();
  const [guide, setGuide] = useState<PublicGuestGuide | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  const [openBlocks, setOpenBlocks] = useState<Record<string, boolean>>({
    wifi: true,
    address: false,
    checkin: false,
    recommendations: false,
    rules: false,
  });

  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [showWifiPassword, setShowWifiPassword] = useState(true);
  const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>({});
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    };
  }, []);

  useEffect(() => {
    if (!slug) return;
    const cacheKey = `stayguide_offline_guide_${slug}`;
    const checklistKey = `stayguide_checkout_${slug}`;

    try {
      const savedChecklist = localStorage.getItem(checklistKey);
      if (savedChecklist) setCheckedItems(JSON.parse(savedChecklist));
    } catch {
      // ignore storage errors
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    apiRequest<PublicGuestGuide>(`/public/guides/${slug}`, { skipAuth: true })
      .then((data) => {
        if (cancelled) return;
        setGuide(data);
        try {
          localStorage.setItem(cacheKey, JSON.stringify(data));
        } catch {
          // ignore quota errors
        }
      })
      .catch((err) => {
        if (cancelled) return;
        // Attempt offline fallback from localStorage
        const cached = localStorage.getItem(cacheKey);
        if (cached) {
          try {
            setGuide(JSON.parse(cached) as PublicGuestGuide);
            return;
          } catch {
            // fall through to error
          }
        }
        setError(
          err instanceof Error
            ? err.message
            : 'Não foi possível carregar este guia digital.'
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  function toggleBlock(key: string) {
    setOpenBlocks((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  async function copyText(field: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField((cur) => (cur === field ? null : cur)), 2000);
    } catch {
      // clipboard unavailable
    }
  }

  function toggleChecklistItem(idx: number) {
    setCheckedItems((prev) => {
      const next = { ...prev, [idx]: !prev[idx] };
      if (slug) {
        try {
          localStorage.setItem(`stayguide_checkout_${slug}`, JSON.stringify(next));
        } catch {
          // ignore
        }
      }
      return next;
    });
  }

  async function handleInstallPwa() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    setInstallPrompt(null);
  }

  const recommendationCategories = useMemo(() => {
    if (!guide) return [];
    return Array.from(new Set(guide.property.recommendations.map((r) => r.category)));
  }, [guide]);

  const filteredRecommendations = useMemo(() => {
    if (!guide) return [];
    if (selectedCategory === 'all') return guide.property.recommendations;
    return guide.property.recommendations.filter((r) => r.category === selectedCategory);
  }, [guide, selectedCategory]);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 dark:bg-slate-950">
        <Loader2 className="h-8 w-8 animate-spin text-teal-700 dark:text-teal-400" />
        <p className="mt-3 text-sm font-medium text-slate-600 dark:text-slate-300">Carregando guia do hóspede...</p>
      </div>
    );
  }

  if (error || !guide) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center dark:bg-slate-950">
        <div className="max-w-sm rounded-3xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <Home className="mx-auto h-10 w-10 text-slate-400" />
          <h1 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">Guia não encontrado</h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            {error || 'Verifique se o link está correto ou fale com seu anfitrião.'}
          </p>
          <Link
            to="/"
            className="mt-6 inline-block rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
          >
            Voltar ao início
          </Link>
        </div>
      </div>
    );
  }

  const { property, branding } = guide;
  const primaryColor = branding.primaryColor || '#0F766E';
  const wifiPayload = buildWifiQrPayload(property.wifi);
  const googleMapsUrl = buildGoogleMapsLink(property.address, property.coordinates);
  const wazeUrl = buildWazeLink(property.address, property.coordinates);
  const whatsappUrl = property.whatsappNumber
    ? buildWhatsappLink(property.whatsappNumber, property.title)
    : '';

  return (
    <div className="min-h-screen bg-slate-100 pb-28 transition-colors dark:bg-slate-950">
      <div className="mx-auto max-w-xl">
        {/* Status Banners */}
        {isOffline && (
          <div className="flex items-center justify-center gap-2 bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950">
            <WifiOff className="h-3.5 w-3.5" />
            Modo offline ativo · Exibindo cópia salva do guia
          </div>
        )}

        {/* Hero Cover */}
        <header className="relative overflow-hidden bg-slate-900 sm:rounded-b-[2rem]">
          {property.coverImageUrl ? (
            <img
              src={property.coverImageUrl}
              alt={property.title}
              className="h-64 w-full object-cover opacity-85 sm:h-72"
            />
          ) : (
            <div
              className="h-56 w-full"
              style={{
                background: `linear-gradient(135deg, ${primaryColor}, #0F172A)`,
              }}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-slate-950/20" />

          {/* Top bar branding + Theme toggle + PWA install */}
          <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-2 p-4">
            <div className="flex items-center gap-2.5 rounded-full bg-white/95 px-3 py-1.5 shadow-sm backdrop-blur-xs dark:bg-slate-900/90">
              {branding.logoUrl ? (
                <img
                  src={branding.logoUrl}
                  alt={branding.hostName}
                  className="h-6 w-6 rounded-full object-cover"
                />
              ) : (
                <span
                  className="flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white"
                  style={{ backgroundColor: primaryColor }}
                >
                  {branding.hostName.charAt(0).toUpperCase()}
                </span>
              )}
              <span className="text-xs font-bold text-slate-900 dark:text-white">{branding.hostName}</span>
            </div>

            <div className="flex items-center gap-2">
              <ThemeToggle compact className="rounded-full shadow-sm" />
              {installPrompt && (
                <button
                  type="button"
                  onClick={handleInstallPwa}
                  className="inline-flex items-center gap-1.5 rounded-full bg-slate-900/85 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-xs hover:bg-slate-900"
                >
                  <Download className="h-3.5 w-3.5" />
                  Instalar guia
                </button>
              )}
            </div>
          </div>

          {/* Property Title */}
          <div className="absolute inset-x-0 bottom-0 p-5 text-white">
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              {property.title}
            </h1>
            {property.subtitle && (
              <p className="mt-1 text-sm text-slate-200">{property.subtitle}</p>
            )}
          </div>
        </header>

        {/* Welcome Card */}
        <main className="space-y-3.5 px-4 pt-4">
          {property.welcomeMessage && (
            <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Boas-vindas
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {property.welcomeMessage}
              </p>
            </div>
          )}

          {/* 1. Endereço & Como Chegar */}
          <AccordionBlock
            id="address"
            title="Endereço & Como Chegar"
            subtitle="Localização exata, Google Maps e Waze"
            icon={<MapPin className="h-5 w-5" />}
            open={openBlocks.address}
            onToggle={() => toggleBlock('address')}
            accentColor={primaryColor}
          >
            <p className="rounded-2xl bg-slate-50 p-3.5 text-sm font-medium text-slate-800 dark:bg-slate-800 dark:text-slate-100">
              {property.address.formatted}
            </p>
            <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => copyText('address', property.address.formatted)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                {copiedField === 'address' ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" /> Copiado!
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" /> Copiar endereço
                  </>
                )}
              </button>
              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-white transition hover:opacity-95"
                style={{ backgroundColor: primaryColor }}
              >
                <Navigation className="h-4 w-4" /> Google Maps
              </a>
              <a
                href={wazeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-sky-700"
              >
                <ExternalLink className="h-4 w-4" /> Abrir no Waze
              </a>
            </div>
          </AccordionBlock>

          {/* 2. Check-in & Check-out */}
          <AccordionBlock
            id="checkin"
            title="Check-in & Check-out"
            subtitle={`Entrada ${property.checkIn.time} · Saída ${property.checkOut.time}`}
            icon={<KeyRound className="h-5 w-5" />}
            open={openBlocks.checkin}
            onToggle={() => toggleBlock('checkin')}
            accentColor={primaryColor}
          >
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <Clock className="h-3.5 w-3.5" /> Check-in
                </span>
                <p className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
                  {property.checkIn.time}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <Clock className="h-3.5 w-3.5" /> Check-out
                </span>
                <p className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
                  {property.checkOut.time}
                </p>
              </div>
            </div>

            {property.checkIn.accessCode && (
              <div className="mt-3.5 flex items-center justify-between rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-800/70 dark:bg-amber-950/40">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                    Código de Acesso ({property.checkIn.accessType === 'lockbox' ? 'Cofre' : 'Fechadura'})
                  </p>
                  <p className="font-mono text-lg font-extrabold tracking-widest text-slate-900 dark:text-white">
                    {property.checkIn.accessCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => copyText('accessCode', property.checkIn.accessCode || '')}
                  className="rounded-xl bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-2xs hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  {copiedField === 'accessCode' ? 'Copiado!' : 'Copiar'}
                </button>
              </div>
            )}

            {property.checkIn.instructions && (
              <p className="mt-3.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {property.checkIn.instructions}
              </p>
            )}

            {property.checkIn.steps.length > 0 && (
              <div className="mt-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Passo a passo da entrada
                </h3>
                <ol className="mt-2 space-y-2">
                  {property.checkIn.steps.map((step, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                      <span
                        className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                        style={{ backgroundColor: primaryColor }}
                      >
                        {i + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {property.checkOut.checklist.length > 0 && (
              <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Checklist rápido de saída
                </h3>
                {property.checkOut.instructions && (
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{property.checkOut.instructions}</p>
                )}
                <div className="mt-2.5 space-y-2">
                  {property.checkOut.checklist.map((item, idx) => {
                    const checked = Boolean(checkedItems[idx]);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => toggleChecklistItem(idx)}
                        className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition ${
                          checked
                            ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900 line-through dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                            checked
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900'
                          }`}
                        >
                          {checked && <Check className="h-3.5 w-3.5" />}
                        </span>
                        <span>{item}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </AccordionBlock>

          {/* 3. Wi-Fi com Conexão Direta */}
          <AccordionBlock
            id="wifi"
            title="Wi-Fi com Conexão Direta"
            subtitle={property.wifi.ssid ? `Rede: ${property.wifi.ssid}` : 'Internet do imóvel'}
            icon={<Wifi className="h-5 w-5" />}
            open={openBlocks.wifi}
            onToggle={() => toggleBlock('wifi')}
            accentColor={primaryColor}
          >
            {property.wifi.ssid ? (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Nome da Rede (SSID)
                    </p>
                    <p className="mt-1 text-base font-bold text-slate-900 dark:text-white">{property.wifi.ssid}</p>
                  </div>

                  <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Senha
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowWifiPassword((s) => !s)}
                        className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                        title={showWifiPassword ? 'Ocultar senha' : 'Mostrar senha'}
                      >
                        {showWifiPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    <p className="mt-1 font-mono text-base font-bold text-slate-900 dark:text-white">
                      {property.wifi.encryption === 'nopass'
                        ? 'Sem senha'
                        : showWifiPassword
                          ? property.wifi.password
                          : '••••••••••••'}
                    </p>
                  </div>
                </div>

                {property.wifi.password && (
                  <button
                    type="button"
                    onClick={() => copyText('wifi', property.wifi.password)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white transition hover:opacity-95"
                    style={{ backgroundColor: primaryColor }}
                  >
                    {copiedField === 'wifi' ? (
                      <>
                        <Check className="h-4 w-4" /> Senha do Wi-Fi copiada!
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" /> Copiar senha do Wi-Fi
                      </>
                    )}
                  </button>
                )}

                <div className="flex flex-col items-center rounded-2xl border border-slate-100 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-800/60">
                  <QrCodeBox
                    value={wifiPayload}
                    size={170}
                    caption="Aponte a câmera do celular para conectar automaticamente ao Wi-Fi"
                  />
                </div>

                {property.wifi.notes && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">{property.wifi.notes}</p>
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Informações de Wi-Fi ainda não cadastradas pelo anfitrião.
              </p>
            )}
          </AccordionBlock>

          {/* 4. Recomendações Locais */}
          <AccordionBlock
            id="recommendations"
            title="Recomendações Locais"
            subtitle={`${property.recommendations.length} dicas selecionadas com Google Maps`}
            icon={<Compass className="h-5 w-5" />}
            open={openBlocks.recommendations}
            onToggle={() => toggleBlock('recommendations')}
            accentColor={primaryColor}
          >
            {property.recommendations.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">Nenhuma recomendação cadastrada ainda.</p>
            ) : (
              <div className="space-y-4">
                {recommendationCategories.length > 1 && (
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedCategory('all')}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                        selectedCategory === 'all'
                          ? 'bg-slate-900 text-white dark:bg-teal-700'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                      }`}
                    >
                      Todos
                    </button>
                    {recommendationCategories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition ${
                          selectedCategory === cat
                            ? 'bg-slate-900 text-white dark:bg-teal-700'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                        }`}
                      >
                        <CategoryIcon category={cat} />
                        {RECOMMENDATION_CATEGORY_LABELS[cat]}
                      </button>
                    ))}
                  </div>
                )}

                <div className="space-y-3">
                  {filteredRecommendations.map((rec) => (
                    <article
                      key={rec.id}
                      className="overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-800/50"
                    >
                      {rec.imageUrl && (
                        <img
                          src={rec.imageUrl}
                          alt={rec.name}
                          loading="lazy"
                          className="h-36 w-full object-cover"
                        />
                      )}
                      <div className="p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 shadow-2xs dark:bg-slate-900 dark:text-slate-300">
                              <CategoryIcon category={rec.category} />
                              {RECOMMENDATION_CATEGORY_LABELS[rec.category]}
                            </span>
                            <h3 className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white">{rec.name}</h3>
                          </div>
                          {rec.distance && (
                            <span className="shrink-0 rounded-lg bg-slate-200/70 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                              {rec.distance}
                            </span>
                          )}
                        </div>
                        {rec.description && (
                          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                            {rec.description}
                          </p>
                        )}
                        <a
                          href={rec.googleMapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-2xs ring-1 ring-slate-200 transition hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-100 dark:ring-slate-700 dark:hover:bg-slate-800"
                        >
                          <MapPin className="h-3.5 w-3.5" style={{ color: primaryColor }} />
                          Ver no Google Maps
                          <ExternalLink className="h-3 w-3 text-slate-400" />
                        </a>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}
          </AccordionBlock>

          {/* 5. Regras da Casa */}
          <AccordionBlock
            id="rules"
            title="Regras da Casa"
            subtitle="Permissões, silêncio, pets e convivência"
            icon={<ShieldAlert className="h-5 w-5" />}
            open={openBlocks.rules}
            onToggle={() => toggleBlock('rules')}
            accentColor={primaryColor}
          >
            {property.houseRules.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">Nenhuma regra específica cadastrada.</p>
            ) : (
              <div className="space-y-2.5">
                {property.houseRules.map((rule) => (
                  <div
                    key={rule.id}
                    className={`flex items-start gap-3 rounded-2xl border p-3.5 ${
                      rule.allowed
                        ? 'border-emerald-200/80 bg-emerald-50/50 dark:border-emerald-800/70 dark:bg-emerald-950/30'
                        : 'border-rose-200/80 bg-rose-50/50 dark:border-rose-800/70 dark:bg-rose-950/30'
                    }`}
                  >
                    {rule.allowed ? (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
                    )}
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">{rule.title}</p>
                      {rule.description && (
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                          {rule.description}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </AccordionBlock>

          {/* Footer credit */}
          <footer className="py-6 text-center text-xs text-slate-400">
            {branding.footerText && <p className="mb-1 text-slate-500 dark:text-slate-400">{branding.footerText}</p>}
            <p>
              Guia digital criado com{' '}
              <Link to="/" className="font-semibold text-teal-700 hover:underline dark:text-teal-400">
                StayGuide
              </Link>
            </p>
          </footer>
        </main>
      </div>

      {/* Floating WhatsApp Button */}
      {whatsappUrl && (
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Falar com o anfitrião no WhatsApp"
          className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-3.5 text-sm font-bold text-white shadow-xl shadow-emerald-600/35 transition hover:scale-105 hover:bg-emerald-700 active:scale-95"
        >
          <MessageCircle className="h-5 w-5" />
          <span>Falar com Anfitrião</span>
        </a>
      )}
    </div>
  );
}

import React, { useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Home,
  KeyRound,
  Loader2,
  MapPin,
  Plus,
  Save,
  ShieldAlert,
  Trash2,
  Wifi,
  X,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { buildWifiQrPayload } from '../lib/formatters';
import {
  HouseRule,
  LocalRecommendation,
  PropertyRecord,
} from '../types';
import { ImageUploadField } from './ImageUploadField';
import { QrCodeBox } from './QrCodeBox';

interface PropertyEditorModalProps {
  property: PropertyRecord | null;
  defaultWhatsapp?: string;
  onClose: () => void;
  onSaved: () => void;
}

type EditorTab = 'basic' | 'address' | 'checkin' | 'wifi' | 'recommendations' | 'rules';

function uid(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function PropertyEditorModal({
  property,
  defaultWhatsapp = '',
  onClose,
  onSaved,
}: PropertyEditorModalProps) {
  const isEditing = Boolean(property?._id);
  const [activeTab, setActiveTab] = useState<EditorTab>('basic');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState(property?.title ?? '');
  const [slug, setSlug] = useState(property?.slug ?? '');
  const [subtitle, setSubtitle] = useState(property?.subtitle ?? '');
  const [welcomeMessage, setWelcomeMessage] = useState(property?.welcomeMessage ?? '');
  const [coverImageUrl, setCoverImageUrl] = useState(property?.coverImageUrl ?? '');
  const [whatsappNumber, setWhatsappNumber] = useState(
    property?.whatsappNumber ?? defaultWhatsapp
  );
  const [isPublished, setIsPublished] = useState(property?.isPublished ?? true);

  const [addressFormatted, setAddressFormatted] = useState(property?.address?.formatted ?? '');
  const [city, setCity] = useState(property?.address?.city ?? '');
  const [stateCode, setStateCode] = useState(property?.address?.state ?? '');
  const [lat, setLat] = useState(
    property?.coordinates?.lat !== undefined ? String(property.coordinates.lat) : ''
  );
  const [lng, setLng] = useState(
    property?.coordinates?.lng !== undefined ? String(property.coordinates.lng) : ''
  );

  const [checkInTime, setCheckInTime] = useState(property?.checkIn?.time ?? '15:00');
  const [checkOutTime, setCheckOutTime] = useState(property?.checkOut?.time ?? '11:00');
  const [accessType, setAccessType] = useState<
    'lockbox' | 'smartlock' | 'in_person' | 'reception' | 'other'
  >(property?.checkIn?.accessType ?? 'smartlock');
  const [accessCode, setAccessCode] = useState(property?.checkIn?.accessCode ?? '');
  const [checkInInstructions, setCheckInInstructions] = useState(
    property?.checkIn?.instructions ?? ''
  );
  const [checkInStepsText, setCheckInStepsText] = useState(
    (property?.checkIn?.steps ?? []).join('\n')
  );
  const [checkOutInstructions, setCheckOutInstructions] = useState(
    property?.checkOut?.instructions ?? ''
  );
  const [checkOutChecklistText, setCheckOutChecklistText] = useState(
    (property?.checkOut?.checklist ?? []).join('\n')
  );

  const [wifiSsid, setWifiSsid] = useState(property?.wifi?.ssid ?? '');
  const [wifiPassword, setWifiPassword] = useState(property?.wifi?.password ?? '');
  const [wifiEncryption, setWifiEncryption] = useState<'WPA' | 'WEP' | 'nopass'>(
    property?.wifi?.encryption ?? 'WPA'
  );
  const [wifiNotes, setWifiNotes] = useState(property?.wifi?.notes ?? '');

  const [recommendations, setRecommendations] = useState<LocalRecommendation[]>(
    property?.recommendations ?? []
  );
  const [houseRules, setHouseRules] = useState<HouseRule[]>(property?.houseRules ?? []);

  function addRecommendation() {
    setRecommendations((prev) => [
      ...prev,
      {
        id: uid('rec'),
        category: 'restaurant',
        name: '',
        description: '',
        imageUrl: '',
        googleMapsUrl: 'https://maps.google.com/?q=',
        distance: '',
      },
    ]);
  }

  function updateRecommendation(idx: number, patch: Partial<LocalRecommendation>) {
    setRecommendations((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  }

  function removeRecommendation(idx: number) {
    setRecommendations((prev) => prev.filter((_, i) => i !== idx));
  }

  function addHouseRule() {
    setHouseRules((prev) => [
      ...prev,
      {
        id: uid('rule'),
        category: 'general',
        title: '',
        description: '',
        allowed: false,
      },
    ]);
  }

  function updateHouseRule(idx: number, patch: Partial<HouseRule>) {
    setHouseRules((prev) => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  }

  function removeHouseRule(idx: number) {
    setHouseRules((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError('Informe o título do imóvel.');
      setActiveTab('basic');
      return;
    }
    if (addressFormatted.trim().length < 5) {
      setError('Informe o endereço completo do imóvel na aba Endereço.');
      setActiveTab('address');
      return;
    }

    const payload = {
      title: title.trim(),
      ...(slug.trim() ? { slug: slug.trim().toLowerCase() } : {}),
      subtitle: subtitle.trim(),
      welcomeMessage: welcomeMessage.trim(),
      coverImageUrl: coverImageUrl.trim(),
      whatsappNumber: whatsappNumber.trim(),
      isPublished,
      address: {
        street: '',
        city: city.trim(),
        state: stateCode.trim(),
        country: 'Brasil',
        formatted: addressFormatted.trim(),
      },
      ...(lat.trim() && lng.trim()
        ? { coordinates: { lat: Number(lat), lng: Number(lng) } }
        : {}),
      checkIn: {
        time: checkInTime.trim() || '15:00',
        accessType,
        accessCode: accessCode.trim(),
        instructions: checkInInstructions.trim(),
        steps: checkInStepsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
      },
      checkOut: {
        time: checkOutTime.trim() || '11:00',
        instructions: checkOutInstructions.trim(),
        checklist: checkOutChecklistText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
      },
      wifi: {
        ssid: wifiSsid.trim(),
        password: wifiPassword.trim(),
        encryption: wifiEncryption,
        notes: wifiNotes.trim(),
      },
      recommendations: recommendations.filter((r) => r.name.trim() && r.googleMapsUrl.trim()),
      houseRules: houseRules.filter((r) => r.title.trim()),
    };

    setSaving(true);
    try {
      if (isEditing && property) {
        await apiRequest(`/properties/${property._id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/properties', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar imóvel.');
    } finally {
      setSaving(false);
    }
  }

  const tabs: { id: EditorTab; label: string; icon: React.ReactNode }[] = [
    { id: 'basic', label: 'Geral & Capa', icon: <Home className="h-4 w-4" /> },
    { id: 'address', label: 'Endereço', icon: <MapPin className="h-4 w-4" /> },
    { id: 'checkin', label: 'Check-in / Out', icon: <KeyRound className="h-4 w-4" /> },
    { id: 'wifi', label: 'Wi-Fi & QR', icon: <Wifi className="h-4 w-4" /> },
    { id: 'recommendations', label: 'Dicas Locais', icon: <Compass className="h-4 w-4" /> },
    { id: 'rules', label: 'Regras', icon: <ShieldAlert className="h-4 w-4" /> },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl dark:border dark:border-slate-800 dark:bg-slate-900">
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {isEditing ? `Editar guia · ${property?.title}` : 'Novo Imóvel & Guia Digital'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Configure todos os blocos expansíveis exibidos para o hóspede no PWA.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="flex gap-1.5 overflow-x-auto border-b border-slate-200 bg-slate-50 px-6 py-2.5 dark:border-slate-800 dark:bg-slate-950/60">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === tab.id
                  ? 'bg-teal-700 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            {/* TAB: BASIC */}
            {activeTab === 'basic' && (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      Nome do imóvel *
                    </label>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Ex.: Casa Vista Mar · Jurerê"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      Slug público (/g/slug)
                    </label>
                    <input
                      type="text"
                      value={slug}
                      onChange={(e) => setSlug(e.target.value)}
                      placeholder="gerado-automaticamente"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Subtítulo curto
                  </label>
                  <input
                    type="text"
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    placeholder="Ex.: Suíte panorâmica a 120m da praia"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Mensagem de boas-vindas
                  </label>
                  <textarea
                    rows={3}
                    value={welcomeMessage}
                    onChange={(e) => setWelcomeMessage(e.target.value)}
                    placeholder="Seja muito bem-vindo! Aqui você encontra tudo para aproveitar sua estadia..."
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <ImageUploadField
                  label="Foto de capa do imóvel"
                  value={coverImageUrl}
                  onChange={setCoverImageUrl}
                  purpose="cover"
                  propertyId={property?._id}
                  helperText="Recomendado: imagem horizontal (1200×720) em JPG ou WEBP."
                />

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      WhatsApp do anfitrião (com DDI)
                    </label>
                    <input
                      type="tel"
                      value={whatsappNumber}
                      onChange={(e) => setWhatsappNumber(e.target.value)}
                      placeholder="+5548999887766"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-end">
                    <label className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5">
                      <span className="text-sm font-medium text-slate-700">
                        Publicar guia imediatamente
                      </span>
                      <input
                        type="checkbox"
                        checked={isPublished}
                        onChange={(e) => setIsPublished(e.target.checked)}
                        className="h-4 w-4 accent-teal-700"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* TAB: ADDRESS */}
            {activeTab === 'address' && (
              <div className="space-y-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Endereço completo exibido ao hóspede *
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={addressFormatted}
                    onChange={(e) => setAddressFormatted(e.target.value)}
                    placeholder="Rua das Algas, 420 - Casa 02, Jurerê Internacional, Florianópolis - SC"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">Cidade</label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Florianópolis"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">Estado</label>
                    <input
                      type="text"
                      value={stateCode}
                      onChange={(e) => setStateCode(e.target.value)}
                      placeholder="SC"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      Latitude (opcional, precisão Google Maps/Waze)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={lat}
                      onChange={(e) => setLat(e.target.value)}
                      placeholder="-27.4384"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      Longitude (opcional)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={lng}
                      onChange={(e) => setLng(e.target.value)}
                      placeholder="-48.4988"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB: CHECK-IN / CHECK-OUT */}
            {activeTab === 'checkin' && (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      Horário Check-in
                    </label>
                    <input
                      type="text"
                      value={checkInTime}
                      onChange={(e) => setCheckInTime(e.target.value)}
                      placeholder="15:00"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      Horário Check-out
                    </label>
                    <input
                      type="text"
                      value={checkOutTime}
                      onChange={(e) => setCheckOutTime(e.target.value)}
                      placeholder="11:00"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      Tipo de acesso
                    </label>
                    <select
                      value={accessType}
                      onChange={(e) => setAccessType(e.target.value as typeof accessType)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="smartlock">Fechadura eletrônica</option>
                      <option value="lockbox">Cofre de chaves</option>
                      <option value="reception">Portaria / Recepção</option>
                      <option value="in_person">Presencial</option>
                      <option value="other">Outro</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      Código / Senha
                    </label>
                    <input
                      type="text"
                      value={accessCode}
                      onChange={(e) => setAccessCode(e.target.value)}
                      placeholder="4829#"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Instruções gerais de check-in
                  </label>
                  <textarea
                    rows={2}
                    value={checkInInstructions}
                    onChange={(e) => setCheckInInstructions(e.target.value)}
                    placeholder="Explique como acessar o imóvel..."
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Passo a passo do check-in (um passo por linha)
                  </label>
                  <textarea
                    rows={4}
                    value={checkInStepsText}
                    onChange={(e) => setCheckInStepsText(e.target.value)}
                    placeholder={'Estacione na vaga nº 02\nDigite 4829# na fechadura digital'}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>

                <div className="border-t border-slate-100 pt-4">
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Instruções de check-out
                  </label>
                  <input
                    type="text"
                    value={checkOutInstructions}
                    onChange={(e) => setCheckOutInstructions(e.target.value)}
                    placeholder="Basta fechar a porta ao sair..."
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Checklist rápido de saída (um item por linha)
                  </label>
                  <textarea
                    rows={4}
                    value={checkOutChecklistText}
                    onChange={(e) => setCheckOutChecklistText(e.target.value)}
                    placeholder={'Desligar ar-condicionado\nRetirar lixo\nFechar janelas'}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            {/* TAB: WI-FI */}
            {activeTab === 'wifi' && (
              <div className="grid gap-6 md:grid-cols-12">
                <div className="space-y-4 md:col-span-7">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      Nome da rede (SSID)
                    </label>
                    <input
                      type="text"
                      value={wifiSsid}
                      onChange={(e) => setWifiSsid(e.target.value)}
                      placeholder="CasaVistaMar_5G"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-sm font-medium text-slate-700">
                        Senha do Wi-Fi
                      </label>
                      <input
                        type="text"
                        value={wifiPassword}
                        onChange={(e) => setWifiPassword(e.target.value)}
                        placeholder="Jurere2026#Mar"
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-sm font-medium text-slate-700">
                        Segurança
                      </label>
                      <select
                        value={wifiEncryption}
                        onChange={(e) =>
                          setWifiEncryption(e.target.value as 'WPA' | 'WEP' | 'nopass')
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                      >
                        <option value="WPA">WPA / WPA2 / WPA3</option>
                        <option value="WEP">WEP</option>
                        <option value="nopass">Rede aberta (sem senha)</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      Observações (velocidade, repetidor...)
                    </label>
                    <input
                      type="text"
                      value={wifiNotes}
                      onChange={(e) => setWifiNotes(e.target.value)}
                      placeholder="Fibra 600 Mbps com rede Mesh"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>

                <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 p-5 md:col-span-5">
                  <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                    Prévia QR Code Wi-Fi
                  </p>
                  {wifiSsid ? (
                    <QrCodeBox
                      value={buildWifiQrPayload({
                        ssid: wifiSsid,
                        password: wifiPassword,
                        encryption: wifiEncryption,
                      })}
                      size={160}
                      caption={`WIFI:T:${wifiEncryption};S:${wifiSsid};...`}
                    />
                  ) : (
                    <p className="text-center text-xs text-slate-400">
                      Digite o nome da rede (SSID) para visualizar o QR Code instantâneo.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* TAB: RECOMMENDATIONS */}
            {activeTab === 'recommendations' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-600">
                    Indique restaurantes, cafés, mercados, farmácias e passeios com link do Google
                    Maps.
                  </p>
                  <button
                    type="button"
                    onClick={addRecommendation}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                  >
                    <Plus className="h-3.5 w-3.5" /> Adicionar dica
                  </button>
                </div>

                {recommendations.length === 0 && (
                  <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
                    Nenhuma recomendação cadastrada. Clique em &ldquo;Adicionar dica&rdquo;.
                  </div>
                )}

                {recommendations.map((rec, idx) => (
                  <div
                    key={rec.id}
                    className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-500">
                        Recomendação #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeRecommendation(idx)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remover
                      </button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <input
                        type="text"
                        placeholder="Nome do local"
                        value={rec.name}
                        onChange={(e) => updateRecommendation(idx, { name: e.target.value })}
                        className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                      <select
                        value={rec.category}
                        onChange={(e) =>
                          updateRecommendation(idx, {
                            category: e.target.value as LocalRecommendation['category'],
                          })
                        }
                        className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        <option value="restaurant">Restaurante</option>
                        <option value="cafe">Café / Padaria</option>
                        <option value="market">Mercado</option>
                        <option value="pharmacy">Farmácia</option>
                        <option value="tour">Passeio</option>
                        <option value="other">Outro</option>
                      </select>
                      <input
                        type="text"
                        placeholder="Distância (ex.: 5 min a pé)"
                        value={rec.distance ?? ''}
                        onChange={(e) => updateRecommendation(idx, { distance: e.target.value })}
                        className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <input
                      type="text"
                      placeholder="Descrição curta / dica do anfitrião"
                      value={rec.description}
                      onChange={(e) => updateRecommendation(idx, { description: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <input
                      type="url"
                      placeholder="Link do Google Maps (https://maps.google.com/...)"
                      value={rec.googleMapsUrl}
                      onChange={(e) => updateRecommendation(idx, { googleMapsUrl: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <ImageUploadField
                      label="Foto opcional"
                      value={rec.imageUrl ?? ''}
                      onChange={(url) => updateRecommendation(idx, { imageUrl: url })}
                      purpose="recommendation"
                      propertyId={property?._id}
                    />
                  </div>
                ))}
              </div>
            )}

            {/* TAB: HOUSE RULES */}
            {activeTab === 'rules' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-600">
                    Defina permissões e restrições claras para evitar conflitos durante a estadia.
                  </p>
                  <button
                    type="button"
                    onClick={addHouseRule}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                  >
                    <Plus className="h-3.5 w-3.5" /> Adicionar regra
                  </button>
                </div>

                {houseRules.map((rule, idx) => (
                  <div
                    key={rule.id}
                    className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updateHouseRule(idx, { allowed: !rule.allowed })}
                          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                            rule.allowed
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {rule.allowed ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" /> Permitido
                            </>
                          ) : (
                            <>
                              <XCircle className="h-3.5 w-3.5" /> Restrição
                            </>
                          )}
                        </button>
                        <select
                          value={rule.category}
                          onChange={(e) =>
                            updateHouseRule(idx, {
                              category: e.target.value as HouseRule['category'],
                            })
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                        >
                          <option value="quiet_hours">Silêncio</option>
                          <option value="pets">Pets</option>
                          <option value="smoking">Fumar</option>
                          <option value="trash">Lixo</option>
                          <option value="parking">Estacionamento</option>
                          <option value="guests">Visitas</option>
                          <option value="general">Geral</option>
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeHouseRule(idx)}
                        className="text-xs font-semibold text-rose-600 hover:underline"
                      >
                        Remover
                      </button>
                    </div>

                    <input
                      type="text"
                      placeholder="Título da regra (ex.: Horário de silêncio das 22h às 08h)"
                      value={rule.title}
                      onChange={(e) => updateHouseRule(idx, { title: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Detalhes opcionais"
                      value={rule.description ?? ''}
                      onChange={(e) => updateHouseRule(idx, { description: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer actions */}
          <div className="flex items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4 dark:border-slate-800 dark:bg-slate-950/60">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-teal-800 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {isEditing ? 'Salvar alterações' : 'Criar imóvel'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

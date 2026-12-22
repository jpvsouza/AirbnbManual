import { PropertyAddress, PropertyCoordinates, WifiInfo } from '../types';

function escapeWifiField(val: string): string {
  return val.replace(/([\\;,:"])/g, '\\$1');
}

/**
 * Generates standard Wi-Fi QR payload: WIFI:T:WPA;S:<SSID>;P:<PASSWORD>;;
 */
export function buildWifiQrPayload(wifi: WifiInfo): string {
  const encryption = wifi.encryption || 'WPA';
  const ssid = escapeWifiField(wifi.ssid || '');
  const password = escapeWifiField(wifi.password || '');
  if (encryption === 'nopass') {
    return `WIFI:T:nopass;S:${ssid};;`;
  }
  return `WIFI:T:${encryption};S:${ssid};P:${password};;`;
}

export function buildGoogleMapsLink(
  address: PropertyAddress,
  coordinates?: PropertyCoordinates
): string {
  if (coordinates?.lat !== undefined && coordinates?.lng !== undefined) {
    return `https://www.google.com/maps/search/?api=1&query=${coordinates.lat},${coordinates.lng}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.formatted)}`;
}

export function buildWazeLink(
  address: PropertyAddress,
  coordinates?: PropertyCoordinates
): string {
  if (coordinates?.lat !== undefined && coordinates?.lng !== undefined) {
    return `https://waze.com/ul?ll=${coordinates.lat},${coordinates.lng}&navigate=yes`;
  }
  return `https://waze.com/ul?q=${encodeURIComponent(address.formatted)}&navigate=yes`;
}

export function buildWhatsappLink(phone: string, propertyTitle: string): string {
  const digits = phone.replace(/\D/g, '');
  const message = `Olá! Sou hóspede do imóvel "${propertyTitle}" e gostaria de falar com você.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, idx);
  return `${value.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function formatCurrencyBrl(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(value);
}

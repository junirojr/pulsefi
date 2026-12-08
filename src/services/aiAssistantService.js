import { STORAGE_KEYS } from '../domain/constants';
import {
  readStorageJSON,
  removeStorageKey,
  writeStorageJSON,
} from './storageService';

const MAX_CACHE_ENTRIES = 300;

export function loadAiConsent() {
  const saved = readStorageJSON(STORAGE_KEYS.AI_CONSENT, null);
  return Boolean(saved && saved.accepted === true);
}

export function saveAiConsent(accepted) {
  if (!accepted) {
    removeStorageKey(STORAGE_KEYS.AI_CONSENT);
    return;
  }
  writeStorageJSON(STORAGE_KEYS.AI_CONSENT, {
    accepted: true,
    acceptedAt: new Date().toISOString(),
  });
}

export function loadAiCategoryCache() {
  const saved = readStorageJSON(STORAGE_KEYS.AI_CATEGORY_CACHE, {});
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {};
  return saved;
}

export function saveAiCategoryCache(cacheMap) {
  if (!cacheMap || typeof cacheMap !== 'object' || Array.isArray(cacheMap)) {
    return {};
  }
  const entries = Object.entries(cacheMap).slice(-MAX_CACHE_ENTRIES);
  const trimmed = Object.fromEntries(entries);
  writeStorageJSON(STORAGE_KEYS.AI_CATEGORY_CACHE, trimmed);
  return trimmed;
}

export function canUseCloudAi(session, cloudConfig) {
  if (!session || session.provider !== 'supabase') return false;
  if (!session.token) return false;
  if (!cloudConfig || !cloudConfig.supabaseUrl || !cloudConfig.supabaseAnonKey) {
    return false;
  }
  return true;
}

/**
 * Compresses a receipt image in the browser before upload to reduce token/bandwidth cost.
 */
export async function compressReceiptImageToBase64(
  file,
  maxDimension = 1024,
  quality = 0.72
) {
  if (!file) {
    throw new Error('Selecione uma imagem de recibo.');
  }

  const dataUrl = await readFileAsDataUrl(file);
  const image = await loadImageElement(dataUrl);
  const { width, height } = resolveScaledDimensions(
    image.naturalWidth || image.width,
    image.naturalHeight || image.height,
    maxDimension
  );

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Não foi possível preparar a imagem no navegador.');
  }

  context.drawImage(image, 0, 0, width, height);
  const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
  const base64 = compressedDataUrl.split(',')[1] || '';
  if (!base64) {
    throw new Error('Falha ao converter imagem do recibo.');
  }

  return {
    base64,
    mimeType: 'image/jpeg',
    previewUrl: compressedDataUrl,
  };
}

/**
 * Calls the authenticated Supabase Edge Function proxy for AI actions.
 */
export async function invokeAiAssistant({
  action,
  payload = {},
  session,
  cloudConfig,
}) {
  if (!canUseCloudAi(session, cloudConfig)) {
    throw new Error('Conecte sua conta Supabase para usar o Assistente IA.');
  }

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const endpoint = `${baseUrl}/functions/v1/ai-assistant`;

  let response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cloudConfig.supabaseAnonKey,
        Authorization: `Bearer ${session.token}`,
      },
      body: JSON.stringify({ action, payload }),
    });
  } catch {
    throw new Error('Sem conexão com o servidor de IA. Tente novamente.');
  }

  const responseBody = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(resolveAiErrorMessage(response.status, responseBody));
  }

  return responseBody;
}

function resolveAiErrorMessage(status, responseBody) {
  if (responseBody && responseBody.message) {
    return String(responseBody.message);
  }
  if (status === 401) {
    return 'Sua sessão expirou. Entre novamente na conta para usar a IA.';
  }
  if (status === 429) {
    return 'Você atingiu o limite mensal de uso da IA neste mês.';
  }
  if (status === 503) {
    return 'Assistente de IA ainda não configurado no servidor.';
  }
  return `Erro no Assistente IA (${status}).`;
}

function resolveScaledDimensions(sourceWidth, sourceHeight, maxDimension) {
  const safeWidth = Math.max(1, sourceWidth || maxDimension);
  const safeHeight = Math.max(1, sourceHeight || maxDimension);
  const largest = Math.max(safeWidth, safeHeight);
  if (largest <= maxDimension) {
    return { width: safeWidth, height: safeHeight };
  }
  const scale = maxDimension / largest;
  return {
    width: Math.round(safeWidth * scale),
    height: Math.round(safeHeight * scale),
  };
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Erro ao ler arquivo de imagem.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Arquivo não é uma imagem válida.'));
    img.src = src;
  });
}

function trimTrailingSlashes(url) {
  return String(url || '').replace(/\/+$/, '');
}

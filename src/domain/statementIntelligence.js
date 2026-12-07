import { POPULAR_SERVICES } from './serviceCatalog';
import { parseMonthKey } from './monthlyCashflow';

/**
 * Pure domain intelligence for bank/card statement analysis:
 * - Cleans noisy Brazilian bank descriptions (OFX/PDF/CSV) into human-readable names
 * - Recognizes known subscriptions from POPULAR_SERVICES + Brazilian merchant aliases
 * - Suggests 1-click subscription creation and batch standardization in Extrato
 */

const MERCHANT_ALIAS_RULES = [
  {
    patterns: ['netflix'],
    canonicalName: 'Netflix',
    category: 'Streaming',
    isSubscription: true,
    manageUrl: 'https://www.netflix.com/youraccount',
  },
  {
    patterns: ['spotify'],
    canonicalName: 'Spotify Premium',
    category: 'Streaming',
    isSubscription: true,
    manageUrl: 'https://www.spotify.com/account/overview/',
  },
  {
    patterns: ['openai', 'chatgpt'],
    canonicalName: 'ChatGPT Plus',
    category: 'Software & Nuvem',
    isSubscription: true,
    manageUrl: 'https://chatgpt.com/#settings/Subscription',
  },
  {
    patterns: ['anthropic', 'claude.ai', 'claude pro'],
    canonicalName: 'Claude Pro',
    category: 'Software & Nuvem',
    isSubscription: true,
    manageUrl: 'https://claude.ai/settings/billing',
  },
  {
    patterns: ['youtube', 'google *youtube'],
    canonicalName: 'YouTube Premium',
    category: 'Streaming',
    isSubscription: true,
    manageUrl: 'https://www.youtube.com/paid_memberships',
  },
  {
    patterns: ['amazon prime', 'amazonprime', 'prime video', 'amzn digital'],
    canonicalName: 'Amazon Prime',
    category: 'Streaming',
    isSubscription: true,
    manageUrl: 'https://www.amazon.com.br/mc',
  },
  {
    patterns: ['disney+', 'disney plus', 'disneyplus'],
    canonicalName: 'Disney+',
    category: 'Streaming',
    isSubscription: true,
    manageUrl: 'https://www.disneyplus.com/account',
  },
  {
    patterns: ['hbo max', 'hbomax', 'warnermedia', 'max.com'],
    canonicalName: 'Max',
    category: 'Streaming',
    isSubscription: true,
    manageUrl: 'https://www.max.com/settings/subscription',
  },
  {
    patterns: ['globoplay'],
    canonicalName: 'Globoplay',
    category: 'Streaming',
    isSubscription: true,
    manageUrl: 'https://minhaconta.globo.com/',
  },
  {
    patterns: ['apple.com/bill', 'icloud'],
    canonicalName: 'Apple / iCloud+',
    category: 'Software & Nuvem',
    isSubscription: true,
    manageUrl: 'https://apps.apple.com/account/subscriptions',
  },
  {
    patterns: ['google one', 'google *google one', 'google storage'],
    canonicalName: 'Google One',
    category: 'Software & Nuvem',
    isSubscription: true,
    manageUrl: 'https://one.google.com/settings',
  },
  {
    patterns: ['microsoft*365', 'microsoft 365', 'office 365'],
    canonicalName: 'Microsoft 365',
    category: 'Software & Nuvem',
    isSubscription: true,
    manageUrl: 'https://account.microsoft.com/services/',
  },
  {
    patterns: ['adobe'],
    canonicalName: 'Adobe Creative Cloud',
    category: 'Software & Nuvem',
    isSubscription: true,
    manageUrl: 'https://account.adobe.com/plans',
  },
  {
    patterns: ['github'],
    canonicalName: 'GitHub Copilot / Pro',
    category: 'Software & Nuvem',
    isSubscription: true,
    manageUrl: 'https://github.com/settings/billing',
  },
  {
    patterns: ['notion'],
    canonicalName: 'Notion',
    category: 'Software & Nuvem',
    isSubscription: true,
    manageUrl: 'https://www.notion.so/',
  },
  {
    patterns: ['canva'],
    canonicalName: 'Canva Pro',
    category: 'Software & Nuvem',
    isSubscription: true,
    manageUrl: 'https://www.canva.com/settings/billing-and-teams',
  },
  {
    patterns: ['wellhub', 'gympass'],
    canonicalName: 'Wellhub (Gympass)',
    category: 'Saúde & Fitness',
    isSubscription: true,
    manageUrl: 'https://wellhub.com/',
  },
  {
    patterns: ['smartfit', 'smart fit'],
    canonicalName: 'Smart Fit',
    category: 'Saúde & Fitness',
    isSubscription: true,
    manageUrl: 'https://www.smartfit.com.br/',
  },
  {
    patterns: ['totalpass'],
    canonicalName: 'TotalPass',
    category: 'Saúde & Fitness',
    isSubscription: true,
    manageUrl: 'https://totalpass.com/',
  },
  {
    patterns: ['ifood club', 'clube ifood'],
    canonicalName: 'iFood Club',
    category: 'Alimentação',
    isSubscription: true,
    manageUrl: '',
  },
  {
    patterns: ['uber one', 'uber pass'],
    canonicalName: 'Uber One',
    category: 'Transporte',
    isSubscription: true,
    manageUrl: '',
  },
  {
    patterns: ['meli+', 'meli mais'],
    canonicalName: 'Meli+',
    category: 'Streaming',
    isSubscription: true,
    manageUrl: 'https://www.mercadolivre.com.br/assinaturas',
  },
  {
    patterns: ['xbox game pass', 'playstation', 'psn'],
    canonicalName: 'Assinatura Games',
    category: 'Streaming',
    isSubscription: true,
    manageUrl: '',
  },
  {
    patterns: ['uber *trip', 'uber trip', 'uber do brasil', '99app', '99 *'],
    canonicalName: 'Uber / 99',
    category: 'Transporte',
    isSubscription: false,
    manageUrl: '',
  },
  {
    patterns: ['ifd*', 'ifood'],
    canonicalName: 'iFood',
    category: 'Alimentação',
    isSubscription: false,
    manageUrl: '',
  },
  {
    patterns: [
      'drogasil',
      'droga raia',
      'drogaraia',
      'pague menos',
      'drogaria',
      'farmacia',
      'ultrafarma',
      'panvel',
      'clinica',
      'hospital',
      'laboratorio',
      'fleury',
      'lavoisier',
      'delboni',
      'dasa',
      'dentista',
      'odonto',
      'psicolog',
      'academia',
      'crossfit',
      'bluefit',
    ],
    canonicalName: '',
    category: 'Saúde & Fitness',
    isSubscription: false,
    manageUrl: '',
  },
  {
    patterns: [
      'supermercado',
      'mercadinho',
      'minimercado',
      'mini mercado',
      'hortifruti',
      'sacolao',
      'acougue',
      'pao de acucar',
      'carrefour',
      'assai',
      'atacadao',
      'extra mercado',
      'oba hortifruti',
      'hirota',
      'sonda',
      'st marche',
      'oxxo',
      'swift',
    ],
    canonicalName: '',
    category: 'Mercado',
    isSubscription: false,
    manageUrl: '',
  },
  {
    patterns: [
      'padaria',
      'panificadora',
      'restaurante',
      'lanchonete',
      'hamburgueria',
      'pizzaria',
      'churrascaria',
      'cafeteria',
      'cookie',
      'bakery',
      'sorveteria',
      'acai',
      'mcdonald',
      'burger king',
      'subway',
      'starbucks',
      'outback',
      'habibs',
      'sushi',
      'temakeria',
      'doceria',
      'confeitaria',
      'boteco',
    ],
    canonicalName: '',
    category: 'Alimentação',
    isSubscription: false,
    manageUrl: '',
  },
  {
    patterns: [
      'auto posto',
      'autoposto',
      'posto ',
      'combustivel',
      'gasolina',
      'shell',
      'ipiranga',
      'petrobras',
      'br mania',
      'estacionamento',
      'estapar',
      'pare bem',
      'sem parar',
      'conectcar',
      'connect car',
      'connectcar',
      'zul+',
      'zul +',
      'zul digital',
      'zul ',
      'veloe',
      'pedagio',
      'bilhete unico',
      'compra meio de transporte',
      'top sp',
      'tarfa',
      'cptm',
      'latam',
      'azul linhas',
      'buser',
      'clickbus',
    ],
    canonicalName: '',
    category: 'Transporte',
    isSubscription: false,
    manageUrl: '',
  },
  {
    patterns: [
      'enel',
      'eletropaulo',
      'cpfl',
      'cemig',
      'copel',
      'sabesp',
      'sanepar',
      'cedae',
      'comgas',
      'naturgy',
      'ultragaz',
      'claro',
      'vivo',
      'tim ',
      'oi fibra',
      'quinto andar',
      'quintoandar',
      'aluguel',
      'condominio',
      'iptu',
      'leroy merlin',
      'telhanorte',
      'sodimac',
    ],
    canonicalName: '',
    category: 'Moradia',
    isSubscription: false,
    manageUrl: '',
  },
  {
    patterns: [
      'faculdade',
      'universidade',
      'fmu',
      'unip',
      'anhanguera',
      'estacio',
      'fiap',
      'alura',
      'udemy',
      'coursera',
      'rocketseat',
      'escola',
      'colegio',
      'wizard',
      'fisk',
      'cultura inglesa',
      'livraria',
    ],
    canonicalName: '',
    category: 'Educação',
    isSubscription: false,
    manageUrl: '',
  },
  {
    patterns: [
      'cinema',
      'cinemark',
      'kinoplex',
      'ingresso.com',
      'sympla',
      'eventim',
      'ticketmaster',
      'teatro',
      'steam',
      'epic games',
      'nintendo',
      'boliche',
    ],
    canonicalName: '',
    category: 'Lazer',
    isSubscription: false,
    manageUrl: '',
  },
  {
    patterns: ['pagamento de fatura', 'pagamento fatura', 'pag fatura'],
    canonicalName: 'Pagamento de Fatura',
    category: 'Cartão de Crédito',
    isSubscription: false,
    manageUrl: '',
  },
  {
    patterns: [
      'tesouro direto',
      'resgate cdb',
      'resgate rdb',
      'resgate cripto',
      'aplicacao cdb',
      'aplicacao rdb',
      'aplicacao financeira',
      'aplicacao no rdb',
      'rdb',
      'cdb',
      'lci ',
      'lca ',
      'xp investimentos',
      'nuinvest',
      'inter invest',
      'btg pactual',
      'corretora rico',
      'mercado bitcoin',
      'binance',
      'caixinha',
      'cripto',
      'investimento',
    ],
    canonicalName: '',
    category: 'Investimentos',
    isSubscription: false,
    manageUrl: '',
  },
  {
    patterns: [
      'salario',
      'folha de pagamento',
      'adiantamento salarial',
      'rendimento',
      'dividendos',
      'proventos',
    ],
    canonicalName: '',
    category: 'Renda',
    isSubscription: false,
    manageUrl: '',
  },
];

const LOWERCASE_CONNECTORS = new Set([
  'de',
  'da',
  'do',
  'das',
  'dos',
  'e',
  'em',
  'na',
  'no',
  'para',
  'por',
  'com',
]);

/**
 * Matches a raw bank description against known subscription & merchant aliases.
 */
export function recognizeMerchantOrSubscription(rawDescription) {
  const folded = normalizeFoldedText(rawDescription);
  if (!folded) return null;

  for (const rule of MERCHANT_ALIAS_RULES) {
    const matched = rule.patterns.some((token) =>
      folded.includes(normalizeFoldedText(token))
    );
    if (!matched) continue;

    return {
      canonicalName: rule.canonicalName || cleanBankDescription(rawDescription),
      category: rule.category,
      isSubscription: rule.isSubscription,
      manageUrl: rule.manageUrl || '',
    };
  }

  for (const service of POPULAR_SERVICES) {
    const serviceToken = normalizeFoldedText(service.name);
    if (serviceToken.length >= 4 && folded.includes(serviceToken)) {
      return {
        canonicalName: service.name,
        category: service.category,
        isSubscription: true,
        manageUrl: service.manageUrl || '',
      };
    }
  }

  return null;
}

/**
 * Cleans noisy OFX/PDF/CSV bank descriptions into readable, standardized names.
 */
export function cleanBankDescription(rawDescription) {
  const original = String(rawDescription || '').trim();
  if (!original) return '';

  // 1. Pix patterns: Pix enviado: "Cp :10573521-Conrado Pereira Ribeiro" or already-cleaned "Pix Recebido — ..."
  const pixMatch = original.match(
    /pix\s+(enviado|recebido|transf(?:erencia)?)\s*[\s:–—-]*\s*"?(?:cp\s*:\s*\d+\s*[-–—]\s*)?([^"]+)"?/i
  );
  if (pixMatch) {
    const directionWord = pixMatch[1].toLowerCase();
    const rawCounterparty = String(pixMatch[2] || '')
      .replace(/^[\s:–—-]+|[\s:–—-]+$/g, '')
      .trim();
    const counterparty = formatCleanTitle(rawCounterparty);
    if (counterparty) {
      if (directionWord.startsWith('receb')) {
        return `Pix Recebido — ${counterparty}`;
      }
      return `Pix — ${counterparty}`;
    }
  }

  // 2. OFX combined "Merchant — Compra no debito: ..." or "Pagamento Fatura - NAME — Pagamento efetuado: ..."
  let cleaned = original
    .replace(/\s*[—–-]\s*(compra\s+no\s+d[eé]bito|compra\s+no\s+cr[eé]dito|compra\s+com\s+cart[aã]o|pagamento\s+efetuado|d[eé]bito\s+autom[aá]tico)\s*:.*$/i, '')
    .replace(/^(compra\s+no\s+d[eé]bito|compra\s+no\s+cr[eé]dito|compra\s+com\s+cart[aã]o|compra\s+meio\s+de\s+transporte|pagamento\s+de\s+boleto|pagamento\s+efetuado|transfer[eê]ncia\s+enviada\s+pelo\s+pix)\s*[:-]\s*/i, '')
    .replace(/^"No\s+estabelecimento\s+/i, '')
    .replace(/^ifd\*/i, 'iFood — ')
    .replace(/\bparc(?:ela)?\.?\s*\d{1,2}\/\d{1,2}\b/gi, '')
    .replace(/\s+\*\d{4}\b/g, '')
    .replace(/\b(?:santo\s+)?(sao\s+paulo|santo\s+andre|asanto\s+andre|rio\s+de\s+janeiro|belo\s+horizonte|curitiba|campinas|guarulhos|osasco|barueri|brasilia)\s*(sp|rj|mg|pr|df)?\s*(bra|br)?\s*$/i, '')
    .replace(/\s+(bra|br|sp|rj|mg)\s*$/i, '')
    .replace(/^["'\s]+|["'\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return original.slice(0, 120);

  // Strip personal full name after "Pagamento Fatura - ..."
  const billPaymentMatch = cleaned.match(/^(pagamento\s+fatura)\s*-\s*.+$/i);
  if (billPaymentMatch) {
    return 'Pagamento de Fatura';
  }

  return formatCleanTitle(cleaned).slice(0, 120);
}

/**
 * Produces both a clean name and a suggested category for a raw transaction description.
 */
export function enrichStatementDescription(rawDescription, currentCategory = 'Outros') {
  const recognized = recognizeMerchantOrSubscription(rawDescription);
  if (recognized) {
    const nextCategory = resolveEnrichedCategory(currentCategory, recognized.category);
    return {
      cleanDescription: recognized.canonicalName,
      suggestedCategory: nextCategory,
      isKnownSubscription: recognized.isSubscription,
      manageUrl: recognized.manageUrl,
    };
  }

  return {
    cleanDescription: cleanBankDescription(rawDescription),
    suggestedCategory: currentCategory || 'Outros',
    isKnownSubscription: false,
    manageUrl: '',
  };
}

/**
 * Detects known subscriptions present in Extrato that are not yet registered in Subscriptions,
 * and finds transactions with noisy raw bank names that can be standardized in 1 click.
 */
export function analyzeStatementIntelligence({
  transactions = [],
  subscriptions = [],
  dismissedIds = [],
  selectedMonth,
}) {
  if (!Array.isArray(transactions) || transactions.length === 0) {
    return {
      detectedSubscriptions: [],
      renameSuggestions: [],
    };
  }

  const dismissedSet = buildSet(dismissedIds);
  const existingSubNames = new Set(
    resolveArray(subscriptions).map((sub) => normalizeFoldedText(sub?.name))
  );

  const subByCanonical = new Map();
  const renameSuggestions = [];

  for (const tx of transactions) {
    if (!tx || !tx.description) continue;

    const enriched = enrichStatementDescription(tx.description, tx.category);
    const hasNameChange =
      Boolean(enriched.cleanDescription) &&
      enriched.cleanDescription !== String(tx.description).trim();
    const hasCategoryUpgrade =
      (!tx.category || tx.category === 'Outros') &&
      enriched.suggestedCategory !== 'Outros';

    if (hasNameChange || hasCategoryUpgrade) {
      renameSuggestions.push({
        id: tx.id,
        originalDescription: tx.description,
        cleanDescription: enriched.cleanDescription,
        currentCategory: tx.category || 'Outros',
        suggestedCategory: enriched.suggestedCategory,
      });
    }

    if (tx.type !== 'expense' || !enriched.isKnownSubscription) continue;

    const canonicalKey = normalizeFoldedText(enriched.cleanDescription);
    if (!canonicalKey || existingSubNames.has(canonicalKey)) continue;

    const suggestionId = `sub_${canonicalKey}`;
    if (dismissedSet.has(suggestionId)) continue;

    const existing = subByCanonical.get(canonicalKey);
    if (!existing) {
      subByCanonical.set(canonicalKey, {
        id: suggestionId,
        name: enriched.cleanDescription,
        category: enriched.suggestedCategory,
        manageUrl: enriched.manageUrl,
        amount: Number(tx.amount || 0),
        lastOccurredDate: tx.occurredDate,
        occurrencesCount: 1,
        dueDate: buildDueDateInMonth(selectedMonth, tx.occurredDate),
        accountName: tx.accountName || 'Cartão de Crédito',
      });
      continue;
    }

    existing.occurrencesCount += 1;
    if (String(tx.occurredDate) > String(existing.lastOccurredDate)) {
      existing.lastOccurredDate = tx.occurredDate;
      existing.amount = Number(tx.amount || existing.amount);
      existing.dueDate = buildDueDateInMonth(selectedMonth, tx.occurredDate);
    }
  }

  const detectedSubscriptions = Array.from(subByCanonical.values()).sort((a, b) =>
    a.name.localeCompare(b.name, 'pt-BR')
  );

  return {
    detectedSubscriptions,
    renameSuggestions,
  };
}

function resolveEnrichedCategory(currentCategory, recognizedCategory) {
  if (currentCategory && currentCategory !== 'Outros') return currentCategory;
  return recognizedCategory || 'Outros';
}

function formatCleanTitle(rawText) {
  const trimmed = String(rawText || '').replace(/\s+/g, ' ').trim();
  if (!trimmed) return '';

  const lettersOnly = trimmed.replace(/[^A-Za-zÀ-ÿ]/g, '');
  const isAllUpper =
    lettersOnly.length >= 3 && lettersOnly === lettersOnly.toUpperCase();
  if (!isAllUpper) return trimmed;

  const words = trimmed.toLowerCase().split(' ');
  return words
    .map((word, index) => {
      if (!word) return '';
      if (index > 0 && LOWERCASE_CONNECTORS.has(word)) return word;
      return `${word[0].toUpperCase()}${word.slice(1)}`;
    })
    .join(' ');
}

function normalizeFoldedText(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

function buildDueDateInMonth(selectedMonth, referenceIsoDate) {
  const [year, month] = parseMonthKey(selectedMonth);
  const rawDay = Number(String(referenceIsoDate || '').slice(8, 10)) || 10;
  const maxDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const clampedDay = Math.min(Math.max(1, rawDay), maxDay);
  return `${year}-${String(month).padStart(2, '0')}-${String(
    clampedDay
  ).padStart(2, '0')}`;
}

function buildSet(items) {
  if (items instanceof Set) return items;
  if (Array.isArray(items)) return new Set(items);
  return new Set();
}

function resolveArray(value) {
  if (Array.isArray(value)) return value;
  return [];
}

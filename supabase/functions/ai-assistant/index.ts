import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const DEFAULT_MONTHLY_LIMIT = 30;
const MAX_QUESTION_CHARS = 500;
const MAX_BATCH_DESCRIPTIONS = 40;
const MAX_IMAGE_BASE64_CHARS = 2_800_000;
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
    },
  });
}

function getCurrentMonthKey() {
  return new Date().toISOString().slice(0, 7);
}

function parsePositiveInt(rawValue, fallbackValue) {
  const parsed = Number.parseInt(String(rawValue || ''), 10);
  if (!Number.isFinite(parsed) || parsed < 1) return fallbackValue;
  return parsed;
}

async function callGemini({
  apiKey,
  model,
  systemInstruction,
  parts,
  responseMimeType,
  responseSchema,
  maxOutputTokens,
}) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const generationConfig = {
    temperature: 0.2,
    maxOutputTokens,
  };
  if (responseMimeType) {
    generationConfig.responseMimeType = responseMimeType;
  }
  if (responseSchema) {
    generationConfig.responseSchema = responseSchema;
  }

  const requestBody = {
    systemInstruction: {
      parts: [{ text: systemInstruction }],
    },
    contents: [
      {
        role: 'user',
        parts,
      },
    ],
    generationConfig,
  };

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(requestBody),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`Gemini API error (${response.status}): ${errorText.slice(0, 200)}`);
  }

  const payload = await response.json();
  const candidateText = payload?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  if (!candidateText) {
    throw new Error('Gemini API returned empty response.');
  }
  return candidateText;
}

function parseJsonSafely(rawText) {
  const cleaned = String(rawText || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned);
}

async function handleChatAction({ apiKey, model, payload }) {
  const question = String(payload?.question || '').trim().slice(0, MAX_QUESTION_CHARS);
  if (!question) {
    return { errorStatus: 400, errorBody: { error: 'INVALID_INPUT', message: 'Pergunta vazia.' } };
  }

  const contextJson = JSON.stringify(payload?.context || {}).slice(0, 4000);
  const systemInstruction =
    'Você é o assistente financeiro do app PulseFi. Responda em português brasileiro (PT-BR), de forma clara, objetiva e prática, com no máximo 180 palavras. Use EXCLUSIVAMENTE os números fornecidos no resumo JSON do usuário. Nunca invente valores, não dê aconselhamento de compra de ativos específicos e aponte ações concretas dentro do PulseFi quando fizer sentido.';

  const answer = await callGemini({
    apiKey,
    model,
    systemInstruction,
    parts: [
      {
        text: `Resumo financeiro do usuário (JSON):\n${contextJson}\n\nPergunta: ${question}`,
      },
    ],
    maxOutputTokens: 512,
  });

  return { data: { answer } };
}

async function handleCategorizeBatchAction({ apiKey, model, payload }) {
  const rawDescriptions = Array.isArray(payload?.descriptions) ? payload.descriptions : [];
  const descriptions = rawDescriptions
    .map((item) => String(item || '').trim().slice(0, 120))
    .filter(Boolean)
    .slice(0, MAX_BATCH_DESCRIPTIONS);

  if (descriptions.length === 0) {
    return { errorStatus: 400, errorBody: { error: 'INVALID_INPUT', message: 'Nenhuma descrição informada.' } };
  }

  const categories = Array.isArray(payload?.categories)
    ? payload.categories.map((cat) => String(cat || '').trim()).filter(Boolean).slice(0, 40)
    : [];

  if (categories.length === 0) {
    return { errorStatus: 400, errorBody: { error: 'INVALID_INPUT', message: 'Lista de categorias inválida.' } };
  }

  const systemInstruction =
    'Classifique cada descrição de lançamento financeiro brasileiro em UMA categoria exata da lista fornecida. Retorne JSON válido no formato {"mappings":[{"description":"...","category":"...","suggestedPattern":"..."}]}. Use "suggestedPattern" com a palavra-chave curta do estabelecimento em minúsculas (ex: "ifood", "uber", "drogasil") para regra futura.';

  const rawJson = await callGemini({
    apiKey,
    model,
    systemInstruction,
    parts: [
      {
        text: `Categorias permitidas: ${JSON.stringify(categories)}\nDescrições: ${JSON.stringify(descriptions)}`,
      },
    ],
    responseMimeType: 'application/json',
    responseSchema: {
      type: 'OBJECT',
      properties: {
        mappings: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              description: { type: 'STRING' },
              category: { type: 'STRING' },
              suggestedPattern: { type: 'STRING' },
            },
            required: ['description', 'category', 'suggestedPattern'],
          },
        },
      },
      required: ['mappings'],
    },
    maxOutputTokens: 4096,
  });

  const parsed = parseJsonSafely(rawJson);
  const mappings = Array.isArray(parsed?.mappings) ? parsed.mappings : [];
  return { data: { mappings } };
}

async function handleParseReceiptAction({ apiKey, model, payload }) {
  const imageBase64 = String(payload?.imageBase64 || '').trim();
  const mimeType = String(payload?.mimeType || 'image/jpeg').trim();

  if (!imageBase64 || imageBase64.length > MAX_IMAGE_BASE64_CHARS) {
    return { errorStatus: 400, errorBody: { error: 'INVALID_IMAGE', message: 'Imagem ausente ou muito grande (máx 2MB).' } };
  }
  if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
    return { errorStatus: 400, errorBody: { error: 'INVALID_IMAGE_TYPE', message: 'Formato de imagem não suportado.' } };
  }

  const categories = Array.isArray(payload?.categories)
    ? payload.categories.map((cat) => String(cat || '').trim()).filter(Boolean).slice(0, 40)
    : ['Alimentação', 'Mercado', 'Transporte', 'Moradia', 'Saúde & Fitness', 'Educação', 'Lazer', 'Outros'];

  const systemInstruction =
    'Extraia os dados de um recibo, nota fiscal ou comprovante brasileiro. Retorne JSON válido no formato {"type":"expense","description":"nome curto do local ou compra","amount":0.00,"occurredDate":"YYYY-MM-DD","category":"uma categoria da lista"}. Se a data não estiver legível, retorne string vazia em occurredDate.';

  const rawJson = await callGemini({
    apiKey,
    model,
    systemInstruction,
    parts: [
      {
        text: `Categorias permitidas: ${JSON.stringify(categories)}`,
      },
      {
        inlineData: {
          mimeType,
          data: imageBase64,
        },
      },
    ],
    responseMimeType: 'application/json',
    maxOutputTokens: 384,
  });

  const parsed = parseJsonSafely(rawJson);
  return { data: { receipt: parsed } };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'METHOD_NOT_ALLOWED', message: 'Use POST.' }, 405);
  }

  const authHeader = req.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return jsonResponse({ error: 'UNAUTHORIZED', message: 'Faça login na nuvem para usar a IA.' }, 401);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
  if (!supabaseUrl || !supabaseAnonKey) {
    return jsonResponse({ error: 'SERVER_MISCONFIGURED', message: 'Configuração Supabase ausente.' }, 500);
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData?.user) {
    return jsonResponse({ error: 'UNAUTHORIZED', message: 'Sessão inválida ou expirada.' }, 401);
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'INVALID_JSON', message: 'Corpo JSON inválido.' }, 400);
  }

  const action = String(body?.action || '').trim();
  const payload = body?.payload || {};
  const monthKey = getCurrentMonthKey();
  const monthlyLimit = parsePositiveInt(Deno.env.get('AI_MONTHLY_LIMIT'), DEFAULT_MONTHLY_LIMIT);

  if (action === 'quota') {
    const { data: quotaData, error: quotaError } = await supabase.rpc('get_ai_quota', {
      p_month_key: monthKey,
      p_limit: monthlyLimit,
    });
    if (quotaError) {
      return jsonResponse({ error: 'QUOTA_ERROR', message: quotaError.message }, 500);
    }
    return jsonResponse({ ok: true, quota: quotaData });
  }

  const geminiApiKey = Deno.env.get('GEMINI_API_KEY') || '';
  if (!geminiApiKey) {
    return jsonResponse(
      {
        error: 'AI_NOT_CONFIGURED',
        message: 'Assistente de IA ainda não configurado no servidor (GEMINI_API_KEY ausente).',
      },
      503
    );
  }

  const supportedActions = new Set(['chat', 'categorize_batch', 'parse_receipt']);
  if (!supportedActions.has(action)) {
    return jsonResponse({ error: 'UNKNOWN_ACTION', message: 'Ação de IA desconhecida.' }, 400);
  }

  const { data: quotaResult, error: consumeError } = await supabase.rpc('consume_ai_quota', {
    p_month_key: monthKey,
    p_limit: monthlyLimit,
    p_cost: 1,
  });

  if (consumeError) {
    return jsonResponse({ error: 'QUOTA_ERROR', message: consumeError.message }, 500);
  }

  if (!quotaResult?.allowed) {
    return jsonResponse(
      {
        error: 'QUOTA_EXCEEDED',
        message: 'Limite mensal de uso de IA atingido.',
        quota: quotaResult,
      },
      429
    );
  }

  const model = Deno.env.get('AI_MODEL') || DEFAULT_MODEL;

  try {
    let result;
    if (action === 'chat') {
      result = await handleChatAction({ apiKey: geminiApiKey, model, payload });
    } else if (action === 'categorize_batch') {
      result = await handleCategorizeBatchAction({ apiKey: geminiApiKey, model, payload });
    } else {
      result = await handleParseReceiptAction({ apiKey: geminiApiKey, model, payload });
    }

    if (result.errorStatus) {
      return jsonResponse(result.errorBody, result.errorStatus);
    }

    return jsonResponse({
      ok: true,
      data: result.data,
      quota: quotaResult,
    });
  } catch (err) {
    return jsonResponse(
      {
        error: 'AI_UPSTREAM_ERROR',
        message: err instanceof Error ? err.message : 'Falha ao consultar o provedor de IA.',
        quota: quotaResult,
      },
      502
    );
  }
});

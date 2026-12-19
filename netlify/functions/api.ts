import crypto from 'node:crypto';
import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';

// Netlify Functions v2 Web Standard handler covering all /api/saas/* endpoints
const SAAS_DB_PATH = path.resolve('/tmp', '.raon-saas-db.json');

const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

interface ServerSaaSAgency {
  id: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  agencyName: string;
  documentType: 'CNPJ' | 'CPF';
  documentNumber: string;
  contactEmail: string;
  contactPhone: string;
  city: string;
  state: string;
  address?: string;
  addressNumber?: string;
  hasCompletedOnboarding: boolean;
  subscriptionStatus: 'active' | 'pending_payment' | 'suspended';
  planId: string;
  planName: string;
  planAmount: number;
  paymentMethod: string;
  mercadoPagoPaymentId?: string;
  paidAt?: string;
  accessExpiresAt?: string;
  isCourtesyAccess?: boolean;
  graceDaysGranted?: number;
  lastManualGrantAt?: string;
  adminNotes?: string;
  createdAt: string;
}

interface ServerSaaSNotification {
  id: string;
  type: 'purchase_approved' | 'boleto_pending' | 'onboarding_completed' | 'admin_manual_grant';
  title: string;
  message: string;
  agencyId: string;
  agencyName?: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  planId: string;
  planName: string;
  planAmount: number;
  paymentMethod: string;
  subscriptionStatus: 'active' | 'pending_payment' | 'suspended';
  mercadoPagoPaymentId?: string;
  createdAt: string;
  read: boolean;
}

interface ServerSaaSDb {
  agencies: ServerSaaSAgency[];
  notifications: ServerSaaSNotification[];
  raonAdminCredentialHash?: string;
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function normalizeMercadoPagoToken(raw: string | undefined): string | null {
  if (!raw) return null;
  let cleaned = raw.trim();
  cleaned = cleaned.replace(/^["'“”‘’`]+|["'“”‘’`]+$/g, '').trim();
  cleaned = cleaned.replace(/^Bearer\s+/i, '').trim();
  cleaned = cleaned.replace(/[\s\r\n\t\x00-\x1f\x7f-\uffff]/g, '');
  return cleaned.length > 0 ? cleaned : null;
}

function getMercadoPagoToken(): string | null {
  return (
    normalizeMercadoPagoToken(process.env.MERCADO_PAGO_ACCESS_TOKEN) ||
    normalizeMercadoPagoToken(process.env.MP_ACCESS_TOKEN) ||
    normalizeMercadoPagoToken(process.env.MERCADOPAGO_ACCESS_TOKEN)
  );
}

async function mpHttpsRequest(
  urlStr: string,
  method: 'GET' | 'POST',
  token: string,
  bodyObj?: unknown,
  extraHeaders?: Record<string, string>
): Promise<{ status: number; ok: boolean; data: any }> {
  const payload = bodyObj !== undefined ? JSON.stringify(bodyObj) : undefined;
  const parsedUrl = new URL(urlStr);

  const attemptHttps = () =>
    new Promise<{ status: number; ok: boolean; data: any }>((resolve, reject) => {
      const headers: Record<string, string | number> = {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'Accept-Encoding': 'identity',
        ...(extraHeaders || {}),
      };
      if (payload !== undefined) {
        headers['Content-Type'] = 'application/json';
        headers['Content-Length'] = Buffer.byteLength(payload, 'utf8');
      }

      const req = https.request(
        {
          hostname: parsedUrl.hostname,
          port: 443,
          path: parsedUrl.pathname + parsedUrl.search,
          method,
          headers,
          family: 4,
          timeout: 15000,
        },
        res => {
          const chunks: Buffer[] = [];
          res.on('data', c => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
          res.on('end', () => {
            const raw = Buffer.concat(chunks).toString('utf8');
            let data: any = {};
            try {
              data = raw ? JSON.parse(raw) : {};
            } catch {
              data = { raw };
            }
            const status = res.statusCode || 500;
            resolve({ status, ok: status >= 200 && status < 300, data });
          });
        }
      );

      req.on('timeout', () => {
        req.destroy(Object.assign(new Error('ETIMEDOUT'), { code: 'ETIMEDOUT' }));
      });
      req.on('error', reject);
      if (payload !== undefined) {
        req.write(payload);
      }
      req.end();
    });

  const attemptFetch = async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch(urlStr, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
          ...(payload !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...(extraHeaders || {}),
        },
        body: payload,
        signal: controller.signal,
      });
      const raw = await res.text();
      let data: any = {};
      try {
        data = raw ? JSON.parse(raw) : {};
      } catch {
        data = { raw };
      }
      return { status: res.status, ok: res.ok, data };
    } finally {
      clearTimeout(timer);
    }
  };

  let result: { status: number; ok: boolean; data: any };
  try {
    result = await attemptHttps();
  } catch (err: any) {
    if (err?.code === 'ECONNRESET' || err?.code === 'ETIMEDOUT') {
      result = await attemptHttps();
    } else {
      throw err;
    }
  }

  // If edge WAF blocked raw node:https (non-JSON 403/503), retry once using standard fetch
  if (!result.ok && (result.status === 403 || result.status === 503) && typeof result.data?.raw === 'string') {
    try {
      return await attemptFetch();
    } catch {
      return result;
    }
  }

  return result;
}

function scrubSensitiveText(text: string): string {
  return text
    .replace(/APP_USR-[^\s"']+|TEST-[^\s"']+|Bearer\s+[^\s"']+/gi, '[credencial]')
    .trim();
}

function extractMercadoPagoErrorMessage(status: number, data: any, fallback: string): string {
  const parts: string[] = [];
  if (typeof data?.message === 'string' && data.message.trim()) {
    parts.push(data.message.trim());
  }
  if (Array.isArray(data?.cause)) {
    for (const c of data.cause) {
      const desc =
        typeof c?.description === 'string' && c.description.trim()
          ? c.description.trim()
          : typeof c?.code === 'string' || typeof c?.code === 'number'
          ? `Código ${c.code}`
          : '';
      if (desc && !parts.includes(desc)) {
        parts.push(desc);
      }
    }
  }
  if (typeof data?.error_description === 'string' && data.error_description.trim()) {
    parts.push(data.error_description.trim());
  } else if (typeof data?.error === 'string' && data.error.trim() && !parts.includes(data.error.trim())) {
    parts.push(data.error.trim());
  }
  if (parts.length === 0 && typeof data?.raw === 'string' && data.raw.trim()) {
    const cleanedRaw = data.raw
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 140);
    if (cleanedRaw) parts.push(cleanedRaw);
  }

  const detail = scrubSensitiveText(parts.join(' — '));
  const lower = detail.toLowerCase();

  if (status === 401 || lower.includes('invalid_token') || lower.includes('unauthorized')) {
    return `Access Token do Mercado Pago inválido ou expirado [HTTP ${status}]. Confira no Netlify se MERCADO_PAGO_ACCESS_TOKEN é o Access Token de Produção completo (começa com APP_USR-..., não a Public Key nem Client Secret, e sem ponto/espaço no final).`;
  }
  if (lower.includes('collector') && lower.includes('payer')) {
    return `O Mercado Pago não permite gerar pagamento usando o mesmo e-mail da conta vendedora [HTTP ${status}]. Teste informando outro e-mail no cadastro.`;
  }
  if (status === 400 && (lower.includes('pix') || lower.includes('key') || lower.includes('point_of_interaction'))) {
    return `Mercado Pago recusou o Pix (${detail}) [HTTP ${status}]. Verifique se sua conta Mercado Pago possui uma Chave Pix ativa.`;
  }
  if (status === 403) {
    return `Acesso recusado pelo Mercado Pago [HTTP 403${detail ? `: ${detail}` : ''}]. Confirme as permissões do Access Token de Produção no painel do Mercado Pago.`;
  }
  if (detail) {
    return `${detail} [Mercado Pago HTTP ${status}]`;
  }
  return `${fallback} [HTTP ${status}]`;
}

function formatSafeNetworkError(err: unknown, baseMessage: string): string {
  const rawCode =
    typeof (err as any)?.code === 'string'
      ? (err as any).code
      : typeof (err as any)?.message === 'string'
      ? (err as any).message
      : '';
  const safeCode = scrubSensitiveText(rawCode).slice(0, 48);
  return safeCode ? `${baseMessage} (${safeCode})` : `${baseMessage} Tente novamente.`;
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function resolveSafeBaseUrl(req: Request): string {
  const envUrl = process.env.URL?.trim() || process.env.APP_URL?.trim();
  if (envUrl && /^https?:\/\/[a-zA-Z0-9.-]+(:\d+)?(\/.*)?$/.test(envUrl)) {
    return envUrl.replace(/\/+$/, '');
  }
  try {
    const u = new URL(req.url);
    return `${u.protocol}//${u.host}`;
  } catch {
    return 'https://app.raonsystem.com.br';
  }
}

function readSaasDb(): ServerSaaSDb {
  try {
    if (fs.existsSync(SAAS_DB_PATH)) {
      const raw = fs.readFileSync(SAAS_DB_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      return {
        agencies: Array.isArray(parsed?.agencies) ? parsed.agencies : [],
        notifications: Array.isArray(parsed?.notifications) ? parsed.notifications : [],
        raonAdminCredentialHash:
          typeof parsed?.raonAdminCredentialHash === 'string'
            ? parsed.raonAdminCredentialHash
            : undefined,
      };
    }
  } catch {
    // ignore read failure
  }
  return { agencies: [], notifications: [] };
}

function writeSaasDb(db: ServerSaaSDb): void {
  try {
    fs.writeFileSync(SAAS_DB_PATH, JSON.stringify(db, null, 2), 'utf8');
  } catch {
    // ignore write failure
  }
}

function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasswordScrypt(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(hexHash, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function timingSafeStringMatch(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function signAdminToken(email: string): string {
  const payload = Buffer.from(
    JSON.stringify({ email, role: 'raon_admin', exp: Date.now() + 1000 * 60 * 60 * 24 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export default async function handler(req: Request): Promise<Response> {
  const url = new URL(req.url);
  // Normalize path whether invoked via /.netlify/functions/api/... or /api/...
  let pathname = url.pathname
    .replace(/^\/\.netlify\/functions\/api/, '/api')
    .replace(/\/+$/, '');
  if (!pathname.startsWith('/api')) {
    pathname = `/api${pathname.startsWith('/') ? '' : '/'}${pathname}`;
  }

  const method = req.method.toUpperCase();

  // 1. Mercado Pago & Email Status
  if (method === 'GET' && pathname === '/api/saas/mercadopago/status') {
    return jsonResponse({
      configured: Boolean(getMercadoPagoToken()),
      emailConfigured: Boolean(process.env.RESEND_API_KEY?.trim()),
      runtime: 'netlify',
    });
  }

  // 2. Admin Auth Status & Login
  if (method === 'GET' && pathname === '/api/saas/admin-auth-status') {
    const envPass = process.env.RAON_ADMIN_PASSWORD?.trim();
    const db = readSaasDb();
    return jsonResponse({
      configured: Boolean(envPass || db.raonAdminCredentialHash),
      source: envPass ? 'env' : db.raonAdminCredentialHash ? 'claimed' : 'unset',
    });
  }

  if (method === 'POST' && pathname === '/api/saas/admin-login') {
    const body: any = await req.json().catch(() => ({}));
    const email = sanitizeText(body?.email, 160).toLowerCase();
    const password = typeof body?.password === 'string' ? body.password.trim() : '';

    if (email !== 'somosraon@gmail.com') {
      return jsonResponse({ ok: false, message: 'E-mail de administrador inválido.' }, 401);
    }

    const envPass = process.env.RAON_ADMIN_PASSWORD?.trim();
    if (envPass) {
      if (!password || !timingSafeStringMatch(password, envPass)) {
        return jsonResponse({ ok: false, message: 'Senha incorreta para o Raon Admin.' }, 401);
      }
      return jsonResponse({ ok: true, token: signAdminToken(email) });
    }

    const db = readSaasDb();
    if (!db.raonAdminCredentialHash) {
      return jsonResponse({ ok: false, needsSetup: true, message: 'Senha mestra ainda não configurada.' }, 200);
    }
    if (!password || !verifyPasswordScrypt(password, db.raonAdminCredentialHash)) {
      return jsonResponse({ ok: false, message: 'Senha incorreta para o Raon Admin.' }, 401);
    }
    return jsonResponse({ ok: true, token: signAdminToken(email) });
  }

  if (method === 'POST' && pathname === '/api/saas/admin-claim') {
    const envPass = process.env.RAON_ADMIN_PASSWORD?.trim();
    if (envPass) {
      return jsonResponse(
        { ok: false, message: 'A senha mestra já está definida nas variáveis de ambiente.' },
        409
      );
    }
    const db = readSaasDb();
    if (db.raonAdminCredentialHash) {
      return jsonResponse({ ok: false, message: 'A senha mestra já foi configurada anteriormente.' }, 409);
    }
    const body: any = await req.json().catch(() => ({}));
    const password = typeof body?.password === 'string' ? body.password.trim() : '';
    if (password.length < 4) {
      return jsonResponse({ ok: false, message: 'A senha deve ter pelo menos 4 caracteres.' }, 400);
    }
    db.raonAdminCredentialHash = hashPasswordScrypt(password);
    writeSaasDb(db);
    return jsonResponse({ ok: true, token: signAdminToken('somosraon@gmail.com') });
  }

  // 3. Create Real Pix Charge on Mercado Pago
  if (method === 'POST' && pathname === '/api/saas/mercadopago/pix') {
    const token = getMercadoPagoToken();
    if (!token) {
      return jsonResponse(
        {
          error: 'MERCADO_PAGO_NOT_CONFIGURED',
          message:
            'A variável MERCADO_PAGO_ACCESS_TOKEN ainda não foi adicionada nas Environment Variables do Netlify (ou Secrets do servidor).',
        },
        503
      );
    }

    const body: any = await req.json().catch(() => ({}));
    const planId = sanitizeText(body?.planId, 40);
    const planName = sanitizeText(body?.planName, 120) || 'Assinatura Raon System';
    const payerName = sanitizeText(body?.payerName, 120);
    const payerEmail = sanitizeText(body?.payerEmail, 160).toLowerCase();
    const rawAmount = Number(body?.amount);

    if (!planId || !Number.isFinite(rawAmount) || rawAmount < 1 || rawAmount > 100000) {
      return jsonResponse({ message: 'Plano ou valor da assinatura inválido.' }, 400);
    }
    if (!payerEmail || !isValidEmail(payerEmail)) {
      return jsonResponse({ message: 'Informe um e-mail válido para gerar o Pix.' }, 400);
    }
    if (payerName.length < 2) {
      return jsonResponse({ message: 'Informe seu nome completo para gerar o Pix.' }, 400);
    }

    const nameParts = payerName.split(/\s+/);
    const firstName = nameParts[0] || 'Cliente';
    const lastName = nameParts.slice(1).join(' ') || 'Raon';
    const externalRef = `raon_saas_${planId}_${crypto.randomUUID()}`;
    const idempotencyKey = crypto.randomUUID();

    try {
      const mpResponse = await mpHttpsRequest(
        'https://api.mercadopago.com/v1/payments',
        'POST',
        token,
        {
          transaction_amount: Number(rawAmount.toFixed(2)),
          description: `Raon System SaaS — ${planName}`,
          payment_method_id: 'pix',
          external_reference: externalRef,
          payer: {
            email: payerEmail,
            first_name: firstName,
            last_name: lastName,
          },
        },
        { 'X-Idempotency-Key': idempotencyKey }
      );

      const data = mpResponse.data || {};
      if (!mpResponse.ok) {
        const apiMsg = extractMercadoPagoErrorMessage(
          mpResponse.status,
          data,
          'Não foi possível gerar o Pix no Mercado Pago.'
        );
        return jsonResponse(
          { message: apiMsg },
          mpResponse.status >= 400 && mpResponse.status < 500 ? mpResponse.status : 502
        );
      }

      const txData = data?.point_of_interaction?.transaction_data || {};
      const rawBase64 = typeof txData.qr_code_base64 === 'string' ? txData.qr_code_base64 : '';
      const safeBase64 = /^[A-Za-z0-9+/=]+$/.test(rawBase64) ? rawBase64 : '';

      return jsonResponse({
        id: String(data.id),
        status: String(data.status || 'pending'),
        statusDetail: String(data.status_detail || ''),
        qrCode: typeof txData.qr_code === 'string' ? txData.qr_code : '',
        qrCodeBase64: safeBase64,
        ticketUrl:
          typeof txData.ticket_url === 'string' && txData.ticket_url.startsWith('https://')
            ? txData.ticket_url
            : '',
        expiresAt: typeof data.date_of_expiration === 'string' ? data.date_of_expiration : '',
      });
    } catch (err) {
      return jsonResponse(
        { message: formatSafeNetworkError(err, 'Erro de comunicação com a API do Mercado Pago.') },
        502
      );
    }
  }

  // 4. Check Payment Status by Numeric ID
  const paymentMatch = pathname.match(/^\/api\/saas\/mercadopago\/payment\/([^/]+)$/);
  if (method === 'GET' && paymentMatch) {
    const token = getMercadoPagoToken();
    if (!token) {
      return jsonResponse(
        { error: 'MERCADO_PAGO_NOT_CONFIGURED', message: 'Mercado Pago não configurado no servidor.' },
        503
      );
    }
    const paymentId = sanitizeText(decodeURIComponent(paymentMatch[1]), 24);
    if (!/^\d{1,20}$/.test(paymentId)) {
      return jsonResponse({ message: 'Identificador de pagamento inválido.' }, 400);
    }

    try {
      const mpResponse = await mpHttpsRequest(
        `https://api.mercadopago.com/v1/payments/${paymentId}`,
        'GET',
        token
      );
      const data = mpResponse.data || {};
      if (!mpResponse.ok) {
        return jsonResponse(
          {
            message: extractMercadoPagoErrorMessage(
              mpResponse.status,
              data,
              'Pagamento não localizado no Mercado Pago.'
            ),
          },
          mpResponse.status === 404 ? 404 : mpResponse.status >= 400 && mpResponse.status < 500 ? mpResponse.status : 502
        );
      }

      const extUrl = data?.transaction_details?.external_resource_url;
      return jsonResponse({
        id: String(data.id),
        status: String(data.status || 'pending'),
        statusDetail: String(data.status_detail || ''),
        transactionAmount: Number(data.transaction_amount || 0),
        dateApproved: typeof data.date_approved === 'string' ? data.date_approved : '',
        paymentMethodId: String(data.payment_method_id || ''),
        paymentTypeId: String(data.payment_type_id || ''),
        ticketUrl: typeof extUrl === 'string' && extUrl.startsWith('https://') ? extUrl : '',
      });
    } catch (err) {
      return jsonResponse(
        { message: formatSafeNetworkError(err, 'Erro ao consultar status no Mercado Pago.') },
        502
      );
    }
  }

  // 5. Check Checkout Pro Reference
  const refMatch = pathname.match(/^\/api\/saas\/mercadopago\/check-reference\/([^/]+)$/);
  if (method === 'GET' && refMatch) {
    const token = getMercadoPagoToken();
    if (!token) {
      return jsonResponse(
        { error: 'MERCADO_PAGO_NOT_CONFIGURED', message: 'Mercado Pago não configurado no servidor.' },
        503
      );
    }
    const externalRef = sanitizeText(decodeURIComponent(refMatch[1]), 120);
    if (!/^raon_saas_[a-zA-Z0-9_-]{4,100}$/.test(externalRef)) {
      return jsonResponse({ message: 'Referência de pagamento inválida.' }, 400);
    }

    try {
      const searchUrl = `https://api.mercadopago.com/v1/payments/search?external_reference=${encodeURIComponent(
        externalRef
      )}&sort=date_created&criteria=desc&limit=5`;
      const mpResponse = await mpHttpsRequest(searchUrl, 'GET', token);
      const data = mpResponse.data || {};
      if (!mpResponse.ok) {
        return jsonResponse(
          {
            message: extractMercadoPagoErrorMessage(
              mpResponse.status,
              data,
              'Não foi possível consultar o pagamento no Mercado Pago.'
            ),
          },
          mpResponse.status >= 400 && mpResponse.status < 500 ? mpResponse.status : 502
        );
      }

      const results: any[] = Array.isArray(data?.results) ? data.results : [];
      if (results.length === 0) {
        return jsonResponse({ found: false, status: 'not_found' });
      }
      const latest = results.find(r => r?.status === 'approved') || results[0];
      const extUrl = latest?.transaction_details?.external_resource_url;

      return jsonResponse({
        found: true,
        id: String(latest.id),
        status: String(latest.status || 'pending'),
        statusDetail: String(latest.status_detail || ''),
        transactionAmount: Number(latest.transaction_amount || 0),
        dateApproved: typeof latest.date_approved === 'string' ? latest.date_approved : '',
        paymentMethodId: String(latest.payment_method_id || ''),
        paymentTypeId: String(latest.payment_type_id || ''),
        ticketUrl: typeof extUrl === 'string' && extUrl.startsWith('https://') ? extUrl : '',
      });
    } catch (err) {
      return jsonResponse(
        { message: formatSafeNetworkError(err, 'Erro ao verificar referência no Mercado Pago.') },
        502
      );
    }
  }

  // 6. Create Checkout Pro Preference (Card / Boleto)
  if (method === 'POST' && pathname === '/api/saas/mercadopago/preference') {
    const token = getMercadoPagoToken();
    if (!token) {
      return jsonResponse(
        {
          error: 'MERCADO_PAGO_NOT_CONFIGURED',
          message:
            'A variável MERCADO_PAGO_ACCESS_TOKEN ainda não foi configurada no Netlify (ou Secrets do servidor).',
        },
        503
      );
    }

    const body: any = await req.json().catch(() => ({}));
    const planId = sanitizeText(body?.planId, 40);
    const planName = sanitizeText(body?.planName, 120) || 'Assinatura Raon System';
    const payerName = sanitizeText(body?.payerName, 120);
    const payerEmail = sanitizeText(body?.payerEmail, 160).toLowerCase();
    const paymentMethod = sanitizeText(body?.paymentMethod, 40);
    const rawAmount = Number(body?.amount);

    if (!planId || !Number.isFinite(rawAmount) || rawAmount < 1 || rawAmount > 100000) {
      return jsonResponse({ message: 'Plano ou valor da assinatura inválido.' }, 400);
    }
    if (!payerEmail || !isValidEmail(payerEmail)) {
      return jsonResponse({ message: 'Informe um e-mail válido para abrir o checkout.' }, 400);
    }

    const baseUrl = resolveSafeBaseUrl(req);
    const externalRef = `raon_saas_${planId}_${crypto.randomUUID()}`;
    const excludedPaymentTypes =
      paymentMethod === 'Boleto'
        ? [{ id: 'credit_card' }, { id: 'debit_card' }]
        : paymentMethod === 'Cartão de Crédito'
        ? [{ id: 'ticket' }]
        : undefined;

    try {
      const mpResponse = await mpHttpsRequest(
        'https://api.mercadopago.com/checkout/preferences',
        'POST',
        token,
        {
          items: [
            {
              id: planId,
              title: `Raon System — ${planName}`,
              quantity: 1,
              currency_id: 'BRL',
              unit_price: Number(rawAmount.toFixed(2)),
            },
          ],
          payer: {
            name: payerName || undefined,
            email: payerEmail,
          },
          ...(excludedPaymentTypes
            ? {
                payment_methods: {
                  excluded_payment_types: excludedPaymentTypes,
                },
              }
            : {}),
          external_reference: externalRef,
          back_urls: {
            success: `${baseUrl}/?assinar=1&mp_status=approved&mp_ref=${encodeURIComponent(externalRef)}`,
            pending: `${baseUrl}/?assinar=1&mp_status=pending&mp_ref=${encodeURIComponent(externalRef)}`,
            failure: `${baseUrl}/?assinar=1&mp_status=failure&mp_ref=${encodeURIComponent(externalRef)}`,
          },
          auto_return: baseUrl.startsWith('https://') ? 'approved' : undefined,
        }
      );

      const data = mpResponse.data || {};
      if (!mpResponse.ok || !data?.init_point) {
        return jsonResponse(
          {
            message: extractMercadoPagoErrorMessage(
              mpResponse.status,
              data,
              'Não foi possível criar o link de checkout no Mercado Pago.'
            ),
          },
          mpResponse.status >= 400 && mpResponse.status < 500 ? mpResponse.status : 502
        );
      }

      const initPoint =
        typeof data.init_point === 'string' && data.init_point.startsWith('https://')
          ? data.init_point
          : '';

      return jsonResponse({
        id: String(data.id || ''),
        initPoint,
        externalReference: externalRef,
      });
    } catch (err) {
      return jsonResponse(
        { message: formatSafeNetworkError(err, 'Erro ao gerar checkout Mercado Pago.') },
        502
      );
    }
  }

  // 6B. Sync real Raon SaaS payments directly from Mercado Pago API
  if (method === 'GET' && pathname === '/api/saas/mercadopago/sync-payments') {
    const token = getMercadoPagoToken();
    if (!token) {
      return jsonResponse(
        {
          error: 'MERCADO_PAGO_NOT_CONFIGURED',
          message: 'A variável MERCADO_PAGO_ACCESS_TOKEN ainda não está configurada no Netlify.',
          payments: [],
        },
        503
      );
    }

    const planLabels: Record<string, string> = {
      mensal_sem_implantacao: 'Plano Mensal (Sem Implantação)',
      mensal_com_implantacao: 'Plano Mensal + Implantação Completa',
      vitalicio_personalizado: 'Aplicativo Próprio Completo e Personalizado (Vitalício)',
    };

    try {
      const searchUrl =
        'https://api.mercadopago.com/v1/payments/search?sort=date_created&criteria=desc&limit=50';
      const mpResponse = await mpHttpsRequest(searchUrl, 'GET', token);
      const data = mpResponse.data || {};
      if (!mpResponse.ok) {
        return jsonResponse(
          {
            message: extractMercadoPagoErrorMessage(
              mpResponse.status,
              data,
              'Não foi possível sincronizar pagamentos do Mercado Pago.'
            ),
            payments: [],
          },
          mpResponse.status >= 400 && mpResponse.status < 500 ? mpResponse.status : 502
        );
      }

      const rawResults: any[] = Array.isArray(data?.results) ? data.results : [];
      const db = readSaasDb();
      let dbChanged = false;
      const syncedPayments: any[] = [];

      for (const p of rawResults) {
        const extRef = typeof p?.external_reference === 'string' ? p.external_reference : '';
        const desc = typeof p?.description === 'string' ? p.description : '';
        const isRaonPayment =
          extRef.startsWith('raon_saas_') ||
          desc.toLowerCase().includes('raon system') ||
          desc.toLowerCase().includes('raon saas');
        if (!isRaonPayment) continue;

        const mpId = String(p.id || '');
        const status = String(p.status || 'pending');
        const amount = Number(p.transaction_amount || 0);
        const paymentMethodId = String(p.payment_method_id || '');
        const paymentTypeId = String(p.payment_type_id || '');
        const pmLower = paymentMethodId.toLowerCase();
        const ptLower = paymentTypeId.toLowerCase();
        const paymentMethodLabel =
          pmLower === 'pix' || ptLower === 'bank_transfer'
            ? 'Pix'
            : ptLower === 'ticket' || pmLower.includes('bol') || pmLower.includes('pec')
            ? 'Boleto'
            : 'Cartão de Crédito';

        const descLower = desc.toLowerCase();
        const planId =
          extRef.includes('vitalicio_personalizado') ||
          descLower.includes('personalizado') ||
          descLower.includes('vitalício')
            ? 'vitalicio_personalizado'
            : extRef.includes('mensal_sem_implantacao') || descLower.includes('sem implantação')
            ? 'mensal_sem_implantacao'
            : extRef.includes('mensal_com_implantacao') || descLower.includes('implantação')
            ? 'mensal_com_implantacao'
            : 'mensal_com_implantacao';
        const planName = planLabels[planId] || desc || 'Assinatura Raon System';

        const payerEmail = sanitizeText(p?.payer?.email || '', 160).toLowerCase();
        const payerFirst = sanitizeText(p?.payer?.first_name || '', 80);
        const payerLast = sanitizeText(p?.payer?.last_name || '', 80);
        const payerName = `${payerFirst} ${payerLast}`.trim() || payerEmail || 'Cliente SaaS';
        const dateCreated =
          typeof p?.date_created === 'string' ? p.date_created : new Date().toISOString();
        const dateApproved = typeof p?.date_approved === 'string' ? p.date_approved : '';

        syncedPayments.push({
          id: mpId,
          status,
          statusDetail: String(p.status_detail || ''),
          transactionAmount: amount,
          paymentMethodId,
          paymentTypeId,
          paymentMethod: paymentMethodLabel,
          payerEmail,
          payerName,
          description: desc,
          externalReference: extRef,
          planId,
          planName,
          dateCreated,
          dateApproved,
        });

        if (status === 'approved' || status === 'pending' || status === 'in_process') {
          const mappedSubStatus: 'active' | 'pending_payment' =
            status === 'approved' ? 'active' : 'pending_payment';
          const existingIdx = db.agencies.findIndex(
            a =>
              a.mercadoPagoPaymentId === mpId ||
              (payerEmail && a.ownerEmail === payerEmail && a.planId === planId)
          );
          if (existingIdx >= 0) {
            const prev = db.agencies[existingIdx];
            if (status === 'approved' && prev.subscriptionStatus !== 'active') {
              db.agencies[existingIdx] = {
                ...prev,
                subscriptionStatus: 'active',
                mercadoPagoPaymentId: mpId,
                paymentMethod: paymentMethodLabel,
                planAmount: amount > 0 ? amount : prev.planAmount,
                paidAt: dateApproved || dateCreated,
              };
              dbChanged = true;
            } else if (!prev.mercadoPagoPaymentId && mpId) {
              db.agencies[existingIdx] = { ...prev, mercadoPagoPaymentId: mpId };
              dbChanged = true;
            }
          } else {
            const newAgencyId = `ag_mp_${mpId}`;
            const newAgency: ServerSaaSAgency = {
              id: newAgencyId,
              ownerName: payerName,
              ownerEmail: payerEmail || `cliente_${mpId}@mercadopago.com`,
              ownerPhone: '',
              agencyName: '',
              documentType: 'CNPJ',
              documentNumber: '',
              contactEmail: payerEmail,
              contactPhone: '',
              city: '',
              state: '',
              hasCompletedOnboarding: false,
              subscriptionStatus: mappedSubStatus,
              planId,
              planName,
              planAmount: amount,
              paymentMethod: paymentMethodLabel,
              mercadoPagoPaymentId: mpId,
              paidAt: mappedSubStatus === 'active' ? dateApproved || dateCreated : undefined,
              createdAt: dateCreated,
            };
            db.agencies.unshift(newAgency);
            db.notifications.unshift({
              id: `notif_mp_${mpId}`,
              type: mappedSubStatus === 'active' ? 'purchase_approved' : 'boleto_pending',
              title:
                mappedSubStatus === 'active'
                  ? `Pagamento Aprovado (MP #${mpId}) — ${planName}`
                  : `Pagamento Pendente (MP #${mpId}) — ${planName}`,
              message: `${payerName}${payerEmail ? ` (${payerEmail})` : ''} — ${planName} via ${paymentMethodLabel} (${amount.toFixed(2)}). Sincronizado do Mercado Pago.`,
              agencyId: newAgencyId,
              ownerName: payerName,
              ownerEmail: newAgency.ownerEmail,
              ownerPhone: '',
              planId,
              planName,
              planAmount: amount,
              paymentMethod: paymentMethodLabel,
              subscriptionStatus: mappedSubStatus,
              mercadoPagoPaymentId: mpId,
              createdAt: dateApproved || dateCreated,
              read: false,
            });
            dbChanged = true;
          }
        }
      }

      if (dbChanged) {
        writeSaasDb(db);
      }

      return jsonResponse({
        ok: true,
        syncedCount: syncedPayments.length,
        payments: syncedPayments,
        agencies: db.agencies,
        notifications: db.notifications.slice(0, 100),
      });
    } catch (err) {
      return jsonResponse(
        {
          message: formatSafeNetworkError(err, 'Erro ao sincronizar pagamentos com o Mercado Pago.'),
          payments: [],
        },
        502
      );
    }
  }

  // 6C. Automatic welcome email for Lifetime Personalized App plan purchases via Resend API
  if (method === 'POST' && pathname === '/api/saas/send-lifetime-welcome-email') {
    const body: any = await req.json().catch(() => ({}));
    const toEmail = sanitizeText(body?.email, 160).toLowerCase();
    const ownerName = sanitizeText(body?.name, 120) || 'Cliente';
    const paymentId = sanitizeText(body?.paymentId, 40);
    const supportWhatsapp = sanitizeText(body?.whatsapp, 32).replace(/\D/g, '') || '5575988644742';

    if (!toEmail || !isValidEmail(toEmail)) {
      return jsonResponse({ sent: false, message: 'E-mail inválido para envio.' }, 400);
    }

    const resendApiKey = process.env.RESEND_API_KEY?.trim();
    if (!resendApiKey) {
      return jsonResponse({
        sent: false,
        configured: false,
        message:
          'E-mail automático aguardando configuração de RESEND_API_KEY nas variáveis de ambiente do Netlify.',
      });
    }

    const db = readSaasDb();
    const dedupeKey = `welcome_email_sent_${paymentId || toEmail}`;
    if (db.notifications.some(n => n.id === dedupeKey)) {
      return jsonResponse({ sent: true, alreadySent: true, configured: true });
    }

    const fromEmail = process.env.EMAIL_FROM?.trim() || 'Raon System <onboarding@resend.dev>';
    const waHref = `https://wa.me/${supportWhatsapp}?text=${encodeURIComponent(
      `Olá equipe Raon System! Acabei de adquirir o Aplicativo Próprio Completo e Personalizado (Vitalício). Meu nome: ${ownerName} (${toEmail})${paymentId ? ` - Pagamento #${paymentId}` : ''}.`
    )}`;
    const esc = (s: string) =>
      s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a; background: #f4f8ff; padding: 24px; border-radius: 16px;">
        <div style="background: linear-gradient(135deg, #071936, #0042a6); padding: 28px 24px; border-radius: 14px; color: #ffffff; text-align: center;">
          <h1 style="margin: 0; font-size: 24px;">Obrigado pela sua compra!</h1>
          <p style="margin: 10px 0 0; font-size: 14px; color: #dbeafe;">Aplicativo Próprio Completo e Personalizado · Vitalício</p>
        </div>
        <div style="background: #ffffff; padding: 24px; border-radius: 14px; margin-top: 16px; border: 1px solid #dbeafe;">
          <p style="font-size: 15px; line-height: 1.6;">Olá, <strong>${esc(ownerName)}</strong>!</p>
          <p style="font-size: 14px; line-height: 1.6;">
            Seu pagamento foi <strong>aprovado com sucesso</strong>${paymentId ? ` (ID Mercado Pago: <strong>#${esc(paymentId)}</strong>)` : ''}!
            É uma alegria enorme ter você com a <strong>Raon System</strong>.
          </p>
          <p style="font-size: 14px; line-height: 1.6;">
            A nossa equipe já está pronta para <strong>produzir o seu aplicativo personalizado, exclusivo e com a máxima qualidade</strong>, com a logomarca e as cores da sua agência, sem mensalidades e com manutenção vitalícia inclusa.
          </p>
          <div style="text-align: center; margin: 26px 0;">
            <a href="${waHref}" style="display: inline-block; background: #16a34a; color: #ffffff; text-decoration: none; font-weight: bold; font-size: 14px; padding: 14px 26px; border-radius: 12px;">
              Falar no WhatsApp para Iniciar Meu App
            </a>
          </div>
          <p style="font-size: 12px; color: #64748b; text-align: center; margin-bottom: 0;">
            Se preferir, responda este e-mail com a logomarca e as cores da sua agência.
          </p>
        </div>
      </div>
    `;

    try {
      const emailRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [toEmail],
          subject: 'Pagamento aprovado! Vamos produzir seu App Personalizado Raon System',
          html,
          text: `Olá ${ownerName}! Seu pagamento foi aprovado com sucesso. Obrigado por adquirir o Aplicativo Próprio Completo e Personalizado (Vitalício) da Raon System! Nossa equipe irá produzir um app personalizado, exclusivo e de qualidade para sua agência. Entre em contato no WhatsApp para enviarmos o briefing e sua logomarca: ${waHref}`,
        }),
      });

      if (!emailRes.ok) {
        const errText = await emailRes.text().catch(() => '');
        return jsonResponse(
          {
            sent: false,
            configured: true,
            message: `Não foi possível enviar o e-mail automático (${emailRes.status}). ${errText.slice(0, 120)}`,
          },
          502
        );
      }

      db.notifications.unshift({
        id: dedupeKey,
        type: 'admin_manual_grant',
        title: `E-mail de boas-vindas enviado — ${ownerName}`,
        message: `E-mail automático do plano Vitalício enviado para ${toEmail}.`,
        agencyId: paymentId ? `ag_mp_${paymentId}` : 'lifetime_email',
        ownerName,
        ownerEmail: toEmail,
        ownerPhone: '',
        planId: 'vitalicio_personalizado',
        planName: 'Aplicativo Próprio Completo e Personalizado (Vitalício)',
        planAmount: 4700,
        paymentMethod: 'Pix',
        subscriptionStatus: 'active',
        mercadoPagoPaymentId: paymentId || undefined,
        createdAt: new Date().toISOString(),
        read: true,
      });
      writeSaasDb(db);

      return jsonResponse({ sent: true, configured: true });
    } catch (err) {
      return jsonResponse(
        {
          sent: false,
          configured: true,
          message: formatSafeNetworkError(err, 'Erro ao enviar e-mail automático.'),
        },
        502
      );
    }
  }

  // 7. SaaS Registry & Notifications
  if (method === 'GET' && pathname === '/api/saas/admin-feed') {
    const db = readSaasDb();
    return jsonResponse({
      agencies: db.agencies,
      notifications: db.notifications.slice(0, 100),
      unreadCount: db.notifications.filter(n => !n.read).length,
    });
  }

  if (method === 'POST' && pathname === '/api/saas/agencies') {
    const b: any = await req.json().catch(() => ({}));
    const id = sanitizeText(b.id, 64);
    const ownerName = sanitizeText(b.ownerName, 120);
    const ownerEmail = sanitizeText(b.ownerEmail, 160).toLowerCase();
    const ownerPhone = sanitizeText(b.ownerPhone, 32);
    const planId = sanitizeText(b.planId, 60);
    const planName = sanitizeText(b.planName, 120);
    const planAmount = Number(b.planAmount || 0);
    const paymentMethod = sanitizeText(b.paymentMethod, 40) || 'Pix';
    const rawStatus = sanitizeText(b.subscriptionStatus, 30);
    const subscriptionStatus: 'active' | 'pending_payment' | 'suspended' =
      rawStatus === 'active' || rawStatus === 'suspended' ? rawStatus : 'pending_payment';
    const mercadoPagoPaymentId = sanitizeText(b.mercadoPagoPaymentId, 32) || undefined;

    if (!id || !ownerName || !ownerEmail || !planId) {
      return jsonResponse({ message: 'Dados incompletos para registrar conta SaaS.' }, 400);
    }

    const db = readSaasDb();
    const now = new Date().toISOString();
    const record: ServerSaaSAgency = {
      id,
      ownerName,
      ownerEmail,
      ownerPhone,
      agencyName: sanitizeText(b.agencyName, 140),
      documentType: b.documentType === 'CPF' ? 'CPF' : 'CNPJ',
      documentNumber: sanitizeText(b.documentNumber, 32),
      contactEmail: sanitizeText(b.contactEmail, 160).toLowerCase() || ownerEmail,
      contactPhone: sanitizeText(b.contactPhone, 32) || ownerPhone,
      city: sanitizeText(b.city, 80),
      state: sanitizeText(b.state, 10),
      address: sanitizeText(b.address, 160),
      addressNumber: sanitizeText(b.addressNumber, 20),
      hasCompletedOnboarding: Boolean(b.hasCompletedOnboarding),
      subscriptionStatus,
      planId,
      planName,
      planAmount: Number.isFinite(planAmount) ? planAmount : 0,
      paymentMethod,
      mercadoPagoPaymentId,
      paidAt: subscriptionStatus === 'active' ? sanitizeText(b.paidAt, 40) || now : undefined,
      accessExpiresAt: sanitizeText(b.accessExpiresAt, 40) || undefined,
      isCourtesyAccess: Boolean(b.isCourtesyAccess),
      graceDaysGranted:
        Number.isFinite(Number(b.graceDaysGranted)) && Number(b.graceDaysGranted) >= 0
          ? Math.floor(Number(b.graceDaysGranted))
          : 0,
      lastManualGrantAt: sanitizeText(b.lastManualGrantAt, 40) || undefined,
      adminNotes: sanitizeText(b.adminNotes, 500) || undefined,
      createdAt: sanitizeText(b.createdAt, 40) || now,
    };

    const existingIdx = db.agencies.findIndex(a => a.id === id);
    if (existingIdx >= 0) {
      db.agencies[existingIdx] = record;
    } else {
      db.agencies.unshift(record);
      db.notifications.unshift({
        id: `notif_${crypto.randomUUID().slice(0, 12)}`,
        type: subscriptionStatus === 'active' ? 'purchase_approved' : 'boleto_pending',
        title:
          subscriptionStatus === 'active'
            ? `Nova Compra Aprovada — ${planName}`
            : `Novo Pedido via Boleto — ${planName}`,
        message:
          subscriptionStatus === 'active'
            ? `${ownerName} (${ownerEmail}) assinou ${planName} via ${paymentMethod} e já tem acesso ativo.`
            : `${ownerName} (${ownerEmail}) gerou pedido em ${planName} via ${paymentMethod}. Aguardando compensação.`,
        agencyId: id,
        agencyName: record.agencyName || undefined,
        ownerName,
        ownerEmail,
        ownerPhone,
        planId,
        planName,
        planAmount: record.planAmount,
        paymentMethod,
        subscriptionStatus,
        mercadoPagoPaymentId,
        createdAt: now,
        read: false,
      });
    }

    writeSaasDb(db);
    return jsonResponse({ ok: true, agency: record });
  }

  const agencyMatch = pathname.match(/^\/api\/saas\/agencies\/([^/]+)$/);
  if (agencyMatch && method === 'PATCH') {
    const agencyId = sanitizeText(decodeURIComponent(agencyMatch[1]), 64);
    const db = readSaasDb();
    const idx = db.agencies.findIndex(a => a.id === agencyId);
    if (idx < 0) {
      return jsonResponse({ message: 'Agência não encontrada.' }, 404);
    }

    const prev = db.agencies[idx];
    const b: any = await req.json().catch(() => ({}));
    const now = new Date().toISOString();
    const nextStatus =
      b.subscriptionStatus === 'active' ||
      b.subscriptionStatus === 'pending_payment' ||
      b.subscriptionStatus === 'suspended'
        ? b.subscriptionStatus
        : prev.subscriptionStatus;

    const updated: ServerSaaSAgency = {
      ...prev,
      ownerName: b.ownerName !== undefined ? sanitizeText(b.ownerName, 120) : prev.ownerName,
      ownerEmail:
        b.ownerEmail !== undefined ? sanitizeText(b.ownerEmail, 160).toLowerCase() : prev.ownerEmail,
      ownerPhone: b.ownerPhone !== undefined ? sanitizeText(b.ownerPhone, 32) : prev.ownerPhone,
      agencyName: b.agencyName !== undefined ? sanitizeText(b.agencyName, 140) : prev.agencyName,
      documentType:
        b.documentType === 'CPF' || b.documentType === 'CNPJ' ? b.documentType : prev.documentType,
      documentNumber:
        b.documentNumber !== undefined ? sanitizeText(b.documentNumber, 32) : prev.documentNumber,
      contactEmail:
        b.contactEmail !== undefined
          ? sanitizeText(b.contactEmail, 160).toLowerCase()
          : prev.contactEmail,
      contactPhone:
        b.contactPhone !== undefined ? sanitizeText(b.contactPhone, 32) : prev.contactPhone,
      city: b.city !== undefined ? sanitizeText(b.city, 80) : prev.city,
      state: b.state !== undefined ? sanitizeText(b.state, 10) : prev.state,
      address: b.address !== undefined ? sanitizeText(b.address, 160) : prev.address,
      addressNumber:
        b.addressNumber !== undefined ? sanitizeText(b.addressNumber, 20) : prev.addressNumber,
      hasCompletedOnboarding:
        typeof b.hasCompletedOnboarding === 'boolean'
          ? b.hasCompletedOnboarding
          : prev.hasCompletedOnboarding,
      planId: b.planId !== undefined ? sanitizeText(b.planId, 60) || prev.planId : prev.planId,
      planName:
        b.planName !== undefined ? sanitizeText(b.planName, 120) || prev.planName : prev.planName,
      planAmount:
        b.planAmount !== undefined && Number.isFinite(Number(b.planAmount)) && Number(b.planAmount) >= 0
          ? Number(b.planAmount)
          : prev.planAmount,
      paymentMethod:
        b.paymentMethod !== undefined
          ? sanitizeText(b.paymentMethod, 40) || prev.paymentMethod
          : prev.paymentMethod,
      subscriptionStatus: nextStatus,
      paidAt:
        b.paidAt !== undefined
          ? sanitizeText(b.paidAt, 40) || undefined
          : nextStatus === 'active'
          ? prev.paidAt || now
          : prev.paidAt,
      accessExpiresAt:
        b.accessExpiresAt !== undefined
          ? sanitizeText(b.accessExpiresAt, 40) || undefined
          : prev.accessExpiresAt,
      isCourtesyAccess:
        typeof b.isCourtesyAccess === 'boolean' ? b.isCourtesyAccess : prev.isCourtesyAccess,
      graceDaysGranted:
        b.graceDaysGranted !== undefined &&
        Number.isFinite(Number(b.graceDaysGranted)) &&
        Number(b.graceDaysGranted) >= 0
          ? Math.floor(Number(b.graceDaysGranted))
          : prev.graceDaysGranted,
      lastManualGrantAt:
        b.lastManualGrantAt !== undefined
          ? sanitizeText(b.lastManualGrantAt, 40) || undefined
          : prev.lastManualGrantAt,
      adminNotes:
        b.adminNotes !== undefined ? sanitizeText(b.adminNotes, 500) || undefined : prev.adminNotes,
    };

    db.agencies[idx] = updated;
    if (b.lastManualGrantAt && b.lastManualGrantAt !== prev.lastManualGrantAt) {
      const expLabel = updated.accessExpiresAt
        ? new Date(updated.accessExpiresAt).toLocaleDateString('pt-BR')
        : 'sem vencimento';
      db.notifications.unshift({
        id: `notif_${crypto.randomUUID().slice(0, 12)}`,
        type: 'admin_manual_grant',
        title: `Liberação Cortesia — ${updated.agencyName || updated.ownerName}`,
        message: `Raon Admin liberou acesso manual (${updated.planName}) até ${expLabel}.`,
        agencyId: updated.id,
        agencyName: updated.agencyName || undefined,
        ownerName: updated.ownerName,
        ownerEmail: updated.ownerEmail,
        ownerPhone: updated.ownerPhone,
        planId: updated.planId,
        planName: updated.planName,
        planAmount: updated.planAmount,
        paymentMethod: updated.paymentMethod,
        subscriptionStatus: updated.subscriptionStatus,
        mercadoPagoPaymentId: updated.mercadoPagoPaymentId,
        createdAt: now,
        read: true,
      });
    } else if (prev.subscriptionStatus !== 'active' && updated.subscriptionStatus === 'active') {
      db.notifications.unshift({
        id: `notif_${crypto.randomUUID().slice(0, 12)}`,
        type: 'purchase_approved',
        title: `Pagamento Confirmado — ${updated.planName}`,
        message: `${updated.ownerName} (${updated.ownerEmail}) teve o pagamento confirmado e a conta foi ativada.`,
        agencyId: updated.id,
        agencyName: updated.agencyName || undefined,
        ownerName: updated.ownerName,
        ownerEmail: updated.ownerEmail,
        ownerPhone: updated.ownerPhone,
        planId: updated.planId,
        planName: updated.planName,
        planAmount: updated.planAmount,
        paymentMethod: updated.paymentMethod,
        subscriptionStatus: updated.subscriptionStatus,
        mercadoPagoPaymentId: updated.mercadoPagoPaymentId,
        createdAt: now,
        read: false,
      });
    } else if (!prev.hasCompletedOnboarding && updated.hasCompletedOnboarding && updated.agencyName) {
      db.notifications.unshift({
        id: `notif_${crypto.randomUUID().slice(0, 12)}`,
        type: 'onboarding_completed',
        title: `Nova Agência Criada — ${updated.agencyName}`,
        message: `${updated.ownerName} concluiu o cadastro da agência "${updated.agencyName}" (${updated.city}/${updated.state}) no plano ${updated.planName}.`,
        agencyId: updated.id,
        agencyName: updated.agencyName,
        ownerName: updated.ownerName,
        ownerEmail: updated.ownerEmail,
        ownerPhone: updated.ownerPhone,
        planId: updated.planId,
        planName: updated.planName,
        planAmount: updated.planAmount,
        paymentMethod: updated.paymentMethod,
        subscriptionStatus: updated.subscriptionStatus,
        mercadoPagoPaymentId: updated.mercadoPagoPaymentId,
        createdAt: now,
        read: false,
      });
    }

    writeSaasDb(db);
    return jsonResponse({ ok: true, agency: updated });
  }

  if (agencyMatch && method === 'DELETE') {
    const agencyId = sanitizeText(decodeURIComponent(agencyMatch[1]), 64);
    const db = readSaasDb();
    db.agencies = db.agencies.filter(a => a.id !== agencyId);
    writeSaasDb(db);
    return jsonResponse({ ok: true });
  }

  if (method === 'POST' && pathname === '/api/saas/notifications/mark-read') {
    const body: any = await req.json().catch(() => ({}));
    const notifId = sanitizeText(body?.id, 64);
    const db = readSaasDb();
    db.notifications = db.notifications.map(n =>
      !notifId || n.id === notifId ? { ...n, read: true } : n
    );
    writeSaasDb(db);
    return jsonResponse({ ok: true });
  }

  return jsonResponse({ message: 'Rota não encontrada.' }, 404);
}

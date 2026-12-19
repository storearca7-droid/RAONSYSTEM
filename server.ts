import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import crypto from 'node:crypto';
import https from 'node:https';
import path from 'node:path';
import fs from 'node:fs';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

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
    return `Access Token do Mercado Pago inválido ou expirado [HTTP ${status}]. Confira se MERCADO_PAGO_ACCESS_TOKEN é o Access Token de Produção completo (começa com APP_USR-..., não a Public Key nem Client Secret, e sem ponto/espaço no final).`;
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

const SERVER_SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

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

function signAdminSessionToken(email: string): string {
  const payload = Buffer.from(
    JSON.stringify({ email, role: 'raon_admin', exp: Date.now() + 1000 * 60 * 60 * 24 })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SERVER_SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function resolveSafeBaseUrl(req: Request): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl && /^https?:\/\/[a-zA-Z0-9.-]+(:\d+)?(\/.*)?$/.test(envUrl)) {
    return envUrl.replace(/\/+$/, '');
  }
  const proto = req.protocol === 'https' ? 'https' : 'http';
  const host = (req.get('x-forwarded-host') || req.get('host') || `localhost:${PORT}`)
    .split(',')[0]
    .trim()
    .replace(/[^a-zA-Z0-9.:-]/g, '');
  return `${proto}://${host}`;
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Health & Mercado Pago / Email status (never exposes secret values or prefixes)
app.get('/api/saas/mercadopago/status', (_req: Request, res: Response) => {
  const configured = Boolean(getMercadoPagoToken());
  const emailConfigured = Boolean(process.env.RESEND_API_KEY?.trim());
  res.json({ configured, emailConfigured, runtime: 'node' });
});

app.get('/api/saas/admin-auth-status', (_req: Request, res: Response) => {
  const envPass = process.env.RAON_ADMIN_PASSWORD?.trim();
  const db = readSaasDb();
  res.json({
    configured: Boolean(envPass || db.raonAdminCredentialHash),
    source: envPass ? 'env' : db.raonAdminCredentialHash ? 'claimed' : 'unset',
  });
});

app.post('/api/saas/admin-login', (req: Request, res: Response) => {
  const email = sanitizeText(req.body?.email, 160).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';

  if (email !== 'somosraon@gmail.com') {
    res.status(401).json({ ok: false, message: 'E-mail de administrador inválido.' });
    return;
  }

  const envPass = process.env.RAON_ADMIN_PASSWORD?.trim();
  if (envPass) {
    if (!password || !timingSafeStringMatch(password, envPass)) {
      res.status(401).json({ ok: false, message: 'Senha incorreta para o Raon Admin.' });
      return;
    }
    res.json({ ok: true, token: signAdminSessionToken(email) });
    return;
  }

  const db = readSaasDb();
  if (!db.raonAdminCredentialHash) {
    res.json({
      ok: false,
      needsSetup: true,
      message: 'Senha mestra ainda não configurada.',
    });
    return;
  }

  if (!password || !verifyPasswordScrypt(password, db.raonAdminCredentialHash)) {
    res.status(401).json({ ok: false, message: 'Senha incorreta para o Raon Admin.' });
    return;
  }

  res.json({ ok: true, token: signAdminSessionToken(email) });
});

app.post('/api/saas/admin-claim', (req: Request, res: Response) => {
  const envPass = process.env.RAON_ADMIN_PASSWORD?.trim();
  if (envPass) {
    res.status(409).json({
      ok: false,
      message: 'A senha mestra já está configurada via variável de ambiente.',
    });
    return;
  }
  const db = readSaasDb();
  if (db.raonAdminCredentialHash) {
    res.status(409).json({
      ok: false,
      message: 'A senha mestra já foi configurada anteriormente.',
    });
    return;
  }
  const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
  if (password.length < 4) {
    res.status(400).json({ ok: false, message: 'A senha deve ter pelo menos 4 caracteres.' });
    return;
  }
  db.raonAdminCredentialHash = hashPasswordScrypt(password);
  writeSaasDb(db);
  res.json({ ok: true, token: signAdminSessionToken('somosraon@gmail.com') });
});

// Create real Pix charge on Mercado Pago for SaaS agency subscription
app.post('/api/saas/mercadopago/pix', async (req: Request, res: Response) => {
  const token = getMercadoPagoToken();
  if (!token) {
    res.status(503).json({
      error: 'MERCADO_PAGO_NOT_CONFIGURED',
      message:
        'A chave MERCADO_PAGO_ACCESS_TOKEN ainda não foi configurada nos Secrets do servidor.',
    });
    return;
  }

  const planId = sanitizeText(req.body?.planId, 40);
  const planName = sanitizeText(req.body?.planName, 120) || 'Assinatura Raon System';
  const payerName = sanitizeText(req.body?.payerName, 120);
  const payerEmail = sanitizeText(req.body?.payerEmail, 160).toLowerCase();
  const rawAmount = Number(req.body?.amount);

  if (!planId || !Number.isFinite(rawAmount) || rawAmount < 1 || rawAmount > 100000) {
    res.status(400).json({ message: 'Plano ou valor da assinatura inválido.' });
    return;
  }
  if (!payerEmail || !isValidEmail(payerEmail)) {
    res.status(400).json({ message: 'Informe um e-mail válido para gerar o Pix.' });
    return;
  }
  if (payerName.length < 2) {
    res.status(400).json({ message: 'Informe seu nome completo para gerar o Pix.' });
    return;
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
      res.status(mpResponse.status >= 400 && mpResponse.status < 500 ? mpResponse.status : 502).json({
        message: apiMsg,
      });
      return;
    }

    const txData = data?.point_of_interaction?.transaction_data || {};
    const rawBase64 = typeof txData.qr_code_base64 === 'string' ? txData.qr_code_base64 : '';
    const safeBase64 = /^[A-Za-z0-9+/=]+$/.test(rawBase64) ? rawBase64 : '';

    res.json({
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
    res.status(502).json({
      message: formatSafeNetworkError(err, 'Erro de comunicação com a API do Mercado Pago.'),
    });
  }
});

// Check real payment status by numeric Mercado Pago payment ID
app.get('/api/saas/mercadopago/payment/:paymentId', async (req: Request, res: Response) => {
  const token = getMercadoPagoToken();
  if (!token) {
    res.status(503).json({
      error: 'MERCADO_PAGO_NOT_CONFIGURED',
      message: 'Mercado Pago não configurado no servidor.',
    });
    return;
  }

  const paymentId = sanitizeText(req.params.paymentId, 24);
  if (!/^\d{1,20}$/.test(paymentId)) {
    res.status(400).json({ message: 'Identificador de pagamento inválido.' });
    return;
  }

  try {
    const mpResponse = await mpHttpsRequest(
      `https://api.mercadopago.com/v1/payments/${paymentId}`,
      'GET',
      token
    );

    const data = mpResponse.data || {};
    if (!mpResponse.ok) {
      res
        .status(
          mpResponse.status === 404
            ? 404
            : mpResponse.status >= 400 && mpResponse.status < 500
            ? mpResponse.status
            : 502
        )
        .json({
          message: extractMercadoPagoErrorMessage(
            mpResponse.status,
            data,
            'Pagamento não localizado no Mercado Pago.'
          ),
        });
      return;
    }

    const extUrl = data?.transaction_details?.external_resource_url;
    res.json({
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
    res.status(502).json({
      message: formatSafeNetworkError(err, 'Erro ao consultar status do pagamento no Mercado Pago.'),
    });
  }
});

// Check latest payment created for a Checkout Pro external_reference
app.get('/api/saas/mercadopago/check-reference/:externalRef', async (req: Request, res: Response) => {
  const token = getMercadoPagoToken();
  if (!token) {
    res.status(503).json({
      error: 'MERCADO_PAGO_NOT_CONFIGURED',
      message: 'Mercado Pago não configurado no servidor.',
    });
    return;
  }

  const externalRef = sanitizeText(req.params.externalRef, 120);
  if (!/^raon_saas_[a-zA-Z0-9_-]{4,100}$/.test(externalRef)) {
    res.status(400).json({ message: 'Referência de pagamento inválida.' });
    return;
  }

  try {
    const searchUrl = `https://api.mercadopago.com/v1/payments/search?external_reference=${encodeURIComponent(
      externalRef
    )}&sort=date_created&criteria=desc&limit=5`;
    const mpResponse = await mpHttpsRequest(searchUrl, 'GET', token);

    const data = mpResponse.data || {};
    if (!mpResponse.ok) {
      res.status(mpResponse.status >= 400 && mpResponse.status < 500 ? mpResponse.status : 502).json({
        message: extractMercadoPagoErrorMessage(
          mpResponse.status,
          data,
          'Não foi possível consultar o pagamento no Mercado Pago.'
        ),
      });
      return;
    }

    const results: any[] = Array.isArray(data?.results) ? data.results : [];
    if (results.length === 0) {
      res.json({ found: false, status: 'not_found' });
      return;
    }

    // Prefer an approved payment if multiple attempts exist for the same checkout
    const latest = results.find(r => r?.status === 'approved') || results[0];
    const extUrl = latest?.transaction_details?.external_resource_url;

    res.json({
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
    res.status(502).json({
      message: formatSafeNetworkError(err, 'Erro ao verificar referência de pagamento no Mercado Pago.'),
    });
  }
});

// Create Checkout Pro Preference (Cartão de Crédito / Boleto)
app.post('/api/saas/mercadopago/preference', async (req: Request, res: Response) => {
  const token = getMercadoPagoToken();
  if (!token) {
    res.status(503).json({
      error: 'MERCADO_PAGO_NOT_CONFIGURED',
      message:
        'A chave MERCADO_PAGO_ACCESS_TOKEN ainda não foi configurada nos Secrets do servidor.',
    });
    return;
  }

  const planId = sanitizeText(req.body?.planId, 40);
  const planName = sanitizeText(req.body?.planName, 120) || 'Assinatura Raon System';
  const payerName = sanitizeText(req.body?.payerName, 120);
  const payerEmail = sanitizeText(req.body?.payerEmail, 160).toLowerCase();
  const paymentMethod = sanitizeText(req.body?.paymentMethod, 40);
  const rawAmount = Number(req.body?.amount);

  if (!planId || !Number.isFinite(rawAmount) || rawAmount < 1 || rawAmount > 100000) {
    res.status(400).json({ message: 'Plano ou valor da assinatura inválido.' });
    return;
  }
  if (!payerEmail || !isValidEmail(payerEmail)) {
    res.status(400).json({ message: 'Informe um e-mail válido para abrir o checkout.' });
    return;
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
      res.status(mpResponse.status >= 400 && mpResponse.status < 500 ? mpResponse.status : 502).json({
        message: extractMercadoPagoErrorMessage(
          mpResponse.status,
          data,
          'Não foi possível criar o link de checkout no Mercado Pago.'
        ),
      });
      return;
    }

    const initPoint =
      typeof data.init_point === 'string' && data.init_point.startsWith('https://')
        ? data.init_point
        : '';

    res.json({
      id: String(data.id || ''),
      initPoint,
      externalReference: externalRef,
    });
  } catch (err) {
    res.status(502).json({
      message: formatSafeNetworkError(err, 'Erro de comunicação ao gerar checkout Mercado Pago.'),
    });
  }
});

const PLAN_LABELS: Record<string, string> = {
  mensal_sem_implantacao: 'Plano Mensal (Sem Implantação)',
  mensal_com_implantacao: 'Plano Mensal + Implantação Completa',
  vitalicio_personalizado: 'Aplicativo Próprio Completo e Personalizado (Vitalício)',
};

function parsePlanIdFromReference(extRef: string, description: string): string {
  if (extRef.includes('vitalicio_personalizado') || description.toLowerCase().includes('personalizado') || description.toLowerCase().includes('vitalício')) {
    return 'vitalicio_personalizado';
  }
  if (extRef.includes('mensal_sem_implantacao') || description.toLowerCase().includes('sem implantação')) {
    return 'mensal_sem_implantacao';
  }
  if (extRef.includes('mensal_com_implantacao') || description.toLowerCase().includes('com implantação') || description.toLowerCase().includes('+ implantação')) {
    return 'mensal_com_implantacao';
  }
  const m = extRef.match(/^raon_saas_([a-zA-Z0-9_]+)_[0-9a-f-]{8,}$/i);
  return m ? m[1] : 'mensal_com_implantacao';
}

function mapMpPaymentMethodLabel(paymentMethodId: string, paymentTypeId: string): string {
  const pm = paymentMethodId.toLowerCase();
  const pt = paymentTypeId.toLowerCase();
  if (pm === 'pix' || pt === 'bank_transfer') return 'Pix';
  if (pt === 'ticket' || pm.includes('bolbradesco') || pm.includes('pec') || pm.includes('boleto')) {
    return 'Boleto';
  }
  return 'Cartão de Crédito';
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Reconcile all real Raon SaaS payments directly from Mercado Pago API (solves serverless cold starts & cross-device blind spots)
app.get('/api/saas/mercadopago/sync-payments', async (_req: Request, res: Response) => {
  const token = getMercadoPagoToken();
  if (!token) {
    res.status(503).json({
      error: 'MERCADO_PAGO_NOT_CONFIGURED',
      message: 'A variável MERCADO_PAGO_ACCESS_TOKEN ainda não está configurada no servidor.',
      payments: [],
    });
    return;
  }

  try {
    const searchUrl =
      'https://api.mercadopago.com/v1/payments/search?sort=date_created&criteria=desc&limit=50';
    const mpResponse = await mpHttpsRequest(searchUrl, 'GET', token);
    const data = mpResponse.data || {};
    if (!mpResponse.ok) {
      res.status(mpResponse.status >= 400 && mpResponse.status < 500 ? mpResponse.status : 502).json({
        message: extractMercadoPagoErrorMessage(
          mpResponse.status,
          data,
          'Não foi possível sincronizar pagamentos do Mercado Pago.'
        ),
        payments: [],
      });
      return;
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
      const paymentMethodLabel = mapMpPaymentMethodLabel(paymentMethodId, paymentTypeId);
      const planId = parsePlanIdFromReference(extRef, desc);
      const planName = PLAN_LABELS[planId] || desc || 'Assinatura Raon System';
      const payerEmail = sanitizeText(p?.payer?.email || '', 160).toLowerCase();
      const payerFirst = sanitizeText(p?.payer?.first_name || '', 80);
      const payerLast = sanitizeText(p?.payer?.last_name || '', 80);
      const payerName = `${payerFirst} ${payerLast}`.trim() || payerEmail || 'Cliente SaaS';
      const dateCreated = typeof p?.date_created === 'string' ? p.date_created : new Date().toISOString();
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

      // Reconcile approved or pending payments into local server registry
      if (status === 'approved' || status === 'pending' || status === 'in_process') {
        const mappedSubStatus: 'active' | 'pending_payment' =
          status === 'approved' ? 'active' : 'pending_payment';
        const existingIdx = db.agencies.findIndex(
          a => a.mercadoPagoPaymentId === mpId || (payerEmail && a.ownerEmail === payerEmail && a.planId === planId)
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

    res.json({
      ok: true,
      syncedCount: syncedPayments.length,
      payments: syncedPayments,
      agencies: db.agencies,
      notifications: db.notifications.slice(0, 100),
    });
  } catch (err) {
    res.status(502).json({
      message: formatSafeNetworkError(err, 'Erro ao sincronizar pagamentos com o Mercado Pago.'),
      payments: [],
    });
  }
});

// Send automatic welcome email for Lifetime Personalized App plan purchases via Resend API
app.post('/api/saas/send-lifetime-welcome-email', async (req: Request, res: Response) => {
  const toEmail = sanitizeText(req.body?.email, 160).toLowerCase();
  const ownerName = sanitizeText(req.body?.name, 120) || 'Cliente';
  const paymentId = sanitizeText(req.body?.paymentId, 40);
  const supportWhatsapp = sanitizeText(req.body?.whatsapp, 32).replace(/\D/g, '') || '5575988644742';

  if (!toEmail || !isValidEmail(toEmail)) {
    res.status(400).json({ sent: false, message: 'E-mail inválido para envio.' });
    return;
  }

  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  if (!resendApiKey) {
    res.json({
      sent: false,
      configured: false,
      message:
        'E-mail automático aguardando configuração de RESEND_API_KEY nas variáveis de ambiente do servidor.',
    });
    return;
  }

  const db = readSaasDb();
  const dedupeKey = `welcome_email_sent_${paymentId || toEmail}`;
  if (db.notifications.some(n => n.id === dedupeKey)) {
    res.json({ sent: true, alreadySent: true, configured: true });
    return;
  }

  const fromEmail = process.env.EMAIL_FROM?.trim() || 'Raon System <onboarding@resend.dev>';
  const waHref = `https://wa.me/${supportWhatsapp}?text=${encodeURIComponent(
    `Olá equipe Raon System! Acabei de adquirir o Aplicativo Próprio Completo e Personalizado (Vitalício). Meu nome: ${ownerName} (${toEmail})${paymentId ? ` - Pagamento #${paymentId}` : ''}.`
  )}`;
  const safeName = escapeHtml(ownerName);
  const safePaymentId = escapeHtml(paymentId);

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a; background: #f4f8ff; padding: 24px; border-radius: 16px;">
      <div style="background: linear-gradient(135deg, #071936, #0042a6); padding: 28px 24px; border-radius: 14px; color: #ffffff; text-align: center;">
        <h1 style="margin: 0; font-size: 24px;">Obrigado pela sua compra!</h1>
        <p style="margin: 10px 0 0; font-size: 14px; color: #dbeafe;">Aplicativo Próprio Completo e Personalizado · Vitalício</p>
      </div>
      <div style="background: #ffffff; padding: 24px; border-radius: 14px; margin-top: 16px; border: 1px solid #dbeafe;">
        <p style="font-size: 15px; line-height: 1.6;">Olá, <strong>${safeName}</strong>!</p>
        <p style="font-size: 14px; line-height: 1.6;">
          Seu pagamento foi <strong>aprovado com sucesso</strong>${safePaymentId ? ` (ID Mercado Pago: <strong>#${safePaymentId}</strong>)` : ''}!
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
      res.status(502).json({
        sent: false,
        configured: true,
        message: `Não foi possível enviar o e-mail automático (${emailRes.status}). ${errText.slice(0, 120)}`,
      });
      return;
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
      planName: PLAN_LABELS.vitalicio_personalizado,
      planAmount: 4700,
      paymentMethod: 'Pix',
      subscriptionStatus: 'active',
      mercadoPagoPaymentId: paymentId || undefined,
      createdAt: new Date().toISOString(),
      read: true,
    });
    writeSaasDb(db);

    res.json({ sent: true, configured: true });
  } catch (err) {
    res.status(502).json({
      sent: false,
      configured: true,
      message: formatSafeNetworkError(err, 'Erro ao enviar e-mail automático.'),
    });
  }
});

// --- Server-Side SaaS Registry & Purchase Notifications for Raon Admin ---
const SAAS_DB_PATH = path.resolve(process.cwd(), '.raon-saas-db.json');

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
    // fallback empty store
  }
  return { agencies: [], notifications: [] };
}

function writeSaasDb(db: ServerSaaSDb): void {
  try {
    fs.writeFileSync(SAAS_DB_PATH, JSON.stringify(db, null, 2), 'utf8');
  } catch {
    // ignore disk write issues safely
  }
}

app.get('/api/saas/admin-feed', (_req: Request, res: Response) => {
  const db = readSaasDb();
  const unreadCount = db.notifications.filter(n => !n.read).length;
  res.json({
    agencies: db.agencies,
    notifications: db.notifications.slice(0, 100),
    unreadCount,
  });
});

app.post('/api/saas/agencies', (req: Request, res: Response) => {
  const b = req.body || {};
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
    res.status(400).json({ message: 'Dados incompletos para registrar conta SaaS.' });
    return;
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
    const notif: ServerSaaSNotification = {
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
    };
    db.notifications.unshift(notif);
  }

  writeSaasDb(db);
  res.json({ ok: true, agency: record });
});

app.patch('/api/saas/agencies/:agencyId', (req: Request, res: Response) => {
  const agencyId = sanitizeText(req.params.agencyId, 64);
  if (!agencyId) {
    res.status(400).json({ message: 'ID da agência inválido.' });
    return;
  }

  const db = readSaasDb();
  const idx = db.agencies.findIndex(a => a.id === agencyId);
  if (idx < 0) {
    res.status(404).json({ message: 'Agência não encontrada.' });
    return;
  }

  const prev = db.agencies[idx];
  const b = req.body || {};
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
    agencyName:
      b.agencyName !== undefined ? sanitizeText(b.agencyName, 140) : prev.agencyName,
    documentType:
      b.documentType === 'CPF' || b.documentType === 'CNPJ'
        ? b.documentType
        : prev.documentType,
    documentNumber:
      b.documentNumber !== undefined ? sanitizeText(b.documentNumber, 32) : prev.documentNumber,
    contactEmail:
      b.contactEmail !== undefined ? sanitizeText(b.contactEmail, 160).toLowerCase() : prev.contactEmail,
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
  res.json({ ok: true, agency: updated });
});

app.delete('/api/saas/agencies/:agencyId', (req: Request, res: Response) => {
  const agencyId = sanitizeText(req.params.agencyId, 64);
  if (!agencyId) {
    res.status(400).json({ message: 'ID da agência inválido.' });
    return;
  }
  const db = readSaasDb();
  db.agencies = db.agencies.filter(a => a.id !== agencyId);
  writeSaasDb(db);
  res.json({ ok: true });
});

app.post('/api/saas/notifications/mark-read', (req: Request, res: Response) => {
  const notifId = sanitizeText(req.body?.id, 64);
  const db = readSaasDb();
  db.notifications = db.notifications.map(n =>
    !notifId || n.id === notifId ? { ...n, read: true } : n
  );
  writeSaasDb(db);
  res.json({ ok: true });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Raon System server listening on port ${PORT}`);
  });
}

startServer();

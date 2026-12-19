import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  QrCode,
  FileText,
  Copy,
  Check,
  ShieldCheck,
  Lock,
  Mail,
  User,
  Phone,
  ArrowRight,
  Sparkles,
  ExternalLink,
  RefreshCw,
  Clock,
  Crown,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { RaonLogo } from '../common/RaonLogo';
import { WhatsAppIcon } from '../common/WhatsAppIcon';
import { BackgroundAirplanes } from '../common/BackgroundAirplanes';
import { PaymentMethod } from '../../types';
import { formatBRL, formatPhoneBR, buildWhatsAppLink } from '../../lib/utils';

interface MercadoPagoPixCharge {
  id: string;
  status: string;
  statusDetail: string;
  qrCode: string;
  qrCodeBase64: string;
  ticketUrl: string;
  expiresAt: string;
}

interface LifetimeSuccessState {
  ownerName: string;
  ownerEmail: string;
  ownerPassword: string;
  paymentId?: string;
  emailSent: boolean;
  emailConfigured: boolean;
  emailMessage?: string;
}

const MP_SIGNUP_DRAFT_KEY = 'raon_mp_signup_draft_v1';

export const SaaSCheckoutPage: React.FC = () => {
  const { saasConfig, setAuthScreen, registerSaaSAgency, login } = useApp();

  const [selectedPlanId, setSelectedPlanId] = useState<string>(
    saasConfig.plans.find(p => p.highlight)?.id || saasConfig.plans[0]?.id || 'mensal_com_implantacao'
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Pix');

  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Mercado Pago live integration state
  const [mpConfigured, setMpConfigured] = useState<boolean>(false);
  const [mpStatusChecked, setMpStatusChecked] = useState<boolean>(false);
  const [mpPixCharge, setMpPixCharge] = useState<MercadoPagoPixCharge | null>(null);
  const [mpCheckoutUrl, setMpCheckoutUrl] = useState<string>('');
  const [mpExternalRef, setMpExternalRef] = useState<string>('');
  const [mpPendingPaymentId, setMpPendingPaymentId] = useState<string>('');
  const [mpBoletoTicketUrl, setMpBoletoTicketUrl] = useState<string>('');
  const [mpPaymentIdInput, setMpPaymentIdInput] = useState<string>('');
  const [isLoadingMp, setIsLoadingMp] = useState(false);
  const [isCheckingMp, setIsCheckingMp] = useState(false);
  const [mpStatusNote, setMpStatusNote] = useState<string>('');

  const [copiedPix, setCopiedPix] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingSuccessMsg, setPendingSuccessMsg] = useState<string | null>(null);
  const [lifetimeSuccess, setLifetimeSuccess] = useState<LifetimeSuccessState | null>(null);
  const [isEnteringAccount, setIsEnteringAccount] = useState(false);

  const selectedPlan =
    saasConfig.plans.find(p => p.id === selectedPlanId) || saasConfig.plans[0];

  useEffect(() => {
    let active = true;
    fetch('/api/saas/mercadopago/status')
      .then(async res => {
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) {
          return { configured: false };
        }
        return res.json();
      })
      .then(data => {
        if (active) {
          setMpConfigured(Boolean(data?.configured));
          setMpStatusChecked(true);
        }
      })
      .catch(() => {
        if (active) {
          setMpConfigured(false);
          setMpStatusChecked(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  // Restore Checkout Pro return parameters if user returned in the same browser tab
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const mpStatus = params.get('mp_status');
      const returnedPaymentId = params.get('payment_id') || params.get('collection_id');
      const returnedRef = params.get('mp_ref') || params.get('external_reference');
      const draftRaw = sessionStorage.getItem(MP_SIGNUP_DRAFT_KEY);

      if (draftRaw && (mpStatus || returnedPaymentId || returnedRef)) {
        const draft = JSON.parse(draftRaw);
        if (draft.ownerName) setOwnerName(draft.ownerName);
        if (draft.ownerEmail) setOwnerEmail(draft.ownerEmail);
        if (draft.ownerPhone) setOwnerPhone(draft.ownerPhone);
        if (draft.password) {
          setPassword(draft.password);
          setConfirmPassword(draft.password);
        }
        if (draft.selectedPlanId) setSelectedPlanId(draft.selectedPlanId);
        if (draft.paymentMethod) setPaymentMethod(draft.paymentMethod);
        if (returnedRef) setMpExternalRef(returnedRef);
        if (returnedPaymentId) setMpPaymentIdInput(returnedPaymentId.replace(/\D/g, ''));

        if (mpStatus === 'failure') {
          setError('O pagamento não foi aprovado no Mercado Pago. Tente novamente ou escolha Pix.');
        } else if (returnedPaymentId && /^\d{1,20}$/.test(returnedPaymentId)) {
          setMpStatusNote('Verificando retorno do pagamento no Mercado Pago...');
          fetch(`/api/saas/mercadopago/payment/${returnedPaymentId}`)
            .then(r => (r.ok ? r.json() : null))
            .then(async mpData => {
              if (!mpData) return;
              if (mpData.status === 'approved') {
                sessionStorage.removeItem(MP_SIGNUP_DRAFT_KEY);
                const isLifetimeDraft = draft.selectedPlanId === 'vitalicio_personalizado';
                const regRes = await registerSaaSAgency({
                  ownerName: draft.ownerName,
                  ownerEmail: draft.ownerEmail,
                  ownerPhone: draft.ownerPhone,
                  password: draft.password,
                  planId: draft.selectedPlanId,
                  paymentMethod: draft.paymentMethod,
                  autoLogin: !isLifetimeDraft,
                  verifiedMercadoPagoId: String(mpData.id),
                });
                if (isLifetimeDraft && regRes.success) {
                  await triggerLifetimeConfirmation({
                    name: draft.ownerName,
                    email: draft.ownerEmail,
                    pass: draft.password,
                    paymentId: String(mpData.id),
                  });
                }
              } else if (
                (mpData.status === 'pending' || mpData.status === 'in_process') &&
                draft.paymentMethod === 'Boleto'
              ) {
                sessionStorage.removeItem(MP_SIGNUP_DRAFT_KEY);
                setMpPendingPaymentId(String(mpData.id));
                if (mpData.ticketUrl) setMpBoletoTicketUrl(mpData.ticketUrl);
                const res = await registerSaaSAgency({
                  ownerName: draft.ownerName,
                  ownerEmail: draft.ownerEmail,
                  ownerPhone: draft.ownerPhone,
                  password: draft.password,
                  planId: draft.selectedPlanId,
                  paymentMethod: 'Boleto',
                  autoLogin: false,
                  pendingMercadoPagoId: String(mpData.id),
                });
                if (res.success) {
                  setPendingSuccessMsg(res.message);
                }
              }
            })
            .catch(() => {});
        }
      }
    } catch {}
  }, []);

  // Reset generated Mercado Pago sessions if plan or payment method changes
  useEffect(() => {
    setMpPixCharge(null);
    setMpCheckoutUrl('');
    setMpExternalRef('');
    setMpPendingPaymentId('');
    setMpBoletoTicketUrl('');
    setMpStatusNote('');
    setError('');
  }, [selectedPlanId, paymentMethod]);

  const validateCredentialsForm = (): boolean => {
    if (!ownerName.trim() || ownerName.trim().length < 2) {
      setError('Informe seu nome completo.');
      return false;
    }
    if (!ownerEmail.trim() || !ownerEmail.includes('@')) {
      setError('Informe um e-mail válido para criar seu login.');
      return false;
    }
    if (ownerPhone.replace(/\D/g, '').length < 10) {
      setError('Informe um telefone/WhatsApp válido com DDD.');
      return false;
    }
    if (password.trim().length < 4) {
      setError('A senha de acesso deve ter pelo menos 4 caracteres.');
      return false;
    }
    if (password !== confirmPassword) {
      setError('A confirmação de senha não confere.');
      return false;
    }
    return true;
  };

  const triggerLifetimeConfirmation = async (params: {
    name: string;
    email: string;
    pass: string;
    paymentId?: string;
  }) => {
    let emailSent = false;
    let emailConfigured = true;
    let emailMessage = '';

    try {
      const emailRes = await fetch('/api/saas/send-lifetime-welcome-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: params.email.trim(),
          name: params.name.trim(),
          paymentId: params.paymentId || '',
          whatsapp: saasConfig.supportWhatsapp,
        }),
      });
      const data = await emailRes.json().catch(() => null);
      if (data) {
        emailSent = Boolean(data.sent);
        emailConfigured = data.configured !== false;
        emailMessage = typeof data.message === 'string' ? data.message : '';
      }
    } catch {
      emailMessage = 'Não foi possível confirmar o envio do e-mail automático neste instante.';
    }

    setLifetimeSuccess({
      ownerName: params.name.trim(),
      ownerEmail: params.email.trim(),
      ownerPassword: params.pass,
      paymentId: params.paymentId,
      emailSent,
      emailConfigured,
      emailMessage,
    });
  };

  const finalizeRegistration = async (
    verifiedPaymentId?: string,
    pendingPaymentId?: string
  ) => {
    const isLifetimeApproved =
      selectedPlan.id === 'vitalicio_personalizado' &&
      (paymentMethod !== 'Boleto' || Boolean(verifiedPaymentId));

    setIsSubmitting(true);
    const res = await registerSaaSAgency({
      ownerName,
      ownerEmail,
      ownerPhone,
      password,
      planId: selectedPlan.id,
      paymentMethod,
      autoLogin: !isLifetimeApproved,
      verifiedMercadoPagoId: verifiedPaymentId,
      pendingMercadoPagoId: pendingPaymentId,
    });
    setIsSubmitting(false);

    if (!res.success) {
      setError(res.message);
      return;
    }

    try {
      sessionStorage.removeItem(MP_SIGNUP_DRAFT_KEY);
    } catch {}

    if (res.agency && res.agency.subscriptionStatus === 'pending_payment') {
      setPendingSuccessMsg(res.message);
      return;
    }

    if (isLifetimeApproved) {
      await triggerLifetimeConfirmation({
        name: ownerName,
        email: ownerEmail,
        pass: password,
        paymentId: verifiedPaymentId || mpPixCharge?.id || undefined,
      });
    }
  };

  const handleGenerateMercadoPagoPix = async () => {
    setError('');
    setMpStatusNote('');
    if (!validateCredentialsForm()) return;

    setIsLoadingMp(true);
    try {
      const response = await fetch('/api/saas/mercadopago/pix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId: selectedPlan.id,
          planName: selectedPlan.name,
          amount: selectedPlan.price,
          payerEmail: ownerEmail.trim(),
          payerName: ownerName.trim(),
          ownerPhone: ownerPhone.trim(),
        }),
      });
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setError(
          'O servidor de API (/api/saas/mercadopago/pix) não respondeu em JSON. Se você hospedou no Netlify, verifique se a pasta netlify/functions foi publicada com a variável MERCADO_PAGO_ACCESS_TOKEN configurada.'
        );
        return;
      }
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data?.message || 'Não foi possível gerar a cobrança Pix no Mercado Pago.');
        return;
      }
      setMpConfigured(true);
      setMpPixCharge(data);
      setMpStatusNote('Pix gerado! Escaneie o QR Code ou copie o código para pagar. Ativação imediata após compensação.');
    } catch {
      setError('Erro ao conectar com o servidor de pagamento Mercado Pago.');
    } finally {
      setIsLoadingMp(false);
    }
  };

  const checkMercadoPagoPaymentStatus = async (paymentId: string, silent = false) => {
    const cleanId = paymentId.replace(/\D/g, '');
    if (!cleanId) return;
    if (!silent) {
      setIsCheckingMp(true);
      setError('');
    }
    try {
      const response = await fetch(`/api/saas/mercadopago/payment/${cleanId}`);
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (!silent) setError(data?.message || 'Pagamento ainda não localizado.');
        return;
      }
      if (data.status === 'approved') {
        setMpStatusNote('Pagamento aprovado pelo Mercado Pago! Liberando seu acesso agora...');
        await finalizeRegistration(String(data.id));
      } else if (data.status === 'rejected' || data.status === 'cancelled') {
        if (!silent) {
          setError('Este pagamento foi recusado ou cancelado no Mercado Pago. Gere uma nova cobrança ou tente outro cartão.');
        }
      } else if (!silent) {
        if (paymentMethod === 'Boleto') {
          setMpPendingPaymentId(String(data.id));
          if (data.ticketUrl) setMpBoletoTicketUrl(data.ticketUrl);
          setMpStatusNote(
            'Boleto emitido e aguardando pagamento/compensação. Você já pode concluir o registro abaixo e o acesso será liberado assim que compensar.'
          );
        } else {
          setMpStatusNote(
            `Status atual no Mercado Pago: ${
              data.status === 'pending' || data.status === 'in_process'
                ? 'Aguardando confirmação'
                : data.status
            }. Assim que aprovar, o acesso libera automaticamente.`
          );
        }
      }
    } catch {
      if (!silent) setError('Erro ao verificar status no Mercado Pago.');
    } finally {
      if (!silent) setIsCheckingMp(false);
    }
  };

  const checkMercadoPagoReference = async (extRef: string, silent = false) => {
    if (!extRef) return;
    if (!silent) {
      setIsCheckingMp(true);
      setError('');
    }
    try {
      const response = await fetch(
        `/api/saas/mercadopago/check-reference/${encodeURIComponent(extRef)}`
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.found) {
        if (!silent) {
          setMpStatusNote(
            paymentMethod === 'Boleto'
              ? 'Ainda não identificamos o boleto emitido no link. Abra o link do Mercado Pago acima para gerar o boleto.'
              : 'Pagamento ainda não finalizado no link do Mercado Pago. Conclua o checkout e clique em Verificar novamente.'
          );
        }
        return;
      }

      if (data.status === 'approved') {
        setMpStatusNote('Pagamento aprovado pelo Mercado Pago! Liberando seu acesso imediatamente...');
        await finalizeRegistration(String(data.id));
      } else if (data.status === 'rejected' || data.status === 'cancelled') {
        setError('Pagamento recusado ou cancelado no cartão. Tente novamente no link do Mercado Pago ou use Pix.');
      } else if (data.status === 'pending' || data.status === 'in_process') {
        setMpPendingPaymentId(String(data.id));
        if (data.ticketUrl) setMpBoletoTicketUrl(data.ticketUrl);
        if (paymentMethod === 'Boleto' || data.paymentTypeId === 'ticket') {
          setMpStatusNote(
            `Boleto #${data.id} gerado no Mercado Pago! Clique em "Registrar Pedido e Aguardar Compensação" — seu acesso será liberado somente após o pagamento do boleto.`
          );
        } else if (!silent) {
          setMpStatusNote(
            `Pagamento #${data.id} em análise (${data.status}). Assim que o cartão aprovar, o acesso libera automaticamente.`
          );
        }
      }
    } catch {
      if (!silent) setError('Erro ao consultar pagamento no Mercado Pago.');
    } finally {
      if (!silent) setIsCheckingMp(false);
    }
  };

  // Auto-poll generated Mercado Pago Pix every 5 seconds
  useEffect(() => {
    if (!mpPixCharge?.id || mpPixCharge.status === 'approved') return;
    const interval = setInterval(() => {
      checkMercadoPagoPaymentStatus(mpPixCharge.id, true);
    }, 5000);
    return () => clearInterval(interval);
  }, [mpPixCharge?.id, mpPixCharge?.status, ownerName, ownerEmail, ownerPhone, password, selectedPlanId]);

  // Auto-poll Checkout Pro reference (Cartão de Crédito or Boleto) every 5 seconds
  useEffect(() => {
    if (!mpExternalRef || pendingSuccessMsg) return;
    const interval = setInterval(() => {
      checkMercadoPagoReference(mpExternalRef, true);
    }, 5000);
    return () => clearInterval(interval);
  }, [mpExternalRef, pendingSuccessMsg, ownerName, ownerEmail, ownerPhone, password, selectedPlanId, paymentMethod]);

  const handleGenerateCheckoutProLink = async (methodOverride?: PaymentMethod) => {
    setError('');
    setMpStatusNote('');
    if (!validateCredentialsForm()) return;

    const targetMethod = methodOverride || paymentMethod;
    setIsLoadingMp(true);
    try {
      const response = await fetch('/api/saas/mercadopago/preference', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId: selectedPlan.id,
          planName: selectedPlan.name,
          amount: selectedPlan.price,
          payerEmail: ownerEmail.trim(),
          payerName: ownerName.trim(),
          paymentMethod: targetMethod,
        }),
      });
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setError(
          'O servidor de API (/api/saas/mercadopago/preference) não respondeu em JSON. Se hospedou no Netlify, verifique se a pasta netlify/functions foi publicada e adicione MERCADO_PAGO_ACCESS_TOKEN nas Environment Variables.'
        );
        return;
      }
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.initPoint) {
        setError(data?.message || 'Não foi possível criar o link de checkout no Mercado Pago.');
        return;
      }
      setMpConfigured(true);

      try {
        sessionStorage.setItem(
          MP_SIGNUP_DRAFT_KEY,
          JSON.stringify({
            ownerName,
            ownerEmail,
            ownerPhone,
            password,
            selectedPlanId,
            paymentMethod: targetMethod,
          })
        );
      } catch {}

      setMpCheckoutUrl(data.initPoint);
      if (data.externalReference) {
        setMpExternalRef(data.externalReference);
      }
      setMpStatusNote(
        targetMethod === 'Boleto'
          ? 'Link do Boleto Mercado Pago pronto! Clique no botão azul abaixo para emitir o boleto. O acesso será liberado após a compensação.'
          : 'Link seguro do Mercado Pago gerado! Clique no botão abaixo para pagar com Cartão — após aprovação o acesso libera automaticamente.'
      );
    } catch {
      setError('Erro ao gerar o link de pagamento no Mercado Pago.');
    } finally {
      setIsLoadingMp(false);
    }
  };

  const handleCopyPix = (textToCopy?: string) => {
    const val = textToCopy || saasConfig.pixKey;
    if (!val) return;
    navigator.clipboard.writeText(val);
    setCopiedPix(true);
    setTimeout(() => setCopiedPix(false), 2000);
  };

  const whatsappCheckoutUrl = buildWhatsAppLink(
    saasConfig.supportWhatsapp,
    `Olá equipe ${saasConfig.brandName}! Quero concluir minha assinatura.\nPlano escolhido: *${selectedPlan?.name}* (${formatBRL(selectedPlan?.price)}${selectedPlan?.recurringMonthly ? ` + ${formatBRL(selectedPlan.recurringMonthly)}/mês` : ''}).\nForma: ${paymentMethod}\nMeu nome: ${ownerName || 'Não informado'}\nE-mail: ${ownerEmail || '-'}`
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!validateCredentialsForm()) return;

    // 1. Pix flow: always trigger Mercado Pago Pix generation / verification first
    if (paymentMethod === 'Pix') {
      if (!mpPixCharge) {
        await handleGenerateMercadoPagoPix();
        return;
      }
      await checkMercadoPagoPaymentStatus(mpPixCharge.id, false);
      return;
    }

    // 2. Cartão de Crédito flow: always generate Checkout Pro link or verify approval
    if (paymentMethod === 'Cartão de Crédito') {
      if (mpPaymentIdInput.trim()) {
        await checkMercadoPagoPaymentStatus(mpPaymentIdInput.trim(), false);
        return;
      }
      if (!mpCheckoutUrl) {
        await handleGenerateCheckoutProLink('Cartão de Crédito');
        return;
      }
      if (mpExternalRef) {
        await checkMercadoPagoReference(mpExternalRef, false);
        return;
      }
      setError('Conclua o pagamento no link do Mercado Pago para liberar o acesso imediato.');
      return;
    }

    // 3. Boleto flow: NEVER activates immediately — generates Boleto or registers as pending_payment
    if (paymentMethod === 'Boleto') {
      if (mpConfigured && !mpCheckoutUrl && !mpPendingPaymentId) {
        await handleGenerateCheckoutProLink('Boleto');
        return;
      }
      await finalizeRegistration(undefined, mpPendingPaymentId || undefined);
      return;
    }

    await finalizeRegistration();
  };

  return (
    <div className="relative min-h-screen bg-[#F4F8FF] text-slate-900 flex flex-col overflow-x-hidden">
      {/* Medium drifting airplanes behind page content */}
      <BackgroundAirplanes />

      {/* Accent Top Bar */}
      <div className="relative z-10 h-1.5 w-full bg-gradient-to-r from-[#FF6B00] via-[#FFA800] to-[#0066FF]" />

      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-blue-100 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setAuthScreen('login')}
            className="flex items-center gap-2 text-left"
          >
            <RaonLogo size="sm" />
          </button>

          <div className="flex items-center gap-2.5">
            <a
              href={whatsappCheckoutUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#25D366]/40 bg-[#25D366]/10 px-3.5 py-2 text-xs font-bold text-[#128C7E] hover:bg-[#25D366] hover:text-white transition-colors whitespace-nowrap"
            >
              <WhatsAppIcon className="h-4 w-4" />
              <span>Falar com Comercial</span>
            </a>

            <button
              type="button"
              onClick={() => setAuthScreen('login')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-[#0066FF] hover:text-[#0066FF] transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Já sou cliente</span>
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:py-10">
        {lifetimeSuccess ? (
          <div className="mx-auto max-w-2xl rounded-3xl border-2 border-emerald-200 bg-white p-8 sm:p-10 shadow-xl text-center space-y-6">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-emerald-500 to-emerald-600 text-white shadow-lg">
              <Crown className="h-10 w-10" />
            </div>

            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                Pagamento Aprovado · Plano Vitalício Personalizado
              </span>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
                Parabéns, {lifetimeSuccess.ownerName.split(' ')[0]}! Seu sistema exclusivo vai começar!
              </h1>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl mx-auto">
                Recebemos a confirmação do seu pagamento do <strong>Aplicativo Próprio Completo e Personalizado (Vitalício)</strong>. Clique no botão do WhatsApp abaixo para falar diretamente com a nossa equipe e iniciarmos a criação do seu sistema personalizado!
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left text-xs space-y-2">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">E-mail cadastrado:</span>
                <strong className="text-slate-900 break-all">{lifetimeSuccess.ownerEmail}</strong>
              </div>
              {lifetimeSuccess.paymentId && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Pagamento Mercado Pago:</span>
                  <strong className="font-mono text-[#0066FF]">#{lifetimeSuccess.paymentId}</strong>
                </div>
              )}
              <div className="pt-2 border-t border-slate-200 flex items-start gap-2">
                <Mail className={`h-4 w-4 shrink-0 mt-0.5 ${lifetimeSuccess.emailSent ? 'text-emerald-600' : 'text-amber-600'}`} />
                <span className={lifetimeSuccess.emailSent ? 'text-emerald-800 font-semibold' : 'text-amber-900'}>
                  {lifetimeSuccess.emailSent
                    ? `Enviamos automaticamente uma mensagem de agradecimento para ${lifetimeSuccess.ownerEmail} confirmando que vamos produzir um app personalizado e de alta qualidade para você.`
                    : lifetimeSuccess.emailMessage ||
                      'Sua confirmação foi registrada! Clique no WhatsApp abaixo para já iniciar a personalização.'}
                </span>
              </div>
            </div>

            <a
              href={buildWhatsAppLink(
                saasConfig.supportWhatsapp,
                `Olá equipe ${saasConfig.brandName}! Acabei de pagar e ter aprovado o *Aplicativo Próprio Completo e Personalizado (Vitalício)*.\nMeu nome: ${lifetimeSuccess.ownerName}\nE-mail: ${lifetimeSuccess.ownerEmail}${lifetimeSuccess.paymentId ? `\nPagamento Mercado Pago: #${lifetimeSuccess.paymentId}` : ''}\nQuero iniciar a criação do meu sistema personalizado!`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex min-h-[54px] items-center justify-center gap-2.5 rounded-2xl bg-[#25D366] px-6 py-4 text-base font-extrabold text-white shadow-lg hover:bg-[#1EBE5D] transition-all active:scale-[0.98]"
            >
              <WhatsAppIcon className="h-5 w-5" />
              <span>Chamar no WhatsApp para Criar Meu Sistema</span>
            </a>

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="button"
                disabled={isEnteringAccount}
                onClick={async () => {
                  setIsEnteringAccount(true);
                  const res = await login(
                    lifetimeSuccess.ownerEmail,
                    lifetimeSuccess.ownerPassword,
                    'admin'
                  );
                  setIsEnteringAccount(false);
                  if (!res.success) {
                    setAuthScreen('login');
                  }
                }}
                className="flex-1 inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#071936] px-5 py-3 text-xs sm:text-sm font-bold text-white hover:bg-[#0B234A] disabled:opacity-60"
              >
                <span>{isEnteringAccount ? 'Entrando...' : 'Configurar Minha Agência Agora'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setAuthScreen('login')}
                className="min-h-[46px] rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                Ir para Login
              </button>
            </div>
          </div>
        ) : pendingSuccessMsg ? (
          <div className="mx-auto max-w-xl rounded-3xl border border-amber-200 bg-white p-8 shadow-lg text-center space-y-5">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-600">
              <Clock className="h-8 w-8" />
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              {paymentMethod === 'Boleto'
                ? 'Boleto Registrado — Aguardando Compensação'
                : 'Pedido de Assinatura Registrado!'}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {pendingSuccessMsg} Assim que o pagamento for confirmado, entre em <strong>"Já sou cliente"</strong> com seu e-mail e senha para configurar sua agência.
            </p>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">E-mail cadastrado:</span>
                <strong className="text-slate-900">{ownerEmail}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Plano selecionado:</span>
                <strong className="text-slate-900">{selectedPlan?.name}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Valor:</span>
                <strong className="text-[#0066FF] tabular-nums">{formatBRL(selectedPlan?.price)}</strong>
              </div>
              {mpPendingPaymentId && (
                <div className="flex justify-between">
                  <span className="text-slate-500">ID Mercado Pago:</span>
                  <strong className="font-mono text-slate-900">#{mpPendingPaymentId}</strong>
                </div>
              )}
            </div>

            {mpBoletoTicketUrl && /^https:\/\//i.test(mpBoletoTicketUrl) && (
              <a
                href={mpBoletoTicketUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0066FF] px-4 py-3 text-sm font-bold text-white hover:bg-[#0052CC]"
              >
                <FileText className="h-4 w-4" />
                <span>Abrir / Imprimir Boleto no Mercado Pago</span>
              </a>
            )}

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <a
                href={whatsappCheckoutUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-sm font-bold text-white hover:bg-[#1EBE5D]"
              >
                <WhatsAppIcon className="h-4 w-4" />
                <span>Enviar Comprovante no WhatsApp</span>
              </a>
              <button
                type="button"
                onClick={() => setAuthScreen('login')}
                className="flex-1 min-h-[44px] rounded-xl bg-[#071936] px-4 py-3 text-sm font-bold text-white hover:bg-[#0B234A]"
              >
                Ir para Tela de Login
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Hero Intro */}
            <div className="max-w-3xl space-y-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#FF6B00]">
                Quero ser cliente · Planos Raon System
              </span>
              <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 [text-wrap:balance]">
                {saasConfig.checkoutHeadline}
              </h1>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                {saasConfig.checkoutSubheadline}
              </p>
            </div>

            {/* Step 1: Choose Plan (3 Requested Options) */}
            <section className="space-y-3">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-700">
                1. Escolha o plano ideal para sua agência
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {saasConfig.plans.map(plan => {
                  const isSelected = plan.id === selectedPlan?.id;
                  const hasSetupAndMonthly =
                    typeof plan.setupFee === 'number' &&
                    plan.setupFee > 0 &&
                    typeof plan.recurringMonthly === 'number' &&
                    plan.recurringMonthly > 0;
                  const isLifetime = plan.recurringMonthly === 0 && (plan.setupFee || 0) > 0;

                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => setSelectedPlanId(plan.id)}
                      className={`text-left flex flex-col justify-between rounded-2xl border p-5 transition-all ${
                        isSelected
                          ? 'border-2 border-[#0066FF] bg-white shadow-md ring-2 ring-blue-100'
                          : 'border-slate-200 bg-white hover:border-blue-300'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            {(plan.badge || plan.highlight) && (
                              <span
                                className={`inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wide mb-1 ${
                                  plan.highlight
                                    ? 'text-[#FF6B00]'
                                    : isLifetime
                                    ? 'text-emerald-600'
                                    : 'text-[#0066FF]'
                                }`}
                              >
                                <Sparkles className="h-3 w-3" />
                                {plan.badge || 'Mais escolhido'}
                              </span>
                            )}
                            <h3 className="text-base font-extrabold text-slate-900">{plan.name}</h3>
                          </div>
                          <div
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                              isSelected
                                ? 'border-[#0066FF] bg-[#0066FF] text-white'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {isSelected && <Check className="h-3 w-3" />}
                          </div>
                        </div>

                        <div>
                          <div className="flex items-baseline gap-1 flex-wrap">
                            <span className="text-2xl sm:text-3xl font-black text-slate-900 tabular-nums">
                              {formatBRL(plan.price)}
                            </span>
                            <span className="text-xs font-semibold text-slate-500">
                              {plan.periodLabel}
                            </span>
                          </div>

                          {hasSetupAndMonthly && (
                            <p className="mt-1 text-xs font-extrabold text-[#0066FF]">
                              + Mensalidade de {formatBRL(plan.recurringMonthly)}/mês
                            </p>
                          )}
                          {isLifetime && (
                            <p className="mt-1 text-xs font-extrabold text-emerald-700">
                              Sem mensalidade · Manutenção vitalícia
                            </p>
                          )}
                          {!hasSetupAndMonthly && !isLifetime && (
                            <p className="mt-1 text-xs font-bold text-slate-500">
                              Sem taxa de implantação
                            </p>
                          )}
                        </div>

                        <p className="text-xs text-slate-600 leading-relaxed">{plan.description}</p>

                        <ul className="space-y-1.5 pt-2 border-t border-slate-100">
                          {plan.features.map((feat, idx) => (
                            <li key={idx} className="flex items-start gap-2 text-xs text-slate-700">
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                              <span>{feat}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Step 2: Account Creation + Payment */}
            <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: Credentials & Owner Info */}
              <div className="lg:col-span-7 rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-xs space-y-5">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    2. Crie seu login de acesso da agência
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    No Pix ou Cartão aprovado, você já entra imediatamente após o pagamento. No Boleto, o acesso libera após a compensação.
                  </p>
                </div>

                {error && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-700">
                    {error}
                  </div>
                )}

                {mpStatusNote && (
                  <div className="rounded-xl border border-blue-200 bg-blue-50 p-3.5 text-xs font-semibold text-blue-900">
                    {mpStatusNote}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Seu Nome Completo (Dono / Gestor da Agência) *
                    </label>
                    <div className="relative">
                      <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#0066FF]" />
                      <input
                        type="text"
                        required
                        value={ownerName}
                        onChange={e => setOwnerName(e.target.value)}
                        placeholder="Ex: Maria Clara Almeida"
                        className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm focus:border-[#0066FF] focus:outline-hidden"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      E-mail de Login *
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#0066FF]" />
                      <input
                        type="email"
                        required
                        value={ownerEmail}
                        onChange={e => setOwnerEmail(e.target.value)}
                        placeholder="contato@suaagencia.com.br"
                        className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm focus:border-[#0066FF] focus:outline-hidden"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      WhatsApp / Telefone *
                    </label>
                    <div className="relative">
                      <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#0066FF]" />
                      <input
                        type="tel"
                        required
                        value={ownerPhone}
                        onChange={e => setOwnerPhone(formatPhoneBR(e.target.value))}
                        placeholder="(82) 99999-0000"
                        className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm focus:border-[#0066FF] focus:outline-hidden"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Crie sua Senha *
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#0066FF]" />
                      <input
                        type="password"
                        required
                        minLength={4}
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        placeholder="Mínimo 4 caracteres"
                        className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm focus:border-[#0066FF] focus:outline-hidden"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Confirmar Senha *
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#0066FF]" />
                      <input
                        type="password"
                        required
                        minLength={4}
                        value={confirmPassword}
                        onChange={e => setConfirmPassword(e.target.value)}
                        placeholder="Repita a senha"
                        className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm focus:border-[#0066FF] focus:outline-hidden"
                      />
                    </div>
                  </div>
                </div>

                {/* Payment Method Selector */}
                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h3 className="text-sm font-extrabold text-slate-900">
                      3. Forma de Pagamento
                    </h3>
                    {mpConfigured ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 border border-sky-200 px-2.5 py-0.5 text-[11px] font-bold text-[#0066FF]">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Mercado Pago Ativo
                      </span>
                    ) : mpStatusChecked ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                        <Clock className="h-3.5 w-3.5" />
                        Chave MP pendente no servidor/host
                      </span>
                    ) : null}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {[
                      {
                        id: 'Pix' as PaymentMethod,
                        label: 'Pix Instantâneo',
                        icon: QrCode,
                        hint: 'QR Code + Copia e Cola',
                      },
                      {
                        id: 'Cartão de Crédito' as PaymentMethod,
                        label: 'Cartão de Crédito',
                        icon: CreditCard,
                        hint: 'Imediata se aprovado',
                      },
                      {
                        id: 'Boleto' as PaymentMethod,
                        label: 'Boleto Bancário',
                        icon: FileText,
                        hint: 'Libera após compensar',
                      },
                    ].map(opt => {
                      const Icon = opt.icon;
                      const active = paymentMethod === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPaymentMethod(opt.id)}
                          className={`flex items-center gap-2.5 rounded-xl border p-3 text-left transition-all min-h-[56px] ${
                            active
                              ? 'border-[#0066FF] bg-blue-50/70 text-[#071936] ring-1 ring-[#0066FF]'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          <Icon className={`h-5 w-5 shrink-0 ${active ? 'text-[#0066FF]' : 'text-slate-400'}`} />
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold truncate">{opt.label}</p>
                            <p className="text-[11px] text-slate-500 truncate">{opt.hint}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Dynamic Payment Instructions (Always shows Mercado Pago QR Code / Checkout Pro controls!) */}
                  {paymentMethod === 'Pix' && (
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-3">
                      {mpPixCharge ? (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-emerald-900">
                              Pix Mercado Pago · Cobrança #{mpPixCharge.id}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                              <RefreshCw className="h-3 w-3 animate-spin" />
                              Aguardando Pix
                            </span>
                          </div>

                          {mpPixCharge.qrCodeBase64 && (
                            <div className="flex justify-center">
                              <div className="rounded-2xl border border-emerald-200 bg-white p-3 shadow-xs">
                                <img
                                  src={`data:image/png;base64,${mpPixCharge.qrCodeBase64}`}
                                  alt="QR Code Pix Mercado Pago"
                                  className="h-44 w-44 object-contain"
                                />
                              </div>
                            </div>
                          )}

                          {mpPixCharge.qrCode && (
                            <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-white px-3 py-2">
                              <code className="text-[11px] font-mono font-bold text-slate-900 truncate">
                                {mpPixCharge.qrCode}
                              </code>
                              <button
                                type="button"
                                onClick={() => handleCopyPix(mpPixCharge.qrCode)}
                                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                              >
                                {copiedPix ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                                <span>{copiedPix ? 'Copiado!' : 'Copia e Cola'}</span>
                              </button>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => checkMercadoPagoPaymentStatus(mpPixCharge.id, false)}
                              disabled={isCheckingMp}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
                            >
                              <RefreshCw className={`h-3.5 w-3.5 ${isCheckingMp ? 'animate-spin' : ''}`} />
                              <span>{isCheckingMp ? 'Verificando...' : 'Já paguei — Verificar agora'}</span>
                            </button>

                            {mpPixCharge.ticketUrl && (
                              <a
                                href={mpPixCharge.ticketUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800 hover:underline"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                                <span>Abrir recibo Mercado Pago</span>
                              </a>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-emerald-900">
                              Pix Mercado Pago · Ativação Imediata
                            </span>
                            <span className="text-[11px] font-bold text-emerald-700">
                              QR Code + Copia e Cola
                            </span>
                          </div>
                          <p className="text-xs text-emerald-900 leading-relaxed">
                            Preencha seus dados acima e gere o <strong>QR Code e Pix Copia e Cola oficial</strong> do Mercado Pago no valor de{' '}
                            <strong>{formatBRL(selectedPlan?.price)}</strong>. Assim que o Pix for pago, o acesso é liberado na hora.
                          </p>
                          <button
                            type="button"
                            onClick={handleGenerateMercadoPagoPix}
                            disabled={isLoadingMp}
                            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60"
                          >
                            <QrCode className="h-4 w-4" />
                            <span>{isLoadingMp ? 'Gerando Pix Mercado Pago...' : 'Gerar QR Code Pix Agora'}</span>
                          </button>

                          {mpStatusChecked && !mpConfigured && (
                            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-[11px] text-amber-950 space-y-1.5">
                              <p className="font-bold">
                                Se o site estiver hospedado no Netlify ou outro servidor externo:
                              </p>
                              <p>
                                Adicione a variável de ambiente{' '}
                                <code className="rounded bg-white px-1.5 py-0.5 font-mono font-bold">
                                  MERCADO_PAGO_ACCESS_TOKEN
                                </code>{' '}
                                nas configurações do Netlify (<strong>Site configuration → Environment variables</strong>) com seu Access Token de Produção do Mercado Pago e faça um novo deploy.
                              </p>
                              {saasConfig.pixKey && (
                                <div className="pt-1.5 border-t border-amber-200 flex items-center justify-between gap-2">
                                  <span className="truncate font-mono font-semibold">
                                    Chave Pix alternativa ({saasConfig.pixKeyType}): {saasConfig.pixKey}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleCopyPix()}
                                    className="shrink-0 rounded-lg bg-amber-700 px-2.5 py-1 text-[10px] font-bold text-white"
                                  >
                                    {copiedPix ? 'Copiado!' : 'Copiar Chave'}
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {paymentMethod === 'Cartão de Crédito' && (
                    <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-900">
                          Cartão de Crédito Mercado Pago · Ativação Imediata se Aprovado
                        </span>
                        <span className="text-xs font-bold text-[#0066FF] tabular-nums">
                          {formatBRL(selectedPlan?.price)}
                        </span>
                      </div>

                      <div className="space-y-3">
                        {!mpCheckoutUrl ? (
                          <button
                            type="button"
                            onClick={() => handleGenerateCheckoutProLink('Cartão de Crédito')}
                            disabled={isLoadingMp}
                            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0066FF] px-4 py-2.5 text-xs font-extrabold text-white hover:bg-[#0052CC] disabled:opacity-60"
                          >
                            <CreditCard className="h-4 w-4" />
                            <span>
                              {isLoadingMp
                                ? 'Gerando checkout de cartão...'
                                : 'Gerar Link de Pagamento com Cartão'}
                            </span>
                          </button>
                        ) : (
                          <div className="space-y-2.5">
                            <a
                              href={mpCheckoutUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#0066FF] px-5 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-[#0052CC]"
                            >
                              <ExternalLink className="h-4 w-4" />
                              <span>Abrir Pagamento com Cartão no Mercado Pago</span>
                            </a>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700">
                                <RefreshCw className="h-3 w-3 animate-spin" />
                                Aguardando aprovação do cartão...
                              </span>
                              {mpExternalRef && (
                                <button
                                  type="button"
                                  onClick={() => checkMercadoPagoReference(mpExternalRef, false)}
                                  disabled={isCheckingMp}
                                  className="rounded-lg border border-blue-300 bg-white px-2.5 py-1 text-[11px] font-bold text-[#0066FF] hover:bg-blue-50"
                                >
                                  {isCheckingMp ? 'Verificando...' : 'Verificar aprovação agora'}
                                </button>
                              )}
                            </div>
                          </div>
                        )}

                        <div className="pt-2 border-t border-blue-200/70 space-y-1.5">
                          <label className="block text-[11px] font-semibold text-slate-700">
                            Se já concluiu no Mercado Pago e quiser validar pelo nº do comprovante:
                          </label>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              inputMode="numeric"
                              value={mpPaymentIdInput}
                              onChange={e => setMpPaymentIdInput(e.target.value.replace(/\D/g, ''))}
                              placeholder="Ex: 1234567890"
                              className="flex-1 rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs font-mono"
                            />
                            <button
                              type="button"
                              onClick={() => checkMercadoPagoPaymentStatus(mpPaymentIdInput, false)}
                              disabled={!mpPaymentIdInput.trim() || isCheckingMp}
                              className="rounded-xl bg-[#071936] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#0B234A] disabled:opacity-50"
                            >
                              Validar
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {paymentMethod === 'Boleto' && (
                    <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 space-y-3 text-xs text-slate-700">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-amber-900">
                          Boleto Bancário · Liberação Somente Após Pagamento
                        </span>
                        <span className="text-[11px] font-bold text-amber-800">
                          Compensação bancária
                        </span>
                      </div>
                      <p className="leading-relaxed text-amber-950">
                        Importante: no pagamento por <strong>Boleto</strong>, sua conta fica registrada como aguardando compensação e o acesso ao aplicativo será liberado <strong>somente após a confirmação do recebimento</strong>.
                      </p>

                      <div className="space-y-2.5">
                        {!mpCheckoutUrl ? (
                          <button
                            type="button"
                            onClick={() => handleGenerateCheckoutProLink('Boleto')}
                            disabled={isLoadingMp}
                            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#071936] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#0B234A] disabled:opacity-60"
                          >
                            <FileText className="h-4 w-4" />
                            <span>
                              {isLoadingMp ? 'Gerando link do boleto...' : 'Gerar Boleto no Mercado Pago'}
                            </span>
                          </button>
                        ) : (
                          <div className="space-y-2">
                            <a
                              href={mpCheckoutUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#071936] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[#0B234A]"
                            >
                              <ExternalLink className="h-4 w-4" />
                              <span>Abrir e Imprimir Boleto no Mercado Pago</span>
                            </a>
                            {mpPendingPaymentId && (
                              <p className="text-[11px] font-bold text-emerald-800">
                                Boleto #{mpPendingPaymentId} identificado! Finalize no botão ao lado para deixar sua conta pronta aguardando compensação.
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Summary & Confirm CTA */}
              <div className="lg:col-span-5 rounded-3xl bg-gradient-to-br from-[#071936] via-[#0B234A] to-[#0042A6] p-6 sm:p-8 text-white shadow-xl space-y-6 lg:sticky lg:top-24">
                <div className="space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#FFA800]">
                    Resumo do Pedido
                  </span>
                  <h3 className="text-xl font-extrabold">{selectedPlan?.name}</h3>
                  <p className="text-xs text-sky-100/80">{selectedPlan?.description}</p>
                </div>

                <div className="rounded-2xl bg-white/10 border border-white/15 p-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between text-sky-100">
                    <span>
                      {selectedPlan?.id === 'mensal_com_implantacao'
                        ? 'Taxa de implantação'
                        : selectedPlan?.id === 'vitalicio_personalizado'
                        ? 'Pagamento único vitalício'
                        : 'Valor do plano'}
                    </span>
                    <span className="font-bold text-white tabular-nums">{formatBRL(selectedPlan?.price)}</span>
                  </div>

                  <div className="flex items-center justify-between text-sky-100">
                    <span>Mensalidade recorrente</span>
                    <span className="font-semibold text-white tabular-nums">
                      {selectedPlan?.recurringMonthly === 0
                        ? 'R$ 0,00 (Sem mensalidade)'
                        : `${formatBRL(selectedPlan?.recurringMonthly ?? selectedPlan?.price)}/mês`}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-sky-100">
                    <span>Forma de pagamento</span>
                    <span className="font-semibold text-[#FFA800]">{paymentMethod}</span>
                  </div>

                  <div className="flex items-center justify-between text-sky-100">
                    <span>Ativação do sistema</span>
                    <span className="font-semibold text-white">
                      {paymentMethod === 'Boleto'
                        ? 'Após compensar boleto'
                        : 'Imediata ao aprovar'}
                    </span>
                  </div>

                  <div className="pt-2.5 border-t border-white/15 flex items-baseline justify-between">
                    <span className="font-bold text-white">Total a pagar agora</span>
                    <span className="text-2xl font-black text-white tabular-nums">
                      {formatBRL(selectedPlan?.price)}
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || isLoadingMp || isCheckingMp}
                  className="w-full flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#FF6B00] to-[#FF9500] px-5 py-3.5 text-sm font-extrabold text-white shadow-lg hover:from-[#E55A00] hover:to-[#FF8500] transition-all active:scale-[0.98] disabled:opacity-60"
                >
                  <span>
                    {isSubmitting
                      ? 'Processando...'
                      : paymentMethod === 'Pix' && !mpPixCharge
                      ? 'Gerar QR Code Pix Mercado Pago'
                      : paymentMethod === 'Pix' && mpPixCharge
                      ? 'Verificar Pagamento Pix e Liberar'
                      : paymentMethod === 'Cartão de Crédito' && !mpCheckoutUrl
                      ? 'Gerar Pagamento com Cartão'
                      : paymentMethod === 'Cartão de Crédito'
                      ? 'Verificar Aprovação do Cartão'
                      : paymentMethod === 'Boleto' && !mpCheckoutUrl && !mpPendingPaymentId
                      ? 'Gerar Boleto Mercado Pago'
                      : 'Registrar Pedido e Aguardar Boleto'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>

                <a
                  href={whatsappCheckoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#25D366]/50 bg-[#25D366]/15 px-4 py-2.5 text-xs font-bold text-white hover:bg-[#25D366] transition-colors"
                >
                  <WhatsAppIcon className="h-4 w-4" />
                  <span>Tirar dúvidas no WhatsApp</span>
                </a>

                <div className="flex items-center justify-center gap-2 text-[11px] text-sky-200/80 pt-1">
                  <ShieldCheck className="h-4 w-4 text-[#FFA800] shrink-0" />
                  <span>Pagamento processado via Mercado Pago com isolamento por agência</span>
                </div>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import {
  Building2,
  ShieldCheck,
  Search,
  Eye,
  Compass,
  Users,
  CheckCircle2,
  Clock,
  Ban,
  Settings,
  Lock,
  Trash2,
  Save,
  CreditCard,
  MapPin,
  Mail,
  Phone,
  QrCode,
  Bell,
  RefreshCw,
  CheckCheck,
  FileText,
  Layers,
  Rocket,
  Crown,
  FilterX,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AgencyAccount, SubscriptionStatus } from '../../types';
import { formatBRL, formatDateBR, formatPhoneBR, buildWhatsAppLink } from '../../lib/utils';
import { WhatsAppIcon } from '../common/WhatsAppIcon';

export const RaonAdminView: React.FC = () => {
  const {
    agencies,
    viewingAgencyId,
    selectAgencyForAdmin,
    saasFilterPreset,
    setSaasFilterPreset,
    getAgencyStats,
    updateAgencySubscriptionStatus,
    deleteAgencyAccount,
    saasConfig,
    updateSaasConfig,
    setupRaonAdminPassword,
    saasNotifications,
    unreadNotificationsCount,
    refreshSaasAdminFeed,
    markSaasNotificationsRead,
  } = useApp();

  const [tab, setTab] = useState<'agencies' | 'notifications' | 'checkout_settings'>('agencies');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SubscriptionStatus>(
    saasFilterPreset.status || 'all'
  );
  const [paymentFilter, setPaymentFilter] = useState<string>(
    saasFilterPreset.paymentMethod || 'all'
  );
  const [planFilter, setPlanFilter] = useState<string>(saasFilterPreset.planId || 'all');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isRefreshingFeed, setIsRefreshingFeed] = useState(false);

  useEffect(() => {
    setStatusFilter(saasFilterPreset.status || 'all');
    setPaymentFilter(saasFilterPreset.paymentMethod || 'all');
    setPlanFilter(saasFilterPreset.planId || 'all');
  }, [saasFilterPreset]);

  // SaaS Payment Page Configuration State
  const [cfgBrand, setCfgBrand] = useState(saasConfig.brandName);
  const [cfgHeadline, setCfgHeadline] = useState(saasConfig.checkoutHeadline);
  const [cfgSubheadline, setCfgSubheadline] = useState(saasConfig.checkoutSubheadline);
  const [cfgWhatsapp, setCfgWhatsapp] = useState(saasConfig.supportWhatsapp);
  const [cfgEmail, setCfgEmail] = useState(saasConfig.supportEmail);
  const [cfgPixType, setCfgPixType] = useState(saasConfig.pixKeyType);
  const [cfgPixKey, setCfgPixKey] = useState(saasConfig.pixKey);
  const [cfgBankInfo, setCfgBankInfo] = useState(saasConfig.bankInfo);
  const [cfgExternalUrl, setCfgExternalUrl] = useState(saasConfig.externalCheckoutUrl || '');
  const [cfgAutoActivate, setCfgAutoActivate] = useState(saasConfig.autoActivateOnCheckout);
  const [cfgPlans, setCfgPlans] = useState(saasConfig.plans);

  // Password Change for Raon Admin
  const [newAdminPwd, setNewAdminPwd] = useState('');
  const [mpConfigured, setMpConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/saas/mercadopago/status')
      .then(r => (r.ok ? r.json() : { configured: false }))
      .then(data => {
        if (active) setMpConfigured(Boolean(data?.configured));
      })
      .catch(() => {
        if (active) setMpConfigured(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const showToast = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 3500);
  };

  const filteredAgencies = agencies.filter(ag => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      ag.agencyName.toLowerCase().includes(q) ||
      ag.ownerName.toLowerCase().includes(q) ||
      ag.ownerEmail.toLowerCase().includes(q) ||
      ag.documentNumber.toLowerCase().includes(q) ||
      ag.city.toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'all' || ag.subscriptionStatus === statusFilter;
    const matchesPayment =
      paymentFilter === 'all' || (ag.paymentMethod || 'Pix') === paymentFilter;
    const matchesPlan = planFilter === 'all' || ag.planId === planFilter;
    return matchesSearch && matchesStatus && matchesPayment && matchesPlan;
  });

  const activeAgenciesCount = agencies.filter(a => a.subscriptionStatus === 'active').length;
  const pendingAgenciesCount = agencies.filter(a => a.subscriptionStatus === 'pending_payment').length;
  const paidPixCount = agencies.filter(
    a => a.subscriptionStatus === 'active' && (a.paymentMethod || 'Pix') === 'Pix'
  ).length;
  const paidCardCount = agencies.filter(
    a => a.subscriptionStatus === 'active' && a.paymentMethod === 'Cartão de Crédito'
  ).length;
  const boletoCount = agencies.filter(a => a.paymentMethod === 'Boleto').length;
  const planNoSetupCount = agencies.filter(a => a.planId === 'mensal_sem_implantacao').length;
  const planWithSetupCount = agencies.filter(a => a.planId === 'mensal_com_implantacao').length;
  const planCustomAppCount = agencies.filter(a => a.planId === 'vitalicio_personalizado').length;

  const hasActiveFilters =
    statusFilter !== 'all' || paymentFilter !== 'all' || planFilter !== 'all' || search.trim() !== '';

  const applyFilterPreset = (preset: {
    status?: 'all' | SubscriptionStatus;
    paymentMethod?: string;
    planId?: string;
  }) => {
    setTab('agencies');
    const next = {
      status: preset.status || 'all',
      paymentMethod: preset.paymentMethod || 'all',
      planId: preset.planId || 'all',
    };
    setSaasFilterPreset(next);
    setStatusFilter(next.status);
    setPaymentFilter(next.paymentMethod);
    setPlanFilter(next.planId);
  };

  const clearAllFilters = () => {
    setSearch('');
    applyFilterPreset({ status: 'all', paymentMethod: 'all', planId: 'all' });
  };

  const platformTotals = agencies.reduce(
    (acc, ag) => {
      const s = getAgencyStats(ag.id);
      acc.trips += s.tripsCount;
      acc.travelers += s.travelersCount;
      return acc;
    },
    { trips: 0, travelers: 0 }
  );

  const handleSaveCheckoutConfig = (e: React.FormEvent) => {
    e.preventDefault();
    updateSaasConfig({
      brandName: cfgBrand.trim() || 'Raon System',
      checkoutHeadline: cfgHeadline.trim(),
      checkoutSubheadline: cfgSubheadline.trim(),
      supportWhatsapp: cfgWhatsapp.trim(),
      supportEmail: cfgEmail.trim(),
      pixKeyType: cfgPixType,
      pixKey: cfgPixKey.trim(),
      bankInfo: cfgBankInfo.trim(),
      externalCheckoutUrl: cfgExternalUrl.trim() || undefined,
      autoActivateOnCheckout: cfgAutoActivate,
      plans: cfgPlans,
    });
    showToast('success', 'Informações da página de pagamentos atualizadas com sucesso!');
  };

  const handlePlanPriceChange = (planId: string, priceStr: string) => {
    const num = parseFloat(priceStr);
    setCfgPlans(prev =>
      prev.map(p => (p.id === planId ? { ...p, price: isNaN(num) ? 0 : num } : p))
    );
  };

  const handlePlanMonthlyChange = (planId: string, monthlyStr: string) => {
    const num = parseFloat(monthlyStr);
    setCfgPlans(prev =>
      prev.map(p =>
        p.id === planId ? { ...p, recurringMonthly: isNaN(num) ? 0 : num } : p
      )
    );
  };

  const handlePlanNameChange = (planId: string, name: string) => {
    setCfgPlans(prev => prev.map(p => (p.id === planId ? { ...p, name } : p)));
  };

  const handleVerifyAgencyMP = async (ag: AgencyAccount) => {
    if (!ag.mercadoPagoPaymentId) return;
    try {
      const res = await fetch(`/api/saas/mercadopago/payment/${ag.mercadoPagoPaymentId}`);
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        showToast('error', 'Não foi possível consultar este pagamento no Mercado Pago.');
        return;
      }
      if (data.status === 'approved') {
        updateAgencySubscriptionStatus(ag.id, 'active');
        showToast('success', `Pagamento #${ag.mercadoPagoPaymentId} confirmado! Agência "${ag.agencyName || ag.ownerName}" liberada.`);
      } else {
        showToast('error', `Status no Mercado Pago (#${ag.mercadoPagoPaymentId}): ${data.status === 'pending' ? 'Aguardando pagamento/compensação' : data.status}.`);
      }
    } catch {
      showToast('error', 'Erro de conexão ao verificar Mercado Pago.');
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await setupRaonAdminPassword(newAdminPwd);
    showToast(res.success ? 'success' : 'error', res.message);
    if (res.success) setNewAdminPwd('');
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Raon Admin Hero Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-[#071936] via-[#0B234A] to-[#0042A6] p-6 sm:p-8 text-white shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#FFA800]">
              <ShieldCheck className="h-4 w-4" />
              <span>Raon Admin · Administração Geral da Plataforma SaaS</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Gestão Global de Agências Cadastradas
            </h1>
            <p className="text-xs sm:text-sm text-sky-100/85 leading-relaxed">
              Acompanhe todas as agências de turismo que assinaram o sistema, acesse dados operacionais de viagens, passageiros e equipe. Por privacidade comercial, os dados financeiros de cada agência permanecem exclusivos do respectivo dono.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setTab('agencies')}
              className={`min-h-[42px] rounded-xl px-4 py-2 text-xs font-extrabold transition-all ${
                tab === 'agencies'
                  ? 'bg-gradient-to-r from-[#FF6B00] to-[#FF9500] text-white shadow-md'
                  : 'bg-white/10 text-sky-100 hover:bg-white/20'
              }`}
            >
              Clientes SaaS ({agencies.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('notifications')}
              className={`relative min-h-[42px] rounded-xl px-4 py-2 text-xs font-extrabold transition-all flex items-center gap-1.5 ${
                tab === 'notifications'
                  ? 'bg-gradient-to-r from-[#FF6B00] to-[#FF9500] text-white shadow-md'
                  : 'bg-white/10 text-sky-100 hover:bg-white/20'
              }`}
            >
              <Bell className="h-3.5 w-3.5" />
              <span>Notificações</span>
              {unreadNotificationsCount > 0 && (
                <span className="rounded-full bg-[#FF6B00] px-1.5 py-0.5 text-[10px] font-black text-white">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setTab('checkout_settings')}
              className={`min-h-[42px] rounded-xl px-4 py-2 text-xs font-extrabold transition-all flex items-center gap-1.5 ${
                tab === 'checkout_settings'
                  ? 'bg-gradient-to-r from-[#FF6B00] to-[#FF9500] text-white shadow-md'
                  : 'bg-white/10 text-sky-100 hover:bg-white/20'
              }`}
            >
              <Settings className="h-3.5 w-3.5" />
              <span>Página de Pagamentos</span>
            </button>
          </div>
        </div>

        {/* Interactive SaaS Clients, Payments & Plans KPIs */}
        <div className="mt-6 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <button
              type="button"
              onClick={() => applyFilterPreset({})}
              className="text-left rounded-2xl bg-white/10 border border-white/15 p-3.5 hover:bg-white/15 transition-colors"
            >
              <span className="text-[10px] font-bold text-sky-200 uppercase block">Total Clientes SaaS</span>
              <p className="text-2xl font-black text-white tabular-nums mt-0.5">{agencies.length}</p>
            </button>
            <button
              type="button"
              onClick={() => applyFilterPreset({ status: 'active' })}
              className="text-left rounded-2xl bg-emerald-500/15 border border-emerald-400/30 p-3.5 hover:bg-emerald-500/25 transition-colors"
            >
              <span className="text-[10px] font-bold text-emerald-200 uppercase block">Ativas / Pagas</span>
              <p className="text-2xl font-black text-emerald-300 tabular-nums mt-0.5">{activeAgenciesCount}</p>
            </button>
            <button
              type="button"
              onClick={() => applyFilterPreset({ status: 'pending_payment' })}
              className="text-left rounded-2xl bg-amber-500/15 border border-amber-400/30 p-3.5 hover:bg-amber-500/25 transition-colors"
            >
              <span className="text-[10px] font-bold text-amber-200 uppercase block">Aguardando Pgto</span>
              <p className="text-2xl font-black text-[#FFA800] tabular-nums mt-0.5">{pendingAgenciesCount}</p>
            </button>
            <button
              type="button"
              onClick={() => applyFilterPreset({ status: 'active', paymentMethod: 'Pix' })}
              className="text-left rounded-2xl bg-white/10 border border-white/15 p-3.5 hover:bg-white/15 transition-colors"
            >
              <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-200 uppercase">
                <QrCode className="h-3 w-3" /> Pagaram Pix
              </span>
              <p className="text-2xl font-black text-white tabular-nums mt-0.5">{paidPixCount}</p>
            </button>
            <button
              type="button"
              onClick={() => applyFilterPreset({ status: 'active', paymentMethod: 'Cartão de Crédito' })}
              className="text-left rounded-2xl bg-white/10 border border-white/15 p-3.5 hover:bg-white/15 transition-colors"
            >
              <span className="flex items-center gap-1 text-[10px] font-bold text-sky-200 uppercase">
                <CreditCard className="h-3 w-3" /> Pagaram Cartão
              </span>
              <p className="text-2xl font-black text-white tabular-nums mt-0.5">{paidCardCount}</p>
            </button>
            <button
              type="button"
              onClick={() => applyFilterPreset({ paymentMethod: 'Boleto' })}
              className="text-left rounded-2xl bg-white/10 border border-white/15 p-3.5 hover:bg-white/15 transition-colors"
            >
              <span className="flex items-center gap-1 text-[10px] font-bold text-amber-200 uppercase">
                <FileText className="h-3 w-3" /> Boleto
              </span>
              <p className="text-2xl font-black text-white tabular-nums mt-0.5">{boletoCount}</p>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => applyFilterPreset({ planId: 'mensal_sem_implantacao' })}
              className="flex items-center justify-between rounded-2xl bg-white/10 border border-white/15 px-4 py-3 text-left hover:bg-white/15 transition-colors"
            >
              <div>
                <span className="flex items-center gap-1.5 text-[11px] font-bold text-sky-200">
                  <Layers className="h-3.5 w-3.5 text-[#FFA800]" />
                  Plano Sem Implantação
                </span>
                <span className="text-[10px] text-sky-200/75">Clique para filtrar</span>
              </div>
              <p className="text-2xl font-black text-white tabular-nums">{planNoSetupCount}</p>
            </button>

            <button
              type="button"
              onClick={() => applyFilterPreset({ planId: 'mensal_com_implantacao' })}
              className="flex items-center justify-between rounded-2xl bg-[#FF6B00]/20 border border-[#FF6B00]/50 px-4 py-3 text-left hover:bg-[#FF6B00]/30 transition-colors"
            >
              <div>
                <span className="flex items-center gap-1.5 text-[11px] font-bold text-[#FFA800]">
                  <Rocket className="h-3.5 w-3.5" />
                  Plano Com Implantação
                </span>
                <span className="text-[10px] text-sky-100/80">Clique para filtrar</span>
              </div>
              <p className="text-2xl font-black text-white tabular-nums">{planWithSetupCount}</p>
            </button>

            <button
              type="button"
              onClick={() => applyFilterPreset({ planId: 'vitalicio_personalizado' })}
              className="flex items-center justify-between rounded-2xl bg-emerald-500/15 border border-emerald-400/35 px-4 py-3 text-left hover:bg-emerald-500/25 transition-colors"
            >
              <div>
                <span className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-200">
                  <Crown className="h-3.5 w-3.5 text-emerald-300" />
                  App Próprio Personalizado
                </span>
                <span className="text-[10px] text-emerald-100/80">Clique para filtrar</span>
              </div>
              <p className="text-2xl font-black text-emerald-300 tabular-nums">{planCustomAppCount}</p>
            </button>

            <div className="flex items-center justify-between rounded-2xl bg-white/10 border border-white/10 px-4 py-3">
              <div>
                <span className="text-[11px] font-semibold text-sky-200 uppercase block">Uso na Plataforma</span>
                <span className="text-[11px] text-sky-100/85">
                  {platformTotals.trips} viagens · {platformTotals.travelers} viajantes
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Privacy Guarantee Notice */}
      <div className="flex items-center gap-3 rounded-2xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-slate-700">
        <Lock className="h-4 w-4 text-[#0066FF] shrink-0" />
        <span>
          <strong>Sigilo Financeiro Ativo:</strong> Como Raon Admin, você visualiza cadastros, viagens, viajantes, embarques, parceiros, produtos, coordenadores e auditoria de todas as agências, sem acesso a receitas, cobranças ou lucros internos de cada cliente.
        </span>
      </div>

      {feedback && (
        <div
          className={`rounded-2xl border p-4 text-xs font-bold ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {unreadNotificationsCount > 0 && tab !== 'notifications' && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border-2 border-[#FF6B00]/50 bg-orange-50 px-4 py-3.5 text-xs shadow-xs">
          <div className="flex items-start sm:items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FF6B00] text-white animate-pulse">
              <Bell className="h-4 w-4" />
            </div>
            <div>
              <p className="font-extrabold text-slate-900">
                {unreadNotificationsCount === 1
                  ? 'Nova compra / assinatura SaaS recebida!'
                  : `${unreadNotificationsCount} novas notificações de compra / conta SaaS!`}
              </p>
              <p className="text-slate-600 mt-0.5">
                {saasNotifications.find(n => !n.read)?.message}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setTab('notifications')}
              className="rounded-xl bg-[#071936] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#0B234A]"
            >
              Ver Notificações
            </button>
            <button
              type="button"
              onClick={() => markSaasNotificationsRead()}
              className="rounded-xl border border-orange-300 bg-white px-3 py-2 text-xs font-bold text-orange-800 hover:bg-orange-100"
            >
              Marcar lidas
            </button>
          </div>
        </div>
      )}

      {tab === 'notifications' ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Notificações de Compras & Novas Contas SaaS
              </h2>
              <p className="text-xs text-slate-500">
                Acompanhe em tempo real quem contratou, se já pagou, plano escolhido e método de pagamento.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  setIsRefreshingFeed(true);
                  await refreshSaasAdminFeed();
                  setIsRefreshingFeed(false);
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-[#0066FF] hover:text-[#0066FF]"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isRefreshingFeed ? 'animate-spin' : ''}`} />
                <span>Atualizar</span>
              </button>
              {unreadNotificationsCount > 0 && (
                <button
                  type="button"
                  onClick={() => markSaasNotificationsRead()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0066FF] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0052CC]"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  <span>Marcar todas como lidas</span>
                </button>
              )}
            </div>
          </div>

          {saasNotifications.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 space-y-2">
              <Bell className="mx-auto h-9 w-9 text-slate-300" />
              <p className="font-bold text-slate-700">Nenhuma notificação registrada ainda.</p>
              <p>Assim que um cliente finalizar uma assinatura na página "Quero ser cliente", o alerta aparece aqui.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {saasNotifications.map(n => (
                <div
                  key={n.id}
                  onClick={() => {
                    if (!n.read) markSaasNotificationsRead(n.id);
                  }}
                  className={`rounded-2xl border p-4 transition-all cursor-pointer ${
                    !n.read
                      ? 'border-blue-300 bg-blue-50/70'
                      : 'border-slate-200 bg-slate-50/60'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {!n.read && (
                        <span className="h-2 w-2 rounded-full bg-[#FF6B00] shrink-0" />
                      )}
                      <h3 className="text-sm font-extrabold text-slate-900">{n.title}</h3>
                    </div>
                    <span className="text-[11px] font-semibold text-slate-500">
                      {new Date(n.createdAt).toLocaleString('pt-BR')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 mt-1">{n.message}</p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                    <span>
                      Cliente: <strong>{n.ownerName}</strong> ({n.ownerEmail})
                    </span>
                    <span>
                      Plano: <strong className="text-[#0066FF]">{n.planName}</strong>
                    </span>
                    <span>
                      Valor: <strong className="tabular-nums">{formatBRL(n.planAmount)}</strong>
                    </span>
                    <span>
                      Pagamento: <strong>{n.paymentMethod}</strong> (
                      {n.subscriptionStatus === 'active' ? 'Pago / Ativo' : 'Aguardando'})
                    </span>
                    {n.mercadoPagoPaymentId && (
                      <span className="font-mono font-bold text-[#0066FF]">
                        MP #{n.mercadoPagoPaymentId}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : tab === 'agencies' ? (
        <div className="space-y-4">
          {/* Search, Payment, Plan & Status Filters */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Buscar por agência, dono, e-mail, CNPJ/CPF ou cidade..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-4 text-xs sm:text-sm focus:border-[#0066FF] focus:bg-white focus:outline-hidden"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={paymentFilter}
                  onChange={e => setPaymentFilter(e.target.value)}
                  aria-label="Filtrar por forma de pagamento"
                  className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 focus:border-[#0066FF] focus:outline-hidden"
                >
                  <option value="all">Todas formas de pagamento</option>
                  <option value="Pix">Pix</option>
                  <option value="Cartão de Crédito">Cartão de Crédito</option>
                  <option value="Boleto">Boleto</option>
                </select>

                <select
                  value={planFilter}
                  onChange={e => setPlanFilter(e.target.value)}
                  aria-label="Filtrar por plano"
                  className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 focus:border-[#0066FF] focus:outline-hidden"
                >
                  <option value="all">Todos os planos</option>
                  <option value="mensal_sem_implantacao">Plano Sem Implantação</option>
                  <option value="mensal_com_implantacao">Plano Com Implantação</option>
                  <option value="vitalicio_personalizado">Aplicativo Próprio Personalizado</option>
                </select>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                  >
                    <FilterX className="h-3.5 w-3.5" />
                    <span>Limpar filtros</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'all', label: 'Todas' },
                  { id: 'active', label: 'Ativas / Pagas' },
                  { id: 'pending_payment', label: 'Aguardando Pagamento' },
                  { id: 'suspended', label: 'Suspensas' },
                ].map(f => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStatusFilter(f.id as any)}
                    className={`min-h-[36px] rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                      statusFilter === f.id
                        ? 'bg-[#0066FF] text-white'
                        : 'bg-slate-50 border border-slate-200 text-slate-600 hover:border-blue-300'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <span className="text-xs font-semibold text-slate-500">
                Exibindo <strong className="text-slate-900">{filteredAgencies.length}</strong> de{' '}
                <strong className="text-slate-900">{agencies.length}</strong> clientes SaaS
              </span>
            </div>
          </div>

          {/* Agencies List */}
          {filteredAgencies.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
              <Building2 className="mx-auto h-10 w-10 text-slate-300" />
              <h3 className="mt-3 text-sm font-bold text-slate-800">Nenhuma agência encontrada</h3>
              <p className="mt-1 text-xs text-slate-500">Ajuste os filtros de busca para visualizar as agências.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredAgencies.map((ag: AgencyAccount) => {
                const stats = getAgencyStats(ag.id);
                const isCurrentlyViewing = ag.id === viewingAgencyId;
                return (
                  <div
                    key={ag.id}
                    className={`rounded-2xl border bg-white p-5 shadow-2xs transition-all space-y-4 ${
                      isCurrentlyViewing ? 'border-2 border-[#0066FF]' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-12 w-12 shrink-0 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden">
                          {ag.logoUrl ? (
                            <img src={ag.logoUrl} alt={ag.agencyName} className="h-full w-full object-cover" />
                          ) : (
                            <Building2 className="h-6 w-6 text-[#0066FF]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                            {ag.agencyName || 'Agência em cadastro (1º acesso)'}
                          </h3>
                          <p className="text-xs text-slate-500 truncate">
                            Responsável: <strong className="text-slate-700">{ag.ownerName}</strong>
                            {ag.isDemo ? ' · Matriz Demo' : ''}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        {ag.subscriptionStatus === 'active' ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 uppercase">
                            <CheckCircle2 className="h-3 w-3" />
                            Ativa
                          </span>
                        ) : ag.subscriptionStatus === 'pending_payment' ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 uppercase">
                            <Clock className="h-3 w-3" />
                            Pendente
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800 uppercase">
                            <Ban className="h-3 w-3" />
                            Suspensa
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Agency Metadata (Unboxed clean rows) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 pt-2 border-t border-slate-100">
                      <div className="flex items-center gap-1.5 truncate">
                        <Mail className="h-3.5 w-3.5 text-[#0066FF] shrink-0" />
                        <span className="truncate">{ag.ownerEmail}</span>
                      </div>
                      <div className="flex items-center gap-1.5 truncate">
                        <Phone className="h-3.5 w-3.5 text-[#0066FF] shrink-0" />
                        <span>{formatPhoneBR(ag.contactPhone || ag.ownerPhone) || '-'}</span>
                      </div>
                      <div className="flex items-center gap-1.5 truncate">
                        <CreditCard className="h-3.5 w-3.5 text-[#FF6B00] shrink-0" />
                        <span className="font-mono">
                          {ag.documentNumber ? `${ag.documentType}: ${ag.documentNumber}` : 'Documento pendente'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 truncate">
                        <MapPin className="h-3.5 w-3.5 text-[#FF6B00] shrink-0" />
                        <span>
                          {ag.city && ag.state ? `${ag.city}/${ag.state}` : 'Cidade/UF pendente'}
                        </span>
                      </div>
                    </div>

                    {/* Operational Metrics Strip */}
                    <div className="grid grid-cols-4 gap-2 rounded-xl bg-slate-50 p-2.5 text-center text-xs">
                      <div>
                        <span className="text-[10px] text-slate-500 block">Viagens</span>
                        <strong className="text-slate-900 tabular-nums">{stats.tripsCount}</strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">Viajantes</span>
                        <strong className="text-slate-900 tabular-nums">{stats.travelersCount}</strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">Parceiros</span>
                        <strong className="text-slate-900 tabular-nums">{stats.partnersCount}</strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">Equipe</span>
                        <strong className="text-slate-900 tabular-nums">{stats.coordinatorsCount}</strong>
                      </div>
                    </div>

                    {/* SaaS Subscription & Payment Tracking Strip */}
                    <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3 text-[11px] text-slate-700 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                          Plano: <strong className="text-[#071936]">{ag.planName}</strong>
                        </span>
                        <span className="font-extrabold text-[#0066FF] tabular-nums">
                          {formatBRL(ag.planAmount)} · {ag.paymentMethod || 'Pix'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-slate-500">
                        <span>
                          {ag.subscriptionStatus === 'active'
                            ? `Pago / Ativo${ag.paidAt ? ` em ${formatDateBR(ag.paidAt)}` : ''}`
                            : ag.subscriptionStatus === 'pending_payment'
                            ? 'Aguardando pagamento / compensação'
                            : 'Assinatura suspensa'}
                          {ag.mercadoPagoPaymentId && (
                            <span className="ml-1.5 font-mono text-[#0066FF] font-bold">
                              · MP #{ag.mercadoPagoPaymentId}
                            </span>
                          )}
                        </span>
                        <span>
                          {ag.hasCompletedOnboarding ? 'Agência configurada' : 'Aguardando 1º acesso'}
                        </span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => selectAgencyForAdmin(ag.id, 'dashboard')}
                        className="flex-1 min-h-[40px] flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0066FF] to-[#0099FF] px-3 py-2 text-xs font-bold text-white hover:from-[#0052CC] hover:to-[#0088EE]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Acessar Dados da Agência</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => selectAgencyForAdmin(ag.id, 'trips')}
                        title="Ver viagens desta agência"
                        className="min-h-[40px] flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[#0066FF] hover:text-[#0066FF]"
                      >
                        <Compass className="h-3.5 w-3.5" />
                        <span>Viagens</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => selectAgencyForAdmin(ag.id, 'travelers')}
                        title="Ver viajantes desta agência"
                        className="min-h-[40px] flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[#0066FF] hover:text-[#0066FF]"
                      >
                        <Users className="h-3.5 w-3.5" />
                        <span>Viajantes</span>
                      </button>

                      {ag.subscriptionStatus === 'pending_payment' && ag.mercadoPagoPaymentId && (
                        <button
                          type="button"
                          onClick={() => handleVerifyAgencyMP(ag)}
                          className="min-h-[40px] rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-[#0066FF] hover:bg-blue-100"
                        >
                          Verificar MP
                        </button>
                      )}

                      {ag.subscriptionStatus !== 'active' ? (
                        <button
                          type="button"
                          onClick={() => {
                            updateAgencySubscriptionStatus(ag.id, 'active');
                            showToast('success', `Acesso da agência "${ag.agencyName || ag.ownerName}" ativado!`);
                          }}
                          className="min-h-[40px] rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                          Liberar Acesso
                        </button>
                      ) : (
                        !ag.isDemo && (
                          <button
                            type="button"
                            onClick={() => {
                              updateAgencySubscriptionStatus(ag.id, 'suspended');
                              showToast('success', `Acesso da agência "${ag.agencyName || ag.ownerName}" suspenso.`);
                            }}
                            className="min-h-[40px] rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                          >
                            Suspender
                          </button>
                        )
                      )}

                      {!ag.isDemo && (
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`Remover a agência "${ag.agencyName || ag.ownerName}"?`)) {
                              const res = deleteAgencyAccount(ag.id);
                              showToast(res.success ? 'success' : 'error', res.message);
                            }
                          }}
                          title="Excluir agência"
                          className="min-h-[40px] rounded-xl p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Checkout / SaaS Payment Page Configuration */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveCheckoutConfig}
            className="lg:col-span-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-6"
          >
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Configurar Página de Pagamentos ("Quero ser cliente")
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Personalize os textos, valores dos planos, chave Pix, link de checkout e regras de liberação das agências.
              </p>
            </div>

            {/* Mercado Pago Server Integration Status */}
            <div
              className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                mpConfigured
                  ? 'border-emerald-200 bg-emerald-50/70'
                  : 'border-amber-200 bg-amber-50/70'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    mpConfigured ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-white'
                  }`}
                >
                  <QrCode className="h-5 w-5" />
                </div>
                <div className="space-y-0.5 text-xs">
                  <p className="font-extrabold text-slate-900">
                    {mpConfigured === null
                      ? 'Verificando integração Mercado Pago...'
                      : mpConfigured
                      ? 'Mercado Pago Ativo no Servidor'
                      : 'Mercado Pago aguardando Chave de Acesso (Secret)'}
                  </p>
                  <p className="text-slate-600 leading-relaxed">
                    {mpConfigured
                      ? 'A cobrança automática via Pix (QR Code + Copia e Cola) e Checkout Pro do Mercado Pago está habilitada na página "Quero ser cliente".'
                      : 'Para ativar QR Code Pix e Checkout Pro automáticos no Mercado Pago, adicione sua chave secreta em Settings → Secrets com o nome MERCADO_PAGO_ACCESS_TOKEN.'}
                  </p>
                </div>
              </div>
              <span
                className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-extrabold ${
                  mpConfigured
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {mpConfigured ? '● Conectado' : '● Pendente Secret'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nome da Plataforma</label>
                <input
                  type="text"
                  value={cfgBrand}
                  onChange={e => setCfgBrand(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs focus:border-[#0066FF] focus:outline-hidden"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">WhatsApp Comercial Raon</label>
                <input
                  type="text"
                  value={cfgWhatsapp}
                  onChange={e => setCfgWhatsapp(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs focus:border-[#0066FF] focus:outline-hidden"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Título da Página de Pagamentos</label>
                <input
                  type="text"
                  value={cfgHeadline}
                  onChange={e => setCfgHeadline(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs focus:border-[#0066FF] focus:outline-hidden"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Subtítulo / Descrição</label>
                <textarea
                  rows={2}
                  value={cfgSubheadline}
                  onChange={e => setCfgSubheadline(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs focus:border-[#0066FF] focus:outline-hidden"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tipo da Chave Pix Raon</label>
                <select
                  value={cfgPixType}
                  onChange={e => setCfgPixType(e.target.value as any)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs"
                >
                  <option value="CNPJ">CNPJ</option>
                  <option value="CPF">CPF</option>
                  <option value="Email">E-mail</option>
                  <option value="Telefone">Telefone</option>
                  <option value="Aleatória">Aleatória</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Chave Pix Oficial Raon</label>
                <input
                  type="text"
                  value={cfgPixKey}
                  onChange={e => setCfgPixKey(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Dados Bancários / Boleto</label>
                <input
                  type="text"
                  value={cfgBankInfo}
                  onChange={e => setCfgBankInfo(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Link Externo de Pagamento / Gateway (Mercado Pago, Asaas, Stripe - Opcional)
                </label>
                <input
                  type="url"
                  value={cfgExternalUrl}
                  onChange={e => setCfgExternalUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs"
                />
              </div>
            </div>

            {/* Plans Editor */}
            <div className="pt-4 border-t border-slate-100 space-y-3">
              <h3 className="text-sm font-extrabold text-slate-900">Planos & Preços Exibidos</h3>
              <div className="space-y-3">
                {cfgPlans.map(plan => (
                  <div
                    key={plan.id}
                    className="grid grid-cols-1 sm:grid-cols-4 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5"
                  >
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Nome do Plano</label>
                      <input
                        type="text"
                        value={plan.name}
                        onChange={e => handlePlanNameChange(plan.id, e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Cobrado na Adesão (R$)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={plan.price}
                        onChange={e => handlePlanPriceChange(plan.id, e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Mensalidade (R$/mês)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={plan.recurringMonthly ?? 0}
                        onChange={e => handlePlanMonthlyChange(plan.id, e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold tabular-nums"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2.5 rounded-2xl border border-blue-100 bg-blue-50/60 p-3.5 cursor-pointer">
              <input
                type="checkbox"
                checked={cfgAutoActivate}
                onChange={e => setCfgAutoActivate(e.target.checked)}
                className="h-4 w-4 rounded accent-[#0066FF]"
              />
              <span className="text-xs font-semibold text-slate-800">
                Liberar acesso automático após concluir a etapa de pagamento (desmarque se preferir aprovar manualmente cada agência)
              </span>
            </label>

            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#0066FF] to-[#0099FF] px-5 py-2.5 text-xs font-extrabold text-white shadow-sm hover:from-[#0052CC] hover:to-[#0088EE]"
            >
              <Save className="h-4 w-4" />
              <span>Salvar Configurações de Pagamento</span>
            </button>
          </form>

          {/* Right: Raon Admin Security Card */}
          <div className="lg:col-span-4 space-y-4">
            <form
              onSubmit={handleUpdatePassword}
              className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
            >
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-[#FF6B00]" />
                <h3 className="text-sm font-extrabold text-slate-900">Alterar Senha Raon Admin</h3>
              </div>
              <p className="text-xs text-slate-500">
                Atualize a senha mestra do administrador geral (<strong>somosraon@gmail.com</strong>).
              </p>
              <input
                type="password"
                required
                minLength={4}
                value={newAdminPwd}
                onChange={e => setNewAdminPwd(e.target.value)}
                placeholder="Nova senha (mín. 4 caracteres)"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs focus:border-[#0066FF] focus:outline-hidden"
              />
              <button
                type="submit"
                className="w-full min-h-[42px] rounded-xl bg-[#071936] text-xs font-bold text-white hover:bg-[#0B234A]"
              >
                Atualizar Senha Mestra
              </button>
            </form>

            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-3 text-xs">
              <h3 className="text-sm font-extrabold text-slate-900">Resumo Atual</h3>
              <p className="text-slate-600">
                E-mail de suporte: <strong>{cfgEmail}</strong>
              </p>
              <p className="text-slate-600">
                Menor plano: <strong className="tabular-nums">{formatBRL(Math.min(...cfgPlans.map(p => p.price)))}</strong>
              </p>
              <a
                href={buildWhatsAppLink(
                  cfgWhatsapp,
                  `Olá equipe ${cfgBrand}! Teste de atendimento comercial.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-bold text-[#128C7E] hover:underline"
              >
                <WhatsAppIcon variant="brand" className="h-4 w-4" />
                <span>Testar WhatsApp Comercial</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

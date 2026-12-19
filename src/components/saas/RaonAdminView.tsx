import React, { useEffect, useState } from 'react';
import {
  Building2,
  ShieldCheck,
  Search,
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
  CalendarPlus,
  Pencil,
  Gift,
  AlertTriangle,
  X,
  StickyNote,
  LogOut,
  LayoutDashboard,
  Wallet,
  PauseCircle,
  PlayCircle,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AgencyAccount, PaymentMethod, SubscriptionStatus } from '../../types';
import { formatBRL, formatDateBR, formatPhoneBR, buildWhatsAppLink } from '../../lib/utils';
import {
  getAgencyAccessInfo,
  addDaysToExpiry,
  toDateInputValue,
  fromDateInputValue,
} from '../../lib/saasAccess';
import { WhatsAppIcon } from '../common/WhatsAppIcon';
import { RaonLogo } from '../common/RaonLogo';

type AdminTab = 'overview' | 'agencies' | 'financial' | 'notifications' | 'checkout_settings';

export const RaonAdminView: React.FC = () => {
  const {
    agencies,
    saasFilterPreset,
    setSaasFilterPreset,
    updateAgencySubscriptionStatus,
    grantAgencyGraceDays,
    updateAgencyAccountByAdmin,
    deleteAgencyAccount,
    saasConfig,
    updateSaasConfig,
    setupRaonAdminPassword,
    saasNotifications,
    unreadNotificationsCount,
    mpSyncedPayments,
    isSyncingMpPayments,
    mpSyncError,
    lastMpSyncAt,
    syncMercadoPagoPayments,
    refreshSaasAdminFeed,
    markSaasNotificationsRead,
    currentUser,
    logout,
  } = useApp();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SubscriptionStatus>(
    saasFilterPreset.status || 'all'
  );
  const [accessStateFilter, setAccessStateFilter] = useState<
    'all' | 'expiring' | 'expired' | 'courtesy'
  >(saasFilterPreset.accessState || 'all');
  const [paymentFilter, setPaymentFilter] = useState<string>(
    saasFilterPreset.paymentMethod || 'all'
  );
  const [planFilter, setPlanFilter] = useState<string>(saasFilterPreset.planId || 'all');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isRefreshingFeed, setIsRefreshingFeed] = useState(false);

  // Full Client Edit Modal State
  const [editingAgency, setEditingAgency] = useState<AgencyAccount | null>(null);
  const [editAgencyName, setEditAgencyName] = useState('');
  const [editOwnerName, setEditOwnerName] = useState('');
  const [editOwnerEmail, setEditOwnerEmail] = useState('');
  const [editOwnerPhone, setEditOwnerPhone] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editState, setEditState] = useState('');
  const [editPlanId, setEditPlanId] = useState('');
  const [editPlanName, setEditPlanName] = useState('');
  const [editPlanAmount, setEditPlanAmount] = useState('0');
  const [editPaymentMethod, setEditPaymentMethod] = useState<PaymentMethod>('Pix');
  const [editStatus, setEditStatus] = useState<SubscriptionStatus>('active');
  const [editExpiryDate, setEditExpiryDate] = useState('');
  const [editIsCourtesy, setEditIsCourtesy] = useState(false);
  const [editAdminNotes, setEditAdminNotes] = useState('');

  // In-page Delete & Grace Grant Modals (no native confirm/alert)
  const [deletingAgency, setDeletingAgency] = useState<AgencyAccount | null>(null);
  const [graceModalAgency, setGraceModalAgency] = useState<AgencyAccount | null>(null);
  const [customGraceDays, setCustomGraceDays] = useState('10');
  const [customGraceNote, setCustomGraceNote] = useState('');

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

  // Server Integration Statuses
  const [newAdminPwd, setNewAdminPwd] = useState('');
  const [mpConfigured, setMpConfigured] = useState<boolean | null>(null);
  const [emailConfigured, setEmailConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    setStatusFilter(saasFilterPreset.status || 'all');
    setAccessStateFilter(saasFilterPreset.accessState || 'all');
    setPaymentFilter(saasFilterPreset.paymentMethod || 'all');
    setPlanFilter(saasFilterPreset.planId || 'all');
  }, [saasFilterPreset]);

  useEffect(() => {
    let active = true;
    fetch('/api/saas/mercadopago/status')
      .then(r => (r.ok ? r.json() : { configured: false, emailConfigured: false }))
      .then(data => {
        if (active) {
          setMpConfigured(Boolean(data?.configured));
          setEmailConfigured(Boolean(data?.emailConfigured));
        }
      })
      .catch(() => {
        if (active) {
          setMpConfigured(false);
          setEmailConfigured(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const showToast = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleSyncMercadoPago = async () => {
    const res = await syncMercadoPagoPayments();
    if (res.ok) {
      showToast(
        'success',
        res.syncedCount > 0
          ? `Sincronização concluída! ${res.syncedCount} pagamento(s) reais encontrados no Mercado Pago.`
          : 'Sincronização concluída! Nenhum novo pagamento encontrado no Mercado Pago.'
      );
    } else {
      showToast('error', res.message || 'Falha ao sincronizar com o Mercado Pago.');
    }
  };

  const filteredAgencies = agencies.filter(ag => {
    const q = search.trim().toLowerCase();
    const accessInfo = getAgencyAccessInfo(ag);
    const matchesSearch =
      !q ||
      (ag.agencyName || '').toLowerCase().includes(q) ||
      (ag.ownerName || '').toLowerCase().includes(q) ||
      (ag.ownerEmail || '').toLowerCase().includes(q) ||
      (ag.documentNumber || '').toLowerCase().includes(q) ||
      (ag.city || '').toLowerCase().includes(q) ||
      (ag.mercadoPagoPaymentId || '').toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'all' || ag.subscriptionStatus === statusFilter;
    const matchesAccessState =
      accessStateFilter === 'all' ||
      (accessStateFilter === 'expired' && accessInfo.isExpired) ||
      (accessStateFilter === 'expiring' && accessInfo.isExpiringSoon) ||
      (accessStateFilter === 'courtesy' && Boolean(ag.isCourtesyAccess));
    const matchesPayment =
      paymentFilter === 'all' || (ag.paymentMethod || 'Pix') === paymentFilter;
    const matchesPlan = planFilter === 'all' || ag.planId === planFilter;
    return (
      matchesSearch &&
      matchesStatus &&
      matchesAccessState &&
      matchesPayment &&
      matchesPlan
    );
  });

  // Real Client Counts
  const activeAgenciesCount = agencies.filter(a => a.subscriptionStatus === 'active').length;
  const suspendedAgenciesCount = agencies.filter(a => a.subscriptionStatus === 'suspended').length;
  const pendingAgenciesCount = agencies.filter(a => a.subscriptionStatus === 'pending_payment').length;
  const paidPixCount = agencies.filter(
    a => a.subscriptionStatus === 'active' && (a.paymentMethod || 'Pix') === 'Pix'
  ).length;
  const paidCardCount = agencies.filter(
    a => a.subscriptionStatus === 'active' && a.paymentMethod === 'Cartão de Crédito'
  ).length;
  const boletoCount = agencies.filter(a => a.paymentMethod === 'Boleto').length;
  const expiredCount = agencies.filter(a => getAgencyAccessInfo(a).isExpired).length;
  const expiringSoonCount = agencies.filter(a => getAgencyAccessInfo(a).isExpiringSoon).length;
  const courtesyCount = agencies.filter(a => Boolean(a.isCourtesyAccess)).length;
  const planNoSetupCount = agencies.filter(a => a.planId === 'mensal_sem_implantacao').length;
  const planWithSetupCount = agencies.filter(a => a.planId === 'mensal_com_implantacao').length;
  const planCustomAppCount = agencies.filter(a => a.planId === 'vitalicio_personalizado').length;

  // Real Financial SaaS Summary (prioritizes live Mercado Pago transactions when available)
  const approvedMpPayments = mpSyncedPayments.filter(p => p.status === 'approved');
  const pendingMpPayments = mpSyncedPayments.filter(
    p => p.status === 'pending' || p.status === 'in_process'
  );
  const usingMpLedger = mpSyncedPayments.length > 0;

  const approvedRevenueTotal = usingMpLedger
    ? approvedMpPayments.reduce((sum, p) => sum + (p.transactionAmount || 0), 0)
    : agencies
        .filter(a => a.subscriptionStatus === 'active' && !a.isCourtesyAccess)
        .reduce((sum, a) => sum + (a.planAmount || 0), 0);

  const approvedPixRevenue = usingMpLedger
    ? approvedMpPayments
        .filter(p => p.paymentMethod === 'Pix')
        .reduce((sum, p) => sum + (p.transactionAmount || 0), 0)
    : agencies
        .filter(
          a =>
            a.subscriptionStatus === 'active' &&
            !a.isCourtesyAccess &&
            (a.paymentMethod || 'Pix') === 'Pix'
        )
        .reduce((sum, a) => sum + (a.planAmount || 0), 0);

  const approvedCardRevenue = usingMpLedger
    ? approvedMpPayments
        .filter(p => p.paymentMethod === 'Cartão de Crédito')
        .reduce((sum, p) => sum + (p.transactionAmount || 0), 0)
    : agencies
        .filter(
          a =>
            a.subscriptionStatus === 'active' &&
            !a.isCourtesyAccess &&
            a.paymentMethod === 'Cartão de Crédito'
        )
        .reduce((sum, a) => sum + (a.planAmount || 0), 0);

  const pendingRevenueTotal = usingMpLedger
    ? pendingMpPayments.reduce((sum, p) => sum + (p.transactionAmount || 0), 0)
    : agencies
        .filter(a => a.subscriptionStatus === 'pending_payment')
        .reduce((sum, a) => sum + (a.planAmount || 0), 0);

  const approvedCountForAvg = usingMpLedger
    ? approvedMpPayments.length
    : agencies.filter(a => a.subscriptionStatus === 'active' && !a.isCourtesyAccess).length;
  const averageTicket = approvedCountForAvg > 0 ? approvedRevenueTotal / approvedCountForAvg : 0;

  const revenueByPlan = [
    {
      id: 'mensal_sem_implantacao',
      label: 'Mensal Sem Implantação',
      count: usingMpLedger
        ? approvedMpPayments.filter(p => p.planId === 'mensal_sem_implantacao').length
        : planNoSetupCount,
      total: usingMpLedger
        ? approvedMpPayments
            .filter(p => p.planId === 'mensal_sem_implantacao')
            .reduce((s, p) => s + p.transactionAmount, 0)
        : agencies
            .filter(
              a =>
                a.planId === 'mensal_sem_implantacao' &&
                a.subscriptionStatus === 'active' &&
                !a.isCourtesyAccess
            )
            .reduce((s, a) => s + a.planAmount, 0),
    },
    {
      id: 'mensal_com_implantacao',
      label: 'Mensal + Implantação',
      count: usingMpLedger
        ? approvedMpPayments.filter(p => p.planId === 'mensal_com_implantacao').length
        : planWithSetupCount,
      total: usingMpLedger
        ? approvedMpPayments
            .filter(p => p.planId === 'mensal_com_implantacao')
            .reduce((s, p) => s + p.transactionAmount, 0)
        : agencies
            .filter(
              a =>
                a.planId === 'mensal_com_implantacao' &&
                a.subscriptionStatus === 'active' &&
                !a.isCourtesyAccess
            )
            .reduce((s, a) => s + a.planAmount, 0),
    },
    {
      id: 'vitalicio_personalizado',
      label: 'App Próprio Personalizado (Vitalício)',
      count: usingMpLedger
        ? approvedMpPayments.filter(p => p.planId === 'vitalicio_personalizado').length
        : planCustomAppCount,
      total: usingMpLedger
        ? approvedMpPayments
            .filter(p => p.planId === 'vitalicio_personalizado')
            .reduce((s, p) => s + p.transactionAmount, 0)
        : agencies
            .filter(
              a =>
                a.planId === 'vitalicio_personalizado' &&
                a.subscriptionStatus === 'active' &&
                !a.isCourtesyAccess
            )
            .reduce((s, a) => s + a.planAmount, 0),
    },
  ];

  const hasActiveFilters =
    statusFilter !== 'all' ||
    accessStateFilter !== 'all' ||
    paymentFilter !== 'all' ||
    planFilter !== 'all' ||
    search.trim() !== '';

  const applyFilterPreset = (preset: {
    status?: 'all' | SubscriptionStatus;
    accessState?: 'all' | 'expiring' | 'expired' | 'courtesy';
    paymentMethod?: string;
    planId?: string;
  }) => {
    setTab('agencies');
    const next = {
      status: preset.status || 'all',
      accessState: preset.accessState || 'all',
      paymentMethod: preset.paymentMethod || 'all',
      planId: preset.planId || 'all',
    };
    setSaasFilterPreset(next);
    setStatusFilter(next.status);
    setAccessStateFilter(next.accessState);
    setPaymentFilter(next.paymentMethod);
    setPlanFilter(next.planId);
  };

  const clearAllFilters = () => {
    setSearch('');
    applyFilterPreset({ status: 'all', accessState: 'all', paymentMethod: 'all', planId: 'all' });
  };

  const openEditModal = (ag: AgencyAccount) => {
    setEditingAgency(ag);
    setEditAgencyName(ag.agencyName || '');
    setEditOwnerName(ag.ownerName || '');
    setEditOwnerEmail(ag.ownerEmail || '');
    setEditOwnerPhone(ag.contactPhone || ag.ownerPhone || '');
    setEditCity(ag.city || '');
    setEditState(ag.state || '');
    setEditPlanId(ag.planId || '');
    setEditPlanName(ag.planName || '');
    setEditPlanAmount(String(ag.planAmount ?? 0));
    setEditPaymentMethod(ag.paymentMethod || 'Pix');
    setEditStatus(ag.subscriptionStatus);
    setEditExpiryDate(toDateInputValue(ag.accessExpiresAt));
    setEditIsCourtesy(Boolean(ag.isCourtesyAccess));
    setEditAdminNotes(ag.adminNotes || '');
  };

  const handleSaveEditedAgency = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAgency) return;
    const parsedAmount = parseFloat(editPlanAmount.replace(',', '.'));
    const res = updateAgencyAccountByAdmin(editingAgency.id, {
      agencyName: editAgencyName,
      ownerName: editOwnerName,
      ownerEmail: editOwnerEmail,
      ownerPhone: editOwnerPhone,
      contactPhone: editOwnerPhone,
      city: editCity,
      state: editState.toUpperCase().slice(0, 2),
      planId: editPlanId,
      planName: editPlanName,
      planAmount: Number.isFinite(parsedAmount) && parsedAmount >= 0 ? parsedAmount : 0,
      paymentMethod: editPaymentMethod,
      subscriptionStatus: editStatus,
      accessExpiresAt: editExpiryDate ? fromDateInputValue(editExpiryDate) : undefined,
      isCourtesyAccess: editIsCourtesy,
      adminNotes: editAdminNotes,
    });
    showToast(res.success ? 'success' : 'error', res.message);
    if (res.success) setEditingAgency(null);
  };

  const handleQuickGraceDays = (ag: AgencyAccount, days: number, note?: string) => {
    const res = grantAgencyGraceDays(ag.id, days, note);
    showToast(res.success ? 'success' : 'error', res.message);
  };

  const handleConfirmCustomGrace = (e: React.FormEvent) => {
    e.preventDefault();
    if (!graceModalAgency) return;
    const days = parseInt(customGraceDays, 10);
    const res = grantAgencyGraceDays(graceModalAgency.id, days, customGraceNote);
    showToast(res.success ? 'success' : 'error', res.message);
    if (res.success) {
      setGraceModalAgency(null);
      setCustomGraceNote('');
      setCustomGraceDays('10');
    }
  };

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
        showToast(
          'success',
          `Pagamento #${ag.mercadoPagoPaymentId} confirmado! Acesso de "${ag.agencyName || ag.ownerName}" liberado.`
        );
      } else {
        showToast(
          'error',
          `Status no Mercado Pago (#${ag.mercadoPagoPaymentId}): ${
            data.status === 'pending' ? 'Aguardando pagamento/compensação' : data.status
          }.`
        );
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

  const formatMpStatusBadge = (status: string) => {
    if (status === 'approved') {
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 uppercase">
          <CheckCircle2 className="h-3 w-3" />
          Aprovado
        </span>
      );
    }
    if (status === 'pending' || status === 'in_process') {
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 uppercase">
          <Clock className="h-3 w-3" />
          Pendente
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800 uppercase">
        <Ban className="h-3 w-3" />
        {status === 'rejected' ? 'Recusado' : status === 'cancelled' ? 'Cancelado' : status}
      </span>
    );
  };

  const navTabs: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
    { id: 'overview', label: 'Visão Geral', icon: LayoutDashboard },
    { id: 'agencies', label: 'Clientes SaaS', icon: Building2, badge: agencies.length },
    { id: 'financial', label: 'Financeiro SaaS', icon: Wallet, badge: mpSyncedPayments.length || undefined },
    { id: 'notifications', label: 'Notificações', icon: Bell, badge: unreadNotificationsCount || undefined },
    { id: 'checkout_settings', label: 'Planos & Checkout', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#F4F8FF] text-slate-900 flex flex-col">
      {/* Accent Top Bar */}
      <div className="h-1.5 w-full bg-gradient-to-r from-[#FF6B00] via-[#FFA800] to-[#0066FF]" />

      {/* Dedicated Standalone Admin Topbar (Zero Agency Menus!) */}
      <header className="sticky top-0 z-30 bg-[#071936] text-white shadow-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <RaonLogo size="sm" onDark />
              <div className="hidden sm:block h-7 w-px bg-white/15" />
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#FFA800] flex items-center gap-1.5 truncate">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  <span>Painel Administrativo Geral</span>
                </p>
                <p className="text-[11px] text-sky-200/80 truncate">
                  {currentUser?.email || 'somosraon@gmail.com'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleSyncMercadoPago}
                disabled={isSyncingMpPayments}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3 sm:px-3.5 py-2 text-xs font-extrabold text-white hover:bg-emerald-500 transition-colors disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncingMpPayments ? 'animate-spin' : ''}`} />
                <span className="hidden md:inline">
                  {isSyncingMpPayments ? 'Sincronizando MP...' : 'Sincronizar Mercado Pago'}
                </span>
                <span className="md:hidden">Sync MP</span>
              </button>

              <button
                type="button"
                onClick={() => setTab('notifications')}
                aria-label="Notificações"
                className="relative flex h-[38px] w-[38px] items-center justify-center rounded-xl bg-white/10 text-sky-100 hover:bg-white/20 transition-colors"
              >
                <Bell className="h-4 w-4" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#FF6B00] px-1 text-[10px] font-black text-white">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={logout}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold text-white hover:bg-rose-600 hover:border-rose-500 transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sair</span>
              </button>
            </div>
          </div>

          {/* Dedicated Admin Navigation Tabs */}
          <nav className="flex items-center gap-1 overflow-x-auto pb-2.5 pt-1 no-scrollbar">
            {navTabs.map(t => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-extrabold transition-all ${
                    active
                      ? 'bg-gradient-to-r from-[#FF6B00] to-[#FF9500] text-white shadow-sm'
                      : 'text-sky-100/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{t.label}</span>
                  {typeof t.badge === 'number' && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-black tabular-nums ${
                        active
                          ? 'bg-white/25 text-white'
                          : t.id === 'notifications' && unreadNotificationsCount > 0
                          ? 'bg-[#FF6B00] text-white'
                          : 'bg-white/15 text-sky-100'
                      }`}
                    >
                      {t.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Standalone Admin Viewport */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 space-y-6 pb-16">
        {feedback && (
          <div
            className={`rounded-2xl border p-4 text-xs font-bold shadow-xs ${
              feedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {mpSyncError && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-extrabold">Aviso de sincronização do Mercado Pago</p>
                <p className="text-amber-900 mt-0.5">{mpSyncError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSyncMercadoPago}
              disabled={isSyncingMpPayments}
              className="shrink-0 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-60"
            >
              Tentar novamente
            </button>
          </div>
        )}

        {unreadNotificationsCount > 0 && tab !== 'notifications' && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border-2 border-[#FF6B00]/50 bg-orange-50 px-4 py-3.5 text-xs shadow-xs">
            <div className="flex items-start sm:items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FF6B00] text-white">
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

        {/* TAB 1: VISÃO GERAL */}
        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="rounded-3xl bg-gradient-to-r from-[#071936] via-[#0B234A] to-[#0042A6] p-6 sm:p-8 text-white shadow-lg">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5 max-w-2xl">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#FFA800]">
                    <ShieldCheck className="h-4 w-4" />
                    Administração Exclusiva Raon SaaS
                  </span>
                  <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                    Controle Geral de Clientes & Receita Real
                  </h1>
                  <p className="text-xs sm:text-sm text-sky-100/85 leading-relaxed">
                    Área 100% administrativa com dados reais (sem simulações). Pagamentos feitos via Pix ou Cartão são reconciliados diretamente com o Mercado Pago.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setTab('agencies')}
                    className="min-h-[42px] rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#FF9500] px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:from-[#E55A00] hover:to-[#FF8500]"
                  >
                    Gerenciar Clientes ({agencies.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('financial')}
                    className="min-h-[42px] rounded-xl bg-white/15 border border-white/20 px-4 py-2 text-xs font-extrabold text-white hover:bg-white/25"
                  >
                    Ver Financeiro SaaS
                  </button>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <button
                  type="button"
                  onClick={() => applyFilterPreset({})}
                  className="text-left rounded-2xl bg-white/10 border border-white/15 p-3.5 hover:bg-white/15 transition-colors"
                >
                  <span className="text-[10px] font-bold text-sky-200 uppercase block">Total Clientes</span>
                  <p className="text-2xl font-black text-white tabular-nums mt-0.5">{agencies.length}</p>
                </button>
                <button
                  type="button"
                  onClick={() => applyFilterPreset({ status: 'active' })}
                  className="text-left rounded-2xl bg-emerald-500/15 border border-emerald-400/30 p-3.5 hover:bg-emerald-500/25 transition-colors"
                >
                  <span className="text-[10px] font-bold text-emerald-200 uppercase block">Ativos / Pagos</span>
                  <p className="text-2xl font-black text-emerald-300 tabular-nums mt-0.5">{activeAgenciesCount}</p>
                </button>
                <button
                  type="button"
                  onClick={() => applyFilterPreset({ status: 'suspended' })}
                  className="text-left rounded-2xl bg-rose-500/15 border border-rose-400/30 p-3.5 hover:bg-rose-500/25 transition-colors"
                >
                  <span className="text-[10px] font-bold text-rose-200 uppercase block">Pausados</span>
                  <p className="text-2xl font-black text-rose-300 tabular-nums mt-0.5">{suspendedAgenciesCount}</p>
                </button>
                <button
                  type="button"
                  onClick={() => applyFilterPreset({ status: 'pending_payment' })}
                  className="text-left rounded-2xl bg-amber-500/15 border border-amber-400/30 p-3.5 hover:bg-amber-500/25 transition-colors"
                >
                  <span className="text-[10px] font-bold text-amber-200 uppercase block">Pendentes</span>
                  <p className="text-2xl font-black text-[#FFA800] tabular-nums mt-0.5">{pendingAgenciesCount}</p>
                </button>
                <button
                  type="button"
                  onClick={() => applyFilterPreset({ accessState: 'courtesy' })}
                  className="text-left rounded-2xl bg-white/10 border border-white/15 p-3.5 hover:bg-white/15 transition-colors"
                >
                  <span className="text-[10px] font-bold text-orange-200 uppercase block">Cortesia</span>
                  <p className="text-2xl font-black text-white tabular-nums mt-0.5">{courtesyCount}</p>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('financial')}
                  className="text-left rounded-2xl bg-emerald-600/30 border border-emerald-400/40 p-3.5 hover:bg-emerald-600/40 transition-colors"
                >
                  <span className="text-[10px] font-bold text-emerald-200 uppercase block">Receita Aprovada</span>
                  <p className="text-xl font-black text-emerald-300 tabular-nums mt-0.5">
                    {formatBRL(approvedRevenueTotal)}
                  </p>
                </button>
              </div>
            </div>

            {/* Breakdown Cards: Plans & Payment Methods */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-slate-900">Clientes por Plano</h2>
                  <button
                    type="button"
                    onClick={() => applyFilterPreset({})}
                    className="text-xs font-bold text-[#0066FF] hover:underline"
                  >
                    Ver todos
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => applyFilterPreset({ planId: 'mensal_sem_implantacao' })}
                    className="text-left rounded-2xl border border-slate-200 bg-slate-50 p-4 hover:border-[#0066FF] transition-colors"
                  >
                    <Layers className="h-4 w-4 text-[#0066FF] mb-2" />
                    <p className="text-[11px] font-bold text-slate-600">Sem Implantação</p>
                    <p className="text-2xl font-black text-slate-900 tabular-nums mt-0.5">
                      {planNoSetupCount}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => applyFilterPreset({ planId: 'mensal_com_implantacao' })}
                    className="text-left rounded-2xl border border-orange-200 bg-orange-50/70 p-4 hover:border-[#FF6B00] transition-colors"
                  >
                    <Rocket className="h-4 w-4 text-[#FF6B00] mb-2" />
                    <p className="text-[11px] font-bold text-orange-900">Com Implantação</p>
                    <p className="text-2xl font-black text-slate-900 tabular-nums mt-0.5">
                      {planWithSetupCount}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => applyFilterPreset({ planId: 'vitalicio_personalizado' })}
                    className="text-left rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 hover:border-emerald-500 transition-colors"
                  >
                    <Crown className="h-4 w-4 text-emerald-600 mb-2" />
                    <p className="text-[11px] font-bold text-emerald-900">Vitalício Próprio</p>
                    <p className="text-2xl font-black text-slate-900 tabular-nums mt-0.5">
                      {planCustomAppCount}
                    </p>
                  </button>
                </div>
              </div>

              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-slate-900">Por Forma de Pagamento</h2>
                  <button
                    type="button"
                    onClick={() => setTab('financial')}
                    className="text-xs font-bold text-[#0066FF] hover:underline"
                  >
                    Abrir Financeiro
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => applyFilterPreset({ status: 'active', paymentMethod: 'Pix' })}
                    className="text-left rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 hover:border-emerald-500 transition-colors"
                  >
                    <QrCode className="h-4 w-4 text-emerald-600 mb-2" />
                    <p className="text-[11px] font-bold text-emerald-900">Pagaram Pix</p>
                    <p className="text-2xl font-black text-slate-900 tabular-nums mt-0.5">
                      {paidPixCount}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      applyFilterPreset({ status: 'active', paymentMethod: 'Cartão de Crédito' })
                    }
                    className="text-left rounded-2xl border border-blue-200 bg-blue-50/60 p-4 hover:border-[#0066FF] transition-colors"
                  >
                    <CreditCard className="h-4 w-4 text-[#0066FF] mb-2" />
                    <p className="text-[11px] font-bold text-blue-900">Pagaram Cartão</p>
                    <p className="text-2xl font-black text-slate-900 tabular-nums mt-0.5">
                      {paidCardCount}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => applyFilterPreset({ paymentMethod: 'Boleto' })}
                    className="text-left rounded-2xl border border-amber-200 bg-amber-50/60 p-4 hover:border-amber-500 transition-colors"
                  >
                    <FileText className="h-4 w-4 text-amber-600 mb-2" />
                    <p className="text-[11px] font-bold text-amber-900">Boleto</p>
                    <p className="text-2xl font-black text-slate-900 tabular-nums mt-0.5">
                      {boletoCount}
                    </p>
                  </button>
                </div>
              </div>
            </div>

            {/* Recent Real Mercado Pago Payments */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">
                    Últimos Pagamentos Sincronizados do Mercado Pago
                  </h2>
                  <p className="text-xs text-slate-500">
                    {lastMpSyncAt
                      ? `Última sincronização: ${new Date(lastMpSyncAt).toLocaleString('pt-BR')}`
                      : 'Aguardando sincronização com a API do Mercado Pago'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSyncMercadoPago}
                  disabled={isSyncingMpPayments}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isSyncingMpPayments ? 'animate-spin' : ''}`} />
                  <span>Sincronizar agora</span>
                </button>
              </div>

              {mpSyncedPayments.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-xs text-slate-500 space-y-2">
                  <QrCode className="mx-auto h-8 w-8 text-slate-300" />
                  <p className="font-bold text-slate-700">
                    Nenhum pagamento sincronizado do Mercado Pago ainda.
                  </p>
                  <p>
                    Clique em <strong>Sincronizar agora</strong> para puxar diretamente todos os pagamentos reais de Pix e Cartão da sua conta Mercado Pago.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 text-[11px] font-bold uppercase text-slate-500">
                        <th className="py-2.5 pr-4">ID MP</th>
                        <th className="py-2.5 pr-4">Cliente</th>
                        <th className="py-2.5 pr-4">Plano</th>
                        <th className="py-2.5 pr-4">Método</th>
                        <th className="py-2.5 pr-4">Valor</th>
                        <th className="py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {mpSyncedPayments.slice(0, 6).map(p => (
                        <tr key={p.id} className="hover:bg-slate-50/70">
                          <td className="py-3 pr-4 font-mono font-bold text-[#0066FF]">#{p.id}</td>
                          <td className="py-3 pr-4">
                            <p className="font-bold text-slate-900">{p.payerName}</p>
                            <p className="text-[11px] text-slate-500">{p.payerEmail || '-'}</p>
                          </td>
                          <td className="py-3 pr-4 font-semibold text-slate-700">{p.planName}</td>
                          <td className="py-3 pr-4 text-slate-700">{p.paymentMethod}</td>
                          <td className="py-3 pr-4 font-extrabold text-slate-900 tabular-nums">
                            {formatBRL(p.transactionAmount)}
                          </td>
                          <td className="py-3">{formatMpStatusBadge(p.status)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: CLIENTES SAAS */}
        {tab === 'agencies' && (
          <div className="space-y-4">
            {/* Search, Payment, Plan & Status Filters */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-xs">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Buscar por agência, dono, e-mail, CNPJ/CPF, cidade ou ID MP..."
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
                    { id: 'all', label: 'Todos', type: 'status' as const },
                    { id: 'active', label: `Ativos (${activeAgenciesCount})`, type: 'status' as const },
                    { id: 'suspended', label: `Pausados (${suspendedAgenciesCount})`, type: 'status' as const },
                    { id: 'pending_payment', label: `Pendentes (${pendingAgenciesCount})`, type: 'status' as const },
                    { id: 'expiring', label: `A Vencer 7d (${expiringSoonCount})`, type: 'access' as const },
                    { id: 'expired', label: `Vencidos (${expiredCount})`, type: 'access' as const },
                    { id: 'courtesy', label: `Cortesia (${courtesyCount})`, type: 'access' as const },
                  ].map(f => {
                    const isActive =
                      f.type === 'status'
                        ? statusFilter === f.id && accessStateFilter === 'all'
                        : accessStateFilter === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          if (f.type === 'status') {
                            setStatusFilter(f.id as any);
                            setAccessStateFilter('all');
                          } else {
                            setStatusFilter('all');
                            setAccessStateFilter(f.id as any);
                          }
                        }}
                        className={`min-h-[36px] rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                          isActive
                            ? f.id === 'expired'
                              ? 'bg-rose-600 text-white'
                              : f.id === 'expiring'
                              ? 'bg-amber-500 text-white'
                              : f.id === 'courtesy'
                              ? 'bg-[#FF6B00] text-white'
                              : 'bg-[#0066FF] text-white'
                            : 'bg-slate-50 border border-slate-200 text-slate-600 hover:border-blue-300'
                        }`}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>
                <span className="text-xs font-semibold text-slate-500">
                  Exibindo <strong className="text-slate-900">{filteredAgencies.length}</strong> de{' '}
                  <strong className="text-slate-900">{agencies.length}</strong> clientes reais
                </span>
              </div>
            </div>

            {/* Clients Grid */}
            {filteredAgencies.length === 0 ? (
              <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center space-y-3">
                <Building2 className="mx-auto h-12 w-12 text-slate-300" />
                <h3 className="text-base font-extrabold text-slate-900">
                  {agencies.length === 0
                    ? 'Nenhum cliente real cadastrado ainda'
                    : 'Nenhum cliente encontrado com esses filtros'}
                </h3>
                <p className="mx-auto max-w-md text-xs text-slate-500 leading-relaxed">
                  {agencies.length === 0
                    ? 'Todos os dados de simulação foram removidos. Clique em "Sincronizar Mercado Pago" para recuperar pagamentos reais de Pix e Cartão automaticamente.'
                    : 'Tente limpar os filtros de busca para ver todos os clientes cadastrados.'}
                </p>
                {agencies.length === 0 && (
                  <button
                    type="button"
                    onClick={handleSyncMercadoPago}
                    disabled={isSyncingMpPayments}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    <RefreshCw className={`h-4 w-4 ${isSyncingMpPayments ? 'animate-spin' : ''}`} />
                    <span>Sincronizar Mercado Pago</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {filteredAgencies.map((ag: AgencyAccount) => {
                  const accessInfo = getAgencyAccessInfo(ag);
                  const contactPhone = ag.contactPhone || ag.ownerPhone;
                  return (
                    <div
                      key={ag.id}
                      className={`rounded-2xl border bg-white p-5 shadow-xs transition-all space-y-4 ${
                        ag.subscriptionStatus === 'suspended'
                          ? 'border-rose-200 bg-rose-50/15'
                          : accessInfo.isExpired
                          ? 'border-rose-300'
                          : 'border-slate-200'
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
                              {ag.agencyName || ag.ownerName || 'Agência em cadastro'}
                            </h3>
                            <p className="text-xs text-slate-500 truncate">
                              Responsável: <strong className="text-slate-700">{ag.ownerName}</strong>
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0 flex flex-col items-end gap-1">
                          {ag.subscriptionStatus === 'active' ? (
                            accessInfo.isExpired ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800 uppercase">
                                <AlertTriangle className="h-3 w-3" />
                                Vencido
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 uppercase">
                                <CheckCircle2 className="h-3 w-3" />
                                Ativo
                              </span>
                            )
                          ) : ag.subscriptionStatus === 'pending_payment' ? (
                            <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 uppercase">
                              <Clock className="h-3 w-3" />
                              Pendente
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800 uppercase">
                              <Ban className="h-3 w-3" />
                              Pausado
                            </span>
                          )}
                          {ag.isCourtesyAccess && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-orange-800">
                              <Gift className="h-3 w-3" />
                              Cortesia{ag.graceDaysGranted ? ` (+${ag.graceDaysGranted}d)` : ''}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Client Contact Details */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 pt-2 border-t border-slate-100">
                        <div className="flex items-center gap-1.5 truncate">
                          <Mail className="h-3.5 w-3.5 text-[#0066FF] shrink-0" />
                          <span className="truncate">{ag.ownerEmail}</span>
                        </div>
                        <div className="flex items-center gap-1.5 truncate">
                          <Phone className="h-3.5 w-3.5 text-[#0066FF] shrink-0" />
                          <span>{formatPhoneBR(contactPhone) || 'Sem telefone'}</span>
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

                      {/* Plan, Payment & Expiry Strip */}
                      <div
                        className={`rounded-xl border p-3 text-[11px] space-y-1.5 ${
                          accessInfo.isExpired
                            ? 'border-rose-200 bg-rose-50/70 text-rose-900'
                            : accessInfo.isExpiringSoon
                            ? 'border-amber-200 bg-amber-50/70 text-amber-900'
                            : 'border-blue-100 bg-blue-50/50 text-slate-700'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span>
                            Plano: <strong className="text-[#071936]">{ag.planName}</strong>
                          </span>
                          <span className="font-extrabold text-[#0066FF] tabular-nums">
                            {formatBRL(ag.planAmount)} · {ag.paymentMethod || 'Pix'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold">{accessInfo.label}</span>
                          <span className="text-slate-500">
                            {ag.hasCompletedOnboarding ? 'Agência configurada' : 'Aguardando 1º acesso'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-slate-500">
                          <span>
                            {ag.subscriptionStatus === 'active'
                              ? `Pago / Entrada${ag.paidAt ? ` em ${formatDateBR(ag.paidAt)}` : ' ativa'}`
                              : ag.subscriptionStatus === 'pending_payment'
                              ? 'Aguardando pagamento / compensação'
                              : 'Cliente pausado manualmente'}
                            {ag.mercadoPagoPaymentId && (
                              <span className="ml-1.5 font-mono text-[#0066FF] font-bold">
                                · MP #{ag.mercadoPagoPaymentId}
                              </span>
                            )}
                          </span>
                        </div>
                        {ag.adminNotes && (
                          <div className="flex items-start gap-1.5 pt-1 border-t border-black/5 text-[11px] text-slate-700">
                            <StickyNote className="h-3.5 w-3.5 text-[#FF6B00] shrink-0 mt-0.5" />
                            <span>{ag.adminNotes}</span>
                          </div>
                        )}
                      </div>

                      {/* Quick Grace Days Bar */}
                      <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-orange-50/70 border border-orange-200/70 px-3 py-2">
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-900 mr-1">
                          <CalendarPlus className="h-3.5 w-3.5 text-[#FF6B00]" />
                          Liberar dias grátis:
                        </span>
                        {[7, 15, 30].map(d => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => handleQuickGraceDays(ag, d)}
                            className="rounded-lg bg-white border border-orange-200 px-2.5 py-1 text-[11px] font-extrabold text-orange-700 hover:bg-[#FF6B00] hover:text-white hover:border-[#FF6B00] transition-colors"
                          >
                            +{d}d
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            setGraceModalAgency(ag);
                            setCustomGraceDays('10');
                            setCustomGraceNote('');
                          }}
                          className="rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:border-[#0066FF] hover:text-[#0066FF] transition-colors"
                        >
                          Personalizar
                        </button>
                      </div>

                      {/* Pure Administrative Actions (No agency workspace inspection clutter) */}
                      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                        {ag.subscriptionStatus !== 'active' ? (
                          <button
                            type="button"
                            onClick={() => {
                              updateAgencySubscriptionStatus(ag.id, 'active');
                              showToast(
                                'success',
                                `Cliente "${ag.agencyName || ag.ownerName}" ativado com sucesso!`
                              );
                            }}
                            className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-extrabold text-white hover:bg-emerald-700"
                          >
                            <PlayCircle className="h-4 w-4" />
                            <span>Ativar Cliente</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              updateAgencySubscriptionStatus(ag.id, 'suspended');
                              showToast(
                                'success',
                                `Cliente "${ag.agencyName || ag.ownerName}" pausado. Você pode reativar quando quiser.`
                              );
                            }}
                            className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-extrabold text-amber-800 hover:bg-amber-100"
                          >
                            <PauseCircle className="h-4 w-4" />
                            <span>Pausar Cliente</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => openEditModal(ag)}
                          className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:border-[#0066FF] hover:text-[#0066FF]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Editar</span>
                        </button>

                        {contactPhone && (
                          <a
                            href={buildWhatsAppLink(
                              contactPhone,
                              `Olá ${ag.ownerName}! Aqui é da equipe Raon System sobre a assinatura da sua agência ${ag.agencyName || ''} (${ag.planName}).`
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Chamar cliente no WhatsApp"
                            className="min-h-[40px] flex items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[#128C7E] hover:bg-emerald-100"
                          >
                            <WhatsAppIcon variant="brand" className="h-4 w-4" />
                          </a>
                        )}

                        {ag.subscriptionStatus === 'pending_payment' && ag.mercadoPagoPaymentId && (
                          <button
                            type="button"
                            onClick={() => handleVerifyAgencyMP(ag)}
                            className="min-h-[40px] rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-[#0066FF] hover:bg-blue-100"
                          >
                            Verificar MP
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setDeletingAgency(ag)}
                          title="Excluir cliente permanentemente"
                          className="min-h-[40px] rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-2 text-rose-600 hover:bg-rose-600 hover:text-white transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: FINANCEIRO SAAS */}
        {tab === 'financial' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
              <div>
                <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-emerald-600" />
                  Financeiro SaaS (Receitas Reais Raon)
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  {usingMpLedger
                    ? 'Valores consolidados diretamente das transações reais do Mercado Pago.'
                    : 'Sincronize com o Mercado Pago para exibir o extrato real completo de pagamentos Pix e Cartão.'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleSyncMercadoPago}
                disabled={isSyncingMpPayments}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                <RefreshCw className={`h-4 w-4 ${isSyncingMpPayments ? 'animate-spin' : ''}`} />
                <span>
                  {isSyncingMpPayments ? 'Sincronizando...' : 'Sincronizar Mercado Pago Agora'}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                <span className="text-[11px] font-bold uppercase text-emerald-800 block">
                  Total Aprovado
                </span>
                <p className="text-2xl font-black text-emerald-700 tabular-nums mt-1">
                  {formatBRL(approvedRevenueTotal)}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <span className="text-[11px] font-bold uppercase text-slate-500 block">
                  Receita via Pix
                </span>
                <p className="text-2xl font-black text-slate-900 tabular-nums mt-1">
                  {formatBRL(approvedPixRevenue)}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <span className="text-[11px] font-bold uppercase text-slate-500 block">
                  Receita via Cartão
                </span>
                <p className="text-2xl font-black text-slate-900 tabular-nums mt-1">
                  {formatBRL(approvedCardRevenue)}
                </p>
              </div>
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
                <span className="text-[11px] font-bold uppercase text-amber-800 block">
                  Pendente / Análise
                </span>
                <p className="text-2xl font-black text-amber-700 tabular-nums mt-1">
                  {formatBRL(pendingRevenueTotal)}
                </p>
              </div>
              <div className="rounded-2xl border border-blue-200 bg-blue-50 p-5">
                <span className="text-[11px] font-bold uppercase text-[#0066FF] block">
                  Ticket Médio
                </span>
                <p className="text-2xl font-black text-[#071936] tabular-nums mt-1">
                  {formatBRL(averageTicket)}
                </p>
              </div>
            </div>

            {/* Revenue by Plan */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {revenueByPlan.map(item => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-extrabold text-slate-800">{item.label}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {item.count} venda(s) aprovada(s)
                    </p>
                  </div>
                  <p className="text-lg font-black text-[#0066FF] tabular-nums">
                    {formatBRL(item.total)}
                  </p>
                </div>
              ))}
            </div>

            {/* Full Transactions Table */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <h2 className="text-sm font-extrabold text-slate-900">
                  Extrato Completo de Pagamentos ({mpSyncedPayments.length})
                </h2>
                {lastMpSyncAt && (
                  <span className="text-[11px] font-semibold text-slate-500">
                    Atualizado em {new Date(lastMpSyncAt).toLocaleString('pt-BR')}
                  </span>
                )}
              </div>

              {mpSyncedPayments.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 space-y-2">
                  <Wallet className="mx-auto h-10 w-10 text-slate-300" />
                  <p className="font-bold text-slate-700">
                    Nenhuma transação encontrada no extrato sincronizado.
                  </p>
                  <p>
                    Verifique se <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono">MERCADO_PAGO_ACCESS_TOKEN</code> está configurado e clique em <strong>Sincronizar Mercado Pago Agora</strong>.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                        <th className="py-2.5 pr-4">ID MP</th>
                        <th className="py-2.5 pr-4">Data</th>
                        <th className="py-2.5 pr-4">Cliente / E-mail</th>
                        <th className="py-2.5 pr-4">Plano</th>
                        <th className="py-2.5 pr-4">Método</th>
                        <th className="py-2.5 pr-4">Valor</th>
                        <th className="py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {mpSyncedPayments.map(p => (
                        <tr key={p.id} className="hover:bg-slate-50/70">
                          <td className="py-3 pr-4 font-mono font-bold text-[#0066FF]">#{p.id}</td>
                          <td className="py-3 pr-4 text-slate-600 whitespace-nowrap">
                            {new Date(p.dateApproved || p.dateCreated).toLocaleString('pt-BR')}
                          </td>
                          <td className="py-3 pr-4">
                            <p className="font-bold text-slate-900">{p.payerName}</p>
                            <p className="text-[11px] text-slate-500">{p.payerEmail || '-'}</p>
                          </td>
                          <td className="py-3 pr-4 font-semibold text-slate-700">{p.planName}</td>
                          <td className="py-3 pr-4 text-slate-700">{p.paymentMethod}</td>
                          <td className="py-3 pr-4 font-extrabold text-slate-900 tabular-nums">
                            {formatBRL(p.transactionAmount)}
                          </td>
                          <td className="py-3">{formatMpStatusBadge(p.status)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: NOTIFICAÇÕES */}
        {tab === 'notifications' && (
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Notificações de Compras & Novas Contas SaaS
                </h2>
                <p className="text-xs text-slate-500">
                  Acompanhe quem contratou, se já pagou, plano escolhido e método de pagamento.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    setIsRefreshingFeed(true);
                    await refreshSaasAdminFeed();
                    await syncMercadoPagoPayments();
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
                <p>Assim que um cliente finalizar uma assinatura ou o Mercado Pago sincronizar uma compra, o alerta aparece aqui.</p>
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
        )}

        {/* TAB 5: PLANOS & CHECKOUT */}
        {tab === 'checkout_settings' && (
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
                  Personalize textos, valores dos planos, chave Pix, link de checkout e regras de liberação.
                </p>
              </div>

              {/* Integration Status Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div
                  className={`rounded-2xl border p-4 space-y-1.5 ${
                    mpConfigured
                      ? 'border-emerald-200 bg-emerald-50/70'
                      : 'border-amber-200 bg-amber-50/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                      <QrCode className="h-4 w-4 text-emerald-600" />
                      Mercado Pago
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                        mpConfigured
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {mpConfigured === null ? '...' : mpConfigured ? 'Conectado' : 'Pendente'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    {mpConfigured
                      ? 'Pix, Cartão e sincronização automática ativos.'
                      : 'Configure MERCADO_PAGO_ACCESS_TOKEN nas variáveis do servidor/Netlify.'}
                  </p>
                </div>

                <div
                  className={`rounded-2xl border p-4 space-y-1.5 ${
                    emailConfigured
                      ? 'border-emerald-200 bg-emerald-50/70'
                      : 'border-amber-200 bg-amber-50/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                      <Mail className="h-4 w-4 text-[#0066FF]" />
                      E-mail Automático (Vitalício)
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                        emailConfigured
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {emailConfigured === null ? '...' : emailConfigured ? 'Ativo' : 'Pendente'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    {emailConfigured
                      ? 'E-mail de boas-vindas do plano Vitalício ativo via Resend.'
                      : 'Adicione RESEND_API_KEY (e opcional EMAIL_FROM) nas variáveis do Netlify/servidor.'}
                  </p>
                </div>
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
                    Link Externo de Pagamento (Opcional)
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
                  Liberar acesso automático após concluir a etapa de pagamento (desmarque para aprovar manualmente cada cliente)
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

            {/* Right: Security & Summary */}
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
                  Menor plano:{' '}
                  <strong className="tabular-nums">
                    {formatBRL(Math.min(...cfgPlans.map(p => p.price)))}
                  </strong>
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
      </main>

      {/* MODAL: EDITAR CLIENTE SAAS */}
      {editingAgency && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#071936]/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white shadow-2xl border border-slate-200">
            <div className="sticky top-0 flex items-center justify-between gap-4 border-b border-slate-100 bg-white px-6 py-4 rounded-t-3xl">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Gerenciar Cliente SaaS
                </h3>
                <p className="text-xs text-slate-500">
                  {editingAgency.agencyName || editingAgency.ownerName} · {editingAgency.ownerEmail}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingAgency(null)}
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditedAgency} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nome da Agência</label>
                  <input
                    type="text"
                    value={editAgencyName}
                    onChange={e => setEditAgencyName(e.target.value)}
                    placeholder="Nome comercial"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-[#0066FF] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Responsável</label>
                  <input
                    type="text"
                    required
                    value={editOwnerName}
                    onChange={e => setEditOwnerName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-[#0066FF] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">E-mail de Login</label>
                  <input
                    type="email"
                    required
                    value={editOwnerEmail}
                    onChange={e => setEditOwnerEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-[#0066FF] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">WhatsApp / Telefone</label>
                  <input
                    type="text"
                    value={editOwnerPhone}
                    onChange={e => setEditOwnerPhone(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-[#0066FF] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Cidade</label>
                  <input
                    type="text"
                    value={editCity}
                    onChange={e => setEditCity(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-[#0066FF] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">UF</label>
                  <input
                    type="text"
                    maxLength={2}
                    value={editState}
                    onChange={e => setEditState(e.target.value.toUpperCase())}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs uppercase focus:border-[#0066FF] focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Plano Contratado</label>
                  <select
                    value={editPlanId}
                    onChange={e => {
                      const nextId = e.target.value;
                      setEditPlanId(nextId);
                      const found = saasConfig.plans.find(p => p.id === nextId);
                      if (found) {
                        setEditPlanName(found.name);
                        setEditPlanAmount(String(found.price));
                      }
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold focus:border-[#0066FF] focus:outline-hidden"
                  >
                    {saasConfig.plans.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({formatBRL(p.price)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Valor Registrado (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editPlanAmount}
                    onChange={e => setEditPlanAmount(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold tabular-nums focus:border-[#0066FF] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Forma de Pagamento</label>
                  <select
                    value={editPaymentMethod}
                    onChange={e => setEditPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold focus:border-[#0066FF] focus:outline-hidden"
                  >
                    <option value="Pix">Pix</option>
                    <option value="Cartão de Crédito">Cartão de Crédito</option>
                    <option value="Boleto">Boleto</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status da Assinatura</label>
                  <select
                    value={editStatus}
                    onChange={e => setEditStatus(e.target.value as SubscriptionStatus)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold focus:border-[#0066FF] focus:outline-hidden"
                  >
                    <option value="active">Ativo (Acesso Liberado)</option>
                    <option value="pending_payment">Aguardando Pagamento</option>
                    <option value="suspended">Pausado (Bloqueado)</option>
                  </select>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-700">
                    Vencimento / Liberação de Acesso
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {[7, 15, 30, 90].map(d => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          const baseIso = editExpiryDate ? fromDateInputValue(editExpiryDate) : undefined;
                          const nextIso = addDaysToExpiry(baseIso, d);
                          setEditExpiryDate(toDateInputValue(nextIso));
                          setEditStatus('active');
                          setEditIsCourtesy(true);
                        }}
                        className="rounded-lg bg-orange-50 border border-orange-200 px-2 py-1 text-[11px] font-bold text-orange-700 hover:bg-[#FF6B00] hover:text-white transition-colors"
                      >
                        +{d}d
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setEditExpiryDate('')}
                      className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-200"
                    >
                      Sem vencimento
                    </button>
                  </div>
                </div>
                <input
                  type="date"
                  value={editExpiryDate}
                  onChange={e => setEditExpiryDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold focus:border-[#0066FF] focus:outline-hidden"
                />
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={editIsCourtesy}
                    onChange={e => setEditIsCourtesy(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#FF6B00]"
                  />
                  <span>Marcar como liberação cortesia (liberado sem pagamento confirmado)</span>
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Observações Internas (visíveis apenas para você no Raon Admin)
                </label>
                <textarea
                  rows={2}
                  value={editAdminNotes}
                  onChange={e => setEditAdminNotes(e.target.value)}
                  placeholder="Ex: Combinado pagar na sexta-feira, liberado +7 dias de cortesia..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-[#0066FF] focus:outline-hidden"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingAgency(null)}
                  className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0066FF] to-[#0099FF] px-5 py-2 text-xs font-extrabold text-white shadow-sm hover:from-[#0052CC] hover:to-[#0088EE]"
                >
                  <Save className="h-4 w-4" />
                  <span>Salvar Alterações</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: LIBERAR DIAS EXTRAS PERSONALIZADOS */}
      {graceModalAgency && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#071936]/70 backdrop-blur-xs p-4">
          <form
            onSubmit={handleConfirmCustomGrace}
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Liberar Dias Extras (Cortesia)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Ativa o cliente <strong>{graceModalAgency.agencyName || graceModalAgency.ownerName}</strong> mesmo sem pagamento confirmado.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGraceModalAgency(null)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Quantos dias deseja liberar?
              </label>
              <input
                type="number"
                required
                min={1}
                max={3650}
                value={customGraceDays}
                onChange={e => setCustomGraceDays(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-bold tabular-nums focus:border-[#FF6B00] focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Motivo / Observação (opcional)
              </label>
              <input
                type="text"
                value={customGraceNote}
                onChange={e => setCustomGraceNote(e.target.value)}
                placeholder="Ex: Prometeu pagar dia 20"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-[#FF6B00] focus:outline-hidden"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setGraceModalAgency(null)}
                className="min-h-[40px] rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#FF6B00] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#E55A00]"
              >
                <CalendarPlus className="h-4 w-4" />
                <span>Liberar Agora</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: CONFIRMAR EXCLUSÃO DE CLIENTE SAAS */}
      {deletingAgency && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#071936]/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-rose-200 space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Excluir Cliente SaaS?
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  Tem certeza que deseja excluir permanentemente a conta{' '}
                  <strong>{deletingAgency.agencyName || deletingAgency.ownerName}</strong> ({deletingAgency.ownerEmail})?
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingAgency(null)}
                className="min-h-[40px] rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = deleteAgencyAccount(deletingAgency.id);
                  showToast(res.success ? 'success' : 'error', res.message);
                  setDeletingAgency(null);
                }}
                className="min-h-[40px] rounded-xl bg-rose-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-rose-700"
              >
                Sim, Excluir Cliente
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

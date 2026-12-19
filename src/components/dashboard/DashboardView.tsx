import React, { useState } from 'react';
import {
  Compass,
  Users,
  Calendar,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowUpRight,
  Copy,
  Check,
  Bus,
  Cake,
  Sparkles,
  Building2,
  QrCode,
  CreditCard,
  FileText,
  Crown,
  Rocket,
  Layers,
  Bell,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { WhatsAppIcon } from '../common/WhatsAppIcon';
import {
  formatBRL,
  formatDateRangeBR,
  calculateTripOccupancy,
  calculateTripFinances,
  buildWhatsAppLink,
  formatPhoneBR,
} from '../../lib/utils';
import {
  getBirthdayInfo,
  buildBirthdayWhatsAppMessage,
  enrichAndSortTravelersByBirthday,
} from '../../lib/birthdays';
import { getAgencyAccessInfo } from '../../lib/saasAccess';

interface DashboardViewProps {
  onOpenNewTripModal: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onOpenNewTripModal }) => {
  const {
    trips,
    registrations,
    payments,
    expenses,
    travelers,
    canAccessFinancial,
    isRaonAdmin,
    agencies,
    unreadNotificationsCount,
    openSaasClientsWithFilter,
    setSelectedTripId,
    setActiveMenu,
    setPublicTripSlug,
    setPublicCheckinSlug,
  } = useApp();
  const [copiedTripId, setCopiedTripId] = useState<string | null>(null);

  // SaaS Breakdown Metrics for Raon Admin
  const saasMetrics = {
    total: agencies.length,
    active: agencies.filter(a => a.subscriptionStatus === 'active').length,
    pending: agencies.filter(a => a.subscriptionStatus === 'pending_payment').length,
    paidPix: agencies.filter(
      a => a.subscriptionStatus === 'active' && (a.paymentMethod || 'Pix') === 'Pix'
    ).length,
    paidCard: agencies.filter(
      a => a.subscriptionStatus === 'active' && a.paymentMethod === 'Cartão de Crédito'
    ).length,
    boleto: agencies.filter(a => a.paymentMethod === 'Boleto').length,
    planNoSetup: agencies.filter(a => a.planId === 'mensal_sem_implantacao').length,
    planWithSetup: agencies.filter(a => a.planId === 'mensal_com_implantacao').length,
    planCustomApp: agencies.filter(a => a.planId === 'vitalicio_personalizado').length,
    expired: agencies.filter(a => getAgencyAccessInfo(a).isExpired).length,
    expiringSoon: agencies.filter(a => getAgencyAccessInfo(a).isExpiringSoon).length,
    courtesy: agencies.filter(a => a.isCourtesyAccess).length,
  };

  // Birthday metrics for immediate notifications & upcoming alerts
  const enrichedTravelers = enrichAndSortTravelersByBirthday(travelers);
  const birthdaysToday = enrichedTravelers.filter(t => t.birthdayInfo.isToday);
  const birthdaysWeek = enrichedTravelers.filter(t => t.birthdayInfo.isUpcomingWeek);
  const spotlightBirthdays = enrichedTravelers.filter(t => t.birthdayInfo.hasBirthday && t.birthdayInfo.daysUntil <= 15).slice(0, 4);

  // Derived metrics from real data
  const publishedTrips = trips.filter(t => t.status === 'publicada');
  const now = new Date();
  const upcomingTrips = publishedTrips.filter(t => new Date(t.departureDate) >= now);

  const confirmedRegistrations = registrations.filter(r => r.status === 'confirmed');
  const pendingRegistrations = registrations.filter(r => r.status === 'pending');
  const waitlistRegistrations = registrations.filter(r => r.status === 'waitlist');

  // Overall capacity & availability
  const totalCapacity = publishedTrips.reduce((acc, t) => acc + t.capacity, 0);
  const occupiedSlots = publishedTrips.reduce((acc, t) => {
    const occ = calculateTripOccupancy(t, registrations);
    return acc + occ.occupiedSlots;
  }, 0);
  const availableSlots = Math.max(0, totalCapacity - occupiedSlots);

  // Financial indicators
  const totalReceived = payments.filter(p => !p.refunded).reduce((acc, p) => acc + p.amount, 0);
  const activeRegs = registrations.filter(r => r.status !== 'cancelled');
  const totalContracted = activeRegs.reduce((acc, r) => acc + (r.effectiveDue || 0), 0);
  const totalToReceive = Math.max(0, totalContracted - totalReceived);

  // Overdue registrations
  const overdueRegs = activeRegs.filter(r => r.financialStatus === 'overdue');
  const overdueAmount = overdueRegs.reduce((acc, r) => {
    const paidForReg = payments
      .filter(p => p.registrationId === r.id && !p.refunded)
      .reduce((pAcc, p) => pAcc + p.amount, 0);
    return acc + Math.max(0, r.effectiveDue - paidForReg);
  }, 0);

  const totalExpenses = expenses.reduce((acc, e) => acc + e.amount, 0);

  // Trips nearing capacity or full
  const fullTrips = publishedTrips.filter(t => {
    const occ = calculateTripOccupancy(t, registrations);
    return occ.isFull;
  });

  const handleCopyLink = (tripSlug: string, tripId: string) => {
    const url = `${window.location.origin}${window.location.pathname}?viagem=${tripSlug}`;
    navigator.clipboard.writeText(url);
    setCopiedTripId(tripId);
    setTimeout(() => setCopiedTripId(null), 2000);
  };

  const handleShareWhatsApp = (trip: typeof trips[0]) => {
    const url = `${window.location.origin}${window.location.pathname}?viagem=${trip.slug}`;
    const message = `Olá! Confira nossa viagem para *${trip.name}* com a Raon System!\nDatas: ${formatDateRangeBR(
      trip.departureDate,
      trip.returnDate
    )}\nValor: ${formatBRL(trip.pricePerPerson)}\nGaranta sua vaga no link:\n${url}`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`, '_blank');
  };

  const handleViewTrip = (tripId: string) => {
    setSelectedTripId(tripId);
    setActiveMenu('trips');
  };

  return (
    <div className="space-y-8 pb-12">
      {/* 👑 RAON ADMIN SAAS CLIENTS OVERVIEW ON DASHBOARD */}
      {isRaonAdmin && (
        <section className="rounded-3xl bg-gradient-to-br from-[#071936] via-[#0B234A] to-[#0042A6] p-5 sm:p-7 text-white shadow-lg space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#FFA800]">
                <Building2 className="h-4 w-4" />
                Painel Clientes SaaS · Visão Geral
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Clientes SaaS por Pagamento e Plano
              </h2>
              <p className="text-xs text-sky-100/80">
                Clique em qualquer indicador abaixo para abrir a aba <strong>Clientes SaaS</strong> já filtrada.
              </p>
            </div>

            <button
              type="button"
              onClick={() => openSaasClientsWithFilter({})}
              className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#FF9500] px-4 py-2 text-xs font-extrabold text-white shadow-md hover:from-[#E55A00] hover:to-[#FF8500] transition-all"
            >
              <Building2 className="h-4 w-4" />
              <span>Abrir Clientes SaaS ({saasMetrics.total})</span>
              {unreadNotificationsCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[10px] font-black text-[#FF6B00]">
                  <Bell className="h-3 w-3" />
                  {unreadNotificationsCount}
                </span>
              )}
            </button>
          </div>

          {/* Payment & Status Breakdown */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <button
              type="button"
              onClick={() => openSaasClientsWithFilter({})}
              className="text-left rounded-2xl border border-white/15 bg-white/10 p-3.5 hover:bg-white/15 transition-colors"
            >
              <span className="text-[10px] font-bold uppercase tracking-wider text-sky-200 block">
                Total Clientes
              </span>
              <p className="text-2xl font-black text-white tabular-nums mt-1">{saasMetrics.total}</p>
              <span className="text-[10px] text-sky-200/80">Todas as contas</span>
            </button>

            <button
              type="button"
              onClick={() => openSaasClientsWithFilter({ status: 'active' })}
              className="text-left rounded-2xl border border-emerald-400/30 bg-emerald-500/15 p-3.5 hover:bg-emerald-500/25 transition-colors"
            >
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-200 block">
                Pagos / Ativos
              </span>
              <p className="text-2xl font-black text-emerald-300 tabular-nums mt-1">
                {saasMetrics.active}
              </p>
              <span className="text-[10px] text-emerald-100/80">Acesso liberado</span>
            </button>

            <button
              type="button"
              onClick={() => openSaasClientsWithFilter({ status: 'pending_payment' })}
              className="text-left rounded-2xl border border-amber-400/30 bg-amber-500/15 p-3.5 hover:bg-amber-500/25 transition-colors"
            >
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-200 block">
                Aguardando
              </span>
              <p className="text-2xl font-black text-[#FFA800] tabular-nums mt-1">
                {saasMetrics.pending}
              </p>
              <span className="text-[10px] text-amber-100/80">Boleto / pendente</span>
            </button>

            <button
              type="button"
              onClick={() => openSaasClientsWithFilter({ status: 'active', paymentMethod: 'Pix' })}
              className="text-left rounded-2xl border border-white/15 bg-white/10 p-3.5 hover:bg-white/15 transition-colors"
            >
              <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-200">
                <QrCode className="h-3 w-3" /> Pagaram Pix
              </span>
              <p className="text-2xl font-black text-white tabular-nums mt-1">
                {saasMetrics.paidPix}
              </p>
              <span className="text-[10px] text-sky-200/80">Pix aprovado</span>
            </button>

            <button
              type="button"
              onClick={() =>
                openSaasClientsWithFilter({ status: 'active', paymentMethod: 'Cartão de Crédito' })
              }
              className="text-left rounded-2xl border border-white/15 bg-white/10 p-3.5 hover:bg-white/15 transition-colors"
            >
              <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-sky-200">
                <CreditCard className="h-3 w-3" /> Pagaram Cartão
              </span>
              <p className="text-2xl font-black text-white tabular-nums mt-1">
                {saasMetrics.paidCard}
              </p>
              <span className="text-[10px] text-sky-200/80">Cartão aprovado</span>
            </button>

            <button
              type="button"
              onClick={() => openSaasClientsWithFilter({ paymentMethod: 'Boleto' })}
              className="text-left rounded-2xl border border-white/15 bg-white/10 p-3.5 hover:bg-white/15 transition-colors"
            >
              <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                <FileText className="h-3 w-3" /> Boleto
              </span>
              <p className="text-2xl font-black text-white tabular-nums mt-1">
                {saasMetrics.boleto}
              </p>
              <span className="text-[10px] text-sky-200/80">Boletos emitidos</span>
            </button>
          </div>

          {(saasMetrics.expired > 0 || saasMetrics.expiringSoon > 0 || saasMetrics.courtesy > 0) && (
            <div className="flex flex-wrap items-center gap-2">
              {saasMetrics.expired > 0 && (
                <button
                  type="button"
                  onClick={() => openSaasClientsWithFilter({ accessState: 'expired' })}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/20 border border-rose-400/40 px-3 py-1.5 text-[11px] font-bold text-rose-200 hover:bg-rose-500/30 transition-colors"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>{saasMetrics.expired} vencida{saasMetrics.expired > 1 ? 's' : ''} (gerenciar renovação)</span>
                </button>
              )}
              {saasMetrics.expiringSoon > 0 && (
                <button
                  type="button"
                  onClick={() => openSaasClientsWithFilter({ accessState: 'expiring' })}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/20 border border-amber-400/40 px-3 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-500/30 transition-colors"
                >
                  <Clock className="h-3.5 w-3.5" />
                  <span>{saasMetrics.expiringSoon} a vencer em até 7 dias</span>
                </button>
              )}
              {saasMetrics.courtesy > 0 && (
                <button
                  type="button"
                  onClick={() => openSaasClientsWithFilter({ accessState: 'courtesy' })}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500/20 border border-sky-400/40 px-3 py-1.5 text-[11px] font-bold text-sky-100 hover:bg-sky-500/30 transition-colors"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{saasMetrics.courtesy} com liberação cortesia</span>
                </button>
              )}
            </div>
          )}

          {/* Plans Breakdown */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => openSaasClientsWithFilter({ planId: 'mensal_sem_implantacao' })}
              className="flex items-center justify-between rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-left hover:bg-white/15 transition-colors"
            >
              <div>
                <span className="flex items-center gap-1.5 text-[11px] font-bold text-sky-200">
                  <Layers className="h-3.5 w-3.5 text-[#FFA800]" />
                  Plano Sem Implantação
                </span>
                <span className="text-[10px] text-sky-200/75">Autogestão sem loja/mapa</span>
              </div>
              <span className="text-2xl font-black text-white tabular-nums">
                {saasMetrics.planNoSetup}
              </span>
            </button>

            <button
              type="button"
              onClick={() => openSaasClientsWithFilter({ planId: 'mensal_com_implantacao' })}
              className="flex items-center justify-between rounded-2xl border border-[#FF6B00]/50 bg-[#FF6B00]/20 px-4 py-3 text-left hover:bg-[#FF6B00]/30 transition-colors"
            >
              <div>
                <span className="flex items-center gap-1.5 text-[11px] font-bold text-[#FFA800]">
                  <Rocket className="h-3.5 w-3.5" />
                  Plano Com Implantação
                </span>
                <span className="text-[10px] text-sky-100/80">Mensal completo c/ suporte</span>
              </div>
              <span className="text-2xl font-black text-white tabular-nums">
                {saasMetrics.planWithSetup}
              </span>
            </button>

            <button
              type="button"
              onClick={() => openSaasClientsWithFilter({ planId: 'vitalicio_personalizado' })}
              className="flex items-center justify-between rounded-2xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-3 text-left hover:bg-emerald-500/25 transition-colors"
            >
              <div>
                <span className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-200">
                  <Crown className="h-3.5 w-3.5 text-emerald-300" />
                  Aplicativo Próprio Personalizado
                </span>
                <span className="text-[10px] text-emerald-100/80">Vitalício exclusivo</span>
              </div>
              <span className="text-2xl font-black text-emerald-300 tabular-nums">
                {saasMetrics.planCustomApp}
              </span>
            </button>
          </div>
        </section>
      )}

      {/* 🎂 FESTIVE TODAY BIRTHDAY BANNER */}
      {birthdaysToday.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border-2 border-[#FF6B00] bg-gradient-to-r from-orange-50 via-amber-50 to-sky-50 p-4 text-orange-950 shadow-sm">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF6B00] to-[#0066FF] text-white shadow-xs">
              <Cake className="h-6 w-6" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-orange-200/80 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-orange-900 tracking-wide">
                <Sparkles className="h-3 w-3 text-[#FF6B00]" />
                <span>Notificação de Hoje</span>
              </div>
              <h4 className="font-bold text-sm sm:text-base text-slate-900 mt-0.5">
                🎉 Hoje é aniversário de {birthdaysToday.map(t => t.fullName).join(', ')}!
              </h4>
              <p className="text-xs text-orange-900/80">
                Envie os parabéns e ofereça um voucher comemorativo para garantir a próxima reserva.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => {
                const traveler = birthdaysToday[0];
                const cleanPhone = traveler.phone.replace(/\D/g, '');
                const phoneWithCountry = cleanPhone.startsWith('55') ? cleanPhone : `55${cleanPhone}`;
                const text = buildBirthdayWhatsAppMessage(traveler, 'Raon System');
                window.open(`https://wa.me/${phoneWithCountry}?text=${encodeURIComponent(text)}`, '_blank');
              }}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#25D366] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#1EBE5D] shadow-xs transition-colors"
            >
              <WhatsAppIcon className="h-4 w-4" />
              <span>WhatsApp Parabéns</span>
            </button>
            <button
              onClick={() => setActiveMenu('birthdays')}
              className="min-h-[40px] rounded-xl border border-blue-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0066FF] hover:bg-blue-50 transition-colors"
            >
              Ver Central
            </button>
          </div>
        </div>
      )}

      {/* ⏰ UPCOMING WEEK BIRTHDAYS ALERT */}
      {birthdaysWeek.length > 0 && birthdaysToday.length === 0 && (
        <div className="flex items-center justify-between rounded-2xl border border-amber-300 bg-amber-50/90 p-4 text-amber-950 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-200 text-amber-800">
              <Cake className="h-5 w-5" />
            </div>
            <div>
              <h4 className="font-semibold text-sm">
                Alerta de Aniversários: {birthdaysWeek.length} {birthdaysWeek.length === 1 ? 'cliente comemora esta semana' : 'clientes comemoram esta semana'}
              </h4>
              <p className="text-xs text-amber-800">
                {birthdaysWeek.map(t => `${t.fullName.split(' ')[0]} (${t.birthdayInfo.statusText})`).join(' • ')}
              </p>
            </div>
          </div>
          <button
            onClick={() => setActiveMenu('birthdays')}
            className="rounded-lg bg-amber-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 transition-colors whitespace-nowrap"
          >
            Ver Aniversariantes
          </button>
        </div>
      )}

      {/* Critical Alerts Banner (if pending registrations or full trips exist) */}
      {(pendingRegistrations.length > 0 || fullTrips.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {pendingRegistrations.length > 0 && (
            <div className="flex items-center justify-between rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-amber-900 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                  <Clock className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-semibold text-sm">
                    {pendingRegistrations.length} {pendingRegistrations.length === 1 ? 'inscrição aguardando aprovação' : 'inscrições aguardando aprovação'}
                  </h4>
                  <p className="text-xs text-amber-700">
                    Viajantes aguardam validação no painel para confirmar a vaga.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setActiveMenu('travelers')}
                className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 transition-colors whitespace-nowrap"
              >
                Revisar
              </button>
            </div>
          )}

          {fullTrips.length > 0 && (
            <div className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50/90 p-4 text-rose-900 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-semibold text-sm">
                    {fullTrips.length} {fullTrips.length === 1 ? 'viagem lotada' : 'viagens lotadas'} (100% ocupada)
                  </h4>
                  <p className="text-xs text-rose-700">
                    Novas inscrições são direcionadas automaticamente para a lista de espera.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setActiveMenu('trips')}
                className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 transition-colors whitespace-nowrap"
              >
                Ver Viagens
              </button>
            </div>
          )}
        </div>
      )}

      {/* 8 Essential Stat Cards */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">
            Visão Geral em Tempo Real
          </h2>
          <span className="text-xs text-slate-500">
            Atualizado a partir dos registros confirmados
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Viagens Ativas */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-all hover:border-slate-300">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs font-medium uppercase tracking-wider">Viagens Ativas</span>
              <Compass className="h-4 w-4 text-blue-600" />
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
              {publishedTrips.length}
            </div>
            <div className="mt-2 text-xs text-slate-500">
              {trips.length} cadastradas no total
            </div>
          </div>

          {/* Card 2: Próximas Viagens */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-all hover:border-slate-300">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs font-medium uppercase tracking-wider">Próximos Embarques</span>
              <Calendar className="h-4 w-4 text-orange-600" />
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
              {upcomingTrips.length}
            </div>
            <div className="mt-2 text-xs text-slate-500">
              Nos próximos meses
            </div>
          </div>

          {/* Card 3: Viajantes Confirmados */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-all hover:border-slate-300">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs font-medium uppercase tracking-wider">Viajantes Confirmados</span>
              <Users className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
              {confirmedRegistrations.length}
            </div>
            <div className="mt-2 text-xs text-slate-500">
              +{waitlistRegistrations.length} em lista de espera
            </div>
          </div>

          {/* Card 4: Vagas Disponíveis */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-all hover:border-slate-300">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs font-medium uppercase tracking-wider">Vagas Disponíveis</span>
              <CheckCircle2 className="h-4 w-4 text-cyan-600" />
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
              {availableSlots}
            </div>
            <div className="mt-2 text-xs text-slate-500">
              De {totalCapacity} vagas totais
            </div>
          </div>

          {/* Card 5-8: Financeiro (Oculto para Raon Admin) */}
          {canAccessFinancial && (
            <>
              {/* Card 5: Pagamentos Recebidos */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-all hover:border-slate-300">
                <div className="flex items-center justify-between text-slate-500 mb-2">
                  <span className="text-xs font-medium uppercase tracking-wider">Total Recebido</span>
                  <div className="h-2 w-2 rounded-full bg-emerald-500" />
                </div>
                <div className="text-xl sm:text-2xl font-bold text-emerald-600 tabular-nums">
                  {formatBRL(totalReceived)}
                </div>
                <div className="mt-2 text-xs text-slate-500">
                  Confirmado em caixa/banco
                </div>
              </div>

              {/* Card 6: A Receber */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-all hover:border-slate-300">
                <div className="flex items-center justify-between text-slate-500 mb-2">
                  <span className="text-xs font-medium uppercase tracking-wider">A Receber</span>
                  <div className="h-2 w-2 rounded-full bg-amber-500" />
                </div>
                <div className="text-xl sm:text-2xl font-bold text-amber-600 tabular-nums">
                  {formatBRL(totalToReceive)}
                </div>
                <div className="mt-2 text-xs text-slate-500">
                  Saldos das inscrições
                </div>
              </div>

              {/* Card 7: Pagamentos Atrasados */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-all hover:border-slate-300">
                <div className="flex items-center justify-between text-slate-500 mb-2">
                  <span className="text-xs font-medium uppercase tracking-wider">Atrasados</span>
                  <div className="h-2 w-2 rounded-full bg-rose-500" />
                </div>
                <div className="text-xl sm:text-2xl font-bold text-rose-600 tabular-nums">
                  {formatBRL(overdueAmount)}
                </div>
                <div className="mt-2 text-xs text-slate-500">
                  {overdueRegs.length} {overdueRegs.length === 1 ? 'viajante pendente' : 'viajantes pendentes'}
                </div>
              </div>

              {/* Card 8: Despesas Totais */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-all hover:border-slate-300">
                <div className="flex items-center justify-between text-slate-500 mb-2">
                  <span className="text-xs font-medium uppercase tracking-wider">Despesas</span>
                  <div className="h-2 w-2 rounded-full bg-slate-400" />
                </div>
                <div className="text-xl sm:text-2xl font-bold text-slate-800 tabular-nums">
                  {formatBRL(totalExpenses)}
                </div>
                <div className="mt-2 text-xs text-slate-500">
                  Gastos operacionais
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Aniversariantes em Destaque (Hoje & Próximos) */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-100 text-orange-600">
              <Cake className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                Aniversariantes em Destaque
              </h2>
              <p className="text-xs text-slate-500">
                Acompanhe clientes que fazem aniversário hoje ou nos próximos dias para fidelização
              </p>
            </div>
          </div>
          <button
            onClick={() => setActiveMenu('birthdays')}
            className="flex items-center gap-1.5 text-xs font-semibold text-orange-600 hover:text-orange-700"
          >
            <span>Ver Central de Aniversariantes</span>
            <ArrowUpRight className="h-4 w-4" />
          </button>
        </div>

        {spotlightBirthdays.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
            Nenhum aniversário previsto para os próximos 15 dias. Todos os aniversários de novos inscritos são registrados automaticamente.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {spotlightBirthdays.map(t => {
              const info = t.birthdayInfo;
              return (
                <div
                  key={t.id}
                  className={`relative flex flex-col justify-between rounded-2xl border p-4 transition-all shadow-xs ${
                    info.isToday
                      ? 'border-2 border-orange-500 bg-orange-50/50 ring-2 ring-orange-200'
                      : info.isUpcomingWeek
                      ? 'border-amber-300 bg-amber-50/30'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-black uppercase ${
                          info.isToday
                            ? 'bg-orange-600 text-white animate-pulse'
                            : info.isUpcomingWeek
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {info.isToday ? '🎉 Hoje!' : info.statusText}
                      </span>
                      <span className="text-[11px] font-bold text-slate-500">
                        {info.day}/{info.month.toString().padStart(2, '0')}
                      </span>
                    </div>

                    <h4 className="font-bold text-slate-900 text-sm truncate">
                      {t.fullName}
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {info.isToday ? `Completou ${info.turningAge} anos` : `Vai completar ${info.turningAge} anos`}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1 truncate">
                      {t.city ? `${t.city}/${t.state}` : 'Cliente Raon'} • {formatPhoneBR(t.phone) || t.phone}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100">
                    <button
                      onClick={() => {
                        const cleanPhone = t.phone.replace(/\D/g, '');
                        const phoneWithCountry = cleanPhone.startsWith('55') ? cleanPhone : `55${cleanPhone}`;
                        const text = buildBirthdayWhatsAppMessage(t, 'Raon System');
                        window.open(`https://wa.me/${phoneWithCountry}?text=${encodeURIComponent(text)}`, '_blank');
                      }}
                      className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366] py-2 text-xs font-bold text-white hover:bg-[#1EBE5D] transition-colors shadow-xs"
                    >
                      <WhatsAppIcon className="h-4 w-4" />
                      <span>{info.isToday ? 'Parabenizar Hoje' : 'WhatsApp'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Trips List with Progress & Live Occupancy */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 tracking-tight">
              Viagens em Destaque & Ocupação
            </h2>
            <p className="text-xs text-slate-500">
              Acompanhamento de vagas, ingressos e links públicos para divulgação rápida
            </p>
          </div>
          <button
            onClick={() => setActiveMenu('trips')}
            className="flex items-center gap-1.5 text-xs font-semibold text-orange-600 hover:text-orange-700"
          >
            <span>Ver todas as viagens ({trips.length})</span>
            <ArrowUpRight className="h-4 w-4" />
          </button>
        </div>

        {trips.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <Compass className="mx-auto h-12 w-12 text-slate-400" />
            <h3 className="mt-3 text-base font-semibold text-slate-800">
              Nenhuma viagem cadastrada ainda
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Comece cadastrando sua primeira excursão ou roteiro turístico para a Raon System.
            </p>
            <button
              onClick={onOpenNewTripModal}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-700"
            >
              + Cadastrar primeira viagem
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {trips.slice(0, 6).map(trip => {
              const occ = calculateTripOccupancy(trip, registrations);
              const fin = calculateTripFinances(trip, registrations, payments, expenses);

              return (
                <div
                  key={trip.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs transition-all hover:shadow-md hover:border-slate-300"
                >
                  {/* Card Image Banner */}
                  <div className="relative h-44 w-full bg-slate-900 overflow-hidden">
                    {trip.imageUrl ? (
                      <img
                        src={trip.imageUrl}
                        alt={trip.name}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-linear-to-tr from-slate-900 to-slate-800 text-slate-500">
                        <Compass className="h-10 w-10 text-orange-400/50" />
                      </div>
                    )}

                    {/* Gradient Overlay for Legibility */}
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />

                    {/* Over-image metadata */}
                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
                      <span className="rounded-md bg-slate-900/80 px-2 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
                        {trip.category}
                      </span>

                      {occ.isFull ? (
                        <span className="rounded-md bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white uppercase tracking-wider animate-pulse">
                          VIAGEM LOTADA
                        </span>
                      ) : trip.status === 'rascunho' ? (
                        <span className="rounded-md bg-slate-800/80 px-2 py-1 text-[11px] font-medium text-slate-300 backdrop-blur-xs">
                          Rascunho
                        </span>
                      ) : (
                        <span className="rounded-md bg-emerald-600/90 px-2 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
                          {occ.availableSlots} vagas livres
                        </span>
                      )}
                    </div>

                    <div className="absolute bottom-3 left-3 right-3 text-white">
                      <p className="text-[11px] text-orange-300 font-medium">
                        {trip.destination}
                      </p>
                      <h3 className="text-base font-bold text-white line-clamp-1">
                        {trip.name}
                      </h3>
                    </div>
                  </div>

                  {/* Card Content */}
                  <div className="flex flex-1 flex-col p-5 space-y-4">
                    {/* Unboxed Metadata (Zero-pill discipline) */}
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span>{formatDateRangeBR(trip.departureDate, trip.returnDate)}</span>
                      <span aria-hidden="true">·</span>
                      <span>Saída {trip.departureTime}</span>
                    </div>

                    {/* Occupancy Progress Bar */}
                    <div>
                      <div className="flex items-center justify-between text-xs font-medium mb-1.5">
                        <span className="text-slate-600">
                          Ocupação ({occ.occupiedSlots}/{occ.totalCapacity} vagas)
                        </span>
                        <span
                          className={`font-bold tabular-nums ${
                            occ.isFull ? 'text-rose-600' : 'text-slate-900'
                          }`}
                        >
                          {occ.occupancyPercent}%
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            occ.isFull
                              ? 'bg-rose-500'
                              : occ.occupancyPercent > 75
                              ? 'bg-amber-500'
                              : 'bg-orange-500'
                          }`}
                          style={{ width: `${occ.occupancyPercent}%` }}
                        />
                      </div>
                    </div>

                    {/* Price and Financial/Occupancy Mini Summary */}
                    <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                      <div>
                        <span className="text-[10px] uppercase tracking-wider text-slate-400 font-medium">
                          Preço / viajante
                        </span>
                        <p className="text-sm font-bold text-slate-900 tabular-nums">
                          {formatBRL(trip.pricePerPerson)}
                        </p>
                      </div>

                      {canAccessFinancial ? (
                        <div className="text-right">
                          <span className="text-[10px] uppercase tracking-wider text-slate-400 font-medium">
                            Arrecadado
                          </span>
                          <p className="text-sm font-semibold text-emerald-600 tabular-nums">
                            {formatBRL(fin.totalReceived)}
                          </p>
                        </div>
                      ) : (
                        <div className="text-right">
                          <span className="text-[10px] uppercase tracking-wider text-slate-400 font-medium">
                            Confirmados
                          </span>
                          <p className="text-sm font-semibold text-[#0066FF] tabular-nums">
                            {occ.confirmed} / {occ.totalCapacity}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Action buttons */}
                    <div className="mt-auto pt-3 border-t border-slate-100 flex items-center gap-1.5">
                      <button
                        onClick={() => handleViewTrip(trip.id)}
                        className="flex-1 min-h-[40px] rounded-xl bg-gradient-to-r from-[#071936] to-[#0052CC] px-3 py-2 text-xs font-semibold text-white hover:opacity-95 transition-opacity"
                      >
                        Ver Detalhes
                      </button>

                      <button
                        onClick={() => setPublicCheckinSlug(trip.slug)}
                        title="Portal do Viajante (Login com CPF) & Presença no Transporte"
                        className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-orange-200 bg-orange-50 p-2 text-[#FF6B00] hover:bg-orange-100 transition-colors"
                      >
                        <Bus className="h-4 w-4" />
                      </button>

                      <button
                        onClick={() => handleCopyLink(trip.slug, trip.id)}
                        title="Copiar link público da viagem"
                        className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 p-2 text-slate-600 hover:border-[#0066FF] hover:text-[#0066FF] transition-colors"
                      >
                        {copiedTripId === trip.id ? (
                          <Check className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </button>

                      <button
                        onClick={() => handleShareWhatsApp(trip)}
                        title="Compartilhar no WhatsApp"
                        className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[#25D366]/35 bg-[#25D366]/10 p-2 text-[#128C7E] hover:bg-[#25D366] hover:text-white transition-colors"
                      >
                        <WhatsAppIcon className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

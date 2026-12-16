import React, { useRef, useEffect } from 'react';
import {
  Menu,
  Plus,
  Compass,
  Cake,
  ShieldCheck,
  UserCheck,
  LayoutDashboard,
  Users,
  Wallet,
  Handshake,
  ShoppingBag,
  BarChart3,
  Settings,
  LogOut,
  Building2,
} from 'lucide-react';
import { useApp, ActiveMenu } from '../../context/AppContext';
import { getBirthdayInfo } from '../../lib/birthdays';
import { RaonLogo } from '../common/RaonLogo';

interface HeaderProps {
  onOpenMobileMenu: () => void;
  onOpenNewTripModal: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenMobileMenu, onOpenNewTripModal }) => {
  const {
    activeMenu,
    setActiveMenu,
    selectedTripId,
    trips,
    setSelectedTripId,
    currentUser,
    isRaonAdmin,
    canAccessFinancial,
    currentAgency,
    settings,
    travelers,
    planCapabilities,
    unreadNotificationsCount,
    logout,
  } = useApp();

  const mobileNavRef = useRef<HTMLDivElement | null>(null);
  const selectedTrip = trips.find(t => t.id === selectedTripId);
  const isAdmin = currentUser?.role === 'agency_admin' || currentUser?.role === 'raon_admin';

  const birthdaysToday = travelers.filter(t => getBirthdayInfo(t.birthDate).isToday);
  const birthdaysWeek = travelers.filter(t => getBirthdayInfo(t.birthDate).isUpcomingWeek);
  const totalBirthdayAlerts = birthdaysToday.length + birthdaysWeek.length;

  const mobileTabs: {
    id: ActiveMenu;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string | number;
  }[] = [
    ...(isRaonAdmin
      ? [
          {
            id: 'saas_agencies' as ActiveMenu,
            label: 'Clientes SaaS',
            icon: Building2,
            badge: unreadNotificationsCount > 0 ? unreadNotificationsCount : undefined,
          },
        ]
      : []),
    { id: 'dashboard', label: 'Início', icon: LayoutDashboard },
    { id: 'trips', label: 'Viagens', icon: Compass },
    { id: 'travelers', label: 'Viajantes', icon: Users },
    {
      id: 'birthdays',
      label: 'Aniversários',
      icon: Cake,
      badge: birthdaysToday.length > 0 ? birthdaysToday.length : undefined,
    },
    ...(canAccessFinancial
      ? [{ id: 'financial' as ActiveMenu, label: 'Financeiro', icon: Wallet }]
      : []),
    ...(planCapabilities.allowPartners
      ? [{ id: 'partners' as ActiveMenu, label: 'Parceiros', icon: Handshake }]
      : []),
    ...(planCapabilities.allowStore
      ? [{ id: 'products' as ActiveMenu, label: 'Produtos', icon: ShoppingBag }]
      : []),
    { id: 'reports', label: 'Relatórios', icon: BarChart3 },
    ...(isAdmin
      ? [{ id: 'coordinators' as ActiveMenu, label: 'Equipe', icon: ShieldCheck }]
      : []),
    { id: 'settings', label: 'Ajustes', icon: Settings },
  ];

  // Auto-center active tab in the mobile top tab bar
  useEffect(() => {
    if (!mobileNavRef.current) return;
    const activeBtn = mobileNavRef.current.querySelector<HTMLElement>('[data-active="true"]');
    if (activeBtn) {
      activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activeMenu]);

  const getMenuTitle = () => {
    switch (activeMenu) {
      case 'saas_agencies':
        return 'Raon Admin — Clientes SaaS & Assinaturas';
      case 'dashboard':
        return `Dashboard — ${currentAgency?.agencyName || settings.agencyName || 'Agência'}`;
      case 'trips':
        return selectedTrip ? selectedTrip.name : 'Gestão de Viagens';
      case 'travelers':
        return 'Viajantes & Documentos';
      case 'birthdays':
        return 'Gestão de Aniversariantes & Alertas';
      case 'financial':
        return 'Controle Financeiro Geral';
      case 'partners':
        return 'Parceiros & Fornecedores';
      case 'products':
        return 'Produtos & Loja da Agência';
      case 'reports':
        return 'Relatórios & Exportações';
      case 'coordinators':
        return 'Coordenadores & Equipe';
      case 'settings':
        return 'Configurações da Agência';
      default:
        return 'Raon System';
    }
  };

  const handleMobileTabClick = (id: ActiveMenu) => {
    setActiveMenu(id);
    setSelectedTripId(null);
  };

  return (
    <header className="sticky top-0 z-30 w-full border-b border-blue-100/90 bg-white/95 backdrop-blur-md shadow-2xs">
      {/* Accent top hairline in Raon Orange + Blue */}
      <div className="h-[3px] w-full bg-gradient-to-r from-[#FF6B00] via-[#FFA800] to-[#0066FF]" />

      {/* Mobile Compact App Row (< lg) */}
      <div className="flex lg:hidden h-14 items-center justify-between gap-2 px-3">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={onOpenMobileMenu}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100/90 text-slate-700 hover:bg-blue-50 hover:text-[#0066FF] active:scale-95 transition-all"
            aria-label="Abrir menu lateral"
          >
            <Menu className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => handleMobileTabClick('dashboard')}
            className="flex items-center min-w-0"
          >
            <RaonLogo size="xs" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {totalBirthdayAlerts > 0 && (
            <button
              onClick={() => handleMobileTabClick('birthdays')}
              title="Ver aniversariantes"
              className={`relative flex h-10 w-10 items-center justify-center rounded-xl border transition-colors ${
                birthdaysToday.length > 0
                  ? 'border-[#FF6B00]/40 bg-orange-50 text-[#FF6B00]'
                  : 'border-amber-200 bg-amber-50 text-amber-600'
              }`}
            >
              <Cake className="h-4.5 w-4.5" />
              <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FF6B00] px-1 text-[9px] font-black text-white">
                {birthdaysToday.length > 0 ? birthdaysToday.length : birthdaysWeek.length}
              </span>
            </button>
          )}

          <button
            onClick={onOpenNewTripModal}
            className="flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#FF9500] px-3 text-xs font-extrabold text-white shadow-sm shadow-orange-500/20 active:scale-[0.97] transition-all whitespace-nowrap"
          >
            <Plus className="h-4 w-4 shrink-0 stroke-[2.5]" />
            <span>Nova Viagem</span>
          </button>

          <button
            onClick={logout}
            title="Sair"
            aria-label="Encerrar sessão"
            className="flex h-10 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:text-rose-600 hover:border-rose-200 transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Mobile Premium Top Tabs Bar with Visible Icons (< lg) */}
      <div className="lg:hidden border-t border-slate-100 bg-gradient-to-b from-slate-50/90 to-white">
        <nav
          ref={mobileNavRef}
          aria-label="Navegação principal mobile"
          className="flex items-center gap-1.5 overflow-x-auto px-3 py-2 scrollbar-none"
        >
          {mobileTabs.map(tab => {
            const Icon = tab.icon;
            const isActive = activeMenu === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-active={isActive ? 'true' : 'false'}
                onClick={() => handleMobileTabClick(tab.id)}
                className={`relative flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all whitespace-nowrap active:scale-[0.97] ${
                  isActive
                    ? 'bg-gradient-to-r from-[#0066FF] to-[#0099FF] text-white shadow-sm shadow-blue-500/25'
                    : 'bg-white text-slate-700 border border-slate-200/90 hover:border-blue-300 hover:text-[#0066FF]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-white' : 'text-[#0066FF]'
                  }`}
                />
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[9px] font-black leading-none ${
                      isActive
                        ? 'bg-[#FF6B00] text-white'
                        : 'bg-orange-100 text-[#FF6B00]'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Desktop Header (lg+) */}
      <div className="hidden lg:flex h-20 w-full items-center justify-between px-8">
        {/* Zone 1: Page Title & Breadcrumb */}
        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="font-extrabold text-slate-900 tracking-tight text-lg truncate">
            {getMenuTitle()}
          </span>

          {selectedTrip && activeMenu === 'trips' && (
            <div className="flex items-center gap-2 text-xs text-slate-500 shrink-0">
              <span aria-hidden="true">/</span>
              <button
                onClick={() => setSelectedTripId(null)}
                className="font-semibold text-[#0066FF] hover:text-[#004FD1] transition-colors"
              >
                Todas as Viagens
              </button>
            </div>
          )}
        </div>

        {/* Zone 2: Contextual Shortcuts */}
        <div className="flex items-center gap-3">
          {totalBirthdayAlerts > 0 ? (
            <button
              onClick={() => {
                setSelectedTripId(null);
                setActiveMenu('birthdays');
              }}
              title={birthdaysToday.length > 0 ? 'Há aniversariantes comemorando hoje!' : 'Aniversariantes próximos'}
              className={`flex items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all shadow-2xs cursor-pointer ${
                birthdaysToday.length > 0
                  ? 'bg-orange-50 text-[#E25700] border border-[#FF6B00]/40 animate-pulse hover:bg-orange-100'
                  : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
              }`}
            >
              <Cake className="h-4 w-4 text-[#FF6B00] shrink-0" />
              <span>
                {birthdaysToday.length > 0
                  ? `${birthdaysToday.length} ${birthdaysToday.length === 1 ? 'aniversariante hoje!' : 'aniversariantes hoje!'}`
                  : `${birthdaysWeek.length} ${birthdaysWeek.length === 1 ? 'aniversário esta semana' : 'aniversários esta semana'}`}
              </span>
            </button>
          ) : (
            <button
              onClick={() => {
                setSelectedTripId(null);
                setActiveMenu('birthdays');
              }}
              className="flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-blue-50 hover:text-[#0066FF] transition-colors"
            >
              <Cake className="h-3.5 w-3.5 text-[#0066FF]" />
              <span>Aniversários</span>
            </button>
          )}

          <div className="flex items-center gap-2 rounded-xl bg-blue-50/80 border border-blue-100 px-3 py-1.5 text-xs font-semibold text-slate-700">
            <Compass className="h-3.5 w-3.5 text-[#0066FF]" />
            <span>{trips.filter(t => t.status === 'publicada').length} viagens publicadas</span>
          </div>

          {currentUser && (
            <div
              className={`hidden xl:flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold border ${
                isAdmin
                  ? 'bg-orange-50 text-[#E25700] border-orange-200'
                  : 'bg-blue-50 text-[#0066FF] border-blue-200'
              }`}
            >
              {isAdmin ? (
                <ShieldCheck className="h-3.5 w-3.5 text-[#FF6B00]" />
              ) : (
                <UserCheck className="h-3.5 w-3.5 text-[#0066FF]" />
              )}
              <span>
                {isRaonAdmin
                  ? 'Raon Admin Geral'
                  : isAdmin
                  ? 'Admin da Agência'
                  : `Operador: ${currentUser.name.split(' ')[0]}`}
              </span>
            </div>
          )}
        </div>

        {/* Zone 3: Primary Action CTA */}
        <div className="flex items-center gap-3">
          <button
            onClick={onOpenNewTripModal}
            className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#FF9500] px-4 py-2.5 text-sm font-bold text-white shadow-sm shadow-orange-500/20 hover:from-[#E55A00] hover:to-[#FF8800] active:scale-[0.98] transition-all whitespace-nowrap"
          >
            <Plus className="h-4 w-4 shrink-0 stroke-[2.5]" />
            <span>Criar nova viagem</span>
          </button>
        </div>
      </div>
    </header>
  );
};

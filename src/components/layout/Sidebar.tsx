import {
  LayoutDashboard,
  Compass,
  Users,
  Cake,
  Wallet,
  Handshake,
  ShoppingBag,
  BarChart3,
  Settings,
  ShieldCheck,
  LogOut,
  ExternalLink,
  ChevronRight,
  Building2,
} from 'lucide-react';
import { useApp, ActiveMenu } from '../../context/AppContext';
import { getBirthdayInfo } from '../../lib/birthdays';
import { TravelerAvatar } from '../common/TravelerAvatar';
import { RaonLogo } from '../common/RaonLogo';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose }) => {
  const {
    activeMenu,
    setActiveMenu,
    setSelectedTripId,
    currentUser,
    isRaonAdmin,
    canAccessFinancial,
    currentAgency,
    settings,
    logout,
    trips,
    setPublicTripSlug,
    travelers,
    planCapabilities,
    unreadNotificationsCount,
  } = useApp();

  const todayCount = travelers.filter(t => getBirthdayInfo(t.birthDate).isToday).length;
  const weekCount = travelers.filter(t => getBirthdayInfo(t.birthDate).isUpcomingWeek).length;

  const isAdmin = currentUser?.role === 'agency_admin' || currentUser?.role === 'raon_admin';

  const menuItems: { id: ActiveMenu; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    ...(isRaonAdmin
      ? [{ id: 'saas_agencies' as ActiveMenu, label: 'Agências SaaS', icon: Building2 }]
      : []),
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'trips', label: 'Viagens', icon: Compass },
    { id: 'travelers', label: 'Viajantes', icon: Users },
    { id: 'birthdays', label: 'Aniversariantes', icon: Cake },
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
      ? [{ id: 'coordinators' as ActiveMenu, label: 'Coordenadores', icon: ShieldCheck }]
      : []),
    { id: 'settings', label: 'Configurações', icon: Settings },
  ];

  const handleSelect = (id: ActiveMenu) => {
    setActiveMenu(id);
    setSelectedTripId(null);
    onClose();
  };

  const handleOpenLatestPublic = () => {
    const published = trips.find(t => t.status === 'publicada');
    if (published) {
      setPublicTripSlug(published.slug);
    }
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#071936]/65 backdrop-blur-xs lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Main Sidebar */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 flex w-72 flex-col bg-gradient-to-b from-[#071936] via-[#0B234A] to-[#071936] text-slate-100 border-r border-blue-900/50 transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Area with Uploaded Raon Logo */}
        <div className="flex h-20 items-center justify-between gap-3 border-b border-blue-900/60 px-5">
          <RaonLogo size="sm" onDark />
          <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300/90 text-right leading-tight max-w-[110px] truncate">
            {currentAgency?.agencyName || settings.agencyName || 'Gestão SaaS'}
          </span>
        </div>

        {/* Navigation List */}
        <nav className="flex-1 space-y-1.5 overflow-y-auto px-4 py-5 scrollbar-none">
          <div className="px-3 pb-1.5 text-[10px] font-semibold text-sky-300/70 uppercase tracking-wider">
            Menu Principal
          </div>
          {menuItems.map(item => {
            const Icon = item.icon;
            const isActive = activeMenu === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleSelect(item.id)}
                className={`group flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-[#0066FF] to-[#0099FF] text-white shadow-md shadow-blue-950/40'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon
                    className={`h-5 w-5 shrink-0 transition-colors ${
                      isActive ? 'text-white' : 'text-sky-400/80 group-hover:text-[#FF8A00]'
                    }`}
                  />
                  <span>{item.label}</span>
                </div>
                {item.id === 'saas_agencies' && unreadNotificationsCount > 0 ? (
                  <span className="rounded-full bg-[#FF6B00] px-2 py-0.5 text-[10px] font-black text-white shadow-xs animate-pulse">
                    {unreadNotificationsCount} nova{unreadNotificationsCount > 1 ? 's' : ''}
                  </span>
                ) : item.id === 'birthdays' && todayCount > 0 ? (
                  <span className="rounded-full bg-[#FF6B00] px-2 py-0.5 text-[10px] font-black text-white shadow-xs animate-pulse">
                    Hoje ({todayCount})
                  </span>
                ) : item.id === 'birthdays' && weekCount > 0 ? (
                  <span className="rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40 px-2 py-0.5 text-[10px] font-bold">
                    +{weekCount}
                  </span>
                ) : isActive ? (
                  <ChevronRight className="h-4 w-4 text-sky-100" />
                ) : null}
              </button>
            );
          })}

          {/* Quick link to preview public trip */}
          <div className="pt-5">
            <div className="px-3 pb-2 text-[10px] font-semibold text-sky-300/70 uppercase tracking-wider">
              Página Pública
            </div>
            <button
              onClick={handleOpenLatestPublic}
              className="flex w-full items-center justify-between rounded-xl border border-blue-800/70 bg-blue-950/50 px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:border-[#FF6B00]/60 hover:text-white transition-colors"
            >
              <div className="flex items-center gap-2 truncate">
                <ExternalLink className="h-4 w-4 text-[#FF8A00] shrink-0" />
                <span className="truncate">Visualizar Página de Inscrição</span>
              </div>
            </button>
          </div>
        </nav>

        {/* Agency Team Footer */}
        <div className="border-t border-blue-900/60 p-4">
          <div className="flex items-center justify-between rounded-xl bg-blue-950/70 border border-blue-900/50 p-3">
            <div className="flex items-center gap-3 min-w-0">
              <TravelerAvatar
                photoUrl={currentUser?.avatar}
                name={currentUser?.name}
                size="sm"
                className="border-sky-500/40 bg-blue-900 text-white"
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">
                  {currentUser?.name || 'Raon admin'}
                </p>
                <p className="truncate text-[10px] text-sky-300/80">
                  {isRaonAdmin
                    ? 'Raon Admin Geral'
                    : currentUser?.role === 'agency_admin'
                    ? 'Admin da Agência'
                    : `Coordenador${currentUser?.cpf ? ` • ${currentUser.cpf}` : ''}`}
                </p>
              </div>
            </div>
            <button
              onClick={logout}
              title="Encerrar sessão"
              className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-rose-400 transition-colors"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};

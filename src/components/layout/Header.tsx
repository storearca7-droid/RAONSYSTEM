import React from 'react';
import { Menu, Plus, Compass, Cake, ShieldCheck, UserCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getBirthdayInfo } from '../../lib/birthdays';

interface HeaderProps {
  onOpenMobileMenu: () => void;
  onOpenNewTripModal: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenMobileMenu, onOpenNewTripModal }) => {
  const { activeMenu, selectedTripId, trips, setSelectedTripId, currentUser } = useApp();

  const selectedTrip = trips.find(t => t.id === selectedTripId);

  const getMenuTitle = () => {
    switch (activeMenu) {
      case 'dashboard':
        return 'Dashboard Geral';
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

  const { travelers, setActiveMenu } = useApp();
  const birthdaysToday = travelers.filter(t => getBirthdayInfo(t.birthDate).isToday);
  const birthdaysWeek = travelers.filter(t => getBirthdayInfo(t.birthDate).isUpcomingWeek);
  const totalBirthdayAlerts = birthdaysToday.length + birthdaysWeek.length;

  return (
    <header className="sticky top-0 z-30 flex h-20 w-full items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-md sm:px-8">
      {/* Zone 1: Mobile toggle + Breadcrumb Trail */}
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenMobileMenu}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
          aria-label="Abrir menu"
        >
          <Menu className="h-6 w-6" />
        </button>

        <div className="flex items-center gap-2 text-sm">
          <span className="font-semibold text-slate-900 tracking-tight text-base sm:text-lg">
            {getMenuTitle()}
          </span>

          {selectedTrip && activeMenu === 'trips' && (
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
              <span aria-hidden="true">/</span>
              <button
                onClick={() => setSelectedTripId(null)}
                className="hover:text-orange-600 transition-colors"
              >
                Todas as Viagens
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Zone 2: Contextual shortcuts / quick status */}
      <div className="hidden md:flex items-center gap-3">
        {/* Birthday Alert Notification Pill */}
        {totalBirthdayAlerts > 0 ? (
          <button
            onClick={() => {
              setSelectedTripId(null);
              setActiveMenu('birthdays');
            }}
            title={birthdaysToday.length > 0 ? 'Há aniversariantes comemorando hoje! Clique para ver' : 'Há aniversariantes nos próximos dias'}
            className={`flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all shadow-xs cursor-pointer ${
              birthdaysToday.length > 0
                ? 'bg-orange-100 text-orange-800 border border-orange-300 animate-pulse hover:bg-orange-200'
                : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
            }`}
          >
            <Cake className="h-4 w-4 text-orange-600 shrink-0" />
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
            className="flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200 transition-colors"
          >
            <Cake className="h-3.5 w-3.5 text-slate-400" />
            <span>Aniversários</span>
          </button>
        )}

        <div className="flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
          <Compass className="h-3.5 w-3.5 text-orange-600" />
          <span>{trips.filter(t => t.status === 'publicada').length} viagens publicadas</span>
        </div>

        {currentUser && (
          <div
            className={`hidden xl:flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border ${
              currentUser.role === 'admin'
                ? 'bg-orange-50 text-orange-800 border-orange-200'
                : 'bg-blue-50 text-blue-800 border-blue-200'
            }`}
          >
            {currentUser.role === 'admin' ? (
              <ShieldCheck className="h-3.5 w-3.5 text-orange-600" />
            ) : (
              <UserCheck className="h-3.5 w-3.5 text-blue-600" />
            )}
            <span>
              {currentUser.role === 'admin' ? 'Admin Geral' : `Operador: ${currentUser.name.split(' ')[0]}`}
            </span>
          </div>
        )}
      </div>

      {/* Zone 3: Primary Action Button */}
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenNewTripModal}
          className="flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-orange-700 active:scale-[0.99] transition-all whitespace-nowrap"
        >
          <Plus className="h-4 w-4 shrink-0 stroke-[2.5]" />
          <span>+ Criar nova viagem</span>
        </button>
      </div>
    </header>
  );
};

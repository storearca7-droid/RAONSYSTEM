import React, { useState } from 'react';
import { Building2, Lock, ArrowLeft } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { DashboardView } from './components/dashboard/DashboardView';
import { TripsListView } from './components/trips/TripsListView';
import { TripFormModal } from './components/trips/TripFormModal';
import { TripDetailsView } from './components/trips/TripDetailsView';
import { TravelersView } from './components/travelers/TravelersView';
import { BirthdaysView } from './components/birthdays/BirthdaysView';
import { FinancialView } from './components/financial/FinancialView';
import { PartnersView } from './components/partners/PartnersView';
import { ProductsView } from './components/products/ProductsView';
import { ReportsView } from './components/reports/ReportsView';
import { CoordinatorsView } from './components/coordinators/CoordinatorsView';
import { SettingsView } from './components/settings/SettingsView';
import { PublicTripPage } from './components/public/PublicTripPage';
import { PassengerCheckinPage } from './components/public/PassengerCheckinPage';
import { LoginModal } from './components/auth/LoginModal';
import { SaaSCheckoutPage } from './components/auth/SaaSCheckoutPage';
import { AgencyOnboardingView } from './components/auth/AgencyOnboardingView';
import { RaonAdminView } from './components/saas/RaonAdminView';
import { Trip } from './types';

const AppContent: React.FC = () => {
  const {
    activeMenu,
    setActiveMenu,
    selectedTripId,
    setSelectedTripId,
    publicTripSlug,
    setPublicTripSlug,
    publicCheckinSlug,
    setPublicCheckinSlug,
    isLoggedIn,
    authScreen,
    needsAgencyOnboarding,
    isRaonAdmin,
    canAccessFinancial,
    planCapabilities,
    currentAgency,
    settings,
    createTrip,
    updateTrip,
  } = useApp();

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isNewTripModalOpen, setIsNewTripModalOpen] = useState(false);
  const [editingTrip, setEditingTrip] = useState<Trip | null>(null);

  // If public checkin slug is set, render the passenger boarding checklist page
  if (publicCheckinSlug) {
    return (
      <PassengerCheckinPage
        slug={publicCheckinSlug}
        onBackToTrip={() => {
          setPublicTripSlug(publicCheckinSlug);
          setPublicCheckinSlug(null);
        }}
        onBackToAdmin={() => setPublicCheckinSlug(null)}
      />
    );
  }

  // If public trip slug is set, render the public registration page
  if (publicTripSlug) {
    return (
      <PublicTripPage
        slug={publicTripSlug}
        onBackToAdmin={() => setPublicTripSlug(null)}
      />
    );
  }

  // If user is not logged in, render Pre-App Entry Portal ("Já sou cliente" + "Quero ser cliente") or Payment Page
  if (!isLoggedIn) {
    return authScreen === 'checkout' ? <SaaSCheckoutPage /> : <LoginModal />;
  }

  // First-access mandatory agency creation screen after payment
  if (needsAgencyOnboarding) {
    return <AgencyOnboardingView />;
  }

  // Dedicated standalone administrative console for Raon master admin (zero agency workspace tools)
  if (isRaonAdmin) {
    return <RaonAdminView />;
  }

  const handleOpenNewTrip = () => {
    setEditingTrip(null);
    setIsNewTripModalOpen(true);
  };

  const handleEditTrip = (trip: Trip) => {
    setEditingTrip(trip);
    setIsNewTripModalOpen(true);
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F4F8FF]">
      {/* Sidebar with menus and Raon System branding */}
      <Sidebar
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top Header + Mobile Top Icon Tabs */}
        <Header
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          onOpenNewTripModal={handleOpenNewTrip}
        />

        {/* Dynamic Viewport */}
        <main className="flex-1 overflow-y-auto p-3.5 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            {/* Raon Admin Context Banner when inspecting a specific agency */}
            {isRaonAdmin && (activeMenu !== 'saas_agencies' || selectedTripId) && (
              <div className="mb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-blue-200 bg-gradient-to-r from-[#071936] to-[#0B2A5A] p-4 text-white shadow-sm">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0066FF] text-white">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                      Modo Raon Admin · Visualizando Agência
                    </p>
                    <p className="truncate text-sm font-extrabold text-white">
                      {currentAgency?.agencyName || settings.agencyName}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 border border-white/15 px-3 py-1.5 text-[11px] font-semibold text-amber-200">
                    <Lock className="h-3.5 w-3.5 text-[#FF8A00]" />
                    <span>Financeiro oculto por privacidade</span>
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTripId(null);
                      setActiveMenu('saas_agencies');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF6B00] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#E55A00] transition-colors"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Todas as Agências</span>
                  </button>
                </div>
              </div>
            )}

            {selectedTripId ? (
              <TripDetailsView
                tripId={selectedTripId}
                onBack={() => setSelectedTripId(null)}
                onEditTrip={handleEditTrip}
              />
            ) : (
              <>
                {activeMenu === 'saas_agencies' && isRaonAdmin && <RaonAdminView />}
                {activeMenu === 'dashboard' && (
                  <DashboardView onOpenNewTripModal={handleOpenNewTrip} />
                )}
                {activeMenu === 'trips' && (
                  <TripsListView
                    onOpenNewTripModal={handleOpenNewTrip}
                    onEditTrip={handleEditTrip}
                  />
                )}
                {activeMenu === 'travelers' && <TravelersView />}
                {activeMenu === 'birthdays' && <BirthdaysView />}
                {activeMenu === 'financial' &&
                  (canAccessFinancial ? (
                    <FinancialView />
                  ) : (
                    <div className="rounded-3xl border border-blue-200 bg-white p-10 text-center shadow-xs space-y-3">
                      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-100 text-[#0066FF]">
                        <Lock className="h-7 w-7" />
                      </div>
                      <h2 className="text-lg font-extrabold text-slate-900">
                        Área Financeira Restrita à Agência
                      </h2>
                      <p className="mx-auto max-w-md text-xs sm:text-sm text-slate-600">
                        Como Administrador Geral Raon, você gerencia todas as agências e operações sem acesso aos dados financeiros particulares de cada agência.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveMenu(isRaonAdmin ? 'saas_agencies' : 'dashboard')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0066FF] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#0052CC]"
                      >
                        Voltar ao Painel
                      </button>
                    </div>
                  ))}
                {activeMenu === 'partners' &&
                  (planCapabilities.allowPartners ? (
                    <PartnersView />
                  ) : (
                    <div className="rounded-3xl border border-blue-200 bg-white p-10 text-center shadow-xs space-y-3">
                      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-[#FF6B00]">
                        <Lock className="h-7 w-7" />
                      </div>
                      <h2 className="text-lg font-extrabold text-slate-900">
                        Cadastro de Fornecedores indisponível no Plano Sem Implantação
                      </h2>
                      <p className="mx-auto max-w-md text-xs sm:text-sm text-slate-600">
                        O cadastro de parceiros e fornecedores está disponível nos planos <strong>Mensal + Implantação</strong> e <strong>Aplicativo Próprio Personalizado</strong>.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveMenu('dashboard')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0066FF] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#0052CC]"
                      >
                        Voltar ao Dashboard
                      </button>
                    </div>
                  ))}
                {activeMenu === 'products' &&
                  (planCapabilities.allowStore ? (
                    <ProductsView />
                  ) : (
                    <div className="rounded-3xl border border-blue-200 bg-white p-10 text-center shadow-xs space-y-3">
                      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-[#FF6B00]">
                        <Lock className="h-7 w-7" />
                      </div>
                      <h2 className="text-lg font-extrabold text-slate-900">
                        Loja Virtual indisponível no Plano Sem Implantação
                      </h2>
                      <p className="mx-auto max-w-md text-xs sm:text-sm text-slate-600">
                        A loja virtual de produtos da agência está disponível nos planos <strong>Mensal + Implantação</strong> e <strong>Aplicativo Próprio Personalizado</strong>.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveMenu('dashboard')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0066FF] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#0052CC]"
                      >
                        Voltar ao Dashboard
                      </button>
                    </div>
                  ))}
                {activeMenu === 'reports' && <ReportsView />}
                {activeMenu === 'coordinators' && <CoordinatorsView />}
                {activeMenu === 'settings' && <SettingsView />}
              </>
            )}
          </div>
        </main>
      </div>

      {/* Create / Edit Trip Modal */}
      {isNewTripModalOpen && (
        <TripFormModal
          isOpen={isNewTripModalOpen}
          onClose={() => {
            setIsNewTripModalOpen(false);
            setEditingTrip(null);
          }}
          initialData={editingTrip}
          onSubmit={tripData => {
            if (editingTrip) {
              updateTrip(editingTrip.id, tripData);
            } else {
              const newTrip = createTrip(tripData);
              setSelectedTripId(newTrip.id);
              setActiveMenu('trips');
            }
            setIsNewTripModalOpen(false);
            setEditingTrip(null);
          }}
        />
      )}
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

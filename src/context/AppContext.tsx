import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  Trip,
  Traveler,
  TripRegistration,
  RegistrationPayment,
  Expense,
  Partner,
  AuditLog,
  AgencySettings,
  UserProfile,
  RegistrationStatus,
  FinancialStatus,
  PaymentMethod,
  BoardingStatus,
  BoardingSession,
  BoardingSessionRecord,
  TripChecklistItem,
  TripNotice,
  TripCompanionGroup,
  Product,
  Coordinator,
  SaaSPlatformConfig,
  AgencyAccount,
  AgencyWorkspaceData,
  SubscriptionStatus,
  SaaSNotification,
  PlanCapabilities,
  MercadoPagoSyncedPayment,
} from '../types';
import {
  INITIAL_USER,
  INITIAL_SAAS_CONFIG,
} from '../lib/initialData';
import {
  generateId,
  slugify,
  calculateTripOccupancy,
  formatBRL,
  buildWhatsAppLink,
  isValidCPF,
  isValidCNPJ,
  hasFullName,
  formatCPF,
  formatCNPJ,
  hashSecret,
} from '../lib/utils';
import { normalizeSeatNumber, getEffectiveBusConfig } from '../lib/busSeats';
import { addDaysToExpiry } from '../lib/saasAccess';
import { testSupabaseConnection } from '../lib/supabase';

export type ActiveMenu =
  | 'saas_agencies'
  | 'dashboard'
  | 'trips'
  | 'travelers'
  | 'birthdays'
  | 'financial'
  | 'partners'
  | 'products'
  | 'reports'
  | 'coordinators'
  | 'settings';

export interface SaasFilterPreset {
  status?: 'all' | SubscriptionStatus;
  accessState?: 'all' | 'expiring' | 'expired' | 'courtesy';
  paymentMethod?: string;
  planId?: string;
}

interface AppContextType {
  // Navigation & Public Views
  activeMenu: ActiveMenu;
  setActiveMenu: (menu: ActiveMenu) => void;
  selectedTripId: string | null;
  setSelectedTripId: (id: string | null) => void;
  publicTripSlug: string | null;
  setPublicTripSlug: (slug: string | null) => void;
  publicCheckinSlug: string | null;
  setPublicCheckinSlug: (slug: string | null) => void;
  currentUser: UserProfile | null;
  isLoggedIn: boolean;
  isRaonAdmin: boolean;
  canAccessFinancial: boolean;
  authScreen: 'login' | 'checkout';
  setAuthScreen: (screen: 'login' | 'checkout') => void;
  currentAgency: AgencyAccount | null;
  needsAgencyOnboarding: boolean;
  agencies: AgencyAccount[];
  viewingAgencyId: string;
  selectAgencyForAdmin: (agencyId: string, targetMenu?: ActiveMenu) => void;
  saasFilterPreset: SaasFilterPreset;
  setSaasFilterPreset: (preset: SaasFilterPreset) => void;
  openSaasClientsWithFilter: (preset?: SaasFilterPreset) => void;
  getAgencyStats: (agencyId: string) => {
    tripsCount: number;
    publishedTripsCount: number;
    travelersCount: number;
    registrationsCount: number;
    coordinatorsCount: number;
    partnersCount: number;
  };
  planCapabilities: PlanCapabilities;
  saasNotifications: SaaSNotification[];
  unreadNotificationsCount: number;
  mpSyncedPayments: MercadoPagoSyncedPayment[];
  isSyncingMpPayments: boolean;
  mpSyncError: string | null;
  lastMpSyncAt: string | null;
  syncMercadoPagoPayments: () => Promise<{ ok: boolean; syncedCount: number; message?: string }>;
  refreshSaasAdminFeed: () => Promise<void>;
  markSaasNotificationsRead: (notifId?: string) => Promise<void>;
  saasConfig: SaaSPlatformConfig;
  updateSaasConfig: (patch: Partial<SaaSPlatformConfig>) => void;
  hasRaonAdminPassword: boolean;
  setupRaonAdminPassword: (newPassword: string) => Promise<{ success: boolean; message: string }>;
  resetPasswordByEmail: (
    email: string,
    verificationPhoneOrDoc: string,
    newPassword: string
  ) => Promise<{ success: boolean; message: string }>;
  registerSaaSAgency: (data: {
    ownerName: string;
    ownerEmail: string;
    ownerPhone: string;
    password: string;
    planId: string;
    paymentMethod: PaymentMethod;
    autoLogin?: boolean;
    verifiedMercadoPagoId?: string;
    pendingMercadoPagoId?: string;
  }) => Promise<{ success: boolean; agency?: AgencyAccount; message: string }>;
  completeAgencyOnboarding: (data: {
    agencyName: string;
    documentType: 'CNPJ' | 'CPF';
    documentNumber: string;
    contactEmail: string;
    contactPhone: string;
    city: string;
    state: string;
    address: string;
    addressNumber?: string;
    logoUrl?: string;
    pixKey?: string;
    pixKeyType?: AgencySettings['pixKeyType'];
    bankName?: string;
    bankAgency?: string;
    bankAccount?: string;
    termsAndConditions?: string;
  }) => { success: boolean; message: string };
  updateAgencySubscriptionStatus: (agencyId: string, status: SubscriptionStatus) => void;
  grantAgencyGraceDays: (
    agencyId: string,
    days: number,
    note?: string
  ) => { success: boolean; message: string; newExpiresAt?: string };
  updateAgencyAccountByAdmin: (
    agencyId: string,
    updates: Partial<
      Pick<
        AgencyAccount,
        | 'agencyName'
        | 'ownerName'
        | 'ownerEmail'
        | 'ownerPhone'
        | 'contactEmail'
        | 'contactPhone'
        | 'documentType'
        | 'documentNumber'
        | 'city'
        | 'state'
        | 'planId'
        | 'planName'
        | 'planAmount'
        | 'paymentMethod'
        | 'subscriptionStatus'
        | 'accessExpiresAt'
        | 'isCourtesyAccess'
        | 'graceDaysGranted'
        | 'adminNotes'
        | 'paidAt'
      >
    >
  ) => { success: boolean; message: string };
  deleteAgencyAccount: (agencyId: string) => { success: boolean; message: string };
  login: (
    identifier?: string,
    password?: string,
    mode?: 'admin' | 'coordinator'
  ) => Promise<{
    success: boolean;
    message?: string;
    needsPayment?: boolean;
    needsSetup?: boolean;
    pendingAgency?: AgencyAccount;
  }>;
  logout: () => void;

  // Coordinators (Admin Geral da Agência ou Raon Admin)
  coordinators: Coordinator[];
  createCoordinator: (
    data: Omit<Coordinator, 'id' | 'createdAt' | 'isActive' | 'createdBy'>
  ) => { success: boolean; coordinator?: Coordinator; message: string };
  updateCoordinator: (
    id: string,
    data: Partial<Coordinator>
  ) => { success: boolean; message: string };
  deleteCoordinator: (id: string) => { success: boolean; message: string };

  // Domain state
  trips: Trip[];
  travelers: Traveler[];
  registrations: TripRegistration[];
  payments: RegistrationPayment[];
  expenses: Expense[];
  partners: Partner[];
  auditLogs: AuditLog[];
  settings: AgencySettings;

  // Supabase status
  supabaseStatus: { connected: boolean; message: string; checked: boolean };
  checkSupabase: (url?: string, key?: string) => Promise<{ success: boolean; message: string }>;

  // Trip operations
  createTrip: (trip: Omit<Trip, 'id' | 'createdAt' | 'updatedAt'>) => Trip;
  updateTrip: (id: string, trip: Partial<Trip>) => void;
  duplicateTrip: (id: string) => Trip;
  deleteTrip: (id: string) => { success: boolean; message?: string };

  // Boarding & Real-time Checklist operations
  updateBoardingStatus: (
    registrationId: string,
    status: BoardingStatus,
    options?: { selfChecked?: boolean; seatNumber?: string; roomType?: string }
  ) => void;
  selfPassengerCheckin: (
    tripSlug: string,
    cpf: string
  ) => { success: boolean; message: string; registration?: TripRegistration; traveler?: Traveler; sessionTitle?: string };

  // On-demand Transport Boarding Sessions (Conferências do dia a dia)
  createBoardingSession: (
    tripId: string,
    data: { title: string; transportType?: string; location?: string; scheduledTime?: string; setAsActive?: boolean }
  ) => BoardingSession;
  setActiveBoardingSession: (tripId: string, sessionId: string) => void;
  closeBoardingSession: (tripId: string, sessionId: string) => void;
  deleteBoardingSession: (tripId: string, sessionId: string) => void;
  updateSessionPassengerStatus: (
    tripId: string,
    sessionId: string,
    registrationId: string,
    status: BoardingStatus,
    selfChecked?: boolean
  ) => void;

  // Trip Preparation Checklist operations
  toggleChecklistItem: (tripId: string, itemId: string, isCompleted: boolean) => void;
  addChecklistItem: (tripId: string, item: Omit<TripChecklistItem, 'id'>) => void;
  deleteChecklistItem: (tripId: string, itemId: string) => void;

  // Trip Notices & Announcements
  addNotice: (tripId: string, notice: Omit<TripNotice, 'id' | 'publishedAt'>) => void;
  deleteNotice: (tripId: string, noticeId: string) => void;

  // Companion Groups & Accommodations
  addCompanionGroup: (tripId: string, group: Omit<TripCompanionGroup, 'id' | 'createdAt'>) => void;
  deleteCompanionGroup: (tripId: string, groupId: string) => void;
  assignTravelerToGroup: (
    registrationId: string,
    groupId?: string,
    seatNumber?: string,
    roomType?: string
  ) => void;

  // Traveler operations
  createTraveler: (traveler: Omit<Traveler, 'id' | 'createdAt'>) => Traveler;
  updateTraveler: (id: string, traveler: Partial<Traveler>) => void;
  deleteTraveler: (id: string) => { success: boolean; message?: string };

  // Registration & Booking operations
  registerTravelerToTrip: (
    tripId: string,
    travelerData: Partial<Traveler> & { fullName: string; phone: string; cpf: string },
    options?: {
      isPublic?: boolean;
      contractedAmount?: number;
      discount?: number;
      paymentMethod?: PaymentMethod;
      seatNumber?: string;
      notes?: string;
      initialPayment?: { amount: number; paymentMethod: PaymentMethod; notes?: string };
    }
  ) => { success: boolean; registrationId?: string; status?: RegistrationStatus; message: string };

  updateRegistrationStatus: (
    registrationId: string,
    newStatus: RegistrationStatus,
    reason?: string
  ) => { success: boolean; message?: string };

  assignSeatToRegistration: (
    registrationId: string,
    seatNumber?: string
  ) => { success: boolean; message?: string };

  deleteRegistration: (registrationId: string) => void;

  // Payments
  recordPayment: (payment: {
    registrationId: string;
    amount: number;
    paymentDate: string;
    dueDate?: string;
    paymentMethod: PaymentMethod;
    notes?: string;
    receiptName?: string;
    receiptUrl?: string;
  }) => { success: boolean; paymentId?: string };

  refundPayment: (paymentId: string, reason: string) => void;

  // Expenses
  createExpense: (expense: Omit<Expense, 'id' | 'createdAt'>) => Expense;
  updateExpense: (id: string, expense: Partial<Expense>) => void;
  deleteExpense: (id: string) => void;

  // Partners
  createPartner: (partner: Omit<Partner, 'id' | 'createdAt'>) => Partner;
  updatePartner: (id: string, partner: Partial<Partner>) => void;
  deletePartner: (id: string) => { success: boolean; message?: string };

  // Products
  products: Product[];
  createProduct: (product: Omit<Product, 'id' | 'createdAt'>) => Product;
  updateProduct: (id: string, product: Partial<Product>) => void;
  deleteProduct: (id: string) => void;
  adjustStock: (id: string, delta: number) => void;
  resetProductsToInitial: () => void;
  buyProduct: (
    productId: string,
    cpf: string,
    quantity?: number,
    deliveryOption?: string
  ) => { success: boolean; whatsappUrl: string; message: string };

  // Settings & Backups
  updateSettings: (newSettings: Partial<AgencySettings>) => void;
  resetAllData: () => void;
  exportDatabaseJson: () => string;
  importDatabaseJson: (json: string) => { success: boolean; message: string };
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const SAAS_AGENCIES_KEY = 'raon_saas_agencies_v1';
const SAAS_WORKSPACES_KEY = 'raon_saas_workspaces_v1';
const SAAS_CONFIG_KEY = 'raon_saas_config_v1';
const SAAS_SESSION_KEY = 'raon_saas_session_v2';
const RAON_ADMIN_PWD_KEY = 'raon_admin_pwd_hash_v1';
const DELETED_AGENCIES_KEY = 'raon_deleted_agency_ids_v1';
const MP_SYNCED_PAYMENTS_KEY = 'raon_mp_synced_payments_v1';
const DEMO_AGENCY_ID = 'agency_raon_demo';

const loadDeletedAgencyIds = (): string[] => {
  try {
    const saved = localStorage.getItem(DELETED_AGENCIES_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed.filter(id => typeof id === 'string');
    }
  } catch {}
  return [];
};

const createEmptyWorkspace = (agency?: Partial<AgencyAccount>): AgencyWorkspaceData => ({
  trips: [],
  travelers: [],
  registrations: [],
  payments: [],
  expenses: [],
  partners: [],
  products: [],
  coordinators: [],
  auditLogs: [
    {
      id: generateId(),
      timestamp: new Date().toISOString(),
      action: 'Criação de Conta SaaS',
      entityType: 'agency',
      entityId: agency?.id || 'agency',
      details: `Conta da agência iniciada por ${agency?.ownerName || 'Proprietário'}.`,
      user: agency?.ownerName || 'Sistema Raon',
      userRole: 'agency_admin',
    },
  ],
  settings: {
    agencyName: agency?.agencyName || '',
    documentType: agency?.documentType || 'CNPJ',
    cnpj: agency?.documentNumber || '',
    phone: agency?.contactPhone || agency?.ownerPhone || '',
    whatsapp: agency?.contactPhone || agency?.ownerPhone || '',
    email: agency?.contactEmail || agency?.ownerEmail || '',
    address: agency?.address || '',
    addressNumber: agency?.addressNumber || '',
    city: agency?.city || '',
    state: agency?.state || '',
    pixKey: '',
    pixKeyType: 'CNPJ',
    bankName: '',
    bankAgency: '',
    bankAccount: '',
    logoUrl: agency?.logoUrl || '',
    termsAndConditions: '',
    pendingReservationExpirationHours: 48,
    useSupabase: false,
  },
});

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authScreen, setAuthScreen] = useState<'login' | 'checkout'>('login');
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [publicTripSlug, setPublicTripSlug] = useState<string | null>(null);
  const [publicCheckinSlug, setPublicCheckinSlug] = useState<string | null>(null);

  // Auth State (Starts on SaaS Login screen unless an active session is saved)
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    try {
      const saved = localStorage.getItem(SAAS_SESSION_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as UserProfile;
        if (parsed && parsed.id && parsed.role) {
          return parsed;
        }
      }
    } catch {}
    return null;
  });

  const isLoggedIn = !!currentUser;
  const isRaonAdmin = currentUser?.role === 'raon_admin';
  const canAccessFinancial = currentUser?.role !== 'raon_admin';

  const [activeMenu, setActiveMenuState] = useState<ActiveMenu>(() =>
    currentUser?.role === 'raon_admin' ? 'saas_agencies' : 'dashboard'
  );

  const setActiveMenu = (menu: ActiveMenu) => {
    if (menu === 'financial' && !canAccessFinancial) {
      return;
    }
    if (menu === 'saas_agencies' && !isRaonAdmin) {
      return;
    }
    setActiveMenuState(menu);
  };

  // Raon Admin master password hash (null until first-run setup or server env var)
  const [raonAdminPasswordHash, setRaonAdminPasswordHash] = useState<string | null>(() => {
    try {
      return localStorage.getItem(RAON_ADMIN_PWD_KEY) || null;
    } catch {
      return null;
    }
  });
  const [serverHasRaonAdminPwd, setServerHasRaonAdminPwd] = useState<boolean>(false);
  const [, setRaonSessionToken] = useState<string | null>(null);
  const [saasFilterPreset, setSaasFilterPreset] = useState<SaasFilterPreset>({
    status: 'all',
    paymentMethod: 'all',
    planId: 'all',
  });

  useEffect(() => {
    let active = true;
    fetch('/api/saas/admin-auth-status')
      .then(async res => {
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || !ct.includes('application/json')) return null;
        return res.json();
      })
      .then(data => {
        if (active && data?.configured) {
          setServerHasRaonAdminPwd(true);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // SaaS Config (editable by Raon Admin) — auto-migrate v1/v2/v3 saved config to v4
  const [saasConfig, setSaasConfig] = useState<SaaSPlatformConfig>(() => {
    try {
      const saved = localStorage.getItem(SAAS_CONFIG_KEY);
      if (saved) {
        const parsed: SaaSPlatformConfig = JSON.parse(saved);
        if (!parsed.configVersion || parsed.configVersion < 4) {
          return {
            ...INITIAL_SAAS_CONFIG,
            ...parsed,
            configVersion: 4,
            supportWhatsapp: INITIAL_SAAS_CONFIG.supportWhatsapp,
            bankInfo: INITIAL_SAAS_CONFIG.bankInfo,
            checkoutHeadline: INITIAL_SAAS_CONFIG.checkoutHeadline,
            checkoutSubheadline: INITIAL_SAAS_CONFIG.checkoutSubheadline,
            plans: INITIAL_SAAS_CONFIG.plans,
          };
        }
        return parsed;
      }
    } catch {}
    return INITIAL_SAAS_CONFIG;
  });

  // SaaS Notifications (stored locally + synced with server /api/saas/admin-feed & Mercado Pago)
  const [saasNotifications, setSaasNotifications] = useState<SaaSNotification[]>(() => {
    try {
      const saved = localStorage.getItem('raon_saas_notifications_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((n: SaaSNotification) => n.agencyId !== DEMO_AGENCY_ID);
        }
      }
    } catch {}
    return [];
  });

  // Track deleted agency IDs so cold-start syncs / polls don't resurrect them
  const [deletedAgencyIds, setDeletedAgencyIds] = useState<string[]>(() => loadDeletedAgencyIds());
  const deletedAgencyIdsRef = React.useRef<string[]>(deletedAgencyIds);
  useEffect(() => {
    deletedAgencyIdsRef.current = deletedAgencyIds;
    try {
      localStorage.setItem(DELETED_AGENCIES_KEY, JSON.stringify(deletedAgencyIds));
    } catch {}
  }, [deletedAgencyIds]);

  // Real Mercado Pago synced payments for Raon Admin Financeiro SaaS
  const [mpSyncedPayments, setMpSyncedPayments] = useState<MercadoPagoSyncedPayment[]>(() => {
    try {
      const saved = localStorage.getItem(MP_SYNCED_PAYMENTS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const [isSyncingMpPayments, setIsSyncingMpPayments] = useState(false);
  const [mpSyncError, setMpSyncError] = useState<string | null>(null);
  const [lastMpSyncAt, setLastMpSyncAt] = useState<string | null>(null);

  // Registered Real Agencies (ZERO demo / simulation agencies!)
  const [agencies, setAgencies] = useState<AgencyAccount[]>(() => {
    try {
      const deletedSet = new Set(loadDeletedAgencyIds());
      const saved = localStorage.getItem(SAAS_AGENCIES_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter(
            (a: AgencyAccount) =>
              a &&
              !a.isDemo &&
              a.id !== DEMO_AGENCY_ID &&
              !deletedSet.has(a.id)
          );
        }
      }
    } catch {}
    return [];
  });

  // Multi-Tenant Workspaces keyed by Agency ID (demo workspace purged on load)
  const [workspacesByAgencyId, setWorkspacesByAgencyId] = useState<Record<string, AgencyWorkspaceData>>(() => {
    try {
      const deletedSet = new Set(loadDeletedAgencyIds());
      const saved = localStorage.getItem(SAAS_WORKSPACES_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          const cleaned: Record<string, AgencyWorkspaceData> = {};
          Object.keys(parsed).forEach(key => {
            if (key !== DEMO_AGENCY_ID && !deletedSet.has(key)) {
              cleaned[key] = parsed[key];
            }
          });
          return cleaned;
        }
      }
    } catch {}
    return {};
  });

  // Which agency Raon Admin is currently referencing (if any)
  const [viewingAgencyId, setViewingAgencyId] = useState<string>(() => {
    return agencies[0]?.id || '';
  });

  // Persist SaaS states
  useEffect(() => {
    try {
      localStorage.setItem(SAAS_AGENCIES_KEY, JSON.stringify(agencies));
    } catch (e) { console.error(e); }
  }, [agencies]);

  useEffect(() => {
    try {
      localStorage.setItem(SAAS_WORKSPACES_KEY, JSON.stringify(workspacesByAgencyId));
    } catch (e) { console.error(e); }
  }, [workspacesByAgencyId]);

  useEffect(() => {
    try {
      localStorage.setItem(SAAS_CONFIG_KEY, JSON.stringify(saasConfig));
    } catch (e) { console.error(e); }
  }, [saasConfig]);

  useEffect(() => {
    try {
      localStorage.setItem('raon_saas_notifications_v1', JSON.stringify(saasNotifications));
    } catch (e) { console.error(e); }
  }, [saasNotifications]);

  useEffect(() => {
    try {
      localStorage.setItem(MP_SYNCED_PAYMENTS_KEY, JSON.stringify(mpSyncedPayments));
    } catch (e) { console.error(e); }
  }, [mpSyncedPayments]);

  const mergeServerSaasData = (
    serverAgenciesRaw?: AgencyAccount[],
    serverNotificationsRaw?: SaaSNotification[]
  ) => {
    const deletedSet = new Set(deletedAgencyIdsRef.current);

    if (Array.isArray(serverAgenciesRaw)) {
      const serverAgencies = serverAgenciesRaw.filter(
        sa => sa && !sa.isDemo && sa.id !== DEMO_AGENCY_ID && !deletedSet.has(sa.id)
      );
      if (serverAgencies.length > 0) {
        setAgencies(prev => {
          const byId = new Map<string, AgencyAccount>();
          prev.forEach(a => {
            if (!a.isDemo && a.id !== DEMO_AGENCY_ID && !deletedSet.has(a.id)) {
              byId.set(a.id, a);
            }
          });
          serverAgencies.forEach(sa => {
            // Avoid creating duplicate card when a Mercado Pago stub matches an existing real agency email + MP ID
            const localById = byId.get(sa.id);
            const localByMpOrEmail =
              !localById &&
              Array.from(byId.values()).find(
                existing =>
                  (sa.mercadoPagoPaymentId &&
                    existing.mercadoPagoPaymentId === sa.mercadoPagoPaymentId) ||
                  (sa.id.startsWith('ag_mp_') &&
                    sa.ownerEmail &&
                    existing.ownerEmail.toLowerCase() === sa.ownerEmail.toLowerCase() &&
                    existing.planId === sa.planId)
              );

            if (localByMpOrEmail) {
              byId.set(localByMpOrEmail.id, {
                ...localByMpOrEmail,
                subscriptionStatus:
                  sa.subscriptionStatus === 'active'
                    ? 'active'
                    : localByMpOrEmail.subscriptionStatus,
                mercadoPagoPaymentId:
                  localByMpOrEmail.mercadoPagoPaymentId || sa.mercadoPagoPaymentId,
                paidAt: localByMpOrEmail.paidAt || sa.paidAt,
                planAmount:
                  sa.planAmount > 0 ? sa.planAmount : localByMpOrEmail.planAmount,
              });
              return;
            }

            byId.set(sa.id, {
              ...(localById || {}),
              ...sa,
              passwordHash: localById?.passwordHash || '',
            });
          });
          return Array.from(byId.values()).sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        });

        setWorkspacesByAgencyId(prev => {
          let changed = false;
          const next = { ...prev };
          serverAgencies.forEach(sa => {
            if (!next[sa.id]) {
              next[sa.id] = createEmptyWorkspace(sa);
              changed = true;
            }
          });
          return changed ? next : prev;
        });
      }
    }

    if (Array.isArray(serverNotificationsRaw)) {
      const serverNotifs = serverNotificationsRaw.filter(
        n => n && n.agencyId !== DEMO_AGENCY_ID && !deletedSet.has(n.agencyId)
      );
      setSaasNotifications(prev => {
        const serverMap = new Map<string, SaaSNotification>();
        serverNotifs.forEach(n => serverMap.set(n.id, n));
        prev.forEach(ln => {
          if (ln.agencyId !== DEMO_AGENCY_ID && !deletedSet.has(ln.agencyId) && !serverMap.has(ln.id)) {
            serverMap.set(ln.id, ln);
          }
        });
        return Array.from(serverMap.values()).sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      });
    }
  };

  // Sync live SaaS accounts & purchase notifications from server for Raon Admin
  const refreshSaasAdminFeed = async () => {
    try {
      const res = await fetch('/api/saas/admin-feed');
      if (!res.ok) return;
      const data = await res.json().catch(() => null);
      if (!data) return;
      mergeServerSaasData(data.agencies, data.notifications);
    } catch {
      // ignore transient network errors
    }
  };

  // Reconcile real payments directly from Mercado Pago API (recovers missing Pix/Card payments across cold starts & devices)
  const syncMercadoPagoPayments = async (): Promise<{
    ok: boolean;
    syncedCount: number;
    message?: string;
  }> => {
    setIsSyncingMpPayments(true);
    setMpSyncError(null);
    try {
      const res = await fetch('/api/saas/mercadopago/sync-payments');
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        const msg = 'Servidor de sincronização do Mercado Pago indisponível neste ambiente.';
        setMpSyncError(msg);
        return { ok: false, syncedCount: 0, message: msg };
      }
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        const msg =
          data?.message || 'Não foi possível sincronizar pagamentos do Mercado Pago.';
        setMpSyncError(msg);
        return { ok: false, syncedCount: 0, message: msg };
      }
      if (Array.isArray(data.payments)) {
        setMpSyncedPayments(data.payments as MercadoPagoSyncedPayment[]);
      }
      mergeServerSaasData(data.agencies, data.notifications);
      const nowIso = new Date().toISOString();
      setLastMpSyncAt(nowIso);
      return {
        ok: true,
        syncedCount: Number(data.syncedCount || data.payments?.length || 0),
      };
    } catch {
      const msg = 'Erro de rede ao consultar o Mercado Pago.';
      setMpSyncError(msg);
      return { ok: false, syncedCount: 0, message: msg };
    } finally {
      setIsSyncingMpPayments(false);
    }
  };

  useEffect(() => {
    if (!isRaonAdmin) return;
    refreshSaasAdminFeed();
    syncMercadoPagoPayments();
    const feedTimer = setInterval(() => {
      refreshSaasAdminFeed();
    }, 10000);
    const mpTimer = setInterval(() => {
      syncMercadoPagoPayments();
    }, 45000);
    return () => {
      clearInterval(feedTimer);
      clearInterval(mpTimer);
    };
  }, [isRaonAdmin]);

  const markSaasNotificationsRead = async (notifId?: string) => {
    setSaasNotifications(prev =>
      prev.map(n => (!notifId || n.id === notifId ? { ...n, read: true } : n))
    );
    try {
      await fetch('/api/saas/notifications/mark-read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: notifId || '' }),
      });
    } catch {}
  };

  // Resolve public link owning agency (so public ?viagem=slug or ?portal=slug always opens the right agency!)
  const targetPublicSlug = publicCheckinSlug || publicTripSlug;
  const publicOwnerAgencyId = targetPublicSlug
    ? Object.keys(workspacesByAgencyId).find(agId =>
        workspacesByAgencyId[agId]?.trips?.some(t => t.slug === targetPublicSlug)
      )
    : undefined;

  const activeWorkspaceId =
    publicOwnerAgencyId ||
    (isRaonAdmin ? viewingAgencyId : currentUser?.agencyId) ||
    agencies[0]?.id ||
    '';

  const activeWorkspace: AgencyWorkspaceData =
    workspacesByAgencyId[activeWorkspaceId] || createEmptyWorkspace();

  const currentAgency =
    agencies.find(a => a.id === activeWorkspaceId) ||
    agencies.find(a => a.id === currentUser?.agencyId) ||
    null;

  // Plan Capabilities:
  // Plano Mensal Sem Implantação: sem escolha de poltrona pelo passageiro, sem Loja Virtual e sem cadastro de Fornecedores.
  // Plano Mensal + Implantação e Aplicativo Próprio Personalizado: acesso completo ao público, poltronas, loja e fornecedores.
  const isSelfServicePlan = currentAgency?.planId === 'mensal_sem_implantacao';
  const planCapabilities: PlanCapabilities = {
    planId: currentAgency?.planId || 'mensal_com_implantacao',
    allowPassengerSeatMap: !isSelfServicePlan,
    allowStore: !isSelfServicePlan,
    allowPartners: !isSelfServicePlan,
    allowPublicAccess: true,
  };

  const unreadNotificationsCount = saasNotifications.filter(n => !n.read).length;

  const needsAgencyOnboarding = Boolean(
    currentUser?.role === 'agency_admin' &&
      currentAgency &&
      !currentAgency.hasCompletedOnboarding
  );

  // Scoped tenant getters
  const trips = activeWorkspace.trips;
  const travelers = activeWorkspace.travelers;
  const registrations = activeWorkspace.registrations;
  const payments = activeWorkspace.payments;
  const expenses = activeWorkspace.expenses;
  const partners = activeWorkspace.partners;
  const products = activeWorkspace.products;
  const coordinators = activeWorkspace.coordinators;
  const auditLogs = activeWorkspace.auditLogs;
  const settings = activeWorkspace.settings;

  // Scoped tenant setters (preserve exact React Dispatch API for all handlers!)
  const updateActiveWorkspaceField = <K extends keyof AgencyWorkspaceData>(
    key: K,
    valueOrUpdater: React.SetStateAction<AgencyWorkspaceData[K]>
  ) => {
    setWorkspacesByAgencyId(prev => {
      const current = prev[activeWorkspaceId] || createEmptyWorkspace();
      const currentVal = current[key];
      const nextVal =
        typeof valueOrUpdater === 'function'
          ? (valueOrUpdater as (prevState: AgencyWorkspaceData[K]) => AgencyWorkspaceData[K])(currentVal)
          : valueOrUpdater;
      return {
        ...prev,
        [activeWorkspaceId]: {
          ...current,
          [key]: nextVal,
        },
      };
    });
  };

  const setTrips: React.Dispatch<React.SetStateAction<Trip[]>> = v => updateActiveWorkspaceField('trips', v);
  const setTravelers: React.Dispatch<React.SetStateAction<Traveler[]>> = v => updateActiveWorkspaceField('travelers', v);
  const setRegistrations: React.Dispatch<React.SetStateAction<TripRegistration[]>> = v =>
    updateActiveWorkspaceField('registrations', v);
  const setPayments: React.Dispatch<React.SetStateAction<RegistrationPayment[]>> = v =>
    updateActiveWorkspaceField('payments', v);
  const setExpenses: React.Dispatch<React.SetStateAction<Expense[]>> = v =>
    updateActiveWorkspaceField('expenses', v);
  const setPartners: React.Dispatch<React.SetStateAction<Partner[]>> = v =>
    updateActiveWorkspaceField('partners', v);
  const setProducts: React.Dispatch<React.SetStateAction<Product[]>> = v =>
    updateActiveWorkspaceField('products', v);
  const setCoordinators: React.Dispatch<React.SetStateAction<Coordinator[]>> = v =>
    updateActiveWorkspaceField('coordinators', v);
  const setAuditLogs: React.Dispatch<React.SetStateAction<AuditLog[]>> = v =>
    updateActiveWorkspaceField('auditLogs', v);
  const setSettings: React.Dispatch<React.SetStateAction<AgencySettings>> = v =>
    updateActiveWorkspaceField('settings', v);

  const [supabaseStatus, setSupabaseStatus] = useState<{ connected: boolean; message: string; checked: boolean }>({
    connected: false,
    message: 'Supabase não configurado. Operando em modo local protegido.',
    checked: false,
  });

  // Check URL parameters for public page access
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const portalSlug = params.get('portal') || params.get('viajante') || params.get('checkin') || params.get('embarque');
    if (portalSlug) {
      setPublicCheckinSlug(portalSlug);
      return;
    }
    const tripSlug =
      params.get('viagem') ||
      params.get('public') ||
      params.get('adesao') ||
      params.get('cadastro') ||
      params.get('reservar') ||
      params.get('quero-viajar') ||
      params.get('link');
    if (tripSlug) {
      setPublicTripSlug(tripSlug);
    }
    const wantCheckout = params.get('assinar') || params.get('planos') || params.get('quero-ser-cliente');
    if (wantCheckout !== null) {
      setAuthScreen('checkout');
    }
  }, []);

  // Check Supabase if configured
  const checkSupabase = async (url?: string, key?: string) => {
    const targetUrl = url || settings.supabaseUrl;
    const targetKey = key || settings.supabaseAnonKey;
    if (!targetUrl || !targetKey) {
      const res = { connected: false, message: 'URL e Anon Key do Supabase não fornecidas.', checked: true };
      setSupabaseStatus(res);
      return { success: false, message: res.message };
    }
    const test = await testSupabaseConnection(targetUrl, targetKey);
    const res = {
      connected: test.success,
      message: test.message,
      checked: true,
    };
    setSupabaseStatus(res);
    return test;
  };

  useEffect(() => {
    if (settings.supabaseUrl && settings.supabaseAnonKey) {
      checkSupabase(settings.supabaseUrl, settings.supabaseAnonKey);
    }
  }, []);

  // Helper to add audit log
  const logAction = (
    action: string,
    entityType: AuditLog['entityType'],
    entityId: string,
    details: string,
    overrideUser?: UserProfile
  ) => {
    const actor = overrideUser || currentUser;
    const newLog: AuditLog = {
      id: generateId(),
      timestamp: new Date().toISOString(),
      action,
      entityType,
      entityId,
      details,
      user: actor?.name || 'Sistema Raon System',
      userCpf: actor?.cpf,
      userRole: actor?.role,
    };
    setAuditLogs(prev => [newLog, ...prev.slice(0, 499)]);
  };

  const selectAgencyForAdmin = (agencyId: string, targetMenu: ActiveMenu = 'dashboard') => {
    if (!isRaonAdmin) return;
    setViewingAgencyId(agencyId);
    setSelectedTripId(null);
    if (targetMenu === 'financial') {
      setActiveMenuState('dashboard');
    } else {
      setActiveMenuState(targetMenu);
    }
  };

  const openSaasClientsWithFilter = (preset: SaasFilterPreset = {}) => {
    if (!isRaonAdmin) return;
    setSaasFilterPreset({
      status: preset.status || 'all',
      paymentMethod: preset.paymentMethod || 'all',
      planId: preset.planId || 'all',
    });
    setSelectedTripId(null);
    setActiveMenuState('saas_agencies');
  };

  const getAgencyStats = (agencyId: string) => {
    const ws = workspacesByAgencyId[agencyId];
    if (!ws) {
      return {
        tripsCount: 0,
        publishedTripsCount: 0,
        travelersCount: 0,
        registrationsCount: 0,
        coordinatorsCount: 0,
        partnersCount: 0,
      };
    }
    return {
      tripsCount: ws.trips.length,
      publishedTripsCount: ws.trips.filter(t => t.status === 'publicada').length,
      travelersCount: ws.travelers.length,
      registrationsCount: ws.registrations.filter(r => r.status !== 'cancelled').length,
      coordinatorsCount: ws.coordinators.length,
      partnersCount: ws.partners.length,
    };
  };

  const updateSaasConfig = (patch: Partial<SaaSPlatformConfig>) => {
    if (!isRaonAdmin) return;
    setSaasConfig(prev => ({ ...prev, ...patch }));
  };

  const setupRaonAdminPassword = async (newPassword: string): Promise<{ success: boolean; message: string }> => {
    const clean = newPassword.trim();
    if (clean.length < 4) {
      return { success: false, message: 'A senha deve ter pelo menos 4 caracteres.' };
    }
    const hashed = await hashSecret(clean);
    localStorage.setItem(RAON_ADMIN_PWD_KEY, hashed);
    setRaonAdminPasswordHash(hashed);

    try {
      const res = await fetch('/api/saas/admin-claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: clean }),
      });
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        const data = await res.json().catch(() => null);
        if (data?.ok) {
          setServerHasRaonAdminPwd(true);
          if (data.token) setRaonSessionToken(data.token);
        }
      }
    } catch {}

    return { success: true, message: 'Senha mestra do Raon Admin configurada com segurança!' };
  };

  const resetPasswordByEmail = async (
    email: string,
    verificationPhoneOrDoc: string,
    newPassword: string
  ): Promise<{ success: boolean; message: string }> => {
    const normEmail = email.trim().toLowerCase();
    const cleanVerify = verificationPhoneOrDoc.replace(/\D/g, '');
    const cleanPass = newPassword.trim();

    if (!normEmail.includes('@')) {
      return { success: false, message: 'Informe um e-mail válido.' };
    }
    if (cleanPass.length < 4) {
      return { success: false, message: 'A nova senha deve ter pelo menos 4 caracteres.' };
    }

    // Check Raon Admin recovery
    if (normEmail === INITIAL_USER.email?.toLowerCase()) {
      const adminPhoneClean = saasConfig.supportWhatsapp.replace(/\D/g, '');
      const adminPixClean = saasConfig.pixKey.replace(/\D/g, '');
      if (
        cleanVerify.length < 4 ||
        (cleanVerify !== adminPhoneClean.slice(-cleanVerify.length) &&
          cleanVerify !== adminPhoneClean &&
          cleanVerify !== adminPixClean)
      ) {
        return {
          success: false,
          message: 'Confirme o WhatsApp oficial ou CNPJ da Raon para redefinir a senha mestra.',
        };
      }
      const hashed = await hashSecret(cleanPass);
      localStorage.setItem(RAON_ADMIN_PWD_KEY, hashed);
      setRaonAdminPasswordHash(hashed);
      return { success: true, message: 'Senha do Raon Admin redefinida! Já pode fazer login.' };
    }

    // Check Agency Owner account recovery
    const agency = agencies.find(
      a => a.ownerEmail.toLowerCase() === normEmail || a.contactEmail.toLowerCase() === normEmail
    );
    if (!agency) {
      return { success: false, message: 'Nenhuma agência encontrada com este e-mail.' };
    }

    const ownerPhoneClean = (agency.ownerPhone || '').replace(/\D/g, '');
    const contactPhoneClean = (agency.contactPhone || '').replace(/\D/g, '');
    const docClean = (agency.documentNumber || '').replace(/\D/g, '');

    const matchesPhoneOrDoc =
      cleanVerify.length >= 4 &&
      (ownerPhoneClean.endsWith(cleanVerify) ||
        ownerPhoneClean === cleanVerify ||
        contactPhoneClean.endsWith(cleanVerify) ||
        (docClean && docClean === cleanVerify));

    if (!matchesPhoneOrDoc) {
      return {
        success: false,
        message: 'Os últimos dígitos do telefone/WhatsApp ou CNPJ/CPF não conferem com o cadastro.',
      };
    }

    const hashed = await hashSecret(cleanPass);
    setAgencies(prev => prev.map(a => (a.id === agency.id ? { ...a, passwordHash: hashed } : a)));
    return {
      success: true,
      message: 'Senha redefinida com sucesso! Utilize seu e-mail e a nova senha para entrar.',
    };
  };

  // Register a new SaaS agency from the "Quero ser cliente" Checkout page
  const registerSaaSAgency = async (data: {
    ownerName: string;
    ownerEmail: string;
    ownerPhone: string;
    password: string;
    planId: string;
    paymentMethod: PaymentMethod;
    autoLogin?: boolean;
    verifiedMercadoPagoId?: string;
    pendingMercadoPagoId?: string;
  }): Promise<{ success: boolean; agency?: AgencyAccount; message: string }> => {
    const emailNorm = data.ownerEmail.trim().toLowerCase();
    if (!data.ownerName.trim() || data.ownerName.trim().length < 2) {
      return { success: false, message: 'Informe seu nome completo.' };
    }
    if (!emailNorm || !emailNorm.includes('@')) {
      return { success: false, message: 'Informe um e-mail válido para acesso.' };
    }
    if (emailNorm === INITIAL_USER.email?.toLowerCase()) {
      return { success: false, message: 'Este e-mail pertence ao administrador geral da plataforma.' };
    }
    const existing = agencies.find(a => a.ownerEmail.toLowerCase() === emailNorm);
    const canClaimSyncedStub = Boolean(
      existing &&
        !existing.passwordHash &&
        existing.id.startsWith('ag_mp_') &&
        data.verifiedMercadoPagoId?.trim()
    );
    if (existing && !canClaimSyncedStub) {
      return {
        success: false,
        message: 'Já existe uma conta de agência cadastrada com este e-mail. Use "Já sou cliente" ou "Esqueci minha senha".',
      };
    }
    if (!data.password || data.password.trim().length < 4) {
      return { success: false, message: 'Crie uma senha com pelo menos 4 caracteres.' };
    }

    const plan = saasConfig.plans.find(p => p.id === data.planId) || saasConfig.plans[0];
    const agencyId = canClaimSyncedStub && existing ? existing.id : `ag_${generateId()}`;
    const passwordHash = await hashSecret(data.password);
    const now = new Date().toISOString();
    const isVerifiedMP = Boolean(data.verifiedMercadoPagoId?.trim());
    const isBoleto = data.paymentMethod === 'Boleto';
    // Boleto NEVER activates immediately until payment is actually received/approved
    const isAutoActive = isBoleto
      ? isVerifiedMP
      : isVerifiedMP || saasConfig.autoActivateOnCheckout;

    const newAgency: AgencyAccount = {
      id: agencyId,
      ownerName: data.ownerName.trim(),
      ownerEmail: emailNorm,
      ownerPhone: data.ownerPhone.trim(),
      passwordHash,
      agencyName: '',
      documentType: 'CNPJ',
      documentNumber: '',
      contactEmail: emailNorm,
      contactPhone: data.ownerPhone.trim(),
      city: '',
      state: '',
      hasCompletedOnboarding: false,
      subscriptionStatus: isAutoActive ? 'active' : 'pending_payment',
      planId: plan.id,
      planName: plan.name,
      planAmount: plan.price,
      paymentMethod: data.paymentMethod,
      mercadoPagoPaymentId:
        data.verifiedMercadoPagoId?.trim() || data.pendingMercadoPagoId?.trim() || undefined,
      paidAt: isAutoActive ? now : undefined,
      createdAt: now,
    };

    const emptyWs = workspacesByAgencyId[agencyId] || createEmptyWorkspace(newAgency);
    setAgencies(prev => {
      if (canClaimSyncedStub) {
        return prev.map(a => (a.id === agencyId ? newAgency : a));
      }
      return [newAgency, ...prev];
    });
    setWorkspacesByAgencyId(prev => ({
      ...prev,
      [agencyId]: emptyWs,
    }));

    // Create local notification + sync to server so Raon Admin sees it immediately across sessions
    const localNotif: SaaSNotification = {
      id: `notif_${generateId()}`,
      type: newAgency.subscriptionStatus === 'active' ? 'purchase_approved' : 'boleto_pending',
      title:
        newAgency.subscriptionStatus === 'active'
          ? `Nova Compra Aprovada — ${plan.name}`
          : `Novo Pedido via Boleto — ${plan.name}`,
      message:
        newAgency.subscriptionStatus === 'active'
          ? `${newAgency.ownerName} (${newAgency.ownerEmail}) assinou ${plan.name} via ${newAgency.paymentMethod} e já tem acesso ativo.`
          : `${newAgency.ownerName} (${newAgency.ownerEmail}) gerou pedido em ${plan.name} via ${newAgency.paymentMethod}. Aguardando compensação.`,
      agencyId: newAgency.id,
      ownerName: newAgency.ownerName,
      ownerEmail: newAgency.ownerEmail,
      ownerPhone: newAgency.ownerPhone,
      planId: newAgency.planId,
      planName: newAgency.planName,
      planAmount: newAgency.planAmount,
      paymentMethod: newAgency.paymentMethod || 'Pix',
      subscriptionStatus: newAgency.subscriptionStatus,
      mercadoPagoPaymentId: newAgency.mercadoPagoPaymentId,
      createdAt: now,
      read: false,
    };
    setSaasNotifications(prev => [localNotif, ...prev]);

    fetch('/api/saas/agencies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...newAgency,
        passwordHash: undefined,
      }),
    }).catch(() => {});

    if (isAutoActive && data.autoLogin) {
      const ownerProfile: UserProfile = {
        id: `owner_${agencyId}`,
        name: newAgency.ownerName,
        email: newAgency.ownerEmail,
        role: 'agency_admin',
        agencyId,
      };
      setCurrentUser(ownerProfile);
      setActiveMenuState('dashboard');
      setSelectedTripId(null);
      localStorage.setItem(SAAS_SESSION_KEY, JSON.stringify(ownerProfile));
    }

    return {
      success: true,
      agency: newAgency,
      message: isAutoActive
        ? 'Pagamento aprovado! Agora conclua o cadastro da sua agência.'
        : isBoleto
        ? 'Boleto registrado! Assim que o pagamento do boleto for recebido e compensado, seu acesso ao aplicativo será liberado.'
        : 'Pedido registrado! Aguardando confirmação de pagamento para liberar o acesso.',
    };
  };

  // Complete first-access agency creation wizard
  const completeAgencyOnboarding = (data: {
    agencyName: string;
    documentType: 'CNPJ' | 'CPF';
    documentNumber: string;
    contactEmail: string;
    contactPhone: string;
    city: string;
    state: string;
    address: string;
    addressNumber?: string;
    logoUrl?: string;
    pixKey?: string;
    pixKeyType?: AgencySettings['pixKeyType'];
    bankName?: string;
    bankAgency?: string;
    bankAccount?: string;
    termsAndConditions?: string;
  }): { success: boolean; message: string } => {
    if (!currentUser || currentUser.role !== 'agency_admin' || !currentUser.agencyId) {
      return { success: false, message: 'Sessão de dono da agência inválida.' };
    }

    const cleanName = data.agencyName.trim();
    if (cleanName.length < 2) {
      return { success: false, message: 'Informe o nome da sua agência.' };
    }

    const cleanDoc = data.documentNumber.replace(/\D/g, '');
    if (data.documentType === 'CNPJ' && !isValidCNPJ(cleanDoc)) {
      return { success: false, message: 'Informe um CNPJ válido com 14 dígitos.' };
    }
    if (data.documentType === 'CPF' && !isValidCPF(cleanDoc)) {
      return { success: false, message: 'Informe um CPF válido com 11 dígitos.' };
    }

    if (!data.contactEmail.trim().includes('@')) {
      return { success: false, message: 'Informe um e-mail de contato válido para a agência.' };
    }
    if (data.contactPhone.replace(/\D/g, '').length < 10) {
      return { success: false, message: 'Informe um telefone/WhatsApp válido com DDD.' };
    }
    if (!data.state.trim() || !data.city.trim()) {
      return { success: false, message: 'Selecione o Estado e a Cidade da agência.' };
    }

    const formattedDoc = data.documentType === 'CNPJ' ? formatCNPJ(cleanDoc) : formatCPF(cleanDoc);
    const agId = currentUser.agencyId;

    setAgencies(prev =>
      prev.map(a =>
        a.id === agId
          ? {
              ...a,
              agencyName: cleanName,
              documentType: data.documentType,
              documentNumber: formattedDoc,
              contactEmail: data.contactEmail.trim(),
              contactPhone: data.contactPhone.trim(),
              city: data.city.trim(),
              state: data.state.trim(),
              address: data.address.trim(),
              addressNumber: data.addressNumber?.trim() || '',
              logoUrl: data.logoUrl || a.logoUrl || '',
              hasCompletedOnboarding: true,
            }
          : a
      )
    );

    setWorkspacesByAgencyId(prev => {
      const ws = prev[agId] || createEmptyWorkspace();
      return {
        ...prev,
        [agId]: {
          ...ws,
          settings: {
            ...ws.settings,
            agencyName: cleanName,
            documentType: data.documentType,
            cnpj: formattedDoc,
            email: data.contactEmail.trim(),
            phone: data.contactPhone.trim(),
            whatsapp: data.contactPhone.trim(),
            city: data.city.trim(),
            state: data.state.trim(),
            address: data.address.trim(),
            addressNumber: data.addressNumber?.trim() || '',
            logoUrl: data.logoUrl || ws.settings.logoUrl || '',
            pixKey: data.pixKey?.trim() || '',
            pixKeyType: data.pixKeyType || data.documentType,
            bankName: data.bankName?.trim() || '',
            bankAgency: data.bankAgency?.trim() || '',
            bankAccount: data.bankAccount?.trim() || '',
            termsAndConditions: data.termsAndConditions?.trim() || '',
          },
          auditLogs: [
            {
              id: generateId(),
              timestamp: new Date().toISOString(),
              action: 'Cadastro da Agência Concluído',
              entityType: 'agency',
              entityId: agId,
              details: `Agência "${cleanName}" (${data.documentType}: ${formattedDoc}) criada em ${data.city}/${data.state}.`,
              user: currentUser.name,
              userRole: 'agency_admin',
            },
            ...ws.auditLogs,
          ],
        },
      };
    });

    fetch(`/api/saas/agencies/${agId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        agencyName: cleanName,
        documentType: data.documentType,
        documentNumber: formattedDoc,
        contactEmail: data.contactEmail.trim(),
        contactPhone: data.contactPhone.trim(),
        city: data.city.trim(),
        state: data.state.trim(),
        address: data.address.trim(),
        addressNumber: data.addressNumber?.trim() || '',
        hasCompletedOnboarding: true,
      }),
    }).catch(() => {});

    setActiveMenuState('dashboard');
    setSelectedTripId(null);

    return { success: true, message: `Agência "${cleanName}" criada com sucesso!` };
  };

  const updateAgencySubscriptionStatus = (agencyId: string, status: SubscriptionStatus) => {
    if (!isRaonAdmin) return;
    const paidTimestamp = new Date().toISOString();
    setAgencies(prev =>
      prev.map(a =>
        a.id === agencyId
          ? {
              ...a,
              subscriptionStatus: status,
              paidAt: status === 'active' ? a.paidAt || paidTimestamp : a.paidAt,
            }
          : a
      )
    );
    fetch(`/api/saas/agencies/${agencyId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscriptionStatus: status,
        paidAt: status === 'active' ? paidTimestamp : undefined,
      }),
    }).catch(() => {});
  };

  const grantAgencyGraceDays = (
    agencyId: string,
    days: number,
    note?: string
  ): { success: boolean; message: string; newExpiresAt?: string } => {
    if (!isRaonAdmin) {
      return { success: false, message: 'Apenas o Raon Admin pode liberar dias extras.' };
    }
    const cleanDays = Math.floor(Number(days));
    if (!Number.isFinite(cleanDays) || cleanDays < 1 || cleanDays > 3650) {
      return { success: false, message: 'Informe uma quantidade válida de dias (1 a 3650).' };
    }
    const target = agencies.find(a => a.id === agencyId);
    if (!target) {
      return { success: false, message: 'Cliente SaaS não encontrado.' };
    }

    const nowIso = new Date().toISOString();
    const newExpiresAt = addDaysToExpiry(target.accessExpiresAt, cleanDays);
    const totalGrace = (target.graceDaysGranted || 0) + cleanDays;
    const updatedNotes = note?.trim()
      ? target.adminNotes
        ? `${target.adminNotes} | +${cleanDays}d (${new Date().toLocaleDateString('pt-BR')}): ${note.trim()}`
        : `+${cleanDays}d (${new Date().toLocaleDateString('pt-BR')}): ${note.trim()}`
      : target.adminNotes;

    setAgencies(prev =>
      prev.map(a =>
        a.id === agencyId
          ? {
              ...a,
              subscriptionStatus: 'active',
              accessExpiresAt: newExpiresAt,
              isCourtesyAccess: true,
              graceDaysGranted: totalGrace,
              lastManualGrantAt: nowIso,
              adminNotes: updatedNotes,
            }
          : a
      )
    );

    const formattedExpiry = new Date(newExpiresAt).toLocaleDateString('pt-BR');
    const localNotif: SaaSNotification = {
      id: `notif_grant_${generateId()}`,
      type: 'admin_manual_grant',
      title: `Liberação Cortesia (+${cleanDays} dias) — ${target.agencyName || target.ownerName}`,
      message: `Acesso ativado manualmente até ${formattedExpiry}${note?.trim() ? ` (${note.trim()})` : ''}.`,
      agencyId: target.id,
      agencyName: target.agencyName || undefined,
      ownerName: target.ownerName,
      ownerEmail: target.ownerEmail,
      ownerPhone: target.ownerPhone,
      planId: target.planId,
      planName: target.planName,
      planAmount: target.planAmount,
      paymentMethod: target.paymentMethod || 'Pix',
      subscriptionStatus: 'active',
      createdAt: nowIso,
      read: true,
    };
    setSaasNotifications(prev => [localNotif, ...prev]);

    fetch(`/api/saas/agencies/${agencyId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscriptionStatus: 'active',
        accessExpiresAt: newExpiresAt,
        isCourtesyAccess: true,
        graceDaysGranted: totalGrace,
        lastManualGrantAt: nowIso,
        adminNotes: updatedNotes || '',
      }),
    }).catch(() => {});

    return {
      success: true,
      newExpiresAt,
      message: `Acesso liberado por +${cleanDays} dias (válido até ${formattedExpiry}) para "${target.agencyName || target.ownerName}".`,
    };
  };

  const updateAgencyAccountByAdmin = (
    agencyId: string,
    updates: Partial<
      Pick<
        AgencyAccount,
        | 'agencyName'
        | 'ownerName'
        | 'ownerEmail'
        | 'ownerPhone'
        | 'contactEmail'
        | 'contactPhone'
        | 'documentType'
        | 'documentNumber'
        | 'city'
        | 'state'
        | 'planId'
        | 'planName'
        | 'planAmount'
        | 'paymentMethod'
        | 'subscriptionStatus'
        | 'accessExpiresAt'
        | 'isCourtesyAccess'
        | 'graceDaysGranted'
        | 'adminNotes'
        | 'paidAt'
      >
    >
  ): { success: boolean; message: string } => {
    if (!isRaonAdmin) {
      return { success: false, message: 'Apenas o Raon Admin pode editar clientes SaaS.' };
    }
    const target = agencies.find(a => a.id === agencyId);
    if (!target) {
      return { success: false, message: 'Cliente SaaS não encontrado.' };
    }

    const cleanUpdates = {
      ...updates,
      ownerEmail: updates.ownerEmail ? updates.ownerEmail.trim().toLowerCase() : updates.ownerEmail,
      contactEmail: updates.contactEmail
        ? updates.contactEmail.trim().toLowerCase()
        : updates.contactEmail,
      agencyName: updates.agencyName !== undefined ? updates.agencyName.trim() : undefined,
      ownerName: updates.ownerName !== undefined ? updates.ownerName.trim() : undefined,
      ownerPhone: updates.ownerPhone !== undefined ? updates.ownerPhone.trim() : undefined,
      contactPhone: updates.contactPhone !== undefined ? updates.contactPhone.trim() : undefined,
    };

    const nextAgencyName = cleanUpdates.agencyName ?? target.agencyName;
    const nextPlanName = cleanUpdates.planName ?? target.planName;

    setAgencies(prev =>
      prev.map(a => {
        if (a.id !== agencyId) return a;
        return {
          ...a,
          ...(cleanUpdates.agencyName !== undefined ? { agencyName: cleanUpdates.agencyName } : {}),
          ...(cleanUpdates.ownerName !== undefined ? { ownerName: cleanUpdates.ownerName } : {}),
          ...(cleanUpdates.ownerEmail !== undefined ? { ownerEmail: cleanUpdates.ownerEmail } : {}),
          ...(cleanUpdates.ownerPhone !== undefined ? { ownerPhone: cleanUpdates.ownerPhone } : {}),
          ...(cleanUpdates.contactEmail !== undefined
            ? { contactEmail: cleanUpdates.contactEmail }
            : {}),
          ...(cleanUpdates.contactPhone !== undefined
            ? { contactPhone: cleanUpdates.contactPhone }
            : {}),
          ...(cleanUpdates.documentType !== undefined
            ? { documentType: cleanUpdates.documentType }
            : {}),
          ...(cleanUpdates.documentNumber !== undefined
            ? { documentNumber: cleanUpdates.documentNumber }
            : {}),
          ...(cleanUpdates.city !== undefined ? { city: cleanUpdates.city } : {}),
          ...(cleanUpdates.state !== undefined ? { state: cleanUpdates.state } : {}),
          ...(cleanUpdates.planId !== undefined ? { planId: cleanUpdates.planId } : {}),
          ...(cleanUpdates.planName !== undefined ? { planName: cleanUpdates.planName } : {}),
          ...(cleanUpdates.planAmount !== undefined ? { planAmount: cleanUpdates.planAmount } : {}),
          ...(cleanUpdates.paymentMethod !== undefined
            ? { paymentMethod: cleanUpdates.paymentMethod }
            : {}),
          ...(cleanUpdates.subscriptionStatus !== undefined
            ? { subscriptionStatus: cleanUpdates.subscriptionStatus }
            : {}),
          ...('accessExpiresAt' in updates
            ? { accessExpiresAt: updates.accessExpiresAt || undefined }
            : {}),
          ...(cleanUpdates.isCourtesyAccess !== undefined
            ? { isCourtesyAccess: cleanUpdates.isCourtesyAccess }
            : {}),
          ...(cleanUpdates.graceDaysGranted !== undefined
            ? { graceDaysGranted: cleanUpdates.graceDaysGranted }
            : {}),
          ...('adminNotes' in updates ? { adminNotes: updates.adminNotes?.trim() || undefined } : {}),
          ...('paidAt' in updates ? { paidAt: updates.paidAt || undefined } : {}),
        };
      })
    );

    fetch(`/api/saas/agencies/${agencyId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...cleanUpdates,
        accessExpiresAt: 'accessExpiresAt' in updates ? updates.accessExpiresAt || '' : undefined,
        adminNotes: 'adminNotes' in updates ? updates.adminNotes?.trim() || '' : undefined,
      }),
    }).catch(() => {});

    return {
      success: true,
      message: `Cliente "${nextAgencyName || target.ownerName}" atualizado (${nextPlanName}).`,
    };
  };

  const deleteAgencyAccount = (agencyId: string): { success: boolean; message: string } => {
    if (!isRaonAdmin) return { success: false, message: 'Apenas o Raon Admin pode remover clientes.' };
    const nextDeleted = Array.from(new Set([...deletedAgencyIdsRef.current, agencyId]));
    deletedAgencyIdsRef.current = nextDeleted;
    setDeletedAgencyIds(nextDeleted);
    setAgencies(prev => {
      const remaining = prev.filter(a => a.id !== agencyId);
      if (viewingAgencyId === agencyId) {
        setViewingAgencyId(remaining[0]?.id || '');
      }
      return remaining;
    });
    setWorkspacesByAgencyId(prev => {
      const next = { ...prev };
      delete next[agencyId];
      return next;
    });
    setSaasNotifications(prev => prev.filter(n => n.agencyId !== agencyId));
    fetch(`/api/saas/agencies/${agencyId}`, { method: 'DELETE' }).catch(() => {});
    return { success: true, message: 'Cliente excluído permanentemente do painel.' };
  };

  // Multi-Tenant SaaS Auth (Raon Admin, Agency Owner, or Agency Coordinator by CPF)
  const login = async (
    identifier?: string,
    password?: string,
    mode?: 'admin' | 'coordinator'
  ): Promise<{
    success: boolean;
    message?: string;
    needsPayment?: boolean;
    needsSetup?: boolean;
    pendingAgency?: AgencyAccount;
  }> => {
    const rawId = (identifier || '').trim();
    const rawPass = (password || '').trim();
    const cleanCpf = rawId.replace(/\D/g, '');
    const isCpfAttempt =
      mode === 'coordinator' || (mode !== 'admin' && cleanCpf.length === 11 && !rawId.includes('@'));

    // 1. Coordinator Login (by CPF across active agencies)
    if (isCpfAttempt) {
      if (cleanCpf.length !== 11) {
        return { success: false, message: 'Informe um CPF válido com 11 dígitos.' };
      }

      let matchedCoord: Coordinator | undefined;
      let matchedAgency: AgencyAccount | undefined;

      for (const ag of agencies) {
        const ws = workspacesByAgencyId[ag.id];
        const found = ws?.coordinators?.find(c => c.cpf.replace(/\D/g, '') === cleanCpf);
        if (found) {
          matchedCoord = found;
          matchedAgency = ag;
          break;
        }
      }

      if (!matchedCoord || !matchedAgency) {
        return {
          success: false,
          message: 'CPF não encontrado no cadastro de coordenadores. Solicite acesso ao responsável da sua agência.',
        };
      }
      if (matchedAgency.subscriptionStatus !== 'active') {
        return {
          success: false,
          message: 'A assinatura da agência vinculada está pendente ou suspensa no momento.',
        };
      }
      if (
        !matchedAgency.isDemo &&
        matchedAgency.planId !== 'vitalicio_personalizado' &&
        matchedAgency.accessExpiresAt &&
        new Date(matchedAgency.accessExpiresAt).getTime() < Date.now()
      ) {
        return {
          success: false,
          message: 'O período de acesso da agência expirou. Peça ao responsável para renovar junto à Raon System.',
        };
      }
      if (!matchedCoord.isActive) {
        return {
          success: false,
          message: 'Este acesso de coordenador está desativado.',
        };
      }
      if (rawPass !== 'admin') {
        return {
          success: false,
          message: 'Senha incorreta. Para coordenadores, utilize a senha padrão "admin".',
        };
      }

      const operatorUser: UserProfile = {
        id: matchedCoord.id,
        name: matchedCoord.fullName,
        cpf: matchedCoord.cpf,
        email: matchedCoord.email,
        role: 'operador',
        agencyId: matchedAgency.id,
        avatar: matchedCoord.photoUrl,
      };
      setCurrentUser(operatorUser);
      setActiveMenuState('dashboard');
      setSelectedTripId(null);
      localStorage.setItem(SAAS_SESSION_KEY, JSON.stringify(operatorUser));

      // Log inside the coordinator's agency workspace
      const ws = workspacesByAgencyId[matchedAgency.id] || createEmptyWorkspace();
      const loginLog: AuditLog = {
        id: generateId(),
        timestamp: new Date().toISOString(),
        action: 'Acesso ao Sistema',
        entityType: 'coordinator',
        entityId: matchedCoord.id,
        details: `Coordenador "${matchedCoord.fullName}" (CPF ${formatCPF(matchedCoord.cpf)}) entrou no sistema.`,
        user: operatorUser.name,
        userCpf: operatorUser.cpf,
        userRole: 'operador',
      };
      setWorkspacesByAgencyId(prev => ({
        ...prev,
        [matchedAgency!.id]: {
          ...ws,
          auditLogs: [loginLog, ...ws.auditLogs.slice(0, 499)],
        },
      }));

      return { success: true };
    }

    // 2. Raon Admin Master Login (somosraon@gmail.com)
    const normalizedEmail = rawId.toLowerCase();
    if (normalizedEmail === INITIAL_USER.email?.toLowerCase()) {
      let serverHandled = false;
      let serverNeedsSetup = false;

      try {
        const res = await fetch('/api/saas/admin-login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: normalizedEmail, password: rawPass }),
        });
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('application/json')) {
          const data = await res.json().catch(() => null);
          if (data?.ok) {
            serverHandled = true;
            setServerHasRaonAdminPwd(true);
            if (data.token) setRaonSessionToken(data.token);
            const attemptHash = await hashSecret(rawPass);
            localStorage.setItem(RAON_ADMIN_PWD_KEY, attemptHash);
            setRaonAdminPasswordHash(attemptHash);
          } else if (data?.needsSetup) {
            serverNeedsSetup = true;
          } else if (res.status === 401) {
            return {
              success: false,
              message: data?.message || 'Senha incorreta para o Raon Admin.',
            };
          }
        }
      } catch {
        // fallback to local hash verification when offline/static
      }

      if (!serverHandled) {
        if (!raonAdminPasswordHash) {
          return {
            success: false,
            needsSetup: true,
            message: serverNeedsSetup
              ? 'Primeiro acesso do Raon Admin: confirme abaixo a sua senha mestra para ativar o painel.'
              : 'Primeiro acesso do Raon Admin: defina sua senha mestra logo abaixo antes de entrar.',
          };
        }
        const attemptHash = await hashSecret(rawPass);
        if (attemptHash !== raonAdminPasswordHash) {
          return {
            success: false,
            message: 'Senha incorreta para o Raon Admin.',
          };
        }
      }

      const raonAdminUser: UserProfile = {
        ...INITIAL_USER,
        role: 'raon_admin',
        agencyId: agencies[0]?.id || '',
      };
      setCurrentUser(raonAdminUser);
      setViewingAgencyId(agencies[0]?.id || '');
      setActiveMenuState('saas_agencies');
      setSelectedTripId(null);
      localStorage.setItem(SAAS_SESSION_KEY, JSON.stringify(raonAdminUser));
      refreshSaasAdminFeed();
      syncMercadoPagoPayments();
      return { success: true };
    }

    // 3. Agency Owner Login (SaaS Customer)
    const agency = agencies.find(
      a =>
        a.ownerEmail.toLowerCase() === normalizedEmail ||
        (a.contactEmail && a.contactEmail.toLowerCase() === normalizedEmail)
    );

    if (!agency) {
      return {
        success: false,
        message: 'E-mail ou login não cadastrado. Clique em "Quero ser cliente" para assinar e criar sua agência.',
      };
    }

    const attemptHash = await hashSecret(rawPass);
    if (!agency.passwordHash || attemptHash !== agency.passwordHash) {
      return {
        success: false,
        message: 'Senha incorreta. Caso não lembre, clique em "Esqueci minha senha".',
      };
    }

    if (agency.subscriptionStatus === 'pending_payment') {
      // Automatically verify on Mercado Pago if there is a linked payment ID (e.g. Boleto cleared!)
      if (agency.mercadoPagoPaymentId && /^\d{1,20}$/.test(agency.mercadoPagoPaymentId)) {
        try {
          const mpRes = await fetch(`/api/saas/mercadopago/payment/${agency.mercadoPagoPaymentId}`);
          if (mpRes.ok) {
            const mpData = await mpRes.json().catch(() => null);
            if (mpData?.status === 'approved') {
              const paidTime = mpData.dateApproved || new Date().toISOString();
              setAgencies(prev =>
                prev.map(a =>
                  a.id === agency.id
                    ? { ...a, subscriptionStatus: 'active', paidAt: paidTime }
                    : a
                )
              );
              fetch(`/api/saas/agencies/${agency.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ subscriptionStatus: 'active', paidAt: paidTime }),
              }).catch(() => {});
              // Continue directly to login below!
            } else {
              return {
                success: false,
                needsPayment: true,
                pendingAgency: agency,
                message:
                  agency.paymentMethod === 'Boleto'
                    ? 'Seu boleto ainda aguarda compensação bancária no Mercado Pago. Assim que o pagamento for confirmado, o acesso será liberado.'
                    : 'Pagamento ainda pendente de aprovação no Mercado Pago.',
              };
            }
          } else {
            return {
              success: false,
              needsPayment: true,
              pendingAgency: agency,
              message:
                agency.paymentMethod === 'Boleto'
                  ? 'Boleto aguardando compensação do pagamento para liberar seu acesso ao aplicativo.'
                  : 'Pagamento pendente de confirmação. Conclua ou aguarde a liberação para acessar.',
            };
          }
        } catch {
          return {
            success: false,
            needsPayment: true,
            pendingAgency: agency,
            message: 'Pagamento pendente de confirmação. Conclua ou aguarde a liberação para acessar.',
          };
        }
      } else {
        return {
          success: false,
          needsPayment: true,
          pendingAgency: agency,
          message:
            agency.paymentMethod === 'Boleto'
              ? 'Boleto aguardando compensação do pagamento para liberar seu acesso ao aplicativo.'
              : 'Pagamento pendente de confirmação. Conclua ou aguarde a liberação para acessar.',
        };
      }
    }

    if (agency.subscriptionStatus === 'suspended') {
      return {
        success: false,
        message: 'Sua assinatura está suspensa. Entre em contato com a equipe Raon System para reativar.',
      };
    }

    if (
      !agency.isDemo &&
      agency.planId !== 'vitalicio_personalizado' &&
      agency.accessExpiresAt &&
      new Date(agency.accessExpiresAt).getTime() < Date.now()
    ) {
      const expiredStr = new Date(agency.accessExpiresAt).toLocaleDateString('pt-BR');
      return {
        success: false,
        message: `Seu acesso expirou em ${expiredStr}. Entre em contato com a equipe Raon System para renovar ou solicitar liberação.`,
      };
    }

    const ownerUser: UserProfile = {
      id: `owner_${agency.id}`,
      name: agency.ownerName,
      email: agency.ownerEmail,
      role: 'agency_admin',
      agencyId: agency.id,
    };
    setCurrentUser(ownerUser);
    setActiveMenuState('dashboard');
    setSelectedTripId(null);
    localStorage.setItem(SAAS_SESSION_KEY, JSON.stringify(ownerUser));

    const ws = workspacesByAgencyId[agency.id] || createEmptyWorkspace(agency);
    const loginLog: AuditLog = {
      id: generateId(),
      timestamp: new Date().toISOString(),
      action: 'Acesso ao Sistema',
      entityType: 'agency',
      entityId: agency.id,
      details: `Dono da agência "${agency.ownerName}" entrou no sistema.`,
      user: ownerUser.name,
      userRole: 'agency_admin',
    };
    setWorkspacesByAgencyId(prev => ({
      ...prev,
      [agency.id]: {
        ...ws,
        auditLogs: [loginLog, ...ws.auditLogs.slice(0, 499)],
      },
    }));

    return { success: true };
  };

  const logout = () => {
    if (currentUser && !isRaonAdmin) {
      logAction(
        'Saída do Sistema',
        currentUser.role === 'operador' ? 'coordinator' : 'setting',
        currentUser.id,
        `${currentUser.role === 'operador' ? 'Coordenador' : 'Admin da Agência'} "${currentUser.name}" encerrou a sessão.`
      );
    }
    setCurrentUser(null);
    setRaonSessionToken(null);
    setAuthScreen('login');
    setActiveMenuState('dashboard');
    setSelectedTripId(null);
    localStorage.removeItem(SAAS_SESSION_KEY);
  };

  // COORDINATOR MANAGEMENT (ADMIN DA AGÊNCIA OR RAON ADMIN)
  const canManageTeam = currentUser?.role === 'agency_admin' || currentUser?.role === 'raon_admin';

  const createCoordinator = (
    data: Omit<Coordinator, 'id' | 'createdAt' | 'isActive' | 'createdBy'>
  ): { success: boolean; coordinator?: Coordinator; message: string } => {
    if (!canManageTeam) {
      return {
        success: false,
        message: 'Acesso negado: somente o responsável da agência pode cadastrar coordenadores.',
      };
    }

    if (!data.fullName || data.fullName.trim().length < 2) {
      return {
        success: false,
        message: 'Informe o nome do coordenador.',
      };
    }

    const cleanCpf = (data.cpf || '').replace(/\D/g, '');
    if (cleanCpf.length !== 11 || !isValidCPF(cleanCpf)) {
      return {
        success: false,
        message: 'Informe um CPF válido completo (11 dígitos).',
      };
    }

    const duplicate = coordinators.find(c => c.cpf.replace(/\D/g, '') === cleanCpf);
    if (duplicate) {
      return {
        success: false,
        message: `Já existe um coordenador cadastrado com este CPF (${duplicate.fullName}).`,
      };
    }

    const id = generateId();
    const formattedCpf = formatCPF(cleanCpf);
    const newCoord: Coordinator = {
      ...data,
      id,
      fullName: data.fullName.trim(),
      cpf: formattedCpf,
      phone: data.phone?.trim() || '',
      email: data.email?.trim() || '',
      city: data.city?.trim() || '',
      state: data.state?.trim() || '',
      address: data.address?.trim() || '',
      addressNumber: data.addressNumber?.trim() || '',
      notes: data.notes?.trim() || '',
      photoUrl: data.photoUrl || '',
      isActive: true,
      createdAt: new Date().toISOString(),
      createdBy: currentUser?.name,
    };

    setCoordinators(prev => [newCoord, ...prev]);
    logAction(
      'Cadastro de Coordenador',
      'coordinator',
      id,
      `Coordenador "${newCoord.fullName}" (CPF ${formattedCpf}) cadastrado.`
    );
    return {
      success: true,
      coordinator: newCoord,
      message: `Coordenador "${newCoord.fullName}" cadastrado! Login: ${formattedCpf} · Senha: admin`,
    };
  };

  const updateCoordinator = (
    id: string,
    data: Partial<Coordinator>
  ): { success: boolean; message: string } => {
    if (!canManageTeam) {
      return {
        success: false,
        message: 'Acesso negado: somente o responsável da agência pode editar coordenadores.',
      };
    }

    const existing = coordinators.find(c => c.id === id);
    if (!existing) {
      return { success: false, message: 'Coordenador não encontrado.' };
    }

    let finalCpf = existing.cpf;
    if (data.cpf !== undefined) {
      const cleanCpf = data.cpf.replace(/\D/g, '');
      if (cleanCpf.length !== 11 || !isValidCPF(cleanCpf)) {
        return { success: false, message: 'CPF inválido.' };
      }
      const dup = coordinators.find(c => c.id !== id && c.cpf.replace(/\D/g, '') === cleanCpf);
      if (dup) {
        return { success: false, message: `Este CPF já pertence a ${dup.fullName}.` };
      }
      finalCpf = formatCPF(cleanCpf);
    }

    setCoordinators(prev =>
      prev.map(c => (c.id === id ? { ...c, ...data, cpf: finalCpf } : c))
    );

    const statusDetail =
      data.isActive !== undefined && data.isActive !== existing.isActive
        ? data.isActive
          ? ' (acesso ativado)'
          : ' (acesso desativado)'
        : '';

    logAction(
      'Edição de Coordenador',
      'coordinator',
      id,
      `Cadastro do coordenador "${data.fullName || existing.fullName}" atualizado${statusDetail}.`
    );
    return { success: true, message: 'Coordenador atualizado com sucesso.' };
  };

  const deleteCoordinator = (id: string): { success: boolean; message: string } => {
    if (!canManageTeam) {
      return {
        success: false,
        message: 'Acesso negado: somente o responsável da agência pode remover coordenadores.',
      };
    }

    const existing = coordinators.find(c => c.id === id);
    if (!existing) {
      return { success: false, message: 'Coordenador não encontrado.' };
    }

    setCoordinators(prev => prev.filter(c => c.id !== id));
    logAction(
      'Exclusão de Coordenador',
      'coordinator',
      id,
      `Coordenador "${existing.fullName}" (CPF ${existing.cpf}) removido.`
    );
    return { success: true, message: 'Coordenador removido com sucesso.' };
  };

  // TRIP ACTIONS
  const createTrip = (tripData: Omit<Trip, 'id' | 'createdAt' | 'updatedAt'>) => {
    const id = generateId();
    const now = new Date().toISOString();
    const finalSlug = tripData.slug ? slugify(tripData.slug) : slugify(tripData.name);
    
    // Ensure slug uniqueness
    let uniqueSlug = finalSlug;
    let counter = 1;
    while (trips.some(t => t.slug === uniqueSlug)) {
      uniqueSlug = `${finalSlug}-${counter}`;
      counter++;
    }

    const newTrip: Trip = {
      ...tripData,
      id,
      slug: uniqueSlug,
      createdAt: now,
      updatedAt: now,
    };

    setTrips(prev => [newTrip, ...prev]);
    logAction('Criação de Viagem', 'trip', id, `Viagem "${newTrip.name}" cadastrada com ${newTrip.capacity} vagas.`);
    return newTrip;
  };

  const updateTrip = (id: string, tripData: Partial<Trip>) => {
    const existingTrip = trips.find(t => t.id === id);
    setTrips(prev =>
      prev.map(t => {
        if (t.id === id) {
          const updated = {
            ...t,
            ...tripData,
            slug: tripData.slug ? slugify(tripData.slug) : t.slug,
            updatedAt: new Date().toISOString(),
          };
          return updated;
        }
        return t;
      })
    );
    logAction(
      'Edição de Viagem',
      'trip',
      id,
      `Viagem "${tripData.name || existingTrip?.name || id}" atualizada.`
    );
  };

  const duplicateTrip = (id: string): Trip => {
    const source = trips.find(t => t.id === id);
    if (!source) throw new Error('Viagem não encontrada');

    const newId = generateId();
    const now = new Date().toISOString();
    const newName = `${source.name} (Cópia)`;
    let newSlug = slugify(newName);
    let counter = 1;
    while (trips.some(t => t.slug === newSlug)) {
      newSlug = `${slugify(newName)}-${counter}`;
      counter++;
    }

    const duplicated: Trip = {
      ...source,
      id: newId,
      name: newName,
      slug: newSlug,
      status: 'rascunho',
      createdAt: now,
      updatedAt: now,
    };

    setTrips(prev => [duplicated, ...prev]);
    logAction('Duplicação de Viagem', 'trip', newId, `Viagem clonada a partir de "${source.name}".`);
    return duplicated;
  };

  const deleteTrip = (id: string): { success: boolean; message?: string } => {
    const hasActiveRegs = registrations.some(r => r.tripId === id && r.status !== 'cancelled');
    if (hasActiveRegs) {
      return {
        success: false,
        message: 'Não é possível excluir esta viagem pois existem viajantes inscritos. Cancele as inscrições ou arquive a viagem primeiro.',
      };
    }

    const trip = trips.find(t => t.id === id);
    setTrips(prev => prev.filter(t => t.id !== id));
    setExpenses(prev => prev.filter(e => e.tripId !== id));
    setPayments(prev => prev.filter(p => p.tripId !== id));
    setRegistrations(prev => prev.filter(r => r.tripId !== id));

    logAction('Exclusão de Viagem', 'trip', id, `Viagem "${trip?.name || id}" excluída com sucesso.`);
    return { success: true };
  };

  // TRAVELER ACTIONS
  const createTraveler = (travelerData: Omit<Traveler, 'id' | 'createdAt'>): Traveler => {
    const id = generateId();
    const newTraveler: Traveler = {
      ...travelerData,
      id,
      createdAt: new Date().toISOString(),
    };
    setTravelers(prev => [newTraveler, ...prev]);
    logAction('Cadastro de Viajante', 'traveler', id, `Viajante "${newTraveler.fullName}" cadastrado.`);
    return newTraveler;
  };

  const updateTraveler = (id: string, travelerData: Partial<Traveler>) => {
    const existing = travelers.find(t => t.id === id);
    setTravelers(prev =>
      prev.map(t => (t.id === id ? { ...t, ...travelerData } : t))
    );
    logAction(
      'Edição de Viajante',
      'traveler',
      id,
      `Dados do viajante "${travelerData.fullName || existing?.fullName || id}" atualizados.`
    );
  };

  const deleteTraveler = (id: string): { success: boolean; message?: string } => {
    const hasRegs = registrations.some(r => r.travelerId === id && r.status !== 'cancelled');
    if (hasRegs) {
      return {
        success: false,
        message: 'Este viajante possui inscrições ativas em viagens e não pode ser excluído.',
      };
    }
    const traveler = travelers.find(t => t.id === id);
    setTravelers(prev => prev.filter(t => t.id !== id));
    logAction('Exclusão de Viajante', 'traveler', id, `Viajante "${traveler?.fullName || id}" removido.`);
    return { success: true };
  };

  // REGISTRATIONS & CAPACITY MANAGEMENT (ATOMIC LOGIC)
  const registerTravelerToTrip = (
    tripId: string,
    travelerData: Partial<Traveler> & { fullName: string; phone: string; cpf: string },
    options: {
      isPublic?: boolean;
      contractedAmount?: number;
      discount?: number;
      paymentMethod?: PaymentMethod;
      seatNumber?: string;
      notes?: string;
      initialPayment?: { amount: number; paymentMethod: PaymentMethod; notes?: string };
    } = {}
  ): { success: boolean; registrationId?: string; status?: RegistrationStatus; message: string } => {
    const trip = trips.find(t => t.id === tripId);
    if (!trip) {
      return { success: false, message: 'Viagem selecionada não foi encontrada.' };
    }

    if (trip.status === 'cancelada' || trip.status === 'encerrada') {
      return { success: false, message: `Esta viagem está com status "${trip.status}" e não aceita novas inscrições.` };
    }

    // Validate chosen bus seat availability if provided
    const normalizedSeat = normalizeSeatNumber(options.seatNumber);
    if (normalizedSeat) {
      const busConfig = getEffectiveBusConfig(trip);
      if (busConfig.blockedSeats.includes(normalizedSeat)) {
        return {
          success: false,
          message: `A poltrona ${normalizedSeat} está reservada/bloqueada pela equipe da agência. Escolha outra poltrona livre.`,
        };
      }
      const seatTaken = registrations.find(
        r =>
          r.tripId === tripId &&
          (r.status === 'confirmed' || r.status === 'pending') &&
          normalizeSeatNumber(r.seatNumber) === normalizedSeat
      );
      if (seatTaken) {
        return {
          success: false,
          message: `A poltrona ${normalizedSeat} já foi ocupada por outro viajante! Por favor, escolha outra poltrona disponível.`,
        };
      }
    }

    // Clean CPF for deduplication
    const cleanCpf = travelerData.cpf.replace(/\D/g, '');
    let existingTraveler = travelers.find(t => t.cpf.replace(/\D/g, '') === cleanCpf);

    let travelerId = existingTraveler?.id;
    if (!existingTraveler) {
      // Create new traveler
      const newT = createTraveler({
        fullName: travelerData.fullName.trim(),
        cpf: travelerData.cpf,
        rg: travelerData.rg || '',
        birthDate: travelerData.birthDate || '',
        phone: travelerData.phone,
        email: travelerData.email || '',
        city: travelerData.city || '',
        state: travelerData.state || '',
        address: travelerData.address || '',
        addressNumber: travelerData.addressNumber || '',
        emergencyContactName: travelerData.emergencyContactName || '',
        emergencyContactPhone: travelerData.emergencyContactPhone || '',
        notes: travelerData.notes || '',
        photoUrl: travelerData.photoUrl || '',
        documentUrl: travelerData.documentUrl || '',
        documentName: travelerData.documentName || '',
        documentType: travelerData.documentType || '',
      });
      travelerId = newT.id;
    } else {
      // Update traveler contact info if new provided
      updateTraveler(existingTraveler.id, {
        phone: travelerData.phone || existingTraveler.phone,
        email: travelerData.email || existingTraveler.email,
        city: travelerData.city || existingTraveler.city,
        state: travelerData.state || existingTraveler.state,
        address: travelerData.address || existingTraveler.address,
        addressNumber: travelerData.addressNumber || existingTraveler.addressNumber,
        emergencyContactName:
          travelerData.emergencyContactName || existingTraveler.emergencyContactName,
        emergencyContactPhone:
          travelerData.emergencyContactPhone || existingTraveler.emergencyContactPhone,
        photoUrl: travelerData.photoUrl || existingTraveler.photoUrl,
        birthDate: travelerData.birthDate || existingTraveler.birthDate,
        rg: travelerData.rg || existingTraveler.rg,
      });
    }

    // Check if traveler is already registered for this trip
    const alreadyRegistered = registrations.find(
      r => r.tripId === tripId && r.travelerId === travelerId && r.status !== 'cancelled'
    );
    if (alreadyRegistered) {
      return {
        success: false,
        message: `O viajante ${travelerData.fullName} já possui uma inscrição ativa nesta viagem.`,
      };
    }

    // Capacity Check
    const occupancy = calculateTripOccupancy(trip, registrations);
    let assignedStatus: RegistrationStatus;

    if (options.isPublic) {
      // Public flow
      if (occupancy.isFull) {
        assignedStatus = 'waitlist'; // Over capacity goes to waitlist
      } else {
        assignedStatus = 'pending'; // Normal registration goes to pending approval
      }
    } else {
      // Admin manual flow
      if (occupancy.isFull) {
        assignedStatus = 'waitlist';
      } else {
        assignedStatus = 'confirmed';
      }
    }

    const regId = generateId();
    const basePrice = options.contractedAmount ?? trip.pricePerPerson;
    const discount = options.discount ?? 0;
    const effectiveDue = Math.max(0, basePrice - discount);

    let initialFinancialStatus: FinancialStatus = 'unpaid';
    if (options.initialPayment && options.initialPayment.amount > 0) {
      if (options.initialPayment.amount >= effectiveDue && effectiveDue > 0) {
        initialFinancialStatus = 'paid';
      } else {
        initialFinancialStatus = 'partial';
      }
    }

    const newReg: TripRegistration = {
      id: regId,
      tripId,
      travelerId: travelerId!,
      status: assignedStatus,
      financialStatus: initialFinancialStatus,
      contractedAmount: basePrice,
      discount,
      effectiveDue,
      paymentMethod: options.paymentMethod,
      seatNumber: assignedStatus === 'waitlist' ? undefined : normalizedSeat || undefined,
      notes: options.notes || (options.isPublic ? 'Inscrição realizada via link público' : 'Cadastrado pelo administrador'),
      registeredAt: new Date().toISOString(),
      approvedAt: assignedStatus === 'confirmed' ? new Date().toISOString() : undefined,
    };

    setRegistrations(prev => [newReg, ...prev]);

    // If initial payment provided
    if (options.initialPayment && options.initialPayment.amount > 0) {
      const payId = generateId();
      const newPay: RegistrationPayment = {
        id: payId,
        registrationId: regId,
        tripId,
        travelerId: travelerId!,
        amount: options.initialPayment.amount,
        paymentDate: new Date().toISOString().split('T')[0],
        paymentMethod: options.initialPayment.paymentMethod,
        notes: options.initialPayment.notes || 'Pagamento inicial no ato do cadastro',
        refunded: false,
        createdAt: new Date().toISOString(),
      };
      setPayments(prev => [newPay, ...prev]);
    }

    const msg =
      assignedStatus === 'waitlist'
        ? `A viagem está lotada (${trip.capacity} vagas). A inscrição foi incluída com sucesso na LISTA DE ESPERA.`
        : options.isPublic
        ? 'Inscrição recebida com sucesso! A equipe da Raon System analisará a solicitação e confirmará sua reserva.'
        : `Viajante inscrito com sucesso com status "${assignedStatus === 'confirmed' ? 'Confirmado' : 'Aguardando Aprovação'}".`;

    logAction(
      'Inscrição em Viagem',
      'registration',
      regId,
      `Viajante ${travelerData.fullName} inscrito em "${trip.name}" (${assignedStatus}).`
    );

    return {
      success: true,
      registrationId: regId,
      status: assignedStatus,
      message: msg,
    };
  };

  const updateRegistrationStatus = (
    registrationId: string,
    newStatus: RegistrationStatus,
    reason?: string
  ): { success: boolean; message?: string } => {
    const reg = registrations.find(r => r.id === registrationId);
    if (!reg) return { success: false, message: 'Inscrição não encontrada.' };

    const trip = trips.find(t => t.id === reg.tripId);
    if (!trip) return { success: false, message: 'Viagem não encontrada.' };

    // If promoting to 'confirmed' or 'pending', check capacity
    if ((newStatus === 'confirmed' || newStatus === 'pending') && reg.status === 'waitlist') {
      const occupancy = calculateTripOccupancy(trip, registrations);
      if (occupancy.isFull) {
        return {
          success: false,
          message: 'Não é possível aprovar ou promover da lista de espera pois a viagem já atingiu a capacidade máxima. Aumente as vagas da viagem nas configurações se desejar.',
        };
      }
    }

    setRegistrations(prev =>
      prev.map(r => {
        if (r.id === registrationId) {
          return {
            ...r,
            status: newStatus,
            approvedAt: newStatus === 'confirmed' ? new Date().toISOString() : r.approvedAt,
            cancellationReason: newStatus === 'cancelled' ? reason : undefined,
            seatNumber: newStatus === 'cancelled' ? undefined : r.seatNumber,
          };
        }
        return r;
      })
    );

    logAction(
      'Alteração de Status de Inscrição',
      'registration',
      registrationId,
      `Status alterado de "${reg.status}" para "${newStatus}".`
    );

    return { success: true };
  };

  const assignSeatToRegistration = (
    registrationId: string,
    seatNumber?: string
  ): { success: boolean; message?: string } => {
    const reg = registrations.find(r => r.id === registrationId);
    if (!reg) return { success: false, message: 'Inscrição não encontrada.' };

    const normalizedSeat = normalizeSeatNumber(seatNumber);
    if (normalizedSeat) {
      const conflict = registrations.find(
        r =>
          r.id !== registrationId &&
          r.tripId === reg.tripId &&
          (r.status === 'confirmed' || r.status === 'pending') &&
          normalizeSeatNumber(r.seatNumber) === normalizedSeat
      );
      if (conflict) {
        return {
          success: false,
          message: `A poltrona ${normalizedSeat} já está ocupada por outro passageiro nesta viagem.`,
        };
      }
    }

    setRegistrations(prev =>
      prev.map(r => (r.id === registrationId ? { ...r, seatNumber: normalizedSeat || undefined } : r))
    );

    const traveler = travelers.find(t => t.id === reg.travelerId);
    logAction(
      'Alocação de Poltrona',
      'registration',
      registrationId,
      normalizedSeat
        ? `Poltrona ${normalizedSeat} atribuída para ${traveler?.fullName || 'viajante'}.`
        : `Poltrona removida de ${traveler?.fullName || 'viajante'}.`
    );

    return { success: true };
  };

  const deleteRegistration = (registrationId: string) => {
    const reg = registrations.find(r => r.id === registrationId);
    setRegistrations(prev => prev.filter(r => r.id !== registrationId));
    setPayments(prev => prev.filter(p => p.registrationId !== registrationId));
    logAction('Remoção de Inscrição', 'registration', registrationId, `Inscrição removida.`);
  };

  // BOARDING & REAL-TIME CHECKLIST OPERATIONS
  const updateBoardingStatus = (
    registrationId: string,
    status: BoardingStatus,
    options?: { selfChecked?: boolean; seatNumber?: string; roomType?: string }
  ) => {
    setRegistrations(prev =>
      prev.map(r => {
        if (r.id === registrationId) {
          const now = new Date().toISOString();
          return {
            ...r,
            boardingStatus: status,
            boardingTime: status === 'embarcou' ? now : undefined,
            boardingSelfChecked: options?.selfChecked ?? r.boardingSelfChecked,
            seatNumber: options?.seatNumber ?? r.seatNumber,
            roomType: options?.roomType ?? r.roomType,
          };
        }
        return r;
      })
    );
    const reg = registrations.find(r => r.id === registrationId);
    const traveler = travelers.find(t => t.id === reg?.travelerId);
    logAction(
      'Atualização de Embarque',
      'registration',
      registrationId,
      `Passageiro ${traveler?.fullName || ''} marcado como "${status}".`
    );
  };

  const selfPassengerCheckin = (
    tripSlug: string,
    cpf: string
  ): { success: boolean; message: string; registration?: TripRegistration; traveler?: Traveler; sessionTitle?: string } => {
    const trip = trips.find(t => t.slug === tripSlug);
    if (!trip) {
      return { success: false, message: 'Viagem não encontrada.' };
    }

    const cleanCpfInput = cpf.replace(/\D/g, '');
    const traveler = travelers.find(t => t.cpf.replace(/\D/g, '') === cleanCpfInput);
    if (!traveler) {
      return {
        success: false,
        message: 'CPF não encontrado na lista de passageiros desta viagem. Verifique os números digitados ou fale com a Raon System.',
      };
    }

    const reg = registrations.find(
      r => r.tripId === trip.id && r.travelerId === traveler.id && r.status !== 'cancelled'
    );
    if (!reg) {
      return {
        success: false,
        message: `O viajante ${traveler.fullName} não possui inscrição ativa nesta viagem.`,
      };
    }

    // Update boarding to 'embarcou'
    const now = new Date().toISOString();
    setRegistrations(prev =>
      prev.map(r =>
        r.id === reg.id
          ? {
              ...r,
              boardingStatus: 'embarcou',
              boardingTime: now,
              boardingSelfChecked: true,
            }
          : r
      )
    );

    // If there is an active boarding session for this trip, record in that session as well
    const activeSession = trip.boardingSessions?.find(s => s.isActive);
    let sessionTitle: string | undefined = undefined;

    if (activeSession) {
      sessionTitle = activeSession.title;
      setTrips(prev =>
        prev.map(t => {
          if (t.id === trip.id) {
            const sessions = (t.boardingSessions || []).map(s => {
              if (s.id === activeSession.id) {
                return {
                  ...s,
                  records: {
                    ...s.records,
                    [reg.id]: {
                      status: 'embarcou' as BoardingStatus,
                      confirmedAt: now,
                      selfChecked: true,
                    },
                  },
                };
              }
              return s;
            });
            return { ...t, boardingSessions: sessions };
          }
          return t;
        })
      );
    }

    logAction(
      'Auto Check-in do Passageiro',
      'registration',
      reg.id,
      `Passageiro ${traveler.fullName} confirmou presença e embarque com CPF (${now})${sessionTitle ? ` na conferência "${sessionTitle}"` : ''}.`
    );

    return {
      success: true,
      message: sessionTitle
        ? `Presença confirmada para a conferência "${sessionTitle}"! Bem-vindo(a) ao transporte, ${traveler.fullName}!`
        : `Presença confirmada com sucesso! Bem-vindo(a) a bordo, ${traveler.fullName}!`,
      sessionTitle,
      registration: { ...reg, boardingStatus: 'embarcou', boardingTime: now, boardingSelfChecked: true },
      traveler,
    };
  };

  // ON-DEMAND TRANSPORT BOARDING SESSIONS (CONFERÊNCIAS DO DIA A DIA)
  const createBoardingSession = (
    tripId: string,
    data: { title: string; transportType?: string; location?: string; scheduledTime?: string; setAsActive?: boolean }
  ): BoardingSession => {
    const newSessionId = generateId();
    const now = new Date().toISOString();

    // Prepare initial records for all confirmed & pending registrations in this trip
    const initialRecords: Record<string, BoardingSessionRecord> = {};
    const tripRegs = registrations.filter(
      r => r.tripId === tripId && (r.status === 'confirmed' || r.status === 'pending')
    );
    tripRegs.forEach(r => {
      initialRecords[r.id] = {
        status: 'aguardando',
        selfChecked: false,
      };
    });

    const isNewActive = data.setAsActive !== false;

    const newSession: BoardingSession = {
      id: newSessionId,
      tripId,
      title: data.title.trim(),
      transportType: data.transportType?.trim() || 'Ônibus Executivo',
      location: data.location?.trim() || undefined,
      scheduledTime: data.scheduledTime?.trim() || undefined,
      isActive: isNewActive,
      createdAt: now,
      records: initialRecords,
    };

    setTrips(prev =>
      prev.map(t => {
        if (t.id === tripId) {
          const existing = (t.boardingSessions || []).map(s => ({
            ...s,
            isActive: isNewActive ? false : s.isActive,
          }));
          return {
            ...t,
            boardingSessions: [newSession, ...existing],
          };
        }
        return t;
      })
    );

    // If new session is active, reset current registrations' boarding status to 'aguardando' for this new round
    if (isNewActive) {
      setRegistrations(prev =>
        prev.map(r => {
          if (r.tripId === tripId && (r.status === 'confirmed' || r.status === 'pending')) {
            return {
              ...r,
              boardingStatus: 'aguardando',
              boardingTime: undefined,
              boardingSelfChecked: false,
            };
          }
          return r;
        })
      );
    }

    logAction(
      'Nova Conferência de Embarque',
      'trip',
      tripId,
      `Chamada de embarque criada: "${newSession.title}" (${newSession.transportType}).`
    );

    return newSession;
  };

  const setActiveBoardingSession = (tripId: string, sessionId: string) => {
    setTrips(prev =>
      prev.map(t => {
        if (t.id === tripId) {
          const sessions = (t.boardingSessions || []).map(s => ({
            ...s,
            isActive: s.id === sessionId,
          }));
          return { ...t, boardingSessions: sessions };
        }
        return t;
      })
    );

    // Sync registrations with the activated session's records
    const targetTrip = trips.find(t => t.id === tripId);
    const targetSession = targetTrip?.boardingSessions?.find(s => s.id === sessionId);
    if (targetSession) {
      setRegistrations(prev =>
        prev.map(r => {
          if (r.tripId === tripId) {
            const rec = targetSession.records[r.id];
            if (rec) {
              return {
                ...r,
                boardingStatus: rec.status,
                boardingTime: rec.confirmedAt,
                boardingSelfChecked: rec.selfChecked,
              };
            }
          }
          return r;
        })
      );
    }

    logAction('Conferência Ativada', 'trip', tripId, `Sessão de embarque ativada.`);
  };

  const closeBoardingSession = (tripId: string, sessionId: string) => {
    const now = new Date().toISOString();
    setTrips(prev =>
      prev.map(t => {
        if (t.id === tripId) {
          const sessions = (t.boardingSessions || []).map(s =>
            s.id === sessionId
              ? { ...s, isActive: false, closedAt: now }
              : s
          );
          return { ...t, boardingSessions: sessions };
        }
        return t;
      })
    );
    logAction('Conferência Finalizada', 'trip', tripId, `Conferência de embarque encerrada.`);
  };

  const deleteBoardingSession = (tripId: string, sessionId: string) => {
    const targetTrip = trips.find(t => t.id === tripId);
    const targetSession = targetTrip?.boardingSessions?.find(s => s.id === sessionId);
    setTrips(prev =>
      prev.map(t => {
        if (t.id === tripId) {
          const sessions = (t.boardingSessions || []).filter(s => s.id !== sessionId);
          return { ...t, boardingSessions: sessions };
        }
        return t;
      })
    );
    logAction(
      'Exclusão de Conferência',
      'trip',
      tripId,
      `Conferência "${targetSession?.title || sessionId}" removida da viagem "${targetTrip?.name || tripId}".`
    );
  };

  const updateSessionPassengerStatus = (
    tripId: string,
    sessionId: string,
    registrationId: string,
    status: BoardingStatus,
    selfChecked?: boolean
  ) => {
    const now = new Date().toISOString();
    setTrips(prev =>
      prev.map(t => {
        if (t.id === tripId) {
          const sessions = (t.boardingSessions || []).map(s => {
            if (s.id === sessionId) {
              const currentRecord = s.records[registrationId] || { status: 'aguardando', selfChecked: false };
              return {
                ...s,
                records: {
                  ...s.records,
                  [registrationId]: {
                    ...currentRecord,
                    status,
                    confirmedAt: status === 'embarcou' ? now : undefined,
                    selfChecked: selfChecked ?? currentRecord.selfChecked,
                  },
                },
              };
            }
            return s;
          });
          return { ...t, boardingSessions: sessions };
        }
        return t;
      })
    );

    // If session is currently active, keep registration status synchronized
    const targetTrip = trips.find(t => t.id === tripId);
    const session = targetTrip?.boardingSessions?.find(s => s.id === sessionId);
    if (session?.isActive) {
      updateBoardingStatus(registrationId, status, { selfChecked });
    } else if (!selfChecked) {
      const reg = registrations.find(r => r.id === registrationId);
      const traveler = travelers.find(t => t.id === reg?.travelerId);
      logAction(
        'Atualização de Embarque',
        'registration',
        registrationId,
        `Passageiro ${traveler?.fullName || registrationId} marcado como "${status}" na conferência "${session?.title || sessionId}".`
      );
    }
  };

  // TRIP PREPARATION CHECKLIST
  const toggleChecklistItem = (tripId: string, itemId: string, isCompleted: boolean) => {
    const targetTrip = trips.find(t => t.id === tripId);
    const targetItem = targetTrip?.checklist?.find(i => i.id === itemId);
    setTrips(prev =>
      prev.map(t => {
        if (t.id === tripId) {
          const checklist = (t.checklist || []).map(item =>
            item.id === itemId
              ? {
                  ...item,
                  isCompleted,
                  completedAt: isCompleted ? new Date().toISOString() : undefined,
                }
              : item
          );
          return { ...t, checklist };
        }
        return t;
      })
    );
    logAction(
      'Checklist da Viagem',
      'trip',
      tripId,
      `Item "${targetItem?.title || itemId}" marcado como ${isCompleted ? 'concluído' : 'pendente'} em "${targetTrip?.name || tripId}".`
    );
  };

  const addChecklistItem = (tripId: string, item: Omit<TripChecklistItem, 'id'>) => {
    const newItem: TripChecklistItem = {
      ...item,
      id: generateId(),
    };
    setTrips(prev =>
      prev.map(t => {
        if (t.id === tripId) {
          return {
            ...t,
            checklist: [...(t.checklist || []), newItem],
          };
        }
        return t;
      })
    );
    logAction('Checklist da Viagem', 'trip', tripId, `Item "${item.title}" adicionado ao checklist.`);
  };

  const deleteChecklistItem = (tripId: string, itemId: string) => {
    const targetTrip = trips.find(t => t.id === tripId);
    const targetItem = targetTrip?.checklist?.find(i => i.id === itemId);
    setTrips(prev =>
      prev.map(t => {
        if (t.id === tripId) {
          return {
            ...t,
            checklist: (t.checklist || []).filter(i => i.id !== itemId),
          };
        }
        return t;
      })
    );
    logAction(
      'Exclusão de Checklist',
      'trip',
      tripId,
      `Item "${targetItem?.title || itemId}" removido do checklist da viagem.`
    );
  };

  // TRIP NOTICES & ANNOUNCEMENTS
  const addNotice = (tripId: string, notice: Omit<TripNotice, 'id' | 'publishedAt'>) => {
    const targetTrip = trips.find(t => t.id === tripId);
    const newNotice: TripNotice = {
      ...notice,
      id: generateId(),
      publishedAt: new Date().toISOString(),
    };
    setTrips(prev =>
      prev.map(t => {
        if (t.id === tripId) {
          return {
            ...t,
            notices: [newNotice, ...(t.notices || [])],
          };
        }
        return t;
      })
    );
    logAction(
      'Aviso Publicado',
      'trip',
      tripId,
      `Aviso "${notice.title}" (${notice.priority}) publicado em "${targetTrip?.name || tripId}".`
    );
  };

  const deleteNotice = (tripId: string, noticeId: string) => {
    const targetTrip = trips.find(t => t.id === tripId);
    const targetNotice = targetTrip?.notices?.find(n => n.id === noticeId);
    setTrips(prev =>
      prev.map(t => {
        if (t.id === tripId) {
          return {
            ...t,
            notices: (t.notices || []).filter(n => n.id !== noticeId),
          };
        }
        return t;
      })
    );
    logAction(
      'Exclusão de Aviso',
      'trip',
      tripId,
      `Aviso "${targetNotice?.title || noticeId}" removido da viagem "${targetTrip?.name || tripId}".`
    );
  };

  // COMPANION GROUPS & ACCOMMODATIONS
  const addCompanionGroup = (tripId: string, group: Omit<TripCompanionGroup, 'id' | 'createdAt'>) => {
    const newGroup: TripCompanionGroup = {
      ...group,
      id: generateId(),
      createdAt: new Date().toISOString(),
    };
    setTrips(prev =>
      prev.map(t => {
        if (t.id === tripId) {
          return {
            ...t,
            groups: [...(t.groups || []), newGroup],
          };
        }
        return t;
      })
    );
    logAction('Grupo Criado', 'trip', tripId, `Grupo "${group.name}" criado.`);
  };

  const deleteCompanionGroup = (tripId: string, groupId: string) => {
    const targetTrip = trips.find(t => t.id === tripId);
    const targetGroup = targetTrip?.groups?.find(g => g.id === groupId);
    setTrips(prev =>
      prev.map(t => {
        if (t.id === tripId) {
          return {
            ...t,
            groups: (t.groups || []).filter(g => g.id !== groupId),
          };
        }
        return t;
      })
    );
    setRegistrations(prev =>
      prev.map(r => (r.groupId === groupId ? { ...r, groupId: undefined } : r))
    );
    logAction(
      'Exclusão de Grupo',
      'trip',
      tripId,
      `Grupo "${targetGroup?.name || groupId}" removido da viagem.`
    );
  };

  const assignTravelerToGroup = (
    registrationId: string,
    groupId?: string,
    seatNumber?: string,
    roomType?: string
  ) => {
    const reg = registrations.find(r => r.id === registrationId);
    const traveler = travelers.find(t => t.id === reg?.travelerId);
    setRegistrations(prev =>
      prev.map(r => {
        if (r.id === registrationId) {
          return {
            ...r,
            groupId: groupId !== undefined ? groupId : r.groupId,
            seatNumber: seatNumber !== undefined ? seatNumber : r.seatNumber,
            roomType: roomType !== undefined ? roomType : r.roomType,
          };
        }
        return r;
      })
    );
    logAction(
      'Alocação em Grupo/Quarto',
      'registration',
      registrationId,
      `Passageiro "${traveler?.fullName || registrationId}" atualizado em grupo/quarto.`
    );
  };

  // PAYMENTS & FINANCIAL
  const recordPayment = (paymentData: {
    registrationId: string;
    amount: number;
    paymentDate: string;
    dueDate?: string;
    paymentMethod: PaymentMethod;
    notes?: string;
    receiptName?: string;
    receiptUrl?: string;
  }): { success: boolean; paymentId?: string } => {
    const reg = registrations.find(r => r.id === paymentData.registrationId);
    if (!reg) return { success: false };

    const payId = generateId();
    const newPayment: RegistrationPayment = {
      id: payId,
      registrationId: reg.id,
      tripId: reg.tripId,
      travelerId: reg.travelerId,
      amount: paymentData.amount,
      paymentDate: paymentData.paymentDate,
      dueDate: paymentData.dueDate,
      paymentMethod: paymentData.paymentMethod,
      notes: paymentData.notes,
      receiptName: paymentData.receiptName,
      receiptUrl: paymentData.receiptUrl,
      refunded: false,
      createdAt: new Date().toISOString(),
    };

    // Calculate updated financial status for the registration
    const existingPayments = payments.filter(p => p.registrationId === reg.id && !p.refunded);
    const newTotalPaid = existingPayments.reduce((acc, p) => acc + p.amount, 0) + paymentData.amount;

    let updatedFinancialStatus: FinancialStatus = 'unpaid';
    if (newTotalPaid >= reg.effectiveDue && reg.effectiveDue > 0) {
      updatedFinancialStatus = 'paid';
    } else if (newTotalPaid > 0) {
      updatedFinancialStatus = 'partial';
    }

    setPayments(prev => [newPayment, ...prev]);
    setRegistrations(prev =>
      prev.map(r => (r.id === reg.id ? { ...r, financialStatus: updatedFinancialStatus } : r))
    );

    logAction(
      'Registro de Pagamento',
      'payment',
      payId,
      `Pagamento de R$ ${paymentData.amount.toFixed(2)} registrado via ${paymentData.paymentMethod}.`
    );

    return { success: true, paymentId: payId };
  };

  const refundPayment = (paymentId: string, reason: string) => {
    const payment = payments.find(p => p.id === paymentId);
    if (!payment) return;

    setPayments(prev =>
      prev.map(p => {
        if (p.id === paymentId) {
          return {
            ...p,
            refunded: true,
            refundReason: reason,
          };
        }
        return p;
      })
    );

    // Recompute registration financial status
    const remainingPayments = payments.filter(
      p => p.registrationId === payment.registrationId && p.id !== paymentId && !p.refunded
    );
    const totalPaid = remainingPayments.reduce((acc, p) => acc + p.amount, 0);

    const reg = registrations.find(r => r.id === payment.registrationId);
    if (reg) {
      let updatedStatus: FinancialStatus = 'unpaid';
      if (totalPaid >= reg.effectiveDue && reg.effectiveDue > 0) {
        updatedStatus = 'paid';
      } else if (totalPaid > 0) {
        updatedStatus = 'partial';
      }

      setRegistrations(prev =>
        prev.map(r => (r.id === reg.id ? { ...r, financialStatus: updatedStatus } : r))
      );
    }

    logAction(
      'Estorno de Pagamento',
      'payment',
      paymentId,
      `Estorno de R$ ${payment.amount.toFixed(2)} realizado. Motivo: ${reason}`
    );
  };

  // EXPENSES
  const createExpense = (expenseData: Omit<Expense, 'id' | 'createdAt'>): Expense => {
    const id = generateId();
    const newExpense: Expense = {
      ...expenseData,
      id,
      createdAt: new Date().toISOString(),
    };
    setExpenses(prev => [newExpense, ...prev]);
    logAction('Cadastro de Despesa', 'expense', id, `Despesa "${newExpense.description}" no valor de R$ ${newExpense.amount.toFixed(2)} lançada.`);
    return newExpense;
  };

  const updateExpense = (id: string, expenseData: Partial<Expense>) => {
    const existing = expenses.find(e => e.id === id);
    setExpenses(prev =>
      prev.map(e => (e.id === id ? { ...e, ...expenseData } : e))
    );
    logAction(
      'Edição de Despesa',
      'expense',
      id,
      `Despesa "${expenseData.description || existing?.description || id}" atualizada.`
    );
  };

  const deleteExpense = (id: string) => {
    const exp = expenses.find(e => e.id === id);
    setExpenses(prev => prev.filter(e => e.id !== id));
    logAction('Exclusão de Despesa', 'expense', id, `Despesa "${exp?.description || id}" removida.`);
  };

  // PARTNERS
  const createPartner = (partnerData: Omit<Partner, 'id' | 'createdAt'>): Partner => {
    const id = generateId();
    const newPartner: Partner = {
      ...partnerData,
      id,
      createdAt: new Date().toISOString(),
    };
    setPartners(prev => [newPartner, ...prev]);
    logAction('Cadastro de Parceiro', 'partner', id, `Parceiro "${newPartner.name}" cadastrado.`);
    return newPartner;
  };

  const updatePartner = (id: string, partnerData: Partial<Partner>) => {
    const existing = partners.find(p => p.id === id);
    setPartners(prev =>
      prev.map(p => (p.id === id ? { ...p, ...partnerData } : p))
    );
    logAction(
      'Edição de Parceiro',
      'partner',
      id,
      `Parceiro "${partnerData.name || existing?.name || id}" atualizado.`
    );
  };

  const deletePartner = (id: string): { success: boolean; message?: string } => {
    const isUsed = expenses.some(e => e.partnerId === id);
    if (isUsed) {
      return {
        success: false,
        message: 'Este parceiro possui despesas vinculadas e não pode ser excluído diretamente.',
      };
    }
    const partner = partners.find(p => p.id === id);
    setPartners(prev => prev.filter(p => p.id !== id));
    logAction('Exclusão de Parceiro', 'partner', id, `Parceiro "${partner?.name || id}" removido.`);
    return { success: true };
  };

  // PRODUCTS
  const createProduct = (productData: Omit<Product, 'id' | 'createdAt'>): Product => {
    const id = generateId();
    const newProduct: Product = {
      ...productData,
      id,
      createdAt: new Date().toISOString(),
    };
    setProducts(prev => [newProduct, ...prev]);
    logAction('Cadastro de Produto', 'product', id, `Produto "${newProduct.name}" cadastrado com estoque ${newProduct.stock}.`);
    return newProduct;
  };

  const updateProduct = (id: string, productData: Partial<Product>) => {
    const existing = products.find(p => p.id === id);
    setProducts(prev =>
      prev.map(p => (p.id === id ? { ...p, ...productData } : p))
    );
    logAction(
      'Edição de Produto',
      'product',
      id,
      `Produto "${productData.name || existing?.name || id}" atualizado.`
    );
  };

  const deleteProduct = (id: string) => {
    const prod = products.find(p => p.id === id);
    setProducts(prev => prev.filter(p => p.id !== id));
    logAction('Exclusão de Produto', 'product', id, `Produto "${prod?.name || id}" excluído.`);
  };

  const adjustStock = (id: string, delta: number) => {
    setProducts(prev =>
      prev.map(p => {
        if (p.id === id) {
          const newStock = Math.max(0, p.stock + delta);
          return { ...p, stock: newStock };
        }
        return p;
      })
    );
  };

  const resetProductsToInitial = () => {
    setProducts([]);
    logAction('Limpeza de Catálogo', 'product', 'all', 'Catálogo de produtos limpo.');
  };

  const buyProduct = (
    productId: string,
    cpf: string,
    quantity: number = 1,
    deliveryOption?: string
  ): { success: boolean; whatsappUrl: string; message: string } => {
    const prod = products.find(p => p.id === productId);
    if (!prod) {
      return { success: false, whatsappUrl: '', message: 'Produto não encontrado.' };
    }
    if (prod.stock < quantity) {
      return { success: false, whatsappUrl: '', message: `Estoque insuficiente! Restam apenas ${prod.stock} unidade(s) disponíveis.` };
    }

    // Decrement stock immediately
    adjustStock(productId, -quantity);

    // Look up traveler by CPF if registered
    const cleanCpf = cpf.replace(/\D/g, '');
    const traveler = travelers.find(t => t.cpf.replace(/\D/g, '') === cleanCpf);
    const travelerName = traveler?.fullName || 'Cliente da Agência';
    const totalAmount = prod.price * quantity;

    const formattedCpf = cleanCpf.length === 11
      ? cleanCpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
      : cpf;

    const messageLines = [
      `Olá ${settings.agencyName || 'Raon System'}! Gostaria de comprar o produto da agência:`,
      ``,
      `🛍️ *Produto:* ${prod.name}`,
      `🔢 *Quantidade:* ${quantity} unidade(s)`,
      `💰 *Valor Unitário:* ${formatBRL(prod.price)}`,
      `💵 *Valor Total:* ${formatBRL(totalAmount)}`,
      `👤 *Cliente:* ${travelerName}`,
      `📄 *CPF:* ${formattedCpf}`,
      deliveryOption ? `📍 *Entrega:* ${deliveryOption}` : `📍 *Entrega:* Durante o embarque / na viagem`,
      ``,
      `Por favor, me envie a chave PIX ou dados de pagamento para finalizar o pedido. Obrigado!`,
    ];

    const message = messageLines.join('\n');
    const whatsappUrl = buildWhatsAppLink(settings.whatsapp, message);

    logAction(
      'Venda de Produto',
      'product',
      productId,
      `Pedido de ${quantity}x "${prod.name}" gerado para CPF ${formattedCpf} (${formatBRL(totalAmount)}). WhatsApp acionado.`
    );

    return {
      success: true,
      whatsappUrl,
      message: `Pedido confirmado! Redirecionando para o WhatsApp da agência...`,
    };
  };

  // SETTINGS & BACKUPS
  const updateSettings = (newSettings: Partial<AgencySettings>) => {
    setSettings(prev => ({ ...prev, ...newSettings }));
    if (newSettings.agencyName || newSettings.cnpj || newSettings.city || newSettings.state) {
      setAgencies(prev =>
        prev.map(a =>
          a.id === activeWorkspaceId
            ? {
                ...a,
                agencyName: newSettings.agencyName ?? a.agencyName,
                documentType: newSettings.documentType ?? a.documentType,
                documentNumber: newSettings.cnpj ?? a.documentNumber,
                contactEmail: newSettings.email ?? a.contactEmail,
                contactPhone: newSettings.whatsapp ?? newSettings.phone ?? a.contactPhone,
                city: newSettings.city ?? a.city,
                state: newSettings.state ?? a.state,
                address: newSettings.address ?? a.address,
                addressNumber: newSettings.addressNumber ?? a.addressNumber,
                logoUrl: newSettings.logoUrl ?? a.logoUrl,
              }
            : a
        )
      );
    }
    logAction('Atualização de Configurações', 'setting', 'main', 'Configurações da agência atualizadas.');
  };

  const resetAllData = () => {
    if (!activeWorkspaceId) return;
    const ag = agencies.find(a => a.id === activeWorkspaceId);
    setWorkspacesByAgencyId(prev => ({
      ...prev,
      [activeWorkspaceId]: createEmptyWorkspace(ag),
    }));
    logAction('Restauração de Fábrica', 'setting', 'main', 'Dados da agência atual limpos.');
  };

  const exportDatabaseJson = (): string => {
    const backup = {
      agency: settings.agencyName || 'Raon System',
      agencyId: activeWorkspaceId,
      exportDate: new Date().toISOString(),
      trips,
      travelers,
      registrations,
      payments,
      expenses,
      partners,
      products,
      coordinators,
      settings,
      auditLogs,
    };
    return JSON.stringify(backup, null, 2);
  };

  const importDatabaseJson = (json: string): { success: boolean; message: string } => {
    try {
      const data = JSON.parse(json);
      if (!data.trips || !data.travelers || !data.registrations) {
        return { success: false, message: 'Arquivo JSON inválido. Estrutura não compatível com o Raon System.' };
      }
      setTrips(data.trips);
      setTravelers(data.travelers);
      setRegistrations(data.registrations);
      if (data.payments) setPayments(data.payments);
      if (data.expenses) setExpenses(data.expenses);
      if (data.partners) setPartners(data.partners);
      if (data.products) setProducts(data.products);
      if (data.coordinators) setCoordinators(data.coordinators);
      if (data.settings) setSettings(data.settings);
      if (data.auditLogs) setAuditLogs(data.auditLogs);

      logAction('Restauração de Backup', 'setting', 'main', 'Backup completo de dados restaurado com sucesso.');
      return { success: true, message: 'Dados restaurados com sucesso!' };
    } catch (e: any) {
      return { success: false, message: `Erro ao importar arquivo: ${e?.message}` };
    }
  };

  return (
    <AppContext.Provider
      value={{
        activeMenu,
        setActiveMenu,
        selectedTripId,
        setSelectedTripId,
        publicTripSlug,
        setPublicTripSlug,
        publicCheckinSlug,
        setPublicCheckinSlug,
        currentUser,
        isLoggedIn,
        isRaonAdmin,
        canAccessFinancial,
        authScreen,
        setAuthScreen,
        currentAgency,
        needsAgencyOnboarding,
        agencies,
        viewingAgencyId,
        selectAgencyForAdmin,
        saasFilterPreset,
        setSaasFilterPreset,
        openSaasClientsWithFilter,
        getAgencyStats,
        planCapabilities,
        saasNotifications,
        unreadNotificationsCount,
        mpSyncedPayments,
        isSyncingMpPayments,
        mpSyncError,
        lastMpSyncAt,
        syncMercadoPagoPayments,
        refreshSaasAdminFeed,
        markSaasNotificationsRead,
        saasConfig,
        updateSaasConfig,
        hasRaonAdminPassword: serverHasRaonAdminPwd || !!raonAdminPasswordHash,
        setupRaonAdminPassword,
        resetPasswordByEmail,
        registerSaaSAgency,
        completeAgencyOnboarding,
        updateAgencySubscriptionStatus,
        grantAgencyGraceDays,
        updateAgencyAccountByAdmin,
        deleteAgencyAccount,
        login,
        logout,
        coordinators,
        createCoordinator,
        updateCoordinator,
        deleteCoordinator,
        trips,
        travelers,
        registrations,
        payments,
        expenses,
        partners,
        auditLogs,
        settings,
        supabaseStatus,
        checkSupabase,
        createTrip,
        updateTrip,
        duplicateTrip,
        deleteTrip,
        updateBoardingStatus,
        selfPassengerCheckin,
        createBoardingSession,
        setActiveBoardingSession,
        closeBoardingSession,
        deleteBoardingSession,
        updateSessionPassengerStatus,
        toggleChecklistItem,
        addChecklistItem,
        deleteChecklistItem,
        addNotice,
        deleteNotice,
        addCompanionGroup,
        deleteCompanionGroup,
        assignTravelerToGroup,
        createTraveler,
        updateTraveler,
        deleteTraveler,
        registerTravelerToTrip,
        updateRegistrationStatus,
        assignSeatToRegistration,
        deleteRegistration,
        recordPayment,
        refundPayment,
        createExpense,
        updateExpense,
        deleteExpense,
        createPartner,
        updatePartner,
        deletePartner,
        products,
        createProduct,
        updateProduct,
        deleteProduct,
        adjustStock,
        resetProductsToInitial,
        buyProduct,
        updateSettings,
        resetAllData,
        exportDatabaseJson,
        importDatabaseJson,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};

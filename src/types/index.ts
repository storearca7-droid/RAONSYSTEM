export type TripCategory =
  | 'Excursão'
  | 'Passeio'
  | 'Praia'
  | 'Cultural'
  | 'Religioso'
  | 'Corporativo'
  | 'Internacional'
  | 'Nacional'
  | 'Aventura'
  | 'Outro';

export type TripStatus = 'rascunho' | 'publicada' | 'encerrada' | 'cancelada';

export type BoardingStatus = 'aguardando' | 'embarcou' | 'faltou';

export type RegistrationStatus =
  | 'pending'    // Aguardando aprovação
  | 'confirmed'  // Confirmada (ocupa vaga)
  | 'waitlist'   // Lista de espera (não ocupa vaga)
  | 'cancelled'; // Cancelada

export type FinancialStatus =
  | 'unpaid'     // Não pago
  | 'partial'    // Parcialmente pago
  | 'paid'       // Totalmente pago
  | 'overdue';   // Atrasado

export type PaymentMethod =
  | 'Pix'
  | 'Dinheiro'
  | 'Cartão de Crédito'
  | 'Cartão de Débito'
  | 'Transferência Bancária'
  | 'Boleto'
  | 'Negociar com Operador'
  | 'Outro';

export type ExpenseCategory =
  | 'Transporte'
  | 'Hospedagem'
  | 'Hotel'
  | 'Alimentação'
  | 'Marketing'
  | 'Taxas'
  | 'Guias'
  | 'Passeios'
  | 'Seguro'
  | 'Outras';

export type PartnerCategory =
  | 'Transportadora'
  | 'Hotel / Pousada'
  | 'Guia de Turismo'
  | 'Restaurante'
  | 'Agência Parceira'
  | 'Empresa de Passeios'
  | 'Seguradora'
  | 'Outro';

export interface TripActivity {
  id: string;
  time: string; // "08:30"
  title: string;
  description: string;
  location?: string;
  notes?: string;
  order: number;
}

export interface ItineraryDay {
  id: string;
  dayNumber: number; // 1, 2, 3...
  date?: string; // "2026-11-15"
  title: string; // "Chegada e Check-in"
  description?: string;
  activities: TripActivity[];
}

export interface TripNotice {
  id: string;
  tripId: string;
  title: string;
  message: string;
  priority: 'normal' | 'alto' | 'urgente' | 'informativo' | 'importante';
  publishedAt: string;
  isActive: boolean;
}

export interface TripChecklistItem {
  id: string;
  tripId: string;
  title: string;
  category: 'transporte' | 'hospedagem' | 'passageiros' | 'documentos' | 'brindes' | 'financeiro' | 'roteiro' | 'outro';
  isCompleted: boolean;
  completedAt?: string;
  notes?: string;
}

export interface TripCompanionGroup {
  id: string;
  tripId: string;
  name: string; // Ex: "Família Albuquerque", "Casal Bruno & Carla"
  type: 'familia' | 'casal' | 'amigos' | 'outro';
  roomNotes?: string; // Ex: "Quarto Casal com Vista"
  notes?: string;
  createdAt: string;
}

export interface BoardingSessionRecord {
  status: BoardingStatus; // 'aguardando' | 'embarcou' | 'faltou'
  confirmedAt?: string;
  selfChecked: boolean; // Se o passageiro confirmou pelo link com CPF
  notes?: string;
}

export interface BoardingSession {
  id: string;
  tripId: string;
  title: string; // Ex: "Saída de Maceió", "Retorno do Catamarã às 14h", "Entrando no Ônibus após Almoço"
  transportType: string; // Ex: "Ônibus Leito", "Catamarã", "Van 01", "Geral"
  location?: string; // Ex: "Posto Tigre", "Píer de Embarque", "Estacionamento Restaurante"
  scheduledTime?: string; // "14:00"
  isActive: boolean; // Se esta conferência está aberta agora para os viajantes darem OK
  createdAt: string;
  closedAt?: string;
  records: Record<string, BoardingSessionRecord>;
}

export type BusLayoutType = '2x2' | '2x1' | 'van' | 'double_deck';

export interface BusConfig {
  enabled: boolean; // Mapa de poltronas ativo
  allowClientSelection: boolean; // Cliente pode escolher poltrona na compra pelo link público
  totalSeats: number; // Quantidade de poltronas no ônibus/van (ex: 40, 44, 64 no Double Deck, 15 na van)
  layout: BusLayoutType; // Disposição das fileiras ('2x2' padrão, '2x1' leito cama, 'van', 'double_deck' 2 andares)
  blockedSeats: string[]; // Poltronas bloqueadas pelo administrador (ex: ['01', '02'])
}

export interface Trip {
  id: string;
  slug: string;
  name: string;
  destination: string;
  category: TripCategory;
  description: string;
  imageUrl: string;
  departureDate: string; // "YYYY-MM-DD"
  returnDate: string; // "YYYY-MM-DD"
  departureTime: string; // "06:00"
  departureLocation: string; // "Praça Central de Embarque"
  arrivalLocation: string; // "Hotel / Pousada Destino"
  capacity: number; // Vagas totais
  responsible: string; // "Raon admin / Equipe"
  pricePerPerson: number; // BRL
  notes?: string;
  status: TripStatus;
  inclusions: string[];
  exclusions: string[];
  itinerary: ItineraryDay[];
  transportType?: string; // Ex: "Ônibus Leito Turismo", "Aéreo (Voo G3 1542)", "Van Executiva"
  flightNumber?: string; // Ex: "G3 1542 / Voo Direto", "LA 3420"
  gatheringTime?: string; // Horário de apresentação/concentração (ex: "05:30")
  returnTime?: string; // Horário de saída de retorno (ex: "14:00")
  returnArrivalLocation?: string; // Local de chegada do retorno
  busConfig?: BusConfig; // Controle de poltronas quando a viagem for de ônibus
  notices?: TripNotice[];
  checklist?: TripChecklistItem[];
  groups?: TripCompanionGroup[];
  boardingSessions?: BoardingSession[];
  createdAt: string;
  updatedAt: string;
}

export interface Traveler {
  id: string;
  fullName: string;
  cpf: string;
  rg: string;
  birthDate: string; // "YYYY-MM-DD"
  phone: string; // WhatsApp
  email: string;
  city: string;
  state: string;
  address?: string;
  addressNumber?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  notes?: string;
  photoUrl?: string;
  documentUrl?: string;
  documentName?: string;
  documentType?: string; // "image/jpeg", "application/pdf"
  createdAt: string;
}

export interface TripRegistration {
  id: string;
  tripId: string;
  travelerId: string;
  status: RegistrationStatus;
  financialStatus: FinancialStatus;
  contractedAmount: number; // Valor acordado
  discount: number; // Desconto em R$
  effectiveDue: number; // contractedAmount - discount
  paymentMethod?: PaymentMethod;
  notes?: string;
  registeredAt: string;
  approvedAt?: string;
  cancellationReason?: string;
  // Boarding and Logistics fields
  boardingStatus?: BoardingStatus; // 'aguardando' | 'embarcou' | 'faltou'
  boardingTime?: string; // Timestamp de embarque
  boardingSelfChecked?: boolean; // Confirmado pelo próprio passageiro via link com CPF
  seatNumber?: string; // Ex: "04", "12B"
  groupId?: string; // ID do grupo/família
  roomType?: string; // Ex: "Casal", "Duplo Solteiro", "Triplo"
}

export interface RegistrationPayment {
  id: string;
  registrationId: string;
  tripId: string;
  travelerId: string;
  amount: number;
  paymentDate: string; // "YYYY-MM-DD"
  dueDate?: string; // "YYYY-MM-DD"
  paymentMethod: PaymentMethod;
  notes?: string;
  receiptName?: string;
  receiptUrl?: string;
  refunded: boolean;
  refundReason?: string;
  createdAt: string;
}

export interface Expense {
  id: string;
  tripId: string;
  description: string;
  category: ExpenseCategory;
  partnerId?: string;
  amount: number;
  date: string; // "YYYY-MM-DD"
  dueDate?: string;
  isPaid: boolean;
  paymentMethod?: PaymentMethod;
  notes?: string;
  receiptName?: string;
  receiptUrl?: string;
  createdAt: string;
}

export interface Partner {
  id: string;
  name: string;
  category: PartnerCategory;
  responsibleName: string;
  phone: string;
  whatsapp: string;
  email: string;
  city: string;
  state: string;
  address?: string;
  notes?: string;
  createdAt: string;
}

export interface TripPartnerService {
  id: string;
  tripId: string;
  partnerId: string;
  serviceDescription: string;
  agreedAmount: number;
  status: 'contratado' | 'em_negociacao' | 'concluido' | 'cancelado';
  notes?: string;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  action: string;
  entityType:
    | 'trip'
    | 'traveler'
    | 'registration'
    | 'payment'
    | 'expense'
    | 'partner'
    | 'setting'
    | 'product'
    | 'coordinator'
    | 'agency';
  entityId: string;
  details: string;
  user: string;
  userCpf?: string;
  userRole?: UserRole;
}

export interface Coordinator {
  id: string;
  fullName: string;
  cpf: string;
  phone?: string;
  email?: string;
  city?: string;
  state?: string;
  address?: string;
  addressNumber?: string;
  notes?: string;
  photoUrl?: string;
  isActive: boolean;
  createdAt: string;
  createdBy?: string;
}

export interface AgencySettings {
  agencyName: string;
  documentType?: 'CNPJ' | 'CPF';
  cnpj: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  addressNumber?: string;
  city: string;
  state: string;
  pixKey: string;
  pixKeyType: 'CPF' | 'CNPJ' | 'Email' | 'Telefone' | 'Aleatória';
  bankName: string;
  bankAgency?: string;
  bankAccount: string;
  logoUrl?: string;
  termsAndConditions?: string;
  pendingReservationExpirationHours: number; // Horas para expirar reserva pendente
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  useSupabase: boolean;
}

export type UserRole = 'raon_admin' | 'agency_admin' | 'operador';

export interface UserProfile {
  id: string;
  name: string;
  email?: string;
  cpf?: string;
  role: UserRole;
  agencyId?: string;
  avatar?: string;
}

export type SubscriptionStatus = 'active' | 'pending_payment' | 'suspended';

export interface SaaSPlan {
  id: string;
  name: string;
  price: number;
  setupFee?: number;
  recurringMonthly?: number;
  periodLabel: string;
  badge?: string;
  description: string;
  features: string[];
  highlight?: boolean;
}

export interface SaaSPlatformConfig {
  configVersion?: number;
  brandName: string;
  supportWhatsapp: string;
  supportEmail: string;
  pixKey: string;
  pixKeyType: 'CPF' | 'CNPJ' | 'Email' | 'Telefone' | 'Aleatória';
  bankInfo: string;
  checkoutHeadline: string;
  checkoutSubheadline: string;
  externalCheckoutUrl?: string;
  autoActivateOnCheckout: boolean;
  plans: SaaSPlan[];
}

export interface AgencyAccount {
  id: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  passwordHash: string;
  agencyName: string;
  documentType: 'CNPJ' | 'CPF';
  documentNumber: string;
  contactEmail: string;
  contactPhone: string;
  city: string;
  state: string;
  address?: string;
  addressNumber?: string;
  logoUrl?: string;
  hasCompletedOnboarding: boolean;
  subscriptionStatus: SubscriptionStatus;
  planId: string;
  planName: string;
  planAmount: number;
  paymentMethod?: PaymentMethod;
  mercadoPagoPaymentId?: string;
  paidAt?: string;
  accessExpiresAt?: string;
  isCourtesyAccess?: boolean;
  graceDaysGranted?: number;
  lastManualGrantAt?: string;
  adminNotes?: string;
  createdAt: string;
  isDemo?: boolean;
}

export interface SaaSNotification {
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
  paymentMethod: PaymentMethod;
  subscriptionStatus: SubscriptionStatus;
  mercadoPagoPaymentId?: string;
  createdAt: string;
  read: boolean;
}

export interface PlanCapabilities {
  planId: string;
  allowPassengerSeatMap: boolean;
  allowStore: boolean;
  allowPartners: boolean;
  allowPublicAccess: boolean;
}

export interface MercadoPagoSyncedPayment {
  id: string;
  status: string;
  statusDetail: string;
  transactionAmount: number;
  paymentMethodId: string;
  paymentTypeId: string;
  paymentMethod: PaymentMethod;
  payerEmail: string;
  payerName: string;
  description: string;
  externalReference: string;
  planId: string;
  planName: string;
  dateCreated: string;
  dateApproved?: string;
}

export interface AgencyWorkspaceData {
  trips: Trip[];
  travelers: Traveler[];
  registrations: TripRegistration[];
  payments: RegistrationPayment[];
  expenses: Expense[];
  partners: Partner[];
  products: Product[];
  coordinators: Coordinator[];
  auditLogs: AuditLog[];
  settings: AgencySettings;
}

export type ProductCategory =
  | 'Vestuário'
  | 'Eletrônicos'
  | 'Acessórios'
  | 'Utilidades'
  | 'Outro';

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  description: string;
  price: number;
  stock: number;
  imageUrl: string;
  badge?: string;
  tripId?: string;
  availableDuringTrip: boolean;
  createdAt: string;
}


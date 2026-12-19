import { AgencyAccount } from '../types';

export interface AgencyAccessInfo {
  isLifetime: boolean;
  hasExplicitExpiry: boolean;
  effectiveExpiresAt: string | null;
  daysRemaining: number | null;
  isExpired: boolean;
  isExpiringSoon: boolean;
  label: string;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function getAgencyAccessInfo(agency: AgencyAccount): AgencyAccessInfo {
  const isLifetimePlan = agency.planId === 'vitalicio_personalizado';

  if (isLifetimePlan && !agency.accessExpiresAt) {
    return {
      isLifetime: true,
      hasExplicitExpiry: false,
      effectiveExpiresAt: null,
      daysRemaining: null,
      isExpired: false,
      isExpiringSoon: false,
      label: 'Vitalício (sem vencimento)',
    };
  }

  let effectiveExpiresAt: string | null = agency.accessExpiresAt || null;
  let hasExplicitExpiry = Boolean(agency.accessExpiresAt);

  // If no explicit expiry yet on an active recurring plan, project 30 days from paidAt/createdAt for display
  if (!effectiveExpiresAt && agency.subscriptionStatus === 'active' && !agency.isDemo) {
    const baseDate = new Date(agency.paidAt || agency.createdAt);
    if (!Number.isNaN(baseDate.getTime())) {
      effectiveExpiresAt = new Date(baseDate.getTime() + 30 * MS_PER_DAY).toISOString();
    }
  }

  if (!effectiveExpiresAt) {
    return {
      isLifetime: agency.isDemo === true,
      hasExplicitExpiry: false,
      effectiveExpiresAt: null,
      daysRemaining: null,
      isExpired: false,
      isExpiringSoon: false,
      label: agency.isDemo ? 'Conta Matriz Raon' : 'Sem vencimento definido',
    };
  }

  const expiryTime = new Date(effectiveExpiresAt).getTime();
  if (Number.isNaN(expiryTime)) {
    return {
      isLifetime: false,
      hasExplicitExpiry: false,
      effectiveExpiresAt: null,
      daysRemaining: null,
      isExpired: false,
      isExpiringSoon: false,
      label: 'Sem vencimento definido',
    };
  }

  // Compare end of calendar day so granting "+7 dias" shows cleanly as 7 full days
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const expiryDay = new Date(expiryTime);
  expiryDay.setHours(0, 0, 0, 0);

  const daysRemaining = Math.round((expiryDay.getTime() - todayStart.getTime()) / MS_PER_DAY);
  const isExpired = daysRemaining < 0;
  const isExpiringSoon = daysRemaining >= 0 && daysRemaining <= 7;

  const formattedDate = new Date(effectiveExpiresAt).toLocaleDateString('pt-BR');
  let label: string;
  if (isExpired) {
    const abs = Math.abs(daysRemaining);
    label = `Vencida há ${abs} ${abs === 1 ? 'dia' : 'dias'} (${formattedDate})`;
  } else if (daysRemaining === 0) {
    label = `Vence hoje (${formattedDate})`;
  } else {
    label = `Vence em ${formattedDate} (${daysRemaining} ${daysRemaining === 1 ? 'dia' : 'dias'})`;
  }

  return {
    isLifetime: false,
    hasExplicitExpiry,
    effectiveExpiresAt,
    daysRemaining,
    isExpired,
    isExpiringSoon,
    label,
  };
}

export function addDaysToExpiry(currentExpiry: string | undefined, daysToAdd: number): string {
  const now = new Date();
  now.setHours(23, 59, 59, 999);
  let base = now;

  if (currentExpiry) {
    const parsed = new Date(currentExpiry);
    if (!Number.isNaN(parsed.getTime()) && parsed.getTime() > now.getTime()) {
      base = parsed;
    }
  }

  const next = new Date(base.getTime() + daysToAdd * MS_PER_DAY);
  next.setHours(23, 59, 59, 999);
  return next.toISOString();
}

export function toDateInputValue(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function fromDateInputValue(dateStr: string): string | undefined {
  if (!dateStr) return undefined;
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(n => Number.isNaN(n))) return undefined;
  const d = new Date(parts[0], parts[1] - 1, parts[2], 23, 59, 59, 999);
  return d.toISOString();
}

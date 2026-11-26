import { Trip, TripRegistration, BusConfig, BusLayoutType } from '../types';

export type SeatStatus = 'available' | 'occupied_confirmed' | 'occupied_pending' | 'blocked';

export interface SeatDetail {
  seatNumber: string;
  status: SeatStatus;
  positionLabel: 'Janela' | 'Corredor' | 'Individual';
  sideLabel: 'Esquerda' | 'Direita';
  deck?: 'upper' | 'lower';
  deckLabel?: string;
  registration?: TripRegistration;
}

export function normalizeSeatNumber(seat?: string | null): string {
  if (!seat) return '';
  const cleaned = seat.trim().toUpperCase();
  // If numeric like "4" -> "04"
  if (/^\d+$/.test(cleaned)) {
    const num = parseInt(cleaned, 10);
    return num < 10 ? `0${num}` : `${num}`;
  }
  return cleaned;
}

export function isDoubleDeckTransportText(transportType?: string): boolean {
  if (!transportType) return false;
  const lower = transportType.toLowerCase();
  return (
    lower.includes('double deck') ||
    lower.includes('double-deck') ||
    lower.includes('doubledeck') ||
    lower.includes('2 andares') ||
    lower.includes('dois andares') ||
    lower.includes('2 pisos') ||
    /\bdd\b/i.test(lower)
  );
}

export function isBusTransportText(transportType?: string): boolean {
  if (!transportType) return false;
  const lower = transportType.toLowerCase();
  return (
    lower.includes('ônibus') ||
    lower.includes('onibus') ||
    lower.includes('leito') ||
    lower.includes('rodoviário') ||
    lower.includes('rodoviario') ||
    lower.includes('executivo') ||
    lower.includes('van') ||
    lower.includes('micro') ||
    isDoubleDeckTransportText(transportType)
  );
}

/**
 * Returns the effective BusConfig for a trip.
 * If trip.busConfig is explicitly defined, respects it.
 * Otherwise infers from transportType (e.g., Ônibus Leito -> enabled by default, Double Deck -> double_deck 64 seats).
 */
export function getEffectiveBusConfig(trip: Trip): BusConfig {
  if (trip.busConfig) {
    const layout = trip.busConfig.layout || '2x2';
    return {
      enabled: trip.busConfig.enabled,
      allowClientSelection: trip.busConfig.allowClientSelection,
      totalSeats: Math.max(1, trip.busConfig.totalSeats || trip.capacity || (layout === 'double_deck' ? 64 : 40)),
      layout,
      blockedSeats: (trip.busConfig.blockedSeats || []).map(s => normalizeSeatNumber(s)),
    };
  }

  const isDoubleDeck = isDoubleDeckTransportText(trip.transportType);
  const inferredBus = isBusTransportText(trip.transportType);
  const isVan = (trip.transportType || '').toLowerCase().includes('van');
  return {
    enabled: inferredBus,
    allowClientSelection: inferredBus,
    totalSeats: Math.max(1, trip.capacity || (isDoubleDeck ? 64 : 40)),
    layout: isDoubleDeck ? 'double_deck' : isVan ? 'van' : '2x2',
    blockedSeats: [],
  };
}

export function generateBusSeatNumbers(totalSeats: number): string[] {
  const count = Math.max(1, Math.min(80, Math.round(totalSeats || 40)));
  return Array.from({ length: count }, (_, idx) => {
    const n = idx + 1;
    return n < 10 ? `0${n}` : `${n}`;
  });
}

export function getSeatPositionMeta(
  seatIndex: number,
  layout: BusLayoutType
): {
  positionLabel: 'Janela' | 'Corredor' | 'Individual';
  sideLabel: 'Esquerda' | 'Direita';
  deck?: 'upper' | 'lower';
  deckLabel?: string;
} {
  if (layout === 'double_deck') {
    // Poltronas 01 a 48 -> 1º Andar (Superior)
    // Poltronas 49 a 64 -> Andar Térreo (Inferior)
    const isUpper = seatIndex < 48;
    const localIdx = isUpper ? seatIndex : seatIndex - 48;
    const mod = localIdx % 4;
    const deck = isUpper ? 'upper' : 'lower';
    const deckLabel = isUpper ? '1º Andar (Superior)' : 'Andar Térreo';

    if (mod === 0) return { positionLabel: 'Janela', sideLabel: 'Esquerda', deck, deckLabel };
    if (mod === 1) return { positionLabel: 'Corredor', sideLabel: 'Esquerda', deck, deckLabel };
    if (mod === 2) return { positionLabel: 'Corredor', sideLabel: 'Direita', deck, deckLabel };
    return { positionLabel: 'Janela', sideLabel: 'Direita', deck, deckLabel };
  }

  if (layout === '2x1') {
    const mod = seatIndex % 3;
    if (mod === 0) return { positionLabel: 'Janela', sideLabel: 'Esquerda' };
    if (mod === 1) return { positionLabel: 'Corredor', sideLabel: 'Esquerda' };
    return { positionLabel: 'Individual', sideLabel: 'Direita' };
  }

  if (layout === 'van') {
    const mod = seatIndex % 3;
    if (mod === 0) return { positionLabel: 'Janela', sideLabel: 'Esquerda' };
    if (mod === 1) return { positionLabel: 'Corredor', sideLabel: 'Direita' };
    return { positionLabel: 'Janela', sideLabel: 'Direita' };
  }

  // Standard 2x2 bus: [0: Left Window, 1: Left Aisle, 2: Right Aisle, 3: Right Window]
  const mod = seatIndex % 4;
  if (mod === 0) return { positionLabel: 'Janela', sideLabel: 'Esquerda' };
  if (mod === 1) return { positionLabel: 'Corredor', sideLabel: 'Esquerda' };
  if (mod === 2) return { positionLabel: 'Corredor', sideLabel: 'Direita' };
  return { positionLabel: 'Janela', sideLabel: 'Direita' };
}

export function getTripSeatMapSummary(trip: Trip, registrations: TripRegistration[]) {
  const config = getEffectiveBusConfig(trip);
  const allNumbers = generateBusSeatNumbers(config.totalSeats);
  const blockedSet = new Set((config.blockedSeats || []).map(s => normalizeSeatNumber(s)));

  // Active registrations that occupy a seat (confirmed or pending)
  const activeRegs = registrations.filter(
    r => r.tripId === trip.id && (r.status === 'confirmed' || r.status === 'pending')
  );

  const seatToReg = new Map<string, TripRegistration>();
  activeRegs.forEach(reg => {
    const norm = normalizeSeatNumber(reg.seatNumber);
    if (norm && !seatToReg.has(norm)) {
      seatToReg.set(norm, reg);
    }
  });

  const seats: SeatDetail[] = allNumbers.map((seatNum, idx) => {
    const reg = seatToReg.get(seatNum);
    const meta = getSeatPositionMeta(idx, config.layout);

    let status: SeatStatus = 'available';
    if (reg) {
      status = reg.status === 'confirmed' ? 'occupied_confirmed' : 'occupied_pending';
    } else if (blockedSet.has(seatNum)) {
      status = 'blocked';
    }

    return {
      seatNumber: seatNum,
      status,
      positionLabel: meta.positionLabel,
      sideLabel: meta.sideLabel,
      deck: meta.deck,
      deckLabel: meta.deckLabel,
      registration: reg,
    };
  });

  const availableSeats = seats.filter(s => s.status === 'available');
  const occupiedSeats = seats.filter(s => s.status === 'occupied_confirmed' || s.status === 'occupied_pending');
  const blockedSeats = seats.filter(s => s.status === 'blocked');

  // Unseated active travelers in this trip
  const unseatedRegs = activeRegs.filter(r => {
    const norm = normalizeSeatNumber(r.seatNumber);
    return !norm || !allNumbers.includes(norm);
  });

  return {
    config,
    seats,
    availableSeats,
    occupiedSeats,
    blockedSeats,
    unseatedRegs,
    activeRegs,
  };
}

export interface BusRow {
  rowNumber: number;
  left: (SeatDetail | null)[];
  right: (SeatDetail | null)[];
}

export interface BusDeckSection {
  id: 'single' | 'upper' | 'lower';
  title: string;
  subtitle: string;
  frontLabel: string;
  frontSublabel: string;
  entranceLabel: string;
  rearLabel: string;
  rows: BusRow[];
  seats: SeatDetail[];
}

export function buildBusRows(seats: SeatDetail[], layout: BusLayoutType, startRowNumber = 1): BusRow[] {
  const rows: BusRow[] = [];

  if (layout === '2x1') {
    for (let i = 0; i < seats.length; i += 3) {
      rows.push({
        rowNumber: startRowNumber + Math.floor(i / 3),
        left: [seats[i] || null, seats[i + 1] || null],
        right: [seats[i + 2] || null],
      });
    }
    return rows;
  }

  if (layout === 'van') {
    for (let i = 0; i < seats.length; i += 3) {
      rows.push({
        rowNumber: startRowNumber + Math.floor(i / 3),
        left: [seats[i] || null],
        right: [seats[i + 1] || null, seats[i + 2] || null],
      });
    }
    return rows;
  }

  // Standard 2x2 (and both decks of Double Deck)
  for (let i = 0; i < seats.length; i += 4) {
    rows.push({
      rowNumber: startRowNumber + Math.floor(i / 4),
      left: [seats[i] || null, seats[i + 1] || null],
      right: [seats[i + 2] || null, seats[i + 3] || null],
    });
  }
  return rows;
}

export function buildBusDeckSections(seats: SeatDetail[], layout: BusLayoutType): BusDeckSection[] {
  if (layout === 'double_deck') {
    const upperSeats = seats.slice(0, 48);
    const lowerSeats = seats.slice(48);
    const sections: BusDeckSection[] = [];

    if (upperSeats.length > 0) {
      const lastUpper = upperSeats[upperSeats.length - 1]?.seatNumber || '48';
      sections.push({
        id: 'upper',
        title: '1º Andar — Piso Superior',
        subtitle: `Poltronas 01 a ${lastUpper} (${upperSeats.length} lugares)`,
        frontLabel: 'Vista Panorâmica / Escada',
        frontSublabel: 'Piso Superior',
        entranceLabel: 'Escada Acesso ↑',
        rearLabel: 'Fundo do 1º Andar · Salão Panorâmico',
        rows: buildBusRows(upperSeats, '2x2', 1),
        seats: upperSeats,
      });
    }

    if (lowerSeats.length > 0) {
      const firstLower = lowerSeats[0]?.seatNumber || '49';
      const lastLower = lowerSeats[lowerSeats.length - 1]?.seatNumber || '64';
      sections.push({
        id: 'lower',
        title: 'Andar Térreo — Piso Inferior',
        subtitle: `Poltronas ${firstLower} a ${lastLower} (${lowerSeats.length} lugares)`,
        frontLabel: 'Frente / Motorista',
        frontSublabel: 'Piso Térreo',
        entranceLabel: 'Porta & Escada ↑',
        rearLabel: 'Fundo do Térreo · Sanitário / Bagageiro',
        rows: buildBusRows(lowerSeats, '2x2', 1),
        seats: lowerSeats,
      });
    }

    return sections;
  }

  return [
    {
      id: 'single',
      title: layout === 'van' ? 'Cabine da Van / Micro-ônibus' : 'Salão de Passageiros',
      subtitle: `${seats.length} poltronas`,
      frontLabel: 'Frente / Motorista',
      frontSublabel: 'Direção',
      entranceLabel: 'Porta / Entrada →',
      rearLabel: 'Fundo do Veículo · Bagageiro / Sanitário',
      rows: buildBusRows(seats, layout, 1),
      seats,
    },
  ];
}

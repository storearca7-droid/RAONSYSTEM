import React, { useState } from 'react';
import {
  Bus,
  Lock,
  Check,
  Sparkles,
  Armchair,
  Layers,
} from 'lucide-react';
import { BusLayoutType, Traveler } from '../../types';
import {
  SeatDetail,
  buildBusDeckSections,
  BusDeckSection,
  normalizeSeatNumber,
} from '../../lib/busSeats';

interface BusSeatMapProps {
  mode: 'client' | 'admin';
  layout: BusLayoutType;
  seats: SeatDetail[];
  selectedSeat?: string;
  onSelectSeat: (seat: SeatDetail) => void;
  travelers?: Traveler[];
  title?: string;
}

export const BusSeatMap: React.FC<BusSeatMapProps> = ({
  mode,
  layout,
  seats,
  selectedSeat,
  onSelectSeat,
  travelers = [],
  title,
}) => {
  const sections = buildBusDeckSections(seats, layout);
  const isDoubleDeck = layout === 'double_deck' && sections.length > 1;

  const [activeDeckFilter, setActiveDeckFilter] = useState<'all' | 'upper' | 'lower'>('all');

  const normalizedSelected = normalizeSeatNumber(selectedSeat);

  const availableSeats = seats.filter(s => s.status === 'available');
  const occupiedCount = seats.filter(
    s => s.status === 'occupied_confirmed' || s.status === 'occupied_pending'
  ).length;
  const blockedCount = seats.filter(s => s.status === 'blocked').length;

  const selectedDetail = seats.find(s => s.seatNumber === normalizedSelected);

  const upperSection = sections.find(s => s.id === 'upper');
  const lowerSection = sections.find(s => s.id === 'lower');
  const upperAvailable = upperSection ? upperSection.seats.filter(s => s.status === 'available') : [];
  const lowerAvailable = lowerSection ? lowerSection.seats.filter(s => s.status === 'available') : [];

  const visibleSections =
    isDoubleDeck && activeDeckFilter !== 'all'
      ? sections.filter(s => s.id === activeDeckFilter)
      : sections;

  const getInitials = (fullName?: string) => {
    if (!fullName) return '';
    const parts = fullName.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  };

  const renderSeatSlot = (seat: SeatDetail | null, slotKey: string) => {
    if (!seat) {
      return <div key={slotKey} className="h-12 w-12 sm:h-14 sm:w-14" />;
    }

    const isSelected = normalizedSelected === seat.seatNumber;
    const traveler = seat.registration
      ? travelers.find(t => t.id === seat.registration?.travelerId)
      : undefined;

    // CLIENT MODE: Occupied & Blocked seats are completely unavailable and do NOT display as selectable seats
    if (mode === 'client') {
      if (seat.status !== 'available') {
        return (
          <div
            key={seat.seatNumber}
            title="Poltrona indisponível / já ocupada"
            className="h-12 w-12 sm:h-14 sm:w-14 rounded-xl border border-dashed border-slate-200 bg-slate-100/80 flex flex-col items-center justify-center text-slate-300 select-none cursor-not-allowed"
          >
            <Lock className="h-3.5 w-3.5 text-slate-300 mb-0.5" />
            <span className="text-[9px] font-bold uppercase tracking-tighter text-slate-400">
              Ocup.
            </span>
          </div>
        );
      }

      return (
        <button
          key={seat.seatNumber}
          type="button"
          onClick={() => onSelectSeat(seat)}
          title={`Poltrona ${seat.seatNumber}${seat.deckLabel ? ` (${seat.deckLabel})` : ''} — ${seat.positionLabel} (${seat.sideLabel})`}
          className={`relative h-12 w-12 sm:h-14 sm:w-14 rounded-xl border-2 flex flex-col items-center justify-center transition-all cursor-pointer select-none ${
            isSelected
              ? 'border-orange-700 bg-orange-600 text-white shadow-lg ring-4 ring-orange-200 scale-105 z-10'
              : 'border-emerald-300 bg-white text-emerald-900 hover:border-orange-500 hover:bg-orange-50/70 hover:text-orange-900 shadow-2xs active:scale-95'
          }`}
        >
          {/* Seat headrest visual accent */}
          <span
            className={`absolute top-1 left-2 right-2 h-1 rounded-full ${
              isSelected ? 'bg-orange-300' : 'bg-emerald-200'
            }`}
          />
          <span className="font-mono font-black text-sm sm:text-base leading-none mt-1">
            {seat.seatNumber}
          </span>
          <span
            className={`text-[9px] font-semibold mt-0.5 ${
              isSelected ? 'text-orange-100' : 'text-emerald-600'
            }`}
          >
            {seat.positionLabel === 'Janela'
              ? 'Jan.'
              : seat.positionLabel === 'Corredor'
              ? 'Corr.'
              : 'Indiv.'}
          </span>
        </button>
      );
    }

    // ADMIN MODE: Full visibility and control over all seats
    let cardClasses =
      'border-emerald-300 bg-white text-emerald-900 hover:border-orange-500 hover:bg-orange-50/50';
    let topBarClass = 'bg-emerald-200';
    let subLabel = seat.positionLabel === 'Janela' ? 'Jan.' : seat.positionLabel === 'Corredor' ? 'Corr.' : 'Indiv.';

    if (seat.status === 'occupied_confirmed') {
      cardClasses =
        'border-blue-500 bg-blue-600 text-white hover:bg-blue-700 shadow-xs';
      topBarClass = 'bg-blue-300';
      subLabel = traveler ? getInitials(traveler.fullName) : 'Conf.';
    } else if (seat.status === 'occupied_pending') {
      cardClasses =
        'border-amber-500 bg-amber-500 text-white hover:bg-amber-600 shadow-xs';
      topBarClass = 'bg-amber-200';
      subLabel = traveler ? getInitials(traveler.fullName) : 'Pend.';
    } else if (seat.status === 'blocked') {
      cardClasses =
        'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 shadow-xs';
      topBarClass = 'bg-slate-500';
      subLabel = 'Bloq.';
    }

    if (isSelected) {
      cardClasses += ' ring-4 ring-orange-300 scale-105 z-10';
    }

    return (
      <button
        key={seat.seatNumber}
        type="button"
        onClick={() => onSelectSeat(seat)}
        title={
          traveler
            ? `Poltrona ${seat.seatNumber}${seat.deckLabel ? ` (${seat.deckLabel})` : ''}: ${traveler.fullName} (${
                seat.status === 'occupied_confirmed' ? 'Confirmada' : 'Aguardando Aprovação'
              })`
            : seat.status === 'blocked'
            ? `Poltrona ${seat.seatNumber}${seat.deckLabel ? ` (${seat.deckLabel})` : ''}: Bloqueada pelo Administrador`
            : `Poltrona ${seat.seatNumber}${seat.deckLabel ? ` (${seat.deckLabel})` : ''}: Livre (${seat.positionLabel})`
        }
        className={`relative h-12 w-12 sm:h-14 sm:w-14 rounded-xl border-2 flex flex-col items-center justify-center transition-all cursor-pointer select-none ${cardClasses}`}
      >
        <span className={`absolute top-1 left-2 right-2 h-1 rounded-full ${topBarClass}`} />
        <span className="font-mono font-black text-xs sm:text-sm leading-none mt-1">
          {seat.seatNumber}
        </span>
        <span className="text-[9px] font-bold mt-0.5 truncate max-w-[44px] opacity-90">
          {seat.status === 'blocked' ? '🔒 Bloq' : subLabel}
        </span>
      </button>
    );
  };

  const renderSectionChassis = (section: BusDeckSection) => {
    const sectionAvailCount = section.seats.filter(s => s.status === 'available').length;
    const isUpper = section.id === 'upper';
    const isLower = section.id === 'lower';

    return (
      <div
        key={section.id}
        className={`mx-auto max-w-md rounded-3xl border-2 p-4 sm:p-5 shadow-inner space-y-4 ${
          isLower
            ? 'border-indigo-200 bg-indigo-50/35'
            : 'border-slate-300 bg-slate-50/80'
        }`}
      >
        {/* Deck Badge Header (especially clear for Double Deck) */}
        {layout === 'double_deck' && (
          <div
            className={`rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 border ${
              isUpper
                ? 'bg-orange-600 text-white border-orange-700 shadow-xs'
                : 'bg-slate-900 text-white border-slate-950 shadow-xs'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Layers className="h-4 w-4 shrink-0 opacity-90" />
              <div className="min-w-0">
                <span className="text-xs font-black uppercase tracking-wide block leading-tight">
                  {section.title}
                </span>
                <span className="text-[10px] opacity-85 block truncate">
                  {section.subtitle}
                </span>
              </div>
            </div>
            <span className="shrink-0 rounded-lg bg-white/20 px-2 py-0.5 text-[10px] font-bold">
              {sectionAvailCount} livres
            </span>
          </div>
        )}

        {/* Front of the Bus / Deck */}
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-2 text-slate-700">
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-lg text-white ${
                isUpper ? 'bg-orange-600' : 'bg-slate-900'
              }`}
            >
              <Bus className="h-4 w-4" />
            </div>
            <div>
              <span className="text-[11px] font-black uppercase tracking-wider block leading-tight">
                {section.frontLabel}
              </span>
              <span className="text-[10px] text-slate-400">{section.frontSublabel}</span>
            </div>
          </div>

          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-2.5 py-1 text-[10px] font-bold uppercase text-slate-500">
            {section.entranceLabel}
          </div>
        </div>

        {/* Column Header Hints */}
        <div className="flex items-center justify-between px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          <div className="flex items-center gap-2">
            <span className="w-12 sm:w-14 text-center">Janela</span>
            {layout !== 'van' && <span className="w-12 sm:w-14 text-center">Corredor</span>}
          </div>
          <span className="text-slate-300">Corredor</span>
          <div className="flex items-center gap-2">
            {layout === '2x2' || layout === 'double_deck' || layout === 'van' ? (
              <>
                <span className="w-12 sm:w-14 text-center">Corredor</span>
                <span className="w-12 sm:w-14 text-center">Janela</span>
              </>
            ) : (
              <span className="w-12 sm:w-14 text-center">Leito Indiv.</span>
            )}
          </div>
        </div>

        {/* Seat Rows */}
        <div className="space-y-2.5">
          {section.rows.map(row => (
            <div
              key={`${section.id}-${row.rowNumber}`}
              className="flex items-center justify-between gap-2"
            >
              {/* Left Pair */}
              <div className="flex items-center gap-1.5 sm:gap-2">
                {row.left.map((seat, idx) =>
                  renderSeatSlot(seat, `${section.id}-r${row.rowNumber}-l${idx}`)
                )}
              </div>

              {/* Center Aisle */}
              <div className="flex-1 flex items-center justify-center">
                <span className="text-[9px] font-mono text-slate-300 select-none">
                  F{row.rowNumber}
                </span>
              </div>

              {/* Right Side */}
              <div className="flex items-center gap-1.5 sm:gap-2">
                {row.right.map((seat, idx) =>
                  renderSeatSlot(seat, `${section.id}-r${row.rowNumber}-r${idx}`)
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Rear of Bus / Deck */}
        <div className="rounded-xl border border-slate-200/80 bg-white/80 py-2 px-4 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400">
          {section.rearLabel}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Header & Counters */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          {title && (
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Armchair className="h-4 w-4 text-orange-600" />
              <span>{title}</span>
            </h4>
          )}
          <p className="text-xs text-slate-500">
            {mode === 'client'
              ? `${availableSeats.length} poltronas disponíveis para escolha · ${occupiedCount + blockedCount} já ocupadas/reservadas`
              : `${availableSeats.length} livres · ${occupiedCount} ocupadas · ${blockedCount} bloqueadas pelo admin`}
          </p>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1.5 text-emerald-800">
            <span className="h-3 w-3 rounded border-2 border-emerald-400 bg-white inline-block" />
            Livre
          </span>

          {mode === 'client' ? (
            <>
              <span className="inline-flex items-center gap-1.5 text-orange-700">
                <span className="h-3 w-3 rounded bg-orange-600 inline-block" />
                Sua Escolha
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-400">
                <span className="h-3 w-3 rounded border border-dashed border-slate-300 bg-slate-100 inline-block" />
                Indisponível
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1.5 text-blue-700">
                <span className="h-3 w-3 rounded bg-blue-600 inline-block" />
                Confirmada
              </span>
              <span className="inline-flex items-center gap-1.5 text-amber-700">
                <span className="h-3 w-3 rounded bg-amber-500 inline-block" />
                Aguardando
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-700">
                <span className="h-3 w-3 rounded bg-slate-800 inline-block" />
                Bloqueada
              </span>
            </>
          )}
        </div>
      </div>

      {/* Double Deck Floor Switcher */}
      {isDoubleDeck && (
        <div className="rounded-2xl border border-slate-200 bg-slate-100/90 p-1.5 grid grid-cols-1 sm:grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => setActiveDeckFilter('all')}
            className={`rounded-xl px-3 py-2 text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
              activeDeckFilter === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="h-3.5 w-3.5 text-orange-600" />
            <span>Ver os 2 Andares ({availableSeats.length} livres)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveDeckFilter('upper')}
            className={`rounded-xl px-3 py-2 text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
              activeDeckFilter === 'upper'
                ? 'bg-orange-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>1º Andar (01–48)</span>
            <span
              className={`rounded-md px-1.5 py-0.5 text-[10px] ${
                activeDeckFilter === 'upper'
                  ? 'bg-white/20 text-white'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {upperAvailable.length} livres
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveDeckFilter('lower')}
            className={`rounded-xl px-3 py-2 text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
              activeDeckFilter === 'lower'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>Andar Térreo (49–{seats[seats.length - 1]?.seatNumber || '64'})</span>
            <span
              className={`rounded-md px-1.5 py-0.5 text-[10px] ${
                activeDeckFilter === 'lower'
                  ? 'bg-white/20 text-white'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {lowerAvailable.length} livres
            </span>
          </button>
        </div>
      )}

      {/* Bus Deck(s) Chassis Frames */}
      <div className="space-y-6">
        {visibleSections.map(section => renderSectionChassis(section))}
      </div>

      {/* CLIENT MODE: Available-Only Quick Summary & Selected Feedback */}
      {mode === 'client' && (
        <div className="space-y-3">
          {selectedDetail ? (
            <div className="rounded-2xl border-2 border-orange-500 bg-orange-50 p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-600 text-white font-mono font-black text-base shadow-xs">
                  {selectedDetail.seatNumber}
                </div>
                <div>
                  <div className="text-xs font-extrabold text-orange-950 flex items-center gap-1">
                    <Check className="h-3.5 w-3.5 text-orange-600" />
                    <span>
                      Poltrona {selectedDetail.seatNumber} Selecionada
                      {selectedDetail.deckLabel ? ` — ${selectedDetail.deckLabel}` : ''}!
                    </span>
                  </div>
                  <p className="text-[11px] text-orange-800">
                    Posição: <strong>{selectedDetail.positionLabel}</strong> (Lado {selectedDetail.sideLabel})
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-bold text-orange-700 bg-white px-2.5 py-1 rounded-lg border border-orange-200 shrink-0">
                Reservada ao enviar
              </span>
            </div>
          ) : (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-600 shrink-0" />
              <span>
                Clique em uma poltrona verde disponível no mapa acima (ou escolha na lista rápida abaixo). Poltronas já ocupadas não estão disponíveis.
              </span>
            </div>
          )}

          {/* Quick-pick bar showing ONLY currently available seats */}
          {availableSeats.length > 0 && (
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-3">
              <span className="text-[11px] font-bold text-slate-600 block">
                Escolha rápida — Apenas Poltronas Disponíveis ({availableSeats.length}):
              </span>

              {isDoubleDeck ? (
                <div className="space-y-3">
                  {upperAvailable.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-orange-700 block">
                        1º Andar (01 a 48) — {upperAvailable.length} livres:
                      </span>
                      <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                        {upperAvailable.map(s => {
                          const isSel = normalizedSelected === s.seatNumber;
                          return (
                            <button
                              key={s.seatNumber}
                              type="button"
                              onClick={() => onSelectSeat(s)}
                              className={`rounded-lg px-2.5 py-1 font-mono text-xs font-bold transition-all ${
                                isSel
                                  ? 'bg-orange-600 text-white shadow-xs'
                                  : 'bg-white border border-emerald-200 text-emerald-800 hover:border-orange-500 hover:bg-orange-50'
                              }`}
                            >
                              {s.seatNumber}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {lowerAvailable.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-slate-200/70">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-700 block">
                        Andar Térreo (49 a {seats[seats.length - 1]?.seatNumber || '64'}) — {lowerAvailable.length} livres:
                      </span>
                      <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                        {lowerAvailable.map(s => {
                          const isSel = normalizedSelected === s.seatNumber;
                          return (
                            <button
                              key={s.seatNumber}
                              type="button"
                              onClick={() => onSelectSeat(s)}
                              className={`rounded-lg px-2.5 py-1 font-mono text-xs font-bold transition-all ${
                                isSel
                                  ? 'bg-orange-600 text-white shadow-xs'
                                  : 'bg-white border border-emerald-200 text-emerald-800 hover:border-orange-500 hover:bg-orange-50'
                              }`}
                            >
                              {s.seatNumber}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                  {availableSeats.map(s => {
                    const isSel = normalizedSelected === s.seatNumber;
                    return (
                      <button
                        key={s.seatNumber}
                        type="button"
                        onClick={() => onSelectSeat(s)}
                        className={`rounded-lg px-2.5 py-1 font-mono text-xs font-bold transition-all ${
                          isSel
                            ? 'bg-orange-600 text-white shadow-xs'
                            : 'bg-white border border-emerald-200 text-emerald-800 hover:border-orange-500 hover:bg-orange-50'
                        }`}
                      >
                        {s.seatNumber}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

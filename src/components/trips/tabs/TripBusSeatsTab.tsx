import React, { useState } from 'react';
import {
  Bus,
  Armchair,
  Lock,
  Unlock,
  CheckCircle2,
  Clock,
  UserPlus,
  ArrowRightLeft,
  Trash2,
  Sparkles,
  Users,
  ShieldCheck,
  Wand2,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { Trip, BusLayoutType, BusConfig } from '../../../types';
import {
  getTripSeatMapSummary,
  SeatDetail,
  normalizeSeatNumber,
} from '../../../lib/busSeats';
import { BusSeatMap } from '../../bus/BusSeatMap';
import { formatPhoneBR, maskCPF, buildWhatsAppLink } from '../../../lib/utils';
import { TravelerAvatar } from '../../common/TravelerAvatar';
import { WhatsAppIcon } from '../../common/WhatsAppIcon';

interface TripBusSeatsTabProps {
  trip: Trip;
}

export const TripBusSeatsTab: React.FC<TripBusSeatsTabProps> = ({ trip }) => {
  const {
    travelers,
    registrations,
    updateTrip,
    assignSeatToRegistration,
    updateRegistrationStatus,
  } = useApp();

  const summary = getTripSeatMapSummary(trip, registrations);
  const { config, seats, availableSeats, occupiedSeats, blockedSeats, unseatedRegs, activeRegs } = summary;

  const [selectedSeatNum, setSelectedSeatNum] = useState<string>(() => {
    return seats[0]?.seatNumber || '01';
  });
  const [assignRegId, setAssignRegId] = useState<string>('');
  const [moveTargetSeat, setMoveTargetSeat] = useState<string>('');

  const selectedSeatDetail = seats.find(s => s.seatNumber === normalizeSeatNumber(selectedSeatNum)) || seats[0];

  const handleSaveConfig = (patch: Partial<BusConfig>, syncCapacity?: number) => {
    const updated: BusConfig = {
      ...config,
      ...patch,
    };
    const tripPatch: Partial<Trip> = { busConfig: updated };
    if (typeof syncCapacity === 'number' && syncCapacity > 0) {
      tripPatch.capacity = syncCapacity;
    }
    updateTrip(trip.id, tripPatch);
  };

  const handleToggleBlockSeat = (seatNumber: string) => {
    const norm = normalizeSeatNumber(seatNumber);
    const exists = config.blockedSeats.includes(norm);
    const nextBlocked = exists
      ? config.blockedSeats.filter(s => s !== norm)
      : [...config.blockedSeats, norm];
    handleSaveConfig({ blockedSeats: nextBlocked });
  };

  const handleAssignToSelectedSeat = (regId: string) => {
    if (!regId || !selectedSeatDetail) return;
    const res = assignSeatToRegistration(regId, selectedSeatDetail.seatNumber);
    if (!res.success && res.message) {
      alert(res.message);
    } else {
      setAssignRegId('');
    }
  };

  const handleMoveSeat = (regId: string, newSeat: string) => {
    if (!newSeat) return;
    const res = assignSeatToRegistration(regId, newSeat);
    if (!res.success && res.message) {
      alert(res.message);
    } else {
      setSelectedSeatNum(newSeat);
      setMoveTargetSeat('');
    }
  };

  const handleAutoAssignUnseated = () => {
    if (unseatedRegs.length === 0 || availableSeats.length === 0) return;
    const count = Math.min(unseatedRegs.length, availableSeats.length);
    if (
      !window.confirm(
        `Deseja alocar automaticamente ${count} ${count === 1 ? 'passageiro' : 'passageiros'} sem poltrona nas próximas poltronas livres do ônibus?`
      )
    ) {
      return;
    }

    unseatedRegs.slice(0, count).forEach((reg, index) => {
      const seat = availableSeats[index];
      if (seat) {
        assignSeatToRegistration(reg.id, seat.seatNumber);
      }
    });
  };

  const selectedTraveler = selectedSeatDetail?.registration
    ? travelers.find(t => t.id === selectedSeatDetail.registration?.travelerId)
    : undefined;

  return (
    <div className="space-y-6">
      {/* ================================================================ */}
      {/* 1. CONTROL PANEL & CONFIGURATION FOR BUS SEATS */}
      {/* ================================================================ */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-100 text-orange-600">
                <Bus className="h-4 w-4" />
              </span>
              <h3 className="text-base font-bold text-slate-900">
                Controle de Poltronas do Ônibus
              </h3>
            </div>
            <p className="text-xs text-slate-500 max-w-2xl">
              Defina o layout do ônibus, bloqueie poltronas para guia/motorista e controle se os clientes podem escolher suas poltronas livres no link público da viagem.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Master Toggle */}
            <button
              type="button"
              onClick={() => handleSaveConfig({ enabled: !config.enabled })}
              className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold border transition-all ${
                config.enabled
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  : 'border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  config.enabled ? 'bg-emerald-500' : 'bg-slate-400'
                }`}
              />
              <span>
                {config.enabled ? 'Mapa de Poltronas: ATIVO' : 'Mapa de Poltronas: DESATIVADO'}
              </span>
            </button>

            {config.enabled && unseatedRegs.length > 0 && availableSeats.length > 0 && (
              <button
                type="button"
                onClick={handleAutoAssignUnseated}
                className="flex items-center gap-1.5 rounded-xl bg-orange-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-orange-700 shadow-2xs transition-colors"
              >
                <Wand2 className="h-3.5 w-3.5" />
                <span>Alocar {unseatedRegs.length} sem poltrona</span>
              </button>
            )}
          </div>
        </div>

        {/* Bus Config Controls */}
        {config.enabled && (
          <div className="space-y-3 pt-4 border-t border-slate-100">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Tipo / Layout do Veículo
                </label>
                <select
                  value={config.layout}
                  onChange={e => {
                    const nextLayout = e.target.value as BusLayoutType;
                    if (nextLayout === 'double_deck') {
                      const nextTotal = config.totalSeats < 64 ? 64 : config.totalSeats;
                      handleSaveConfig(
                        { layout: nextLayout, totalSeats: nextTotal },
                        trip.capacity < nextTotal ? nextTotal : undefined
                      );
                    } else {
                      handleSaveConfig({ layout: nextLayout });
                    }
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-orange-500 focus:outline-hidden"
                >
                  <option value="2x2">Ônibus Executivo / Convencional (2 + 2)</option>
                  <option value="double_deck">Double Deck — 2 Andares (01–48 e 49–64)</option>
                  <option value="2x1">Ônibus Leito Total / Cama (2 + 1)</option>
                  <option value="van">Van / Micro-ônibus (1 + 2)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Total de Poltronas no Ônibus
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={config.layout === 'double_deck' ? 64 : 80}
                    value={config.totalSeats}
                    onChange={e => {
                      const nextTotal = Math.max(1, Number(e.target.value) || 40);
                      handleSaveConfig(
                        { totalSeats: nextTotal },
                        nextTotal > trip.capacity ? nextTotal : undefined
                      );
                    }}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold tabular-nums focus:border-orange-500 focus:outline-hidden"
                  />
                  <span className="text-xs text-slate-400 shrink-0">lugares</span>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Poder de Escolha do Cliente no Link de Compra
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSaveConfig({ allowClientSelection: true })}
                    className={`flex-1 rounded-xl border px-3 py-2 text-xs font-bold transition-all ${
                      config.allowClientSelection
                        ? 'border-orange-500 bg-orange-50 text-orange-800 shadow-2xs'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    ✓ Cliente escolhe na hora do cadastro
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveConfig({ allowClientSelection: false })}
                    className={`flex-1 rounded-xl border px-3 py-2 text-xs font-bold transition-all ${
                      !config.allowClientSelection
                        ? 'border-slate-800 bg-slate-900 text-white shadow-2xs'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    🔒 Só o Admin define poltronas
                  </button>
                </div>
              </div>
            </div>

            {config.layout === 'double_deck' && (
              <div className="rounded-xl border border-orange-200/80 bg-orange-50/70 px-3.5 py-2.5 text-xs text-orange-950 flex flex-wrap items-center justify-between gap-2">
                <span>
                  🚌 <strong>Ônibus Double Deck (2 Andares):</strong> <strong>1º Andar (Superior)</strong> com poltronas 01 a 48 · <strong>Andar Térreo (Inferior)</strong> com poltronas 49 a {Math.max(49, Math.min(64, config.totalSeats))}.
                </span>
                {trip.capacity !== config.totalSeats && (
                  <button
                    type="button"
                    onClick={() => updateTrip(trip.id, { capacity: config.totalSeats })}
                    className="rounded-lg bg-orange-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-orange-700"
                  >
                    Ajustar vagas da viagem para {config.totalSeats}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ================================================================ */}
      {/* 2. BUS MAP + SEAT INSPECTOR */}
      {/* ================================================================ */}
      {!config.enabled ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-3">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <Armchair className="h-7 w-7" />
          </div>
          <h4 className="text-base font-bold text-slate-900">
            Mapa de Poltronas Desativado para esta Viagem
          </h4>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Ative o mapa de poltronas se esta viagem for realizada de ônibus ou van e você quiser controlar assentos e permitir que os clientes escolham a poltrona ao comprar.
          </p>
          <button
            type="button"
            onClick={() => handleSaveConfig({ enabled: true, allowClientSelection: true })}
            className="rounded-xl bg-orange-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-orange-700 transition-colors"
          >
            Ativar Controle de Poltronas de Ônibus
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Interactive Admin Bus Seat Map */}
          <div className="lg:col-span-7 rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-xs">
            <BusSeatMap
              mode="admin"
              layout={config.layout}
              seats={seats}
              selectedSeat={selectedSeatNum}
              onSelectSeat={(seat: SeatDetail) => {
                setSelectedSeatNum(seat.seatNumber);
                setMoveTargetSeat('');
                setAssignRegId('');
              }}
              travelers={travelers}
              title={`Mapa Visual do Veículo (${config.totalSeats} poltronas)`}
            />
          </div>

          {/* Right: Seat Inspector & Unseated Passengers */}
          <div className="lg:col-span-5 space-y-5">
            {/* Selected Seat Action Card */}
            {selectedSeatDetail && (
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-2xl font-mono font-black text-lg text-white shadow-xs ${
                        selectedSeatDetail.status === 'occupied_confirmed'
                          ? 'bg-blue-600'
                          : selectedSeatDetail.status === 'occupied_pending'
                          ? 'bg-amber-500'
                          : selectedSeatDetail.status === 'blocked'
                          ? 'bg-slate-800'
                          : 'bg-emerald-600'
                      }`}
                    >
                      {selectedSeatDetail.seatNumber}
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900 text-base">
                        Poltrona {selectedSeatDetail.seatNumber}
                      </h4>
                      <p className="text-xs text-slate-500">
                        {selectedSeatDetail.deckLabel ? `${selectedSeatDetail.deckLabel} · ` : ''}
                        {selectedSeatDetail.positionLabel} · Lado {selectedSeatDetail.sideLabel}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                      selectedSeatDetail.status === 'occupied_confirmed'
                        ? 'bg-blue-100 text-blue-800'
                        : selectedSeatDetail.status === 'occupied_pending'
                        ? 'bg-amber-100 text-amber-800'
                        : selectedSeatDetail.status === 'blocked'
                        ? 'bg-slate-200 text-slate-800'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {selectedSeatDetail.status === 'occupied_confirmed'
                      ? 'Confirmada'
                      : selectedSeatDetail.status === 'occupied_pending'
                      ? 'Aguardando Aprovação'
                      : selectedSeatDetail.status === 'blocked'
                      ? 'Bloqueada'
                      : 'Livre'}
                  </span>
                </div>

                {/* CASE A: Seat is occupied by a passenger */}
                {selectedSeatDetail.registration && selectedTraveler && (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <TravelerAvatar
                            photoUrl={selectedTraveler.photoUrl}
                            name={selectedTraveler.fullName}
                            size="md"
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 text-sm truncate">
                              {selectedTraveler.fullName}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              CPF: {maskCPF(selectedTraveler.cpf)} · {formatPhoneBR(selectedTraveler.phone)}
                            </div>
                          </div>
                        </div>

                        {selectedTraveler.phone && (
                          <a
                            href={buildWhatsAppLink(
                              selectedTraveler.phone,
                              `Olá ${selectedTraveler.fullName}! Sobre sua poltrona ${selectedSeatDetail.seatNumber} na viagem *${trip.name}*:`
                            )}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-xl bg-[#25D366] text-white p-2 hover:bg-[#1EBE5D] transition-colors shadow-2xs"
                            title="Falar no WhatsApp"
                          >
                            <WhatsAppIcon className="h-4 w-4" />
                          </a>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                        <span className="rounded-md bg-white border border-slate-200 px-2 py-0.5 font-semibold text-slate-700">
                          Pgto: {selectedSeatDetail.registration.paymentMethod || 'Não inf.'}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 font-bold ${
                            selectedSeatDetail.registration.financialStatus === 'paid'
                              ? 'bg-emerald-100 text-emerald-800'
                              : selectedSeatDetail.registration.financialStatus === 'partial'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {selectedSeatDetail.registration.financialStatus === 'paid'
                            ? 'Quitado'
                            : selectedSeatDetail.registration.financialStatus === 'partial'
                            ? 'Parcial'
                            : 'Em aberto'}
                        </span>
                      </div>
                    </div>

                    {/* Approve button if pending */}
                    {selectedSeatDetail.registration.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => updateRegistrationStatus(selectedSeatDetail.registration!.id, 'confirmed')}
                        className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 shadow-xs"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Aprovar Inscrição & Confirmar Poltrona {selectedSeatDetail.seatNumber}</span>
                      </button>
                    )}

                    {/* Move passenger to another free seat */}
                    {availableSeats.length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t border-slate-100">
                        <label className="block text-[11px] font-bold text-slate-600 uppercase">
                          Trocar passageiro para outra poltrona livre:
                        </label>
                        <div className="flex gap-2">
                          <select
                            value={moveTargetSeat}
                            onChange={e => setMoveTargetSeat(e.target.value)}
                            className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-hidden"
                          >
                            <option value="">Selecionar nova poltrona...</option>
                            {availableSeats.map(s => (
                              <option key={s.seatNumber} value={s.seatNumber}>
                                Poltrona {s.seatNumber}
                                {s.deckLabel ? ` (${s.deckLabel})` : ''} — {s.positionLabel} ({s.sideLabel})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={!moveTargetSeat}
                            onClick={() => handleMoveSeat(selectedSeatDetail.registration!.id, moveTargetSeat)}
                            className="flex items-center gap-1 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-40"
                          >
                            <ArrowRightLeft className="h-3.5 w-3.5" />
                            <span>Trocar</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Remove seat from passenger */}
                    <button
                      type="button"
                      onClick={() => assignSeatToRegistration(selectedSeatDetail.registration!.id, undefined)}
                      className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/70 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Desvincular Poltrona (Deixar Livre)</span>
                    </button>
                  </div>
                )}

                {/* CASE B: Seat is Available */}
                {selectedSeatDetail.status === 'available' && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-slate-700">
                        Alocar um Viajante nesta Poltrona ({selectedSeatDetail.seatNumber}):
                      </label>
                      {activeRegs.length === 0 ? (
                        <p className="text-xs text-slate-400 italic">
                          Ainda não há viajantes inscritos nesta viagem.
                        </p>
                      ) : (
                        <div className="flex gap-2">
                          <select
                            value={assignRegId}
                            onChange={e => setAssignRegId(e.target.value)}
                            className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-hidden"
                          >
                            <option value="">Escolher passageiro...</option>
                            {unseatedRegs.length > 0 && (
                              <optgroup label="Sem Poltrona Definida">
                                {unseatedRegs.map(r => {
                                  const t = travelers.find(tr => tr.id === r.travelerId);
                                  return (
                                    <option key={r.id} value={r.id}>
                                      {t?.fullName} ({r.status === 'pending' ? 'Aguardando' : 'Confirmada'})
                                    </option>
                                  );
                                })}
                              </optgroup>
                            )}
                            {activeRegs.filter(r => r.seatNumber).length > 0 && (
                              <optgroup label="Já com Poltrona (Trocar)">
                                {activeRegs
                                  .filter(r => r.seatNumber)
                                  .map(r => {
                                    const t = travelers.find(tr => tr.id === r.travelerId);
                                    return (
                                      <option key={r.id} value={r.id}>
                                        {t?.fullName} (Atual: Polt. {r.seatNumber})
                                      </option>
                                    );
                                  })}
                              </optgroup>
                            )}
                          </select>
                          <button
                            type="button"
                            disabled={!assignRegId}
                            onClick={() => handleAssignToSelectedSeat(assignRegId)}
                            className="flex items-center gap-1 rounded-xl bg-orange-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-orange-700 disabled:opacity-40"
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                            <span>Alocar</span>
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100 space-y-2">
                      <p className="text-[11px] text-slate-500">
                        Precisa reservar esta poltrona para o Guia, Motorista ou uso interno?
                      </p>
                      <button
                        type="button"
                        onClick={() => handleToggleBlockSeat(selectedSeatDetail.seatNumber)}
                        className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-800 py-2 text-xs font-bold text-white hover:bg-slate-900 transition-colors"
                      >
                        <Lock className="h-3.5 w-3.5" />
                        <span>Bloquear Poltrona {selectedSeatDetail.seatNumber} (Ocultar dos Clientes)</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* CASE C: Seat is Blocked */}
                {selectedSeatDetail.status === 'blocked' && (
                  <div className="space-y-3">
                    <div className="rounded-xl bg-slate-100 border border-slate-200 p-3 text-xs text-slate-700">
                      Esta poltrona foi bloqueada pelo administrador e <strong>não aparece como disponível</strong> para os clientes no link de compra.
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleBlockSeat(selectedSeatDetail.seatNumber)}
                      className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 transition-colors"
                    >
                      <Unlock className="h-3.5 w-3.5" />
                      <span>Desbloquear e Liberar Poltrona {selectedSeatDetail.seatNumber}</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Unseated Passengers List */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-orange-600" />
                  <span>Sem Poltrona Definida ({unseatedRegs.length})</span>
                </h4>
              </div>

              {unseatedRegs.length === 0 ? (
                <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 p-3 text-xs text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>Todos os viajantes ativos já estão com poltrona definida!</span>
                </div>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {unseatedRegs.map(reg => {
                    const t = travelers.find(tr => tr.id === reg.travelerId);
                    return (
                      <div
                        key={reg.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/80 p-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 truncate">{t?.fullName}</div>
                          <span className="text-[10px] text-slate-500">
                            {reg.status === 'pending' ? '⏳ Aguardando aprovação' : '✓ Confirmada'}
                          </span>
                        </div>
                        {selectedSeatDetail?.status === 'available' && (
                          <button
                            type="button"
                            onClick={() => handleAssignToSelectedSeat(reg.id)}
                            className="shrink-0 rounded-lg bg-orange-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-orange-700"
                          >
                            Colocar na {selectedSeatDetail.seatNumber}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

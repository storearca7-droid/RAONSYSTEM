import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  UserPlus,
  Search,
  Edit3,
  Trash2,
  Power,
  X,
  Camera,
  Phone,
  Mail,
  MapPin,
  CreditCard,
  History,
  Lock,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Coordinator } from '../../types';
import { TravelerAvatar } from '../common/TravelerAvatar';
import { LocationSelector } from '../common/LocationSelector';
import {
  formatCPF,
  isValidCPF,
  compressImageFile,
  formatPhoneBR,
  formatDateBR,
} from '../../lib/utils';

interface CoordinatorFormState {
  fullName: string;
  cpf: string;
  phone: string;
  email: string;
  state: string;
  city: string;
  address: string;
  addressNumber: string;
  notes: string;
  photoUrl: string;
}

const EMPTY_FORM: CoordinatorFormState = {
  fullName: '',
  cpf: '',
  phone: '',
  email: '',
  state: '',
  city: '',
  address: '',
  addressNumber: '',
  notes: '',
  photoUrl: '',
};

export const CoordinatorsView: React.FC = () => {
  const {
    currentUser,
    coordinators,
    createCoordinator,
    updateCoordinator,
    deleteCoordinator,
    auditLogs,
  } = useApp();

  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCoordinator, setEditingCoordinator] = useState<Coordinator | null>(null);
  const [form, setForm] = useState<CoordinatorFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Team audit filters
  const [auditActorFilter, setAuditActorFilter] = useState<string>('ALL');
  const [auditKeyword, setAuditKeyword] = useState('');

  const isAdmin = currentUser?.role === 'agency_admin' || currentUser?.role === 'raon_admin';

  const filteredCoordinators = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return coordinators;
    const cleanDigits = q.replace(/\D/g, '');
    return coordinators.filter(
      c =>
        c.fullName.toLowerCase().includes(q) ||
        (cleanDigits && c.cpf.replace(/\D/g, '').includes(cleanDigits)) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.city || '').toLowerCase().includes(q)
    );
  }, [coordinators, search]);

  const actionsByActorName = useMemo(() => {
    const map = new Map<string, number>();
    auditLogs.forEach(log => {
      const key = (log.userCpf || log.user || '').trim();
      if (key) {
        map.set(key, (map.get(key) || 0) + 1);
      }
      const nameKey = log.user.trim().toLowerCase();
      map.set(`name:${nameKey}`, (map.get(`name:${nameKey}`) || 0) + 1);
    });
    return map;
  }, [auditLogs]);

  const filteredAuditLogs = useMemo(() => {
    const kw = auditKeyword.trim().toLowerCase();
    return auditLogs
      .filter(log => {
        if (auditActorFilter !== 'ALL') {
          if (auditActorFilter === 'ADMIN') {
            if (log.userRole === 'operador') return false;
          } else {
            const coord = coordinators.find(c => c.id === auditActorFilter);
            if (!coord) return false;
            const coordCpfClean = coord.cpf.replace(/\D/g, '');
            const logCpfClean = (log.userCpf || '').replace(/\D/g, '');
            const matchesCpf = Boolean(logCpfClean && logCpfClean === coordCpfClean);
            const matchesName = log.user.trim().toLowerCase() === coord.fullName.trim().toLowerCase();
            if (!matchesCpf && !matchesName) return false;
          }
        }
        if (kw) {
          return (
            log.action.toLowerCase().includes(kw) ||
            log.details.toLowerCase().includes(kw) ||
            log.user.toLowerCase().includes(kw) ||
            (log.userCpf || '').includes(kw)
          );
        }
        return true;
      })
      .slice(0, 60);
  }, [auditLogs, auditActorFilter, auditKeyword, coordinators]);

  if (!isAdmin) {
    return (
      <div className="rounded-3xl border border-rose-200 bg-white p-10 text-center shadow-xs space-y-3">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
          <Lock className="h-7 w-7" />
        </div>
        <h2 className="text-lg font-extrabold text-slate-900">
          Acesso Restrito ao Administrador Geral
        </h2>
        <p className="mx-auto max-w-md text-xs sm:text-sm text-slate-600">
          Somente o Administrador Geral pode cadastrar, editar ou remover coordenadores do sistema.
        </p>
      </div>
    );
  }

  const showFeedback = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  const openCreateModal = () => {
    setEditingCoordinator(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setIsModalOpen(true);
  };

  const openEditModal = (coord: Coordinator) => {
    setEditingCoordinator(coord);
    setForm({
      fullName: coord.fullName,
      cpf: formatCPF(coord.cpf),
      phone: coord.phone || '',
      email: coord.email || '',
      state: coord.state || '',
      city: coord.city || '',
      address: coord.address || '',
      addressNumber: coord.addressNumber || '',
      notes: coord.notes || '',
      photoUrl: coord.photoUrl || '',
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 256);
      setForm(prev => ({ ...prev, photoUrl: compressed }));
    } catch {
      setFormError('Não foi possível processar a foto selecionada.');
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!form.fullName.trim() || form.fullName.trim().length < 2) {
      setFormError('Informe o nome do coordenador.');
      return;
    }
    if (!isValidCPF(form.cpf)) {
      setFormError('Informe um CPF válido (11 dígitos).');
      return;
    }

    if (editingCoordinator) {
      const res = updateCoordinator(editingCoordinator.id, {
        fullName: form.fullName.trim(),
        cpf: formatCPF(form.cpf),
        phone: form.phone.trim() || undefined,
        email: form.email.trim() || undefined,
        state: form.state.trim() || undefined,
        city: form.city.trim() || undefined,
        address: form.address.trim() || undefined,
        addressNumber: form.addressNumber.trim() || undefined,
        notes: form.notes.trim() || undefined,
        photoUrl: form.photoUrl || undefined,
      });
      if (!res.success) {
        setFormError(res.message);
        return;
      }
      setIsModalOpen(false);
      showFeedback('success', res.message);
    } else {
      const res = createCoordinator({
        fullName: form.fullName.trim(),
        cpf: formatCPF(form.cpf),
        phone: form.phone.trim() || undefined,
        email: form.email.trim() || undefined,
        state: form.state.trim() || undefined,
        city: form.city.trim() || undefined,
        address: form.address.trim() || undefined,
        addressNumber: form.addressNumber.trim() || undefined,
        notes: form.notes.trim() || undefined,
        photoUrl: form.photoUrl || undefined,
      });
      if (!res.success) {
        setFormError(res.message);
        return;
      }
      setIsModalOpen(false);
      showFeedback('success', res.message);
    }
  };

  const handleToggleActive = (coord: Coordinator) => {
    const res = updateCoordinator(coord.id, { isActive: !coord.isActive });
    showFeedback(res.success ? 'success' : 'error', res.message);
  };

  const handleConfirmDelete = (id: string) => {
    const res = deleteCoordinator(id);
    setConfirmDeleteId(null);
    showFeedback(res.success ? 'success' : 'error', res.message);
  };

  const activeCount = coordinators.filter(c => c.isActive).length;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-[#071936] via-[#0B234A] to-[#0042A6] p-6 sm:p-8 text-white shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#FF6B00]/20 border border-[#FF6B00]/40 px-3 py-1 text-[11px] font-bold text-[#FFA800] uppercase tracking-wider">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Controle Exclusivo Admin Geral</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              Coordenadores & Operadores do Sistema
            </h1>
            <p className="text-xs sm:text-sm text-sky-100/80 leading-relaxed">
              Cadastre os coordenadores autorizados a operar o sistema. Cada coordenador acessa com o próprio{' '}
              <strong className="text-white">CPF</strong> e senha padrão{' '}
              <code className="rounded bg-white/10 px-1.5 py-0.5 font-bold text-[#FFA800]">admin</code>, e todas as
              adições, edições e exclusões ficam gravadas com o nome e CPF do responsável na auditoria.
            </p>
          </div>

          <button
            onClick={openCreateModal}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#FF6B00] to-[#FF8A00] px-5 py-3.5 text-xs sm:text-sm font-bold text-white shadow-md hover:opacity-95 transition-opacity shrink-0"
          >
            <UserPlus className="h-4 w-4" />
            <span>Cadastrar Coordenador</span>
          </button>
        </div>

        {/* Metrics Strip */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-2xl bg-white/10 border border-white/10 px-4 py-3">
            <p className="text-[11px] font-semibold text-slate-300 uppercase">Total Cadastrados</p>
            <p className="text-2xl font-black text-white mt-0.5">{coordinators.length}</p>
          </div>
          <div className="rounded-2xl bg-white/10 border border-white/10 px-4 py-3">
            <p className="text-[11px] font-semibold text-slate-300 uppercase">Coordenadores Ativos</p>
            <p className="text-2xl font-black text-emerald-400 mt-0.5">{activeCount}</p>
          </div>
          <div className="rounded-2xl bg-white/10 border border-white/10 px-4 py-3">
            <p className="text-[11px] font-semibold text-slate-300 uppercase">Ações na Auditoria</p>
            <p className="text-2xl font-black text-orange-300 mt-0.5">{auditLogs.length}</p>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2.5 rounded-2xl border p-4 text-xs sm:text-sm font-semibold ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Search & Coordinator Cards */}
      <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">Equipe de Coordenadores</h2>
            <p className="text-xs text-slate-500">
              Gerencie dados pessoais, permissões de acesso e acompanhe a produtividade de cada operador
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Buscar por nome, CPF ou cidade..."
              className="w-full rounded-xl border border-slate-200 py-2 pl-10 pr-4 text-xs focus:border-orange-500 focus:outline-hidden"
            />
          </div>
        </div>

        {filteredCoordinators.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-10 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-100 text-orange-600">
              <UserPlus className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">
              {coordinators.length === 0
                ? 'Nenhum coordenador cadastrado ainda'
                : 'Nenhum coordenador encontrado para essa busca'}
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Cadastre os coordenadores informando nome completo, CPF e dados de contato para liberar o acesso via CPF + senha padrão <strong>admin</strong>.
            </p>
            {coordinators.length === 0 && (
              <button
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2 text-xs font-bold text-white hover:bg-orange-700"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Cadastrar Primeiro Coordenador</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredCoordinators.map(coord => {
              const coordCpfFmt = formatCPF(coord.cpf);
              const actionCount =
                actionsByActorName.get(coordCpfFmt) ||
                actionsByActorName.get(`name:${coord.fullName.trim().toLowerCase()}`) ||
                0;
              const isConfirmingDelete = confirmDeleteId === coord.id;

              return (
                <div
                  key={coord.id}
                  className={`rounded-2xl border p-4 sm:p-5 transition-all ${
                    coord.isActive
                      ? 'border-slate-200 bg-white hover:border-orange-200'
                      : 'border-slate-200 bg-slate-50/80 opacity-80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <TravelerAvatar photoUrl={coord.photoUrl} name={coord.fullName} size="lg" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                            {coord.fullName}
                          </h3>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              coord.isActive
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {coord.isActive ? 'Ativo' : 'Desativado'}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 text-xs font-mono font-semibold text-slate-600">
                          <CreditCard className="h-3.5 w-3.5 text-orange-500" />
                          <span>CPF: {coordCpfFmt}</span>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        setAuditActorFilter(coord.id);
                      }}
                      title="Filtrar auditoria deste coordenador"
                      className="rounded-xl bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-orange-100 hover:text-orange-700 shrink-0"
                    >
                      {actionCount} {actionCount === 1 ? 'ação' : 'ações'}
                    </button>
                  </div>

                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600">
                    {coord.phone && (
                      <div className="flex items-center gap-1.5 truncate">
                        <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{formatPhoneBR(coord.phone)}</span>
                      </div>
                    )}
                    {coord.email && (
                      <div className="flex items-center gap-1.5 truncate">
                        <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{coord.email}</span>
                      </div>
                    )}
                    {(coord.city || coord.state) && (
                      <div className="flex items-center gap-1.5 truncate sm:col-span-2">
                        <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">
                          {[coord.address, coord.addressNumber].filter(Boolean).join(', ')}
                          {coord.address ? ' — ' : ''}
                          {[coord.city, coord.state].filter(Boolean).join(' / ')}
                        </span>
                      </div>
                    )}
                  </div>

                  {coord.notes && (
                    <p className="mt-2.5 rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-600 border border-slate-100">
                      {coord.notes}
                    </p>
                  )}

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[11px] text-slate-400">
                      Cadastro: {formatDateBR(coord.createdAt.split('T')[0])}
                    </span>

                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold text-rose-600">Excluir coordenador?</span>
                        <button
                          onClick={() => handleConfirmDelete(coord.id)}
                          className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-700"
                        >
                          Confirmar
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-200"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleToggleActive(coord)}
                          title={coord.isActive ? 'Desativar acesso' : 'Reativar acesso'}
                          className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                            coord.isActive
                              ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          }`}
                        >
                          <Power className="h-3.5 w-3.5" />
                          <span>{coord.isActive ? 'Bloquear' : 'Ativar'}</span>
                        </button>
                        <button
                          onClick={() => openEditModal(coord)}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Editar</span>
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(coord.id)}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Excluir</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Team Audit History Section */}
      <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <History className="h-5 w-5 text-orange-600 shrink-0" />
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Auditoria & Ações da Equipe
              </h2>
              <p className="text-xs text-slate-500">
                Veja exatamente quem adicionou, editou ou removeu viagens, viajantes, avisos e lançamentos
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <select
              value={auditActorFilter}
              onChange={e => setAuditActorFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-orange-500 focus:outline-hidden"
            >
              <option value="ALL">Todos os operadores</option>
              <option value="ADMIN">Somente Admin Geral</option>
              {coordinators.map(c => (
                <option key={c.id} value={c.id}>
                  {c.fullName} ({formatCPF(c.cpf)})
                </option>
              ))}
            </select>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={auditKeyword}
                onChange={e => setAuditKeyword(e.target.value)}
                placeholder="Filtrar ação ou detalhe..."
                className="w-full sm:w-56 rounded-xl border border-slate-200 py-2 pl-8 pr-3 text-xs focus:border-orange-500 focus:outline-hidden"
              />
            </div>
          </div>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
          {filteredAuditLogs.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              Nenhum registro de auditoria encontrado para esse filtro.
            </p>
          ) : (
            filteredAuditLogs.map(log => {
              const dt = new Date(log.timestamp);
              const dateStr = dt.toLocaleDateString('pt-BR');
              const timeStr = dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
              const isOperator = log.userRole === 'operador';

              return (
                <div key={log.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-slate-900">{log.action}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isOperator
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-orange-100 text-orange-800'
                        }`}
                      >
                        {isOperator ? 'Coordenador' : 'Admin Geral'}
                      </span>
                    </div>
                    <p className="text-slate-600 break-words">{log.details}</p>
                  </div>

                  <div className="sm:text-right shrink-0 text-[11px] text-slate-500">
                    <div className="font-bold text-slate-800">{log.user}</div>
                    {log.userCpf && <div className="font-mono text-slate-500">CPF: {log.userCpf}</div>}
                    <div className="text-slate-400">
                      {dateStr} às {timeStr}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Create / Edit Coordinator Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs overflow-y-auto">
          <div className="relative my-8 w-full max-w-2xl rounded-3xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 bg-slate-50/70">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-600 text-white">
                  <UserPlus className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {editingCoordinator ? 'Editar Coordenador' : 'Cadastrar Novo Coordenador'}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Preencha nome, CPF e dados pessoais do coordenador
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
              {/* Access info box */}
              <div className="rounded-2xl border border-orange-200 bg-orange-50/80 p-3.5 text-xs text-orange-900 flex items-start gap-2.5">
                <ShieldCheck className="h-4 w-4 text-orange-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Credenciais automáticas de acesso:</span>{' '}
                  o coordenador entrará no sistema informando o <strong>CPF cadastrado</strong> e a senha padrão{' '}
                  <code className="rounded bg-white px-1.5 py-0.5 font-bold text-orange-700 border border-orange-200">
                    admin
                  </code>
                  .
                </div>
              </div>

              {formError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
                  {formError}
                </div>
              )}

              {/* Profile Photo */}
              <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                <TravelerAvatar photoUrl={form.photoUrl} name={form.fullName} size="lg" />
                <div className="flex-1 space-y-1.5">
                  <p className="text-xs font-bold text-slate-800">Foto do Coordenador (Opcional)</p>
                  <p className="text-[11px] text-slate-500">
                    Facilita a identificação na equipe e nos registros de operação.
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    <label className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                      <Camera className="h-3.5 w-3.5 text-orange-600" />
                      <span>{form.photoUrl ? 'Trocar foto' : 'Enviar foto'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </label>
                    {form.photoUrl && (
                      <button
                        type="button"
                        onClick={() => setForm(prev => ({ ...prev, photoUrl: '' }))}
                        className="text-xs font-semibold text-rose-600 hover:underline"
                      >
                        Remover
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Mandatory Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                <div className="sm:col-span-7">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Nome Completo *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.fullName}
                    onChange={e => setForm(prev => ({ ...prev, fullName: e.target.value }))}
                    placeholder="Ex: Maria Aparecida Silva"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs sm:text-sm focus:border-orange-500 focus:outline-hidden"
                  />
                </div>

                <div className="sm:col-span-5">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    CPF (Login de Acesso) *
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    maxLength={14}
                    value={form.cpf}
                    onChange={e => setForm(prev => ({ ...prev, cpf: formatCPF(e.target.value) }))}
                    placeholder="000.000.000-00"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs sm:text-sm font-mono focus:border-orange-500 focus:outline-hidden"
                  />
                </div>
              </div>

              {/* Personal Data */}
              <div className="space-y-4 pt-2 border-t border-slate-100">
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                  Dados Pessoais do Coordenador
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Telefone / WhatsApp
                    </label>
                    <input
                      type="text"
                      value={form.phone}
                      onChange={e => setForm(prev => ({ ...prev, phone: e.target.value }))}
                      placeholder="(00) 00000-0000"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm focus:border-orange-500 focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      E-mail
                    </label>
                    <input
                      type="email"
                      value={form.email}
                      onChange={e => setForm(prev => ({ ...prev, email: e.target.value }))}
                      placeholder="coordenador@email.com"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm focus:border-orange-500 focus:outline-hidden"
                    />
                  </div>
                </div>

                <LocationSelector
                  stateValue={form.state}
                  cityValue={form.city}
                  onChangeState={uf => setForm(prev => ({ ...prev, state: uf }))}
                  onChangeCity={city => setForm(prev => ({ ...prev, city }))}
                  required={false}
                />

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-9">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Endereço / Rua
                    </label>
                    <input
                      type="text"
                      value={form.address}
                      onChange={e => setForm(prev => ({ ...prev, address: e.target.value }))}
                      placeholder="Rua, Avenida, Bairro..."
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm focus:border-orange-500 focus:outline-hidden"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Número
                    </label>
                    <input
                      type="text"
                      value={form.addressNumber}
                      onChange={e => setForm(prev => ({ ...prev, addressNumber: e.target.value }))}
                      placeholder="Ex: 120"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm focus:border-orange-500 focus:outline-hidden"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Função / Observações
                  </label>
                  <textarea
                    rows={2}
                    value={form.notes}
                    onChange={e => setForm(prev => ({ ...prev, notes: e.target.value }))}
                    placeholder="Ex: Coordenador de embarque e atendimento em campo..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm focus:border-orange-500 focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-orange-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-orange-700"
                >
                  {editingCoordinator ? 'Salvar Alterações' : 'Cadastrar Coordenador'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

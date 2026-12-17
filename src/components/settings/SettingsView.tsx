import React, { useState } from 'react';
import {
  Building,
  Upload,
  History,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

function parseLegacyBankFields(agency?: string, account?: string) {
  if (agency && agency.trim()) {
    return { bankAgency: agency, bankAccount: account || '' };
  }
  const raw = (account || '').trim();
  const match = raw.match(/^Ag[:.\s]*([^\s/]+)\s*\/\s*C[Cc]?[:.\s]*(.+)$/i);
  if (match) {
    return { bankAgency: match[1].trim(), bankAccount: match[2].trim() };
  }
  return { bankAgency: agency || '', bankAccount: raw };
}

export const SettingsView: React.FC = () => {
  const {
    settings,
    updateSettings,
    canAccessFinancial,
    auditLogs,
    coordinators,
  } = useApp();

  const initialBank = parseLegacyBankFields(settings.bankAgency, settings.bankAccount);

  const [agencyName, setAgencyName] = useState(settings.agencyName);
  const [cnpj, setCnpj] = useState(settings.cnpj);
  const [phone, setPhone] = useState(settings.phone);
  const [whatsapp, setWhatsapp] = useState(settings.whatsapp);
  const [email, setEmail] = useState(settings.email);
  const [address, setAddress] = useState(settings.address);
  const [city, setCity] = useState(settings.city);
  const [state, setState] = useState(settings.state);
  const [pixKey, setPixKey] = useState(settings.pixKey);
  const [pixKeyType, setPixKeyType] = useState(settings.pixKeyType);
  const [bankName, setBankName] = useState(settings.bankName);
  const [bankAgency, setBankAgency] = useState(initialBank.bankAgency);
  const [bankAccount, setBankAccount] = useState(initialBank.bankAccount);
  const [logoUrl, setLogoUrl] = useState(settings.logoUrl || '');
  const [terms, setTerms] = useState(settings.termsAndConditions || '');
  const [expirationHours, setExpirationHours] = useState(settings.pendingReservationExpirationHours || 48);

  const [saveSuccess, setSaveSuccess] = useState(false);
  const [auditUserFilter, setAuditUserFilter] = useState('ALL');
  const [auditSearch, setAuditSearch] = useState('');

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          setLogoUrl(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveAgencySettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      agencyName,
      cnpj,
      phone,
      whatsapp,
      email,
      address,
      city,
      state,
      pixKey,
      pixKeyType,
      bankName,
      bankAgency,
      bankAccount,
      logoUrl,
      termsAndConditions: terms,
      pendingReservationExpirationHours: Number(expirationHours),
    });
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2500);
  };

  return (
    <div className="space-y-8 pb-16 max-w-5xl">
      <div>
        <h2 className="text-lg font-bold text-slate-900 tracking-tight">
          Configurações da Agência
        </h2>
        <p className="text-xs text-slate-500">
          Dados institucionais, chave Pix de recebimento, conta bancária e registro de auditoria
        </p>
      </div>

      {/* SECTION 1: DADOS DA AGÊNCIA & LOGO */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-6">
        <div className="flex items-center gap-2.5 pb-2 border-b border-slate-100">
          <Building className="h-5 w-5 text-orange-600" />
          <h3 className="font-bold text-base text-slate-900">
            Identidade Oficial da Raon System
          </h3>
        </div>

        <form onSubmit={handleSaveAgencySettings} className="space-y-6">
          {/* Logo Upload Section */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Logo Oficial da Raon System
            </label>
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-xs flex items-center justify-center">
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt="Logo Raon System"
                    className="h-full w-full object-cover"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                ) : (
                  <span className="font-extrabold text-orange-600 text-xl">RS</span>
                )}
              </div>

              <div className="space-y-1.5 text-center sm:text-left">
                <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer hover:bg-slate-50 transition-colors shadow-xs">
                  <Upload className="h-4 w-4 text-slate-500" />
                  <span>Substituir Logo (PNG ou JPG)</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                </label>
                <p className="text-[11px] text-slate-400">
                  Recomendado imagem quadrada com fundo transparente ou escuro.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nome Comercial da Agência
              </label>
              <input
                type="text"
                value={agencyName}
                onChange={e => setAgencyName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 p-2.5 text-xs focus:border-orange-500 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">CNPJ</label>
              <input
                type="text"
                value={cnpj}
                onChange={e => setCnpj(e.target.value)}
                className="w-full rounded-xl border border-slate-200 p-2.5 text-xs focus:border-orange-500 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                WhatsApp Oficial
              </label>
              <input
                type="text"
                value={whatsapp}
                onChange={e => setWhatsapp(e.target.value)}
                className="w-full rounded-xl border border-slate-200 p-2.5 text-xs focus:border-orange-500 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Telefone Fixo
              </label>
              <input
                type="text"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-200 p-2.5 text-xs focus:border-orange-500 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">E-mail</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-200 p-2.5 text-xs focus:border-orange-500 focus:outline-hidden"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Endereço</label>
              <input
                type="text"
                value={address}
                onChange={e => setAddress(e.target.value)}
                className="w-full rounded-xl border border-slate-200 p-2.5 text-xs focus:border-orange-500 focus:outline-hidden"
              />
            </div>

            <div className="flex gap-2">
              <div className="flex-1">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Cidade</label>
                <input
                  type="text"
                  value={city}
                  onChange={e => setCity(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 p-2 text-xs focus:border-orange-500 focus:outline-hidden"
                />
              </div>
              <div className="w-14">
                <label className="block text-xs font-semibold text-slate-700 mb-1">UF</label>
                <input
                  type="text"
                  maxLength={2}
                  value={state}
                  onChange={e => setState(e.target.value.toUpperCase())}
                  className="w-full rounded-xl border border-slate-200 p-2 text-xs text-center focus:border-orange-500 focus:outline-hidden"
                />
              </div>
            </div>
          </div>

          {/* Dados Bancários & Pix (Oculto para Raon Admin) */}
          {canAccessFinancial ? (
            <div className="pt-4 border-t border-slate-100">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3">
                Dados para Recebimento Pix & Depósito
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tipo da Chave Pix
                  </label>
                  <select
                    value={pixKeyType}
                    onChange={e => setPixKeyType(e.target.value as any)}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-xs bg-white"
                  >
                    <option value="CNPJ">CNPJ</option>
                    <option value="CPF">CPF</option>
                    <option value="Email">E-mail</option>
                    <option value="Telefone">Telefone</option>
                    <option value="Aleatória">Chave Aleatória</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Chave Pix Oficial
                  </label>
                  <input
                    type="text"
                    value={pixKey}
                    onChange={e => setPixKey(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-mono font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Banco</label>
                  <input
                    type="text"
                    value={bankName}
                    onChange={e => setBankName(e.target.value)}
                    placeholder="Ex: Nubank, Banco do Brasil..."
                    className="w-full rounded-xl border border-slate-200 p-2 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Agência
                  </label>
                  <input
                    type="text"
                    value={bankAgency}
                    onChange={e => setBankAgency(e.target.value)}
                    placeholder="Ex: 0001"
                    className="w-full rounded-xl border border-slate-200 p-2 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Conta Corrente
                  </label>
                  <input
                    type="text"
                    value={bankAccount}
                    onChange={e => setBankAccount(e.target.value)}
                    placeholder="Ex: 12345-6"
                    className="w-full rounded-xl border border-slate-200 p-2 text-xs"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="pt-4 border-t border-slate-100">
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-blue-900">
                <strong>Privacidade Bancária:</strong> Chave Pix e conta bancária de recebimento ficam visíveis apenas para o proprietário desta agência.
              </div>
            </div>
          )}

          {/* Regra de Reserva */}
          <div className="pt-4 border-t border-slate-100">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3">
              Política de Expiração de Reservas Pendentes
            </h4>
            <div className="max-w-xs">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tempo limite para confirmação (Horas)
              </label>
              <input
                type="number"
                min="1"
                value={expirationHours}
                onChange={e => setExpirationHours(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 p-2 text-xs font-semibold tabular-nums"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Inscrições sem validação ou pagamento prévio serão sinalizadas após esse prazo.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            {saveSuccess && (
              <span className="text-xs font-semibold text-emerald-600">
                ✓ Configurações salvas com sucesso!
              </span>
            )}
            <button
              type="submit"
              className="rounded-xl bg-orange-600 px-5 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-orange-700"
            >
              Salvar Dados da Agência
            </button>
          </div>
        </form>
      </div>

      {/* SECTION 2: HISTÓRICO DE AUDITORIA (LOGS RECENTES) */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <History className="h-5 w-5 text-slate-600" />
            <div>
              <h3 className="font-bold text-base text-slate-900">
                Registro de Auditoria & Conformidade LGPD
              </h3>
              <p className="text-xs text-slate-500">
                Rastreabilidade completa de quem realizou cada adição, edição ou exclusão no sistema
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <select
              value={auditUserFilter}
              onChange={e => setAuditUserFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-orange-500 focus:outline-hidden"
            >
              <option value="ALL">Todos os operadores</option>
              <option value="ADMIN">Admin Geral</option>
              {coordinators.map(c => (
                <option key={c.id} value={c.id}>
                  {c.fullName} ({c.cpf})
                </option>
              ))}
            </select>

            <input
              type="text"
              value={auditSearch}
              onChange={e => setAuditSearch(e.target.value)}
              placeholder="Buscar ação ou detalhe..."
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs focus:border-orange-500 focus:outline-hidden"
            />
          </div>
        </div>

        <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 text-xs">
          {auditLogs
            .filter(log => {
              if (auditUserFilter === 'ADMIN' && log.userRole === 'operador') return false;
              if (auditUserFilter !== 'ALL' && auditUserFilter !== 'ADMIN') {
                const coord = coordinators.find(c => c.id === auditUserFilter);
                if (!coord) return false;
                const coordCpfClean = coord.cpf.replace(/\D/g, '');
                const logCpfClean = (log.userCpf || '').replace(/\D/g, '');
                const matchesCpf = Boolean(logCpfClean && logCpfClean === coordCpfClean);
                const matchesName = log.user.trim().toLowerCase() === coord.fullName.trim().toLowerCase();
                if (!matchesCpf && !matchesName) return false;
              }
              const q = auditSearch.trim().toLowerCase();
              if (q) {
                return (
                  log.action.toLowerCase().includes(q) ||
                  log.details.toLowerCase().includes(q) ||
                  log.user.toLowerCase().includes(q) ||
                  (log.userCpf || '').toLowerCase().includes(q)
                );
              }
              return true;
            })
            .slice(0, 100)
            .map(log => {
              const dt = new Date(log.timestamp);
              const dateStr = dt.toLocaleDateString('pt-BR');
              const timeStr = dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
              const isOperator = log.userRole === 'operador';
              return (
                <div key={log.id} className="py-2.5 flex items-start justify-between gap-4">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-800">{log.action}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isOperator ? 'bg-blue-100 text-blue-800' : 'bg-orange-100 text-orange-800'
                        }`}
                      >
                        {isOperator ? 'Coordenador' : 'Admin Geral'}
                      </span>
                    </div>
                    <div className="text-slate-600 break-words">{log.details}</div>
                  </div>
                  <div className="text-[11px] text-slate-400 shrink-0 text-right">
                    <div className="font-semibold text-slate-700">{log.user}</div>
                    {log.userCpf && <div className="font-mono text-slate-500">CPF: {log.userCpf}</div>}
                    <div>
                      {dateStr} às {timeStr}
                    </div>
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
};

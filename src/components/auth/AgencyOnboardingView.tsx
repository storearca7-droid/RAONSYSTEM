import React, { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  ArrowRight,
  LogOut,
  Camera,
  MapPin,
  CreditCard,
  Mail,
  Phone,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { RaonLogo } from '../common/RaonLogo';
import { LocationSelector } from '../common/LocationSelector';
import { AgencySettings } from '../../types';
import {
  formatCNPJ,
  formatCPF,
  formatPhoneBR,
  compressImageFile,
} from '../../lib/utils';

export const AgencyOnboardingView: React.FC = () => {
  const { currentUser, currentAgency, completeAgencyOnboarding, logout } = useApp();

  const [agencyName, setAgencyName] = useState(currentAgency?.agencyName || '');
  const [documentType, setDocumentType] = useState<'CNPJ' | 'CPF'>(
    currentAgency?.documentType || 'CNPJ'
  );
  const [documentNumber, setDocumentNumber] = useState(currentAgency?.documentNumber || '');
  const [contactEmail, setContactEmail] = useState(
    currentAgency?.contactEmail || currentAgency?.ownerEmail || ''
  );
  const [contactPhone, setContactPhone] = useState(
    currentAgency?.contactPhone || currentAgency?.ownerPhone || ''
  );
  const [state, setState] = useState(currentAgency?.state || '');
  const [city, setCity] = useState(currentAgency?.city || '');
  const [address, setAddress] = useState(currentAgency?.address || '');
  const [addressNumber, setAddressNumber] = useState(currentAgency?.addressNumber || '');
  const [logoUrl, setLogoUrl] = useState(currentAgency?.logoUrl || '');

  // Optional financial & operational settings
  const [pixKeyType, setPixKeyType] = useState<AgencySettings['pixKeyType']>('CNPJ');
  const [pixKey, setPixKey] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankAgency, setBankAgency] = useState('');
  const [bankAccount, setBankAccount] = useState('');
  const [termsAndConditions, setTermsAndConditions] = useState(
    'Cancelamentos com até 7 dias de antecedência possuem reembolso conforme política da agência. Vagas transferíveis mediante aviso prévio.'
  );

  const [error, setError] = useState('');
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);

  const handleDocumentChange = (value: string) => {
    setDocumentNumber(documentType === 'CNPJ' ? formatCNPJ(value) : formatCPF(value));
  };

  const handleSwitchDocType = (nextType: 'CNPJ' | 'CPF') => {
    setDocumentType(nextType);
    setDocumentNumber('');
    setPixKeyType(nextType);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingLogo(true);
    try {
      const compressed = await compressImageFile(file, 320);
      setLogoUrl(compressed);
    } catch {
      setError('Não foi possível carregar a imagem da logo.');
    } finally {
      setIsUploadingLogo(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = completeAgencyOnboarding({
      agencyName,
      documentType,
      documentNumber,
      contactEmail,
      contactPhone,
      city,
      state,
      address,
      addressNumber,
      logoUrl,
      pixKey,
      pixKeyType,
      bankName,
      bankAgency,
      bankAccount,
      termsAndConditions,
    });
    if (!res.success) {
      setError(res.message);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F8FF] text-slate-900 flex flex-col">
      <div className="h-1.5 w-full bg-gradient-to-r from-[#FF6B00] via-[#FFA800] to-[#0066FF]" />

      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-blue-100 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <RaonLogo size="sm" />
            <span className="hidden sm:inline text-xs font-semibold text-slate-500">
              Primeiro Acesso · Cadastro da Agência
            </span>
          </div>

          <button
            type="button"
            onClick={logout}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:border-rose-200 hover:text-rose-600 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            <span>Sair</span>
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
        <div className="space-y-6">
          {/* Welcome Banner */}
          <div className="rounded-3xl bg-gradient-to-r from-[#071936] via-[#0B234A] to-[#0042A6] p-6 sm:p-8 text-white shadow-lg">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#FFA800]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Assinatura Ativa · Primeiro Acesso</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  Olá, {currentUser?.name?.split(' ')[0]}! Crie sua Agência de Turismo
                </h1>
                <p className="text-xs sm:text-sm text-sky-100/85 max-w-2xl leading-relaxed">
                  Preencha as informações abaixo para personalizar o seu ambiente. Logo após concluir, você terá acesso completo ao painel de viagens, viajantes, parceiros, produtos, coordenadores e financeiro.
                </p>
              </div>
              {currentAgency?.planName && (
                <div className="shrink-0 rounded-2xl bg-white/10 border border-white/15 px-4 py-3 text-left sm:text-right">
                  <span className="text-[10px] font-bold uppercase text-sky-200">Plano contratado</span>
                  <p className="text-xs font-extrabold text-white mt-0.5">{currentAgency.planName}</p>
                </div>
              )}
            </div>
          </div>

          {/* Onboarding Form */}
          <form
            onSubmit={handleSubmit}
            className="rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-sm space-y-6"
          >
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-700">
                {error}
              </div>
            )}

            {/* Section 1: Identity & Document */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                <Building2 className="h-5 w-5 text-[#0066FF]" />
                <h2 className="text-base font-extrabold text-slate-900">
                  1. Identificação da Agência
                </h2>
              </div>

              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-2 border-dashed border-blue-200 bg-blue-50/50 flex items-center justify-center">
                  {logoUrl ? (
                    <img
                      src={logoUrl}
                      alt="Logo da agência"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Building2 className="h-8 w-8 text-[#0066FF]/60" />
                  )}
                </div>
                <div className="space-y-1.5">
                  <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-xl border border-blue-200 bg-blue-50/60 px-3.5 py-2 text-xs font-bold text-[#0066FF] hover:bg-blue-100 transition-colors">
                    <Camera className="h-4 w-4" />
                    <span>{isUploadingLogo ? 'Carregando...' : 'Enviar Logo da Agência (opcional)'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                  </label>
                  <p className="text-[11px] text-slate-500">
                    Aparecerá nos relatórios e documentos da sua agência.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nome da Agência de Turismo *
                  </label>
                  <input
                    type="text"
                    required
                    value={agencyName}
                    onChange={e => setAgencyName(e.target.value)}
                    placeholder="Ex: Horizonte Azul Turismo & Excursões"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm font-medium focus:border-[#0066FF] focus:outline-hidden"
                  />
                </div>

                {/* CNPJ or CPF choice */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tipo de Cadastro (CNPJ ou CPF) *
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
                    <button
                      type="button"
                      onClick={() => handleSwitchDocType('CNPJ')}
                      className={`min-h-[38px] rounded-lg text-xs font-bold transition-all ${
                        documentType === 'CNPJ'
                          ? 'bg-[#0066FF] text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      CNPJ (Empresa)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSwitchDocType('CPF')}
                      className={`min-h-[38px] rounded-lg text-xs font-bold transition-all ${
                        documentType === 'CPF'
                          ? 'bg-[#FF6B00] text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      CPF (Autônomo)
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Número do {documentType} *
                  </label>
                  <div className="relative">
                    <CreditCard className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#0066FF]" />
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={documentType === 'CNPJ' ? 18 : 14}
                      value={documentNumber}
                      onChange={e => handleDocumentChange(e.target.value)}
                      placeholder={
                        documentType === 'CNPJ' ? '00.000.000/0000-00' : '000.000.000-00'
                      }
                      className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm font-mono focus:border-[#0066FF] focus:outline-hidden"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Section 2: Contact & Location */}
            <div className="space-y-4 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                <MapPin className="h-5 w-5 text-[#FF6B00]" />
                <h2 className="text-base font-extrabold text-slate-900">
                  2. Contato e Localização da Agência
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    E-mail de Contato da Agência *
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#0066FF]" />
                    <input
                      type="email"
                      required
                      value={contactEmail}
                      onChange={e => setContactEmail(e.target.value)}
                      placeholder="atendimento@suaagencia.com.br"
                      className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm focus:border-[#0066FF] focus:outline-hidden"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Número de Contato / WhatsApp Oficial *
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#0066FF]" />
                    <input
                      type="tel"
                      required
                      value={contactPhone}
                      onChange={e => setContactPhone(formatPhoneBR(e.target.value))}
                      placeholder="(00) 90000-0000"
                      className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm focus:border-[#0066FF] focus:outline-hidden"
                    />
                  </div>
                </div>
              </div>

              {/* Estado & Cidade (auto-puxa cidades pelo estado) */}
              <LocationSelector
                stateValue={state}
                cityValue={city}
                onChangeState={setState}
                onChangeCity={setCity}
                required
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Endereço / Rua / Avenida
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={e => setAddress(e.target.value)}
                    placeholder="Ex: Av. Principal, Bairro Centro"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#0066FF] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Número
                  </label>
                  <input
                    type="text"
                    value={addressNumber}
                    onChange={e => setAddressNumber(e.target.value)}
                    placeholder="Ex: 450"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#0066FF] focus:outline-hidden"
                  />
                </div>
              </div>
            </div>

            {/* Section 3: Optional Receiving & Terms */}
            <div className="space-y-4 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                <Wallet className="h-5 w-5 text-emerald-600" />
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    3. Dados de Recebimento dos Viajantes (Opcional agora)
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Você poderá editar ou preencher depois na aba Configurações.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tipo de Chave Pix
                  </label>
                  <select
                    value={pixKeyType}
                    onChange={e => setPixKeyType(e.target.value as AgencySettings['pixKeyType'])}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800 focus:border-[#0066FF] focus:outline-hidden"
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
                    Chave Pix da Agência (para receber pagamentos de viagens)
                  </label>
                  <input
                    type="text"
                    value={pixKey}
                    onChange={e => setPixKey(e.target.value)}
                    placeholder="Informe a chave Pix da sua agência"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono focus:border-[#0066FF] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Banco</label>
                  <input
                    type="text"
                    value={bankName}
                    onChange={e => setBankName(e.target.value)}
                    placeholder="Ex: Nubank, Banco do Brasil..."
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#0066FF] focus:outline-hidden"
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
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#0066FF] focus:outline-hidden"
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
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#0066FF] focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Política / Termos Padrão de Reserva da Agência
                </label>
                <textarea
                  rows={2}
                  value={termsAndConditions}
                  onChange={e => setTermsAndConditions(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs focus:border-[#0066FF] focus:outline-hidden"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>Tudo pronto para começar a cadastrar suas viagens!</span>
              </div>

              <button
                type="submit"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#FF6B00] to-[#FF9500] px-6 py-3 text-sm font-extrabold text-white shadow-md hover:from-[#E55A00] hover:to-[#FF8500] transition-all active:scale-[0.98]"
              >
                <span>Concluir e Acessar o Sistema</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
};

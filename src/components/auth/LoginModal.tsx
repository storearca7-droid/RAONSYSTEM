import React, { useState } from 'react';
import { Lock, Mail, CreditCard, ArrowRight, ShieldCheck, UserCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatCPF } from '../../lib/utils';
import { RaonLogo } from '../common/RaonLogo';

export const LoginModal: React.FC = () => {
  const { login } = useApp();
  const [mode, setMode] = useState<'admin' | 'coordinator'>('admin');
  const [email, setEmail] = useState('somosraon@gmail.com');
  const [cpf, setCpf] = useState('');
  const [password, setPassword] = useState('••••••••');
  const [error, setError] = useState('');

  const handleModeChange = (nextMode: 'admin' | 'coordinator') => {
    setMode(nextMode);
    setError('');
    if (nextMode === 'coordinator') {
      setPassword('');
    } else {
      setPassword('••••••••');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'admin') {
      if (!email.trim()) {
        setError('Informe o e-mail do administrador geral.');
        return;
      }
      const res = login(email, password, 'admin');
      if (!res.success) {
        setError(res.message || 'Credenciais de administrador incorretas.');
      }
      return;
    }

    const cleanCpf = cpf.replace(/\D/g, '');
    if (cleanCpf.length !== 11) {
      setError('Informe o CPF completo do coordenador (11 dígitos).');
      return;
    }
    if (!password.trim()) {
      setError('Informe a senha de acesso do coordenador.');
      return;
    }
    const res = login(cleanCpf, password, 'coordinator');
    if (!res.success) {
      setError(res.message || 'CPF ou senha inválidos.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-[#071936] via-[#0C264F] to-[#071936] p-4 backdrop-blur-md">
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl border border-blue-100">
        <div className="h-1.5 w-full bg-gradient-to-r from-[#FF6B00] via-[#FFA800] to-[#0066FF]" />
        <div className="p-6 sm:p-8 space-y-6">
          {/* Brand Lockup with Uploaded Logo */}
          <div className="text-center space-y-2.5">
            <div className="flex justify-center">
              <RaonLogo size="lg" />
            </div>
            <p className="text-xs font-extrabold text-[#0066FF] uppercase tracking-wider">
              Acesso Restrito à Equipe
            </p>
            <p className="text-xs text-slate-500">
              Painel de gestão de viagens, viajantes, produtos e financeiro.
            </p>
          </div>

          {/* Mode Selector Tabs */}
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => handleModeChange('admin')}
              className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition-all ${
                mode === 'admin'
                  ? 'bg-gradient-to-r from-[#FF6B00] to-[#FF9500] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className={`h-4 w-4 ${mode === 'admin' ? 'text-white' : 'text-[#FF6B00]'}`} />
              <span>Admin Geral</span>
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('coordinator')}
              className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition-all ${
                mode === 'coordinator'
                  ? 'bg-gradient-to-r from-[#0066FF] to-[#0099FF] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserCheck className={`h-4 w-4 ${mode === 'coordinator' ? 'text-white' : 'text-[#0066FF]'}`} />
              <span>Coordenador (CPF)</span>
            </button>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 font-semibold">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'admin' ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  E-mail do Administrador Geral
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#0066FF]" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="admin@agencia.com"
                    className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm focus:border-[#0066FF] focus:outline-hidden"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  CPF do Coordenador
                </label>
                <div className="relative">
                  <CreditCard className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#0066FF]" />
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    maxLength={14}
                    value={cpf}
                    onChange={e => setCpf(formatCPF(e.target.value))}
                    placeholder="000.000.000-00"
                    className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm font-mono focus:border-[#0066FF] focus:outline-hidden"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Senha de Acesso
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#0066FF]" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder={mode === 'coordinator' ? 'Digite a senha (padrão: admin)' : '••••••••'}
                  className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm focus:border-[#0066FF] focus:outline-hidden"
                />
              </div>
              {mode === 'coordinator' && (
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Use seu <strong>CPF</strong> cadastrado pelo Admin Geral e a senha padrão{' '}
                  <code className="rounded bg-blue-50 px-1.5 py-0.5 font-bold text-[#0066FF]">admin</code>.
                </p>
              )}
            </div>

            <button
              type="submit"
              className={`w-full flex min-h-[48px] items-center justify-center gap-2 rounded-xl py-3 text-sm font-extrabold text-white shadow-md transition-all active:scale-[0.98] ${
                mode === 'admin'
                  ? 'bg-gradient-to-r from-[#FF6B00] to-[#FF9500] hover:from-[#E55A00] hover:to-[#FF8500]'
                  : 'bg-gradient-to-r from-[#0066FF] to-[#0099FF] hover:from-[#0052CC] hover:to-[#0088EE]'
              }`}
            >
              <span>{mode === 'admin' ? 'Entrar como Admin Geral' : 'Entrar como Coordenador'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-[#0066FF]" />
            <span>Todas as ações ficam registradas na auditoria do sistema</span>
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { Lock, Mail, CreditCard, ArrowRight, ShieldCheck, UserCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatCPF } from '../../lib/utils';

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md">
      <div className="relative w-full max-w-md rounded-3xl bg-white p-8 shadow-2xl space-y-6">
        {/* Brand Lockup */}
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-600 font-black text-white text-xl shadow-md">
            RS
          </div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
            RAON SYSTEM
          </h2>
          <p className="text-xs font-semibold text-orange-600 uppercase tracking-wider">
            Acesso Restrito à Equipe
          </p>
          <p className="text-xs text-slate-500">
            Painel interno de gestão de viagens, viajantes, produtos e financeiro.
          </p>
        </div>

        {/* Mode Selector Tabs */}
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => handleModeChange('admin')}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition-all ${
              mode === 'admin'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <ShieldCheck className={`h-4 w-4 ${mode === 'admin' ? 'text-orange-600' : 'text-slate-400'}`} />
            <span>Admin Geral</span>
          </button>
          <button
            type="button"
            onClick={() => handleModeChange('coordinator')}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition-all ${
              mode === 'coordinator'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <UserCheck className={`h-4 w-4 ${mode === 'coordinator' ? 'text-orange-600' : 'text-slate-400'}`} />
            <span>Coordenador (CPF)</span>
          </button>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 font-medium">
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
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="admin@agencia.com"
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-xs sm:text-sm focus:border-orange-500 focus:outline-hidden"
                />
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                CPF do Coordenador
              </label>
              <div className="relative">
                <CreditCard className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={14}
                  value={cpf}
                  onChange={e => setCpf(formatCPF(e.target.value))}
                  placeholder="000.000.000-00"
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-xs sm:text-sm focus:border-orange-500 focus:outline-hidden"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Senha de Acesso
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="password"
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder={mode === 'coordinator' ? 'Digite a senha (padrão: admin)' : '••••••••'}
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-xs sm:text-sm focus:border-orange-500 focus:outline-hidden"
              />
            </div>
            {mode === 'coordinator' && (
              <p className="mt-1.5 text-[11px] text-slate-500">
                Use seu <strong>CPF</strong> cadastrado pelo Admin Geral e a senha padrão{' '}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-bold text-slate-700">admin</code>.
              </p>
            )}
          </div>

          <button
            type="submit"
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-orange-600 py-3 text-xs sm:text-sm font-bold text-white shadow-md hover:bg-orange-700 transition-colors"
          >
            <span>{mode === 'admin' ? 'Entrar como Admin Geral' : 'Entrar como Coordenador'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="pt-2 border-t border-slate-100 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          <span>Todas as ações ficam registradas na auditoria do sistema</span>
        </div>
      </div>
    </div>
  );
};

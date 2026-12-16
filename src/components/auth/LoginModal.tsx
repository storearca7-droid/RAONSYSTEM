import React, { useState } from 'react';
import {
  Lock,
  Mail,
  CreditCard,
  ArrowRight,
  ShieldCheck,
  UserCheck,
  CheckCircle2,
  KeyRound,
  Building2,
  ArrowLeft,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatCPF, formatBRL, buildWhatsAppLink } from '../../lib/utils';
import { RaonLogo } from '../common/RaonLogo';
import { WhatsAppIcon } from '../common/WhatsAppIcon';
import { BackgroundAirplanes } from '../common/BackgroundAirplanes';

export const LoginModal: React.FC = () => {
  const {
    login,
    setAuthScreen,
    saasConfig,
    hasRaonAdminPassword,
    setupRaonAdminPassword,
    resetPasswordByEmail,
  } = useApp();

  const [mode, setMode] = useState<'admin' | 'coordinator'>('admin');
  const [identifier, setIdentifier] = useState('');
  const [cpf, setCpf] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [needsPayment, setNeedsPayment] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Forgot Password State
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotVerify, setForgotVerify] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotFeedback, setForgotFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // First-run Raon Admin master password setup state
  const [showRaonSetup, setShowRaonSetup] = useState(false);
  const [raonNewPwd, setRaonNewPwd] = useState('');
  const [raonConfirmPwd, setRaonConfirmPwd] = useState('');
  const [raonSetupFeedback, setRaonSetupFeedback] = useState('');

  const isEnteringRaonAdmin = identifier.trim().toLowerCase() === 'somosraon@gmail.com';
  const monthlyCandidates = saasConfig.plans
    .map(p => (typeof p.recurringMonthly === 'number' && p.recurringMonthly > 0 ? p.recurringMonthly : p.price))
    .filter(v => v >= 10);
  const lowestPrice = monthlyCandidates.length > 0 ? Math.min(...monthlyCandidates) : 69.9;

  const handleModeChange = (nextMode: 'admin' | 'coordinator') => {
    setMode(nextMode);
    setError('');
    setNeedsPayment(false);
    setPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNeedsPayment(false);

    if (mode === 'admin') {
      if (!identifier.trim()) {
        setError('Informe seu e-mail ou login de acesso.');
        return;
      }
      if (!password.trim()) {
        if (isEnteringRaonAdmin && !hasRaonAdminPassword) {
          setShowRaonSetup(true);
          return;
        }
        setError('Informe sua senha.');
        return;
      }
      setIsSubmitting(true);
      const res = await login(identifier, password, 'admin');
      setIsSubmitting(false);
      if (!res.success) {
        if (res.needsSetup && isEnteringRaonAdmin) {
          setRaonNewPwd(password);
          setRaonConfirmPwd(password);
          setShowRaonSetup(true);
          return;
        }
        setError(res.message || 'E-mail ou senha incorretos.');
        if (res.needsPayment) {
          setNeedsPayment(true);
        }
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
    setIsSubmitting(true);
    const res = await login(cleanCpf, password, 'coordinator');
    setIsSubmitting(false);
    if (!res.success) {
      setError(res.message || 'CPF ou senha inválidos.');
    }
  };

  const handleRaonAdminClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setRaonSetupFeedback('');
    if (raonNewPwd.trim().length < 4) {
      setRaonSetupFeedback('Crie uma senha com pelo menos 4 caracteres.');
      return;
    }
    if (raonNewPwd !== raonConfirmPwd) {
      setRaonSetupFeedback('A confirmação da senha não confere.');
      return;
    }
    const res = await setupRaonAdminPassword(raonNewPwd);
    if (!res.success) {
      setRaonSetupFeedback(res.message);
      return;
    }
    setShowRaonSetup(false);
    setPassword(raonNewPwd);
    await login('somosraon@gmail.com', raonNewPwd, 'admin');
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotFeedback(null);
    const res = await resetPasswordByEmail(forgotEmail, forgotVerify, forgotNewPassword);
    setForgotFeedback({
      type: res.success ? 'success' : 'error',
      text: res.message,
    });
    if (res.success) {
      setIdentifier(forgotEmail);
      setPassword('');
    }
  };

  return (
    <div className="relative min-h-screen bg-[#F4F8FF] text-slate-900 flex flex-col overflow-x-hidden">
      {/* Medium drifting airplanes behind page content */}
      <BackgroundAirplanes />

      {/* Accent Top Bar */}
      <div className="relative z-10 h-1.5 w-full bg-gradient-to-r from-[#FF6B00] via-[#FFA800] to-[#0066FF]" />

      {/* Top Navigation Contract (3 zones) */}
      <header className="sticky top-0 z-30 border-b border-blue-100 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-2 shrink-0">
            <RaonLogo size="sm" />
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setAuthScreen('checkout')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#FF9500] px-3.5 sm:px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:from-[#E55A00] hover:to-[#FF8500] transition-all whitespace-nowrap"
            >
              <span>Quero ser cliente</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content: "Já sou cliente" as dominant focal point + "Quero ser cliente" CTA */}
      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-6 sm:px-6 lg:py-10">
        <div className="grid w-full grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* PRIMARY FOCAL CARD (Left / Top): JÁ SOU CLIENTE */}
          <section className="lg:col-span-7 flex flex-col justify-center rounded-3xl border border-blue-100/90 bg-white/95 backdrop-blur-xs p-6 sm:p-8 lg:p-10 shadow-xl shadow-blue-950/5">
            {showForgotModal ? (
              <div className="space-y-5">
                <button
                  type="button"
                  onClick={() => {
                    setShowForgotModal(false);
                    setForgotFeedback(null);
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-bold text-[#0066FF] hover:underline"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Voltar para o login</span>
                </button>

                <div>
                  <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                    Esqueci minha senha
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 mt-1">
                    Informe seu e-mail cadastrado e os últimos dígitos do seu WhatsApp/telefone ou CNPJ/CPF da agência para redefinir sua senha.
                  </p>
                </div>

                {forgotFeedback && (
                  <div
                    className={`rounded-xl border p-3.5 text-xs font-semibold ${
                      forgotFeedback.type === 'success'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-rose-200 bg-rose-50 text-rose-700'
                    }`}
                  >
                    {forgotFeedback.text}
                  </div>
                )}

                <form onSubmit={handleForgotSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      E-mail cadastrado
                    </label>
                    <input
                      type="email"
                      required
                      value={forgotEmail}
                      onChange={e => setForgotEmail(e.target.value)}
                      placeholder="contato@suaagencia.com.br"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm focus:border-[#0066FF] focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Confirme os últimos 4+ dígitos do WhatsApp ou o CNPJ/CPF cadastrado
                    </label>
                    <input
                      type="text"
                      required
                      value={forgotVerify}
                      onChange={e => setForgotVerify(e.target.value)}
                      placeholder="Ex: 1020 ou CNPJ/CPF"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm focus:border-[#0066FF] focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nova Senha
                    </label>
                    <input
                      type="password"
                      required
                      minLength={4}
                      value={forgotNewPassword}
                      onChange={e => setForgotNewPassword(e.target.value)}
                      placeholder="Crie sua nova senha"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm focus:border-[#0066FF] focus:outline-hidden"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0066FF] to-[#0099FF] py-3 text-sm font-extrabold text-white shadow-md hover:from-[#0052CC] hover:to-[#0088EE]"
                  >
                    <KeyRound className="h-4 w-4" />
                    <span>Redefinir Senha Agora</span>
                  </button>
                </form>
              </div>
            ) : showRaonSetup ? (
              <div className="space-y-5">
                <button
                  type="button"
                  onClick={() => setShowRaonSetup(false)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-bold text-[#0066FF] hover:underline"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Voltar</span>
                </button>

                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#FF6B00]">
                    Configuração Inicial do Administrador Geral
                  </span>
                  <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1">
                    Definir Senha Mestra Raon Admin
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 mt-1">
                    Crie a senha de acesso para <strong>somosraon@gmail.com</strong> gerenciar todas as agências da plataforma (com sigilo financeiro preservado).
                  </p>
                </div>

                {raonSetupFeedback && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
                    {raonSetupFeedback}
                  </div>
                )}

                <form onSubmit={handleRaonAdminClaim} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nova Senha do Raon Admin
                    </label>
                    <input
                      type="password"
                      required
                      minLength={4}
                      value={raonNewPwd}
                      onChange={e => setRaonNewPwd(e.target.value)}
                      placeholder="Mínimo 4 caracteres"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm focus:border-[#0066FF] focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Confirmar Senha
                    </label>
                    <input
                      type="password"
                      required
                      minLength={4}
                      value={raonConfirmPwd}
                      onChange={e => setRaonConfirmPwd(e.target.value)}
                      placeholder="Repita a senha"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm focus:border-[#0066FF] focus:outline-hidden"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#FF9500] py-3 text-sm font-extrabold text-white shadow-md"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>Salvar Senha e Acessar Painel Geral</span>
                  </button>
                </form>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Headline */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#0066FF]">
                      Já sou cliente
                    </span>
                    <button
                      type="button"
                      onClick={() => setAuthScreen('checkout')}
                      className="text-xs font-bold text-[#FF6B00] hover:underline lg:hidden"
                    >
                      Não tem conta? Quero ser cliente →
                    </button>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 [text-wrap:balance]">
                    Acesse o painel da sua agência de viagens
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500">
                    Entre com seu login ou e-mail cadastrado para gerir viagens, viajantes, parceiros, produtos e financeiro.
                  </p>
                </div>

                {/* Role Tabs */}
                <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => handleModeChange('admin')}
                    className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition-all ${
                      mode === 'admin'
                        ? 'bg-gradient-to-r from-[#0066FF] to-[#0099FF] text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Building2 className={`h-4 w-4 ${mode === 'admin' ? 'text-white' : 'text-[#0066FF]'}`} />
                    <span>Agência / Admin</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModeChange('coordinator')}
                    className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition-all ${
                      mode === 'coordinator'
                        ? 'bg-gradient-to-r from-[#FF6B00] to-[#FF9500] text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <UserCheck className={`h-4 w-4 ${mode === 'coordinator' ? 'text-white' : 'text-[#FF6B00]'}`} />
                    <span>Coordenador (CPF)</span>
                  </button>
                </div>

                {error && (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-700 font-semibold space-y-2">
                    <p>{error}</p>
                    {needsPayment && (
                      <button
                        type="button"
                        onClick={() => setAuthScreen('checkout')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF6B00] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#E55A00]"
                      >
                        <span>Ir para página de pagamento</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  {mode === 'admin' ? (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Login ou E-mail da Agência
                      </label>
                      <div className="relative">
                        <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#0066FF]" />
                        <input
                          type="email"
                          required
                          value={identifier}
                          onChange={e => setIdentifier(e.target.value)}
                          placeholder="seuemail@suaagencia.com.br"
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
                        <CreditCard className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#FF6B00]" />
                        <input
                          type="text"
                          inputMode="numeric"
                          required
                          maxLength={14}
                          value={cpf}
                          onChange={e => setCpf(formatCPF(e.target.value))}
                          placeholder="000.000.000-00"
                          className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm font-mono focus:border-[#FF6B00] focus:outline-hidden"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-semibold text-slate-700">
                        Senha de Acesso
                      </label>
                      {mode === 'admin' && (
                        <button
                          type="button"
                          onClick={() => {
                            setForgotEmail(identifier);
                            setForgotFeedback(null);
                            setShowForgotModal(true);
                          }}
                          className="text-xs font-bold text-[#0066FF] hover:underline"
                        >
                          Esqueci minha senha
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#0066FF]" />
                      <input
                        type="password"
                        required={!isEnteringRaonAdmin || hasRaonAdminPassword}
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        placeholder={
                          mode === 'coordinator'
                            ? 'Digite a senha (padrão: admin)'
                            : 'Digite sua senha'
                        }
                        className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm focus:border-[#0066FF] focus:outline-hidden"
                      />
                    </div>
                    {mode === 'coordinator' && (
                      <p className="mt-1.5 text-[11px] text-slate-500">
                        Coordenadores acessam com seu <strong>CPF</strong> cadastrado pela agência e a senha padrão{' '}
                        <code className="rounded bg-blue-50 px-1.5 py-0.5 font-bold text-[#0066FF]">admin</code>.
                      </p>
                    )}
                    {mode === 'admin' && isEnteringRaonAdmin && !hasRaonAdminPassword && (
                      <div className="mt-2 rounded-xl border border-orange-200 bg-orange-50 px-3 py-2 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-orange-900">
                          Primeiro acesso Raon Admin detectado.
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowRaonSetup(true)}
                          className="text-[11px] font-extrabold text-[#FF6B00] hover:underline shrink-0"
                        >
                          Definir Senha Mestra →
                        </button>
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className={`w-full flex min-h-[48px] items-center justify-center gap-2 rounded-xl py-3 text-sm font-extrabold text-white shadow-md transition-all active:scale-[0.98] disabled:opacity-60 ${
                      mode === 'admin'
                        ? 'bg-gradient-to-r from-[#0066FF] to-[#0099FF] hover:from-[#0052CC] hover:to-[#0088EE]'
                        : 'bg-gradient-to-r from-[#FF6B00] to-[#FF9500] hover:from-[#E55A00] hover:to-[#FF8500]'
                    }`}
                  >
                    <span>
                      {isSubmitting
                        ? 'Validando acesso...'
                        : mode === 'admin'
                        ? 'Entrar na Minha Agência'
                        : 'Entrar como Coordenador'}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>

                {/* Quick Helper Shortcuts for First-Time Evaluation */}
                <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-500">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-[#0066FF] shrink-0" />
                    <span>Acesso isolado por agência com auditoria completa</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('admin');
                      setIdentifier('agencia@raonsystem.com.br');
                      setPassword('admin');
                    }}
                    className="font-bold text-[#0066FF] hover:underline text-left sm:text-right"
                  >
                    Preencher agência demo
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* SECONDARY ACQUISITION PANEL (Right / Bottom): QUERO SER CLIENTE */}
          <aside className="relative overflow-hidden lg:col-span-5 flex flex-col justify-between rounded-3xl border border-white/15 bg-gradient-to-br from-[#061530] via-[#0B2552] to-[#0046B8] p-6 sm:p-8 text-white shadow-2xl shadow-blue-950/30">
            {/* Eye-catching ambient glows inside the card */}
            <div className="pointer-events-none absolute -top-20 -right-20 h-56 w-56 rounded-full bg-[#FF6B00]/25 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-[#00B4FF]/25 blur-3xl" />

            <div className="relative z-10 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#FFA800]">
                  <Sparkles className="h-4 w-4 animate-pulse" />
                  Quero ser cliente
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-300">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
                  Plataforma Completa
                </span>
              </div>

              <div className="space-y-2">
                <h2 className="text-xl sm:text-2xl font-extrabold leading-tight [text-wrap:balance]">
                  Ainda não usa o sistema na sua agência de turismo?
                </h2>
                <p className="text-xs sm:text-sm text-sky-100/85 leading-relaxed">
                  Assine agora, libere seu acesso exclusivo e comece a vender viagens com sua própria marca e painel profissional.
                </p>
              </div>

              <ul className="space-y-2.5 text-xs text-sky-50">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-[#FFA800] shrink-0 mt-0.5" />
                  <span>Cadastro da sua própria agência com CNPJ ou CPF, cidade e identidade</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-[#FFA800] shrink-0 mt-0.5" />
                  <span>Link público de vendas com Pix, cartão, boleto e reserva de poltronas Double Deck</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-[#FFA800] shrink-0 mt-0.5" />
                  <span>Portal do Viajante por CPF, avisos urgentes, roteiro do dia e embarque</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-[#FFA800] shrink-0 mt-0.5" />
                  <span>Gestão de viajantes, aniversariantes, parceiros, produtos, coordenadores e financeiro</span>
                </li>
              </ul>

              {/* Highlighted Pricing Card */}
              <div className="relative overflow-hidden rounded-2xl border border-[#FFA800]/60 bg-gradient-to-r from-[#FF6B00]/20 via-white/10 to-[#0066FF]/25 p-4 shadow-lg shadow-orange-950/20">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-bold text-[#FFA800] uppercase tracking-wider">
                      Planos a partir de
                    </span>
                    <p className="text-3xl font-black text-white tabular-nums tracking-tight drop-shadow-xs">
                      {formatBRL(lowestPrice)}
                      <span className="text-xs font-semibold text-sky-100"> /mês</span>
                    </p>
                  </div>
                  <div className="text-right space-y-0.5">
                    <span className="block text-xs font-extrabold text-[#FFA800]">
                      Pix/Cartão na hora
                    </span>
                    <span className="block text-[10px] text-sky-100/80">
                      ou Vitalício personalizado
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="relative z-10 mt-6 space-y-2.5">
              <button
                type="button"
                onClick={() => setAuthScreen('checkout')}
                className="group relative overflow-hidden w-full flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#FF6B00] via-[#FF8400] to-[#FFA800] px-5 py-3.5 text-sm font-extrabold text-white shadow-[0_10px_28px_-4px_rgba(255,107,0,0.65)] hover:shadow-[0_14px_34px_-4px_rgba(255,149,0,0.85)] transition-all hover:scale-[1.01] active:scale-[0.98]"
              >
                <span className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent animate-cta-shine" />
                <span className="relative z-10">Quero ser cliente · Assinar Agora</span>
                <ArrowRight className="relative z-10 h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </button>

              <a
                href={buildWhatsAppLink(
                  saasConfig.supportWhatsapp || '5575988644742',
                  `Olá equipe ${saasConfig.brandName}! Quero conhecer os planos para minha agência de turismo.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[#25D366]/60 bg-[#25D366]/20 px-4 py-2 text-xs font-bold text-white hover:bg-[#25D366] transition-colors"
              >
                <WhatsAppIcon className="h-4 w-4" />
                <span>Falar com Consultor no WhatsApp</span>
              </a>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
};

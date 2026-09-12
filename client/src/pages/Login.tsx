/**
 * Login local (12/09/2026) -- troca do OAuth Manus, que exigia
 * credenciais de um app registrado na plataforma Manus que o usuário
 * não tem (ver CLAUDE.md). Formulário simples de e-mail/senha,
 * alternando entre "Entrar" e "Criar conta".
 */

import { useState } from 'react';
import { useLocation } from 'wouter';
import { trpc } from '@/lib/trpc';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Loader2, LogIn, UserPlus } from 'lucide-react';

export default function Login() {
  const [, navigate] = useLocation();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const loginMutation = trpc.auth.login.useMutation();
  const registerMutation = trpc.auth.register.useMutation();
  const isSubmitting = loginMutation.isPending || registerMutation.isPending;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    try {
      const result =
        mode === 'login'
          ? await loginMutation.mutateAsync({ email, password })
          : await registerMutation.mutateAsync({ email, password, name });

      if (!result.success) {
        setError(result.error || 'Não foi possível continuar.');
        return;
      }

      const params = new URLSearchParams(window.location.search);
      navigate(params.get('redirect') || '/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro inesperado.');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 p-4">
      <Card className="w-full max-w-md p-8">
        <h1 className="text-2xl font-bold text-slate-900 mb-1">
          {mode === 'login' ? 'Entrar' : 'Criar conta'}
        </h1>
        <p className="text-slate-600 text-sm mb-6">
          {mode === 'login'
            ? 'Acesse o Dashboard de Análises do SIACT.'
            : 'Crie uma conta para acessar o Dashboard de Análises.'}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label htmlFor="login-name" className="block text-sm font-medium text-slate-600 mb-1">
                Nome
              </label>
              <Input id="login-name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
          )}
          <div>
            <label htmlFor="login-email" className="block text-sm font-medium text-slate-600 mb-1">
              E-mail
            </label>
            <Input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="login-password" className="block text-sm font-medium text-slate-600 mb-1">
              Senha
            </label>
            <Input
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={mode === 'register' ? 8 : undefined}
              required
            />
            {mode === 'register' && (
              <p className="text-[11px] text-slate-500 mt-1">Mínimo de 8 caracteres.</p>
            )}
          </div>

          {error && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded p-2">{error}</p>
          )}

          <Button type="submit" disabled={isSubmitting} className="w-full flex items-center justify-center gap-2">
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : mode === 'login' ? (
              <LogIn className="w-4 h-4" />
            ) : (
              <UserPlus className="w-4 h-4" />
            )}
            {isSubmitting ? 'Enviando...' : mode === 'login' ? 'Entrar' : 'Criar conta'}
          </Button>
        </form>

        <button
          type="button"
          onClick={() => {
            setMode(mode === 'login' ? 'register' : 'login');
            setError(null);
          }}
          className="w-full text-center text-sm text-blue-600 hover:text-blue-700 mt-4"
        >
          {mode === 'login' ? 'Não tem conta? Criar uma' : 'Já tem conta? Entrar'}
        </button>
      </Card>
    </div>
  );
}

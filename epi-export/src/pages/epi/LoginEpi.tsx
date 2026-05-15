import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Eye, EyeOff, HardHat } from 'lucide-react';
import { toast } from 'sonner';

export default function LoginEpi() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [erro, setErro] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get('redirect') || '/epi/dashboard';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro('');
    setLoading(true);

    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password: senha,
    });

    if (authError || !authData.user) {
      setLoading(false);
      setErro('E-mail ou senha inválidos.');
      return;
    }

    // Check if user has an active EPI profile
    const { data: epiProfile } = await supabase
      .from('epi_profiles')
      .select('id, ativo')
      .eq('user_id', authData.user.id)
      .maybeSingle();

    if (!epiProfile || !epiProfile.ativo) {
      await supabase.auth.signOut();
      setLoading(false);
      setErro('ACCESS_DENIED');
      return;
    }

    setLoading(false);
    toast.success('Login realizado com sucesso!');
    navigate(redirectTo, { replace: true });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="text-center space-y-2">
          <div className="mx-auto w-14 h-14 bg-emerald-500 rounded-2xl flex items-center justify-center">
            <HardHat className="h-7 w-7 text-white" />
          </div>
          <CardTitle className="text-2xl font-bold">Controle de EPI's</CardTitle>
          <p className="text-muted-foreground text-sm">Faça login para acessar o sistema</p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">E-mail</label>
              <Input
                type="email"
                placeholder="seu@email.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Senha</label>
              <div className="relative">
                <Input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={senha}
                  onChange={e => setSenha(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            {erro && erro !== 'ACCESS_DENIED' && (
              <p className="text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-md">{erro}</p>
            )}
            {erro === 'ACCESS_DENIED' && (
              <div className="text-sm text-destructive bg-destructive/10 px-3 py-3 rounded-md space-y-2">
                <p className="font-medium">Acesso negado ao Controle de EPI's</p>
                <p className="text-xs text-destructive/80">
                  Sua conta não possui permissão neste módulo. Caso tenha acesso ao Controle de Palm's, retorne ao Hub. Caso contrário, solicite liberação ao administrador.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/hub')}
                  className="text-xs font-semibold underline hover:no-underline"
                >
                  ← Voltar ao Hub
                </button>
              </div>
            )}
            <Button type="submit" className="w-full h-12 text-base font-semibold bg-emerald-600 hover:bg-emerald-700" disabled={loading}>
              {loading ? 'Entrando...' : 'Entrar'}
            </Button>
            <div className="flex items-center justify-between">
              <button
                type="button"
                className="text-sm text-muted-foreground hover:underline"
                onClick={() => navigate('/hub')}
              >
                ← Voltar
              </button>
              <button
                type="button"
                className="text-sm text-primary hover:underline"
                onClick={() => navigate('/forgot-password')}
              >
                Esqueci minha senha
              </button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

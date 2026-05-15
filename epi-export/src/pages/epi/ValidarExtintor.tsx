import { useEffect, useState } from 'react';
import { useParams, useNavigate, Navigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Flame, CheckCircle2, XCircle, ArrowLeft, ShieldAlert } from 'lucide-react';
import { PhotoUpload } from '@/components/PhotoUpload';

interface Extintor {
  id: string; numero: string; tipo: string; capacidade: string | null;
  localizacao: string; setor: string | null; data_validade: string | null;
  data_proxima_recarga: string | null; filial: string;
}

export default function ValidarExtintor() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, usuario, isAuthenticated, loading: authLoading } = useAuth();

  const [extintor, setExtintor] = useState<Extintor | null>(null);
  const [loading, setLoading] = useState(true);
  const [permitido, setPermitido] = useState(false);
  const [status, setStatus] = useState<'ok' | 'nao_ok' | ''>('');
  const [obs, setObs] = useState('');
  const [fotos, setFotos] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated || !user || !id) { setLoading(false); return; }

    (async () => {
      const [extRes, rolesRes] = await Promise.all([
        (supabase as any).from('extintores').select('*').eq('id', id).maybeSingle(),
        (supabase as any).from('epi_user_roles').select('role').eq('user_id', user.id),
      ]);
      if (extRes.data) setExtintor(extRes.data);
      const roles = (rolesRes.data || []).map((r: any) => r.role);
      setPermitido(roles.includes('admin') || roles.includes('operador'));
      setLoading(false);
    })();
  }, [id, user, isAuthenticated, authLoading]);

  if (authLoading) return null;
  if (!isAuthenticated) {
    return <Navigate to={`/epi/login?redirect=/epi/validar/${id}`} replace />;
  }

  const handleSave = async () => {
    if (!user || !extintor) return;
    if (!status) { toast.error('Selecione OK ou Não OK'); return; }
    if (status === 'nao_ok' && !obs.trim()) { toast.error('Observação obrigatória para Não OK'); return; }
    setSaving(true);
    const { data: v, error: e1 } = await (supabase as any).from('extintor_validacoes').insert({
      usuario_id: user.id,
      usuario_nome: usuario?.nome || user.email || '',
      filial: extintor.filial,
      tipo: 'avulsa',
    }).select().single();
    if (e1 || !v) { setSaving(false); toast.error('Erro: ' + e1?.message); return; }
    const { error: e2 } = await (supabase as any).from('extintor_validacao_itens').insert({
      validacao_id: v.id, extintor_id: extintor.id, status, observacao: obs.trim() || null, fotos_urls: fotos,
    });
    setSaving(false);
    if (e2) { toast.error('Erro: ' + e2.message); return; }
    toast.success('Validação registrada');
    setSuccess(true);
  };

  return (
    <div className="min-h-screen bg-muted/30 flex items-start sm:items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-orange-500" />
            Validação de Extintor
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? (
            <p className="text-sm text-muted-foreground text-center py-6">Carregando...</p>
          ) : !extintor ? (
            <div className="text-center py-6 space-y-3">
              <ShieldAlert className="h-10 w-10 text-destructive mx-auto" />
              <p className="text-sm">Extintor não encontrado.</p>
              <Button onClick={() => navigate('/epi/extintores')} variant="outline">Voltar</Button>
            </div>
          ) : !permitido ? (
            <div className="text-center py-6 space-y-3">
              <ShieldAlert className="h-10 w-10 text-destructive mx-auto" />
              <p className="text-sm">Você não tem permissão para validar extintores.</p>
              <Button onClick={() => navigate('/epi/dashboard')} variant="outline">Voltar</Button>
            </div>
          ) : success ? (
            <div className="text-center py-6 space-y-4">
              <CheckCircle2 className="h-12 w-12 text-emerald-500 mx-auto" />
              <div>
                <p className="font-semibold">Validação registrada com sucesso!</p>
                <p className="text-sm text-muted-foreground mt-1">Extintor {extintor.numero}</p>
              </div>
              <div className="flex gap-2 justify-center">
                <Button variant="outline" onClick={() => { setSuccess(false); setStatus(''); setObs(''); setFotos([]); }}>Nova validação</Button>
                <Button onClick={() => navigate('/epi/extintores')}>Ir para lista</Button>
              </div>
            </div>
          ) : (
            <>
              <div className="rounded-lg border bg-background p-3 space-y-1">
                <p className="text-xs text-muted-foreground">Extintor</p>
                <p className="font-mono font-bold text-lg">{extintor.numero}</p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <Badge variant="secondary">{extintor.tipo}</Badge>
                  {extintor.capacidade && <Badge variant="outline">{extintor.capacidade}</Badge>}
                </div>
                <p className="text-sm pt-2"><strong>Local:</strong> {extintor.localizacao}</p>
                {extintor.setor && <p className="text-sm"><strong>Setor:</strong> {extintor.setor}</p>}
              </div>

              <div className="space-y-2">
                <Label>Status da inspeção *</Label>
                <RadioGroup value={status} onValueChange={(v) => setStatus(v as any)} className="grid grid-cols-2 gap-2">
                  <label className={`flex items-center justify-center gap-2 p-3 rounded-lg border-2 cursor-pointer transition-colors ${status === 'ok' ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30' : 'border-muted'}`}>
                    <RadioGroupItem value="ok" className="sr-only" />
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    <span className="font-medium">OK</span>
                  </label>
                  <label className={`flex items-center justify-center gap-2 p-3 rounded-lg border-2 cursor-pointer transition-colors ${status === 'nao_ok' ? 'border-destructive bg-destructive/10' : 'border-muted'}`}>
                    <RadioGroupItem value="nao_ok" className="sr-only" />
                    <XCircle className="h-5 w-5 text-destructive" />
                    <span className="font-medium">Não OK</span>
                  </label>
                </RadioGroup>
              </div>

              <div className="space-y-2">
                <Label>Observação {status === 'nao_ok' && <span className="text-destructive">*</span>}</Label>
                <Textarea value={obs} onChange={e => setObs(e.target.value)} rows={3}
                  placeholder={status === 'nao_ok' ? 'Descreva o problema encontrado' : 'Opcional'} />
              </div>

              {status && user && extintor && (
                <div className="space-y-2">
                  <Label>Fotos (opcional)</Label>
                  <PhotoUpload
                    bucket="extintor-fotos"
                    pathPrefix={`${user.id}/${extintor.id}`}
                    value={fotos}
                    onChange={setFotos}
                    max={3}
                  />
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <Button variant="outline" onClick={() => navigate('/epi/extintores')} className="gap-2">
                  <ArrowLeft className="h-4 w-4" /> Voltar
                </Button>
                <Button onClick={handleSave} disabled={saving} className="flex-1">
                  {saving ? 'Salvando...' : 'Registrar Validação'}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
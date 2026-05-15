import { useEffect, useState, useMemo } from 'react';
import { useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useFilial, FILIAL_LABELS } from '@/contexts/FilialContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, Flame, ClipboardCheck, CheckCircle2, XCircle, Eye, FileSearch, QrCode, Download, Printer, FileDown } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { QRCodeCanvas } from 'qrcode.react';
import { SignaturePad, type SignaturePadHandle } from '@/components/SignaturePad';
import { gerarRelatorioExtintoresPDF, type ValidacaoPDF } from '@/lib/relatorioExtintores';
import { PhotoUpload } from '@/components/PhotoUpload';
import { FotosPreview } from '@/components/FotosPreview';

const TIPOS = ['Pó ABC', 'Pó BC', 'CO2', 'Água', 'Espuma', 'Classe K'];

interface Extintor {
  id: string;
  numero: string;
  tipo: string;
  capacidade: string | null;
  localizacao: string;
  setor: string | null;
  data_fabricacao: string | null;
  data_validade: string | null;
  data_proxima_recarga: string | null;
  filial: string;
  observacoes: string | null;
  status: string;
  ativo: boolean;
}

interface Validacao {
  id: string;
  data_validacao: string;
  usuario_nome: string;
  filial: string;
  tipo: string;
  observacao_geral: string | null;
}

interface ItemValidacao {
  id: string;
  extintor_id: string;
  status: string;
  observacao: string | null;
  fotos_urls?: string[] | null;
}

const emptyForm = {
  numero: '', tipo: '', capacidade: '', localizacao: '', setor: '',
  data_fabricacao: '', data_validade: '', data_proxima_recarga: '', observacoes: ''
};

export default function Extintores() {
  const { user, usuario } = useAuth();
  const { filial } = useFilial();
  const [extintores, setExtintores] = useState<Extintor[]>([]);
  const [validacoes, setValidacoes] = useState<Validacao[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isOperador, setIsOperador] = useState(false);

  // Cadastro
  const [openForm, setOpenForm] = useState(false);
  const [editing, setEditing] = useState<Extintor | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Extintor | null>(null);

  // Validação em sessão
  const [openSessao, setOpenSessao] = useState(false);
  const [itensSessao, setItensSessao] = useState<Record<string, { status: 'ok' | 'nao_ok' | ''; observacao: string; fotos: string[] }>>({});
  const [obsGeral, setObsGeral] = useState('');
  const [savingSessao, setSavingSessao] = useState(false);

  // Validação avulsa
  const [openAvulsa, setOpenAvulsa] = useState<Extintor | null>(null);
  const [avulsaStatus, setAvulsaStatus] = useState<'ok' | 'nao_ok' | ''>('');
  const [avulsaObs, setAvulsaObs] = useState('');
  const [avulsaFotos, setAvulsaFotos] = useState<string[]>([]);

  // Detalhes da validação
  const [detalheValidacao, setDetalheValidacao] = useState<Validacao | null>(null);
  const [detalheItens, setDetalheItens] = useState<ItemValidacao[]>([]);

  // QR Code
  const [qrExtintor, setQrExtintor] = useState<Extintor | null>(null);

  // Exportar PDF
  const [exportTarget, setExportTarget] = useState<{ tipo: 'unica' | 'periodo'; validacao?: Validacao } | null>(null);
  const [periodoDe, setPeriodoDe] = useState('');
  const [periodoAte, setPeriodoAte] = useState('');
  const [gerandoPDF, setGerandoPDF] = useState(false);
  const sigRef = useRef<SignaturePadHandle>(null);

  // Filtros do histórico (também aplicados ao export por período)
  const [filtroTipo, setFiltroTipo] = useState<'todos' | 'sessao' | 'avulsa'>('todos');
  const [filtroUsuario, setFiltroUsuario] = useState<string>('todos');

  // Exclusão de validação do histórico (admin)
  const [confirmDeleteValidacao, setConfirmDeleteValidacao] = useState<Validacao | null>(null);
  const [deletingValidacao, setDeletingValidacao] = useState(false);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await (supabase as any).from('epi_user_roles').select('role').eq('user_id', user.id);
      const roles = (data || []).map((r: any) => r.role);
      setIsAdmin(roles.includes('admin'));
      setIsOperador(roles.includes('operador'));
    })();
  }, [user]);

  const fetchData = async () => {
    setLoading(true);
    const [ext, val] = await Promise.all([
      (supabase as any).from('extintores').select('*').eq('filial', filial).order('numero'),
      (supabase as any).from('extintor_validacoes').select('*').eq('filial', filial).order('data_validacao', { ascending: false }).limit(100),
    ]);
    if (ext.error) toast.error('Erro ao carregar extintores');
    else setExtintores(ext.data || []);
    if (!val.error) setValidacoes(val.data || []);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [filial]);

  const podeValidar = isAdmin || isOperador;

  const openNew = () => { setEditing(null); setForm(emptyForm); setOpenForm(true); };
  const openEdit = (e: Extintor) => {
    setEditing(e);
    setForm({
      numero: e.numero, tipo: e.tipo, capacidade: e.capacidade || '',
      localizacao: e.localizacao, setor: e.setor || '',
      data_fabricacao: e.data_fabricacao || '', data_validade: e.data_validade || '',
      data_proxima_recarga: e.data_proxima_recarga || '', observacoes: e.observacoes || ''
    });
    setOpenForm(true);
  };

  const handleSave = async () => {
    if (!form.numero.trim() || !form.tipo || !form.localizacao.trim()) {
      toast.error('Preencha número, tipo e localização');
      return;
    }
    setSaving(true);
    const payload = {
      numero: form.numero.trim(),
      tipo: form.tipo,
      capacidade: form.capacidade.trim() || null,
      localizacao: form.localizacao.trim(),
      setor: form.setor.trim() || null,
      data_fabricacao: form.data_fabricacao || null,
      data_validade: form.data_validade || null,
      data_proxima_recarga: form.data_proxima_recarga || null,
      observacoes: form.observacoes.trim() || null,
      filial,
    };
    const { error } = editing
      ? await (supabase as any).from('extintores').update(payload).eq('id', editing.id)
      : await (supabase as any).from('extintores').insert(payload);
    setSaving(false);
    if (error) { toast.error('Erro: ' + error.message); return; }
    toast.success(editing ? 'Extintor atualizado' : 'Extintor cadastrado');
    setOpenForm(false);
    fetchData();
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    const extintorId = confirmDelete.id;

    // 1. Buscar todos os itens de validação deste extintor (para coletar fotos e validacao_ids)
    const { data: itens, error: eItens } = await (supabase as any)
      .from('extintor_validacao_itens')
      .select('validacao_id, fotos_urls')
      .eq('extintor_id', extintorId);
    if (eItens) { toast.error('Erro ao buscar itens: ' + eItens.message); return; }

    const fotos = (itens || []).flatMap((i: any) => i.fotos_urls || []) as string[];
    const validacaoIds = Array.from(new Set((itens || []).map((i: any) => i.validacao_id))) as string[];

    // 2. Remover fotos do storage (best-effort)
    if (fotos.length > 0) {
      const { error: eStorage } = await supabase.storage.from('extintor-fotos').remove(fotos);
      if (eStorage) {
        console.warn('Falha ao remover fotos do storage:', eStorage.message);
        toast.warning(`Não foi possível remover ${fotos.length} foto(s) do storage. Continuando...`);
      }
    }

    // 3. Excluir itens deste extintor
    if ((itens || []).length > 0) {
      const { error: e1 } = await (supabase as any)
        .from('extintor_validacao_itens')
        .delete()
        .eq('extintor_id', extintorId);
      if (e1) { toast.error('Erro ao excluir itens: ' + e1.message); return; }
    }

    // 4. Remover validações que ficaram sem nenhum item
    let validacoesRemovidas = 0;
    if (validacaoIds.length > 0) {
      const { data: restantes } = await (supabase as any)
        .from('extintor_validacao_itens')
        .select('validacao_id')
        .in('validacao_id', validacaoIds);
      const aindaUsadas = new Set((restantes || []).map((r: any) => r.validacao_id));
      const orfas = validacaoIds.filter(id => !aindaUsadas.has(id));
      if (orfas.length > 0) {
        const { error: e2 } = await (supabase as any)
          .from('extintor_validacoes')
          .delete()
          .in('id', orfas);
        if (e2) {
          console.warn('Falha ao excluir validações órfãs:', e2.message);
        } else {
          validacoesRemovidas = orfas.length;
        }
      }
    }

    // 5. Excluir o extintor
    const { error } = await (supabase as any).from('extintores').delete().eq('id', extintorId);
    if (error) { toast.error('Erro: ' + error.message); return; }

    const partes = ['Extintor excluído'];
    if (fotos.length) partes.push(`${fotos.length} foto(s)`);
    if (validacoesRemovidas) partes.push(`${validacoesRemovidas} validação(ões) órfã(s)`);
    toast.success(partes.join(' · '));
    setConfirmDelete(null);
    fetchData();
  };

  // ===== Validação em sessão =====
  const startSessao = () => {
    const init: Record<string, { status: 'ok' | 'nao_ok' | ''; observacao: string; fotos: string[] }> = {};
    extintores.forEach(e => { init[e.id] = { status: '', observacao: '', fotos: [] }; });
    setItensSessao(init);
    setObsGeral('');
    setOpenSessao(true);
  };

  const saveSessao = async () => {
    if (!user) return;
    const itens = Object.entries(itensSessao);
    const pendentes = itens.filter(([, v]) => !v.status);
    if (pendentes.length > 0) { toast.error(`Marque OK ou Não OK em todos (${pendentes.length} pendentes)`); return; }
    const naoOkSemObs = itens.filter(([, v]) => v.status === 'nao_ok' && !v.observacao.trim());
    if (naoOkSemObs.length > 0) { toast.error('Observação é obrigatória nos itens "Não OK"'); return; }

    setSavingSessao(true);
    const { data: validacao, error: e1 } = await (supabase as any)
      .from('extintor_validacoes')
      .insert({
        usuario_id: user.id,
        usuario_nome: usuario?.nome || user.email || '',
        filial,
        tipo: 'sessao',
        observacao_geral: obsGeral.trim() || null,
      })
      .select()
      .single();
    if (e1 || !validacao) { setSavingSessao(false); toast.error('Erro: ' + e1?.message); return; }

    const itensPayload = itens.map(([extintor_id, v]) => ({
      validacao_id: validacao.id,
      extintor_id,
      status: v.status,
      observacao: v.observacao.trim() || null,
      fotos_urls: v.fotos || [],
    }));
    const { error: e2 } = await (supabase as any).from('extintor_validacao_itens').insert(itensPayload);
    setSavingSessao(false);
    if (e2) { toast.error('Erro nos itens: ' + e2.message); return; }
    toast.success('Validação registrada');
    setOpenSessao(false);
    fetchData();
  };

  // ===== Validação avulsa =====
  const startAvulsa = (e: Extintor) => { setOpenAvulsa(e); setAvulsaStatus(''); setAvulsaObs(''); setAvulsaFotos([]); };
  const saveAvulsa = async () => {
    if (!user || !openAvulsa) return;
    if (!avulsaStatus) { toast.error('Selecione OK ou Não OK'); return; }
    if (avulsaStatus === 'nao_ok' && !avulsaObs.trim()) { toast.error('Observação obrigatória para Não OK'); return; }
    const { data: v, error: e1 } = await (supabase as any)
      .from('extintor_validacoes')
      .insert({
        usuario_id: user.id,
        usuario_nome: usuario?.nome || user.email || '',
        filial,
        tipo: 'avulsa',
      }).select().single();
    if (e1 || !v) { toast.error('Erro: ' + e1?.message); return; }
    const { error: e2 } = await (supabase as any).from('extintor_validacao_itens').insert({
      validacao_id: v.id, extintor_id: openAvulsa.id, status: avulsaStatus, observacao: avulsaObs.trim() || null, fotos_urls: avulsaFotos,
    });
    if (e2) { toast.error('Erro: ' + e2.message); return; }
    toast.success('Validação registrada');
    setOpenAvulsa(null);
    fetchData();
  };

  // ===== Detalhes =====
  const openDetalhe = async (v: Validacao) => {
    setDetalheValidacao(v);
    const { data } = await (supabase as any).from('extintor_validacao_itens').select('*').eq('validacao_id', v.id);
    setDetalheItens(data || []);
  };

  // ===== Excluir validação (admin) =====
  const handleDeleteValidacao = async () => {
    if (!confirmDeleteValidacao) return;
    setDeletingValidacao(true);
    // 1. Buscar itens para coletar fotos
    const { data: itens, error: eItens } = await (supabase as any)
      .from('extintor_validacao_itens')
      .select('fotos_urls')
      .eq('validacao_id', confirmDeleteValidacao.id);
    if (eItens) {
      setDeletingValidacao(false);
      toast.error('Erro ao buscar itens: ' + eItens.message);
      return;
    }

    // 2. Excluir fotos do storage (best-effort)
    const fotos = (itens || []).flatMap((i: any) => i.fotos_urls || []) as string[];
    if (fotos.length > 0) {
      const { error: eStorage } = await supabase.storage.from('extintor-fotos').remove(fotos);
      if (eStorage) {
        // Não bloqueia a exclusão da validação; apenas avisa
        console.warn('Falha ao remover fotos do storage:', eStorage.message);
        toast.warning(`Não foi possível remover ${fotos.length} foto(s) do storage. Continuando...`);
      }
    }

    // 3. Excluir itens (sem ON DELETE CASCADE garantido)
    const { error: e1 } = await (supabase as any)
      .from('extintor_validacao_itens')
      .delete()
      .eq('validacao_id', confirmDeleteValidacao.id);
    if (e1) {
      setDeletingValidacao(false);
      toast.error('Erro ao excluir itens: ' + e1.message);
      return;
    }
    // 4. Excluir validação
    const { error: e2 } = await (supabase as any)
      .from('extintor_validacoes')
      .delete()
      .eq('id', confirmDeleteValidacao.id);
    setDeletingValidacao(false);
    if (e2) { toast.error('Erro ao excluir validação: ' + e2.message); return; }
    toast.success(`Validação excluída${fotos.length ? ` (${fotos.length} foto(s) removidas)` : ''}`);
    setConfirmDeleteValidacao(null);
    fetchData();
  };

  // ===== Exportar PDF =====
  const confirmarExport = async () => {
    if (!exportTarget) return;
    if (!sigRef.current || sigRef.current.isEmpty()) {
      toast.error('Assine antes de gerar o PDF');
      return;
    }
    const assinatura = sigRef.current.toDataURL();
    if (!assinatura) { toast.error('Assinatura inválida'); return; }

    setGerandoPDF(true);
    try {
      // 1. Selecionar validações
      let alvo: Validacao[] = [];
      if (exportTarget.tipo === 'unica' && exportTarget.validacao) {
        alvo = [exportTarget.validacao];
      } else {
        let q = (supabase as any)
          .from('extintor_validacoes')
          .select('*')
          .eq('filial', filial)
          .gte('data_validacao', periodoDe ? new Date(periodoDe + 'T00:00:00').toISOString() : '1970-01-01')
          .lte('data_validacao', periodoAte ? new Date(periodoAte + 'T23:59:59').toISOString() : new Date().toISOString())
          .order('data_validacao', { ascending: false });
        if (filtroTipo !== 'todos') q = q.eq('tipo', filtroTipo);
        if (filtroUsuario !== 'todos') q = q.eq('usuario_nome', filtroUsuario);
        const { data, error } = await q;
        if (error) throw error;
        alvo = data || [];
      }

      if (alvo.length === 0) {
        toast.error('Nenhuma validação no período selecionado');
        setGerandoPDF(false);
        return;
      }

      // 2. Buscar itens e mapear extintores (inclui extintores já excluídos)
      const ids = alvo.map(a => a.id);
      const { data: itens } = await (supabase as any)
        .from('extintor_validacao_itens')
        .select('*')
        .in('validacao_id', ids);

      const extintorIds = Array.from(new Set((itens || []).map((i: any) => i.extintor_id)));
      const { data: extData } = await (supabase as any)
        .from('extintores')
        .select('id, numero, tipo, capacidade, localizacao, setor')
        .in('id', extintorIds.length ? extintorIds : ['00000000-0000-0000-0000-000000000000']);
      const extMap: Record<string, any> = {};
      (extData || []).forEach((e: any) => { extMap[e.id] = e; });

      // 3. Montar payload
      const validacoes: ValidacaoPDF[] = alvo.map(v => ({
        data_validacao: v.data_validacao,
        usuario_nome: v.usuario_nome,
        filial: v.filial,
        tipo: v.tipo,
        observacao_geral: v.observacao_geral,
        itens: (itens || [])
          .filter((i: any) => i.validacao_id === v.id)
          .map((i: any) => ({
            extintor: extMap[i.extintor_id] || null,
            status: i.status,
            observacao: i.observacao,
          })),
      }));

      await gerarRelatorioExtintoresPDF({
        filialLabel: FILIAL_LABELS[filial],
        responsavelNome: usuario?.nome || user?.email || 'Responsável',
        assinaturaDataUrl: assinatura,
        validacoes,
        periodo: exportTarget.tipo === 'periodo' ? { de: periodoDe, ate: periodoAte } : undefined,
      });
      toast.success('PDF gerado');
      setExportTarget(null);
      setPeriodoDe(''); setPeriodoAte('');
    } catch (err: any) {
      toast.error('Erro ao gerar PDF: ' + (err?.message || 'desconhecido'));
    } finally {
      setGerandoPDF(false);
    }
  };

  const fmtDate = (d: string | null) => d ? format(new Date(d + 'T00:00:00'), 'dd/MM/yyyy') : '-';
  const fmtDateTime = (d: string) => format(new Date(d), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });

  const extintoresMap = useMemo(() => {
    const m: Record<string, Extintor> = {};
    extintores.forEach(e => { m[e.id] = e; });
    return m;
  }, [extintores]);

  // Lista de usuários únicos do histórico (para o filtro)
  const usuariosDisponiveis = useMemo(() => {
    const set = new Set<string>();
    validacoes.forEach(v => { if (v.usuario_nome) set.add(v.usuario_nome); });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [validacoes]);

  // Histórico filtrado (UI + export por período)
  const validacoesFiltradas = useMemo(() => {
    return validacoes.filter(v => {
      if (filtroTipo !== 'todos' && v.tipo !== filtroTipo) return false;
      if (filtroUsuario !== 'todos' && v.usuario_nome !== filtroUsuario) return false;
      return true;
    });
  }, [validacoes, filtroTipo, filtroUsuario]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Flame className="h-6 w-6 text-orange-500" />
            Controle de Extintores
          </h1>
          <p className="text-sm text-muted-foreground">{FILIAL_LABELS[filial]}</p>
        </div>
        <div className="flex gap-2">
          {podeValidar && extintores.length > 0 && (
            <Button onClick={startSessao} className="gap-2 bg-emerald-600 hover:bg-emerald-700">
              <ClipboardCheck className="h-4 w-4" />
              Iniciar Validação
            </Button>
          )}
          {validacoes.length > 0 && (
            <Button onClick={() => setExportTarget({ tipo: 'periodo' })} variant="outline" className="gap-2">
              <FileDown className="h-4 w-4" /> Exportar PDF
            </Button>
          )}
          {isAdmin && (
            <Button onClick={openNew} variant="outline" className="gap-2">
              <Plus className="h-4 w-4" /> Novo Extintor
            </Button>
          )}
        </div>
      </div>

      <Tabs defaultValue="lista">
        <TabsList>
          <TabsTrigger value="lista">Extintores ({extintores.length})</TabsTrigger>
          <TabsTrigger value="validacoes">Histórico de Validações ({validacoesFiltradas.length}{validacoesFiltradas.length !== validacoes.length ? `/${validacoes.length}` : ''})</TabsTrigger>
        </TabsList>

        <TabsContent value="lista" className="mt-4">
          <Card>
            <CardContent className="p-0">
              {loading ? (
                <div className="p-8 text-center text-muted-foreground">Carregando...</div>
              ) : extintores.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground">Nenhum extintor cadastrado.</div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Número</TableHead>
                        <TableHead>Tipo</TableHead>
                        <TableHead>Capacidade</TableHead>
                        <TableHead>Localização</TableHead>
                        <TableHead>Setor</TableHead>
                        <TableHead>Validade</TableHead>
                        <TableHead>Próx. Recarga</TableHead>
                        <TableHead className="text-right">Ações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {extintores.map(e => {
                        const venc = e.data_validade && new Date(e.data_validade) < new Date();
                        return (
                          <TableRow key={e.id}>
                            <TableCell className="font-mono font-semibold">{e.numero}</TableCell>
                            <TableCell>{e.tipo}</TableCell>
                            <TableCell>{e.capacidade || '-'}</TableCell>
                            <TableCell>{e.localizacao}</TableCell>
                            <TableCell>{e.setor || '-'}</TableCell>
                            <TableCell>
                              {venc ? <Badge variant="destructive">Vencido {fmtDate(e.data_validade)}</Badge> : fmtDate(e.data_validade)}
                            </TableCell>
                            <TableCell>{fmtDate(e.data_proxima_recarga)}</TableCell>
                            <TableCell className="text-right">
                              <div className="flex gap-1 justify-end">
                                {podeValidar && (
                                  <Button size="icon" variant="ghost" onClick={() => startAvulsa(e)} title="Validar">
                                    <ClipboardCheck className="h-4 w-4" />
                                  </Button>
                                )}
                                <Button size="icon" variant="ghost" onClick={() => setQrExtintor(e)} title="QR Code">
                                  <QrCode className="h-4 w-4" />
                                </Button>
                                {isAdmin && <>
                                  <Button size="icon" variant="ghost" onClick={() => openEdit(e)} title="Editar">
                                    <Pencil className="h-4 w-4" />
                                  </Button>
                                  <Button size="icon" variant="ghost" onClick={() => setConfirmDelete(e)} title="Excluir" className="text-destructive">
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </>}
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="validacoes" className="mt-4">
          <Card>
            <CardContent className="p-0">
              {validacoes.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground">Nenhuma validação registrada ainda.</div>
              ) : (
                <>
                <div className="flex flex-wrap items-end gap-3 p-4 border-b bg-muted/30">
                  <div className="space-y-1">
                    <Label className="text-xs">Tipo</Label>
                    <Select value={filtroTipo} onValueChange={(v) => setFiltroTipo(v as any)}>
                      <SelectTrigger className="w-[160px] h-9"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todos">Todos</SelectItem>
                        <SelectItem value="sessao">Sessão</SelectItem>
                        <SelectItem value="avulsa">Avulsa</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Usuário</Label>
                    <Select value={filtroUsuario} onValueChange={setFiltroUsuario}>
                      <SelectTrigger className="w-[220px] h-9"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todos">Todos</SelectItem>
                        {usuariosDisponiveis.map(u => (
                          <SelectItem key={u} value={u}>{u}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {(filtroTipo !== 'todos' || filtroUsuario !== 'todos') && (
                    <Button variant="ghost" size="sm" onClick={() => { setFiltroTipo('todos'); setFiltroUsuario('todos'); }}>
                      Limpar filtros
                    </Button>
                  )}
                  <p className="text-xs text-muted-foreground ml-auto">
                    Os filtros também são aplicados ao exportar PDF por período.
                  </p>
                </div>
                {validacoesFiltradas.length === 0 ? (
                  <div className="p-8 text-center text-muted-foreground">Nenhuma validação corresponde aos filtros.</div>
                ) : (
                <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Data</TableHead>
                      <TableHead>Tipo</TableHead>
                      <TableHead>Usuário</TableHead>
                      <TableHead>Observação</TableHead>
                      <TableHead className="text-right">Detalhes</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {validacoesFiltradas.map(v => (
                      <TableRow key={v.id}>
                        <TableCell>{fmtDateTime(v.data_validacao)}</TableCell>
                        <TableCell>
                          <Badge variant={v.tipo === 'sessao' ? 'default' : 'secondary'}>
                            {v.tipo === 'sessao' ? 'Sessão' : 'Avulsa'}
                          </Badge>
                        </TableCell>
                        <TableCell>{v.usuario_nome}</TableCell>
                        <TableCell className="max-w-xs truncate">{v.observacao_geral || '-'}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex gap-1 justify-end">
                            <Button size="icon" variant="ghost" onClick={() => openDetalhe(v)} title="Detalhes">
                              <FileSearch className="h-4 w-4" />
                            </Button>
                            <Button size="icon" variant="ghost" onClick={() => setExportTarget({ tipo: 'unica', validacao: v })} title="Exportar PDF">
                              <FileDown className="h-4 w-4" />
                            </Button>
                            {isAdmin && (
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => setConfirmDeleteValidacao(v)}
                                title="Excluir validação"
                                className="text-destructive hover:text-destructive hover:bg-destructive/10"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                </div>
                )}
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Form de cadastro */}
      <Dialog open={openForm} onOpenChange={setOpenForm}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Editar Extintor' : 'Novo Extintor'}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Número *</Label>
              <Input value={form.numero} onChange={e => setForm({ ...form, numero: e.target.value })} placeholder="EXT-001" />
            </div>
            <div className="space-y-2">
              <Label>Tipo *</Label>
              <Select value={form.tipo} onValueChange={v => setForm({ ...form, tipo: v })}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>{TIPOS.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Capacidade</Label>
              <Input value={form.capacidade} onChange={e => setForm({ ...form, capacidade: e.target.value })} placeholder="6 kg" />
            </div>
            <div className="space-y-2">
              <Label>Localização *</Label>
              <Input value={form.localizacao} onChange={e => setForm({ ...form, localizacao: e.target.value })} placeholder="Galpão 1 - Coluna A" />
            </div>
            <div className="space-y-2">
              <Label>Setor</Label>
              <Input value={form.setor} onChange={e => setForm({ ...form, setor: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Data de Fabricação</Label>
              <Input type="date" value={form.data_fabricacao} onChange={e => setForm({ ...form, data_fabricacao: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Data de Validade</Label>
              <Input type="date" value={form.data_validade} onChange={e => setForm({ ...form, data_validade: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Próxima Recarga</Label>
              <Input type="date" value={form.data_proxima_recarga} onChange={e => setForm({ ...form, data_proxima_recarga: e.target.value })} />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label>Observações</Label>
              <Textarea value={form.observacoes} onChange={e => setForm({ ...form, observacoes: e.target.value })} rows={3} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenForm(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? 'Salvando...' : 'Salvar'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Sessão de validação */}
      <Dialog open={openSessao} onOpenChange={setOpenSessao}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Nova Sessão de Validação</DialogTitle>
            <DialogDescription>
              Marque OK ou Não OK para cada extintor. Observação é obrigatória para itens marcados como Não OK.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {extintores.map(e => {
              const item = itensSessao[e.id] || { status: '' as const, observacao: '', fotos: [] };
              return (
                <Card key={e.id} className={item.status === 'ok' ? 'border-emerald-500/50' : item.status === 'nao_ok' ? 'border-destructive/50' : ''}>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold">{e.numero} <span className="text-muted-foreground font-normal">— {e.tipo}</span></p>
                        <p className="text-xs text-muted-foreground">{e.localizacao}{e.setor ? ` · ${e.setor}` : ''}</p>
                      </div>
                      <RadioGroup
                        value={item.status}
                        onValueChange={(v) => setItensSessao({ ...itensSessao, [e.id]: { ...item, status: v as any } })}
                        className="flex gap-4"
                      >
                        <label className="flex items-center gap-2 cursor-pointer">
                          <RadioGroupItem value="ok" id={`ok-${e.id}`} />
                          <span className="text-emerald-600 font-medium flex items-center gap-1"><CheckCircle2 className="h-4 w-4" />OK</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <RadioGroupItem value="nao_ok" id={`nok-${e.id}`} />
                          <span className="text-destructive font-medium flex items-center gap-1"><XCircle className="h-4 w-4" />Não OK</span>
                        </label>
                      </RadioGroup>
                    </div>
                    {item.status === 'nao_ok' && (
                      <Textarea
                        placeholder="Descreva o problema (obrigatório)"
                        value={item.observacao}
                        onChange={ev => setItensSessao({ ...itensSessao, [e.id]: { ...item, observacao: ev.target.value } })}
                        rows={2}
                      />
                    )}
                    {item.status && user && (
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">Fotos (opcional)</Label>
                        <PhotoUpload
                          bucket="extintor-fotos"
                          pathPrefix={`${user.id}/${e.id}`}
                          value={item.fotos}
                          onChange={(paths) => setItensSessao({ ...itensSessao, [e.id]: { ...item, fotos: paths } })}
                          max={3}
                        />
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
            <div className="space-y-2 pt-2">
              <Label>Observação geral (opcional)</Label>
              <Textarea value={obsGeral} onChange={e => setObsGeral(e.target.value)} rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenSessao(false)}>Cancelar</Button>
            <Button onClick={saveSessao} disabled={savingSessao} className="bg-emerald-600 hover:bg-emerald-700">
              {savingSessao ? 'Salvando...' : 'Concluir Validação'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Validação avulsa */}
      <Dialog open={!!openAvulsa} onOpenChange={(o) => !o && setOpenAvulsa(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Validar {openAvulsa?.numero}</DialogTitle>
            <DialogDescription>{openAvulsa?.tipo} · {openAvulsa?.localizacao}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <RadioGroup value={avulsaStatus} onValueChange={(v) => setAvulsaStatus(v as any)} className="flex gap-6">
              <label className="flex items-center gap-2 cursor-pointer">
                <RadioGroupItem value="ok" id="av-ok" />
                <span className="text-emerald-600 font-medium flex items-center gap-1"><CheckCircle2 className="h-4 w-4" />OK</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <RadioGroupItem value="nao_ok" id="av-nok" />
                <span className="text-destructive font-medium flex items-center gap-1"><XCircle className="h-4 w-4" />Não OK</span>
              </label>
            </RadioGroup>
            <div className="space-y-2">
              <Label>Observação {avulsaStatus === 'nao_ok' && <span className="text-destructive">*</span>}</Label>
              <Textarea value={avulsaObs} onChange={e => setAvulsaObs(e.target.value)} rows={3} />
            </div>
            {avulsaStatus && user && openAvulsa && (
              <div className="space-y-2">
                <Label>Fotos (opcional)</Label>
                <PhotoUpload
                  bucket="extintor-fotos"
                  pathPrefix={`${user.id}/${openAvulsa.id}`}
                  value={avulsaFotos}
                  onChange={setAvulsaFotos}
                  max={3}
                />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenAvulsa(null)}>Cancelar</Button>
            <Button onClick={saveAvulsa}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Detalhes da validação */}
      <Dialog open={!!detalheValidacao} onOpenChange={(o) => !o && setDetalheValidacao(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Detalhes da Validação</DialogTitle>
            <DialogDescription>
              {detalheValidacao && fmtDateTime(detalheValidacao.data_validacao)} · {detalheValidacao?.usuario_nome}
            </DialogDescription>
          </DialogHeader>
          {detalheValidacao?.observacao_geral && (
            <div className="text-sm bg-muted p-3 rounded">
              <strong>Obs. geral:</strong> {detalheValidacao.observacao_geral}
            </div>
          )}
          <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Extintor</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Observação</TableHead>
                <TableHead>Fotos</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {detalheItens.map(it => {
                const ext = extintoresMap[it.extintor_id];
                return (
                  <TableRow key={it.id}>
                    <TableCell className="font-mono">{ext ? `${ext.numero} (${ext.tipo})` : '—'}</TableCell>
                    <TableCell>
                      {it.status === 'ok'
                        ? <Badge className="bg-emerald-600">OK</Badge>
                        : <Badge variant="destructive">Não OK</Badge>}
                    </TableCell>
                    <TableCell>{it.observacao || '-'}</TableCell>
                    <TableCell>
                      <FotosPreview bucket="extintor-fotos" paths={it.fotos_urls || []} />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          </div>
        </DialogContent>
      </Dialog>

      {/* QR Code */}
      <Dialog open={!!qrExtintor} onOpenChange={(o) => !o && setQrExtintor(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>QR Code do Extintor</DialogTitle>
            <DialogDescription>
              Escaneie para abrir a tela de validação rápida.
            </DialogDescription>
          </DialogHeader>
          {qrExtintor && (() => {
            const url = `${window.location.origin}/epi/validar/${qrExtintor.id}`;
            const canvasId = `qr-${qrExtintor.id}`;
            const downloadQr = () => {
              const canvas = document.getElementById(canvasId) as HTMLCanvasElement | null;
              if (!canvas) return;
              const link = document.createElement('a');
              link.download = `extintor-${qrExtintor.numero}.png`;
              link.href = canvas.toDataURL('image/png');
              link.click();
            };
            const printQr = () => {
              const canvas = document.getElementById(canvasId) as HTMLCanvasElement | null;
              if (!canvas) return;
              const dataUrl = canvas.toDataURL('image/png');
              const w = window.open('', '_blank');
              if (!w) return;
              const esc = (s: any) => String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
              w.document.write(`
                <html><head><title>Extintor ${esc(qrExtintor.numero)}</title>
                <style>
                  body{font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}
                  .card{border:2px solid #000;border-radius:12px;padding:24px;text-align:center;width:300px}
                  h1{margin:0 0 4px;font-size:28px}
                  p{margin:2px 0;font-size:14px}
                  img{margin-top:12px;width:240px;height:240px}
                  small{display:block;margin-top:8px;color:#666;font-size:10px;word-break:break-all}
                </style></head><body>
                <div class="card">
                  <h1>${esc(qrExtintor.numero)}</h1>
                  <p><strong>${esc(qrExtintor.tipo)}</strong>${qrExtintor.capacidade ? ' · ' + esc(qrExtintor.capacidade) : ''}</p>
                  <p>${esc(qrExtintor.localizacao)}</p>
                  <img src="${dataUrl}" />
                  <small>Escaneie para validar</small>
                </div>
                <script>window.onload=()=>{window.print();setTimeout(()=>window.close(),300)}</script>
                </body></html>
              `);
              w.document.close();
            };
            return (
              <div className="space-y-4">
                <div className="flex justify-center bg-white p-4 rounded-lg border">
                  <QRCodeCanvas
                    id={canvasId}
                    value={url}
                    size={220}
                    level="M"
                    includeMargin
                  />
                </div>
                <div className="text-center space-y-1">
                  <p className="font-mono font-bold text-lg">{qrExtintor.numero}</p>
                  <p className="text-sm text-muted-foreground">{qrExtintor.tipo} · {qrExtintor.localizacao}</p>
                  <p className="text-[10px] text-muted-foreground break-all px-2">{url}</p>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={downloadQr} className="flex-1 gap-2">
                    <Download className="h-4 w-4" /> PNG
                  </Button>
                  <Button onClick={printQr} className="flex-1 gap-2">
                    <Printer className="h-4 w-4" /> Imprimir
                  </Button>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Exportar PDF (assinatura na hora) */}
      <Dialog open={!!exportTarget} onOpenChange={(o) => { if (!o) { setExportTarget(null); setPeriodoDe(''); setPeriodoAte(''); } }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Exportar relatório em PDF</DialogTitle>
            <DialogDescription>
              {exportTarget?.tipo === 'unica'
                ? 'Será gerado um PDF desta validação específica.'
                : 'Selecione o período (deixe em branco para incluir todas).'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {exportTarget?.tipo === 'periodo' && (
              <>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>De</Label>
                  <Input type="date" value={periodoDe} onChange={e => setPeriodoDe(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Até</Label>
                  <Input type="date" value={periodoAte} onChange={e => setPeriodoAte(e.target.value)} />
                </div>
              </div>
              {(filtroTipo !== 'todos' || filtroUsuario !== 'todos') && (
                <div className="text-xs bg-muted/50 border rounded p-2 space-y-0.5">
                  <p className="font-medium">Filtros aplicados:</p>
                  {filtroTipo !== 'todos' && <p>• Tipo: {filtroTipo === 'sessao' ? 'Sessão' : 'Avulsa'}</p>}
                  {filtroUsuario !== 'todos' && <p>• Usuário: {filtroUsuario}</p>}
                </div>
              )}
              </>
            )}
            <div className="space-y-2">
              <Label>Assinatura do responsável <span className="text-destructive">*</span></Label>
              <SignaturePad ref={sigRef} height={180} />
              <p className="text-xs text-muted-foreground">
                Responsável: <strong>{usuario?.nome || user?.email}</strong>
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setExportTarget(null)} disabled={gerandoPDF}>Cancelar</Button>
            <Button onClick={confirmarExport} disabled={gerandoPDF} className="gap-2">
              <FileDown className="h-4 w-4" />
              {gerandoPDF ? 'Gerando...' : 'Gerar PDF'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!confirmDelete} onOpenChange={(o) => !o && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir extintor {confirmDelete?.numero}?</AlertDialogTitle>
            <AlertDialogDescription>
              Todas as validações deste extintor também serão removidas. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive">Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!confirmDeleteValidacao} onOpenChange={(o) => !o && !deletingValidacao && setConfirmDeleteValidacao(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir validação?</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmDeleteValidacao && (
                <>
                  Validação de <strong>{fmtDateTime(confirmDeleteValidacao.data_validacao)}</strong> por{' '}
                  <strong>{confirmDeleteValidacao.usuario_nome}</strong>. Todos os itens vinculados serão removidos.
                  Esta ação não pode ser desfeita.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingValidacao}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteValidacao} disabled={deletingValidacao} className="bg-destructive">
              {deletingValidacao ? 'Excluindo...' : 'Excluir'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
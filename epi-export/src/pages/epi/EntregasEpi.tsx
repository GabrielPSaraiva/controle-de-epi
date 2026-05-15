import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useFilial } from '@/contexts/FilialContext';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { useIsMobile } from '@/hooks/use-mobile';
import { ClipboardList, PlusCircle, Pencil, Trash2, Search, X, FileSignature, FileDown } from 'lucide-react';
import { toast } from 'sonner';
import { MonthYearPicker } from '@/components/MonthYearPicker';
import { SignaturePad, SignaturePadHandle } from '@/components/SignaturePad';
import { gerarComprovantePDF } from '@/lib/comprovanteEpi';

interface Entrega {
  id: string; epi_id: string; colaborador_nome: string; quantidade: number; data_entrega: string; observacao: string | null; epi_nome?: string; epi_tamanho?: string | null; assinatura_url: string | null; entregador_nome: string | null; tamanho: string | null;
}
interface Epi { id: string; nome: string; tipo: string; quantidade: number; tamanho: string | null; }

export default function EntregasEpi() {
  const { user } = useAuth();
  const { filial } = useFilial();
  const isMobile = useIsMobile();
  const [entregas, setEntregas] = useState<Entrega[]>([]);
  const [epis, setEpis] = useState<Epi[]>([]);
  const [tamanhosMap, setTamanhosMap] = useState<Record<string, { id: string; nome: string; quantidade: number }[]>>({});
  const [entregadores, setEntregadores] = useState<{ nome: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Entrega | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Entrega | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Filtros
  const [searchNome, setSearchNome] = useState('');
  const [filtroMesDe, setFiltroMesDe] = useState('');
  const [filtroMesAte, setFiltroMesAte] = useState('');

  const [epiId, setEpiId] = useState('');
  const [tamanhoEntrega, setTamanhoEntrega] = useState('');
  const [colaborador, setColaborador] = useState('');
  const [quantidade, setQuantidade] = useState('1');
  const [dataEntrega, setDataEntrega] = useState(new Date().toISOString().split('T')[0]);
  const [observacao, setObservacao] = useState('');
  const [entregador, setEntregador] = useState('');
  const [erro, setErro] = useState('');
  const [saving, setSaving] = useState(false);
  const signatureRef = useRef<SignaturePadHandle>(null);
  const [viewSig, setViewSig] = useState<{ url: string; nome: string } | null>(null);

  const entregasFiltradas = entregas.filter(e => {
    if (searchNome && !e.colaborador_nome.toLowerCase().includes(searchNome.toLowerCase())) return false;
    const mesEntrega = e.data_entrega.substring(0, 7);
    if (filtroMesDe && mesEntrega < filtroMesDe) return false;
    if (filtroMesAte && mesEntrega > filtroMesAte) return false;
    return true;
  });

  const limparFiltros = () => { setSearchNome(''); setFiltroMesDe(''); setFiltroMesAte(''); };
  const temFiltroAtivo = searchNome || filtroMesDe || filtroMesAte;

  const fetchData = async () => {
    setLoading(true);
    const [{ data: entregasData }, { data: episData }, { data: rolesData }, { data: tamData }] = await Promise.all([
      (supabase as any).from('epi_entregas').select('*').eq('filial', filial).order('data_entrega', { ascending: false }),
      (supabase as any).from('epis').select('id, nome, tipo, quantidade, tamanho').eq('filial', filial).order('nome'),
      (supabase as any).from('epi_user_roles').select('user_id, role').eq('role', 'operador'),
      (supabase as any).from('epi_tamanhos').select('id, epi_id, nome, quantidade').order('nome'),
    ]);
    if (episData) setEpis(episData);
    if (tamData) {
      const map: Record<string, { id: string; nome: string; quantidade: number }[]> = {};
      tamData.forEach((t: any) => {
        if (!map[t.epi_id]) map[t.epi_id] = [];
        map[t.epi_id].push({ id: t.id, nome: t.nome, quantidade: t.quantidade ?? 0 });
      });
      setTamanhosMap(map);
    }
    if (rolesData && rolesData.length > 0) {
      const userIds = [...new Set(rolesData.map((r: any) => r.user_id))];
      const { data: profilesData } = await (supabase as any).from('epi_profiles').select('nome').in('user_id', userIds).eq('ativo', true).order('nome');
      if (profilesData) setEntregadores(profilesData);
    }
    if (entregasData && episData) {
      const episMap = Object.fromEntries(episData.map((e: Epi) => [e.id, e]));
      setEntregas(entregasData.map((e: any) => ({
        ...e,
        epi_nome: (episMap[e.epi_id] as Epi)?.nome || 'Desconhecido',
        epi_tamanho: e.tamanho || ((episMap[e.epi_id] as Epi)?.tamanho ?? null),
      })));
    }
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [filial]);

  const resetForm = () => { setEpiId(''); setTamanhoEntrega(''); setColaborador(''); setQuantidade('1'); setDataEntrega(new Date().toISOString().split('T')[0]); setObservacao(''); setEntregador(''); setErro(''); setEditing(null); };

  const openEdit = (e: Entrega) => {
    setEditing(e); setEpiId(e.epi_id); setTamanhoEntrega(e.tamanho || ''); setColaborador(e.colaborador_nome); setQuantidade(String(e.quantidade));
    setDataEntrega(e.data_entrega); setObservacao(e.observacao || ''); setEntregador(e.entregador_nome || ''); setShowForm(true);
  };

  const handleSave = async () => {
    if (!epiId) { setErro('Selecione o EPI.'); return; }
    if (!colaborador.trim()) { setErro('Informe o nome do colaborador.'); return; }
    if (!quantidade || Number(quantidade) < 1) { setErro('Quantidade mínima: 1.'); return; }
    if (!observacao.trim()) { setErro('Informe o motivo da entrega.'); return; }
    if (!entregador.trim()) { setErro('Informe o nome do entregador.'); return; }
    const epiSelecionado = epis.find(e => e.id === epiId);
    if (epiSelecionado) {
      const estoqueDisponivel = editing
        ? epiSelecionado.quantidade + editing.quantidade
        : epiSelecionado.quantidade;
      if (Number(quantidade) > estoqueDisponivel) {
        setErro(`Estoque insuficiente. Disponível: ${estoqueDisponivel} unidade(s).`);
        return;
      }
    }
    // Validação de estoque por tamanho
    if (tamanhoEntrega) {
      const tam = (tamanhosMap[epiId] || []).find(t => t.nome === tamanhoEntrega);
      if (tam) {
        const estoqueTam = editing && editing.tamanho === tamanhoEntrega
          ? tam.quantidade + editing.quantidade
          : tam.quantidade;
        if (Number(quantidade) > estoqueTam) {
          setErro(`Estoque insuficiente para o tamanho ${tamanhoEntrega}. Disponível: ${estoqueTam} unidade(s).`);
          return;
        }
      }
    }
    // Signature required for new deliveries
    if (!editing && (signatureRef.current?.isEmpty() ?? true)) {
      setErro('A assinatura do colaborador é obrigatória.');
      return;
    }
    setSaving(true); setErro('');

    // Upload signature if drawn
    let assinatura_url: string | undefined;
    const dataUrl = signatureRef.current?.toDataURL();
    if (dataUrl) {
      try {
        const blob = await (await fetch(dataUrl)).blob();
        const path = `${filial}/${Date.now()}_${colaborador.trim().replace(/[^a-z0-9]/gi, '_').toLowerCase()}.png`;
        const { error: upErr } = await supabase.storage.from('epi-assinaturas').upload(path, blob, { contentType: 'image/png', upsert: false });
        if (upErr) { setSaving(false); setErro('Falha ao salvar assinatura: ' + upErr.message); return; }
        assinatura_url = path;
      } catch (e: any) {
        setSaving(false); setErro('Erro ao processar assinatura.'); return;
      }
    }

    const payload: any = {
      epi_id: epiId, colaborador_nome: colaborador.trim(), quantidade: Number(quantidade),
      data_entrega: dataEntrega, observacao: observacao.trim(), registrado_por: user?.id,
      filial, entregador_nome: entregador.trim(), tamanho: tamanhoEntrega || null,
    };
    if (assinatura_url) payload.assinatura_url = assinatura_url;

    let error;
    if (editing) {
      const { registrado_por, ...updatePayload } = payload;
      ({ error } = await (supabase as any).from('epi_entregas').update(updatePayload).eq('id', editing.id));
    } else {
      ({ error } = await (supabase as any).from('epi_entregas').insert(payload));
    }

    setSaving(false);
    if (error) { setErro(error.message); return; }
    toast.success(editing ? 'Entrega atualizada!' : 'Entrega registrada!');
    setShowForm(false); resetForm(); fetchData();
  };

  const handleViewSignature = async (e: Entrega) => {
    if (!e.assinatura_url) return;
    const { data, error } = await supabase.storage.from('epi-assinaturas').createSignedUrl(e.assinatura_url, 300);
    if (error || !data) { toast.error('Erro ao carregar assinatura.'); return; }
    setViewSig({ url: data.signedUrl, nome: e.colaborador_nome });
  };

  const handleComprovante = async (e: Entrega) => {
    const tid = toast.loading('Gerando comprovante...');
    try {
      await gerarComprovantePDF({ ...e, filial });
      toast.dismiss(tid);
      toast.success('Comprovante gerado!');
    } catch {
      toast.dismiss(tid);
      toast.error('Erro ao gerar comprovante.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const { error } = await (supabase as any).from('epi_entregas').delete().eq('id', deleteTarget.id);
    setDeleting(false);
    if (error) { toast.error('Erro ao excluir.'); } else { toast.success('Entrega excluída.'); fetchData(); }
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
      <div className="flex items-center gap-2 flex-wrap">
          <ClipboardList className="h-5 w-5 text-emerald-600" />
          <h2 className="text-lg font-bold">Controle de Entregas</h2>
          <Badge variant="secondary" className="text-xs">{entregasFiltradas.length} entrega(s)</Badge>
        </div>
        <Button onClick={() => { resetForm(); setShowForm(true); }} className="gap-2 w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700">
          <PlusCircle className="h-4 w-4" /> Nova Entrega
        </Button>
      </div>

      {/* Filtros */}
      <Card>
        <CardContent className="p-3 sm:p-4">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={searchNome}
                onChange={e => setSearchNome(e.target.value)}
                placeholder="Buscar por colaborador..."
                className="pl-9"
              />
            </div>
            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
              <div className="flex items-center gap-2 flex-1 sm:flex-none">
                <span className="text-xs text-muted-foreground whitespace-nowrap font-medium">De:</span>
                <MonthYearPicker value={filtroMesDe} onChange={setFiltroMesDe} placeholder="Mês início" className="w-full sm:w-[155px] h-10 text-sm" />
              </div>
              <div className="flex items-center gap-2 flex-1 sm:flex-none">
                <span className="text-xs text-muted-foreground whitespace-nowrap font-medium">Até:</span>
                <MonthYearPicker value={filtroMesAte} onChange={setFiltroMesAte} placeholder="Mês fim" className="w-full sm:w-[155px] h-10 text-sm" />
              </div>
              {temFiltroAtivo && (
                <Button variant="outline" size="sm" onClick={limparFiltros} className="gap-1 shrink-0">
                  <X className="h-3.5 w-3.5" /> Limpar
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {loading ? <p className="text-center text-muted-foreground py-8">Carregando...</p> : isMobile ? (
        <div className="space-y-3">
          {entregasFiltradas.map(e => (
            <Card key={e.id}>
              <CardContent className="p-4 space-y-2">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-semibold">{e.colaborador_nome}</p>
                    <p className="text-xs text-muted-foreground">{e.epi_nome}{e.epi_tamanho ? ` • Tam: ${e.epi_tamanho}` : ''} — Qtd: {e.quantidade}</p>
                  </div>
                  <p className="text-xs text-muted-foreground">{new Date(e.data_entrega + 'T00:00:00').toLocaleDateString('pt-BR')}</p>
                </div>
                {e.observacao && <p className="text-xs text-muted-foreground">Motivo: {e.observacao}</p>}
                {e.entregador_nome && <p className="text-xs text-muted-foreground">Entregador: {e.entregador_nome}</p>}
                <div className="flex gap-2 flex-wrap">
                  {e.assinatura_url && <Button variant="ghost" size="sm" onClick={() => handleViewSignature(e)}><FileSignature className="h-3.5 w-3.5 mr-1" /> Assinatura</Button>}
                  <Button variant="ghost" size="sm" onClick={() => handleComprovante(e)}><FileDown className="h-3.5 w-3.5 mr-1" /> Comprovante</Button>
                  <Button variant="ghost" size="sm" onClick={() => openEdit(e)}><Pencil className="h-3.5 w-3.5 mr-1" /> Editar</Button>
                  <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setDeleteTarget(e)}><Trash2 className="h-3.5 w-3.5 mr-1" /> Excluir</Button>
                </div>
              </CardContent>
            </Card>
          ))}
          {entregasFiltradas.length === 0 && <p className="text-center text-muted-foreground py-4">{temFiltroAtivo ? 'Nenhuma entrega encontrada com os filtros aplicados.' : 'Nenhuma entrega registrada.'}</p>}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Colaborador</TableHead>
                <TableHead>EPI</TableHead>
                <TableHead>Tamanho</TableHead>
                <TableHead className="text-center">Qtd</TableHead>
                <TableHead>Data</TableHead>
                <TableHead>Motivo</TableHead>
                <TableHead>Entregador</TableHead>
                <TableHead className="text-center">Assinatura</TableHead>
                <TableHead className="w-[100px]">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entregasFiltradas.map(e => (
                <TableRow key={e.id}>
                  <TableCell className="font-medium">{e.colaborador_nome}</TableCell>
                  <TableCell>{e.epi_nome}</TableCell>
                  <TableCell className="text-muted-foreground">{e.epi_tamanho || '—'}</TableCell>
                  <TableCell className="text-center">{e.quantidade}</TableCell>
                  <TableCell>{new Date(e.data_entrega + 'T00:00:00').toLocaleDateString('pt-BR')}</TableCell>
                  <TableCell className="text-muted-foreground max-w-[200px] truncate">{e.observacao || '—'}</TableCell>
                  <TableCell className="text-muted-foreground">{e.entregador_nome || '—'}</TableCell>
                  <TableCell className="text-center">
                    {e.assinatura_url ? (
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-emerald-600" onClick={() => handleViewSignature(e)} title="Ver assinatura">
                        <FileSignature className="h-4 w-4" />
                      </Button>
                    ) : <span className="text-xs text-muted-foreground">—</span>}
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-emerald-600" onClick={() => handleComprovante(e)} title="Gerar comprovante PDF"><FileDown className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(e)}><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeleteTarget(e)}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Editar Entrega' : 'Nova Entrega'}</DialogTitle>
            <DialogDescription>Registre a entrega de EPI ao colaborador.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <label className="text-sm font-medium">EPI *</label>
              <Select value={epiId} onValueChange={(v) => { setEpiId(v); setTamanhoEntrega(''); }}>
                <SelectTrigger><SelectValue placeholder="Selecione o EPI" /></SelectTrigger>
                <SelectContent>{epis.map(e => <SelectItem key={e.id} value={e.id} disabled={e.quantidade <= 0 && !editing}>{e.nome} ({e.tipo}) — Estoque: {e.quantidade}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {epiId && (tamanhosMap[epiId] || []).length > 0 && (
              <div className="space-y-1">
                <label className="text-sm font-medium">Tamanho *</label>
                <Select value={tamanhoEntrega} onValueChange={setTamanhoEntrega}>
                  <SelectTrigger><SelectValue placeholder="Selecione o tamanho" /></SelectTrigger>
                  <SelectContent>{(tamanhosMap[epiId] || []).map(t => {
                    const qtdDisp = editing && editing.tamanho === t.nome ? t.quantidade + editing.quantidade : t.quantidade;
                    const indisp = qtdDisp <= 0;
                    return (
                      <SelectItem key={t.id} value={t.nome} disabled={indisp}>
                        {t.nome} {indisp ? '(indisponível)' : `— ${qtdDisp} un`}
                      </SelectItem>
                    );
                  })}</SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-1">
              <label className="text-sm font-medium">Colaborador *</label>
              <Input value={colaborador} onChange={e => setColaborador(e.target.value)} placeholder="Nome do colaborador" maxLength={100} />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Quantidade *</label>
              <Input type="number" min="1" value={quantidade} onChange={e => setQuantidade(e.target.value)} />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Data de Entrega *</label>
              <Input type="date" value={dataEntrega} onChange={e => setDataEntrega(e.target.value)} />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Motivo da Entrega *</label>
              <Input value={observacao} onChange={e => setObservacao(e.target.value)} placeholder="Ex: Substituição por desgaste" maxLength={255} />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Nome do Entregador *</label>
              <Select value={entregador} onValueChange={setEntregador}>
                <SelectTrigger><SelectValue placeholder="Selecione o entregador" /></SelectTrigger>
                <SelectContent>
                  {entregadores.map((e, i) => (
                    <SelectItem key={i} value={e.nome}>{e.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {!editing && (
              <div className="space-y-1">
                <label className="text-sm font-medium">Assinatura do Colaborador *</label>
                <SignaturePad ref={signatureRef} />
              </div>
            )}
            {erro && <p className="text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-md">{erro}</p>}
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => setShowForm(false)} className="w-full sm:w-auto">Cancelar</Button>
            <Button onClick={handleSave} disabled={saving} className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700">{saving ? 'Salvando...' : editing ? 'Salvar' : 'Registrar'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={open => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir entrega</AlertDialogTitle>
            <AlertDialogDescription>Excluir a entrega de <strong>{deleteTarget?.epi_nome}</strong> para <strong>{deleteTarget?.colaborador_nome}</strong>?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">{deleting ? 'Excluindo...' : 'Excluir'}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={!!viewSig} onOpenChange={(o) => !o && setViewSig(null)}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Assinatura — {viewSig?.nome}</DialogTitle>
            <DialogDescription>Visualização da assinatura registrada.</DialogDescription>
          </DialogHeader>
          {viewSig && <img src={viewSig.url} alt={`Assinatura de ${viewSig.nome}`} className="w-full rounded-md border bg-white" />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

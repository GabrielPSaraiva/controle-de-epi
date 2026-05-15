import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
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
import { Package, PlusCircle, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

interface Epi {
  id: string; nome: string; tipo: string; quantidade: number; data_validade: string | null; local_armazenamento: string | null; tamanho: string | null; setor: string | null;
}
interface TamanhoOption { id: string; nome: string; }
interface SetorOption { id: string; nome: string; }

const tiposEpi = ['Capacete', 'Luva', 'Máscara', 'Óculos', 'Protetor auricular', 'Bota', 'Avental', 'Cinto de segurança', 'Outro'];

export default function CadastroEpi() {
  const { filial } = useFilial();
  const isMobile = useIsMobile();
  const [epis, setEpis] = useState<Epi[]>([]);
  const [search, setSearch] = useState('');
  const [tamanhosMap, setTamanhosMap] = useState<Record<string, TamanhoOption[]>>({});
  const [setores, setSetores] = useState<SetorOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Epi | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Epi | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [nome, setNome] = useState('');
  const [tipo, setTipo] = useState('');
  const [quantidade, setQuantidade] = useState('');
  const [dataValidade, setDataValidade] = useState('');
  const [local, setLocal] = useState('');
  const [tamanho, setTamanho] = useState('');
  const [setor, setSetor] = useState('');
  const [erro, setErro] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchEpis = async () => {
    setLoading(true);
    const [{ data }, { data: tamData }, { data: setData }] = await Promise.all([
      (supabase as any).from('epis').select('*').eq('filial', filial).order('nome'),
      (supabase as any).from('epi_tamanhos').select('id, epi_id, nome').order('nome'),
      (supabase as any).from('setores').select('id, nome').order('nome'),
    ]);
    if (data) setEpis(data);
    if (tamData) {
      const map: Record<string, TamanhoOption[]> = {};
      tamData.forEach((t: any) => {
        if (!map[t.epi_id]) map[t.epi_id] = [];
        map[t.epi_id].push({ id: t.id, nome: t.nome });
      });
      setTamanhosMap(map);
    }
    if (setData) setSetores(setData);
    setLoading(false);
  };

  useEffect(() => { fetchEpis(); }, [filial]);

  const resetForm = () => { setNome(''); setTipo(''); setQuantidade(''); setDataValidade(''); setLocal(''); setTamanho(''); setSetor(''); setErro(''); setEditing(null); };

  const openEdit = (epi: Epi) => {
    setEditing(epi); setNome(epi.nome); setTipo(epi.tipo); setQuantidade(String(epi.quantidade));
    setDataValidade(epi.data_validade || ''); setLocal(epi.local_armazenamento || ''); setTamanho(epi.tamanho || ''); setSetor(epi.setor || '');
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!nome.trim()) { setErro('Informe o nome do EPI.'); return; }
    if (!tipo) { setErro('Selecione o tipo.'); return; }
    setSaving(true); setErro('');

    const payload = {
      nome: nome.trim(), tipo, quantidade: quantidade ? Number(quantidade) : 0,
      data_validade: dataValidade || null, local_armazenamento: local.trim() || null,
      tamanho: tamanho.trim() || null,
      setor: setor || null,
      filial,
    };

    let error;
    if (editing) {
      ({ error } = await (supabase as any).from('epis').update(payload).eq('id', editing.id));
    } else {
      ({ error } = await (supabase as any).from('epis').insert(payload));
    }

    setSaving(false);
    if (error) { setErro(error.message); return; }
    toast.success(editing ? 'EPI atualizado!' : 'EPI cadastrado!');
    setShowForm(false); resetForm(); fetchEpis();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const { error } = await (supabase as any).from('epis').delete().eq('id', deleteTarget.id);
    setDeleting(false);
    if (error) { toast.error('Erro ao excluir EPI.'); } else {
      toast.success('EPI excluído.'); fetchEpis();
    }
    setDeleteTarget(null);
  };

  const getValidadeBadge = (dv: string | null) => {
    if (!dv) return null;
    const d = new Date(dv); const today = new Date();
    const diff = Math.ceil((d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diff < 0) return <Badge variant="destructive" className="text-[10px]">Vencido</Badge>;
    if (diff <= 30) return <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400 text-[10px]">Vence em {diff}d</Badge>;
    return <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400 text-[10px]">Válido</Badge>;
  };

  const episFiltrados = epis.filter(e => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return [e.nome, e.tipo, e.setor, e.tamanho, e.local_armazenamento]
      .filter(Boolean)
      .some(v => String(v).toLowerCase().includes(q));
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="flex items-center gap-2 flex-wrap">
          <Package className="h-5 w-5 text-emerald-600" />
          <h2 className="text-lg font-bold">Cadastro de EPIs</h2>
          <Badge variant="secondary" className="text-xs">{episFiltrados.length} de {epis.length} item(ns)</Badge>
        </div>
        <Button onClick={() => { resetForm(); setShowForm(true); }} className="gap-2 w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700">
          <PlusCircle className="h-4 w-4" /> Novo EPI
        </Button>
      </div>

      <Input
        value={search}
        onChange={e => setSearch(e.target.value)}
        placeholder="Pesquisar por nome, tipo, setor, tamanho ou local..."
        className="max-w-md"
      />

      {loading ? <p className="text-center text-muted-foreground py-8">Carregando...</p> : isMobile ? (
        <div className="space-y-3">
          {episFiltrados.length === 0 ? (
            <p className="text-center text-muted-foreground py-8 text-sm">Nenhum EPI encontrado.</p>
          ) : episFiltrados.map(epi => (
            <Card key={epi.id}>
              <CardContent className="p-4 space-y-2">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-semibold">{epi.nome}</p>
                    <p className="text-xs text-muted-foreground">{epi.tipo}{epi.tamanho ? ` • Tam: ${epi.tamanho}` : ''}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Badge variant="secondary" className="text-[10px]">Qtd: {epi.quantidade}</Badge>
                    {getValidadeBadge(epi.data_validade)}
                  </div>
                </div>
                {epi.local_armazenamento && <p className="text-xs text-muted-foreground">Local: {epi.local_armazenamento}</p>}
                {epi.setor && <p className="text-xs text-muted-foreground">Setor: {epi.setor}</p>}
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" onClick={() => openEdit(epi)}><Pencil className="h-3.5 w-3.5 mr-1" /> Editar</Button>
                  <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setDeleteTarget(epi)}><Trash2 className="h-3.5 w-3.5 mr-1" /> Excluir</Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Tamanho</TableHead>
                <TableHead>Setor</TableHead>
                <TableHead className="text-center">Qtd</TableHead>
                <TableHead>Validade</TableHead>
                <TableHead>Local</TableHead>
                <TableHead className="w-[100px]">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {episFiltrados.length === 0 ? (
                <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-6 text-sm">Nenhum EPI encontrado.</TableCell></TableRow>
              ) : episFiltrados.map(epi => (
                <TableRow key={epi.id}>
                  <TableCell className="font-medium">{epi.nome}</TableCell>
                  <TableCell>{epi.tipo}</TableCell>
                  <TableCell className="text-muted-foreground">{epi.tamanho || '—'}</TableCell>
                  <TableCell className="text-muted-foreground">{epi.setor || '—'}</TableCell>
                  <TableCell className="text-center">{epi.quantidade}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {epi.data_validade ? new Date(epi.data_validade + 'T00:00:00').toLocaleDateString('pt-BR') : '—'}
                      {getValidadeBadge(epi.data_validade)}
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{epi.local_armazenamento || '—'}</TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(epi)}><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeleteTarget(epi)}><Trash2 className="h-4 w-4" /></Button>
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
            <DialogTitle>{editing ? 'Editar EPI' : 'Novo EPI'}</DialogTitle>
            <DialogDescription>Preencha os dados do equipamento de proteção.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <label className="text-sm font-medium">Nome do EPI *</label>
              <Input value={nome} onChange={e => setNome(e.target.value)} placeholder="Ex: Luva de borracha" maxLength={100} />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Tipo *</label>
              <Select value={tipo} onValueChange={setTipo}>
                <SelectTrigger><SelectValue placeholder="Selecione o tipo" /></SelectTrigger>
                <SelectContent>{tiposEpi.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Quantidade</label>
              <Input type="number" min="0" value={quantidade} onChange={e => setQuantidade(e.target.value)} placeholder="0" />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Tamanho</label>
              {editing ? (
                (() => {
                  const tamanhosDeste = tamanhosMap[editing.id] || [];
                  return tamanhosDeste.length > 0 ? (
                    <Select value={tamanho} onValueChange={setTamanho}>
                      <SelectTrigger><SelectValue placeholder="Selecione o tamanho" /></SelectTrigger>
                      <SelectContent>{tamanhosDeste.map(t => <SelectItem key={t.id} value={t.nome}>{t.nome}</SelectItem>)}</SelectContent>
                    </Select>
                  ) : (
                    <Input value={tamanho} onChange={e => setTamanho(e.target.value)} placeholder="Nenhum tamanho cadastrado" maxLength={20} />
                  );
                })()
              ) : (
                <p className="text-xs text-muted-foreground py-2">Salve o EPI primeiro, depois cadastre os tamanhos em Configurações.</p>
              )}
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Data de Validade</label>
              <Input type="date" value={dataValidade} onChange={e => setDataValidade(e.target.value)} />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Local de Armazenamento</label>
              <Input value={local} onChange={e => setLocal(e.target.value)} placeholder="Ex: Almoxarifado" maxLength={100} />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Setor</label>
              {setores.length === 0 ? (
                <p className="text-xs text-muted-foreground py-2">Nenhum setor cadastrado. Cadastre em Configurações.</p>
              ) : (
                <Select value={setor} onValueChange={setSetor}>
                  <SelectTrigger><SelectValue placeholder="Selecione o setor" /></SelectTrigger>
                  <SelectContent>
                    {setores.map(s => <SelectItem key={s.id} value={s.nome}>{s.nome}</SelectItem>)}
                  </SelectContent>
                </Select>
              )}
            </div>
            {erro && <p className="text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-md">{erro}</p>}
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => setShowForm(false)} className="w-full sm:w-auto">Cancelar</Button>
            <Button onClick={handleSave} disabled={saving} className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700">{saving ? 'Salvando...' : editing ? 'Salvar' : 'Cadastrar'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={open => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir EPI</AlertDialogTitle>
            <AlertDialogDescription>Excluir <strong>{deleteTarget?.nome}</strong>? As entregas vinculadas também serão removidas.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">{deleting ? 'Excluindo...' : 'Excluir'}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

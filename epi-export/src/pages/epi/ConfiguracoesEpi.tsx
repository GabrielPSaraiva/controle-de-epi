import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useFilial } from '@/contexts/FilialContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SearchableSelect } from '@/components/SearchableSelect';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Settings, PlusCircle, Trash2, Ruler, Building2 } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface Epi { id: string; nome: string; tipo: string; setor: string | null; }
interface Tamanho { id: string; epi_id: string; nome: string; quantidade: number; }
interface Setor { id: string; nome: string; }

export default function ConfiguracoesEpi() {
  const { filial } = useFilial();
  const [epis, setEpis] = useState<Epi[]>([]);
  const [selectedEpiId, setSelectedEpiId] = useState('');
  const [tamanhos, setTamanhos] = useState<Tamanho[]>([]);
  const [novoTamanho, setNovoTamanho] = useState('');
  const [novaQtd, setNovaQtd] = useState('0');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Tamanho | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [editQtdTarget, setEditQtdTarget] = useState<Tamanho | null>(null);
  const [editQtdValue, setEditQtdValue] = useState('0');
  const [savingQtd, setSavingQtd] = useState(false);

  // Setores
  const [setores, setSetores] = useState<Setor[]>([]);
  const [novoSetor, setNovoSetor] = useState('');
  const [savingSetor, setSavingSetor] = useState(false);
  const [deleteSetorTarget, setDeleteSetorTarget] = useState<Setor | null>(null);
  const [deletingSetor, setDeletingSetor] = useState(false);

  const fetchSetores = async () => {
    const { data } = await (supabase as any).from('setores').select('id, nome').order('nome');
    if (data) setSetores(data);
  };

  useEffect(() => { fetchSetores(); }, []);

  const handleAddSetor = async () => {
    const nome = novoSetor.trim();
    if (!nome) return;
    if (setores.some(s => s.nome.toLowerCase() === nome.toLowerCase())) {
      toast.error('Este setor já está cadastrado.');
      return;
    }
    setSavingSetor(true);
    const { error } = await (supabase as any).from('setores').insert({ nome });
    setSavingSetor(false);
    if (error) { toast.error('Erro ao adicionar setor: ' + error.message); return; }
    toast.success('Setor adicionado!');
    setNovoSetor('');
    fetchSetores();
  };

  const handleDeleteSetor = async () => {
    if (!deleteSetorTarget) return;
    setDeletingSetor(true);
    const { error } = await (supabase as any).from('setores').delete().eq('id', deleteSetorTarget.id);
    setDeletingSetor(false);
    if (error) { toast.error('Erro ao excluir setor.'); } else {
      toast.success('Setor excluído.');
      setSetores(prev => prev.filter(s => s.id !== deleteSetorTarget.id));
    }
    setDeleteSetorTarget(null);
  };

  useEffect(() => {
    const fetchEpis = async () => {
      setLoading(true);
      const { data } = await (supabase as any).from('epis').select('id, nome, tipo, setor').eq('filial', filial).order('nome');
      if (data) setEpis(data);
      setLoading(false);
    };
    fetchEpis();
  }, [filial]);

  useEffect(() => {
    if (!selectedEpiId) { setTamanhos([]); return; }
    const fetchTamanhos = async () => {
      const { data } = await (supabase as any).from('epi_tamanhos').select('*').eq('epi_id', selectedEpiId).order('nome');
      if (data) setTamanhos(data);
    };
    fetchTamanhos();
  }, [selectedEpiId]);

  const handleAddTamanho = async () => {
    if (!novoTamanho.trim()) return;
    if (!selectedEpiId) { toast.error('Selecione um EPI primeiro.'); return; }
    if (tamanhos.some(t => t.nome.toLowerCase() === novoTamanho.trim().toLowerCase())) {
      toast.error('Este tamanho já está cadastrado para este EPI.');
      return;
    }
    setSaving(true);
    const qtd = Math.max(0, Number(novaQtd) || 0);
    const { error } = await (supabase as any).from('epi_tamanhos').insert({ epi_id: selectedEpiId, nome: novoTamanho.trim(), quantidade: qtd });
    setSaving(false);
    if (error) { toast.error('Erro ao adicionar tamanho: ' + error.message); return; }
    toast.success('Tamanho adicionado!');
    setNovoTamanho(''); setNovaQtd('0');
    const { data } = await (supabase as any).from('epi_tamanhos').select('*').eq('epi_id', selectedEpiId).order('nome');
    if (data) setTamanhos(data);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const { error } = await (supabase as any).from('epi_tamanhos').delete().eq('id', deleteTarget.id);
    setDeleting(false);
    if (error) { toast.error('Erro ao excluir.'); } else {
      toast.success('Tamanho excluído.');
      setTamanhos(prev => prev.filter(t => t.id !== deleteTarget.id));
    }
    setDeleteTarget(null);
  };

  const handleSaveQtd = async () => {
    if (!editQtdTarget) return;
    const novaQ = Math.max(0, Number(editQtdValue) || 0);
    setSavingQtd(true);
    const { error } = await (supabase as any).from('epi_tamanhos').update({ quantidade: novaQ }).eq('id', editQtdTarget.id);
    setSavingQtd(false);
    if (error) { toast.error('Erro ao atualizar quantidade.'); return; }
    toast.success('Quantidade atualizada!');
    setTamanhos(prev => prev.map(t => t.id === editQtdTarget.id ? { ...t, quantidade: novaQ } : t));
    setEditQtdTarget(null);
  };

  const selectedEpi = epis.find(e => e.id === selectedEpiId);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Settings className="h-5 w-5 text-emerald-600" />
        <h2 className="text-lg font-bold">Configurações</h2>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Ruler className="h-4 w-4" />
            Tamanhos por EPI
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? (
            <p className="text-sm text-muted-foreground">Carregando...</p>
          ) : (
            <>
              <div className="space-y-1">
                <label className="text-sm font-medium">Selecione o EPI</label>
                <SearchableSelect
                  value={selectedEpiId}
                  onValueChange={setSelectedEpiId}
                  placeholder="Escolha um EPI"
                  options={epis.map(e => ({ value: e.id, label: `${e.nome}${e.setor ? ` (${e.setor})` : ''}` }))}
                />
              </div>

              {selectedEpiId && (
                <>
                  <div className="flex gap-2">
                    <Input
                      value={novoTamanho}
                      onChange={e => setNovoTamanho(e.target.value)}
                      placeholder="Ex: P, M, G, 40, 42"
                      maxLength={20}
                      onKeyDown={e => e.key === 'Enter' && handleAddTamanho()}
                      className="flex-1"
                    />
                    <Input
                      type="number"
                      min={0}
                      value={novaQtd}
                      onChange={e => setNovaQtd(e.target.value)}
                      placeholder="Qtd"
                      className="w-24"
                      onKeyDown={e => e.key === 'Enter' && handleAddTamanho()}
                    />
                    <Button onClick={handleAddTamanho} disabled={saving || !novoTamanho.trim()} className="gap-1 bg-emerald-600 hover:bg-emerald-700">
                      <PlusCircle className="h-4 w-4" /> Adicionar
                    </Button>
                  </div>

                  <div className="space-y-1">
                    <p className="text-sm font-medium">
                      Tamanhos de: <span className="text-emerald-600">{selectedEpi?.nome}</span>
                    </p>
                    {tamanhos.length === 0 ? (
                      <p className="text-sm text-muted-foreground py-2">Nenhum tamanho cadastrado para este EPI.</p>
                    ) : (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {tamanhos.map(t => (
                          <Badge key={t.id} variant="secondary" className="text-sm px-3 py-1.5 gap-2">
                            <span className="font-semibold">{t.nome}</span>
                            <button
                              onClick={() => { setEditQtdTarget(t); setEditQtdValue(String(t.quantidade ?? 0)); }}
                              className={`px-1.5 rounded text-xs hover:underline ${(t.quantidade ?? 0) <= 0 ? 'text-destructive' : 'text-emerald-700'}`}
                              title="Editar quantidade"
                            >
                              {t.quantidade ?? 0} un
                            </button>
                            <button
                              onClick={() => setDeleteTarget(t)}
                              className="text-destructive hover:text-destructive/80 ml-1"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Building2 className="h-4 w-4" />
            Setores
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              value={novoSetor}
              onChange={e => setNovoSetor(e.target.value)}
              placeholder="Ex: Almoxarifado, Manutenção"
              maxLength={60}
              onKeyDown={e => e.key === 'Enter' && handleAddSetor()}
              className="flex-1"
            />
            <Button onClick={handleAddSetor} disabled={savingSetor || !novoSetor.trim()} className="gap-1 bg-emerald-600 hover:bg-emerald-700">
              <PlusCircle className="h-4 w-4" /> Adicionar
            </Button>
          </div>
          {setores.length === 0 ? (
            <p className="text-sm text-muted-foreground py-2">Nenhum setor cadastrado.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {setores.map(s => (
                <Badge key={s.id} variant="secondary" className="text-sm px-3 py-1.5 gap-2">
                  <span className="font-medium">{s.nome}</span>
                  <button onClick={() => setDeleteSetorTarget(s)} className="text-destructive hover:text-destructive/80 ml-1">
                    <Trash2 className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={!!deleteSetorTarget} onOpenChange={open => !open && setDeleteSetorTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir Setor</AlertDialogTitle>
            <AlertDialogDescription>Excluir o setor <strong>{deleteSetorTarget?.nome}</strong>?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingSetor}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteSetor} disabled={deletingSetor} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deletingSetor ? 'Excluindo...' : 'Excluir'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={open => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir Tamanho</AlertDialogTitle>
            <AlertDialogDescription>Excluir o tamanho <strong>{deleteTarget?.nome}</strong>?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleting ? 'Excluindo...' : 'Excluir'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={!!editQtdTarget} onOpenChange={open => !open && setEditQtdTarget(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Editar quantidade</DialogTitle>
            <DialogDescription>Tamanho <strong>{editQtdTarget?.nome}</strong></DialogDescription>
          </DialogHeader>
          <Input type="number" min={0} value={editQtdValue} onChange={e => setEditQtdValue(e.target.value)} autoFocus />
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditQtdTarget(null)} disabled={savingQtd}>Cancelar</Button>
            <Button onClick={handleSaveQtd} disabled={savingQtd} className="bg-emerald-600 hover:bg-emerald-700">
              {savingQtd ? 'Salvando...' : 'Salvar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

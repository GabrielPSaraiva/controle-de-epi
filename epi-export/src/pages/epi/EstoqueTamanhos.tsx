import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useFilial } from '@/contexts/FilialContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { BoxIcon, Pencil, Search } from 'lucide-react';
import { toast } from 'sonner';

interface Epi { id: string; nome: string; tipo: string; }
interface Tamanho { id: string; epi_id: string; nome: string; quantidade: number; }

export default function EstoqueTamanhos() {
  const { filial } = useFilial();
  const [epis, setEpis] = useState<Epi[]>([]);
  const [tamanhos, setTamanhos] = useState<Tamanho[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [editTarget, setEditTarget] = useState<Tamanho | null>(null);
  const [editValue, setEditValue] = useState('0');
  const [saving, setSaving] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    const { data: episData } = await (supabase as any)
      .from('epis').select('id, nome, tipo').eq('filial', filial).order('nome');
    if (episData) {
      setEpis(episData);
      const ids = episData.map((e: Epi) => e.id);
      if (ids.length) {
        const { data: tamData } = await (supabase as any)
          .from('epi_tamanhos').select('*').in('epi_id', ids).order('nome');
        if (tamData) setTamanhos(tamData);
      } else {
        setTamanhos([]);
      }
    }
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [filial]);

  const handleSave = async () => {
    if (!editTarget) return;
    const novaQ = Math.max(0, Number(editValue) || 0);
    setSaving(true);
    const { error } = await (supabase as any)
      .from('epi_tamanhos').update({ quantidade: novaQ }).eq('id', editTarget.id);
    setSaving(false);
    if (error) { toast.error('Erro ao atualizar: ' + error.message); return; }
    toast.success('Quantidade atualizada!');
    setTamanhos(prev => prev.map(t => t.id === editTarget.id ? { ...t, quantidade: novaQ } : t));
    setEditTarget(null);
  };

  const episFiltrados = epis.filter(e =>
    !search || e.nome.toLowerCase().includes(search.toLowerCase()) || e.tipo.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <BoxIcon className="h-5 w-5 text-emerald-600" />
        <h2 className="text-lg font-bold">Estoque por Tamanho</h2>
      </div>

      <Card>
        <CardContent className="p-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Buscar EPI..."
              className="pl-9"
            />
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <p className="text-center text-muted-foreground py-8">Carregando...</p>
      ) : episFiltrados.length === 0 ? (
        <p className="text-center text-muted-foreground py-8">Nenhum EPI encontrado.</p>
      ) : (
        <div className="space-y-3">
          {episFiltrados.map(epi => {
            const tams = tamanhos.filter(t => t.epi_id === epi.id);
            return (
              <Card key={epi.id}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center justify-between">
                    <span>{epi.nome} <span className="text-xs text-muted-foreground font-normal">({epi.tipo})</span></span>
                    <Badge variant="secondary" className="text-xs">{tams.length} tamanho(s)</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {tams.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Nenhum tamanho cadastrado.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {tams.map(t => {
                        const zero = (t.quantidade ?? 0) <= 0;
                        return (
                          <Badge key={t.id} variant="secondary" className="text-sm px-3 py-1.5 gap-2">
                            <span className="font-semibold">{t.nome}</span>
                            <span className={zero ? 'text-destructive' : 'text-emerald-700 dark:text-emerald-400'}>
                              {t.quantidade ?? 0} un
                            </span>
                            <button
                              onClick={() => { setEditTarget(t); setEditValue(String(t.quantidade ?? 0)); }}
                              className="text-muted-foreground hover:text-foreground ml-1"
                              title="Editar quantidade"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                          </Badge>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={!!editTarget} onOpenChange={open => !open && setEditTarget(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Editar quantidade</DialogTitle>
            <DialogDescription>Tamanho <strong>{editTarget?.nome}</strong></DialogDescription>
          </DialogHeader>
          <Input type="number" min={0} value={editValue} onChange={e => setEditValue(e.target.value)} autoFocus />
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTarget(null)} disabled={saving}>Cancelar</Button>
            <Button onClick={handleSave} disabled={saving} className="bg-emerald-600 hover:bg-emerald-700">
              {saving ? 'Salvando...' : 'Salvar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useFilial } from '@/contexts/FilialContext';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useIsMobile } from '@/hooks/use-mobile';
import { FileSignature, Search, Eye, X } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { MonthYearPicker } from '@/components/MonthYearPicker';

interface Row {
  id: string;
  colaborador_nome: string;
  quantidade: number;
  data_entrega: string;
  observacao: string | null;
  assinatura_url: string | null;
  epi_nome: string;
  epi_tipo: string;
  epi_tamanho: string | null;
}

export default function AssinaturasEpi() {
  const { filial } = useFilial();
  const isMobile = useIsMobile();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [mesDe, setMesDe] = useState('');
  const [mesAte, setMesAte] = useState('');
  const [view, setView] = useState<{ url: string; row: Row } | null>(null);

  useEffect(() => {
    const fetch = async () => {
      setLoading(true);
      const [{ data: entregas }, { data: epis }] = await Promise.all([
        (supabase as any)
          .from('epi_entregas')
          .select('id, colaborador_nome, quantidade, data_entrega, observacao, assinatura_url, epi_id')
          .eq('filial', filial)
          .not('assinatura_url', 'is', null)
          .order('data_entrega', { ascending: false }),
        (supabase as any).from('epis').select('id, nome, tipo, tamanho').eq('filial', filial),
      ]);
      const map = Object.fromEntries((epis || []).map((e: any) => [e.id, e]));
      setRows((entregas || []).map((e: any) => ({
        id: e.id,
        colaborador_nome: e.colaborador_nome,
        quantidade: e.quantidade,
        data_entrega: e.data_entrega,
        observacao: e.observacao,
        assinatura_url: e.assinatura_url,
        epi_nome: map[e.epi_id]?.nome || 'Desconhecido',
        epi_tipo: map[e.epi_id]?.tipo || '',
        epi_tamanho: map[e.epi_id]?.tamanho || null,
      })));
      setLoading(false);
    };
    fetch();
  }, [filial]);

  const filtered = rows.filter(r => {
    if (search && !r.colaborador_nome.toLowerCase().includes(search.toLowerCase())) return false;
    const mes = r.data_entrega.substring(0, 7);
    if (mesDe && mes < mesDe) return false;
    if (mesAte && mes > mesAte) return false;
    return true;
  });
  const temFiltro = !!(search || mesDe || mesAte);
  const limpar = () => { setSearch(''); setMesDe(''); setMesAte(''); };

  const handleView = async (r: Row) => {
    if (!r.assinatura_url) return;
    const { data, error } = await supabase.storage.from('epi-assinaturas').createSignedUrl(r.assinatura_url, 300);
    if (error || !data) { toast.error('Erro ao carregar assinatura.'); return; }
    setView({ url: data.signedUrl, row: r });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 flex-wrap">
        <FileSignature className="h-5 w-5 text-emerald-600" />
        <h2 className="text-lg font-bold">Assinaturas</h2>
        <Badge variant="secondary" className="text-xs">{filtered.length} registro(s)</Badge>
      </div>

      <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar por colaborador..." className="pl-9" />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground font-medium whitespace-nowrap">De:</span>
            <MonthYearPicker value={mesDe} onChange={setMesDe} placeholder="Mês início" className="w-[155px] h-10 text-sm" />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground font-medium whitespace-nowrap">Até:</span>
            <MonthYearPicker value={mesAte} onChange={setMesAte} placeholder="Mês fim" className="w-[155px] h-10 text-sm" />
          </div>
          {temFiltro && (
            <Button variant="outline" size="sm" onClick={limpar} className="gap-1">
              <X className="h-3.5 w-3.5" /> Limpar
            </Button>
          )}
        </div>
      </div>

      {loading ? (
        <p className="text-center text-muted-foreground py-8">Carregando...</p>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-8">{search ? 'Nenhum registro encontrado.' : 'Nenhuma assinatura registrada ainda.'}</p>
      ) : isMobile ? (
        <div className="space-y-2">
          {filtered.map(r => (
            <Card key={r.id}>
              <CardContent className="p-3 space-y-1">
                <div className="flex justify-between items-start">
                  <p className="font-semibold text-sm">{r.colaborador_nome}</p>
                  <p className="text-xs text-muted-foreground">{new Date(r.data_entrega + 'T00:00:00').toLocaleDateString('pt-BR')}</p>
                </div>
                <p className="text-xs text-muted-foreground">{r.epi_nome} ({r.epi_tipo}){r.epi_tamanho ? ` • Tam: ${r.epi_tamanho}` : ''} — Qtd: {r.quantidade}</p>
                <Button variant="outline" size="sm" className="gap-1 mt-1" onClick={() => handleView(r)}>
                  <Eye className="h-3.5 w-3.5" /> Ver assinatura
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Colaborador</TableHead>
                <TableHead>EPI Entregue</TableHead>
                <TableHead>Tamanho</TableHead>
                <TableHead className="text-center">Qtd</TableHead>
                <TableHead>Data</TableHead>
                <TableHead className="text-center">Assinatura</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(r => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{r.colaborador_nome}</TableCell>
                  <TableCell>{r.epi_nome} <span className="text-xs text-muted-foreground">({r.epi_tipo})</span></TableCell>
                  <TableCell className="text-muted-foreground">{r.epi_tamanho || '—'}</TableCell>
                  <TableCell className="text-center">{r.quantidade}</TableCell>
                  <TableCell>{new Date(r.data_entrega + 'T00:00:00').toLocaleDateString('pt-BR')}</TableCell>
                  <TableCell className="text-center">
                    <Button variant="ghost" size="sm" className="text-emerald-600 gap-1" onClick={() => handleView(r)}>
                      <Eye className="h-4 w-4" /> Ver
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      <Dialog open={!!view} onOpenChange={(o) => !o && setView(null)}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Assinatura — {view?.row.colaborador_nome}</DialogTitle>
            <DialogDescription>
              {view && (
                <>
                  {view.row.epi_nome} ({view.row.epi_tipo}){view.row.epi_tamanho ? ` • Tamanho: ${view.row.epi_tamanho}` : ''} — Qtd: {view.row.quantidade} • {new Date(view.row.data_entrega + 'T00:00:00').toLocaleDateString('pt-BR')}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          {view && (
            <div className="space-y-2">
              <img src={view.url} alt={`Assinatura de ${view.row.colaborador_nome}`} className="w-full rounded-md border bg-white" />
              {view.row.observacao && <p className="text-xs text-muted-foreground">Obs: {view.row.observacao}</p>}
              <a href={view.url} target="_blank" rel="noopener noreferrer" className="text-xs text-emerald-600 hover:underline">Abrir em nova aba</a>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

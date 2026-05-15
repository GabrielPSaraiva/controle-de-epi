import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useFilial } from '@/contexts/FilialContext';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { useIsMobile } from '@/hooks/use-mobile';
import { BoxIcon, Search } from 'lucide-react';

interface EpiItem {
  id: string; nome: string; tipo: string; quantidade: number; data_validade: string | null; total_entregue: number; tamanho: string | null;
}

export default function EstoqueEpi() {
  const { filial } = useFilial();
  const [epis, setEpis] = useState<EpiItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const isMobile = useIsMobile();

  const fetchData = async () => {
    const [{ data: episData }, { data: entregasData }] = await Promise.all([
      (supabase as any).from('epis').select('*').eq('filial', filial).order('nome'),
      (supabase as any).from('epi_entregas').select('epi_id, quantidade').eq('filial', filial),
    ]);
    if (episData) {
      const entregasPorEpi: Record<string, number> = {};
      (entregasData || []).forEach((e: any) => {
        entregasPorEpi[e.epi_id] = (entregasPorEpi[e.epi_id] || 0) + (e.quantidade || 1);
      });
      setEpis(episData.map((e: any) => ({
        id: e.id, nome: e.nome, tipo: e.tipo, quantidade: e.quantidade,
        data_validade: e.data_validade, tamanho: e.tamanho ?? null, total_entregue: entregasPorEpi[e.id] || 0,
      })));
    }
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [filial]);

  const filtered = epis.filter(e =>
    !search || e.nome.toLowerCase().includes(search.toLowerCase()) || e.tipo.toLowerCase().includes(search.toLowerCase()) || (e.tamanho || '').toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return <p className="text-center text-muted-foreground py-8">Carregando...</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="flex items-center gap-2">
          <BoxIcon className="h-5 w-5 text-emerald-600" />
          <h2 className="text-lg font-bold">Estoque de EPI</h2>
          <Badge variant="secondary" className="text-xs">{filtered.length} item(s)</Badge>
        </div>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar EPI..." className="pl-9" />
      </div>

      {filtered.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-8">{search ? 'Nenhum EPI encontrado.' : 'Nenhum EPI cadastrado.'}</p>
      ) : isMobile ? (
        <div className="space-y-2">
          {filtered.map(e => (
            <Card key={e.id}>
              <CardContent className="p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <p className="font-medium text-sm truncate">{e.nome}</p>
                  <div className="flex gap-1 items-center">
                    {e.tamanho && <Badge variant="outline" className="text-[10px]">Tam: {e.tamanho}</Badge>}
                    <Badge variant="outline" className="text-[10px]">{e.tipo}</Badge>
                  </div>
                </div>
                <div className="flex gap-4 text-xs text-muted-foreground">
                  <span>Estoque: <strong className="text-foreground">{e.quantidade}</strong></span>
                  <span>Entregues: <strong className="text-foreground">{e.total_entregue}</strong></span>
                </div>
                {e.quantidade <= 0 && <Badge variant="destructive" className="text-[10px]">Sem estoque</Badge>}
                {e.quantidade > 0 && e.quantidade <= 5 && <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 text-[10px]">Estoque baixo</Badge>}
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Tamanho</TableHead>
                <TableHead className="text-center">Em Estoque</TableHead>
                <TableHead className="text-center">Entregues</TableHead>
                <TableHead className="text-center">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(e => (
                <TableRow key={e.id}>
                  <TableCell className="font-medium">{e.nome}</TableCell>
                  <TableCell>{e.tipo}</TableCell>
                  <TableCell className="text-muted-foreground">{e.tamanho || '—'}</TableCell>
                  <TableCell className="text-center font-bold">{e.quantidade}</TableCell>
                  <TableCell className="text-center">{e.total_entregue}</TableCell>
                  <TableCell className="text-center">
                    {e.quantidade <= 0 ? (
                      <Badge variant="destructive" className="text-[10px]">Sem estoque</Badge>
                    ) : e.quantidade <= 5 ? (
                      <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 text-[10px]">Estoque baixo</Badge>
                    ) : (
                      <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300 text-[10px]">OK</Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}

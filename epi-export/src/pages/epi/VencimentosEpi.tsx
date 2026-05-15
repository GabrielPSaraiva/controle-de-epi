import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useFilial } from '@/contexts/FilialContext';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useIsMobile } from '@/hooks/use-mobile';
import { AlertTriangle, Package, Flame, Droplets } from 'lucide-react';

type Categoria = 'epi' | 'extintor' | 'hidrante';

interface ItemVencimento {
  id: string;
  categoria: Categoria;
  nome: string;
  tipo: string;
  detalhe: string; // Qtd para EPI, localização para extintor/hidrante
  data_validade: string;
  motivo: string; // 'Validade' | 'Próxima Recarga' | 'Próxima Inspeção'
  dias_restantes: number;
}

const calcDias = (data: string) => Math.ceil((new Date(data + 'T00:00:00').getTime() - new Date().setHours(0, 0, 0, 0)) / (1000 * 60 * 60 * 24));

export default function VencimentosEpi() {
  const { filial } = useFilial();
  const isMobile = useIsMobile();
  const [itens, setItens] = useState<ItemVencimento[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtro, setFiltro] = useState('30');
  const [categoriaFiltro, setCategoriaFiltro] = useState<'todos' | Categoria>('todos');

  useEffect(() => {
    const fetch = async () => {
      setLoading(true);
      const [episRes, extRes, hidRes] = await Promise.all([
        (supabase as any).from('epis').select('*').eq('filial', filial).not('data_validade', 'is', null),
        (supabase as any).from('extintores').select('*').eq('filial', filial).eq('ativo', true),
        (supabase as any).from('hidrantes').select('*').eq('filial', filial).eq('ativo', true),
      ]);

      const lista: ItemVencimento[] = [];

      (episRes.data || []).forEach((e: any) => {
        if (e.data_validade) lista.push({
          id: `epi-${e.id}`, categoria: 'epi', nome: e.nome, tipo: e.tipo,
          detalhe: `Qtd: ${e.quantidade}`, data_validade: e.data_validade, motivo: 'Validade',
          dias_restantes: calcDias(e.data_validade),
        });
      });

      (extRes.data || []).forEach((e: any) => {
        if (e.data_validade) lista.push({
          id: `ext-val-${e.id}`, categoria: 'extintor', nome: `Extintor #${e.numero}`, tipo: e.tipo,
          detalhe: e.localizacao, data_validade: e.data_validade, motivo: 'Validade',
          dias_restantes: calcDias(e.data_validade),
        });
        if (e.data_proxima_recarga) lista.push({
          id: `ext-rec-${e.id}`, categoria: 'extintor', nome: `Extintor #${e.numero}`, tipo: e.tipo,
          detalhe: e.localizacao, data_validade: e.data_proxima_recarga, motivo: 'Próxima Recarga',
          dias_restantes: calcDias(e.data_proxima_recarga),
        });
      });

      (hidRes.data || []).forEach((h: any) => {
        if (h.data_validade) lista.push({
          id: `hid-val-${h.id}`, categoria: 'hidrante', nome: `Hidrante #${h.numero}`, tipo: h.tipo,
          detalhe: h.localizacao, data_validade: h.data_validade, motivo: 'Validade',
          dias_restantes: calcDias(h.data_validade),
        });
        if (h.data_proxima_inspecao) lista.push({
          id: `hid-insp-${h.id}`, categoria: 'hidrante', nome: `Hidrante #${h.numero}`, tipo: h.tipo,
          detalhe: h.localizacao, data_validade: h.data_proxima_inspecao, motivo: 'Próxima Inspeção',
          dias_restantes: calcDias(h.data_proxima_inspecao),
        });
      });

      lista.sort((a, b) => a.dias_restantes - b.dias_restantes);
      setItens(lista);
      setLoading(false);
    };
    fetch();
  }, [filial]);

  const filtered = itens.filter(e => {
    if (categoriaFiltro !== 'todos' && e.categoria !== categoriaFiltro) return false;
    if (filtro === 'vencidos') return e.dias_restantes < 0;
    return e.dias_restantes <= Number(filtro) && e.dias_restantes >= 0;
  });

  const categoriaIcon = (c: Categoria) => {
    if (c === 'extintor') return <Flame className="h-3.5 w-3.5 text-red-500" />;
    if (c === 'hidrante') return <Droplets className="h-3.5 w-3.5 text-blue-500" />;
    return <Package className="h-3.5 w-3.5 text-emerald-500" />;
  };

  const categoriaLabel = (c: Categoria) => c === 'extintor' ? 'Extintor' : c === 'hidrante' ? 'Hidrante' : 'EPI';

  const getBadge = (dias: number) => {
    if (dias < 0) return <Badge variant="destructive" className="text-[10px]">Vencido há {Math.abs(dias)}d</Badge>;
    if (dias <= 30) return <Badge className="bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400 text-[10px]">{dias}d restantes</Badge>;
    if (dias <= 60) return <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400 text-[10px]">{dias}d restantes</Badge>;
    return <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400 text-[10px]">{dias}d restantes</Badge>;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-amber-500" />
          <h2 className="text-lg font-bold">Controle de Vencimentos</h2>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
          <Select value={categoriaFiltro} onValueChange={(v) => setCategoriaFiltro(v as any)}>
            <SelectTrigger className="w-full sm:w-[160px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todas categorias</SelectItem>
              <SelectItem value="epi">EPIs</SelectItem>
              <SelectItem value="extintor">Extintores</SelectItem>
              <SelectItem value="hidrante">Hidrantes</SelectItem>
            </SelectContent>
          </Select>
          <Select value={filtro} onValueChange={setFiltro}>
            <SelectTrigger className="w-full sm:w-[180px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="vencidos">Vencidos</SelectItem>
              <SelectItem value="30">Próximos 30 dias</SelectItem>
              <SelectItem value="60">Próximos 60 dias</SelectItem>
              <SelectItem value="90">Próximos 90 dias</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {loading ? <p className="text-center text-muted-foreground py-8">Carregando...</p> : filtered.length === 0 ? (
        <Card><CardContent className="p-6 text-center text-muted-foreground">Nenhum item encontrado para o filtro selecionado.</CardContent></Card>
      ) : isMobile ? (
        <div className="space-y-3">
          {filtered.map(item => (
            <Card key={item.id} className={item.dias_restantes < 0 ? 'border-red-300 dark:border-red-700' : item.dias_restantes <= 30 ? 'border-amber-300 dark:border-amber-700' : ''}>
              <CardContent className="p-4 space-y-1">
                <div className="flex justify-between items-start">
                  <div>
                    <div className="flex items-center gap-1.5">
                      {categoriaIcon(item.categoria)}
                      <p className="font-semibold">{item.nome}</p>
                    </div>
                    <p className="text-xs text-muted-foreground">{item.tipo} — {item.detalhe}</p>
                  </div>
                  {getBadge(item.dias_restantes)}
                </div>
                <p className="text-xs text-muted-foreground">{item.motivo}: {new Date(item.data_validade + 'T00:00:00').toLocaleDateString('pt-BR')}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Categoria</TableHead>
                <TableHead>Nome</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Detalhe</TableHead>
                <TableHead>Motivo</TableHead>
                <TableHead>Data</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(item => (
                <TableRow key={item.id}>
                  <TableCell><div className="flex items-center gap-1.5 text-xs">{categoriaIcon(item.categoria)} {categoriaLabel(item.categoria)}</div></TableCell>
                  <TableCell className="font-medium">{item.nome}</TableCell>
                  <TableCell>{item.tipo}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{item.detalhe}</TableCell>
                  <TableCell className="text-xs">{item.motivo}</TableCell>
                  <TableCell>{new Date(item.data_validade + 'T00:00:00').toLocaleDateString('pt-BR')}</TableCell>
                  <TableCell>{getBadge(item.dias_restantes)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

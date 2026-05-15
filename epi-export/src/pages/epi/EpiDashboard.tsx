import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useFilial } from '@/contexts/FilialContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Package, ClipboardList, AlertTriangle, CheckCircle, BarChart3, Flame, Droplets, ChevronRight, PackageX } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useIsMobile } from '@/hooks/use-mobile';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, PieChart, Pie, Cell } from 'recharts';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';

interface EpiItem {
  id: string; nome: string; tipo: string; quantidade: number; data_validade: string | null; total_entregue: number;
}
interface EntregaRaw {
  epi_id: string; quantidade: number; data_entrega: string;
}
interface EntregaMes { mes: string; key: string; quantidade: number; }
interface EntregaTipo { tipo: string; quantidade: number; }

interface ExtintorAlerta {
  id: string;
  numero: string;
  tipo: string;
  localizacao: string;
  data_validade: string | null;
  data_proxima_recarga: string | null;
  diasValidade: number | null;
  diasRecarga: number | null;
}

interface HidranteAlerta {
  id: string;
  numero: string;
  tipo: string;
  localizacao: string;
  data_validade: string | null;
  data_proxima_inspecao: string | null;
  diasValidade: number | null;
  diasInspecao: number | null;
}

const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316', '#6366f1'];
const mesesAbrev = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

type Periodo = '3' | '6' | '12' | 'all';

export default function EpiDashboard() {
  const { filial } = useFilial();
  const navigate = useNavigate();
  const [epis, setEpis] = useState<EpiItem[]>([]);
  const [allEntregas, setAllEntregas] = useState<EntregaRaw[]>([]);
  const [episMap, setEpisMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [periodo, setPeriodo] = useState<Periodo>('6');
  const [mesSelecionado, setMesSelecionado] = useState<string | null>(null);
  const [extintores, setExtintores] = useState<any[]>([]);
  const [hidrantesData, setHidrantesData] = useState<any[]>([]);
  const isMobile = useIsMobile();

  useEffect(() => {
    const fetchData = async () => {
      const [{ data: episData }, { data: entregasData }, { data: extData }, { data: hidData }] = await Promise.all([
        (supabase as any).from('epis').select('*').eq('filial', filial).order('nome'),
        (supabase as any).from('epi_entregas').select('epi_id, quantidade, data_entrega').eq('filial', filial),
        (supabase as any).from('extintores').select('id, numero, tipo, localizacao, data_validade, data_proxima_recarga').eq('filial', filial).eq('ativo', true),
        (supabase as any).from('hidrantes').select('id, numero, tipo, localizacao, data_validade, data_proxima_inspecao').eq('filial', filial).eq('ativo', true),
      ]);
      setExtintores(extData || []);
      setHidrantesData(hidData || []);

      if (episData) {
        const map: Record<string, string> = {};
        episData.forEach((e: any) => { map[e.id] = e.tipo; });
        setEpisMap(map);

        const entregasPorEpi: Record<string, number> = {};
        (entregasData || []).forEach((e: any) => {
          entregasPorEpi[e.epi_id] = (entregasPorEpi[e.epi_id] || 0) + (e.quantidade || 1);
        });

        setEpis(episData.map((e: any) => ({
          id: e.id, nome: e.nome, tipo: e.tipo, quantidade: e.quantidade,
          data_validade: e.data_validade, total_entregue: entregasPorEpi[e.id] || 0,
        })));
        setAllEntregas(entregasData || []);
      }
      setLoading(false);
    };
    fetchData();
  }, [filial]);

  const { entregasPorMes, filtradas } = useMemo(() => {
    const now = new Date();
    const numMeses = periodo === 'all' ? 24 : Number(periodo);

    const dataLimite = new Date(now.getFullYear(), now.getMonth() - numMeses + 1, 1);

    const filtradas = periodo === 'all'
      ? allEntregas
      : allEntregas.filter(e => {
          if (!e.data_entrega) return false;
          const d = new Date(e.data_entrega + 'T00:00:00');
          return d >= dataLimite;
        });

    // Por mês
    const porMes: Record<string, number> = {};
    filtradas.forEach(e => {
      if (!e.data_entrega) return;
      const d = new Date(e.data_entrega + 'T00:00:00');
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      porMes[key] = (porMes[key] || 0) + (e.quantidade || 1);
    });

    const meses: EntregaMes[] = [];
    for (let i = numMeses - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      meses.push({ mes: `${mesesAbrev[d.getMonth()]}/${String(d.getFullYear()).slice(2)}`, key, quantidade: porMes[key] || 0 });
    }

    return { entregasPorMes: meses, filtradas };
  }, [allEntregas, episMap, periodo]);

  const entregasPorTipo = useMemo(() => {
    const fonte = mesSelecionado
      ? allEntregas.filter(e => e.data_entrega?.substring(0, 7) === mesSelecionado)
      : filtradas;
    const porTipo: Record<string, number> = {};
    fonte.forEach(e => {
      const tipo = episMap[e.epi_id] || 'Outro';
      porTipo[tipo] = (porTipo[tipo] || 0) + (e.quantidade || 1);
    });
    return Object.entries(porTipo)
      .map(([tipo, quantidade]) => ({ tipo, quantidade }))
      .sort((a, b) => b.quantidade - a.quantidade);
  }, [allEntregas, filtradas, episMap, mesSelecionado]);

  const totalEstoque = epis.reduce((s, e) => s + e.quantidade, 0);
  const totalEntregues = epis.reduce((s, e) => s + e.total_entregue, 0);
  const totalCadastrados = epis.length;
  const today = new Date();
  const vencidos = epis.filter(e => e.data_validade && new Date(e.data_validade) < today).length;

  const extintoresAlertas = useMemo(() => {
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const diasAte = (d: string | null): number | null => {
      if (!d) return null;
      const dt = new Date(d + 'T00:00:00');
      return Math.floor((dt.getTime() - hoje.getTime()) / 86400000);
    };
    return extintores
      .map((e): ExtintorAlerta => ({
        id: e.id, numero: e.numero, tipo: e.tipo, localizacao: e.localizacao,
        data_validade: e.data_validade, data_proxima_recarga: e.data_proxima_recarga,
        diasValidade: diasAte(e.data_validade),
        diasRecarga: diasAte(e.data_proxima_recarga),
      }))
      .filter(e =>
        (e.diasValidade !== null && e.diasValidade <= 30) ||
        (e.diasRecarga !== null && e.diasRecarga <= 30)
      )
      .sort((a, b) => {
        const minA = Math.min(a.diasValidade ?? Infinity, a.diasRecarga ?? Infinity);
        const minB = Math.min(b.diasValidade ?? Infinity, b.diasRecarga ?? Infinity);
        return minA - minB;
      });
  }, [extintores]);

  const extVencidos = extintoresAlertas.filter(e =>
    (e.diasValidade !== null && e.diasValidade < 0) ||
    (e.diasRecarga !== null && e.diasRecarga < 0)
  ).length;

  const estoqueBaixo = useMemo(
    () => epis.filter(e => e.quantidade < 5).sort((a, b) => a.quantidade - b.quantidade),
    [epis]
  );
  const semEstoque = estoqueBaixo.filter(e => e.quantidade <= 0).length;

  const hidrantesAlertas = useMemo(() => {
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const diasAte = (d: string | null): number | null => {
      if (!d) return null;
      const dt = new Date(d + 'T00:00:00');
      return Math.floor((dt.getTime() - hoje.getTime()) / 86400000);
    };
    return hidrantesData
      .map((e): HidranteAlerta => ({
        id: e.id, numero: e.numero, tipo: e.tipo, localizacao: e.localizacao,
        data_validade: e.data_validade, data_proxima_inspecao: e.data_proxima_inspecao,
        diasValidade: diasAte(e.data_validade),
        diasInspecao: diasAte(e.data_proxima_inspecao),
      }))
      .filter(e =>
        (e.diasValidade !== null && e.diasValidade <= 30) ||
        (e.diasInspecao !== null && e.diasInspecao <= 30)
      )
      .sort((a, b) => {
        const minA = Math.min(a.diasValidade ?? Infinity, a.diasInspecao ?? Infinity);
        const minB = Math.min(b.diasValidade ?? Infinity, b.diasInspecao ?? Infinity);
        return minA - minB;
      });
  }, [hidrantesData]);

  const hidVencidos = hidrantesAlertas.filter(e =>
    (e.diasValidade !== null && e.diasValidade < 0) ||
    (e.diasInspecao !== null && e.diasInspecao < 0)
  ).length;

  const summaryCards = [
    { label: 'EPIs Cadastrados', value: totalCadastrados, icon: Package, color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-100 dark:bg-emerald-900/30' },
    { label: 'Total Entregues', value: totalEntregues, icon: ClipboardList, color: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-100 dark:bg-blue-900/30' },
    { label: 'Total em Estoque', value: totalEstoque, icon: CheckCircle, color: 'text-green-600 dark:text-green-400', bg: 'bg-green-100 dark:bg-green-900/30' },
    { label: 'Vencidos', value: vencidos, icon: AlertTriangle, color: 'text-red-600 dark:text-red-400', bg: 'bg-red-100 dark:bg-red-900/30' },
  ];

  const chartConfig = { quantidade: { label: 'Entregas', color: '#10b981' } };

  if (loading) return <p className="text-center text-muted-foreground py-8">Carregando...</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h2 className="text-xl font-bold">Dashboard de EPI</h2>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground whitespace-nowrap">Período:</span>
          <Select value={periodo} onValueChange={(v) => { setPeriodo(v as Periodo); setMesSelecionado(null); }}>
            <SelectTrigger className="w-[160px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="3">Últimos 3 meses</SelectItem>
              <SelectItem value="6">Últimos 6 meses</SelectItem>
              <SelectItem value="12">Últimos 12 meses</SelectItem>
              <SelectItem value="all">Últimos 24 meses</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {summaryCards.map(c => (
          <Card key={c.label}>
            <CardContent className="p-4 flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${c.bg}`}>
                <c.icon className={`h-5 w-5 ${c.color}`} />
              </div>
              <div>
                <p className="text-2xl font-bold">{c.value}</p>
                <p className="text-[11px] text-muted-foreground leading-tight">{c.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-emerald-600" />
              Entregas por Mês
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {entregasPorMes.every(m => m.quantidade === 0) ? (
              <p className="text-sm text-muted-foreground text-center py-8">Nenhuma entrega no período selecionado.</p>
            ) : (
              <ChartContainer config={chartConfig} className="h-[250px] w-full">
                <BarChart data={entregasPorMes} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="mes" tick={{ fontSize: 11 }} className="fill-muted-foreground" interval={periodo === '12' || periodo === 'all' ? 1 : 0} angle={periodo === 'all' ? -45 : 0} textAnchor={periodo === 'all' ? 'end' : 'middle'} height={periodo === 'all' ? 50 : 30} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} className="fill-muted-foreground" />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="quantidade" radius={[4, 4, 0, 0]} cursor="pointer" onClick={(_: any, index: number) => { const clicked = entregasPorMes[index]; setMesSelecionado(prev => prev === clicked.key ? null : clicked.key); }}>
                    {entregasPorMes.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={mesSelecionado === entry.key ? '#059669' : '#10b981'} opacity={mesSelecionado && mesSelecionado !== entry.key ? 0.4 : 1} />
                    ))}
                  </Bar>
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Package className="h-4 w-4 text-blue-600" />
              Entregas por Tipo de EPI
              {mesSelecionado && (
                <Badge variant="secondary" className="text-[10px] ml-1 cursor-pointer" onClick={() => setMesSelecionado(null)}>
                  {(() => { const [y, m] = mesSelecionado.split('-'); return `${mesesAbrev[Number(m) - 1]}/${y.slice(2)}`; })()}  ✕
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {entregasPorTipo.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Nenhuma entrega no período.</p>
            ) : (
              <div className="flex flex-col sm:flex-row items-center gap-4">
                <ChartContainer config={chartConfig} className="h-[200px] w-full sm:w-1/2">
                  <PieChart>
                    <Pie data={entregasPorTipo} dataKey="quantidade" nameKey="tipo" cx="50%" cy="50%" outerRadius={80} innerRadius={40}>
                      {entregasPorTipo.map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Pie>
                    <ChartTooltip content={<ChartTooltipContent />} />
                  </PieChart>
                </ChartContainer>
                <div className="flex flex-wrap gap-2 justify-center sm:flex-col sm:gap-1.5">
                  {entregasPorTipo.map((t, i) => (
                    <div key={t.tipo} className="flex items-center gap-2 text-sm">
                      <div className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                      <span className="text-muted-foreground">{t.tipo}</span>
                      <span className="font-semibold">{t.quantidade}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Alertas de Estoque Baixo */}
      {estoqueBaixo.length > 0 && (
        <Card className="border-amber-200 dark:border-amber-900/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <PackageX className="h-4 w-4 text-amber-500" />
                Alertas de Estoque Baixo
                <Badge variant="secondary" className="ml-1">{estoqueBaixo.length}</Badge>
                {semEstoque > 0 && <Badge variant="destructive">{semEstoque} sem estoque</Badge>}
              </span>
              <button
                onClick={() => navigate('/epi/cadastro')}
                className="text-xs font-normal text-muted-foreground hover:text-foreground flex items-center gap-1"
              >
                Ver todos <ChevronRight className="h-3 w-3" />
              </button>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-2 max-h-[280px] overflow-y-auto">
              {estoqueBaixo.map(e => {
                const zero = e.quantidade <= 0;
                return (
                  <button
                    key={e.id}
                    onClick={() => navigate('/epi/cadastro')}
                    className={`w-full text-left flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg border transition-colors hover:bg-muted/50 ${
                      zero ? 'border-red-200 bg-red-50/50 dark:border-red-900/50 dark:bg-red-950/20'
                           : 'border-amber-200 bg-amber-50/50 dark:border-amber-900/50 dark:bg-amber-950/20'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <AlertTriangle className={`h-4 w-4 shrink-0 ${zero ? 'text-red-600' : 'text-amber-500'}`} />
                      <div className="min-w-0">
                        <p className="font-semibold text-sm truncate">
                          {e.nome}
                          <span className="text-muted-foreground font-normal"> · {e.tipo}</span>
                        </p>
                      </div>
                    </div>
                    <Badge variant={zero ? 'destructive' : 'secondary'} className="text-[10px]">
                      {zero ? 'Sem estoque' : `${e.quantidade} em estoque`}
                    </Badge>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Alertas de Extintores */}
      {extintoresAlertas.length > 0 && (
        <Card className="border-orange-200 dark:border-orange-900/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-orange-500" />
                Alertas de Extintores
                <Badge variant="secondary" className="ml-1">{extintoresAlertas.length}</Badge>
                {extVencidos > 0 && <Badge variant="destructive">{extVencidos} vencidos</Badge>}
              </span>
              <button
                onClick={() => navigate('/epi/extintores')}
                className="text-xs font-normal text-muted-foreground hover:text-foreground flex items-center gap-1"
              >
                Ver todos <ChevronRight className="h-3 w-3" />
              </button>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-2 max-h-[280px] overflow-y-auto">
              {extintoresAlertas.map(e => {
                const validadeVenc = e.diasValidade !== null && e.diasValidade < 0;
                const validadeProx = e.diasValidade !== null && e.diasValidade >= 0 && e.diasValidade <= 30;
                const recargaVenc = e.diasRecarga !== null && e.diasRecarga < 0;
                const recargaProx = e.diasRecarga !== null && e.diasRecarga >= 0 && e.diasRecarga <= 30;
                const critico = validadeVenc || recargaVenc;
                return (
                  <button
                    key={e.id}
                    onClick={() => navigate('/epi/extintores')}
                    className={`w-full text-left flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg border transition-colors hover:bg-muted/50 ${
                      critico ? 'border-red-200 bg-red-50/50 dark:border-red-900/50 dark:bg-red-950/20'
                              : 'border-orange-200 bg-orange-50/50 dark:border-orange-900/50 dark:bg-orange-950/20'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <AlertTriangle className={`h-4 w-4 shrink-0 ${critico ? 'text-red-600' : 'text-orange-500'}`} />
                      <div className="min-w-0">
                        <p className="font-semibold text-sm truncate">
                          <span className="font-mono">{e.numero}</span>
                          <span className="text-muted-foreground font-normal"> · {e.tipo}</span>
                        </p>
                        <p className="text-xs text-muted-foreground truncate">{e.localizacao}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5 shrink-0">
                      {validadeVenc && (
                        <Badge variant="destructive" className="text-[10px]">
                          Validade vencida há {Math.abs(e.diasValidade!)}d
                        </Badge>
                      )}
                      {validadeProx && (
                        <Badge className="text-[10px] bg-orange-500 hover:bg-orange-600">
                          Vence em {e.diasValidade}d
                        </Badge>
                      )}
                      {recargaVenc && (
                        <Badge variant="destructive" className="text-[10px]">
                          Recarga atrasada há {Math.abs(e.diasRecarga!)}d
                        </Badge>
                      )}
                      {recargaProx && (
                        <Badge className="text-[10px] bg-amber-500 hover:bg-amber-600">
                          Recarga em {e.diasRecarga}d
                        </Badge>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Alertas de Hidrantes */}
      {hidrantesAlertas.length > 0 && (
        <Card className="border-blue-200 dark:border-blue-900/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <Droplets className="h-4 w-4 text-blue-500" />
                Alertas de Hidrantes
                <Badge variant="secondary" className="ml-1">{hidrantesAlertas.length}</Badge>
                {hidVencidos > 0 && <Badge variant="destructive">{hidVencidos} vencidos</Badge>}
              </span>
              <button
                onClick={() => navigate('/epi/hidrantes')}
                className="text-xs font-normal text-muted-foreground hover:text-foreground flex items-center gap-1"
              >
                Ver todos <ChevronRight className="h-3 w-3" />
              </button>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-2 max-h-[280px] overflow-y-auto">
              {hidrantesAlertas.map(e => {
                const validadeVenc = e.diasValidade !== null && e.diasValidade < 0;
                const validadeProx = e.diasValidade !== null && e.diasValidade >= 0 && e.diasValidade <= 30;
                const inspecaoVenc = e.diasInspecao !== null && e.diasInspecao < 0;
                const inspecaoProx = e.diasInspecao !== null && e.diasInspecao >= 0 && e.diasInspecao <= 30;
                const critico = validadeVenc || inspecaoVenc;
                return (
                  <button
                    key={e.id}
                    onClick={() => navigate('/epi/hidrantes')}
                    className={`w-full text-left flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg border transition-colors hover:bg-muted/50 ${
                      critico ? 'border-red-200 bg-red-50/50 dark:border-red-900/50 dark:bg-red-950/20'
                              : 'border-blue-200 bg-blue-50/50 dark:border-blue-900/50 dark:bg-blue-950/20'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <AlertTriangle className={`h-4 w-4 shrink-0 ${critico ? 'text-red-600' : 'text-blue-500'}`} />
                      <div className="min-w-0">
                        <p className="font-semibold text-sm truncate">
                          <span className="font-mono">{e.numero}</span>
                          <span className="text-muted-foreground font-normal"> · {e.tipo}</span>
                        </p>
                        <p className="text-xs text-muted-foreground truncate">{e.localizacao}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5 shrink-0">
                      {validadeVenc && (
                        <Badge variant="destructive" className="text-[10px]">
                          Validade vencida há {Math.abs(e.diasValidade!)}d
                        </Badge>
                      )}
                      {validadeProx && (
                        <Badge className="text-[10px] bg-blue-500 hover:bg-blue-600">
                          Vence em {e.diasValidade}d
                        </Badge>
                      )}
                      {inspecaoVenc && (
                        <Badge variant="destructive" className="text-[10px]">
                          Inspeção atrasada há {Math.abs(e.diasInspecao!)}d
                        </Badge>
                      )}
                      {inspecaoProx && (
                        <Badge className="text-[10px] bg-cyan-500 hover:bg-cyan-600">
                          Inspeção em {e.diasInspecao}d
                        </Badge>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

    </div>
  );
}
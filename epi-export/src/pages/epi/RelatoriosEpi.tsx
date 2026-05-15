import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useFilial } from '@/contexts/FilialContext';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useIsMobile } from '@/hooks/use-mobile';
import { FileText, Download, FileDown, Search, X } from 'lucide-react';
import { MonthYearPicker } from '@/components/MonthYearPicker';
import { toast } from 'sonner';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { getLogoDataUrl } from '@/lib/pdfLogo';

type ReportType = 'entregas' | 'estoque' | 'vencidos';

export default function RelatoriosEpi() {
  const { filial } = useFilial();
  const isMobile = useIsMobile();
  const [tipo, setTipo] = useState<ReportType>('entregas');
  const [mesDe, setMesDe] = useState('');
  const [mesAte, setMesAte] = useState('');
  const [searchColaborador, setSearchColaborador] = useState('');
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const temFiltroAtivo = mesDe || mesAte || searchColaborador;

  const dadosFiltrados = data.filter(e => {
    // Month range filter
    if (tipo === 'entregas') {
      const mes = e.data_entrega?.substring(0, 7);
      if (mesDe && mes < mesDe) return false;
      if (mesAte && mes > mesAte) return false;
    } else {
      const mes = e.data_validade?.substring(0, 7);
      if (mesDe && mes && mes < mesDe) return false;
      if (mesAte && mes && mes > mesAte) return false;
    }
    // Collaborator filter (only for entregas)
    if (tipo === 'entregas' && searchColaborador) {
      if (!e.colaborador_nome?.toLowerCase().includes(searchColaborador.toLowerCase())) return false;
    }
    return true;
  });

  const limparFiltros = () => { setMesDe(''); setMesAte(''); setSearchColaborador(''); };

  const fetchReport = async () => {
    setLoading(true);
    if (tipo === 'entregas') {
      const { data: entregas } = await (supabase as any).from('epi_entregas').select('*').eq('filial', filial).order('data_entrega', { ascending: false });
      const { data: epis } = await (supabase as any).from('epis').select('id, nome, tamanho').eq('filial', filial);
      const episMap = Object.fromEntries((epis || []).map((e: any) => [e.id, e]));
      setData((entregas || []).map((e: any) => ({
        ...e,
        epi_nome: episMap[e.epi_id]?.nome || 'Desconhecido',
        epi_tamanho: e.tamanho || (episMap[e.epi_id]?.tamanho ?? null),
      })));
    } else if (tipo === 'estoque') {
      const { data: epis } = await (supabase as any).from('epis').select('*').eq('filial', filial).order('nome');
      setData(epis || []);
    } else {
      const { data: epis } = await (supabase as any).from('epis').select('*').eq('filial', filial).not('data_validade', 'is', null).order('data_validade');
      const today = new Date();
      setData((epis || []).filter((e: any) => new Date(e.data_validade) <= today));
    }
    setLoading(false);
  };

  useEffect(() => { setMesDe(''); setMesAte(''); setSearchColaborador(''); fetchReport(); }, [tipo, filial]);

  const exportCSV = () => {
    if (dadosFiltrados.length === 0) { toast.error('Sem dados para exportar.'); return; }
    let csv = '';
    if (tipo === 'entregas') {
      csv = 'Colaborador,EPI,Tamanho,Quantidade,Data,Motivo,Entregador\n' + dadosFiltrados.map(e => `"${e.colaborador_nome}","${e.epi_nome}","${e.epi_tamanho || ''}",${e.quantidade},${e.data_entrega},"${e.observacao || ''}","${e.entregador_nome || ''}"`).join('\n');
    } else if (tipo === 'estoque') {
      csv = 'Nome,Tipo,Tamanho,Quantidade,Validade,Local\n' + dadosFiltrados.map(e => `"${e.nome}","${e.tipo}","${e.tamanho || ''}",${e.quantidade},${e.data_validade || ''},${e.local_armazenamento || ''}`).join('\n');
    } else {
      csv = 'Nome,Tipo,Tamanho,Quantidade,Validade\n' + dadosFiltrados.map(e => `"${e.nome}","${e.tipo}","${e.tamanho || ''}",${e.quantidade},${e.data_validade}`).join('\n');
    }
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `relatorio_epi_${tipo}.csv`; a.click();
    URL.revokeObjectURL(url);
    toast.success('Relatório exportado!');
  };

  const fetchSignatureDataUrl = async (path: string): Promise<string | null> => {
    try {
      const { data, error } = await (supabase as any).storage.from('epi-assinaturas').createSignedUrl(path, 60);
      if (error || !data?.signedUrl) return null;
      const res = await fetch(data.signedUrl);
      const blob = await res.blob();
      return await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(blob);
      });
    } catch {
      return null;
    }
  };

  const getFilterLabel = () => {
    const parts: string[] = [];
    if (mesDe && mesAte) parts.push(`Período: ${mesDe} a ${mesAte}`);
    else if (mesDe) parts.push(`A partir de: ${mesDe}`);
    else if (mesAte) parts.push(`Até: ${mesAte}`);
    if (searchColaborador) parts.push(`Colaborador: ${searchColaborador}`);
    return parts.length > 0 ? ` • ${parts.join(' • ')}` : '';
  };

  const exportPDF = async () => {
    if (dadosFiltrados.length === 0) { toast.error('Sem dados para exportar.'); return; }
    const tid = toast.loading('Gerando PDF...');
    const doc = new jsPDF();
    const pageW = doc.internal.pageSize.getWidth();
    const titulos: Record<ReportType, string> = {
      entregas: 'Relatório de Entregas de EPIs',
      estoque: 'Relatório de Estoque de EPIs',
      vencidos: 'Relatório de EPIs Vencidos',
    };

    // Cabeçalho com logo
    const logo = await getLogoDataUrl();
    if (logo) {
      try { doc.addImage(logo, 'PNG', 14, 8, 38, 14); } catch {}
    }
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text(titulos[tipo], pageW - 14, 14, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(90, 90, 90);
    doc.text(`Filial: ${filial} • Gerado em: ${new Date().toLocaleString('pt-BR')}${getFilterLabel()}`, pageW - 14, 20, { align: 'right' });
    doc.setDrawColor(16, 185, 129);
    doc.setLineWidth(0.5);
    doc.line(14, 26, pageW - 14, 26);
    doc.setTextColor(0, 0, 0);
    const startY = 30;

    if (tipo === 'entregas') {
      const signatures = await Promise.all(
        dadosFiltrados.map(e => e.assinatura_url ? fetchSignatureDataUrl(e.assinatura_url) : Promise.resolve(null))
      );
      autoTable(doc, {
        startY,
        head: [['Colaborador', 'EPI', 'Tam.', 'Qtd', 'Data', 'Assinatura']],
        body: dadosFiltrados.map((e, i) => [
          e.colaborador_nome,
          e.epi_nome,
          e.epi_tamanho || '—',
          String(e.quantidade),
          new Date(e.data_entrega + 'T00:00:00').toLocaleDateString('pt-BR'),
          signatures[i] ? '' : '—',
        ]),
        styles: { fontSize: 8, cellPadding: 2, valign: 'middle' },
        headStyles: { fillColor: [16, 185, 129] },
        columnStyles: { 5: { cellWidth: 45, minCellHeight: 22 } },
        didDrawCell: (data) => {
          if (data.section === 'body' && data.column.index === 5) {
            const img = signatures[data.row.index];
            if (img) {
              try {
                const p = 1.5;
                doc.addImage(img, 'PNG', data.cell.x + p, data.cell.y + p, data.cell.width - p * 2, data.cell.height - p * 2);
              } catch {}
            }
          }
        },
      });
    } else if (tipo === 'estoque') {
      autoTable(doc, {
        startY,
        head: [['Nome', 'Tipo', 'Tam.', 'Qtd', 'Validade', 'Local']],
        body: dadosFiltrados.map(e => [
          e.nome, e.tipo, e.tamanho || '—', String(e.quantidade),
          e.data_validade ? new Date(e.data_validade + 'T00:00:00').toLocaleDateString('pt-BR') : '—',
          e.local_armazenamento || '—',
        ]),
        styles: { fontSize: 9 },
        headStyles: { fillColor: [16, 185, 129] },
      });
    } else {
      autoTable(doc, {
        startY,
        head: [['Nome', 'Tipo', 'Tam.', 'Qtd', 'Validade']],
        body: dadosFiltrados.map(e => [
          e.nome, e.tipo, e.tamanho || '—', String(e.quantidade),
          new Date(e.data_validade + 'T00:00:00').toLocaleDateString('pt-BR'),
        ]),
        styles: { fontSize: 9 },
        headStyles: { fillColor: [16, 185, 129] },
      });
    }
    doc.save(`relatorio_epi_${tipo}.pdf`);
    toast.dismiss(tid);
    toast.success('PDF gerado!');
  };

  const renderMobileCards = () => {
    if (tipo === 'entregas') {
      return dadosFiltrados.map(e => (
        <Card key={e.id}>
          <CardContent className="p-3 space-y-1">
            <div className="flex justify-between items-start">
              <p className="font-medium text-sm">{e.colaborador_nome}</p>
              <p className="text-xs text-muted-foreground">{new Date(e.data_entrega + 'T00:00:00').toLocaleDateString('pt-BR')}</p>
            </div>
            <p className="text-xs text-muted-foreground">{e.epi_nome}{e.epi_tamanho ? ` • Tam: ${e.epi_tamanho}` : ''} — Qtd: <strong className="text-foreground">{e.quantidade}</strong></p>
            {e.observacao && <p className="text-xs text-muted-foreground">Motivo: {e.observacao}</p>}
            {e.entregador_nome && <p className="text-xs text-muted-foreground">Entregador: {e.entregador_nome}</p>}
          </CardContent>
        </Card>
      ));
    }
    if (tipo === 'estoque') {
      return dadosFiltrados.map(e => (
        <Card key={e.id}>
          <CardContent className="p-3 space-y-1">
            <div className="flex justify-between items-start">
              <div>
                <p className="font-medium text-sm">{e.nome}</p>
                <p className="text-xs text-muted-foreground">{e.tipo}{e.tamanho ? ` • Tam: ${e.tamanho}` : ''}</p>
              </div>
              <p className="text-sm font-bold">{e.quantidade}</p>
            </div>
            <div className="flex gap-3 text-xs text-muted-foreground">
              {e.data_validade && <span>Val: {new Date(e.data_validade + 'T00:00:00').toLocaleDateString('pt-BR')}</span>}
              {e.local_armazenamento && <span>Local: {e.local_armazenamento}</span>}
            </div>
          </CardContent>
        </Card>
      ));
    }
    return dadosFiltrados.map(e => (
      <Card key={e.id}>
        <CardContent className="p-3 space-y-1">
          <div className="flex justify-between items-start">
            <div>
              <p className="font-medium text-sm">{e.nome}</p>
              <p className="text-xs text-muted-foreground">{e.tipo}{e.tamanho ? ` • Tam: ${e.tamanho}` : ''} — Qtd: {e.quantidade}</p>
            </div>
            <p className="text-xs text-muted-foreground">{e.data_validade ? new Date(e.data_validade + 'T00:00:00').toLocaleDateString('pt-BR') : '—'}</p>
          </div>
        </CardContent>
      </Card>
    ));
  };

  const renderTable = () => {
    if (tipo === 'entregas') {
      return (
        <Table>
          <TableHeader><TableRow><TableHead>Colaborador</TableHead><TableHead>EPI</TableHead><TableHead>Tamanho</TableHead><TableHead className="text-center">Qtd</TableHead><TableHead>Data</TableHead><TableHead>Motivo</TableHead><TableHead>Entregador</TableHead></TableRow></TableHeader>
          <TableBody>
            {dadosFiltrados.map(e => (
              <TableRow key={e.id}>
                <TableCell className="font-medium">{e.colaborador_nome}</TableCell>
                <TableCell>{e.epi_nome}</TableCell>
                <TableCell className="text-muted-foreground">{e.epi_tamanho || '—'}</TableCell>
                <TableCell className="text-center">{e.quantidade}</TableCell>
                <TableCell>{new Date(e.data_entrega + 'T00:00:00').toLocaleDateString('pt-BR')}</TableCell>
                <TableCell className="text-muted-foreground max-w-[180px] truncate">{e.observacao || '—'}</TableCell>
                <TableCell className="text-muted-foreground">{e.entregador_nome || '—'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      );
    }
    if (tipo === 'estoque') {
      return (
        <Table>
          <TableHeader><TableRow><TableHead>Nome</TableHead><TableHead>Tipo</TableHead><TableHead>Tamanho</TableHead><TableHead className="text-center">Qtd</TableHead><TableHead>Validade</TableHead><TableHead>Local</TableHead></TableRow></TableHeader>
          <TableBody>
            {dadosFiltrados.map(e => (
              <TableRow key={e.id}>
                <TableCell className="font-medium">{e.nome}</TableCell>
                <TableCell>{e.tipo}</TableCell>
                <TableCell className="text-muted-foreground">{e.tamanho || '—'}</TableCell>
                <TableCell className="text-center">{e.quantidade}</TableCell>
                <TableCell>{e.data_validade ? new Date(e.data_validade + 'T00:00:00').toLocaleDateString('pt-BR') : '—'}</TableCell>
                <TableCell className="text-muted-foreground">{e.local_armazenamento || '—'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      );
    }
    return (
      <Table>
        <TableHeader><TableRow><TableHead>Nome</TableHead><TableHead>Tipo</TableHead><TableHead>Tamanho</TableHead><TableHead className="text-center">Qtd</TableHead><TableHead>Validade</TableHead></TableRow></TableHeader>
        <TableBody>
          {dadosFiltrados.map(e => (
            <TableRow key={e.id}>
              <TableCell className="font-medium">{e.nome}</TableCell>
              <TableCell>{e.tipo}</TableCell>
              <TableCell className="text-muted-foreground">{e.tamanho || '—'}</TableCell>
              <TableCell className="text-center">{e.quantidade}</TableCell>
              <TableCell>{new Date(e.data_validade + 'T00:00:00').toLocaleDateString('pt-BR')}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-emerald-600" />
          <h2 className="text-lg font-bold">Relatórios</h2>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Select value={tipo} onValueChange={v => setTipo(v as ReportType)}>
            <SelectTrigger className="w-full sm:w-[200px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="entregas">EPIs Entregues</SelectItem>
              <SelectItem value="estoque">EPIs em Estoque</SelectItem>
              <SelectItem value="vencidos">EPIs Vencidos</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={exportCSV} className="gap-1.5 whitespace-nowrap">
            <Download className="h-4 w-4" /> CSV
          </Button>
          <Button variant="outline" size="sm" onClick={exportPDF} className="gap-1.5 whitespace-nowrap">
            <FileDown className="h-4 w-4" /> PDF
          </Button>
        </div>
      </div>

      {/* Filtros */}
      <Card>
        <CardContent className="p-3 sm:p-4">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
            {tipo === 'entregas' && (
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  value={searchColaborador}
                  onChange={e => setSearchColaborador(e.target.value)}
                  placeholder="Buscar por colaborador..."
                  className="pl-9"
                />
              </div>
            )}
            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
              <div className="flex items-center gap-2 flex-1 sm:flex-none">
                <span className="text-xs text-muted-foreground whitespace-nowrap font-medium">De:</span>
                <MonthYearPicker value={mesDe} onChange={setMesDe} placeholder="Mês início" className="w-full sm:w-[155px] h-10 text-sm" />
              </div>
              <div className="flex items-center gap-2 flex-1 sm:flex-none">
                <span className="text-xs text-muted-foreground whitespace-nowrap font-medium">Até:</span>
                <MonthYearPicker value={mesAte} onChange={setMesAte} placeholder="Mês fim" className="w-full sm:w-[155px] h-10 text-sm" />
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

      {loading ? <p className="text-center text-muted-foreground py-8">Carregando...</p> : dadosFiltrados.length === 0 ? (
        <Card><CardContent className="p-6 text-center text-muted-foreground">Nenhum dado encontrado{temFiltroAtivo ? ' com os filtros aplicados' : ''}.</CardContent></Card>
      ) : isMobile ? (
        <div className="space-y-2">
          {renderMobileCards()}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-md border">
          {renderTable()}
        </div>
      )}
    </div>
  );
}

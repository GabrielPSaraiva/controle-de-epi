import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { getLogoDataUrl } from './pdfLogo';

export interface HidranteInfo {
  numero: string;
  tipo: string;
  pressao?: string | null;
  localizacao?: string;
  setor?: string | null;
}

export interface ItemValidacaoPDF {
  hidrante: HidranteInfo | null;
  status: string;
  observacao: string | null;
}

export interface ValidacaoPDF {
  data_validacao: string;
  usuario_nome: string;
  filial: string;
  tipo: string;
  observacao_geral: string | null;
  itens: ItemValidacaoPDF[];
}

export interface RelatorioParams {
  filialLabel: string;
  responsavelNome: string;
  assinaturaDataUrl: string;
  validacoes: ValidacaoPDF[];
  periodo?: { de?: string; ate?: string };
}

const fmtDateTime = (d: string) => new Date(d).toLocaleString('pt-BR');

export async function gerarRelatorioHidrantesPDF(params: RelatorioParams) {
  const doc = new jsPDF();
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  // ===== Cabeçalho =====
  doc.setFillColor(59, 130, 246); // azul hidrantes
  doc.rect(0, 0, pageW, 28, 'F');

  const logo = await getLogoDataUrl();
  if (logo) {
    try {
      const logoH = 14;
      const logoW = 38;
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(10, 7, logoW + 4, logoH + 4, 1.5, 1.5, 'F');
      doc.addImage(logo, 'PNG', 12, 9, logoW, logoH);
    } catch {}
  }

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text('Relatório de Validação de Hidrantes', pageW / 2, 17, { align: 'center' });

  doc.setTextColor(60, 60, 60);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  const periodoTxt = params.periodo?.de || params.periodo?.ate
    ? `Período: ${params.periodo?.de ? new Date(params.periodo.de).toLocaleDateString('pt-BR') : '...'} até ${params.periodo?.ate ? new Date(params.periodo.ate).toLocaleDateString('pt-BR') : '...'} • `
    : '';
  doc.text(
    `Filial: ${params.filialLabel} • ${periodoTxt}Emitido em ${new Date().toLocaleString('pt-BR')}`,
    pageW / 2, 35, { align: 'center' }
  );

  // ===== Totais =====
  const totalSessoes = params.validacoes.length;
  let totalItens = 0;
  let totalOk = 0;
  let totalNaoOk = 0;
  params.validacoes.forEach(v => {
    v.itens.forEach(it => {
      totalItens++;
      if (it.status === 'ok') totalOk++;
      else totalNaoOk++;
    });
  });

  let y = 42;
  doc.setDrawColor(220, 220, 220);
  doc.setLineWidth(0.3);
  doc.roundedRect(14, y, pageW - 28, 22, 2, 2);
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Resumo', 20, y + 8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Validações: ${totalSessoes}`, 20, y + 16);
  doc.text(`Itens verificados: ${totalItens}`, 70, y + 16);
  doc.setTextColor(59, 130, 246);
  doc.text(`OK: ${totalOk}`, 130, y + 16);
  doc.setTextColor(220, 38, 38);
  doc.text(`Não OK: ${totalNaoOk}`, 160, y + 16);
  doc.setTextColor(0, 0, 0);

  y += 28;

  // ===== Validações =====
  for (const val of params.validacoes) {
    if (y > pageH - 60) { doc.addPage(); y = 20; }

    doc.setFillColor(239, 246, 255);
    doc.rect(14, y, pageW - 28, 8, 'F');
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(
      `${val.tipo === 'sessao' ? 'Sessão' : 'Avulsa'} • ${fmtDateTime(val.data_validacao)} • ${val.usuario_nome}`,
      16, y + 5.5
    );
    y += 10;

    if (val.observacao_geral) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.5);
      doc.setTextColor(80, 80, 80);
      const obsLines = doc.splitTextToSize(`Obs. geral: ${val.observacao_geral}`, pageW - 28);
      doc.text(obsLines, 16, y);
      y += obsLines.length * 4 + 2;
      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'normal');
    }

    autoTable(doc, {
      startY: y,
      margin: { left: 14, right: 14 },
      head: [['Hidrante', 'Tipo', 'Localização', 'Status', 'Observação']],
      body: val.itens.map(it => [
        it.hidrante?.numero || '—',
        it.hidrante?.tipo || '—',
        [it.hidrante?.localizacao, it.hidrante?.setor].filter(Boolean).join(' · ') || '—',
        it.status === 'ok' ? 'OK' : 'NÃO OK',
        it.observacao || '—',
      ]),
      styles: { fontSize: 8.5, cellPadding: 2 },
      headStyles: { fillColor: [59, 130, 246], textColor: 255, fontStyle: 'bold' },
      columnStyles: {
        0: { cellWidth: 25, fontStyle: 'bold' },
        1: { cellWidth: 30 },
        2: { cellWidth: 50 },
        3: { cellWidth: 22, halign: 'center' },
        4: { cellWidth: 'auto' },
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 3) {
          if (data.cell.raw === 'OK') {
            data.cell.styles.textColor = [59, 130, 246] as any;
            data.cell.styles.fontStyle = 'bold';
          } else if (data.cell.raw === 'NÃO OK') {
            data.cell.styles.textColor = [220, 38, 38] as any;
            data.cell.styles.fontStyle = 'bold';
          }
        }
      },
    });
    // @ts-ignore
    y = (doc as any).lastAutoTable.finalY + 6;
  }

  // ===== Assinatura =====
  const sigBoxW = 140;
  const sigBoxH = 50;
  const blocoH = sigBoxH + 30;
  if (y + blocoH > pageH - 15) { doc.addPage(); y = 20; }

  y += 4;
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Responsável pela validação', pageW / 2, y, { align: 'center' });
  y += 4;

  const sigX = (pageW - sigBoxW) / 2;
  doc.setDrawColor(180, 180, 180);
  doc.roundedRect(sigX, y, sigBoxW, sigBoxH, 2, 2);
  try {
    const p = 3;
    doc.addImage(params.assinaturaDataUrl, 'PNG', sigX + p, y + p, sigBoxW - p * 2, sigBoxH - p * 2);
  } catch {}

  doc.setDrawColor(80, 80, 80);
  doc.line(sigX + 10, y + sigBoxH + 6, sigX + sigBoxW - 10, y + sigBoxH + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(60, 60, 60);
  doc.text(params.responsavelNome, pageW / 2, y + sigBoxH + 12, { align: 'center' });
  doc.text(`Assinado em ${new Date().toLocaleString('pt-BR')}`, pageW / 2, y + sigBoxH + 17, { align: 'center' });

  // ===== Rodapé =====
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 120);
    doc.text(`Página ${i} de ${pages}`, pageW - 14, pageH - 8, { align: 'right' });
  }

  const stamp = new Date().toISOString().slice(0, 10);
  doc.save(`relatorio-hidrantes-${stamp}.pdf`);
}
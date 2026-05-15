import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { getLogoDataUrl } from './pdfLogo';

export interface ValidacaoLinhaPDF {
  pulsus: string;
  status: string; // 'ok' | 'nao_ok'
  data_hora: string;
  observacao: string | null;
  usuario_nome: string;
  modelo?: string;
  imei?: string;
  setor?: string;
  responsavel?: string;
}

export interface RelatorioValidacoesParams {
  mesLabel: string;
  ano: string;
  setorLabel: string;
  empresaLabel?: string;
  validacoes: ValidacaoLinhaPDF[];
  geradoPor?: string;
}

const fmtDateTime = (d: string) => new Date(d).toLocaleString('pt-BR');

export async function gerarRelatorioValidacoesPDF(params: RelatorioValidacoesParams) {
  const doc = new jsPDF();
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  // ===== Cabeçalho =====
  // Faixa preta (identidade) com detalhe laranja
  doc.setFillColor(17, 17, 17);
  doc.rect(0, 0, pageW, 30, 'F');
  doc.setFillColor(249, 115, 22); // laranja Cervantes
  doc.rect(0, 30, pageW, 1.5, 'F');

  const logo = await getLogoDataUrl();
  if (logo) {
    try {
      const logoH = 14;
      const logoW = 38;
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(10, 8, logoW + 4, logoH + 4, 1.5, 1.5, 'F');
      doc.addImage(logo, 'PNG', 12, 10, logoW, logoH);
    } catch {}
  }

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text('Relatório de Validação Mensal', pageW / 2, 16, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(220, 220, 220);
  doc.text('Controle de Smartphones — Cervantes', pageW / 2, 22, { align: 'center' });

  // ===== Painel: Critérios aplicados =====
  const total = params.validacoes.length;
  const totalOk = params.validacoes.filter(v => v.status === 'ok').length;
  const totalNaoOk = total - totalOk;

  let y = 38;
  const panelH = 40;
  doc.setFillColor(248, 248, 248);
  doc.setDrawColor(229, 229, 229);
  doc.setLineWidth(0.3);
  doc.roundedRect(14, y, pageW - 28, panelH, 2.5, 2.5, 'FD');

  // Título do painel
  doc.setFillColor(249, 115, 22);
  doc.rect(14, y, 1.5, panelH, 'F'); // barrinha lateral laranja

  doc.setTextColor(17, 17, 17);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Critérios aplicados', 20, y + 7);

  // Chips de filtros (mês, ano, setor)
  const chips: { label: string; value: string }[] = [
    { label: 'Mês', value: params.mesLabel },
    { label: 'Ano', value: params.ano },
    { label: 'Setor', value: params.setorLabel },
  ];
  if (params.empresaLabel) {
    chips.push({ label: 'Empresa', value: params.empresaLabel });
  }
  let cx = 20;
  const cy = y + 13;
  doc.setFontSize(8.5);
  chips.forEach(chip => {
    const labelTxt = `${chip.label}: `;
    const valTxt = chip.value;
    doc.setFont('helvetica', 'normal');
    const wLabel = doc.getTextWidth(labelTxt);
    doc.setFont('helvetica', 'bold');
    const wVal = doc.getTextWidth(valTxt);
    const chipW = wLabel + wVal + 8;
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(220, 220, 220);
    doc.roundedRect(cx, cy, chipW, 7, 2, 2, 'FD');
    doc.setTextColor(110, 110, 110);
    doc.setFont('helvetica', 'normal');
    doc.text(labelTxt, cx + 4, cy + 4.8);
    doc.setTextColor(17, 17, 17);
    doc.setFont('helvetica', 'bold');
    doc.text(valTxt, cx + 4 + wLabel, cy + 4.8);
    cx += chipW + 4;
  });

  // Emitido em (canto direito do painel)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(120, 120, 120);
  doc.text(`Emitido em ${new Date().toLocaleString('pt-BR')}`, pageW - 18, y + 7, { align: 'right' });

  // Cartões de totais (Total / OK / Não OK)
  const cardsY = y + 23;
  const cardsX = 20;
  const cardW = (pageW - 28 - 12 - 12) / 3; // 3 cartões com gap interno
  const cardH = 13;
  const drawCard = (idx: number, label: string, value: string, color: [number, number, number]) => {
    const x = cardsX + idx * (cardW + 6);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(229, 229, 229);
    doc.roundedRect(x, cardsY, cardW, cardH, 2, 2, 'FD');
    doc.setFillColor(color[0], color[1], color[2]);
    doc.rect(x, cardsY, 1.2, cardH, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(120, 120, 120);
    doc.text(label.toUpperCase(), x + 4, cardsY + 5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(color[0], color[1], color[2]);
    doc.text(value, x + 4, cardsY + 11);
  };
  drawCard(0, 'Total de validações', String(total), [17, 17, 17]);
  drawCard(1, 'OK', String(totalOk), [16, 185, 129]);
  drawCard(2, 'Não OK', String(totalNaoOk), [220, 38, 38]);

  y += panelH + 6;

  // ===== Tabela =====
  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    head: [['Pulsus', 'Modelo', 'Setor', 'Responsável', 'Data/Hora', 'Status', 'Observação', 'Validado por']],
    body: params.validacoes.map(v => [
      v.pulsus,
      v.modelo || '—',
      v.setor || '—',
      v.responsavel || '—',
      fmtDateTime(v.data_hora),
      v.status === 'ok' ? 'OK' : 'NÃO OK',
      v.observacao || '—',
      v.usuario_nome || '—',
    ]),
    styles: { fontSize: 8, cellPadding: 2, overflow: 'linebreak' },
    headStyles: { fillColor: [17, 17, 17], textColor: 255, fontStyle: 'bold', fontSize: 8.5 },
    alternateRowStyles: { fillColor: [250, 250, 250] },
    columnStyles: {
      0: { cellWidth: 16, fontStyle: 'bold' },
      1: { cellWidth: 24 },
      2: { cellWidth: 22 },
      3: { cellWidth: 28 },
      4: { cellWidth: 28 },
      5: { cellWidth: 16, halign: 'center', fontStyle: 'bold' },
      6: { cellWidth: 'auto' },
      7: { cellWidth: 24 },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 5) {
        if (data.cell.raw === 'OK') {
          data.cell.styles.textColor = [16, 185, 129] as any;
        } else if (data.cell.raw === 'NÃO OK') {
          data.cell.styles.textColor = [220, 38, 38] as any;
        }
      }
    },
  });

  // ===== Rodapé =====
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setDrawColor(230, 230, 230);
    doc.setLineWidth(0.2);
    doc.line(14, pageH - 12, pageW - 14, pageH - 12);
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 120);
    doc.text('Cervantes • Controle de Smartphones', 14, pageH - 7);
    const geradoTxt = params.geradoPor ? `Gerado por ${params.geradoPor}` : '';
    if (geradoTxt) {
      doc.text(geradoTxt, pageW / 2, pageH - 7, { align: 'center' });
    }
    doc.text(`Página ${i} de ${pages}`, pageW - 14, pageH - 7, { align: 'right' });
  }

  // Nome do arquivo: validacoes_<mes>_<ano>_<setor>_<dd-mm-aaaa>_<hh-mm>.pdf
  const slug = (s: string) =>
    s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase();
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const dataStamp = `${pad(now.getDate())}-${pad(now.getMonth() + 1)}-${now.getFullYear()}_${pad(now.getHours())}-${pad(now.getMinutes())}`;
  const empresaPart = params.empresaLabel ? `_${slug(params.empresaLabel)}` : '';
  const fileName = `validacoes_${slug(params.mesLabel)}_${params.ano}_${slug(params.setorLabel)}${empresaPart}_${dataStamp}.pdf`;
  doc.save(fileName);
}
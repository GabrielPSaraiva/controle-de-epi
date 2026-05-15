import jsPDF from 'jspdf';
import { supabase } from '@/integrations/supabase/client';
import { getLogoDataUrl } from './pdfLogo';

export interface ComprovanteEntrega {
  colaborador_nome: string;
  epi_nome?: string;
  epi_tamanho?: string | null;
  quantidade: number;
  data_entrega: string;
  observacao: string | null;
  assinatura_url: string | null;
  filial?: string;
  entregador_nome?: string | null;
}

const fetchSignatureDataUrl = async (path: string): Promise<string | null> => {
  try {
    const { data, error } = await supabase.storage.from('epi-assinaturas').createSignedUrl(path, 60);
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

export async function gerarComprovantePDF(entrega: ComprovanteEntrega) {
  const doc = new jsPDF();
  const pageW = doc.internal.pageSize.getWidth();

  // Cabeçalho
  doc.setFillColor(16, 185, 129);
  doc.rect(0, 0, pageW, 28, 'F');

  // Logo (canto esquerdo, em branco sobre o fundo verde)
  const logo = await getLogoDataUrl();
  if (logo) {
    try {
      const logoH = 14;
      const logoW = 38;
      // Adicionamos o logo; em fundo verde, usamos um retângulo branco atrás para garantir leitura
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(10, 7, logoW + 4, logoH + 4, 1.5, 1.5, 'F');
      doc.addImage(logo, 'PNG', 12, 9, logoW, logoH);
    } catch {}
  }

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('Comprovante de Entrega de EPI', pageW / 2, 17, { align: 'center' });

  doc.setTextColor(60, 60, 60);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `${entrega.filial ? `Filial: ${entrega.filial} • ` : ''}Emitido em: ${new Date().toLocaleString('pt-BR')}`,
    pageW / 2,
    35,
    { align: 'center' }
  );

  // Box de dados
  let y = 42;
  doc.setDrawColor(220, 220, 220);
  doc.setLineWidth(0.3);
  doc.roundedRect(14, y, pageW - 28, 78, 2, 2);

  doc.setTextColor(0, 0, 0);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Dados da Entrega', 20, y + 9);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const linhas: [string, string][] = [
    ['Colaborador:', entrega.colaborador_nome],
    ['EPI:', entrega.epi_nome || '—'],
    ['Tamanho:', entrega.epi_tamanho || '—'],
    ['Quantidade:', String(entrega.quantidade)],
    ['Data de entrega:', new Date(entrega.data_entrega + 'T00:00:00').toLocaleDateString('pt-BR')],
    ['Motivo:', entrega.observacao || '—'],
    ['Entregador:', entrega.entregador_nome || '—'],
  ];
  let ly = y + 18;
  linhas.forEach(([label, valor]) => {
    doc.setFont('helvetica', 'bold');
    doc.text(label, 20, ly);
    doc.setFont('helvetica', 'normal');
    const wrapped = doc.splitTextToSize(valor, pageW - 28 - 45);
    doc.text(wrapped, 60, ly);
    ly += 8;
  });

  // Termo
  y = 122;
  doc.setFontSize(9);
  doc.setTextColor(60, 60, 60);
  const termo = `Declaro ter recebido o(s) Equipamento(s) de Proteção Individual (EPI) descrito(s) acima, em perfeitas condições de uso, comprometendo-me a utilizá-lo(s) corretamente, zelar por sua conservação e devolvê-lo(s) quando solicitado, conforme normas de segurança da empresa.`;
  const termoLinhas = doc.splitTextToSize(termo, pageW - 28);
  doc.text(termoLinhas, 14, y);

  // Assinatura
  y = 158;
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Assinatura do Colaborador', pageW / 2, y, { align: 'center' });

  const sigBoxW = 140;
  const sigBoxH = 70;
  const sigX = (pageW - sigBoxW) / 2;
  const sigY = y + 5;
  doc.setDrawColor(180, 180, 180);
  doc.roundedRect(sigX, sigY, sigBoxW, sigBoxH, 2, 2);

  if (entrega.assinatura_url) {
    const img = await fetchSignatureDataUrl(entrega.assinatura_url);
    if (img) {
      try {
        const p = 3;
        doc.addImage(img, 'PNG', sigX + p, sigY + p, sigBoxW - p * 2, sigBoxH - p * 2);
      } catch {
        doc.setFontSize(9);
        doc.setTextColor(150, 150, 150);
        doc.text('Não foi possível carregar a assinatura.', pageW / 2, sigY + sigBoxH / 2, { align: 'center' });
      }
    } else {
      doc.setFontSize(9);
      doc.setTextColor(150, 150, 150);
      doc.text('Assinatura indisponível.', pageW / 2, sigY + sigBoxH / 2, { align: 'center' });
    }
  } else {
    doc.setFontSize(9);
    doc.setTextColor(150, 150, 150);
    doc.text('Sem assinatura registrada.', pageW / 2, sigY + sigBoxH / 2, { align: 'center' });
  }

  doc.setDrawColor(80, 80, 80);
  doc.line(sigX + 10, sigY + sigBoxH + 6, sigX + sigBoxW - 10, sigY + sigBoxH + 6);
  doc.setFontSize(9);
  doc.setTextColor(80, 80, 80);
  doc.text(entrega.colaborador_nome, pageW / 2, sigY + sigBoxH + 12, { align: 'center' });

  const safe = entrega.colaborador_nome.replace(/[^a-z0-9]/gi, '_').toLowerCase();
  doc.save(`comprovante_${safe}_${entrega.data_entrega}.pdf`);
}

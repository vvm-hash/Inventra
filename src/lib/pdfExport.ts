import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface ExportReportPayload {
  periodLabel: string;
  stockValue: {
    total_cost_value: number;
    total_retail_value: number;
    total_units: number;
    avg_unit_price: number;
  };
  salesVsPurchases: {
    total_sales: number;
    pending_sales: number;
    avg_sale_value: number;
    total_orders: number;
  };
  purchaseSummary: {
    received_total: number;
    pending_total: number;
    avg_purchase_value: number;
    total_purchase_orders: number;
  };
  categoryBreakdown: Array<{
    category_name: string;
    product_count: number;
    total_units: number;
    cost_value: number;
    retail_value: number;
  }>;
  profitByCategory: Array<{
    category_name: string;
    units_sold: number;
    total_revenue: number;
    total_cogs: number;
    gross_profit: number;
    profit_margin_pct: number;
  }>;
  supplierSummary: Array<{
    supplier_name: string;
    city: string | null;
    total_orders: number;
    received_orders: number;
    total_spend: number;
    last_order_date: string | null;
    last_delivery_date?: string | null;
  }>;
  lowStockAlerts: Array<{
    sku_code: string;
    product_name: string;
    category_name: string;
    quantity_on_hand: number;
    reorder_level: number;
    shortage: number;
    warehouse_zone: string;
  }>;
}

function fmtInr(n: number) {
  return `INR ${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Number(n) || 0)}`;
}

function fmtNum(n: number) {
  return new Intl.NumberFormat('en-IN').format(Number(n) || 0);
}

export function exportOperationsPdf(data: ExportReportPayload) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();

  // Header Banner
  doc.setFillColor(15, 20, 25); // #0F1419
  doc.rect(0, 0, pageW, 30, 'F');
  doc.setFillColor(16, 185, 129); // #10B981 accent bar
  doc.rect(0, 28.5, pageW, 1.5, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('Inventra — Inventory & Operations Report', 14, 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(209, 213, 219);
  doc.text(`Period: ${data.periodLabel}`, 14, 21);
  doc.text(`Generated: ${new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`, pageW - 14, 21, { align: 'right' });

  // Executive KPI Summary Grid
  let y = 38;
  doc.setTextColor(17, 24, 39);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Executive KPI Summary', 14, y);
  y += 4;

  const grossMarginEst =
    (Number(data.salesVsPurchases?.total_sales) || 0) -
    (Number(data.purchaseSummary?.received_total) || 0);

  autoTable(doc, {
    startY: y,
    theme: 'grid',
    headStyles: { fillColor: [15, 81, 50], textColor: 255, fontSize: 8.5, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8.5, textColor: [31, 41, 55] },
    styles: { cellPadding: 3, lineColor: [226, 221, 214], lineWidth: 0.2 },
    head: [['Retail Stock Value', 'Cost Stock Value', 'Settled Sales Revenue', 'Received Purchases', 'Net Sales - Procurement']],
    body: [[
      fmtInr(data.stockValue?.total_retail_value),
      fmtInr(data.stockValue?.total_cost_value),
      fmtInr(data.salesVsPurchases?.total_sales),
      fmtInr(data.purchaseSummary?.received_total),
      fmtInr(grossMarginEst),
    ]],
    margin: { left: 14, right: 14 },
  });

  // Category Stock Valuation & Profit
  const profitMap = new Map(
    (data.profitByCategory || []).map((p) => [p.category_name, p])
  );

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(17, 24, 39);
  doc.text('Category Stock Valuation & Sales Profit', 14, y);

  autoTable(doc, {
    startY: y + 3,
    theme: 'striped',
    headStyles: { fillColor: [15, 20, 25], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.2, textColor: [31, 41, 55] },
    alternateRowStyles: { fillColor: [248, 247, 244] },
    styles: { cellPadding: 2.6, lineColor: [226, 221, 214], lineWidth: 0.15 },
    head: [['Category', 'SKUs', 'Units', 'Cost Value', 'Retail Value', 'Sales Revenue', 'Gross Profit', 'Margin %']],
    body: (data.categoryBreakdown || []).map((c) => {
      const prof = profitMap.get(c.category_name);
      return [
        c.category_name,
        fmtNum(c.product_count),
        fmtNum(c.total_units),
        fmtInr(c.cost_value),
        fmtInr(c.retail_value),
        fmtInr(prof?.total_revenue || 0),
        fmtInr(prof?.gross_profit || 0),
        prof?.profit_margin_pct ? `${prof.profit_margin_pct}%` : '—',
      ];
    }),
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right' },
    },
    margin: { left: 14, right: 14 },
  });

  // Top Suppliers Spend Table
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Supplier Procurement Summary', 14, y);

  autoTable(doc, {
    startY: y + 3,
    theme: 'striped',
    headStyles: { fillColor: [15, 20, 25], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.2, textColor: [31, 41, 55] },
    alternateRowStyles: { fillColor: [248, 247, 244] },
    styles: { cellPadding: 2.6, lineColor: [226, 221, 214], lineWidth: 0.15 },
    head: [['Supplier', 'City', 'Orders', 'Received', 'Total Spend', 'Last Order', 'Delivery Date']],
    body: (data.supplierSummary || []).slice(0, 12).map((s) => [
      s.supplier_name,
      s.city || '—',
      fmtNum(s.total_orders),
      fmtNum(s.received_orders),
      fmtInr(s.total_spend),
      s.last_order_date ? String(s.last_order_date).slice(0, 10) : 'No orders yet',
      s.last_delivery_date ? String(s.last_delivery_date).slice(0, 10) : 'Pending delivery',
    ]),
    columnStyles: {
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
    },
    margin: { left: 14, right: 14 },
  });

  // Low-Stock Alerts Table
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Low-Stock Reorder Alerts', 14, y);

  autoTable(doc, {
    startY: y + 3,
    theme: 'striped',
    headStyles: { fillColor: [194, 65, 12], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.2, textColor: [31, 41, 55] },
    alternateRowStyles: { fillColor: [255, 247, 237] },
    styles: { cellPadding: 2.6, lineColor: [254, 215, 170], lineWidth: 0.15 },
    head: [['SKU', 'Product', 'Category', 'Zone', 'On Hand', 'Reorder At', 'Shortage']],
    body:
      (data.lowStockAlerts || []).length > 0
        ? data.lowStockAlerts.map((a) => [
            a.sku_code,
            a.product_name,
            a.category_name,
            a.warehouse_zone,
            fmtNum(a.quantity_on_hand),
            fmtNum(a.reorder_level),
            fmtNum(a.shortage),
          ])
        : [['—', 'All active SKUs are above reorder levels', '—', '—', '—', '—', '0']],
    columnStyles: {
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right' },
    },
    margin: { left: 14, right: 14 },
  });

  // Page Footer Numbers
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    const pageH = doc.internal.pageSize.getHeight();
    doc.setDrawColor(226, 221, 214);
    doc.line(14, pageH - 12, pageW - 14, pageH - 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(107, 114, 128);
    doc.text('Inventra · Enterprise Operations Report', 14, pageH - 7);
    doc.text(`Page ${i} of ${totalPages}`, pageW - 14, pageH - 7, { align: 'right' });
  }

  const slug = data.periodLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`inventra-report-${slug}.pdf`);
}

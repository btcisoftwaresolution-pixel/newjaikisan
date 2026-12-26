const path = require('path');
const fs = require('fs');

const logoPath = path.join(__dirname, '../assets/logo.png');

function formatMoney(value) {
  return `Rs. ${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function renderCommercialInvoice(doc, sale, items) {
  const left = 42;
  const right = doc.page.width - 42;
  const width = right - left;
  const date = new Date(sale.created_at).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const columns = [
    { label: '#', x: left, width: 28, align: 'left' },
    { label: 'PRODUCT', x: left + 28, width: 148, align: 'left' },
    { label: 'MODEL', x: left + 176, width: 105, align: 'left' },
    { label: 'SIZE', x: left + 281, width: 58, align: 'left' },
    { label: 'QTY', x: left + 339, width: 42, align: 'right' },
    { label: 'RATE', x: left + 381, width: 67, align: 'right' },
    { label: 'AMOUNT', x: left + 448, width: 105, align: 'right' },
  ];

  function drawHeader() {
    doc.rect(0, 0, doc.page.width, 96).fill('#0d5c45');
    let textLeft = left;
    if (fs.existsSync(logoPath)) {
      try {
        const logoSize = 64;
        const logoX = left;
        const logoY = 16;
        doc.save();
        doc.circle(logoX + logoSize / 2, logoY + logoSize / 2, logoSize / 2 + 1).fill('#ffffff');
        doc.circle(logoX + logoSize / 2, logoY + logoSize / 2, logoSize / 2).clip();
        doc.image(logoPath, logoX, logoY, { width: logoSize, height: logoSize });
        doc.restore();
        textLeft = left + logoSize + 14;
      } catch (_) {
        textLeft = left;
      }
    }
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(22).text('NEW JAI KISAN', textLeft, 22);
    doc.font('Helvetica').fontSize(8.5).fillColor('#dceee6').text('AGRICULTURAL IMPLEMENTS & MACHINERY', textLeft, 49, { characterSpacing: 0.8 });
    doc.font('Helvetica-Oblique').fontSize(8).fillColor('#eaf5ee').text('Shetichi Pragati, Aamchi Bandhilki', textLeft, 64);
    doc.font('Helvetica-Bold').fontSize(18).fillColor('#ffffff').text('TAX INVOICE', left, 31, { width, align: 'right', characterSpacing: 1 });
    doc.font('Helvetica').fontSize(9).fillColor('#dceee6').text(`Invoice ${sale.invoice_no}`, left, 61, { width, align: 'right' });
    doc.rect(0, 96, doc.page.width, 4).fill('#d5a535');
  }

  function drawFooter(page, pageCount) {
    const y = doc.page.height - 54;
    doc.strokeColor('#dce7e1').lineWidth(0.6).moveTo(left, y - 8).lineTo(right, y - 8).stroke();
    doc.font('Helvetica').fontSize(7.5).fillColor('#65786f').text('Thank you for choosing New Jai Kisan. This is a computer-generated invoice.', left, y, { width: 370, lineBreak: false });
    doc.text(`Page ${page} of ${pageCount}`, right - 90, y, { width: 90, align: 'right', lineBreak: false });
  }

  function drawTableHeader(y) {
    doc.rect(left, y, width, 26).fill('#edf4ef');
    doc.fillColor('#315349').font('Helvetica-Bold').fontSize(8);
    columns.forEach((column) => doc.text(column.label, column.x + 7, y + 9, { width: column.width - 12, align: column.align, characterSpacing: 0.35 }));
    return y + 26;
  }

  drawHeader();
  doc.font('Helvetica-Bold').fontSize(8).fillColor('#5c756a').text('BILLED TO', left, 122, { characterSpacing: 0.7 });
  doc.text('INVOICE DETAILS', left + 310, 122, { characterSpacing: 0.7 });
  doc.font('Helvetica-Bold').fontSize(12).fillColor('#18342b').text(sale.customer_name || 'Walk-in customer', left, 139, { width: 260 });
  doc.font('Helvetica').fontSize(9).fillColor('#536b61').text(`Payment method: ${sale.payment_type || 'Cash'}`, left, 161);
  doc.text(`Invoice date: ${date}`, left + 310, 139, { width: 205 });
  doc.text(`Reference: ${sale.invoice_no}`, left + 310, 155, { width: 205 });
  doc.text(`Fulfilled by: ${sale.franchise_name || 'New Jai Kisan'}`, left + 310, 171, { width: 205 });
  doc.strokeColor('#dce7e1').lineWidth(0.7).moveTo(left, 194).lineTo(right, 194).stroke();

  let y = drawTableHeader(214);
  items.forEach((item, index) => {
    const values = [
      String(index + 1),
      item.product_name || 'Product',
      item.model_name || '-',
      item.size || '-',
      String(item.qty || 0),
      formatMoney(item.rate),
      formatMoney(item.amount ?? Number(item.qty || 0) * Number(item.rate || 0)),
    ];
    const rowHeight = Math.max(
      30,
      doc.heightOfString(values[1], { width: 135, fontSize: 9 }) + 14,
      doc.heightOfString(values[2], { width: 92, fontSize: 9 }) + 14
    );
    if (y + rowHeight > doc.page.height - 120) {
      doc.addPage();
      drawHeader();
      y = drawTableHeader(122);
    }
    doc.rect(left, y, width, rowHeight).fill(index % 2 ? '#ffffff' : '#fbfdfc');
    doc.rect(left, y, width, rowHeight).stroke('#e3ece7');
    doc.fillColor('#263d34').font('Helvetica').fontSize(9);
    values.forEach((value, columnIndex) =>
      doc.text(value, columns[columnIndex].x + 7, y + 9, {
        width: columns[columnIndex].width - 12,
        align: columns[columnIndex].align,
      })
    );
    y += rowHeight;
  });

  const subtotal = items.reduce(
    (total, item) => total + Number(item.amount ?? Number(item.qty || 0) * Number(item.rate || 0)),
    0
  );
  if (y + 100 > doc.page.height - 65) {
    doc.addPage();
    drawHeader();
    y = 122;
  }

  y += 18;
  const summaryX = left + 280;
  const summaryWidth = width - 280;
  doc.rect(summaryX, y, summaryWidth, 28).fill('#f7faf8');
  doc.rect(summaryX, y, summaryWidth, 28).stroke('#dce7e1');
  doc.font('Helvetica-Bold').fontSize(10).fillColor('#304b40').text('Subtotal', summaryX + 12, y + 8);
  doc.text(formatMoney(subtotal), summaryX + 12, y + 8, { width: summaryWidth - 24, align: 'right' });

  y += 32;
  doc.rect(summaryX, y, summaryWidth, 34).fill('#0d5c45');
  doc.font('Helvetica-Bold').fontSize(11).fillColor('#ffffff').text('Total Payable', summaryX + 12, y + 10);
  doc.fontSize(12).text(formatMoney(sale.total_amount ?? subtotal), summaryX + 12, y + 9, {
    width: summaryWidth - 24,
    align: 'right',
  });

  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    drawFooter(i + 1, range.count);
  }
}

module.exports = {
  renderCommercialInvoice,
};

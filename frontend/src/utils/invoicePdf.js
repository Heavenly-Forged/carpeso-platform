export async function downloadInvoicePdf(invoice) {
  if (!invoice) return;
  // Loaded on demand: the PDF library is large and rarely needed
  const { jsPDF } = await import("jspdf");

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(215, 25, 32);
  doc.rect(0, 0, pageWidth, 4, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(17, 17, 19);
  doc.text("CARPESO", 18, 22);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(110, 110, 118);
  doc.text("PERFORMANCE SHOWROOM, PARTS & SERVICE OPERATIONS", 18, 27.5);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("OFFICIAL INVOICE", pageWidth - 18, 22, { align: "right" });

  doc.setFont("courier", "bold");
  doc.setFontSize(10);
  doc.setTextColor(215, 25, 32);
  doc.text(String(invoice.invoice_number || "INV-RECORD"), pageWidth - 18, 28, { align: "right" });

  doc.setFillColor(254, 243, 199);
  doc.setDrawColor(245, 158, 11);
  doc.roundedRect(18, 35, pageWidth - 36, 13, 1.5, 1.5, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(146, 64, 14);
  doc.text("SIMULATED TRANSACTION RECORD — DEMONSTRATION PURPOSES ONLY", 22, 40.5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.text(
    "This document reflects a simulated payment workflow in CARPESO and does not represent actual funds received.",
    22,
    45
  );

  let y = 57;
  doc.setDrawColor(228, 228, 231);
  doc.line(18, y, pageWidth - 18, y);
  y += 7;

  const issuedDate = invoice.issued_at
    ? new Date(invoice.issued_at).toLocaleString()
    : new Date().toLocaleString();

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(113, 113, 122);
  doc.text("BILLED TO", 18, y);
  doc.text("TRANSACTION DETAILS", 112, y);

  y += 5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(17, 17, 19);
  doc.text(String(invoice.customer_name || "Valued Customer"), 18, y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(63, 63, 70);
  if (invoice.customer_email) {
    doc.text(String(invoice.customer_email), 18, y + 5);
  }

  doc.text(`Booking / Order Ref: ${invoice.target_code || "—"}`, 112, y);
  doc.text(`Invoice Date: ${issuedDate}`, 112, y + 5);
  doc.text("Payment Status: VERIFIED (SIMULATED)", 112, y + 10);

  y += 22;
  doc.setFillColor(244, 244, 246);
  doc.rect(18, y, pageWidth - 36, 8, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(82, 82, 91);
  doc.text("DESCRIPTION / TRANSACTION REFERENCE", 22, y + 5.3);
  doc.text("AMOUNT (PHP)", pageWidth - 22, y + 5.3, { align: "right" });

  y += 14;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(24, 24, 27);
  const itemDesc =
    invoice.description ||
    `CARPESO Automotive Transaction (${invoice.target_code || invoice.invoice_number})`;
  doc.text(itemDesc, 22, y);

  const subtotal = Number(invoice.subtotal || 0);
  const tax = Number(invoice.tax_amount || 0);
  const total = Number(invoice.total_amount || 0);

  doc.setFont("courier", "normal");
  doc.text(
    `PHP ${subtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    pageWidth - 22,
    y,
    { align: "right" }
  );

  y += 8;
  doc.setDrawColor(228, 228, 231);
  doc.line(18, y, pageWidth - 18, y);

  y += 8;
  const labelX = 122;
  const valX = pageWidth - 22;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(82, 82, 91);
  doc.text("Vatable Subtotal:", labelX, y);
  doc.setFont("courier", "normal");
  doc.setTextColor(24, 24, 27);
  doc.text(
    `PHP ${subtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    valX,
    y,
    { align: "right" }
  );

  y += 6;
  doc.setFont("helvetica", "normal");
  doc.setTextColor(82, 82, 91);
  doc.text("VAT (12%):", labelX, y);
  doc.setFont("courier", "normal");
  doc.setTextColor(24, 24, 27);
  doc.text(
    `PHP ${tax.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    valX,
    y,
    { align: "right" }
  );

  y += 4;
  doc.line(labelX, y, pageWidth - 18, y);

  y += 7;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(17, 17, 19);
  doc.text("Total Paid:", labelX, y);
  doc.setFont("courier", "bold");
  doc.setTextColor(215, 25, 32);
  doc.text(
    `PHP ${total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    valX,
    y,
    { align: "right" }
  );

  const footerY = 268;
  doc.setDrawColor(228, 228, 231);
  doc.line(18, footerY - 6, pageWidth - 18, footerY - 6);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(113, 113, 122);
  doc.text(
    "Terms & Notice: Generated electronically by CARPESO. Simulated payment record for demonstration and order tracking.",
    18,
    footerY
  );
  doc.text("Quezon City, Philippines · CARPESO Automotive Group", 18, footerY + 4.5);

  const safeFilename = `${String(invoice.invoice_number || "CARPESO-INVOICE").replace(/[^a-zA-Z0-9-_]/g, "_")}.pdf`;
  doc.save(safeFilename);
}

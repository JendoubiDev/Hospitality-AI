import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

interface ReceiptData {
  guestName: string;
  bookingRef: string;
  roomName: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  total: number;
  paid: number;
  extras: Array<{ name: string; price: number }>;
  paymentMethod: string;
  stripeId: string;
  propertyName: string;
  propertyAddress: string;
  vatRate: number;
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export async function generateReceiptPdf(data: ReceiptData): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]); // A4
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const black = rgb(0, 0, 0);
  const grey = rgb(0.4, 0.4, 0.4);
  const lightGrey = rgb(0.6, 0.6, 0.6);
  const primary = rgb(1, 0.22, 0.36); // #FF385C
  const green = rgb(0.13, 0.77, 0.37);

  let y = 780;
  const leftMargin = 50;
  const rightMargin = 545;

  // Header
  page.drawText(data.propertyName, { x: leftMargin, y, font: fontBold, size: 20, color: black });
  y -= 20;
  page.drawText(data.propertyAddress, { x: leftMargin, y, font, size: 10, color: grey });
  y -= 40;

  // Title
  page.drawText("PAYMENT RECEIPT", { x: leftMargin, y, font: fontBold, size: 14, color: primary });
  y -= 30;

  // Divider
  page.drawLine({ start: { x: leftMargin, y: y + 10 }, end: { x: rightMargin, y: y + 10 }, thickness: 0.5, color: rgb(0.85, 0.85, 0.85) });

  // Receipt details
  const details: Array<[string, string]> = [
    ["Receipt Date", new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })],
    ["Booking Reference", `#${data.bookingRef}`],
    ["Guest", data.guestName],
    ["Payment ID", data.stripeId],
    ["Payment Method", formatPaymentMethod(data.paymentMethod)],
  ];

  for (const [label, value] of details) {
    page.drawText(label, { x: leftMargin, y, font, size: 10, color: lightGrey });
    page.drawText(value, { x: 250, y, font, size: 10, color: black });
    y -= 18;
  }

  y -= 15;
  page.drawLine({ start: { x: leftMargin, y: y + 10 }, end: { x: rightMargin, y: y + 10 }, thickness: 0.5, color: rgb(0.85, 0.85, 0.85) });

  // Stay details
  page.drawText("STAY DETAILS", { x: leftMargin, y, font: fontBold, size: 11, color: black });
  y -= 22;

  page.drawText("Check-in", { x: leftMargin, y, font, size: 10, color: lightGrey });
  page.drawText(formatDate(data.checkIn), { x: 250, y, font, size: 10, color: black });
  y -= 18;

  page.drawText("Check-out", { x: leftMargin, y, font, size: 10, color: lightGrey });
  page.drawText(formatDate(data.checkOut), { x: 250, y, font, size: 10, color: black });
  y -= 18;

  page.drawText("Duration", { x: leftMargin, y, font, size: 10, color: lightGrey });
  page.drawText(`${data.nights} night${data.nights > 1 ? "s" : ""}`, { x: 250, y, font, size: 10, color: black });
  y -= 28;

  page.drawLine({ start: { x: leftMargin, y: y + 10 }, end: { x: rightMargin, y: y + 10 }, thickness: 0.5, color: rgb(0.85, 0.85, 0.85) });

  // Price breakdown
  page.drawText("PRICE BREAKDOWN", { x: leftMargin, y, font: fontBold, size: 11, color: black });
  y -= 22;

  const roomPrice = data.total - data.extras.reduce((s, e) => s + e.price, 0);
  page.drawText(`${data.roomName} (${data.nights} night${data.nights > 1 ? "s" : ""})`, { x: leftMargin, y, font, size: 10, color: black });
  page.drawText(`€${roomPrice.toFixed(2)}`, { x: 470, y, font, size: 10, color: black });
  y -= 18;

  for (const extra of data.extras) {
    page.drawText(extra.name, { x: leftMargin, y, font, size: 10, color: grey });
    page.drawText(`€${extra.price.toFixed(2)}`, { x: 470, y, font, size: 10, color: black });
    y -= 18;
  }

  if (data.vatRate > 0) {
    const vatAmount = data.total - data.total / (1 + data.vatRate / 100);
    const subtotal = data.total - vatAmount;
    y -= 5;
    page.drawText(`Subtotal (excl. VAT)`, { x: leftMargin, y, font, size: 10, color: grey });
    page.drawText(`€${subtotal.toFixed(2)}`, { x: 470, y, font, size: 10, color: black });
    y -= 18;
    page.drawText(`VAT (${data.vatRate}%)`, { x: leftMargin, y, font, size: 10, color: grey });
    page.drawText(`€${vatAmount.toFixed(2)}`, { x: 470, y, font, size: 10, color: black });
    y -= 18;
  }

  y -= 5;
  page.drawLine({ start: { x: leftMargin, y: y + 10 }, end: { x: rightMargin, y: y + 10 }, thickness: 1, color: rgb(0.85, 0.85, 0.85) });

  // Total
  page.drawText("TOTAL PAID", { x: leftMargin, y, font: fontBold, size: 13, color: black });
  page.drawText(`€${data.paid.toFixed(2)}`, { x: 450, y, font: fontBold, size: 16, color: green });
  y -= 40;

  // Footer
  page.drawLine({ start: { x: leftMargin, y: y + 10 }, end: { x: rightMargin, y: y + 10 }, thickness: 0.5, color: rgb(0.85, 0.85, 0.85) });
  page.drawText("This receipt was generated by Bedly (bedly.io).", { x: leftMargin, y, font, size: 8, color: lightGrey });
  y -= 14;
  page.drawText("For questions, contact hello@bedly.io", { x: leftMargin, y, font, size: 8, color: lightGrey });

  const pdfBytes = await doc.save();
  return Buffer.from(pdfBytes);
}

function formatPaymentMethod(method: string): string {
  const labels: Record<string, string> = {
    bank_transfer: "Bank transfer",
    card: "Card",
    cash: "Cash",
  };
  return labels[method] || method.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

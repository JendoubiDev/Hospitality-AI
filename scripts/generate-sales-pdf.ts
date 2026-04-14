import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import fs from "fs";

async function generateSalesPlaybook() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const black = rgb(0, 0, 0);
  const grey = rgb(0.4, 0.4, 0.4);
  const primary = rgb(1, 0.22, 0.36);
  const white = rgb(1, 1, 1);

  const W = 595;
  const H = 842;
  const M = 50;
  const CW = W - M * 2;

  function addPage() {
    const page = doc.addPage([W, H]);
    return { page, y: H - M };
  }

  function drawText(page: ReturnType<typeof doc.addPage>, text: string, x: number, y: number, opts: { font?: typeof font; size?: number; color?: typeof black } = {}) {
    page.drawText(text, { x, y, font: opts.font || font, size: opts.size || 10, color: opts.color || black });
  }

  function wrapText(text: string, maxWidth: number, fontSize: number, f: typeof font): string[] {
    const words = text.split(" ");
    const lines: string[] = [];
    let current = "";
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (f.widthOfTextAtSize(test, fontSize) > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  // ─── COVER PAGE ───
  let { page, y } = addPage();
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb(0.08, 0.08, 0.08) });
  drawText(page, "BEDLY", W / 2 - 60, H / 2 + 80, { font: fontBold, size: 48, color: primary });
  drawText(page, "Sales Playbook", W / 2 - 70, H / 2 + 40, { font: fontBold, size: 20, color: white });
  drawText(page, "& Go-to-Market Strategy", W / 2 - 85, H / 2 + 15, { font, size: 16, color: rgb(0.6, 0.6, 0.6) });
  drawText(page, "April 2026", W / 2 - 30, H / 2 - 30, { font, size: 12, color: rgb(0.5, 0.5, 0.5) });
  drawText(page, "Confidential", W / 2 - 30, M + 20, { font, size: 10, color: rgb(0.4, 0.4, 0.4) });

  // ─── ELEVATOR PITCH ───
  ({ page, y } = addPage());
  drawText(page, "ELEVATOR PITCH", M, y, { font: fontBold, size: 16, color: primary });
  y -= 30;

  const pitch = "Bedly is the direct booking system that grows with your property. From a 1-room B&B to a 50-room boutique hotel, Bedly gives you a beautiful booking page, smart dashboard, and AI co-host - so you stop paying 15-20% OTA commissions and start owning your guest relationships. Setup in 15 minutes. Free plan available.";
  for (const line of wrapText(pitch, CW, 11, font)) {
    drawText(page, line, M, y, { size: 11 });
    y -= 16;
  }

  // ─── PROBLEM WE SOLVE ───
  y -= 20;
  drawText(page, "THE PROBLEM WE SOLVE", M, y, { font: fontBold, size: 14, color: primary });
  y -= 25;

  const problems = [
    ["OTA commissions 15-20%", "€4,000-16,000/year lost", "0% on direct bookings"],
    ["Complex software setup", "Weeks/months to configure", "15-minute setup with AI"],
    ["Overbooking across channels", "Bad reviews, refunds", "iCal sync automatic"],
    ["Guest messages in 4 languages", "Hours translating", "AI auto-translation"],
    ["No unified view", "3 dashboards, 3 calendars", "One dashboard for everything"],
    ["Manual contracts", "10-15 min per booking", "Auto rental agreement PDF"],
    ["No guest ownership", "OTA owns the guest", "Guest CRM with marketing consent"],
  ];

  // Table header
  drawText(page, "Problem", M, y, { font: fontBold, size: 9, color: grey });
  drawText(page, "Impact", M + 170, y, { font: fontBold, size: 9, color: grey });
  drawText(page, "Bedly Solution", M + 340, y, { font: fontBold, size: 9, color: grey });
  y -= 15;
  page.drawLine({ start: { x: M, y: y + 5 }, end: { x: W - M, y: y + 5 }, thickness: 0.5, color: rgb(0.85, 0.85, 0.85) });

  for (const [prob, impact, solution] of problems) {
    drawText(page, prob, M, y, { size: 9 });
    drawText(page, impact, M + 170, y, { size: 9, color: grey });
    drawText(page, solution, M + 340, y, { size: 9, color: primary });
    y -= 16;
  }

  // ─── MARKET SEGMENTS ───
  y -= 20;
  drawText(page, "MARKET SEGMENTS", M, y, { font: fontBold, size: 14, color: primary });
  y -= 25;

  const segments = [
    ["Starter", "1-5 rooms", "Free/Pro", "B&B, guesthouse, vacation rental"],
    ["Growth", "5-20 rooms", "Business", "Boutique hotel, agriturismo, pension"],
    ["Enterprise (future)", "20-100+", "Custom", "Independent hotels, small chains"],
  ];

  drawText(page, "Segment", M, y, { font: fontBold, size: 9, color: grey });
  drawText(page, "Rooms", M + 120, y, { font: fontBold, size: 9, color: grey });
  drawText(page, "Plan", M + 200, y, { font: fontBold, size: 9, color: grey });
  drawText(page, "Profile", M + 280, y, { font: fontBold, size: 9, color: grey });
  y -= 15;
  page.drawLine({ start: { x: M, y: y + 5 }, end: { x: W - M, y: y + 5 }, thickness: 0.5, color: rgb(0.85, 0.85, 0.85) });

  for (const [seg, rooms, plan, profile] of segments) {
    drawText(page, seg, M, y, { font: fontBold, size: 9 });
    drawText(page, rooms, M + 120, y, { size: 9 });
    drawText(page, plan, M + 200, y, { size: 9 });
    drawText(page, profile, M + 280, y, { size: 9, color: grey });
    y -= 16;
  }

  // ─── COMPETITIVE POSITIONING ───
  ({ page, y } = addPage());
  drawText(page, "COMPETITIVE POSITIONING", M, y, { font: fontBold, size: 16, color: primary });
  y -= 25;

  const competitors = [
    ["Factor", "Bedly", "Lodgify", "Beds24", "Little Hotelier"],
    ["Setup time", "15 minutes", "2-8 weeks", "Days", "Days"],
    ["Free plan", "Yes (forever)", "No", "No", "No"],
    ["Starting price", "€0/month", "€17/month", "€12/month", "$109/month"],
    ["AI concierge", "Yes", "No", "No", "No"],
    ["AI replies", "Yes (4 langs)", "No", "No", "No"],
    ["Auto rental agreement", "Yes", "No", "No", "No"],
    ["Mobile-first", "PWA", "App (secondary)", "No", "Basic app"],
    ["Commissions", "0% Pro/Biz", "1.9% Starter", "0%", "0%"],
  ];

  for (let i = 0; i < competitors.length; i++) {
    const row = competitors[i];
    const isHeader = i === 0;
    const f = isHeader ? fontBold : font;
    const colW = CW / 5;
    for (let j = 0; j < row.length; j++) {
      drawText(page, row[j], M + j * colW, y, { font: f, size: 8, color: j === 1 && !isHeader ? primary : isHeader ? grey : black });
    }
    y -= 14;
    if (isHeader) {
      page.drawLine({ start: { x: M, y: y + 5 }, end: { x: W - M, y: y + 5 }, thickness: 0.5, color: rgb(0.85, 0.85, 0.85) });
    }
  }

  // ─── UNIQUE ADVANTAGES ───
  y -= 20;
  drawText(page, "OUR 3 UNIQUE ADVANTAGES", M, y, { font: fontBold, size: 14, color: primary });
  y -= 25;

  const advantages = [
    ["1. AI-native", "Concierge, smart replies, auto-translation, AI setup. Built in from day one, not bolted on."],
    ["2. 15-minute setup", "No other PMS goes from zero to live in 15 minutes. Most take days or weeks."],
    ["3. Free forever plan", "Real free plan, not a trial. 1 room, 10 bookings/month, no credit card required."],
  ];

  for (const [title, desc] of advantages) {
    drawText(page, title, M, y, { font: fontBold, size: 10 });
    y -= 14;
    for (const line of wrapText(desc, CW, 9, font)) {
      drawText(page, line, M, y, { size: 9, color: grey });
      y -= 13;
    }
    y -= 5;
  }

  // ─── PRICING & ROI ───
  y -= 15;
  drawText(page, "PRICING & ROI", M, y, { font: fontBold, size: 14, color: primary });
  y -= 25;

  const pricing = [
    ["Free", "€0/month", "1 room, 10 bookings, 5% fee"],
    ["Pro", "€29/month (€23 annual)", "5 rooms, unlimited, 0% fee, AI"],
    ["Business", "€59/month (€47 annual)", "10 rooms, multi-property, white-label"],
  ];

  for (const [plan, price, desc] of pricing) {
    drawText(page, plan, M, y, { font: fontBold, size: 10 });
    drawText(page, price, M + 80, y, { size: 10, color: primary });
    drawText(page, desc, M + 230, y, { size: 9, color: grey });
    y -= 16;
  }

  y -= 15;
  drawText(page, "ROI Example (5-room B&B, €90/night avg, 65% occupancy):", M, y, { font: fontBold, size: 9 });
  y -= 14;
  drawText(page, "20% direct bookings = 95 bookings/year × €34 saved = €3,230 savings", M, y, { size: 9 });
  y -= 14;
  drawText(page, "Bedly Pro annual cost: €276 -> Net gain: €2,954/year -> ROI: 1,070%", M, y, { size: 9, color: primary });

  // ─── OBJECTION HANDLING ───
  ({ page, y } = addPage());
  drawText(page, "OBJECTION HANDLING", M, y, { font: fontBold, size: 16, color: primary });
  y -= 25;

  const objections = [
    ["\"I use Booking.com already\"", "Don't replace it - add Bedly alongside. Every direct booking = 15-20% more revenue. Calendar syncs automatically."],
    ["\"No time for new software\"", "15 min setup. AI writes descriptions. Share one link, you're live."],
    ["\"Guests won't book directly\"", "40% would if they could. They Google you, find Booking.com, and book there because there's no alternative."],
    ["\"Is it secure?\"", "Stripe (PCI DSS Level 1). Apple Pay, Google Pay. Same security as Amazon."],
    ["\"What if I change my mind?\"", "Free forever. No contract. Cancel anytime. Export all data in CSV."],
    ["\"I only have 1 room\"", "Perfect. Free plan is for you. One direct booking saves more than Bedly costs."],
    ["\"I have 30+ rooms\"", "Business plan covers 10. Enterprise coming soon - same simplicity, more power. Let's talk."],
  ];

  for (const [obj, resp] of objections) {
    drawText(page, obj, M, y, { font: fontBold, size: 9 });
    y -= 14;
    for (const line of wrapText(resp, CW, 9, font)) {
      drawText(page, line, M, y, { size: 9, color: grey });
      y -= 13;
    }
    y -= 8;
    if (y < M + 60) {
      ({ page, y } = addPage());
    }
  }

  // ─── FOOTER ON ALL PAGES ───
  const pages = doc.getPages();
  for (let i = 1; i < pages.length; i++) {
    pages[i].drawText(`Bedly Sales Playbook - Confidential - Page ${i}/${pages.length - 1}`, {
      x: M,
      y: 25,
      font,
      size: 7,
      color: rgb(0.6, 0.6, 0.6),
    });
  }

  const pdfBytes = await doc.save();
  fs.writeFileSync("docs/bedly-sales-playbook.pdf", Buffer.from(pdfBytes));
  console.log("PDF generated: docs/bedly-sales-playbook.pdf");
}

generateSalesPlaybook();

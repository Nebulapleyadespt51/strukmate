export const SAMPLE_RECEIPTS = [
  {
    id: "cafe",
    label: "Nongkrong Kafe (4 Org)",
    badge: "Makanan & Minuman",
    merchantName: "KOPI SENJA ROASTERY",
    address: "Jl. Kemang Raya No. 48, Jakarta Selatan",
    date: "2026-12-12",
    receiptNo: "INV-20261212-0842",
    lines: [
      { name: "Es Kopi Susu Gula Aren", qty: 2, unit: 28000, total: 56000 },
      { name: "Matcha Oat Latte", qty: 1, unit: 38000, total: 38000 },
      { name: "Americano Iced", qty: 1, unit: 25000, total: 25000 },
      { name: "Truffle French Fries", qty: 1, unit: 42000, total: 42000 },
      { name: "Chicken Katsu Curry", qty: 2, unit: 58000, total: 116000 },
      { name: "Croissant Almond", qty: 1, unit: 32000, total: 32000 },
    ],
    subtotal: 309000,
    serviceCharge: 15450,
    tax: 32445,
    discount: 25000,
    grandTotal: 331895,
    note: "Patungan nongkrong sore bareng Budi, Sari, dan Dina.",
  },
  {
    id: "minimarket",
    label: "Belanja Minimarket",
    badge: "Belanja Harian",
    merchantName: "MARTKU EXPRESS 24H",
    address: "Jl. Sudirman Kav. 21, Jakarta Pusat",
    date: "2026-12-12",
    receiptNo: "TRX-9921044",
    lines: [
      { name: "Beras Premium 2.5kg", qty: 1, unit: 42500, total: 42500 },
      { name: "Telur Ayam Negeri 10btr", qty: 1, unit: 26000, total: 26000 },
      { name: "Susu UHT Full Cream 1L", qty: 2, unit: 19500, total: 39000 },
      { name: "Keripik Kentang Rumput Laut", qty: 2, unit: 14500, total: 29000 },
      { name: "Minuman Soda Kaleng", qty: 3, unit: 8500, total: 25500 },
      { name: "Sabun Cuci Piring 750ml", qty: 1, unit: 16000, total: 16000 },
    ],
    subtotal: 178000,
    serviceCharge: 0,
    tax: 19580,
    discount: 10000,
    grandTotal: 187580,
    note: "Belanja kebutuhan mingguan kost.",
  },
  {
    id: "lunch",
    label: "Makan Siang Kantor",
    badge: "Makanan & Minuman",
    merchantName: "DAPUR NUSANTARA EXPRESS",
    address: "Foodcourt Menara Karya Lt. 2",
    date: "2026-12-12",
    receiptNo: "DN-44108",
    lines: [
      { name: "Paket Ayam Bakar Madu", qty: 2, unit: 36000, total: 72000 },
      { name: "Soto Betawi Daging", qty: 1, unit: 42000, total: 42000 },
      { name: "Nasi Goreng Kampung", qty: 1, unit: 34000, total: 34000 },
      { name: "Es Teh Manis Jumbo", qty: 4, unit: 8000, total: 32000 },
      { name: "Tahu Crispy Sharing", qty: 1, unit: 22000, total: 22000 },
    ],
    subtotal: 202000,
    serviceCharge: 10100,
    tax: 21210,
    discount: 0,
    grandTotal: 233310,
    note: "Makan siang tim 4 orang, tahu crispy buat sharing.",
  },
];

/**
 * Generates a realistic thermal receipt PNG (base64 data URL) on an HTML5 canvas
 * so judges can test real Gemini Multimodal Vision with a single click.
 */
export function generateReceiptPngDataUrl(sample) {
  const width = 540;
  const lineHeight = 28;
  const height = 360 + sample.lines.length * 46;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  // Thermal paper background
  ctx.fillStyle = "#fcfbf7";
  ctx.fillRect(0, 0, width, height);

  // Subtle top/bottom border
  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(0, 0, width, 6);
  ctx.fillRect(0, height - 6, width, 6);

  ctx.fillStyle = "#0f172a";
  ctx.textAlign = "center";
  ctx.font = "bold 24px monospace";
  ctx.fillText(sample.merchantName, width / 2, 52);

  ctx.font = "14px monospace";
  ctx.fillStyle = "#334155";
  ctx.fillText(sample.address, width / 2, 78);
  ctx.fillText(`Tanggal: ${sample.date}   No: ${sample.receiptNo}`, width / 2, 102);

  const drawDivider = (y) => {
    ctx.strokeStyle = "#94a3b8";
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(28, y);
    ctx.lineTo(width - 28, y);
    ctx.stroke();
    ctx.setLineDash([]);
  };

  drawDivider(124);

  let y = 156;
  ctx.fillStyle = "#0f172a";
  sample.lines.forEach((item) => {
    ctx.textAlign = "left";
    ctx.font = "bold 16px monospace";
    ctx.fillText(item.name, 30, y);

    ctx.font = "15px monospace";
    ctx.fillStyle = "#475569";
    ctx.fillText(`  ${item.qty} x Rp ${item.unit.toLocaleString("id-ID")}`, 30, y + 20);

    ctx.textAlign = "right";
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 16px monospace";
    ctx.fillText(`Rp ${item.total.toLocaleString("id-ID")}`, width - 30, y + 10);

    y += 46;
  });

  drawDivider(y - 6);
  y += 24;

  const drawSummaryRow = (label, value, bold = false) => {
    ctx.font = bold ? "bold 20px monospace" : "16px monospace";
    ctx.fillStyle = bold ? "#0f172a" : "#334155";
    ctx.textAlign = "left";
    ctx.fillText(label, 30, y);
    ctx.textAlign = "right";
    ctx.fillText(value, width - 30, y);
    y += lineHeight;
  };

  drawSummaryRow("Subtotal", `Rp ${sample.subtotal.toLocaleString("id-ID")}`);
  if (sample.serviceCharge > 0) {
    drawSummaryRow("Service Charge (5%)", `Rp ${sample.serviceCharge.toLocaleString("id-ID")}`);
  }
  if (sample.tax > 0) {
    drawSummaryRow("Pajak PB1 / PPN", `Rp ${sample.tax.toLocaleString("id-ID")}`);
  }
  if (sample.discount > 0) {
    drawSummaryRow("Diskon Promo", `-Rp ${sample.discount.toLocaleString("id-ID")}`);
  }

  drawDivider(y - 10);
  y += 20;
  drawSummaryRow("GRAND TOTAL", `Rp ${sample.grandTotal.toLocaleString("id-ID")}`, true);

  ctx.textAlign = "center";
  ctx.font = "13px monospace";
  ctx.fillStyle = "#64748b";
  ctx.fillText("Terima kasih telah berkunjung • StrukMate Sample", width / 2, height - 24);

  return canvas.toDataURL("image/png");
}

// Initial showcase data so Dashboard looks rich immediately upon landing
export const INITIAL_SHOWCASE_RECEIPT = {
  isShowcase: true,
  merchantName: "KOPI SENJA ROASTERY",
  date: "2026-12-12",
  category: "Makanan & Minuman",
  currency: "IDR",
  items: [
    { id: "demo-1", name: "Es Kopi Susu Gula Aren", qty: 2, unitPrice: 28000, totalPrice: 56000, tag: "Minuman" },
    { id: "demo-2", name: "Matcha Oat Latte", qty: 1, unitPrice: 38000, totalPrice: 38000, tag: "Minuman" },
    { id: "demo-3", name: "Americano Iced", qty: 1, unitPrice: 25000, totalPrice: 25000, tag: "Minuman" },
    { id: "demo-4", name: "Truffle French Fries", qty: 1, unitPrice: 42000, totalPrice: 42000, tag: "Cemilan" },
    { id: "demo-5", name: "Chicken Katsu Curry", qty: 2, unitPrice: 58000, totalPrice: 116000, tag: "Pokok" },
    { id: "demo-6", name: "Croissant Almond", qty: 1, unitPrice: 32000, totalPrice: 32000, tag: "Cemilan" },
  ],
  subtotal: 309000,
  tax: 32445,
  serviceCharge: 15450,
  discount: 25000,
  grandTotal: 331895,
  budgetHealthScore: 76,
  summaryInsight:
    "Total nongkrong untuk 4 orang sekitar Rp 83rb/orang — cukup wajar berkat diskon promo Rp 25.000, namun porsi minuman & cemilan mencapai 62% dari total belanja.",
  savingTips: [
    "Manfaatkan menu paket sharing atau combo makan + minum untuk menghemat 15–20% dibanding pesan satuan.",
    "Porsi minuman kafe mencapai Rp 119.000; batasi kunjungan kafe premium maksimal 2x seminggu untuk hemat Rp 300rb+/bulan.",
    "Pajak & service charge menambah ~15,5% dari subtotal — pastikan selalu dihitung proporsional saat split bill agar adil.",
  ],
};

export const INITIAL_SHOWCASE_ASSIGNMENTS = {
  "demo-1": ["Kamu", "Budi"],
  "demo-2": ["Sari"],
  "demo-3": ["Dina"],
  "demo-4": ["Kamu", "Budi", "Sari", "Dina"],
  "demo-5": ["Kamu", "Budi"],
  "demo-6": ["Sari", "Dina"],
};

export const INITIAL_HISTORY_SEED = [
  {
    id: "hist-1",
    merchantName: "KOPI SENJA ROASTERY",
    date: "2026-12-12",
    category: "Makanan & Minuman",
    grandTotal: 331895,
    budgetHealthScore: 76,
    itemCount: 6,
    data: INITIAL_SHOWCASE_RECEIPT,
  },
  {
    id: "hist-2",
    merchantName: "MARTKU EXPRESS 24H",
    date: "2026-12-11",
    category: "Belanja Harian",
    grandTotal: 187580,
    budgetHealthScore: 84,
    itemCount: 6,
    data: {
      merchantName: "MARTKU EXPRESS 24H",
      date: "2026-12-11",
      category: "Belanja Harian",
      currency: "IDR",
      items: [
        { id: "m-1", name: "Beras Premium 2.5kg", qty: 1, unitPrice: 42500, totalPrice: 42500, tag: "Pokok" },
        { id: "m-2", name: "Telur Ayam Negeri 10btr", qty: 1, unitPrice: 26000, totalPrice: 26000, tag: "Pokok" },
        { id: "m-3", name: "Susu UHT Full Cream 1L", qty: 2, unitPrice: 19500, totalPrice: 39000, tag: "Pokok" },
        { id: "m-4", name: "Keripik Kentang Rumput Laut", qty: 2, unitPrice: 14500, totalPrice: 29000, tag: "Cemilan" },
        { id: "m-5", name: "Minuman Soda Kaleng", qty: 3, unitPrice: 8500, totalPrice: 25500, tag: "Konsumtif" },
        { id: "m-6", name: "Sabun Cuci Piring 750ml", qty: 1, unitPrice: 16000, totalPrice: 16000, tag: "Pokok" },
      ],
      subtotal: 178000,
      tax: 19580,
      serviceCharge: 0,
      discount: 10000,
      grandTotal: 187580,
      budgetHealthScore: 84,
      summaryInsight:
        "Mayoritas belanja (69%) sudah dialokasikan untuk kebutuhan pokok seperti beras, telur, dan susu. Pengeluaran cemilan & soda bisa ditekan sedikit lagi.",
      savingTips: [
        "Ganti minuman soda kaleng dengan air mineral atau infused water untuk hemat Rp 25.500 per trip.",
        "Membeli beras ukuran 5kg biasanya 10-12% lebih murah per kilogram dibanding kemasan 2.5kg.",
        "Buat daftar belanja sebelum masuk minimarket untuk mengurangi pembelian impulsif di rak cemilan.",
      ],
    },
  },
];

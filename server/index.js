import express from "express";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, "..", "dist");

const app = express();
const PORT = process.env.PORT || 8080;
const MODEL_NAME = process.env.GEMINI_MODEL || "gemini-2.5-flash";

app.use(express.json({ limit: "15mb" }));

// System Instructions configured as designed in Google AI Studio
const RECEIPT_SYSTEM_INSTRUCTION = `
Kamu adalah StrukMate AI, asisten keuangan harian dan analisis struk belanja yang cerdas, teliti, dan ramah untuk pengguna di Indonesia.
Tugas utamamu:
1. Membaca foto struk atau teks struk secara akurat (multimodal OCR + penalaran harga).
2. Mengekstrak setiap item dengan jumlah (qty), harga satuan (unitPrice), dan total harga (totalPrice) dalam angka bulat Rupiah (IDR) atau mata uang pada struk.
3. Mengidentifikasi subtotal, pajak (PB1/PPN), service charge, diskon (sebagai angka positif), dan grandTotal. Pastikan perhitungan konsisten.
4. Mengklasifikasikan kategori utama pengeluaran secara tepat: "Makanan & Minuman", "Belanja Harian", "Transportasi", "Kesehatan", "Hiburan", atau "Lainnya".
5. Memberikan budgetHealthScore (0-100) berdasarkan efisiensi harga dan kebutuhan pokok vs konsumtif.
6. Menyusun summaryInsight (1-2 kalimat bahasa Indonesia yang hangat & jelas) dan tepat 3 savingTips yang konkret, realistis, dan relevan dengan item-item pada struk tersebut.
Selalu kembalikan JSON murni sesuai schema yang ditetapkan.
`.trim();

// Structured Output Schema for Google AI Studio / Gemini API
const RECEIPT_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    merchantName: {
      type: Type.STRING,
      description: "Nama toko, kafe, restoran, atau merchant di struk.",
    },
    date: {
      type: Type.STRING,
      description: "Tanggal transaksi format YYYY-MM-DD (gunakan tanggal hari ini jika tidak terlihat).",
    },
    category: {
      type: Type.STRING,
      description: "Salah satu dari: Makanan & Minuman, Belanja Harian, Transportasi, Kesehatan, Hiburan, Lainnya",
    },
    currency: {
      type: Type.STRING,
      description: "Kode mata uang, default IDR.",
    },
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING, description: "Nama item produk/menu." },
          qty: { type: Type.NUMBER, description: "Jumlah pembelian item." },
          unitPrice: { type: Type.NUMBER, description: "Harga satuan item." },
          totalPrice: { type: Type.NUMBER, description: "Total harga untuk baris item ini." },
          tag: { type: Type.STRING, description: "Label singkat: Pokok, Konsumtif, Minuman, Cemilan, atau Lainnya." },
        },
        required: ["name", "qty", "unitPrice", "totalPrice", "tag"],
      },
    },
    subtotal: { type: Type.NUMBER, description: "Total harga item sebelum pajak, service, dan diskon." },
    tax: { type: Type.NUMBER, description: "Total pajak (PPN / PB1). 0 jika tidak ada." },
    serviceCharge: { type: Type.NUMBER, description: "Biaya layanan / service charge. 0 jika tidak ada." },
    discount: { type: Type.NUMBER, description: "Potongan harga / diskon (angka positif). 0 jika tidak ada." },
    grandTotal: { type: Type.NUMBER, description: "Total akhir yang dibayar." },
    budgetHealthScore: {
      type: Type.NUMBER,
      description: "Skor efisiensi belanja 0-100 (semakin tinggi semakin bijak/hemat).",
    },
    summaryInsight: {
      type: Type.STRING,
      description: "Ringkasan insight pengeluaran dalam 1-2 kalimat bahasa Indonesia.",
    },
    savingTips: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "3 tips hemat konkret berdasarkan item pada struk.",
    },
  },
  required: [
    "merchantName",
    "date",
    "category",
    "currency",
    "items",
    "subtotal",
    "tax",
    "serviceCharge",
    "discount",
    "grandTotal",
    "budgetHealthScore",
    "summaryInsight",
    "savingTips",
  ],
};

function getGeminiClient(headerApiKey) {
  const apiKey = (headerApiKey && headerApiKey.trim()) || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({ apiKey });
}

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    app: "StrukMate",
    model: MODEL_NAME,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
  });
});

app.post("/api/analyze-receipt", async (req, res) => {
  try {
    const { imageBase64, mimeType, receiptText, note } = req.body || {};
    const headerApiKey = req.headers["x-gemini-api-key"];
    const ai = getGeminiClient(headerApiKey);

    if (!ai) {
      return res.status(503).json({
        error:
          "GEMINI_API_KEY belum dikonfigurasi di server. Set environment variable GEMINI_API_KEY di Cloud Run atau masukkan API Key Google AI Studio pada tombol pengaturan.",
        code: "MISSING_API_KEY",
      });
    }

    if (!imageBase64 && (!receiptText || !receiptText.trim())) {
      return res.status(400).json({
        error: "Mohon unggah foto struk atau masukkan teks struk terlebih dahulu.",
      });
    }

    const parts = [];
    if (imageBase64) {
      const cleaned = imageBase64.replace(/^data:[^;]+;base64,/, "");
      parts.push({
        inlineData: {
          mimeType: mimeType || "image/png",
          data: cleaned,
        },
      });
    }

    const promptLines = [
      "Analisis struk belanja berikut secara menyeluruh dan akurat.",
      receiptText ? `Teks struk:\n${receiptText}` : "",
      note ? `Catatan tambahan pengguna: ${note}` : "",
      "Ekstrak semua item, harga, pajak, service charge, diskon, dan berikan tips hemat dalam bahasa Indonesia.",
    ].filter(Boolean);

    parts.push({ text: promptLines.join("\n\n") });

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: [{ role: "user", parts }],
      config: {
        systemInstruction: RECEIPT_SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        responseSchema: RECEIPT_RESPONSE_SCHEMA,
        temperature: 0.2,
      },
    });

    const rawText = response.text;
    const parsed = JSON.parse(rawText);

    // Ensure items have unique IDs for frontend split-bill mapping
    parsed.items = (parsed.items || []).map((item, idx) => ({
      id: `item-${Date.now()}-${idx}`,
      ...item,
    }));

    return res.json({
      success: true,
      model: MODEL_NAME,
      data: parsed,
    });
  } catch (err) {
    console.error("[analyze-receipt error]", err);
    return res.status(500).json({
      error: err?.message || "Gagal menganalisis struk dengan Gemini AI.",
    });
  }
});

app.post("/api/chat-budget", async (req, res) => {
  try {
    const { question, receiptData } = req.body || {};
    const headerApiKey = req.headers["x-gemini-api-key"];
    const ai = getGeminiClient(headerApiKey);

    if (!ai) {
      return res.status(503).json({
        error: "GEMINI_API_KEY belum dikonfigurasi.",
        code: "MISSING_API_KEY",
      });
    }

    if (!question || !question.trim()) {
      return res.status(400).json({ error: "Pertanyaan tidak boleh kosong." });
    }

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Konteks struk terakhir (JSON):\n${JSON.stringify(receiptData || {}, null, 2)}\n\nPertanyaan pengguna: ${question}`,
            },
          ],
        },
      ],
      config: {
        systemInstruction:
          "Kamu adalah StrukMate Budget Coach. Jawab pertanyaan pengguna soal pengeluaran dan struk mereka dengan singkat (maksimal 3-4 kalimat), praktis, ramah, dan dalam bahasa Indonesia.",
        temperature: 0.5,
      },
    });

    return res.json({
      success: true,
      answer: response.text,
    });
  } catch (err) {
    console.error("[chat-budget error]", err);
    return res.status(500).json({
      error: err?.message || "Gagal menghubungi StrukMate Budget Coach.",
    });
  }
});

// Serve built React frontend in production
app.use(express.static(distDir));
app.get("*", (req, res) => {
  res.sendFile(path.join(distDir, "index.html"));
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`StrukMate server running on http://localhost:${PORT} (Model: ${MODEL_NAME})`);
});

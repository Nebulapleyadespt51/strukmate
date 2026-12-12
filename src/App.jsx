import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  Check,
  Code2,
  Copy,
  FileText,
  History,
  KeyRound,
  Loader2,
  MessageSquareText,
  PieChart,
  Plus,
  Receipt,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingDown,
  Upload,
  Users,
  Wallet,
  X,
} from "lucide-react";
import {
  buildWhatsAppSummary,
  calculateSplitBill,
  formatIDR,
} from "./utils/format";
import {
  generateReceiptPngDataUrl,
  INITIAL_HISTORY_SEED,
  INITIAL_SHOWCASE_ASSIGNMENTS,
  INITIAL_SHOWCASE_RECEIPT,
  SAMPLE_RECEIPTS,
} from "./utils/sampleReceipts";

const TAG_STYLES = {
  Pokok: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Minuman: "bg-sky-50 text-sky-700 border-sky-200",
  Cemilan: "bg-amber-50 text-amber-700 border-amber-200",
  Konsumtif: "bg-rose-50 text-rose-700 border-rose-200",
  Lainnya: "bg-slate-100 text-slate-700 border-slate-200",
};

const CATEGORY_COLORS = {
  "Makanan & Minuman": "bg-emerald-500",
  "Belanja Harian": "bg-sky-500",
  Transportasi: "bg-indigo-500",
  Kesehatan: "bg-rose-500",
  Hiburan: "bg-amber-500",
  Lainnya: "bg-slate-500",
};

export default function App() {
  const fileInputRef = useRef(null);

  // Server health & optional BYOK fallback
  const [serverHealth, setServerHealth] = useState({
    aiConfigured: true,
    model: "gemini-2.5-flash",
  });
  const [customApiKey, setCustomApiKey] = useState(() => localStorage.getItem("strukmate_api_key") || "");
  const [showKeyModal, setShowKeyModal] = useState(false);

  // Input state
  const [inputMode, setInputMode] = useState("image"); // "image" | "text"
  const [previewUrl, setPreviewUrl] = useState("");
  const [mimeType, setMimeType] = useState("image/png");
  const [receiptText, setReceiptText] = useState("");
  const [note, setNote] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Active analysis result & UI tab
  const [receiptData, setReceiptData] = useState(INITIAL_SHOWCASE_RECEIPT);
  const [activeTab, setActiveTab] = useState("split"); // "split" | "insights" | "json"

  // Split bill state
  const [participants, setParticipants] = useState(["Kamu", "Budi", "Sari", "Dina"]);
  const [newPerson, setNewPerson] = useState("");
  const [assignments, setAssignments] = useState(INITIAL_SHOWCASE_ASSIGNMENTS);
  const [copiedWA, setCopiedWA] = useState(false);

  // History state (persisted in localStorage)
  const [history, setHistory] = useState(() => {
    try {
      const saved = localStorage.getItem("strukmate_history_v1");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_HISTORY_SEED;
  });

  // Budget Coach Q&A state
  const [coachQuestion, setCoachQuestion] = useState("");
  const [coachMessages, setCoachMessages] = useState([
    {
      role: "ai",
      text: "Halo! Saya StrukMate Budget Coach (Gemini 2.5 Flash). Tanyakan apa saja tentang pengeluaran pada struk ini!",
    },
  ]);
  const [coachLoading, setCoachLoading] = useState(false);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((data) => setServerHealth(data))
      .catch(() => {});

    // Generate initial preview of sample cafe receipt so left panel looks vivid immediately
    const initialPng = generateReceiptPngDataUrl(SAMPLE_RECEIPTS[0]);
    setPreviewUrl(initialPng);
    setNote(SAMPLE_RECEIPTS[0].note);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("strukmate_history_v1", JSON.stringify(history.slice(0, 12)));
    } catch {
      // ignore
    }
  }, [history]);

  // Dashboard KPIs
  const kpiStats = useMemo(() => {
    const totalSpent = history.reduce((acc, h) => acc + (Number(h.grandTotal) || 0), 0);
    const avgScore =
      history.length > 0
        ? Math.round(history.reduce((acc, h) => acc + (Number(h.budgetHealthScore) || 75), 0) / history.length)
        : 0;
    const categoryTotals = {};
    history.forEach((h) => {
      const cat = h.category || "Lainnya";
      categoryTotals[cat] = (categoryTotals[cat] || 0) + (Number(h.grandTotal) || 0);
    });
    const sortedCategories = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);
    return {
      totalSpent,
      avgScore,
      receiptCount: history.length,
      topCategory: sortedCategories[0]?.[0] || "Belum ada",
      categories: sortedCategories,
    };
  }, [history]);

  // Split bill calculations
  const splitResults = useMemo(
    () => calculateSplitBill(receiptData, participants, assignments),
    [receiptData, participants, assignments]
  );

  // Pokok vs Konsumtif breakdown
  const tagBreakdown = useMemo(() => {
    const items = receiptData?.items || [];
    let pokok = 0;
    let nonPokok = 0;
    items.forEach((item) => {
      if (item.tag === "Pokok") pokok += Number(item.totalPrice) || 0;
      else nonPokok += Number(item.totalPrice) || 0;
    });
    const total = pokok + nonPokok || 1;
    return {
      pokok,
      nonPokok,
      pokokPct: Math.round((pokok / total) * 100),
      nonPokokPct: Math.round((nonPokok / total) * 100),
    };
  }, [receiptData]);

  const handleFileChange = (file) => {
    if (!file) return;
    setErrorMsg("");
    setMimeType(file.type || "image/jpeg");
    const reader = new FileReader();
    reader.onload = () => {
      setPreviewUrl(String(reader.result || ""));
      setInputMode("image");
    };
    reader.readAsDataURL(file);
  };

  const handleSelectSample = (sample) => {
    setErrorMsg("");
    setInputMode("image");
    const pngDataUrl = generateReceiptPngDataUrl(sample);
    setPreviewUrl(pngDataUrl);
    setMimeType("image/png");
    setNote(sample.note);
  };

  const handleAnalyze = async () => {
    setErrorMsg("");
    if (inputMode === "image" && !previewUrl) {
      setErrorMsg("Silakan unggah foto struk atau pilih salah satu Struk Demo di atas.");
      return;
    }
    if (inputMode === "text" && !receiptText.trim()) {
      setErrorMsg("Silakan tempel teks struk terlebih dahulu.");
      return;
    }

    setAnalyzing(true);
    try {
      const headers = { "Content-Type": "application/json" };
      if (customApiKey.trim()) {
        headers["x-gemini-api-key"] = customApiKey.trim();
      }

      const payload =
        inputMode === "image"
          ? { imageBase64: previewUrl, mimeType, note }
          : { receiptText, note };

      const res = await fetch("/api/analyze-receipt", {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok) {
        if (json.code === "MISSING_API_KEY") {
          setShowKeyModal(true);
        }
        throw new Error(json.error || "Gagal menganalisis struk.");
      }

      const data = json.data;
      setReceiptData(data);

      // Default assign all items evenly across current participants
      const nextAssignments = {};
      (data.items || []).forEach((item) => {
        nextAssignments[item.id] = [...participants];
      });
      setAssignments(nextAssignments);

      // Save to history
      const entry = {
        id: `hist-${Date.now()}`,
        merchantName: data.merchantName,
        date: data.date,
        category: data.category,
        grandTotal: data.grandTotal,
        budgetHealthScore: data.budgetHealthScore,
        itemCount: (data.items || []).length,
        data,
      };
      setHistory((prev) => [entry, ...prev.slice(0, 11)]);
      setActiveTab("split");
      setCoachMessages([
        {
          role: "ai",
          text: `Struk dari ${data.merchantName} (${formatIDR(data.grandTotal, data.currency)}) berhasil dianalisis! Mau tanya soal cara hemat atau evaluasi pengeluaran ini?`,
        },
      ]);
    } catch (err) {
      setErrorMsg(err.message || "Terjadi kesalahan saat memanggil Gemini AI.");
    } finally {
      setAnalyzing(false);
    }
  };

  const toggleAssignment = (itemId, person) => {
    setAssignments((prev) => {
      const current = prev[itemId] || [];
      const exists = current.includes(person);
      const updated = exists ? current.filter((p) => p !== person) : [...current, person];
      return { ...prev, [itemId]: updated };
    });
  };

  const assignAllEvenly = () => {
    const next = {};
    (receiptData?.items || []).forEach((item) => {
      next[item.id] = [...participants];
    });
    setAssignments(next);
  };

  const addParticipant = (e) => {
    e.preventDefault();
    const trimmed = newPerson.trim();
    if (!trimmed || participants.includes(trimmed)) return;
    setParticipants((prev) => [...prev, trimmed]);
    setNewPerson("");
  };

  const removeParticipant = (name) => {
    if (participants.length <= 1) return;
    setParticipants((prev) => prev.filter((p) => p !== name));
  };

  const copyWhatsApp = async () => {
    const text = buildWhatsAppSummary(receiptData, splitResults);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedWA(true);
      setTimeout(() => setCopiedWA(false), 2200);
    } catch {
      setCopiedWA(false);
    }
  };

  const askBudgetCoach = async (customPrompt) => {
    const q = (customPrompt || coachQuestion).trim();
    if (!q || coachLoading) return;
    setCoachMessages((prev) => [...prev, { role: "user", text: q }]);
    setCoachQuestion("");
    setCoachLoading(true);
    try {
      const headers = { "Content-Type": "application/json" };
      if (customApiKey.trim()) headers["x-gemini-api-key"] = customApiKey.trim();

      const res = await fetch("/api/chat-budget", {
        method: "POST",
        headers,
        body: JSON.stringify({ question: q, receiptData }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menghubungi AI.");
      setCoachMessages((prev) => [...prev, { role: "ai", text: json.answer }]);
    } catch (err) {
      setCoachMessages((prev) => [
        ...prev,
        { role: "ai", text: `Maaf, gagal memproses pertanyaan: ${err.message}` },
      ]);
    } finally {
      setCoachLoading(false);
    }
  };

  const saveApiKey = (e) => {
    e.preventDefault();
    localStorage.setItem("strukmate_api_key", customApiKey.trim());
    setShowKeyModal(false);
  };

  const isAiReady = serverHealth.aiConfigured || Boolean(customApiKey.trim());
  const scoreColor =
    (receiptData?.budgetHealthScore || 0) >= 80
      ? "text-emerald-600 bg-emerald-50 border-emerald-200"
      : (receiptData?.budgetHealthScore || 0) >= 60
      ? "text-amber-600 bg-amber-50 border-amber-200"
      : "text-rose-600 bg-rose-50 border-rose-200";

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-emerald-50/40 text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm shadow-emerald-500/25">
              <Receipt className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-extrabold tracking-tight text-slate-900">
                  Struk<span className="text-emerald-600">Mate</span>
                </h1>
                <span className="hidden rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 sm:inline-flex items-center gap-1">
                  <Sparkles className="h-3 w-3" />
                  Google AI Studio • {serverHealth.model || "gemini-2.5-flash"}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Scan Struk Multimodal, Split Bill Adil &amp; Asisten Hemat Harian
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setShowKeyModal(true)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                isAiReady
                  ? "border-emerald-200 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100"
                  : "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
              }`}
              title="Konfigurasi Gemini API Key"
            >
              <span
                className={`h-2 w-2 rounded-full ${isAiReady ? "bg-emerald-500 animate-pulse" : "bg-amber-500"}`}
              />
              {isAiReady ? "Gemini AI Siap" : "Set API Key"}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* Top KPI Dashboard Strip */}
        <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Pengeluaran Sesi Ini
              </span>
              <div className="rounded-lg bg-emerald-50 p-2 text-emerald-600">
                <Wallet className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">
              {formatIDR(kpiStats.totalSpent)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Dari {kpiStats.receiptCount} struk teranalisis otomatis
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Skor Efisiensi Budget
              </span>
              <div className="rounded-lg bg-teal-50 p-2 text-teal-600">
                <ShieldCheck className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <p className="text-2xl font-extrabold tracking-tight text-slate-900">
                {kpiStats.avgScore}
                <span className="text-sm font-semibold text-slate-400">/100</span>
              </p>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                Sehat
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Dihitung oleh Gemini berdasarkan rasio kebutuhan pokok
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Kategori Terbesar
              </span>
              <div className="rounded-lg bg-sky-50 p-2 text-sky-600">
                <PieChart className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 truncate text-xl font-extrabold tracking-tight text-slate-900">
              {kpiStats.topCategory}
            </p>
            <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-slate-100">
              {kpiStats.categories.map(([cat, amount]) => (
                <div
                  key={cat}
                  style={{ width: `${Math.max(8, (amount / (kpiStats.totalSpent || 1)) * 100)}%` }}
                  className={CATEGORY_COLORS[cat] || "bg-slate-400"}
                  title={`${cat}: ${formatIDR(amount)}`}
                />
              ))}
            </div>
          </div>
        </section>

        {/* Main 2-Column Workspace */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* LEFT COLUMN: Multimodal Scanner & History */}
          <div className="space-y-6 lg:col-span-5">
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">1. Scan atau Upload Struk</h2>
                  <p className="text-xs text-slate-500">
                    Multimodal Vision + Structured Output via Google AI Studio
                  </p>
                </div>
                <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
                  <button
                    onClick={() => setInputMode("image")}
                    className={`rounded-md px-2.5 py-1 transition cursor-pointer ${
                      inputMode === "image" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500"
                    }`}
                  >
                    Foto
                  </button>
                  <button
                    onClick={() => setInputMode("text")}
                    className={`rounded-md px-2.5 py-1 transition cursor-pointer ${
                      inputMode === "text" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500"
                    }`}
                  >
                    Teks
                  </button>
                </div>
              </div>

              {/* 1-Click Sample Receipts */}
              <div className="mb-3">
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Coba Struk Contoh (1-Klik Demo):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {SAMPLE_RECEIPTS.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() => handleSelectSample(sample)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 cursor-pointer"
                    >
                      🧾 {sample.label}
                    </button>
                  ))}
                </div>
              </div>

              {inputMode === "image" ? (
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleFileChange(e.dataTransfer.files?.[0]);
                  }}
                  className="group relative overflow-hidden rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/70 transition hover:border-emerald-400"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => handleFileChange(e.target.files?.[0])}
                  />

                  {previewUrl ? (
                    <div className="relative flex flex-col items-center p-3">
                      <img
                        src={previewUrl}
                        alt="Preview struk belanja"
                        className="max-h-64 w-auto rounded-lg border border-slate-200 object-contain shadow-xs"
                      />
                      <div className="mt-3 flex gap-2">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Camera className="h-3.5 w-3.5" />
                          Ganti Foto Struk
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewUrl("")}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:text-rose-600 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                          Hapus
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex w-full flex-col items-center justify-center px-4 py-10 text-center cursor-pointer"
                    >
                      <div className="mb-2 rounded-full bg-emerald-100 p-3 text-emerald-600">
                        <Upload className="h-5 w-5" />
                      </div>
                      <p className="text-sm font-semibold text-slate-800">
                        Klik untuk unggah atau foto struk belanja
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Mendukung JPG, PNG, WebP (maks. 10MB)
                      </p>
                    </button>
                  )}
                </div>
              ) : (
                <textarea
                  rows={6}
                  value={receiptText}
                  onChange={(e) => setReceiptText(e.target.value)}
                  placeholder={`Tempel teks struk di sini, contoh:\nKopi Susu 2x 28.000\nNasi Goreng 1x 35.000\nPajak PB1 10%: 9.100\nTotal: 100.100`}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-mono text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none"
                />
              )}

              {/* Optional context note */}
              <div className="mt-3">
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Catatan konteks (opsional)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Contoh: Makan siang tim 4 orang, cemilan buat sharing..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              {errorMsg && (
                <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {errorMsg}
                </div>
              )}

              <button
                type="button"
                disabled={analyzing}
                onClick={handleAnalyze}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-3 text-sm font-bold text-white shadow-sm shadow-emerald-600/25 transition hover:from-emerald-700 hover:to-teal-700 disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Menganalisis Struk dengan Gemini AI...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Analisis Struk dengan Gemini AI
                  </>
                )}
              </button>
            </section>

            {/* Session Receipt History */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <History className="h-4 w-4 text-slate-500" />
                  <h3 className="text-sm font-bold text-slate-900">Riwayat Struk Harian</h3>
                </div>
                <span className="text-xs text-slate-400">{history.length} tersimpan</span>
              </div>

              <div className="space-y-2">
                {history.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.data) {
                        setReceiptData(item.data);
                        const next = {};
                        (item.data.items || []).forEach((it) => {
                          next[it.id] = [...participants];
                        });
                        setAssignments(next);
                      }
                    }}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5 text-left transition hover:border-emerald-200 hover:bg-emerald-50/40 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-800">
                        {item.merchantName}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {item.date} • {item.category} • {item.itemCount} item
                      </p>
                    </div>
                    <div className="ml-3 text-right">
                      <p className="text-xs font-extrabold text-slate-900">
                        {formatIDR(item.grandTotal)}
                      </p>
                      <span className="text-[10px] font-semibold text-emerald-600">
                        Skor {item.budgetHealthScore}/100
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN: Structured Analysis + Fair Split Bill + AI Coach */}
          <div className="space-y-5 lg:col-span-7">
            {/* Merchant Summary Header */}
            <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
              <div className="border-b border-slate-100 bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 p-5 text-white">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                        {receiptData.category}
                      </span>
                      <span className="text-xs text-slate-300">{receiptData.date}</span>
                      {receiptData.isShowcase && (
                        <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                          Pratinjau Demo — Klik Analisis untuk Live AI
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1.5 text-xl font-extrabold tracking-tight">
                      {receiptData.merchantName}
                    </h2>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] uppercase tracking-wider text-slate-300">
                      Grand Total
                    </p>
                    <p className="text-2xl font-extrabold text-emerald-400">
                      {formatIDR(receiptData.grandTotal, receiptData.currency)}
                    </p>
                  </div>
                </div>

                {/* AI Summary Insight Banner */}
                <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-white/10 p-3 text-xs leading-relaxed text-slate-100 backdrop-blur-xs">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                  <p>{receiptData.summaryInsight}</p>
                </div>
              </div>

              {/* Navigation Tabs */}
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/70 px-4 pt-2">
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab("split")}
                    className={`inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-bold transition cursor-pointer ${
                      activeTab === "split"
                        ? "border-emerald-600 text-emerald-700"
                        : "border-transparent text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    <Users className="h-3.5 w-3.5" />
                    Split Bill Adil
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("insights")}
                    className={`inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-bold transition cursor-pointer ${
                      activeTab === "insights"
                        ? "border-emerald-600 text-emerald-700"
                        : "border-transparent text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    <TrendingDown className="h-3.5 w-3.5" />
                    Tips Hemat &amp; AI Coach
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("json")}
                    className={`inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-bold transition cursor-pointer ${
                      activeTab === "json"
                        ? "border-emerald-600 text-emerald-700"
                        : "border-transparent text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    Structured JSON
                  </button>
                </div>

                <div className={`mb-1.5 hidden rounded-full border px-2.5 py-0.5 text-[11px] font-bold sm:inline-flex ${scoreColor}`}>
                  Skor Budget: {receiptData.budgetHealthScore}/100
                </div>
              </div>

              {/* TAB 1: FAIR SPLIT BILL */}
              {activeTab === "split" && (
                <div className="p-5">
                  {/* Participant Bar */}
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="mr-1 text-xs font-semibold text-slate-600">Peserta:</span>
                      {participants.map((p) => (
                        <span
                          key={p}
                          className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800"
                        >
                          {p}
                          {participants.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeParticipant(p)}
                              className="text-slate-400 hover:text-rose-500 cursor-pointer"
                              aria-label={`Hapus ${p}`}
                            >
                              <X className="h-3 w-3" />
                            </button>
                          )}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <form onSubmit={addParticipant} className="flex items-center gap-1">
                        <input
                          type="text"
                          value={newPerson}
                          onChange={(e) => setNewPerson(e.target.value)}
                          placeholder="Tambah nama..."
                          className="w-28 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs focus:border-emerald-500 focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="rounded-lg bg-slate-900 p-1.5 text-white hover:bg-slate-700 cursor-pointer"
                          title="Tambah peserta"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </form>
                      <button
                        type="button"
                        onClick={assignAllEvenly}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        Bagi Rata
                      </button>
                    </div>
                  </div>

                  {/* Extracted Items List with Assignment Chips */}
                  <div className="mb-4 space-y-2.5">
                    <p className="text-xs font-semibold text-slate-500">
                      Klik nama pada setiap item untuk menentukan siapa pesan apa (bisa pilih lebih dari 1 untuk sharing):
                    </p>
                    {(receiptData.items || []).map((item) => {
                      const assigned = assignments[item.id] || [];
                      return (
                        <div
                          key={item.id}
                          className="rounded-xl border border-slate-200/80 bg-white p-3 transition hover:border-emerald-200"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-sm font-bold text-slate-900">{item.name}</span>
                                <span
                                  className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${
                                    TAG_STYLES[item.tag] || TAG_STYLES.Lainnya
                                  }`}
                                >
                                  {item.tag}
                                </span>
                              </div>
                              <p className="text-xs text-slate-500">
                                {item.qty} × {formatIDR(item.unitPrice, receiptData.currency)}
                              </p>
                            </div>
                            <p className="text-sm font-extrabold text-slate-900">
                              {formatIDR(item.totalPrice, receiptData.currency)}
                            </p>
                          </div>

                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {participants.map((person) => {
                              const active = assigned.includes(person);
                              return (
                                <button
                                  key={person}
                                  type="button"
                                  onClick={() => toggleAssignment(item.id, person)}
                                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition cursor-pointer ${
                                    active
                                      ? "bg-emerald-600 text-white shadow-xs"
                                      : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                                  }`}
                                >
                                  {active ? "✓ " : ""}
                                  {person}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Subtotal / Tax / Service / Discount Breakdown */}
                  <div className="mb-5 grid grid-cols-2 gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs sm:grid-cols-4">
                    <div>
                      <span className="text-slate-500">Subtotal</span>
                      <p className="font-bold text-slate-800">
                        {formatIDR(receiptData.subtotal, receiptData.currency)}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-500">Pajak (PB1/PPN)</span>
                      <p className="font-bold text-slate-800">
                        {formatIDR(receiptData.tax, receiptData.currency)}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-500">Service Charge</span>
                      <p className="font-bold text-slate-800">
                        {formatIDR(receiptData.serviceCharge, receiptData.currency)}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-500">Diskon Promo</span>
                      <p className="font-bold text-emerald-600">
                        -{formatIDR(receiptData.discount, receiptData.currency)}
                      </p>
                    </div>
                  </div>

                  {/* Fair Per-Person Result Grid */}
                  <div>
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900">
                        Tagihan Adil per Orang (Pajak &amp; Diskon Proporsional)
                      </h3>
                      <button
                        type="button"
                        onClick={copyWhatsApp}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-700 cursor-pointer"
                      >
                        {copiedWA ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            Tersalin untuk WhatsApp!
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Salin ke WhatsApp
                          </>
                        )}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {splitResults.map((p) => (
                        <div
                          key={p.name}
                          className="rounded-xl border border-emerald-100 bg-gradient-to-br from-white to-emerald-50/40 p-3.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-bold text-slate-900">{p.name}</span>
                            <span className="text-base font-extrabold text-emerald-700">
                              {formatIDR(p.total, receiptData.currency)}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-slate-500">
                            Item: {formatIDR(p.subtotal)} • Pajak/Svc: +{formatIDR(p.taxAndService)}
                            {p.discountShare > 0 ? ` • Diskon: -${formatIDR(p.discountShare)}` : ""}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: INSIGHTS & AI BUDGET COACH */}
              {activeTab === "insights" && (
                <div className="space-y-5 p-5">
                  {/* Pokok vs Non-Pokok Ratio */}
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4">
                    <div className="mb-2 flex items-center justify-between text-xs font-bold">
                      <span className="text-emerald-700">Kebutuhan Pokok ({tagBreakdown.pokokPct}%)</span>
                      <span className="text-amber-700">
                        Minuman / Cemilan / Konsumtif ({tagBreakdown.nonPokokPct}%)
                      </span>
                    </div>
                    <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        style={{ width: `${tagBreakdown.pokokPct}%` }}
                        className="bg-emerald-500 transition-all"
                      />
                      <div
                        style={{ width: `${tagBreakdown.nonPokokPct}%` }}
                        className="bg-amber-400 transition-all"
                      />
                    </div>
                    <div className="mt-2 flex justify-between text-[11px] text-slate-500">
                      <span>{formatIDR(tagBreakdown.pokok)}</span>
                      <span>{formatIDR(tagBreakdown.nonPokok)}</span>
                    </div>
                  </div>

                  {/* 3 Actionable Saving Tips */}
                  <div>
                    <h3 className="mb-2.5 flex items-center gap-1.5 text-sm font-bold text-slate-900">
                      <Sparkles className="h-4 w-4 text-emerald-600" />
                      Rekomendasi Hemat Khusus Struk Ini
                    </h3>
                    <div className="space-y-2">
                      {(receiptData.savingTips || []).map((tip, idx) => (
                        <div
                          key={idx}
                          className="flex items-start gap-2.5 rounded-xl border border-emerald-100 bg-emerald-50/40 p-3 text-xs leading-relaxed text-slate-700"
                        >
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[11px] font-bold text-white">
                            {idx + 1}
                          </span>
                          <p>{tip}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Live Gemini Budget Coach Chat */}
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="mb-3 flex items-center gap-2">
                      <MessageSquareText className="h-4 w-4 text-emerald-600" />
                      <h3 className="text-sm font-bold text-slate-900">
                        Tanya StrukMate Budget Coach
                      </h3>
                    </div>

                    <div className="mb-3 flex flex-wrap gap-1.5">
                      {[
                        "Apakah pengeluaran ini tergolong boros?",
                        "Bagaimana cara hemat 20% bulan depan?",
                        "Item mana yang paling perlu dikurangi?",
                      ].map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => askBudgetCoach(q)}
                          className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 cursor-pointer"
                        >
                          {q}
                        </button>
                      ))}
                    </div>

                    <div className="mb-3 max-h-48 space-y-2 overflow-y-auto rounded-xl bg-slate-50 p-3">
                      {coachMessages.map((m, idx) => (
                        <div
                          key={idx}
                          className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                        >
                          <div
                            className={`max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed ${
                              m.role === "user"
                                ? "bg-emerald-600 text-white"
                                : "border border-slate-200 bg-white text-slate-700"
                            }`}
                          >
                            {m.text}
                          </div>
                        </div>
                      ))}
                      {coachLoading && (
                        <div className="flex items-center gap-1.5 text-xs text-slate-500">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Gemini sedang menjawab...
                        </div>
                      )}
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        askBudgetCoach();
                      }}
                      className="flex gap-2"
                    >
                      <input
                        type="text"
                        value={coachQuestion}
                        onChange={(e) => setCoachQuestion(e.target.value)}
                        placeholder="Tanyakan sesuatu soal struk ini..."
                        className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={coachLoading}
                        className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-700 disabled:opacity-60 cursor-pointer"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Kirim
                      </button>
                    </form>
                  </div>
                </div>
              )}

              {/* TAB 3: STRUCTURED OUTPUT JSON INSPECTOR */}
              {activeTab === "json" && (
                <div className="p-5">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-600">
                      Gemini Structured Output Schema (`responseMimeType: &quot;application/json&quot;`)
                    </p>
                    <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                      Valid JSON
                    </span>
                  </div>
                  <pre className="max-h-96 overflow-auto rounded-xl bg-slate-950 p-4 text-xs text-emerald-300">
                    {JSON.stringify(receiptData, null, 2)}
                  </pre>
                </div>
              )}
            </section>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="mt-10 border-t border-slate-200/80 bg-white py-5">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 text-xs text-slate-500 sm:flex-row sm:px-6">
          <p>
            <strong className="text-slate-800">StrukMate</strong> — Everyday Problem Solver with AI
            (Open Source • MIT License)
          </p>
          <p>Built with Google AI Studio (Gemini 2.5 Flash) &amp; Google Cloud Run</p>
        </div>
      </footer>

      {/* Optional API Key Modal (fallback if server env is not yet configured) */}
      {showKeyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-emerald-600" />
                <h3 className="text-base font-bold text-slate-900">Google AI Studio API Key</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowKeyModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-3 text-xs leading-relaxed text-slate-600">
              {serverHealth.aiConfigured
                ? "Server sudah memiliki GEMINI_API_KEY aktif. Kamu bisa mengosongkan kolom ini atau mengisi key pribadi sementara."
                : "Server belum memiliki GEMINI_API_KEY. Masukkan API Key dari Google AI Studio untuk uji coba langsung di browser."}
            </p>
            <form onSubmit={saveApiKey} className="space-y-3">
              <input
                type="password"
                value={customApiKey}
                onChange={(e) => setCustomApiKey(e.target.value)}
                placeholder="AIzaSy..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-mono focus:border-emerald-500 focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowKeyModal(false)}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Tutup
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

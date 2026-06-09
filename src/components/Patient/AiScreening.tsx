import React, { useState } from 'react';
import { ArrowLeft, Send, Monitor, Loader2, Info } from 'lucide-react';
import { motion } from 'framer-motion';

export default function AIScreening({ onBack }: { onBack: () => void }) {
  const [symptoms, setSymptoms] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const handleAnalyze = (e: React.FormEvent) => {
    e.preventDefault();
    if (!symptoms.trim()) return;
    
    setIsAnalyzing(true);
    // Simulate AI delay
    setTimeout(() => {
      setIsAnalyzing(false);
      setResult("Berdasarkan gejala yang Anda sebutkan, sistem kami mengidentifikasi adanya indikasi kelelahan ringan atau infeksi virus umum (seperti flu). Kami menyarankan Anda untuk beristirahat cukup, mengonsumsi banyak cairan, dan menjadwalkan Check Up jika gejala memburuk atau menetap lebih dari 3 hari.");
    }, 2000);
  };

  return (
    <div className="max-w-2xl mx-auto w-full min-h-screen bg-slate-50 flex flex-col font-sans">
      <header className="bg-white border-b border-slate-100 p-4 flex items-center gap-4 sticky top-0 z-10 shadow-sm">
        <button onClick={onBack} className="p-2 hover:bg-slate-50 rounded-full transition-colors text-slate-600">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1">
          <h2 className="font-extrabold text-slate-800 text-lg flex items-center gap-2">
            <Monitor className="w-5 h-5 text-[#8C52FF]" /> AI Screening
          </h2>
          <p className="text-[10px] uppercase tracking-widest text-[#8C52FF] font-bold">Asisten Medis Pribadi</p>
        </div>
      </header>

      <main className="flex-1 p-6 flex flex-col gap-6">
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-[#8C52FF]/20 relative overflow-hidden">
           <div className="absolute top-0 right-0 w-32 h-32 bg-[#8C52FF]/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
           <h3 className="text-xl font-bold text-slate-800 mb-2">Deteksi Dini Cerdas</h3>
           <p className="text-sm text-slate-600 leading-relaxed max-w-md">
             Ceritakan keluhan fisik atau gejala yang Anda alami secara detail. AI kami akan memberikan analisis awal dan rekomendasi langkah selanjutnya.
           </p>
        </div>

        <form onSubmit={handleAnalyze} className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 flex flex-col gap-4">
           <label className="text-sm font-bold text-slate-700">Apa yang Anda rasakan hari ini?</label>
           <textarea 
              value={symptoms}
              onChange={(e) => setSymptoms(e.target.value)}
              placeholder="Contoh: Saya merasa demam sejak 2 hari yang lalu, disertai batuk kering dan sakit kepala saat bangun tidur..."
              className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 min-h-[150px] text-sm focus:outline-none focus:ring-2 focus:ring-[#8C52FF]/50 resize-none"
              required
           ></textarea>
           
           <button 
              type="submit" 
              disabled={isAnalyzing || !symptoms.trim() || result !== null}
              className="w-full bg-[#8C52FF] text-white font-bold py-4 rounded-xl flex items-center justify-center gap-2 hover:bg-[#7b46e5] transition-colors disabled:opacity-50"
           >
              {isAnalyzing ? (
                <><Loader2 className="w-5 h-5 animate-spin" /> Menganalisis...</>
              ) : (
                <><Send className="w-5 h-5" /> Analisis Gejala</>
              )}
           </button>
        </form>

        {result && (
           <motion.div 
             initial={{ opacity: 0, y: 20 }}
             animate={{ opacity: 1, y: 0 }}
             className="bg-[#202124] text-white rounded-3xl p-6 shadow-xl relative overflow-hidden"
           >
              <div className="flex items-start gap-4 z-10 relative">
                 <div className="w-10 h-10 rounded-full bg-[#8C52FF]/30 flex items-center justify-center flex-shrink-0 mt-1 text-[#8C52FF]">
                    <Monitor className="w-5 h-5" />
                 </div>
                 <div>
                    <h4 className="font-bold text-lg mb-3">Hasil Analisis Awal</h4>
                    <p className="text-sm text-slate-300 leading-relaxed mb-4">
                       {result}
                    </p>
                    <div className="bg-white/10 rounded-xl p-3 flex items-start gap-2 text-xs text-slate-300 font-medium">
                       <Info className="w-4 h-4 text-[#8C52FF] flex-shrink-0 mt-0.5" />
                       <p>Disclamer: Hasil ini bukan merupakan diagnosis medis konklusif. Jika Anda merasa gawat, gunakan tombol SOS darurat di menu utama.</p>
                    </div>
                 </div>
              </div>
              <button 
                 onClick={() => { setResult(null); setSymptoms(''); }}
                 className="mt-6 w-full py-3 bg-white/10 hover:bg-white/20 transition-colors rounded-xl text-sm font-bold"
              >
                 Cek Ulang Gejala Lain
              </button>
           </motion.div>
        )}
      </main>
    </div>
  );
}

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { MapPin, Camera, Calendar, Clock, ChevronLeft, Upload, Home } from 'lucide-react';
import { db } from '@/lib/firebase';
import { collection, addDoc } from 'firebase/firestore';
import { useAuth } from '@/components/AuthContext';

export default function HomeCareForm({ onBack }: { onBack: () => void }) {
  const { user } = useAuth();
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [serviceType, setServiceType] = useState('Infus');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !db) return;
    setSubmitting(true);
    try {
      await addDoc(collection(db, 'homeCare'), {
        userId: user.uid,
        patientName: user.fullName,
        serviceType,
        date,
        time,
        notes,
        status: 'pending',
        createdAt: new Date().toISOString()
      });
      
      setSuccess(true);
      setTimeout(onBack, 3000);
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-8 text-center font-bold">
        <Home className="w-20 h-20 text-amber-500 mb-6" strokeWidth={3} />
        <h2 className="text-2xl text-slate-800">Pesanan Diterima!</h2>
        <p className="text-slate-400 text-sm italic font-medium mt-2">DMC Home Care akan segera menuju lokasi Anda.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-10">
      <header className="bg-amber-500 p-6 flex items-center gap-4 text-white shadow-md">
         <button onClick={onBack} className="p-2 hover:bg-white/20 rounded-full">
            <ChevronLeft className="w-6 h-6" />
         </button>
         <h1 className="text-xl font-bold uppercase tracking-tight">Pesan Home Care</h1>
      </header>

      <main className="p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="bg-white p-6 rounded-[32px] shadow-sm border border-slate-100 space-y-4">
             <div className="space-y-2">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Foto Lokasi / Rumah</label>
                <div className="w-full h-40 bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center text-slate-400 gap-2 cursor-pointer hover:bg-slate-100 transition-colors">
                   <div className="bg-white p-3 rounded-full shadow-sm">
                      <Camera className="w-6 h-6 text-slate-400" />
                   </div>
                   <span className="text-xs font-bold uppercase">Upload Foto</span>
                </div>
             </div>

             <div className="space-y-2">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Jenis Layanan</label>
                <select 
                  value={serviceType}
                  onChange={(e) => setServiceType(e.target.value)}
                  className="w-full bg-slate-50 border-none rounded-2xl py-4 px-4 text-slate-700 font-bold"
                >
                  <option value="Infus">Infus Vitamin</option>
                  <option value="Perawatan Luka">Perawatan Luka</option>
                  <option value="Cek Darah">Cek Darah Lengkap</option>
                  <option value="Ganti Perban">Ganti Perban</option>
                </select>
             </div>
          </div>

          <div className="bg-white p-6 rounded-[32px] shadow-sm border border-slate-100 space-y-4">
             <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                   <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Tanggal</label>
                   <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full bg-slate-50 border-none rounded-2xl py-4 px-4 text-slate-700 font-bold" required />
                </div>
                <div className="space-y-2">
                   <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Waktu</label>
                   <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="w-full bg-slate-50 border-none rounded-2xl py-4 px-4 text-slate-700 font-bold" required />
                </div>
             </div>
             
             <div className="space-y-2">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Keluhan Pasien</label>
                <textarea 
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Jelaskan kondisi pasien..."
                  className="w-full bg-slate-50 border-none rounded-2xl py-4 px-4 text-slate-700 h-24 resize-none"
                  required
                />
             </div>
          </div>

          <button 
            type="submit"
            disabled={submitting}
            className="w-full bg-amber-500 text-white font-bold py-4 rounded-2xl shadow-lg shadow-amber-200 active:scale-95 transition-all flex items-center justify-center gap-2"
          >
            {submitting ? "Memproses..." : "Pesan Home Care Sekarang"}
            {!submitting && <ArrowRight className="w-5 h-5 hidden" />}
          </button>
        </form>
      </main>
    </div>
  );
}

function ArrowRight(props: any) {
    return <svg {...props} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M12 5l7 7-7 7"/></svg>;
}

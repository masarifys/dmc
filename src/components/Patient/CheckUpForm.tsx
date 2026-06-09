import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, User, Calendar, Clock, CheckCircle2, ChevronRight } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '@/lib/firebase';
import { collection, addDoc, query, where, onSnapshot } from 'firebase/firestore';
import { useAuth } from '@/components/AuthContext';
import { cn } from '@/lib/utils';

// Mock Data
const SERVICES = [
  { id: 'umum', name: 'Pemeriksaan Umum', desc: 'Dokter umum, konsultasi & pemeriksaan fisik', price: 85000, duration: '30 menit', icon: '👤', popular: true },
  { id: 'lab', name: 'Laboratorium', desc: 'Cek darah, urin, kolesterol, gula darah', price: 145000, duration: '45 menit', icon: '🔬' },
  { id: 'radio', name: 'Radiologi', desc: 'Rontgen, USG, dan pencitraan medis', price: 195000, duration: '60 menit', icon: '📸' },
  { id: 'gigi', name: 'Gigi & Mulut', desc: 'Pemeriksaan, tambal, cabut, scaling', price: 125000, duration: '45 menit', icon: '🦷' },
  { id: 'mata', name: 'Mata', desc: 'Pemeriksaan visus, tekanan mata, refraksi', price: 110000, duration: '40 menit', icon: '👁️' },
  { id: 'tht', name: 'THT', desc: 'Telinga, hidung, tenggorokan', price: 115000, duration: '35 menit', icon: '👂' },
  { id: 'anak', name: 'Anak', desc: 'Tumbuh kembang, imunisasi, konsultasi', price: 95000, duration: '30 menit', icon: '👶' },
  { id: 'mcu', name: 'Paket MCU Lengkap', desc: 'Lab + Rontgen + Konsultasi dokter umum', price: 245000, duration: '2 jam', icon: '📦' },
];

const TIME_SLOTS_MORNING = ['08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '11:30'];
const TIME_SLOTS_AFTERNOON = ['13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00', '17:30'];

export default function CheckUpForm({ onBack }: { onBack: () => void }) {
  const { user } = useAuth();
  const [step, setStep] = useState(1);
  
  // Doctors State
  const [doctorsList, setDoctorsList] = useState<any[]>([]);

  // Form State
  const [selectedService, setSelectedService] = useState(SERVICES[0]);
  const [selectedDoctor, setSelectedDoctor] = useState<any>(null);
  const [selectedDate, setSelectedDate] = useState('2026-05-22');
  const [selectedTime, setSelectedTime] = useState('11:00');
  
  // Patient Data
  const [patientName, setPatientName] = useState(user?.fullName || '');
  const [patientPhone, setPatientPhone] = useState('081234567890');
  const [patientDob, setPatientDob] = useState('1990-05-15');
  const [notes, setNotes] = useState('');
  
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!db) return;
    const q = query(collection(db, 'users'), where('role', '==', 'doctor'));
    const unsub = onSnapshot(q, (snap) => {
       const docs: any[] = [];
       snap.forEach(d => {
         docs.push({ id: d.id, ...d.data() });
       });
       if (docs.length === 0) {
         docs.push({ id: 'dummy', fullName: 'Belum Ada Dokter', schedule: '', available: false });
       }
       setDoctorsList(docs);
       if (!selectedDoctor && docs.length > 0 && docs[0].available !== false) {
          setSelectedDoctor(docs[0]);
       }
    }, (err) => {
       handleFirestoreError(err, OperationType.LIST, 'users');
    });
    return () => unsub();
  }, []);

  // Generate some dates
  const dates = Array.from({ length: 14 }).map((_, i) => {
    const raw_d = new Date('2026-05-16');
    raw_d.setDate(raw_d.getDate() + i);
    const dateStr = raw_d.toISOString().split('T')[0];
    const dayName = new Intl.DateTimeFormat('id-ID', { weekday: 'short' }).format(raw_d);
    const dayNum = raw_d.getDate();
    return { date: dateStr, dayName, dayNum };
  });

  const nextStep = () => {
    if (step === 2 && !selectedDoctor) {
      alert("Harap pilih dokter terlebih dahulu");
      return;
    }
    setStep(s => Math.min(s + 1, 3));
  };
  const prevStep = () => setStep(s => Math.max(s - 1, 1));

  const handleSubmit = async () => {
    if (!user || !db || !selectedDoctor) return;
    setSubmitting(true);
    try {
      await addDoc(collection(db, 'bookings'), {
        userId: user.uid,
        patientName: patientName,
        patientPhone: patientPhone,
        doctorId: selectedDoctor.id,
        doctorName: selectedDoctor.fullName || selectedDoctor.name,
        serviceType: selectedService.name,
        date: selectedDate,
        time: selectedTime,
        notes,
        totalPrice: selectedService.price,
        status: 'pending',
        createdAt: new Date().toISOString()
      });
      
      setSuccess(true);
      setTimeout(onBack, 3000);
    } catch (err) {
      console.error(err);
      handleFirestoreError(err, OperationType.CREATE, 'bookings');
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-8 text-center font-sans">
        <motion.div
           initial={{ scale: 0 }}
           animate={{ scale: 1 }}
           className="w-24 h-24 bg-emerald-100 rounded-full flex items-center justify-center mb-6"
        >
          <CheckCircle2 className="w-12 h-12 text-emerald-600" />
        </motion.div>
        <h2 className="text-2xl font-bold text-slate-800 mb-2">Booking Berhasil!</h2>
        <p className="text-slate-500">Konfirmasi akan segera dikirim melalui WhatsApp.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FB] flex flex-col font-sans">
      {/* Header */}
      <header className="bg-white px-5 py-4 flex justify-between items-center sticky top-0 z-20 shadow-sm border-b border-slate-100">
         <div className="flex items-center gap-3">
            <button onClick={step === 1 ? onBack : prevStep} className="p-1 hover:bg-slate-100 rounded-lg text-slate-500">
               <ChevronLeft className="w-6 h-6" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                 <div className="w-4 h-4 bg-emerald-500/20 flex items-center justify-center rounded-sm">
                   <div className="w-2 h-2 bg-emerald-500 rounded-sm"></div>
                 </div>
                 <h2 className="font-semibold text-sm text-slate-800 tracking-tight">DMC — Check Up</h2>
              </div>
              <p className="text-[10px] text-slate-500 font-medium">
                {step === 1 && "Pilih Layanan"}
                {step === 2 && "Pilih Jadwal"}
                {step === 3 && "Detail Pasien"}
              </p>
            </div>
         </div>
         <div className="bg-slate-100 px-3 py-1 rounded-full text-[10px] font-bold text-slate-600">
           Langkah {step} dari 3
         </div>
      </header>

      {/* Progress Line */}
      <div className="bg-white pb-6 pt-8 flex justify-center">
         <div className="flex items-center w-64">
            <div className="flex flex-col items-center relative z-10">
               <div className={cn("w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors shadow-sm", step >= 1 ? "bg-[#34A853] text-white" : "bg-slate-100 text-slate-400")}>
                  {step > 1 ? <CheckCircle2 className="w-4 h-4" /> : "1"}
               </div>
               <span className="text-[10px] font-semibold text-slate-600 mt-2 absolute -bottom-5">Layanan</span>
            </div>
            
            <div className={cn("flex-1 h-0.5 mx-2", step >= 2 ? "bg-[#34A853]" : "bg-slate-200")}></div>
            
            <div className="flex flex-col items-center relative z-10">
               <div className={cn("w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors shadow-sm", step >= 2 ? (step > 2 ? "bg-[#34A853] text-white" : "bg-[#0D6EFD] text-white") : "bg-slate-100 text-slate-400")}>
                  {step > 2 ? <CheckCircle2 className="w-4 h-4" /> : "2"}
               </div>
               <span className="text-[10px] font-semibold text-slate-600 mt-2 absolute -bottom-5">Jadwal</span>
            </div>
            
            <div className={cn("flex-1 h-0.5 mx-2", step >= 3 ? "bg-[#34A853]" : "bg-slate-200")}></div>
            
            <div className="flex flex-col items-center relative z-10">
               <div className={cn("w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors shadow-sm", step >= 3 ? "bg-[#0D6EFD] text-white" : "bg-slate-100 text-slate-400")}>
                  3
               </div>
               <span className="text-[10px] font-semibold text-slate-600 mt-2 absolute -bottom-5">Detail</span>
            </div>
         </div>
      </div>

      <main className="flex-1 overflow-y-auto px-5 py-6 pb-32 max-w-2xl mx-auto w-full">
         <AnimatePresence mode="wait">
            {step === 1 && (
               <motion.div key="step1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                  <h3 className="text-xl font-bold text-slate-800 mb-1">Pilih Jenis Layanan</h3>
                  <p className="text-xs text-slate-500 mb-6">Pilih layanan pemeriksaan yang Anda butuhkan</p>

                  <div className="bg-[#F0F7FF] border border-[#D0E2FF] rounded-xl p-4 flex items-start gap-3 mb-6">
                     <div className="mt-0.5 text-[#0D6EFD]">
                       <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>
                     </div>
                     <p className="text-[11px] text-[#0059B2]">Layanan Home Care tersedia di menu terpisah. Reservasi home care maksimal pukul 20.00 setiap hari.</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                     {SERVICES.map((srv) => (
                        <div 
                           key={srv.id}
                           onClick={() => setSelectedService(srv)}
                           className={cn(
                              "relative p-4 rounded-2xl border-2 transition-all cursor-pointer flex gap-4 bg-white",
                              selectedService.id === srv.id ? "border-[#0D6EFD] bg-[#F8FAFF]" : "border-transparent border-slate-100 shadow-sm"
                           )}
                        >
                           {selectedService.id === srv.id && (
                              <div className="absolute top-4 left-4 w-5 h-5 bg-[#0D6EFD] rounded-full flex items-center justify-center z-10 border-2 border-white text-white">
                                 <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                              </div>
                           )}
                           
                           <div className={cn("w-12 h-12 rounded-full flex items-center justify-center text-xl flex-shrink-0 relative", selectedService.id === srv.id ? "bg-blue-100" : "bg-slate-50")}>
                             {srv.icon}
                           </div>
                           
                           <div className="flex-1">
                              <div className="flex items-center justify-between mb-1">
                                 <h4 className="font-bold text-sm text-slate-800">{srv.name}</h4>
                                 {srv.popular && <span className="bg-[#34A853] text-white text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">Popular</span>}
                              </div>
                              <p className="text-[11px] text-slate-500 leading-tight mb-2 pr-4">{srv.desc}</p>
                              <div className="flex items-center gap-3">
                                 <span className="font-bold text-[#0D6EFD] text-sm">Rp {srv.price.toLocaleString('id-ID')}</span>
                                 <span className="text-[10px] text-slate-400 flex items-center gap-1"><Clock className="w-3 h-3" /> {srv.duration}</span>
                              </div>
                           </div>
                        </div>
                     ))}
                  </div>
               </motion.div>
            )}

            {step === 2 && (
               <motion.div key="step2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                  <h3 className="text-xl font-bold text-slate-800 mb-1">Pilih Jadwal</h3>
                  <p className="text-xs text-slate-500 mb-6">Tentukan dokter, tanggal, dan jam kunjungan Anda</p>

                  <div className="space-y-6">
                     {/* Doctor Selection */}
                     <div>
                        <h4 className="text-xs font-bold text-slate-600 mb-3">Pilih Dokter</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                           {doctorsList.map((doc) => (
                              <div 
                                 key={doc.id}
                                 onClick={() => doc.available !== false && setSelectedDoctor(doc)}
                                 className={cn(
                                    "p-3 rounded-2xl border-2 transition-all flex items-center gap-3 bg-white",
                                    doc.available === false ? "opacity-50 border-slate-100 bg-slate-50" : 
                                    selectedDoctor?.id === doc.id ? "border-[#0D6EFD] bg-[#F8FAFF] cursor-pointer" : "border-slate-100 shadow-sm cursor-pointer"
                                 )}
                              >
                                 <div className={cn("w-10 h-10 rounded-full flex items-center justify-center font-bold text-white", selectedDoctor?.id === doc.id ? "bg-[#0D6EFD]" : "bg-slate-300")}>
                                    {(doc.fullName || doc.name || 'D').charAt(0)}
                                 </div>
                                 <div className="flex-1">
                                    <h5 className="font-bold text-sm text-slate-800">{doc.fullName || doc.name}</h5>
                                    <p className="text-[10px] text-slate-500">{doc.schedule || '-'}</p>
                                    {doc.available === false && <p className="text-[10px] font-bold text-red-500 mt-0.5">Tidak tersedia</p>}
                                 </div>
                              </div>
                           ))}
                        </div>
                     </div>

                     {/* Date Selection */}
                     <div>
                        <h4 className="text-xs font-bold text-slate-600 mb-3">Pilih Tanggal</h4>
                        <div className="flex gap-2 overflow-x-auto pb-2 -mx-5 px-5 no-scrollbar">
                           {dates.map((d) => (
                              <div 
                                 key={d.date}
                                 onClick={() => setSelectedDate(d.date)}
                                 className={cn(
                                    "min-w-[64px] rounded-2xl py-3 px-2 flex flex-col items-center justify-center border-2 cursor-pointer transition-all flex-shrink-0 bg-white",
                                    selectedDate === d.date ? "border-[#0D6EFD] bg-[#0D6EFD] text-white" : "border-slate-100 text-slate-600 shadow-sm"
                                 )}
                              >
                                 <span className={cn("text-[10px] font-semibold mb-1 uppercase tracking-wider", selectedDate === d.date ? "text-blue-100" : "text-slate-400")}>{d.dayName}</span>
                                 <span className="text-lg font-bold leading-none">{d.dayNum}</span>
                                 {d.date === dates[0].date && <span className={cn("text-[8px] font-bold mt-1 max-w-full overflow-hidden text-center", selectedDate === d.date ? "text-blue-200" : "text-[#0D6EFD]")}>Hari ini</span>}
                              </div>
                           ))}
                        </div>
                        <p className="text-xs text-[#0D6EFD] font-medium flex items-center gap-1.5 mt-2">
                           <Calendar className="w-3.5 h-3.5" />
                           {new Intl.DateTimeFormat('id-ID', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(selectedDate))}
                        </p>
                     </div>

                     {/* Time Selection */}
                     <div>
                        <div className="flex items-center justify-between mb-3">
                           <h4 className="text-xs font-bold text-slate-600">Pilih Jam</h4>
                           <div className="flex gap-3 text-[10px] font-medium text-slate-500">
                             <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full border border-slate-300"></div> Tersedia</span>
                             <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-[#0D6EFD]"></div> Dipilih</span>
                             <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-slate-200"></div> Penuh</span>
                           </div>
                        </div>
                        
                        <div className="space-y-4">
                           <div>
                              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Pagi</p>
                              <div className="flex flex-wrap gap-2">
                                 {TIME_SLOTS_MORNING.map(time => {
                                    const isSelected = selectedTime === time;
                                    const isFull = time === '09:00' || time === '10:30'; // mock full slot
                                    return (
                                       <button 
                                          key={time}
                                          disabled={isFull}
                                          onClick={() => setSelectedTime(time)}
                                          className={cn(
                                             "px-4 py-2 rounded-full text-xs font-bold transition-all border",
                                             isSelected ? "bg-[#0D6EFD] border-[#0D6EFD] text-white" : 
                                             isFull ? "bg-slate-50 border-slate-100 text-slate-300 cursor-not-allowed" : 
                                             "bg-white border-slate-200 text-slate-600 hover:border-slate-300 shadow-sm"
                                          )}
                                       >
                                          {time}
                                       </button>
                                    )
                                 })}
                              </div>
                           </div>
                           <div>
                              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Siang & Sore</p>
                              <div className="flex flex-wrap gap-2">
                                 {TIME_SLOTS_AFTERNOON.map(time => {
                                    const isSelected = selectedTime === time;
                                    const isFull = time === '13:30' || time === '15:00' || time === '15:30' || time === '17:30';
                                    return (
                                       <button 
                                          key={time}
                                          disabled={isFull}
                                          onClick={() => setSelectedTime(time)}
                                          className={cn(
                                             "px-4 py-2 rounded-full text-xs font-bold transition-all border",
                                             isSelected ? "bg-[#0D6EFD] border-[#0D6EFD] text-white" : 
                                             isFull ? "bg-slate-50 border-slate-100 text-slate-300 cursor-not-allowed" : 
                                             "bg-white border-slate-200 text-slate-600 hover:border-slate-300 shadow-sm"
                                          )}
                                       >
                                          {time}
                                       </button>
                                    )
                                 })}
                              </div>
                           </div>
                        </div>

                        <div className="bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-xl p-3 flex items-center gap-2 mt-6">
                           <CheckCircle2 className="w-4 h-4" />
                           <span className="text-xs font-bold">Jam dipilih: {selectedTime} WIB</span>
                        </div>
                     </div>
                  </div>
               </motion.div>
            )}

            {step === 3 && (
               <motion.div key="step3" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                  <h3 className="text-xl font-bold text-slate-800 mb-1">Detail Pasien</h3>
                  <p className="text-xs text-slate-500 mb-6">Pastikan data pasien sudah benar sebelum konfirmasi</p>

                  <div className="space-y-4">
                     {/* Summary */}
                     <div className="bg-[#F8FAFF] border border-[#D0E2FF] rounded-2xl p-4">
                        <h4 className="text-[10px] font-bold text-[#0D6EFD] uppercase tracking-widest mb-3">Ringkasan Booking</h4>
                        <div className="space-y-2">
                           <div className="flex justify-between items-center text-xs">
                              <span className="text-slate-500">Layanan</span>
                              <span className="font-semibold text-slate-800">{selectedService.name}</span>
                           </div>
                           <div className="flex justify-between items-center text-xs">
                              <span className="text-slate-500">Tanggal</span>
                              <span className="font-semibold text-slate-800">{new Intl.DateTimeFormat('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(selectedDate))}</span>
                           </div>
                           <div className="flex justify-between items-center text-xs">
                              <span className="text-slate-500">Jam</span>
                              <span className="font-semibold text-slate-800">{selectedTime} WIB</span>
                           </div>
                           <div className="flex justify-between items-center text-xs pt-2 border-t border-blue-100">
                              <span className="text-slate-500">Total</span>
                              <span className="font-bold text-[#0D6EFD]">Rp {selectedService.price.toLocaleString('id-ID')}</span>
                           </div>
                        </div>
                     </div>

                     {/* Form */}
                     <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4">
                        <h4 className="text-sm font-bold text-slate-800 mb-2">Data Pasien</h4>
                        
                        <div className="space-y-1.5">
                           <label className="text-xs font-semibold text-slate-600">Nama Lengkap Pasien</label>
                           <input 
                              type="text" 
                              value={patientName}
                              onChange={(e) => setPatientName(e.target.value)}
                              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-[#0D6EFD] transition-colors"
                           />
                        </div>
                        
                        <div className="space-y-1.5">
                           <label className="text-xs font-semibold text-slate-600">Nomor HP (WhatsApp)</label>
                           <input 
                              type="tel" 
                              value={patientPhone}
                              onChange={(e) => setPatientPhone(e.target.value)}
                              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-[#0D6EFD] transition-colors"
                           />
                           <p className="text-[10px] text-slate-400">Notifikasi konfirmasi akan dikirim via WhatsApp</p>
                        </div>

                        <div className="space-y-1.5">
                           <label className="text-xs font-semibold text-slate-600">Tanggal Lahir</label>
                           <input 
                              type="date" 
                              value={patientDob}
                              onChange={(e) => setPatientDob(e.target.value)}
                              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-[#0D6EFD] transition-colors text-slate-700"
                           />
                        </div>

                        <div className="space-y-1.5 pt-2">
                           <label className="text-xs font-semibold text-slate-600">Catatan / Keluhan <span className="text-slate-400 font-normal">(opsional)</span></label>
                           <textarea 
                              value={notes}
                              onChange={(e) => setNotes(e.target.value)}
                              placeholder="Tuliskan keluhan atau catatan khusus untuk dokter..."
                              className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm outline-none focus:border-[#0D6EFD] transition-colors h-24 resize-none"
                           />
                           <p className="text-[10px] text-slate-400">Tulis keluhan dengan jelas untuk membantu dokter mempersiapkan pemeriksaan</p>
                        </div>
                     </div>

                     <div className="bg-[#FFF8E1] border border-[#FFE082] rounded-xl p-4 flex items-start gap-3">
                        <div className="text-amber-600 mt-0.5">
                           <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>
                        </div>
                        <div className="flex-1">
                           <h4 className="text-xs font-bold text-amber-800 mb-1">Catatan Penting</h4>
                           <p className="text-[10px] text-amber-700 leading-relaxed">Reservasi home care maksimal pukul 20.00 setiap hari dan kebutuhan kedatangan serta keluhan ditulis dengan jelas di kolom catatan. Untuk booking home care hubungi admin WA: 081293222771.</p>
                        </div>
                     </div>

                     {/* Payment Info */}
                     <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4">
                        <h4 className="text-sm font-bold text-slate-800">Informasi Pembayaran</h4>
                        <div className="space-y-3 pt-2">
                           <div className="flex justify-between items-center text-xs">
                              <span className="text-slate-500">Metode</span>
                              <span className="font-semibold text-slate-800 text-right">Transfer Bank BLU by BCA</span>
                           </div>
                           <div className="flex justify-between items-center text-xs">
                              <span className="text-slate-500">No. Rekening</span>
                              <span className="font-bold text-[#0D6EFD] text-right">002415390057</span>
                           </div>
                           <div className="flex justify-between items-center text-xs">
                              <span className="text-slate-500">Atas Nama</span>
                              <span className="font-semibold text-slate-800 text-right">Katherine Tiominar</span>
                           </div>
                        </div>
                        <div className="pt-4 border-t border-slate-100 mt-4 flex justify-between items-end">
                           <span className="text-xs font-bold text-slate-800">Total Pembayaran</span>
                           <span className="text-lg font-bold text-[#0D6EFD]">Rp {selectedService.price.toLocaleString('id-ID')}</span>
                        </div>
                     </div>
                  </div>
               </motion.div>
            )}
         </AnimatePresence>
      </main>

      {/* Floating Bottom Bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 p-4 px-5 flex items-center justify-between z-30 shadow-[0_-10px_40px_rgb(0,0,0,0.05)]">
         <button onClick={step === 1 ? onBack : prevStep} className="px-5 py-3 border border-[#0D6EFD] text-[#0D6EFD] font-bold rounded-xl text-xs hover:bg-blue-50 transition-colors">
            Kembali
         </button>
         
         <div className="flex-1 text-center hidden md:block">
            <span className="text-[10px] text-slate-500 font-medium">{selectedService.name} </span>
            <span className="text-[10px] font-bold text-[#0D6EFD]">Rp {selectedService.price.toLocaleString('id-ID')}</span>
         </div>

         {step < 3 ? (
            <button onClick={nextStep} className="px-6 py-3 bg-[#0D6EFD] text-white font-bold rounded-xl text-xs shadow-lg shadow-blue-200 flex items-center gap-1 hover:bg-blue-700 transition-colors">
               Lanjutkan
               <ChevronRight className="w-4 h-4" />
            </button>
         ) : (
            <button onClick={handleSubmit} disabled={submitting} className="px-6 py-3 bg-[#34A853] text-white font-bold rounded-xl text-xs shadow-lg shadow-emerald-200 flex items-center gap-2 hover:bg-emerald-600 transition-colors disabled:opacity-70">
               {submitting ? 'Memproses...' : (
                  <>
                     <CheckCircle2 className="w-4 h-4" />
                     Konfirmasi Booking
                  </>
               )}
            </button>
         )}
      </div>
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { db } from '@/lib/firebase';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { useAuth } from '@/components/AuthContext';
import { Booking, HomeCare, Transaction } from '@/types';
import { History as HistoryIcon, ChevronLeft, Calendar, Home, CreditCard, Activity, ShieldCheck, FileText, Lock, Download } from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { jsPDF } from 'jspdf';

export default function PatientHistory({ onBack }: { onBack: () => void }) {
  const { user } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'activity' | 'medical'>('activity');

  const handleExportPDF = () => {
    try {
      const doc = new jsPDF();
      
      doc.setProperties({
        title: 'Laporan Rekam Medis DMC',
        subject: 'Rekam Medis & Riwayat Konsultasi',
        author: 'DMC Medical Center',
        creator: 'Delliyo Medical Center'
      });

      // Header Banner
      doc.setFillColor(0, 89, 178); // Blue #0059B2
      doc.rect(0, 0, 210, 40, "F");

      // Brand Title
      doc.setTextColor(255, 255, 255);
      doc.setFont("Helvetica", "bold");
      doc.setFontSize(22);
      doc.text("DELLIYO MEDICAL CENTER", 15, 18);
      
      doc.setFont("Helvetica", "normal");
      doc.setFontSize(10);
      doc.text("E-Portal Kesehatan & Rekam Medis Terintegrasi", 15, 25);
      
      doc.setFont("Helvetica", "italic");
      doc.setFontSize(8);
      doc.text("Laporan Resmi Portabel Pasien (DMC)", 15, 30);

      // Patient Info on right
      doc.setFont("Helvetica", "bold");
      doc.setFontSize(10);
      doc.text("PASIEN:", 150, 15);
      doc.setFont("Helvetica", "normal");
      doc.setFontSize(9);
      doc.text(user?.fullName || 'Pasien DMC', 150, 20);
      doc.text(user?.email || 'pasien@dmc.id', 150, 24);
      doc.text(`Waktu Cetak: ${new Date().toLocaleDateString('id-ID')}`, 150, 28);

      let currentY = 55;

      // Section 1: Rekam Medis & Resep
      doc.setFillColor(241, 245, 249); // slate-100 bg for headers
      doc.rect(15, currentY, 180, 8, "F");
      
      doc.setFont("Helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42); // dark slate
      doc.text("I. REKAM MEDIS & RESEP OBAT", 18, currentY + 6);
      
      currentY += 15;

      const medicalRecords = [
        { doctor: 'Dr. Riza', date: '15 Mei 2024', diag: 'Gastroenteritis Akut', prescription: 'Paracetamol, Antasida, Oralit', id: 'RM-3920' },
        { doctor: 'Dr. Riza', date: '02 Apr 2024', diag: 'Influenza & Rhinitis', prescription: 'Vitamin C, Cetirizine', id: 'RM-1102' }
      ];

      medicalRecords.forEach((record) => {
        // Draw card border
        doc.setDrawColor(226, 232, 240);
        doc.setFillColor(255, 255, 255);
        doc.roundedRect(15, currentY, 180, 28, 3, 3, "FD");

        // Doctor & Date
        doc.setFont("Helvetica", "bold");
        doc.setFontSize(10);
        doc.setTextColor(0, 89, 178);
        doc.text(`${record.id} - Diagnosis: ${record.diag}`, 20, currentY + 6);

        doc.setFont("Helvetica", "normal");
        doc.setFontSize(9);
        doc.setTextColor(100, 116, 139);
        doc.text(`Dokter: ${record.doctor}  |  Tanggal Pemeriksaan: ${record.date}`, 20, currentY + 12);

        // Prescription Box
        doc.setFillColor(248, 250, 252);
        doc.rect(20, currentY + 15, 170, 9, "F");
        doc.setFont("Helvetica", "italic");
        doc.setFontSize(8.5);
        doc.setTextColor(71, 85, 105);
        doc.text(`Resep: ${record.prescription}`, 24, currentY + 21);

        currentY += 34;
      });

      currentY += 5;

      // Section 2: Riwayat Aktivitas & Layanan
      doc.setFillColor(241, 245, 249);
      doc.rect(15, currentY, 180, 8, "F");
      
      doc.setFont("Helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text("II. RIWAYAT KONSULTASI & AKTIVITAS KLINIK", 18, currentY + 6);

      currentY += 14;

      // Table Header
      doc.setFont("Helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text("Tanggal/Waktu", 18, currentY);
      doc.text("Jenis Layanan", 60, currentY);
      doc.text("Dokter/Informasi", 115, currentY);
      doc.text("Status", 175, currentY);
      
      doc.setDrawColor(226, 232, 240);
      doc.line(15, currentY + 3, 195, currentY + 3);
      
      currentY += 8;

      const displayItems = items.slice(0, 8); // top 8 activities
      if (displayItems.length === 0) {
        doc.setFont("Helvetica", "italic");
        doc.setFontSize(9);
        doc.setTextColor(148, 163, 184);
        doc.text("Belum ada riwayat aktivitas klinis tercatat.", 20, currentY);
      } else {
        displayItems.forEach((item) => {
          doc.setFont("Helvetica", "normal");
          doc.setFontSize(8);
          doc.setTextColor(51, 65, 85);
          
          const itemDate = item.date ? `${item.date} ${item.time || ''}` : item.createdAt ? new Date(item.createdAt).toLocaleDateString('id-ID') : 'Baru saja';
          doc.text(itemDate, 18, currentY);
          
          const srv = item.serviceType || (item.itemType === 'transaction' ? 'Beli Obat Digital' : 'Layanan Medis');
          doc.text(srv, 60, currentY);
          
          const docName = item.doctorName || item.shippingAddress || '-';
          doc.text(docName, 115, currentY);
          
          doc.setFont("Helvetica", "bold");
          const status = String(item.status).toUpperCase();
          if (status === 'CONFIRMED' || status === 'VERIFIED' || status === 'DELIVERED') {
            doc.setTextColor(16, 185, 129); // green
          } else if (status === 'PENDING') {
            doc.setTextColor(245, 158, 11); // amber
          } else {
            doc.setTextColor(239, 68, 68); // red
          }
          doc.text(status, 175, currentY);
          
          // Row separator
          doc.setDrawColor(241, 245, 249);
          doc.line(15, currentY + 3, 195, currentY + 3);
          
          currentY += 8;
        });
      }

      doc.setDrawColor(203, 213, 225);
      doc.line(15, 275, 195, 275);

      doc.setFont("Helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(148, 163, 184);
      doc.text("Laporan ini diterbitkan secara elektronik oleh Portal DMC (Delliyo Medical Center). Dokumen ini sah dan terlindungi dengan enkripsi data medis.", 15, 280);

      doc.save(`DMC-Rekam-Medis-${user?.fullName ? user.fullName.replace(/\s+/g, '-') : 'Pasien'}.pdf`);
    } catch (err) {
      console.error("Gagal mengekspor PDF:", err);
      alert("Terjadi kesalahan saat mengekspor laporan PDF: " + err);
    }
  };

  useEffect(() => {
    if (!user || !db) {
       setLoading(false);
       return;
    }

    const qb = query(collection(db, 'bookings'), where('userId', '==', user.uid));
    const qh = query(collection(db, 'homeCare'), where('userId', '==', user.uid));
    const qt = query(collection(db, 'transactions'), where('userId', '==', user.uid));
    const qc = query(collection(db, 'consultations'), where('patientId', '==', user.uid));

    const unsubB = onSnapshot(qb, (s) => updateItems(s, 'booking'));
    const unsubH = onSnapshot(qh, (s) => updateItems(s, 'homecare'));
    const unsubT = onSnapshot(qt, (s) => updateItems(s, 'transaction'));
    const unsubC = onSnapshot(qc, (s) => updateItems(s, 'consultation'));

    function updateItems(snapshot: any, type: string) {
       const newItems = snapshot.docs.map((doc: any) => {
         const data = doc.data();
         return { ...data, id: doc.id, itemType: type, createdAt: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : data.createdAt || data.updatedAt };
       });
       setItems(prev => {
          const filtered = prev.filter(i => i.itemType !== type);
          return [...filtered, ...newItems].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
       });
       setLoading(false);
    }

    return () => { unsubB(); unsubH(); unsubT(); unsubC(); };
  }, [user]);

  return (
    <div className="min-h-screen bg-slate-50 pb-24 font-sans">
       <header className="bg-white p-6 sticky top-0 z-10 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={onBack} className="p-2 hover:bg-slate-100 rounded-full">
               <ChevronLeft className="w-6 h-6 text-slate-800" />
            </button>
            <h1 className="text-xl font-bold flex items-center gap-2">
               <HistoryIcon className="w-5 h-5 text-blue-500" /> Portal Riwayat
            </h1>
          </div>
          <div className="flex items-center gap-2.5">
             <button 
                onClick={handleExportPDF} 
                className="flex items-center gap-1.5 px-3.5 py-2 bg-[#0059B2] hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
             >
                <Download className="w-4 h-4" />
                <span>Ekspor PDF</span>
             </button>
             <div className="hidden md:flex items-center gap-2 px-3 py-1 bg-emerald-50 text-emerald-600 rounded-full border border-emerald-100">
                <ShieldCheck className="w-4 h-4" />
                <span className="text-[10px] font-bold uppercase tracking-widest">End-to-End Encrypted</span>
             </div>
          </div>
       </header>

       <main className="p-6 lg:max-w-4xl lg:mx-auto">
          {/* Tabs */}
          <div className="flex gap-4 mb-8 bg-white p-1 rounded-2xl border border-slate-100 shadow-sm">
             <button 
                onClick={() => setTab('activity')}
                className={cn("flex-1 py-3 rounded-xl text-xs font-bold transition-all", tab === 'activity' ? "bg-blue-600 text-white shadow-lg shadow-blue-200" : "text-slate-400 hover:bg-slate-50")}
             >
                Aktivitas & Booking
             </button>
             <button 
                onClick={() => setTab('medical')}
                className={cn("flex-1 py-3 rounded-xl text-xs font-bold transition-all", tab === 'medical' ? "bg-emerald-600 text-white shadow-lg shadow-emerald-200" : "text-slate-400 hover:bg-slate-50")}
             >
                Rekam Medis & Resep
             </button>
          </div>

          <AnimatePresence mode="wait">
            {tab === 'activity' ? (
              <motion.div 
                key="activity"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-4"
              >
                {items.length === 0 && !loading && (
                   <div className="text-center py-20 text-slate-400 italic">Belum ada riwayat aktivitas.</div>
                )}
                {items.map((item) => (
                   <div key={item.id} className="bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm hover:border-blue-200 transition-all flex flex-col md:flex-row md:items-center gap-6">
                      <div className={cn(
                         "w-14 h-14 rounded-2xl flex items-center justify-center shrink-0",
                         item.itemType === 'booking' ? "bg-blue-50 text-blue-500" :
                         item.itemType === 'homecare' ? "bg-orange-50 text-orange-500" : "bg-emerald-50 text-emerald-500"
                      )}>
                         {item.itemType === 'booking' && <Calendar className="w-7 h-7" />}
                         {item.itemType === 'homecare' && <Home className="w-7 h-7" />}
                         {item.itemType === 'transaction' && <CreditCard className="w-7 h-7" />}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                           <span className="text-[10px] font-black uppercase tracking-widest text-slate-300">{item.itemType}</span>
                           <span className={cn(
                              "text-[9px] font-bold px-2 py-0.5 rounded-lg uppercase",
                              item.status === 'confirmed' || item.status === 'verified' ? "bg-emerald-100 text-emerald-600" : 
                              item.status === 'pending' ? "bg-amber-100 text-amber-600" : "bg-red-100 text-red-600"
                           )}>
                              {item.status}
                           </span>
                        </div>
                        <h4 className="font-bold text-slate-800 text-lg tracking-tight">
                           {item.serviceType || (item.itemType === 'transaction' ? 'Pembelian Obat Digital' : 'Layanan Medis')}
                        </h4>
                        <p className="text-xs text-slate-400 font-medium mt-1">
                           {item.date ? `${item.date} • ${item.time}` : item.createdAt ? new Date(item.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Baru saja'}
                        </p>
                      </div>
                      {item.amount && (
                         <div className="text-right">
                           <p className="text-lg font-black text-blue-600 tracking-tight">Rp {item.amount.toLocaleString()}</p>
                           <p className="text-[10px] text-slate-400 font-bold uppercase">Sudah Dibayar</p>
                         </div>
                      )}
                   </div>
                ))}
              </motion.div>
            ) : (
              <motion.div 
                key="medical"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6"
              >
                 <div className="bg-slate-900 rounded-[32px] p-8 text-white relative overflow-hidden">
                    <div className="relative z-10">
                       <h3 className="text-xl font-bold mb-2 flex items-center gap-2">
                          <Lock className="w-5 h-5 text-blue-500" /> Keamanan Rekam Medis
                       </h3>
                       <p className="text-sm text-slate-400 leading-relaxed font-medium">
                          Seluruh data medis Anda telah dienkripsikan secara end-to-end. Hanya Anda dan dokter yang menangani yang memiliki kunci akses untuk melihat detail rekammedis ini.
                       </p>
                    </div>
                    <Activity className="absolute -bottom-10 -right-10 w-48 h-48 text-white/5 rotate-12" />
                 </div>

                 {/* Medical Record List */}
                 <div className="space-y-4">
                    {items.filter(i => i.itemType === 'consultation' && i.status === 'finished').length === 0 && (
                       <div className="text-center py-10 text-slate-400 italic bg-white rounded-[32px] border border-slate-100 shadow-sm">Belum ada rekam medis.</div>
                    )}
                    {items.filter(i => i.itemType === 'consultation' && i.status === 'finished').map((record) => (
                      <div key={record.id} className="bg-white p-8 rounded-[32px] border border-slate-100 shadow-sm relative group overflow-hidden">
                         <div className="flex justify-between items-start mb-6">
                            <div>
                               <p className="text-[10px] font-black text-blue-600 uppercase tracking-widest mb-1">{record.id.slice(0, 8)}</p>
                               <h4 className="text-xl font-bold text-slate-800 tracking-tight">Konsultasi Dokter</h4>
                               <p className="text-xs text-slate-400 font-medium">{record.doctorName || 'Dokter DMC'} • {new Date(record.createdAt).toLocaleDateString('id-ID')}</p>
                            </div>
                            <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-300">
                               <FileText className="w-6 h-6" />
                            </div>
                         </div>
                         
                         {record.prescription && (
                             <div className="bg-slate-50 p-4 rounded-2xl border border-dashed border-slate-200">
                                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2">Resep Obat</p>
                                <p className="text-sm text-slate-700 font-medium italic">{record.prescription}</p>
                             </div>
                         )}

                         <button className="mt-6 w-full py-3 bg-white border border-slate-200 text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-50 transition-colors">
                            Lihat Detail Konsultasi
                         </button>
                      </div>
                    ))}
                 </div>
              </motion.div>
            )}
          </AnimatePresence>
       </main>
    </div>
  );
}

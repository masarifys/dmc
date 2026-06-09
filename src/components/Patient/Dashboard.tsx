import React, { useState } from 'react';
import { 
  Home, 
  Search, 
  Calendar, 
  MessageSquare, 
  Heart, 
  Pill, 
  User as UserIcon, 
  LogOut, 
  Activity,
  ChevronRight,
  Bell,
  Stethoscope,
  Scissors,
  Baby,
  Droplets,
  History,
  Tag,
  Star,
  Menu,
  CheckCircle2,
  Package,
  ClipboardList,
  Monitor,
  FlaskConical,
  Clock,
  X,
  CalendarCheck
} from 'lucide-react';
import { useAuth } from '@/components/AuthContext';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';
import { db } from '@/lib/firebase';
import { collection, addDoc } from 'firebase/firestore';

import PatientHistory from './History';
import CheckUpForm from './CheckUpForm';
import HomeCareForm from './HomeCareForm';
import Pharmacy from './Pharmacy';
import Consultation from './Consultation';
import AiScreening from './AiScreening';

export default function PatientDashboard() {
  const { user, logout } = useAuth();
  const [view, setView] = useState<'main' | 'checkup' | 'homecare' | 'pharmacy' | 'consultation' | 'history' | 'aiscreening'>('main');
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const [sosSending, setSosSending] = useState(false);
  const [sosSent, setSosSent] = useState(false);
  const [sosError, setSosError] = useState<string | null>(null);

  const handleTriggerSOS = () => {
    if (!db || !user) return;
    if (sosSending) return;
    
    if (!confirm("Ambil tindakan darurat? Ini akan mengirimkan lokasi GPS Anda saat ini langsung ke Admin Resepsionis DMC.")) {
       return;
    }

    setSosSending(true);
    setSosError(null);

    if (!navigator.geolocation) {
       setSosError("Geolocation tidak didukung oleh browser Anda.");
       setSosSending(false);
       return;
    }

    const geoOptions = {
       enableHighAccuracy: true,
       timeout: 10000,
       maximumAge: 0
    };

    navigator.geolocation.getCurrentPosition(
       async (position) => {
          try {
             await addDoc(collection(db, 'sos_alerts'), {
                patientId: user.uid,
                patientName: user.fullName || 'Pasien Darurat',
                patientPhone: user.phone || '081234567890',
                location: {
                   latitude: position.coords.latitude,
                   longitude: position.coords.longitude,
                   accuracy: position.coords.accuracy
                },
                status: 'active',
                timestamp: new Date().toISOString()
             });
             setSosSent(true);
             setSosSending(false);
             
             // Reset state after 10s
             setTimeout(() => {
                setSosSent(false);
             }, 10000);
          } catch (err) {
             console.error("Gagal mengirim data SOS ke Firestore:", err);
             setSosError("Gagal mengirim data darurat ke server.");
             setSosSending(false);
          }
       },
       (error) => {
          console.error("Geolocation Gagal:", error);
          let errMsg = "Tidak dapat mendeteksi lokasi Anda. Harap aktifkan izin lokasi di browser.";
          if (error.code === error.PERMISSION_DENIED) {
             errMsg = "Izin akses lokasi ditolak. Silakan berikan izin GPS.";
          } else if (error.code === error.POSITION_UNAVAILABLE) {
             errMsg = "Informasi lokasi GPS tidak tersedia saat ini.";
          } else if (error.code === error.TIMEOUT) {
             errMsg = "Waktu pelacakan lokasi habis (timeout).";
          }
          setSosError(errMsg);
          setSosSending(false);
       },
       geoOptions
    );
  };

  if (view === 'checkup') return <CheckUpForm onBack={() => setView('main')} />;
  if (view === 'homecare') return <HomeCareForm onBack={() => setView('main')} />;
  if (view === 'pharmacy') return <Pharmacy onBack={() => setView('main')} />;
  if (view === 'consultation') return <Consultation onBack={() => setView('main')} />;
  if (view === 'history') return <PatientHistory onBack={() => setView('main')} />;
  if (view === 'aiscreening') return <AiScreening onBack={() => setView('main')} />;
  
  const firstName = user?.fullName?.split(' ')[0] || 'Ahmad';
  const initial = firstName.charAt(0).toUpperCase();

  const currentDate = new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  return (
    <div className="min-h-screen bg-[#F8F9FB] pb-24 font-sans flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 bg-white border-r border-slate-200 flex-col sticky top-0 h-screen">
        <div className="p-6 flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-200">
            <Activity className="w-6 h-6" strokeWidth={3} />
          </div>
          <div className="font-bold text-xl tracking-tight text-blue-900 leading-none">
            DMC<br/>
            <span className="text-[10px] font-medium text-slate-400 uppercase tracking-widest">Medical Center</span>
          </div>
        </div>

        <nav className="flex-1 px-4 space-y-1 mt-4">
          <button onClick={() => setView('main')} className={cn("w-full flex items-center gap-3 px-3 py-2 rounded-lg font-medium transition-colors", view === 'main' ? "bg-blue-50 text-blue-700" : "text-slate-500 hover:bg-slate-50")}>
            <Home className="w-5 h-5" /> Beranda
          </button>
          <button onClick={() => setView('checkup')} className="w-full flex items-center gap-3 px-3 py-2 text-slate-500 hover:bg-slate-50 rounded-lg font-medium transition-colors">
            <ClipboardList className="w-5 h-5" /> Check Up
          </button>
          <button onClick={() => setView('consultation')} className="w-full flex items-center gap-3 px-3 py-2 text-slate-500 hover:bg-slate-50 rounded-lg font-medium transition-colors">
            <MessageSquare className="w-5 h-5" /> Konsultasi
          </button>
          <button onClick={() => setView('history')} className="w-full flex items-center gap-3 px-3 py-2 text-slate-500 hover:bg-slate-50 rounded-lg font-medium transition-colors">
            <Clock className="w-5 h-5" /> Riwayat
          </button>
          <button onClick={() => setView('pharmacy')} className="w-full flex items-center gap-3 px-3 py-2 text-slate-500 hover:bg-slate-50 rounded-lg font-medium transition-colors">
            <FlaskConical className="w-5 h-5" /> Beli Obat
          </button>
          <button onClick={() => setView('homecare')} className="w-full flex items-center gap-3 px-3 py-2 text-slate-500 hover:bg-slate-50 rounded-lg font-medium transition-colors">
            <Home className="w-5 h-5" /> Home Care
          </button>
        </nav>
        
        <div className="p-4 mt-auto border-t border-slate-100">
           <button onClick={logout} className="w-full flex items-center gap-3 px-3 py-2 text-red-500 hover:bg-red-50 rounded-lg font-bold transition-colors">
             <LogOut className="w-5 h-5" /> Keluar
           </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col max-w-2xl mx-auto w-full">
        {/* Mobile Header */}
        <header className="bg-white px-5 py-4 flex justify-between items-center sticky top-0 z-20 shadow-sm lg:hidden relative">
          <button className="text-slate-500">
            <Menu className="w-6 h-6" />
          </button>
          <div className="flex items-center gap-2 absolute left-1/2 -translate-x-1/2">
             <Activity className="w-5 h-5 text-emerald-500" />
             <h2 className="font-bold text-lg text-blue-700">DMC</h2>
          </div>
          <div className="flex items-center gap-3">
             <button onClick={() => setView('history')} className="relative text-slate-500">
               <Bell className="w-6 h-6" />
               <div className="absolute -top-1 -right-1 w-4 h-4 bg-red-600 rounded-full border-2 border-white text-[9px] font-bold text-white flex items-center justify-center">3</div>
             </button>
             <div className="relative">
               <button onClick={() => setShowProfileMenu(!showProfileMenu)} className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold cursor-pointer">
                 {initial}H
               </button>
               {showProfileMenu && (
                 <div className="absolute right-0 top-full mt-2 w-48 bg-white rounded-xl shadow-xl border border-slate-100 py-2 z-50">
                    <div className="px-4 py-2 border-b border-slate-100 mb-1">
                       <p className="text-sm font-bold text-slate-800 truncate">{user?.fullName}</p>
                       <p className="text-[10px] text-slate-500 truncate">{user?.email}</p>
                    </div>
                    <button onClick={logout} className="w-full text-left px-4 py-2 text-sm text-red-600 font-bold hover:bg-slate-50 flex items-center gap-2">
                       <LogOut className="w-4 h-4" /> Keluar
                    </button>
                 </div>
               )}
             </div>
          </div>
        </header>

        {/* Content Area */}
        <main className="flex-1 p-5 space-y-6 lg:p-10 mb-8">
          
          {/* Greeting */}
          <div className="space-y-1">
             <p className="text-xs text-slate-500 font-medium tracking-wide capitalize">{currentDate}</p>
             <h2 className="text-2xl font-extrabold text-slate-800 tracking-tight">Selamat datang, {firstName}! 👋</h2>
             <p className="text-sm text-slate-500 font-medium">Ada yang bisa DMC bantu hari ini?</p>
          </div>

          {/* EMERGENCY SOS BANNER */}
          <div className="bg-red-50 border border-red-200 rounded-3xl p-5 shadow-sm overflow-hidden relative">
             {/* Pulsing Backlight */}
             <div className="absolute right-0 top-0 w-24 h-24 bg-red-400 rounded-full blur-3xl opacity-20 animate-pulse"></div>
             
             <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 relative z-10">
                <div className="flex items-start gap-3.5">
                   <div className="w-12 h-12 bg-red-600 text-white rounded-2xl flex items-center justify-center font-extrabold text-2xl animate-bounce shadow-md">
                      🆘
                   </div>
                   <div>
                      <h3 className="font-extrabold text-[#991B1B] text-sm uppercase tracking-tight flex items-center gap-1.5 leading-none">
                         Butuh Bantuan Darurat Medis?
                         <span className="w-2.5 h-2.5 bg-red-600 rounded-full animate-ping"></span>
                      </h3>
                      <p className="text-[11px] text-red-700 leading-relaxed font-semibold mt-1.5 max-w-sm">
                         Tekan tombol di sebelah kanan untuk mengirim koordinat GPS dan nomor telepon Anda ke tim resepsionis klinik DMC secara instan.
                      </p>
                   </div>
                </div>

                <div className="w-full md:w-auto flex-shrink-0">
                   {sosSent ? (
                      <button className="w-full bg-[#16A34A] text-white font-extrabold text-xs px-5 py-3 rounded-2xl flex items-center justify-center gap-1.5 shadow-md shadow-green-100 transition-all">
                         <CheckCircle2 className="w-4 h-4" />
                         SOS TERKIRIM
                      </button>
                   ) : (
                      <button
                         onClick={handleTriggerSOS}
                         disabled={sosSending}
                         className="w-full bg-red-600 hover:bg-red-700 active:scale-95 text-white font-extrabold text-xs px-6 py-3 rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-red-200 transition-all cursor-pointer"
                      >
                         {sosSending ? (
                            <>
                               <span className="w-3.5 h-3.5 border-2 border-white/50 border-t-white rounded-full animate-spin"></span>
                               MELACAK LOKASI...
                            </>
                         ) : (
                            <>
                               AMBIL TINDAKAN Darurat
                            </>
                         )}
                      </button>
                   )}
                </div>
             </div>

             {/* Error Callout */}
             {sosError && (
                <div className="mt-3 text-[10px] bg-red-100 text-red-800 font-semibold px-3 py-1.5 rounded-lg border border-red-200 flex items-center gap-1.5 animate-fadeIn">
                   <span>⚠️ info:</span> {sosError}
                </div>
             )}
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 gap-3">
             <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-100 flex items-start gap-3">
                <div className="p-2 bg-orange-50 text-orange-500 rounded-xl flex-shrink-0">
                  <CalendarCheck className="w-5 h-5" />
                </div>
                <div>
                   <h3 className="font-bold text-lg leading-tight text-slate-800">2</h3>
                   <p className="text-xs font-bold text-slate-700 leading-tight">Booking Aktif</p>
                   <p className="text-[10px] text-slate-400 mt-1 whitespace-nowrap overflow-hidden text-ellipsis w-16">Menunggu k...</p>
                </div>
             </div>
             
             <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-100 flex items-start gap-3">
                <div className="p-2 bg-emerald-50 text-emerald-500 rounded-xl flex-shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                   <h3 className="font-bold text-lg leading-tight text-slate-800">5</h3>
                   <p className="text-xs font-bold text-slate-700 leading-tight">Selesai Bulan Ini</p>
                   <p className="text-[10px] text-slate-400 mt-1 whitespace-nowrap overflow-hidden text-ellipsis w-16">Kunjungan l...</p>
                </div>
             </div>

             <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-100 flex items-start gap-3">
                <div className="p-2 bg-blue-50 text-blue-500 rounded-xl flex-shrink-0">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                   <h3 className="font-bold text-lg leading-tight text-slate-800">1</h3>
                   <p className="text-xs font-bold text-slate-700 leading-tight">Konsultasi</p>
                   <p className="text-[10px] text-slate-400 mt-1 whitespace-nowrap overflow-hidden text-ellipsis w-16">Belum terjaw...</p>
                </div>
             </div>

             <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-100 flex items-start gap-3">
                <div className="p-2 bg-blue-50 text-blue-500 rounded-xl flex-shrink-0">
                  <Package className="w-5 h-5" />
                </div>
                <div>
                   <h3 className="font-bold text-lg leading-tight text-slate-800">1</h3>
                   <p className="text-xs font-bold text-slate-700 leading-tight">Pesanan Obat</p>
                   <p className="text-[10px] text-slate-400 mt-1 whitespace-nowrap overflow-hidden text-ellipsis w-16">Dalam proses</p>
                </div>
             </div>
          </div>

          {/* Services Grid */}
          <div className="space-y-4">
            <h3 className="font-bold text-slate-800 text-base">Layanan Kami</h3>
            <div className="grid grid-cols-3 gap-3 gap-y-4">
               <button onClick={() => setView('checkup')} className="bg-white rounded-[28px] p-5 shadow-sm border border-slate-100 flex flex-col items-center gap-3 hover:border-blue-200 transition-colors">
                  <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center text-white">
                     <ClipboardList className="w-6 h-6" />
                  </div>
                  <span className="text-xs font-bold text-slate-700 text-center">Check Up</span>
               </button>
               
               <button onClick={() => setView('consultation')} className="bg-white rounded-[28px] p-5 shadow-sm border border-slate-100 flex flex-col items-center gap-3 hover:border-blue-200 transition-colors">
                  <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center text-white">
                     <MessageSquare className="w-6 h-6" />
                  </div>
                  <span className="text-xs font-bold text-slate-700 text-center">Konsultasi</span>
               </button>

               <button onClick={() => setView('aiscreening')} className="bg-white rounded-[28px] p-5 shadow-sm border border-slate-100 flex flex-col items-center gap-3 hover:border-blue-200 transition-colors">
                  <div className="w-12 h-12 bg-[#8C52FF] rounded-full flex items-center justify-center text-white">
                     <Monitor className="w-6 h-6" />
                  </div>
                  <span className="text-xs font-bold text-slate-700 text-center">AI Screening</span>
               </button>

               <button onClick={() => setView('pharmacy')} className="bg-white rounded-[28px] p-5 shadow-sm border border-slate-100 flex flex-col items-center gap-3 hover:border-blue-200 transition-colors">
                  <div className="w-12 h-12 bg-emerald-600 rounded-full flex items-center justify-center text-white">
                     <FlaskConical className="w-6 h-6" />
                  </div>
                  <span className="text-xs font-bold text-slate-700 text-center">Beli Obat</span>
               </button>

               <button onClick={() => setView('history')} className="bg-white rounded-[28px] p-5 shadow-sm border border-slate-100 flex flex-col items-center gap-3 hover:border-blue-200 transition-colors">
                  <div className="w-12 h-12 bg-orange-500 rounded-full flex items-center justify-center text-white">
                     <Clock className="w-6 h-6" />
                  </div>
                  <span className="text-xs font-bold text-slate-700 text-center">Riwayat</span>
               </button>

               <button onClick={() => setView('homecare')} className="bg-white rounded-[28px] p-5 shadow-sm border border-slate-100 flex flex-col items-center gap-3 hover:border-blue-200 transition-colors">
                  <div className="w-12 h-12 bg-teal-600 rounded-full flex items-center justify-center text-white">
                     <Home className="w-6 h-6" />
                  </div>
                  <span className="text-xs font-bold text-slate-700 text-center">Home Care</span>
               </button>
            </div>
          </div>

          {/* Promo Banner */}
          <div className="relative bg-gradient-to-br from-[#0D6EFD] to-[#20C997] rounded-3xl p-6 text-white shadow-md overflow-hidden">
             <div className="flex justify-between items-start mb-3 relative z-10">
                <button className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center backdrop-blur-sm">
                   <Heart className="w-5 h-5 text-white" />
                </button>
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 bg-[#FFB800] text-slate-800 text-[10px] font-extrabold uppercase rounded-full tracking-wide shadow-sm">
                    PROMO SPESIAL
                  </span>
                  <button className="text-white/70 hover:text-white">
                    <X className="w-4 h-4" />
                  </button>
                </div>
             </div>
             
             <div className="relative z-10 pr-4">
               <p className="text-xs font-medium opacity-90 mb-1">Berlaku s.d. 16 Agustus 2026</p>
               <h3 className="text-lg font-bold leading-tight mb-2">Paket MCU Hemat — Cek Kesehatan Lengkap!</h3>
               <p className="text-[11px] font-medium opacity-90 leading-relaxed mb-4">
                 3 bulan pertama dapatkan diskon 30% untuk kunjungan offline & home care. Termasuk pemeriksaan darah, tekanan darah, dan konsultasi dokter umum.
               </p>
               <div className="flex items-center gap-2 font-bold mb-4">
                  <span className="text-xs opacity-70 line-through">Rp 350.000</span>
                  <span className="text-lg">Rp 245.000</span>
               </div>
               <button onClick={() => setView('checkup')} className="bg-white text-blue-600 px-5 py-2.5 rounded-full text-xs font-bold shadow-sm hover:bg-slate-50 transition-colors cursor-pointer">
                 Pesan Sekarang
               </button>
             </div>
          </div>

          {/* Recent History */}
          <div className="space-y-4">
             <div className="flex justify-between items-center">
                <h3 className="font-bold text-slate-800 text-base">Riwayat Booking</h3>
                <button onClick={() => setView('history')} className="text-xs font-semibold text-blue-600">Lihat Semua</button>
             </div>
             <div className="space-y-3">
                {/* List Item 1 */}
                <div className="bg-white p-4 rounded-3xl border border-slate-100 shadow-[0_2px_8px_rgb(0,0,0,0.02)] flex gap-4 items-start relative">
                   <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <ClipboardList className="w-5 h-5" />
                   </div>
                   <div className="flex-1">
                      <h4 className="font-bold text-sm text-slate-800 mb-0.5">Check Up Umum</h4>
                      <p className="text-xs text-slate-500 font-medium mb-2">Dr. Riza, Sp.PD</p>
                      <div className="flex items-center gap-3 text-[10px] text-slate-500 font-medium">
                         <span className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> Senin, 19 Mei 2026</span>
                         <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> 09:00 WIB</span>
                      </div>
                   </div>
                   <span className="text-[10px] font-bold text-emerald-600 absolute right-4 top-4">Terkonfirmasi</span>
                </div>

                {/* List Item 2 */}
                <div className="bg-white p-4 rounded-3xl border border-slate-100 shadow-[0_2px_8px_rgb(0,0,0,0.02)] flex gap-4 items-start relative">
                   <div className="w-10 h-10 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Home className="w-5 h-5" />
                   </div>
                   <div className="flex-1">
                      <h4 className="font-bold text-sm text-slate-800 mb-0.5">Home Care</h4>
                      <p className="text-xs text-slate-500 font-medium mb-2">Dr. Sari Dewi</p>
                      <div className="flex items-center gap-3 text-[10px] text-slate-500 font-medium">
                         <span className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> Rabu, 21 Mei 2026</span>
                         <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> 14:00 WIB</span>
                      </div>
                   </div>
                   <div className="absolute right-4 top-4 flex flex-col items-end gap-1">
                     <span className="px-2 py-1 bg-amber-50 text-amber-600 rounded-md text-[9px] font-bold">Menunggu Konfirmasi</span>
                     <span className="text-[9px] text-slate-400 font-medium">Menunggu admin</span>
                   </div>
                </div>

                {/* List Item 3 */}
                <div className="bg-white p-4 rounded-3xl border border-slate-100 shadow-[0_2px_8px_rgb(0,0,0,0.02)] flex gap-4 items-start relative">
                   <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <ClipboardList className="w-5 h-5" />
                   </div>
                   <div className="flex-1">
                      <h4 className="font-bold text-sm text-slate-800 mb-0.5">Laboratorium</h4>
                      <p className="text-xs text-slate-500 font-medium mb-2">Dr. Budi Santoso</p>
                      <div className="flex items-center gap-3 text-[10px] text-slate-500 font-medium">
                         <span className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> Jumat, 09 Mei 2026</span>
                         <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> 08:30 WIB</span>
                      </div>
                   </div>
                   <span className="text-[10px] font-bold text-blue-600 absolute right-4 top-4">Selesai</span>
                </div>

                {/* List Item 4 */}
                <div className="bg-white p-4 rounded-3xl border border-slate-100 shadow-[0_2px_8px_rgb(0,0,0,0.02)] flex gap-4 items-start relative">
                   <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <MessageSquare className="w-5 h-5" />
                   </div>
                   <div className="flex-1">
                      <h4 className="font-bold text-sm text-slate-800 mb-0.5">Konsultasi Online</h4>
                      <p className="text-xs text-slate-500 font-medium mb-2">Dr. Riza, Sp.PD</p>
                      <div className="flex items-center gap-3 text-[10px] text-slate-500 font-medium">
                         <span className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> Kamis, 08 Mei 2026</span>
                         <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> 16:00 WIB</span>
                      </div>
                   </div>
                   <span className="text-[10px] font-bold text-red-500 absolute right-4 top-4">Dibatalkan</span>
                </div>

                {/* List Item 5 */}
                <div className="bg-white p-4 rounded-3xl border border-slate-100 shadow-[0_2px_8px_rgb(0,0,0,0.02)] flex gap-4 items-start relative">
                   <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <ClipboardList className="w-5 h-5" />
                   </div>
                   <div className="flex-1">
                      <h4 className="font-bold text-sm text-slate-800 mb-0.5">Infus Vitamin</h4>
                      <p className="text-xs text-slate-500 font-medium mb-2">Dr. Sari Dewi</p>
                      <div className="flex items-center gap-3 text-[10px] text-slate-500 font-medium">
                         <span className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> Selasa, 06 Mei 2026</span>
                         <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> 10:00 WIB</span>
                      </div>
                   </div>
                   <span className="text-[10px] font-bold text-blue-600 absolute right-4 top-4">Selesai</span>
                </div>
             </div>
          </div>
        </main>
        
        {/* Mobile Bottom Nav */}
        <nav className="lg:hidden fixed bottom-6 left-6 right-6 bg-white border-none px-6 py-4 flex justify-between items-center z-40 rounded-[32px] shadow-[0_10px_40px_rgb(0,0,0,0.08)]">
          <button onClick={() => setView('main')} className={cn("flex flex-col items-center gap-1", view === 'main' ? "text-blue-600" : "text-slate-400")}>
            <Home className="w-6 h-6" />
            <span className="text-[10px] font-semibold">Beranda</span>
          </button>
          <button onClick={() => setView('checkup')} className={cn("flex flex-col items-center gap-1", view === 'checkup' ? "text-blue-600" : "text-slate-400")}>
            <ClipboardList className="w-6 h-6" />
            <span className="text-[10px] font-semibold">Check Up</span>
          </button>
          <button onClick={() => setView('consultation')} className={cn("flex flex-col items-center gap-1", view === 'consultation' ? "text-blue-600" : "text-slate-400")}>
            <MessageSquare className="w-6 h-6" />
            <span className="text-[10px] font-semibold">Konsultasi</span>
          </button>
          <button onClick={() => setView('history')} className={cn("flex flex-col items-center gap-1", view === 'history' ? "text-blue-600" : "text-slate-400")}>
            <Clock className="w-6 h-6" />
            <span className="text-[10px] font-semibold">Riwayat</span>
          </button>
          <button onClick={() => setView('pharmacy')} className={cn("flex flex-col items-center gap-1", view === 'pharmacy' ? "text-blue-600" : "text-slate-400")}>
            <FlaskConical className="w-6 h-6" />
            <span className="text-[10px] font-semibold">Obat</span>
          </button>
        </nav>
      </div>
    </div>
  );
}


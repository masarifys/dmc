import React, { useState, useEffect, useRef } from 'react';
import { 
  Users, 
  Calendar, 
  MessageSquare, 
  Clock, 
  LogOut, 
  CheckCircle,
  XCircle,
  User as UserIcon,
  Activity,
  UserPlus,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash
} from 'lucide-react';
import { useAuth } from '@/components/AuthContext';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { db, handleFirestoreError, OperationType } from '@/lib/firebase';
import { collection, query, where, onSnapshot, updateDoc, doc, setDoc, serverTimestamp, addDoc } from 'firebase/firestore';
import { Booking, HomeCare, Consultation } from '@/types';
import VideoRoom from '@/components/Shared/VideoRoom';
import { Video, Phone, Send } from 'lucide-react';

export default function DoctorDashboard() {
  const { user, logout } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [homeCares, setHomeCares] = useState<HomeCare[]>([]);
  const [activeConsultation, setActiveConsultation] = useState<any>(null);
  const [waitingConsultations, setWaitingConsultations] = useState<any[]>([]);
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [showVideo, setShowVideo] = useState(false);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'dash' | 'consult' | 'schedule'>('dash');

  // Notification state
  const [toast, setToast] = useState<{ title: string; message: string } | null>(null);
  const initialLoadRef = useRef(true);

  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const currentDateFormatted = new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const [scheduleText, setScheduleText] = useState('');
  const [isAvailable, setIsAvailable] = useState(true);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  // Advanced Calendar-based Schedule state
  const currentJsDate = new Date();
  const initDateStr = `${currentJsDate.getFullYear()}-${String(currentJsDate.getMonth() + 1).padStart(2, '0')}-${String(currentJsDate.getDate()).padStart(2, '0')}`;
  
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(initDateStr);
  const [calendarYear, setCalendarYear] = useState(currentJsDate.getFullYear());
  const [calendarMonth, setCalendarMonth] = useState(currentJsDate.getMonth());
  const [routineDays, setRoutineDays] = useState<string[]>(['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat']);
  const [routineStart, setRoutineStart] = useState('08:00');
  const [routineEnd, setRoutineEnd] = useState('15:00');

  useEffect(() => {
    if (user?.schedule) {
      let daysPart = '';
      let timePart = '';
      if (user.schedule.includes('|')) {
         const parts = user.schedule.split('|');
         daysPart = parts[0];
         timePart = parts[1];
      } else {
         daysPart = user.schedule;
      }

      const detectedDays: string[] = [];
      const DAYS_OF_WEEK = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
      DAYS_OF_WEEK.forEach(d => {
         if (daysPart.toLowerCase().includes(d.toLowerCase())) {
            detectedDays.push(d);
         }
      });
      if (detectedDays.length > 0) {
         setRoutineDays(detectedDays);
      }

      const timeMatch = (timePart || daysPart).match(/(\d{2}:\d{2})\s*-\s*(\d{2}:\d{2})/);
      if (timeMatch) {
         setRoutineStart(timeMatch[1]);
         setRoutineEnd(timeMatch[2]);
      }
    }
  }, [user?.schedule]);

  useEffect(() => {
    if (!user || !db) {
       setLoading(false);
       return;
    }

    setScheduleText(user.schedule || '');
    setIsAvailable(user.available !== false);

    // Fetch bookings for this doctor
    const qb = query(collection(db, 'bookings'), where('doctorId', '==', user.uid));
    const unsubscribeB = onSnapshot(qb, (snapshot) => {
      setBookings(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Booking)));
      
      if (!initialLoadRef.current) {
         snapshot.docChanges().forEach((change) => {
            if (change.type === 'added') {
               const data = change.doc.data();
               if (data.status === 'pending') {
                  setToast({ title: 'Booking Baru!', message: `Pasien ${data.patientName} baru saja membuat janji temu.` });
                  setTimeout(() => setToast(null), 5000);
               }
            }
         });
      }
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'bookings');
    });

    const qh = query(collection(db, 'homeCare'), where('status', '==', 'pending'));
    const unsubscribeH = onSnapshot(qh, (snapshot) => {
       setHomeCares(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as HomeCare)));
       
       if (!initialLoadRef.current) {
         snapshot.docChanges().forEach((change) => {
            if (change.type === 'added') {
                setToast({ title: 'Permintaan Home Care!', message: 'Ada permintaan layanan Home Care baru masuk.' });
                setTimeout(() => setToast(null), 5000);
            }
         });
       }
    }, (err) => {
       handleFirestoreError(err, OperationType.LIST, 'homeCare');
    });

    // Waiting consultations (any active wait state)
    const qcWaiting = query(collection(db, 'consultations'), where('status', '==', 'waiting'));
    const unsubCW = onSnapshot(qcWaiting, (snap) => {
       setWaitingConsultations(snap.docs.map(d => ({ id: d.id, ...d.data() })));
       
       if (!initialLoadRef.current) {
         snap.docChanges().forEach((change) => {
            if (change.type === 'added') {
                const data = change.doc.data();
                setToast({ title: 'Live Chat Baru!', message: `Pasien ${data.patientName} membutuhkan dokter sekarang.` });
                setTimeout(() => setToast(null), 5000);
            }
         });
       }
    }, (err) => {
       handleFirestoreError(err, OperationType.LIST, 'consultations');
    });

    // My active consultation
    const qcActive = query(collection(db, 'consultations'), where('status', '==', 'active'), where('doctorId', '==', user.uid));
    const unsubCA = onSnapshot(qcActive, (snap) => {
       const docs = snap.docs;
       if (docs.length > 0) setActiveConsultation({ id: docs[0].id, ...docs[0].data() });
       else setActiveConsultation(null);
    }, (err) => {
       handleFirestoreError(err, OperationType.LIST, 'consultations');
    });

    setTimeout(() => { initialLoadRef.current = false; }, 2000);

    setLoading(false);
    return () => {
      unsubscribeB();
      unsubscribeH();
      unsubCW();
      unsubCA();
    };
  }, [user]);

  // Listen messages if active consultation
  useEffect(() => {
     if (!db || !activeConsultation) return;
     const qm = query(collection(db, 'consultations', activeConsultation.id, 'messages'), where('timestamp', '!=', null));
     const unsubM = onSnapshot(qm, (snap) => {
        const msgs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        msgs.sort((a: any, b: any) => a.timestamp?.seconds - b.timestamp?.seconds);
        setChatMessages(msgs);
        setTimeout(() => chatScrollRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
     }, (err) => {
        handleFirestoreError(err, OperationType.LIST, `consultations/${activeConsultation.id}/messages`);
     });
     return () => unsubM();
  }, [activeConsultation?.id]);

  const startVideoCall = async () => {
    if (!user || !db || !activeConsultation) return;
    await updateDoc(doc(db, 'consultations', activeConsultation.id), {
      videoRoomId: `DMC_VIDEO_${activeConsultation.id}_${Date.now()}`,
      updatedAt: serverTimestamp()
    });
    setShowVideo(true);
  };

  const joinConsultation = async (consultId: string) => {
      if (!user || !db) return;
      await updateDoc(doc(db, 'consultations', consultId), {
         status: 'active',
         doctorId: user.uid,
         doctorName: user.fullName,
         updatedAt: serverTimestamp()
      });
      setView('consult');
  };

  const finishConsultation = async () => {
      if (!user || !db || !activeConsultation) return;
      
      const isProvidePrescription = window.confirm("Apakah Anda ingin memberikan resep obat untuk sesi ini?");
      let prescriptionText = '';
      if (isProvidePrescription) {
         prescriptionText = window.prompt("Masukkan resep obat:") || '';
      }

      await updateDoc(doc(db, 'consultations', activeConsultation.id), {
         status: 'finished',
         prescription: prescriptionText || null, // Saves the prescription so Admin & History can parse it
         updatedAt: serverTimestamp()
      });
      setActiveConsultation(null);
      setChatMessages([]);
  };

  const sendChatMessage = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!chatInput.trim() || !user || !db || !activeConsultation) return;
      const text = chatInput;
      setChatInput('');
      await addDoc(collection(db, 'consultations', activeConsultation.id, 'messages'), {
         senderId: user.uid,
         senderName: user.fullName,
         text,
         type: 'text',
         timestamp: serverTimestamp()
      });
      await updateDoc(doc(db, 'consultations', activeConsultation.id), { updatedAt: serverTimestamp() });
  };

  const updateStatus = async (coll: string, id: string, status: string) => {
    if (!db) return;
    try {
      await updateDoc(doc(db, coll, id), { status });
    } catch (err) {
      console.error(err);
      handleFirestoreError(err, OperationType.UPDATE, `${coll}/${id}`);
    }
  };

  const saveSettings = async (customSchedule?: string) => {
      if (!db || !user) return;
      const finalSchedule = customSchedule || `${routineDays.join(', ')} | ${routineStart} - ${routineEnd}`;
      try {
        await updateDoc(doc(db, 'users', user.uid), {
           schedule: finalSchedule,
           available: isAvailable
        });
        setScheduleText(finalSchedule);
        alert('Jadwal berhasil diperbarui!');
      } catch (err) {
        console.error(err);
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col pb-24 md:pb-0 md:flex-row">
      <AnimatePresence>
         {toast && (
            <motion.div 
               initial={{ opacity: 0, y: -20 }}
               animate={{ opacity: 1, y: 0 }}
               exit={{ opacity: 0, scale: 0.9 }}
               className="fixed top-6 right-6 bg-white border border-slate-200 shadow-xl rounded-2xl p-4 z-50 flex items-start gap-4 min-w-[300px]"
            >
               <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 flex-shrink-0">
                  <Activity className="w-5 h-5" />
               </div>
               <div>
                  <h4 className="font-bold text-slate-800">{toast.title}</h4>
                  <p className="text-sm text-slate-500 mt-1">{toast.message}</p>
               </div>
               <button onClick={() => setToast(null)} className="ml-auto text-slate-400 hover:text-red-500">
                  <XCircle className="w-5 h-5" />
               </button>
            </motion.div>
         )}
      </AnimatePresence>
      {/* Sidebar for Desktop */}
      <aside className="hidden md:flex w-64 bg-[#0059B2] text-white flex-col p-6 h-screen sticky top-0">
        <div className="flex items-center gap-3 mb-10">
          <Activity className="w-8 h-8" />
          <h2 className="text-2xl font-bold">DMC Dokter</h2>
        </div>
        <nav className="space-y-2 flex-1 mt-4">
          <button onClick={() => setView('dash')} className={cn("flex items-center justify-start gap-4 w-full px-4 py-3.5 rounded-2xl font-bold transition-all text-sm", view === 'dash' ? "bg-white text-[#0059B2]" : "text-blue-100 hover:bg-white/10 hover:text-white", "whitespace-nowrap")}>
            <Calendar className={cn("w-5 h-5 flex-shrink-0", view === 'dash' ? "text-[#0059B2]" : "text-blue-300")} /> Dashboard
          </button>
          <button onClick={() => setView('consult')} className={cn("flex items-center justify-start gap-4 w-full px-4 py-3.5 rounded-2xl font-bold transition-all text-sm", view === 'consult' ? "bg-white text-[#0059B2]" : "text-blue-100 hover:bg-white/10 hover:text-white", "whitespace-nowrap")}>
            <MessageSquare className={cn("w-5 h-5 flex-shrink-0", view === 'consult' ? "text-[#0059B2]" : "text-blue-300")} /> Konsultasi
            {waitingConsultations.length > 0 && <span className="ml-auto bg-amber-500 text-white text-[10px] px-2 py-0.5 rounded-full flex-shrink-0">{waitingConsultations.length}</span>}
          </button>
          <button onClick={() => setView('schedule')} className={cn("flex items-center justify-start gap-4 w-full px-4 py-3.5 rounded-2xl font-bold transition-all text-sm", view === 'schedule' ? "bg-white text-[#0059B2]" : "text-blue-100 hover:bg-white/10 hover:text-white", "whitespace-nowrap")}>
            <Clock className={cn("w-5 h-5 flex-shrink-0", view === 'schedule' ? "text-[#0059B2]" : "text-blue-300")} /> Jadwal Piket
          </button>
        </nav>
        <button onClick={logout} className="flex items-center gap-3 w-full p-3 text-red-300 hover:text-red-400 transition-colors mt-auto">
          <LogOut className="w-5 h-5" /> Logout
        </button>
      </aside>

      {/* Mobile nav quick links could go here if needed */}

      {showVideo && (
        <VideoRoom 
          roomName={activeConsultation?.videoRoomId || 'DMC_Room'}
          userName={`Dr. ${user?.fullName || 'Riza'}`}
          onClose={() => setShowVideo(false)}
        />
      )}

      {/* Main Content */}
      <main className="flex-1 p-6 md:p-10">
        <header className="flex justify-between items-center mb-10">
           <div>
             <h1 className="text-3xl font-bold text-slate-800">
                {view === 'dash' ? 'Panel Dokter' : view === 'consult' ? 'Sesi Konsultasi' : 'Pengaturan Jadwal'}
             </h1>
             <p className="text-slate-500 capitalize">{currentDateFormatted} — Halo, Dr. {user?.fullName || 'Dokter DMC'}</p>
           </div>
           
           <div className="relative">
             <button onClick={() => setShowProfileMenu(!showProfileMenu)} className="w-10 h-10 rounded-full bg-[#0059B2] flex items-center justify-center text-white font-bold cursor-pointer shadow-sm">
                {(user?.fullName || 'D')[0].toUpperCase()}
             </button>
             {showProfileMenu && (
               <div className="absolute right-0 top-full mt-2 w-48 bg-white rounded-xl shadow-xl border border-slate-100 py-2 z-50">
                  <div className="px-4 py-2 border-b border-slate-100 mb-1">
                     <p className="text-sm font-bold text-slate-800 truncate">{user?.fullName}</p>
                     <p className="text-[10px] text-slate-500 truncate">{user?.email}</p>
                  </div>
                  <button onClick={logout} className="w-full text-left px-4 py-2 text-sm text-red-600 font-bold hover:bg-slate-50 flex items-center gap-2 transition-colors">
                     <LogOut className="w-4 h-4" /> Keluar
                  </button>
               </div>
             )}
           </div>
        </header>

        {view === 'dash' && (
          <>
            {/* Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
               <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
                 <p className="text-slate-400 text-sm font-bold uppercase tracking-wider mb-2">Pasien Menunggu</p>
                 <h3 className="text-4xl font-extrabold text-blue-600">{bookings.filter(b => b.status === 'pending').length}</h3>
               </div>
               <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
                 <p className="text-slate-400 text-sm font-bold uppercase tracking-wider mb-2">Home Care Pending</p>
                 <h3 className="text-4xl font-extrabold text-orange-600">{homeCares.length}</h3>
               </div>
               <div onClick={() => setView('consult')} className="bg-white p-6 rounded-3xl shadow-sm border border-amber-100 cursor-pointer hover:border-amber-300 transition-colors">
                 <p className="text-amber-500 text-sm font-bold uppercase tracking-wider mb-2">Menunggu Live Chat</p>
                 <h3 className="text-4xl font-extrabold text-amber-600">{waitingConsultations.length}</h3>
               </div>
            </div>

            {/* Bookings Table */}
            <section className="space-y-6">
              <h2 className="text-xl font-bold text-slate-800">Antrian Booking / Check-up</h2>
              <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
                 <div className="overflow-x-auto">
                   <table className="w-full text-left">
                     <thead className="bg-slate-50 border-b border-slate-100">
                       <tr>
                         <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase">Pasien</th>
                         <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase">Layanan</th>
                         <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase">Jadwal</th>
                         <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase">Status</th>
                         <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase">Aksi</th>
                       </tr>
                     </thead>
                     <tbody className="divide-y divide-slate-50">
                       {bookings.length === 0 && (
                         <tr><td colSpan={5} className="px-6 py-10 text-center text-slate-400 italic">Belum ada antrian</td></tr>
                       )}
                       {bookings.map((booking) => (
                         <tr key={booking.id}>
                           <td className="px-6 py-4 font-medium text-slate-700">{booking.patientName}</td>
                           <td className="px-6 py-4 text-slate-600">{booking.serviceType}</td>
                           <td className="px-6 py-4 text-slate-600">{booking.date} {booking.time}</td>
                           <td className="px-6 py-4">
                             <span className={cn(
                               "px-3 py-1 rounded-full text-[10px] font-bold uppercase",
                               booking.status === 'pending' ? "bg-amber-100 text-amber-600" :
                               booking.status === 'confirmed' ? "bg-emerald-100 text-emerald-600" : "bg-red-100 text-red-600"
                             )}>
                               {booking.status}
                             </span>
                           </td>
                           <td className="px-6 py-4">
                             {booking.status === 'pending' && (
                               <div className="flex gap-2">
                                 <button onClick={() => updateStatus('bookings', booking.id!, 'confirmed')} className="p-2 bg-emerald-50 text-emerald-600 rounded-lg hover:bg-emerald-100">
                                   <CheckCircle className="w-5 h-5" />
                                 </button>
                                 <button onClick={() => updateStatus('bookings', booking.id!, 'cancelled')} className="p-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100">
                                   <XCircle className="w-5 h-5" />
                                 </button>
                               </div>
                             )}
                           </td>
                         </tr>
                       ))}
                     </tbody>
                   </table>
                 </div>
              </div>
            </section>

            {/* Home Cares Table */}
            {homeCares.length > 0 && (
              <section className="space-y-6 mt-10">
                <h2 className="text-xl font-bold text-slate-800">Permintaan Home Care</h2>
                <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
                   <div className="overflow-x-auto">
                     <table className="w-full text-left">
                       <thead className="bg-slate-50 border-b border-slate-100">
                         <tr>
                           <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase">Pasien</th>
                           <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase">Gejala / Detail</th>
                           <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase">Alamat</th>
                           <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase">Status</th>
                           <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase">Aksi</th>
                         </tr>
                       </thead>
                       <tbody className="divide-y divide-slate-50">
                         {homeCares.map((hc) => (
                           <tr key={hc.id}>
                             <td className="px-6 py-4 font-medium text-slate-700">{hc.patientName}</td>
                             <td className="px-6 py-4 text-slate-600 text-sm max-w-[200px] truncate">{hc.symptoms}</td>
                             <td className="px-6 py-4 text-slate-600 text-sm max-w-[200px] truncate">{hc.address}</td>
                             <td className="px-6 py-4">
                               <span className={cn(
                                 "px-3 py-1 rounded-full text-[10px] font-bold uppercase",
                                 hc.status === 'pending' ? "bg-amber-100 text-amber-600" :
                                 hc.status === 'accepted' ? "bg-emerald-100 text-emerald-600" : "bg-red-100 text-red-600"
                               )}>
                                 {hc.status}
                               </span>
                             </td>
                             <td className="px-6 py-4">
                               {hc.status === 'pending' && (
                                 <div className="flex gap-2">
                                   <button onClick={() => updateStatus('homeCare', hc.id!, 'accepted')} className="p-2 bg-emerald-50 text-emerald-600 rounded-lg hover:bg-emerald-100">
                                     <CheckCircle className="w-5 h-5" />
                                   </button>
                                   <button onClick={() => updateStatus('homeCare', hc.id!, 'declined')} className="p-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100">
                                     <XCircle className="w-5 h-5" />
                                   </button>
                                 </div>
                               )}
                             </td>
                           </tr>
                         ))}
                       </tbody>
                     </table>
                   </div>
                </div>
              </section>
            )}
          </>
        )}

        {view === 'consult' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 h-[600px]">
            {/* Active Live Chat UI */}
            {activeConsultation ? (
               <div className="bg-white rounded-3xl border border-slate-200 shadow-sm flex flex-col overflow-hidden h-full">
                  <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                     <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-[#0059B2] rounded-full flex items-center justify-center text-white font-bold">
                           {(activeConsultation.patientName || 'P')[0]}
                        </div>
                        <div>
                           <h4 className="font-bold text-slate-800">{activeConsultation.patientName}</h4>
                           <p className="text-[10px] text-emerald-500 font-bold uppercase tracking-widest">Live Chat Aktif</p>
                        </div>
                     </div>
                     <div className="flex gap-2">
                        <button onClick={startVideoCall} className="p-2.5 bg-blue-100 text-[#0059B2] rounded-xl hover:bg-blue-600 hover:text-white transition-all" title="Video Call">
                           <Video className="w-5 h-5" />
                        </button>
                        <button onClick={finishConsultation} className="p-2.5 bg-red-100 text-red-600 rounded-xl hover:bg-red-600 hover:text-white transition-all font-bold text-sm" title="Akhiri Sesi">
                           <XCircle className="w-5 h-5" />
                        </button>
                     </div>
                  </div>
                  <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/50">
                     {chatMessages.length === 0 && <p className="text-center text-slate-400 text-xs my-4">Belum ada pesan.</p>}
                     {chatMessages.map(msg => (
                        <div key={msg.id} className={cn("flex flex-col max-w-[80%]", msg.senderId === user?.uid ? "ml-auto items-end" : "mr-auto")}>
                          <div className={cn("p-3 rounded-2xl text-sm", msg.senderId === user?.uid ? "bg-[#0059B2] text-white rounded-tr-none" : "bg-white text-slate-800 border border-slate-200 rounded-tl-none")}>
                             {msg.text}
                          </div>
                        </div>
                     ))}
                     <div ref={chatScrollRef} />
                  </div>
                  <div className="p-4 border-t border-slate-100 bg-white">
                     <form onSubmit={sendChatMessage} className="flex gap-3 bg-slate-50 p-1.5 rounded-[32px] border border-slate-200">
                       <input value={chatInput} onChange={e => setChatInput(e.target.value)} type="text" placeholder="Ketik pesan untuk pasien..." className="flex-1 bg-transparent border-none focus:ring-0 text-sm px-4" />
                       <button type="submit" disabled={!chatInput.trim()} className="bg-[#0059B2] text-white p-3 rounded-full disabled:opacity-50"><Send className="w-4 h-4 translate-x-0.5" /></button>
                     </form>
                  </div>
               </div>
            ) : (
               <div className="bg-white rounded-3xl border border-slate-200 shadow-sm flex flex-col p-6 h-full justify-center items-center text-center">
                  <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                     <MessageSquare className="w-10 h-10 text-slate-300" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-800">Belum ada pasien yang ditangani</h3>
                  <p className="text-sm text-slate-500 mt-2 max-w-sm">Pilih pasien dari daftar tunggu di sebelah kanan untuk memulai konsultasi live chat.</p>
               </div>
            )}
            
            {/* Waiting List */}
            <div className="space-y-4 h-full flex flex-col">
               <h3 className="font-bold text-slate-800 text-lg flex justify-between items-center">
                  Antrian Live Chat
                  {waitingConsultations.length > 0 && <span className="bg-amber-100 text-amber-600 text-xs px-3 py-1 rounded-full">{waitingConsultations.length} menunggu</span>}
               </h3>
               
               <div className="flex-1 bg-white rounded-3xl border border-slate-200 shadow-sm overflow-y-auto p-4 space-y-3">
                  {waitingConsultations.length === 0 && (
                     <div className="text-center py-10 text-slate-400">Tidak ada pasien menunggu</div>
                  )}
                  {waitingConsultations.map(c => (
                     <div key={c.id} className="p-4 border border-slate-100 bg-slate-50 rounded-2xl flex items-center justify-between">
                        <div className="flex items-center gap-3">
                           <div className="w-10 h-10 bg-amber-100 text-amber-600 rounded-full flex justify-center items-center font-bold">
                              {c.patientName[0]}
                           </div>
                           <div>
                              <p className="font-bold text-sm text-slate-800">{c.patientName}</p>
                              <p className="text-[10px] text-slate-500">Menunggu respons dokter...</p>
                           </div>
                        </div>
                        <button onClick={() => !activeConsultation ? joinConsultation(c.id) : alert("Selesaikan konsultasi aktif terlebih dahulu!")} className="bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold px-4 py-2 rounded-xl transition-all">
                           Terima Chat
                        </button>
                     </div>
                  ))}
               </div>
            </div>
          </div>
        )}

        {view === 'schedule' && (() => {
          const MONTH_NAMES = [
            'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
            'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
          ];
          const WEEKDAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

          const firstDayIndex = new Date(calendarYear, calendarMonth, 1).getDay();
          const numDays = new Date(calendarYear, calendarMonth + 1, 0).getDate();
          const prevMonthNumDays = new Date(calendarYear, calendarMonth, 0).getDate();

          const calendarCells = [];
          
          for (let i = firstDayIndex - 1; i >= 0; i--) {
            const dayVal = prevMonthNumDays - i;
            const m = calendarMonth === 0 ? 11 : calendarMonth - 1;
            const y = calendarMonth === 0 ? calendarYear - 1 : calendarYear;
            const dateStr = `${y}-${String(m + 1).padStart(2, '0')}-${String(dayVal).padStart(2, '0')}`;
            calendarCells.push({ dayNum: dayVal, dateStr, isCurrentMonth: false });
          }
          
          for (let d = 1; d <= numDays; d++) {
            const dateStr = `${calendarYear}-${String(calendarMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            calendarCells.push({ dayNum: d, dateStr, isCurrentMonth: true });
          }
          
          const remainingCells = 42 - calendarCells.length;
          for (let n = 1; n <= remainingCells; n++) {
            const m = calendarMonth === 11 ? 0 : calendarMonth + 1;
            const y = calendarMonth === 11 ? calendarYear + 1 : calendarYear;
            const dateStr = `${y}-${String(m + 1).padStart(2, '0')}-${String(n).padStart(2, '0')}`;
            calendarCells.push({ dayNum: n, dateStr, isCurrentMonth: false });
          }

          const handlePrevMonth = () => {
            if (calendarMonth === 0) {
              setCalendarMonth(11);
              setCalendarYear(y => y - 1);
            } else {
              setCalendarMonth(m => m - 1);
            }
          };
          
          const handleNextMonth = () => {
            if (calendarMonth === 11) {
              setCalendarMonth(0);
              setCalendarYear(y => y + 1);
            } else {
              setCalendarMonth(m => m + 1);
            }
          };

          const handleToggleRoutineDay = (day: string) => {
            if (routineDays.includes(day)) {
               setRoutineDays(prev => prev.filter(d => d !== day));
            } else {
               setRoutineDays(prev => [...prev, day]);
            }
          };

          const bookingsOnSelectedDate = bookings.filter(b => b.date === selectedCalendarDate);

          return (
             <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {/* Left Side: Calendar visualizer */}
                <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-6">
                   <div className="flex justify-between items-center bg-slate-50 p-2.5 rounded-2xl border border-slate-100">
                      <h3 className="font-bold text-slate-800 text-sm">
                         {MONTH_NAMES[calendarMonth]} {calendarYear}
                      </h3>
                      <div className="flex gap-1.5">
                         <button onClick={handlePrevMonth} className="p-1.5 hover:bg-slate-200 rounded-lg text-slate-600 transition-colors">
                            <ChevronLeft className="w-4 h-4" />
                         </button>
                          <button onClick={() => { setCalendarMonth(currentJsDate.getMonth()); setCalendarYear(currentJsDate.getFullYear()); }} className="text-[10px] bg-blue-50 text-[#0059B2] font-semibold px-2 py-1 rounded hover:bg-blue-100">
                            Bulan Ini
                         </button>
                         <button onClick={handleNextMonth} className="p-1.5 hover:bg-slate-200 rounded-lg text-slate-600 transition-colors">
                            <ChevronRight className="w-4 h-4" />
                         </button>
                      </div>
                   </div>

                   {/* Calendar Grid */}
                   <div>
                      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                         {WEEKDAYS.map(w => <div key={w} className="py-1">{w}</div>)}
                      </div>
                      <div className="grid grid-cols-7 gap-1">
                         {calendarCells.map((cell, idx) => {
                            const isSelected = selectedCalendarDate === cell.dateStr;
                            const cellBookings = bookings.filter(b => b.date === cell.dateStr);
                            const pendingCount = cellBookings.filter(b => b.status === 'pending').length;
                            const confirmedCount = cellBookings.filter(b => b.status === 'confirmed').length;
                            const isToday = cell.dateStr === initDateStr; 

                            return (
                               <div 
                                  key={idx}
                                  onClick={() => setSelectedCalendarDate(cell.dateStr)}
                                  className={cn(
                                     "min-h-[64px] border border-slate-100 rounded-xl p-1.5 flex flex-col justify-between cursor-pointer transition-all hover:bg-slate-50",
                                     cell.isCurrentMonth ? "bg-white" : "bg-slate-50/50 opacity-40",
                                     isSelected ? "ring-2 ring-[#0059B2] bg-blue-50/25 border-transparent" : "",
                                     isToday ? "border-amber-400 border-2 bg-amber-50/10" : ""
                                  )}
                               >
                                  <div className="flex justify-between items-center">
                                     <span className={cn("text-xs font-bold", cell.isCurrentMonth ? "text-slate-700" : "text-slate-400")}>
                                        {cell.dayNum}
                                     </span>
                                     {isToday && <span className="text-[7px] font-extrabold text-amber-600 uppercase tracking-widest">Hari ini</span>}
                                  </div>
                                  
                                  {/* Badges/Indicators */}
                                  <div className="flex flex-col gap-0.5 mt-1">
                                     {pendingCount > 0 && (
                                        <div className="bg-amber-100 text-amber-700 text-[8px] font-bold px-1.5 py-0.5 rounded-sm truncate">
                                           {pendingCount} Pending
                                        </div>
                                     )}
                                     {confirmedCount > 0 && (
                                        <div className="bg-emerald-100 text-emerald-700 text-[8px] font-bold px-1.5 py-0.5 rounded-sm truncate">
                                           {confirmedCount} Janji
                                        </div>
                                     )}
                                  </div>
                               </div>
                            );
                         })}
                      </div>
                   </div>

                   {/* Instructions */}
                   <div className="bg-blue-50/40 p-4 rounded-2xl border border-blue-100 flex gap-3">
                      <div className="text-blue-600 mt-0.5 flex-shrink-0">
                         <Calendar className="w-5 h-5" />
                      </div>
                      <div className="text-xs text-blue-800 leading-relaxed">
                         <span className="font-bold">Tips Cepat</span>: Klik salah satu tanggal di atas untuk melihat, mengelola, menyetujui, maupun membatalkan janji temu pasien khusus di hari tersebut di panel sebelah kanan.
                      </div>
                   </div>
                </div>

                {/* Right Side: Appointment manager for selected calendar date & Routine Schedule Editor */}
                <div className="lg:col-span-5 space-y-6">
                   {/* Appointments Day List Container */}
                   <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6">
                      <div className="pb-4 border-b border-slate-100 mb-4">
                         <h3 className="font-bold text-slate-800">
                            Agenda: {new Intl.DateTimeFormat('id-ID', { dateStyle: 'long' }).format(new Date(selectedCalendarDate))}
                         </h3>
                         <p className="text-xs text-slate-400 uppercase tracking-widest font-bold mt-1">
                            {bookingsOnSelectedDate.length} Konsultasi / Pemeriksaan
                         </p>
                      </div>

                      <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                         {bookingsOnSelectedDate.length === 0 && (
                            <div className="text-center py-10 text-slate-450 text-xs italic bg-slate-50/50 rounded-2xl border border-dashed border-slate-100">
                               Tidak ada janji temu hari ini.
                            </div>
                         )}
                         {bookingsOnSelectedDate.map(booking => (
                            <div key={booking.id} className="p-3 border border-slate-105 bg-slate-50/30 rounded-xl space-y-2.5">
                               <div className="flex justify-between items-start">
                                  <div>
                                     <h5 className="font-bold text-slate-800 text-sm">{booking.patientName}</h5>
                                     <p className="text-[10px] text-slate-500 font-medium">{booking.serviceType}</p>
                                  </div>
                                  <span className={cn(
                                     "px-2 py-0.5 rounded-full text-[9px] font-bold uppercase",
                                     booking.status === 'pending' ? "bg-amber-50 text-amber-600" :
                                     booking.status === 'confirmed' ? "bg-emerald-50 text-emerald-600" : "bg-red-50 text-red-600"
                                  )}>
                                     {booking.status}
                                  </span>
                               </div>
                               <div className="flex justify-between items-center pt-2 border-t border-slate-100/50">
                                  <span className="text-[10px] text-[#0059B2] font-semibold bg-blue-50 px-2 py-0.5 rounded-md flex items-center gap-1">
                                     <Clock className="w-3 h-3" /> {booking.time} WIB
                                  </span>
                                  {booking.status === 'pending' && (
                                     <div className="flex gap-1.5">
                                        <button 
                                           onClick={() => updateStatus('bookings', booking.id!, 'confirmed')} 
                                           className="px-2.5 py-1 bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-[10px] rounded-lg transition-colors"
                                        >
                                           Setuju
                                        </button>
                                        <button 
                                           onClick={() => updateStatus('bookings', booking.id!, 'cancelled')} 
                                           className="px-2.5 py-1 bg-red-100 hover:bg-red-200 text-red-600 font-bold text-[10px] rounded-lg transition-colors"
                                        >
                                           Tolak
                                        </button>
                                     </div>
                                  )}
                               </div>
                            </div>
                         ))}
                      </div>
                   </div>

                   {/* Weekly Routine Roster Settings */}
                   <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-6">
                      <div>
                         <h3 className="font-bold text-slate-800 text-sm">
                            Atur Hari Praktek Rutin
                         </h3>
                         <p className="text-xs text-slate-400 mt-1">
                            Pilih hari aktif & jam praktek rutin mingguan Anda.
                         </p>
                      </div>

                      {/* Live availability toggle */}
                      <div className="pb-4 border-b border-slate-100">
                         <label className="flex items-center gap-3 cursor-pointer">
                           <div className="relative">
                             <input type="checkbox" className="sr-only" checked={isAvailable} onChange={(e) => setIsAvailable(e.target.checked)} />
                             <div className={cn("block w-12 h-7 rounded-full transition-colors", isAvailable ? "bg-emerald-500" : "bg-slate-300")}></div>
                             <div className={cn("dot absolute left-1 top-1 bg-white w-5 h-5 rounded-full transition-transform", isAvailable ? "transform translate-x-5" : "")}></div>
                           </div>
                           <div>
                              <div className="font-bold text-xs text-slate-800">Buka Status Piket (Live)</div>
                              <div className="text-[10px] text-slate-500">Tandai jika Anda siap siaga melayani chat sekarang.</div>
                           </div>
                         </label>
                      </div>

                      {/* Day Checklist */}
                      <div className="space-y-2">
                         <label className="block text-xs font-bold text-slate-650">Hari Praktek Rutin</label>
                         <div className="flex flex-wrap gap-2">
                            {['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'].map(day => {
                               const selected = routineDays.includes(day);
                               return (
                                  <button
                                     key={day}
                                     type="button"
                                     onClick={() => handleToggleRoutineDay(day)}
                                     className={cn(
                                        "px-3 py-1.5 rounded-lg text-xs font-bold border transition-all",
                                        selected 
                                          ? "bg-[#0059B2] border-[#0059B2] text-white" 
                                          : "bg-white border-slate-200 text-slate-600 hover:border-slate-350"
                                     )}
                                  >
                                     {day}
                                  </button>
                               );
                            })}
                         </div>
                      </div>

                      {/* Working hours */}
                      <div className="grid grid-cols-2 gap-4">
                         <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-500">Jam Mulai</label>
                            <input 
                               type="text" 
                               value={routineStart}
                               onChange={(e) => setRoutineStart(e.target.value)}
                               placeholder="08:00"
                               className="w-full text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-[#0059B2]"
                            />
                         </div>
                         <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-500">Jam Selesai</label>
                            <input 
                               type="text" 
                               value={routineEnd}
                               onChange={(e) => setRoutineEnd(e.target.value)}
                               placeholder="15:00"
                               className="w-full text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-[#0059B2]"
                            />
                         </div>
                      </div>

                      <button 
                         onClick={() => saveSettings()} 
                         className="w-full bg-[#0059B2] hover:bg-blue-700 text-white text-xs font-bold py-3 px-4 rounded-xl transition-colors text-center"
                      >
                         Simpan Roster Praktek
                      </button>
                   </div>
                </div>
             </div>
          );
        })()}
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-6 left-6 right-6 bg-[#0059B2] text-white px-6 py-4 flex justify-between items-center z-40 rounded-[32px] shadow-[0_10px_40px_rgb(0,0,0,0.2)]">
        <button onClick={() => setView('dash')} className={cn("flex flex-col items-center gap-1", view === 'dash' ? "text-white" : "text-blue-300")}>
          <Calendar className="w-6 h-6" />
          <span className="text-[10px] font-semibold">Beranda</span>
        </button>
        <button onClick={() => setView('consult')} className={cn("flex flex-col items-center gap-1 relative", view === 'consult' ? "text-white" : "text-blue-300")}>
          <div className="relative">
            <MessageSquare className="w-6 h-6" />
            {waitingConsultations.length > 0 && <span className="absolute -top-2 -right-2 bg-amber-500 text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-bold">{waitingConsultations.length}</span>}
          </div>
          <span className="text-[10px] font-semibold">Konsultasi</span>
        </button>
        <button onClick={() => setView('schedule')} className={cn("flex flex-col items-center gap-1", view === 'schedule' ? "text-white" : "text-blue-300")}>
          <Clock className="w-6 h-6" />
          <span className="text-[10px] font-semibold">Piket</span>
        </button>
      </nav>
    </div>
  );
}

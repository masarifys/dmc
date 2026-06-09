import React, { useState, useEffect, useRef } from 'react';
import { 
  ChevronLeft, 
  Send, 
  Phone, 
  Camera, 
  MoreVertical, 
  Star,
  Activity,
  User as UserIcon
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useAuth } from '@/components/AuthContext';
import { db } from '@/lib/firebase';
import { collection, query, where, onSnapshot, addDoc, serverTimestamp, doc, getDoc, updateDoc, setDoc } from 'firebase/firestore';
import VideoRoom from '@/components/Shared/VideoRoom';
import { Video } from 'lucide-react';

export default function Consultation({ onBack }: { onBack: () => void }) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<any[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [showVideo, setShowVideo] = useState(false);
  const [consultationData, setConsultationData] = useState<any>(null);
  const [doctorsList, setDoctorsList] = useState<any[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  const roomID = user ? `chat_${user.uid}` : '';

  useEffect(() => {
    if (!db || !user) {
       setLoading(false);
       return;
    }

    // Fetch doctors to show availability
    const qDoc = query(collection(db, 'users'), where('role', '==', 'doctor'));
    const unsubDoc = onSnapshot(qDoc, (snap) => {
       const docs: any[] = [];
       snap.forEach(d => {
         docs.push({ id: d.id, ...d.data() });
       });
       setDoctorsList(docs);
    });

    const q = query(
      collection(db, 'consultations', roomID, 'messages'),
      where('timestamp', '!=', null)
    );
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      msgs.sort((a: any, b: any) => a.timestamp?.seconds - b.timestamp?.seconds);
      setMessages(msgs);
      setLoading(false);
    });

    // Listen to room data
    const unsubRoom = onSnapshot(doc(db, 'consultations', roomID), (snap) => {
      if (snap.exists()) {
        setConsultationData(snap.data());
      }
    });

    return () => {
      unsubscribe();
      unsubRoom();
      unsubDoc();
    };
  }, [roomID, user]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !user || !db || !roomID) return;

    const val = input;
    setInput('');
    
    try {
      // Ensure consultation doc exists
      if (!consultationData) {
         await setDoc(doc(db, 'consultations', roomID), {
            patientId: user.uid,
            patientName: user.fullName,
            status: 'waiting',
            updatedAt: serverTimestamp()
         }, { merge: true });
      } else if (consultationData.status === 'finished') {
         // Reopen if patient sends message
         await updateDoc(doc(db, 'consultations', roomID), {
            status: 'waiting',
            updatedAt: serverTimestamp()
         });
      } else {
         await updateDoc(doc(db, 'consultations', roomID), {
            updatedAt: serverTimestamp()
         });
      }

      await addDoc(collection(db, 'consultations', roomID, 'messages'), {
        senderId: user.uid,
        senderName: user.fullName,
        text: val,
        type: 'text',
        timestamp: serverTimestamp()
      });

    } catch (err) {
      console.error(err);
    }
  };

  const currentDoctor = consultationData?.doctorName || 'Menunggu Dokter...';
  const isDoctorAssigned = consultationData?.status === 'active';

  return (
    <div className="flex flex-col h-[100dvh] bg-[#F0F7FF] fixed inset-0 z-50 lg:relative lg:h-screen">
      {/* Header */}
      <header className="bg-white p-4 flex items-center justify-between shadow-sm border-b border-blue-50 sticky top-0 z-20">
         <div className="flex items-center gap-3">
            <button onClick={onBack} className="p-2 hover:bg-slate-100 rounded-full">
               <ChevronLeft className="w-6 h-6 text-[#0059B2]" />
            </button>
            <div className="w-10 h-10 bg-blue-100 rounded-2xl relative overflow-hidden flex items-center justify-center">
               <UserIcon className="w-6 h-6 text-[#0059B2]" />
               <div className={cn("absolute bottom-0 right-0 w-3 h-3 border-2 border-white rounded-full", isDoctorAssigned ? "bg-emerald-500" : "bg-amber-500")} />
            </div>
            <div>
               <h2 className="font-bold text-slate-800 text-sm max-w-[150px] truncate">{currentDoctor}</h2>
               <div className="flex items-center gap-1">
                  {!isDoctorAssigned ? (
                     <span className="text-[10px] text-amber-500 font-bold uppercase tracking-wider">Mencari dokter...</span>
                  ) : (
                     <span className="text-[10px] text-emerald-500 font-bold uppercase tracking-wider">Dokter Terhubung</span>
                  )}
               </div>
            </div>
         </div>
         <div className="flex gap-1">
            <button 
              onClick={() => isDoctorAssigned && setShowVideo(true)} 
              className={cn(
                "p-2 rounded-full transition-all",
                consultationData?.videoRoomId ? "bg-emerald-50 text-emerald-600 animate-pulse" : "text-[#0059B2] hover:bg-blue-50"
              )}
            >
              <Video className="w-5 h-5" />
            </button>
         </div>
      </header>

      {/* Info Info Dokter */}
      <div className="bg-white border-b border-slate-100 p-3 pt-4 px-4 overflow-x-auto whitespace-nowrap flex gap-3 pb-3 hidescrollbar">
         {doctorsList.map(doc => (
            <div key={doc.id} className="inline-flex items-center gap-2 bg-slate-50 border border-slate-100 px-3 py-1.5 rounded-full">
               <div className={cn("w-2 h-2 rounded-full flex-shrink-0", doc.available !== false ? "bg-emerald-500" : "bg-slate-300")} />
               <span className="text-[10px] font-bold text-slate-700">{doc.fullName}</span>
               <span className="text-[9px] text-slate-500 border-l border-slate-200 pl-2 ml-1">{doc.schedule || 'Tidak ada jadwal'}</span>
            </div>
         ))}
      </div>

      {showVideo && (
        <VideoRoom 
          roomName={consultationData?.videoRoomId || roomID}
          userName={user?.fullName || 'Pasien DMC'}
          onClose={() => setShowVideo(false)}
        />
      )}

      {/* Chat Area */}
      <main className="flex-1 overflow-y-auto p-4 lg:p-6 space-y-4">
         <div className="text-center mb-6">
            <span className="bg-blue-100/50 text-[#0059B2] text-[10px] font-bold px-4 py-1.5 rounded-full uppercase tracking-widest">Kontak Terenkripsi</span>
         </div>

         {loading && (
            <div className="flex justify-center py-10">
               <Activity className="w-8 h-8 text-blue-300 animate-pulse" />
            </div>
         )}

         {messages.length === 0 && !loading && (
            <div className="text-center text-sm text-slate-400 mt-10">
               Jelaskan keluhan Anda, dokter jaga akan segera membalas.
            </div>
         )}

         {messages.map((msg, index) => {
            const isMe = msg.senderId === user?.uid;
            return (
               <motion.div 
                 initial={{ opacity: 0, x: isMe ? 20 : -20 }}
                 animate={{ opacity: 1, x: 0 }}
                 key={msg.id} 
                 className={cn("flex flex-col max-w-[80%]", isMe ? "ml-auto items-end" : "mr-auto")}
               >
                  <div className={cn(
                    "p-3 lg:p-4 rounded-3xl text-sm shadow-sm",
                    isMe ? "bg-[#0059B2] text-white rounded-tr-none" : "bg-white text-slate-700 rounded-tl-none border border-blue-50"
                  )}>
                    {msg.text}
                  </div>
                  <span className="text-[9px] text-slate-400 mt-1 uppercase font-bold tracking-tighter">
                    {msg.senderName} • {msg.timestamp?.toDate ? msg.timestamp.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Baru'}
                  </span>
               </motion.div>
            );
         })}
         <div ref={scrollRef} />
      </main>

      {/* Input Area */}
      <footer className="bg-white p-3 lg:p-4 border-t border-blue-50 pb-6 lg:pb-4 safe-area-bottom">
         <form onSubmit={sendMessage} className="flex items-center gap-2 lg:gap-3 bg-slate-50 p-1.5 lg:p-2 rounded-[32px] border border-slate-100">
            <input 
              type="text" 
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ketik keluhan Anda di sini..." 
              className="flex-1 bg-transparent border-none focus:ring-0 text-sm font-medium py-2 lg:py-3 px-3 outline-none"
            />
            <button 
              type="submit"
              disabled={!input.trim()}
              className="bg-[#0059B2] text-white p-2.5 lg:p-3 rounded-full shadow-lg shadow-blue-100 active:scale-95 disabled:opacity-50 transition-all"
            >
               <Send className="w-4 h-4 lg:w-5 lg:h-5 translate-x-0.5" />
            </button>
         </form>
      </footer>
    </div>
  );
}

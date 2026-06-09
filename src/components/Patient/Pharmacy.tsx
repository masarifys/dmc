import React, { useState } from 'react';
import { Pill, Search, ShoppingCart, ChevronLeft, Plus, Minus, CreditCard, ChevronRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useAuth } from '@/components/AuthContext';
import { db } from '@/lib/firebase';
import { collection, addDoc } from 'firebase/firestore';

const DRUGS = [
  { id: '1', name: 'Paracetamol', price: 15000, stock: 45, description: 'Obat penurun demam dan pereda nyeri.', imageUrl: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=200' },
  { id: '2', name: 'Amoxicillin', price: 25000, stock: 20, description: 'Antibiotik untuk infeksi bakteri.', imageUrl: 'https://images.unsplash.com/photo-1550572017-ed20015ade7a?w=200' },
  { id: '3', name: 'Cetirizine', price: 12000, stock: 15, description: 'Obat alergi.', imageUrl: 'https://images.unsplash.com/photo-1471864190281-a93a3072467a?w=200' },
  { id: '4', name: 'Vitamin C 500mg', price: 35000, stock: 100, description: 'Suplemen daya tahan tubuh.', imageUrl: 'https://images.unsplash.com/photo-1550572017-ed20015ade7a?w=200' },
];

export default function Pharmacy({ onBack }: { onBack: () => void }) {
  const { user } = useAuth();
  const [cart, setCart] = useState<Record<string, number>>({});
  const [showCheckout, setShowCheckout] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showPayment, setShowPayment] = useState(false);

  const addToCart = (id: string) => {
    setCart(prev => ({ ...prev, [id]: (prev[id] || 0) + 1 }));
  };

  const removeFromCart = (id: string) => {
    setCart(prev => {
      const newVal = (prev[id] || 0) - 1;
      if (newVal <= 0) {
        const { [id]: _, ...rest } = prev;
        return rest;
      }
      return { ...prev, [id]: newVal };
    });
  };

  const total = Object.entries(cart).reduce((acc: number, [id, qty]) => {
    const drug = DRUGS.find(d => d.id === id);
    return acc + (drug?.price || 0) * (qty as number);
  }, 0);

  const handleCheckout = async () => {
    setShowPayment(true);
  };

  const confirmPayment = async () => {
     if (!user || !db) return;
     setSubmitting(true);
     try {
       await addDoc(collection(db, 'transactions'), {
          userId: user?.uid,
          amount: total,
          items: cart,
          status: 'pending',
          type: 'medication',
          createdAt: new Date().toISOString()
       });
       alert("Pesanan berhasil dibuat. Silahkan upload bukti transfer di menu Riwayat.");
       onBack();
     } catch (err) {
       console.error(err);
     } finally {
       setSubmitting(false);
     }
  };

  if (showPayment) {
    return (
      <div className="min-h-screen bg-white p-8 font-sans">
         <header className="flex items-center gap-4 mb-10">
            <button onClick={() => setShowPayment(false)} className="p-2 bg-slate-100 rounded-full">
               <ChevronLeft className="w-6 h-6" />
            </button>
            <h1 className="text-xl font-bold">Transfer Pembayaran</h1>
         </header>

         <div className="bg-blue-600 p-8 rounded-[40px] text-white space-y-6 shadow-xl relative overflow-hidden">
            <div className="relative z-10">
               <p className="text-white/70 text-xs font-bold uppercase tracking-widest">Nominal Transfer</p>
               <h2 className="text-4xl font-extrabold tracking-tight">Rp {total.toLocaleString()}</h2>
            </div>
            
            <div className="relative z-10 pt-4 border-t border-white/20">
               <p className="text-white/70 text-[10px] font-bold uppercase tracking-widest mb-1">Bank BCA (Rek BLU)</p>
               <p className="text-2xl font-mono font-bold">0024 1539 0057</p>
               <p className="text-sm font-medium mt-1">A/N Katherine Tiominar</p>
            </div>
            <ActivityIcon className="absolute -bottom-10 -right-10 w-48 h-48 text-white/10" />
         </div>

         <div className="mt-10 space-y-6">
            <div className="p-6 border-2 border-dashed border-slate-200 rounded-3xl flex flex-col items-center gap-3 text-slate-400">
               <CreditCard className="w-8 h-8" />
               <p className="text-xs font-bold uppercase">Upload Bukti Transfer</p>
            </div>
            <button 
              onClick={confirmPayment}
              disabled={submitting}
              className="w-full bg-[#0059B2] text-white font-bold py-5 rounded-3xl shadow-lg active:scale-95 transition-all text-lg"
            >
              {submitting ? "Memproses..." : "Konfirmasi & Selesai"}
            </button>
            <p className="text-center text-xs text-slate-400 italic">“Terima kasih atas pembayaran Anda.”</p>
         </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F0F7FF] pb-24">
      <header className="bg-white p-6 rounded-b-[40px] shadow-sm sticky top-0 z-20">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-3">
            <button onClick={onBack} className="p-2 hover:bg-slate-100 rounded-full">
              <ChevronLeft className="w-6 h-6 text-[#0059B2]" />
            </button>
            <div>
              <h1 className="text-xl font-bold text-[#0059B2]">Pharmacy DMC</h1>
              <p className="text-[10px] text-emerald-600 font-bold uppercase tracking-widest flex items-center gap-1">
                 <small className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" /> Stok Terupdate
              </p>
            </div>
          </div>
          <button className="relative p-2 bg-blue-50 text-[#0059B2] rounded-full">
            <ShoppingCart className="w-6 h-6" />
            {Object.keys(cart).length > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold w-5 h-5 flex items-center justify-center rounded-full border-2 border-white">
                {Object.values(cart).reduce((a: number, b: number) => a + b, 0)}
              </span>
            )}
          </button>
        </div>
        <div className="mt-6 relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-300" />
          <input 
            type="text" 
            placeholder="Cari nama obat..." 
            className="w-full bg-slate-50 border-none rounded-2xl py-4 pl-12 pr-4 text-sm"
          />
        </div>
      </header>

      <main className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
        {DRUGS.map((drug) => (
          <motion.div 
            layout
            key={drug.id}
            className="bg-white p-4 rounded-3xl shadow-sm border border-blue-50 flex gap-4"
          >
            <div className="w-24 h-24 bg-slate-100 rounded-2xl overflow-hidden shrink-0">
               <img src={drug.imageUrl} className="w-full h-full object-cover" alt={drug.name} />
            </div>
            <div className="flex-1 flex flex-col">
              <h3 className="font-bold text-slate-800">{drug.name}</h3>
              <p className="text-xs text-slate-500 line-clamp-1 mb-2">{drug.description}</p>
              <div className="mt-auto flex justify-between items-end">
                <span className="text-[#0059B2] font-extrabold">Rp {drug.price.toLocaleString()}</span>
                {cart[drug.id] ? (
                   <div className="flex items-center gap-3 bg-blue-50 px-2 py-1 rounded-xl border border-blue-100">
                      <button onClick={() => removeFromCart(drug.id)} className="p-1 text-[#0059B2]"><Minus className="w-4 h-4" /></button>
                      <span className="text-sm font-bold text-[#0059B2] w-4 text-center">{cart[drug.id]}</span>
                      <button onClick={() => addToCart(drug.id)} className="p-1 text-[#0059B2]"><Plus className="w-4 h-4" /></button>
                   </div>
                ) : (
                  <button 
                    onClick={() => addToCart(drug.id)}
                    className="bg-[#0059B2] text-white p-1.5 rounded-xl hover:bg-blue-600 transition-colors shadow-md shadow-blue-100"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        ))}
      </main>

      <AnimatePresence>
        {total > 0 && (
          <motion.div 
            initial={{ y: 100 }}
            animate={{ y: 0 }}
            exit={{ y: 100 }}
            className="fixed bottom-24 left-6 right-6 z-30"
          >
            <button 
              onClick={handleCheckout}
              className="w-full bg-emerald-500 text-white p-6 rounded-[32px] shadow-2xl flex justify-between items-center active:scale-95 transition-all"
            >
               <div className="text-left">
                  <p className="text-[10px] font-bold uppercase tracking-widest opacity-80">Total Belanja</p>
                  <h4 className="text-xl font-extrabold">Rp {total.toLocaleString()}</h4>
               </div>
               <div className="flex items-center gap-2 font-bold bg-white/20 px-4 py-2 rounded-2xl">
                  Checkout <ChevronRight className="w-4 h-4" />
               </div>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ActivityIcon(props: any) {
    return <svg {...props} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>;
}

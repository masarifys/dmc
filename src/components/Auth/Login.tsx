import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Activity, Mail, Lock, Eye, Copy, User as UserIcon, Phone, Fingerprint, ScanFace } from 'lucide-react';
import { signInWithEmailAndPassword, signInWithPopup, GoogleAuthProvider, createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc, collection, query, where, onSnapshot } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { useAuth } from '@/components/AuthContext';
import { cn } from '@/lib/utils';

export default function Login() {
  const [activeTab, setActiveTab] = useState<'pasien' | 'dokter' | 'daftar'>('pasien');
  const [isAdminView, setIsAdminView] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { loginAsDemo } = useAuth();
  
  const [doctorsList, setDoctorsList] = useState<any[]>([]);

  useEffect(() => {
    if (!db) return;
    const q = query(collection(db, 'users'), where('role', '==', 'doctor'));
    const unsub = onSnapshot(q, (snap) => {
       const docs: any[] = [];
       snap.forEach(d => {
         docs.push({ id: d.id, ...d.data() });
       });
       setDoctorsList(docs);
    });
    return () => unsub();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err: any) {
      if (err.code === 'auth/operation-not-allowed') {
        setError("Metode Email/Password belum diaktifkan di Firebase Console (Authentication > Sign-in method).");
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth || !db) return;
    setLoading(true);
    setError(null);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;
      await setDoc(doc(db, 'users', user.uid), {
        uid: user.uid,
        email,
        fullName,
        phone,
        role: 'patient',
        createdAt: new Date().toISOString()
      });
    } catch (err: any) {
      if (err.code === 'auth/operation-not-allowed') {
        setError("Pendaftaran Email/Password belum diaktifkan di Firebase Console (Authentication > Sign-in method).");
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleBiometricLogin = async () => {
    try {
      if (!window.PublicKeyCredential) {
        throw new Error("WebAuthn tidak didukung di browser ini.");
      }
      
      const available = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
      if (!available) {
        throw new Error("Autentikasi biometrik tidak tersedia atau belum disetel pada perangkat ini.");
      }

      setError(null);
      setLoading(true);

      const challenge = new Uint8Array(32);
      window.crypto.getRandomValues(challenge);

      // WebAuthn request ceremony
      const credential = await navigator.credentials.get({
        publicKey: {
          challenge,
          rpId: window.location.hostname,
          userVerification: "required",
          timeout: 60000
        }
      });

      if (credential) {
         // Sukses autentikasi biometrik via WebAuthn, masuk ke akun pasien via mode demo sebagai simulasi
         loginAsDemo('patient');
      }
    } catch (err: any) {
       console.error("[WebAuthn]", err);
       if (err.name === 'NotAllowedError') {
         setError("Autentikasi biometrik dibatalkan.");
       } else {
         setError(err.message || "Gagal memverifikasi biometrik.");
       }
    } finally {
       setLoading(false);
    }
  };

  const TABS = [
    { id: 'pasien', label: 'Pasien' },
    { id: 'dokter', label: 'Dokter' },
    { id: 'daftar', label: 'Daftar' }
  ] as const;

  return (
    <div className="min-h-screen bg-[#F8F9FB] flex flex-col items-center py-10 px-4 font-sans">
      <div className="w-full max-w-[400px]">
        {/* Logo Header */}
        <div className="flex flex-col items-center mb-6">
          <div className="w-[60px] h-[60px] bg-white rounded-full flex items-center justify-center shadow-sm mb-3">
             <Activity className="w-8 h-8 text-slate-800" strokeWidth={2.5} />
          </div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">DMC</h1>
          <p className="text-xs text-slate-500 font-medium">Delliyo Medical Center</p>
        </div>

        {/* Main Card */}
        <motion.div
           initial={{ y: 20, opacity: 0 }}
           animate={{ y: 0, opacity: 1 }}
           className="bg-white rounded-[32px] p-6 sm:p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100"
        >
          {isAdminView ? (
             // ADMIN VIEW
             <div>
                <div className="mb-6">
                  <h2 className="text-xl font-bold text-slate-800">Login Admin</h2>
                  <p className="text-xs text-slate-500 mt-1">Pusat kendali manajemen DMC</p>
                </div>
                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-semibold text-slate-700">Email Admin</label>
                    <input 
                      type="email" 
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@dmc-clinic.id"
                      className="w-full bg-[#F5F8FF] border border-slate-100 rounded-xl px-4 py-3 text-sm text-slate-800 focus:ring-2 focus:ring-blue-600/10 focus:border-blue-600 transition-all outline-none"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-semibold text-slate-700">Password</label>
                    <div className="relative">
                      <input 
                        type={showPassword ? "text" : "password"} 
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••••••••••"
                        className="w-full bg-[#F5F8FF] border border-slate-100 rounded-xl pl-4 pr-10 py-3 text-sm text-slate-800 focus:ring-2 focus:ring-blue-600/10 focus:border-blue-600 transition-all outline-none tracking-widest placeholder:tracking-normal"
                        required
                      />
                      <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                        <Eye className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  {error && <p className="text-red-500 text-xs italic font-medium">{error}</p>}
                  <button 
                    type="submit"
                    disabled={loading}
                    className="w-full bg-slate-900 text-white font-bold py-3.5 rounded-xl mt-2 hover:bg-slate-800 transition-colors"
                  >
                    {loading ? "Tunggu..." : "Masuk sebagai Admin"}
                  </button>
                </form>
             </div>
          ) : (
             // PASIEN / DOKTER / DAFTAR TABS
             <>
                {/* Tabs */}
                <div className="flex p-1 bg-slate-100 rounded-2xl mb-8">
                  {TABS.map(tab => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={cn(
                        "flex-1 py-2 rounded-xl text-xs font-bold transition-all",
                        activeTab === tab.id ? "bg-white text-blue-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <AnimatePresence mode="wait">
                   <motion.div
                     key={activeTab}
                     initial={{ opacity: 0, x: 10 }}
                     animate={{ opacity: 1, x: 0 }}
                     exit={{ opacity: 0, x: -10 }}
                     transition={{ duration: 0.15 }}
                   >
                     {/* TAB PASIEN */}
                     {activeTab === 'pasien' && (
                        <div>
                          <div className="mb-6">
                            <h2 className="text-xl font-bold text-slate-800">Masuk Akun Pasien</h2>
                            <p className="text-xs text-slate-500 mt-1.5">Akses layanan kesehatan DMC</p>
                          </div>
                          
                          <form onSubmit={handleLogin} className="space-y-4">
                            <div className="space-y-1.5">
                              <label className="text-[11px] font-semibold text-slate-700">Email / No. HP</label>
                              <input 
                                type="text" 
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="dr.riza@dmc-clinic.id"
                                className="w-full bg-[#F5F8FF] border border-slate-100 rounded-xl px-4 py-3 text-sm text-slate-800 focus:ring-2 focus:ring-blue-600/10 focus:border-blue-600 transition-all outline-none"
                                required
                              />
                            </div>
                            <div className="space-y-1.5">
                              <label className="text-[11px] font-semibold text-slate-700">Password</label>
                              <div className="relative">
                                <input 
                                  type={showPassword ? "text" : "password"} 
                                  value={password}
                                  onChange={(e) => setPassword(e.target.value)}
                                  placeholder="••••••••••••••••"
                                  className="w-full bg-[#F5F8FF] border border-slate-100 rounded-xl pl-4 pr-10 py-3 text-sm text-slate-800 focus:ring-2 focus:ring-blue-600/10 focus:border-blue-600 transition-all outline-none tracking-widest placeholder:tracking-normal"
                                  required
                                />
                                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                                  <Eye className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                            
                            <div className="flex justify-between items-center py-1">
                               <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-500">
                                  <input type="checkbox" className="rounded border-slate-300 text-blue-600 focus:ring-blue-600" />
                                  Ingat saya
                               </label>
                               <button type="button" className="text-xs font-semibold text-[#0D6EFD]">Lupa password?</button>
                            </div>

                            {error && <p className="text-red-500 text-xs italic font-medium">{error}</p>}

                            <button 
                              type="submit"
                              disabled={loading}
                              className="w-full bg-[#115CBB] text-white font-bold py-3.5 rounded-xl hover:bg-blue-800 transition-colors"
                            >
                              {loading ? "Tunggu..." : "Masuk"}
                            </button>
                          </form>

                          <div className="relative my-6">
                            <div className="absolute inset-0 flex items-center">
                              <span className="w-full border-t border-slate-100" />
                            </div>
                            <div className="relative flex justify-center text-[10px] text-slate-400 font-medium">
                              <span className="bg-white px-4">atau opsi lain</span>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                             <button 
                               onClick={handleBiometricLogin}
                               className="w-full bg-slate-50 border border-slate-200 text-slate-700 font-bold py-3.5 rounded-xl flex items-center justify-center gap-2 hover:bg-slate-100 transition-colors shadow-sm cursor-pointer"
                             >
                                <Fingerprint className="w-5 h-5 text-blue-600" />
                                <span className="text-xs">Biometrik</span>
                             </button>
                             <button 
                               onClick={handleGoogleLogin}
                               className="w-full bg-slate-50 border border-slate-200 text-slate-700 font-bold py-3.5 rounded-xl flex items-center justify-center gap-2 hover:bg-slate-100 transition-colors shadow-sm cursor-pointer"
                             >
                                <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-4 h-4" alt="Google" />
                                <span className="text-xs">Google</span>
                             </button>
                          </div>

                          <p className="mt-8 text-center text-xs text-slate-500">
                            Belum punya akun? <button onClick={() => setActiveTab('daftar')} className="text-[#0D6EFD] font-bold">Daftar</button>
                          </p>
                        </div>
                     )}

                     {/* TAB DOKTER */}
                     {activeTab === 'dokter' && (
                        <div>
                          <div className="mb-6">
                            <h2 className="text-xl font-bold text-slate-800">Login Dokter</h2>
                            <p className="text-xs text-slate-500 mt-1.5">Panel khusus tenaga medis DMC</p>
                          </div>

                          <div className="bg-[#F8FAFF] border border-[#D0E2FF] rounded-xl p-4 mb-6">
                             <h4 className="text-[10px] font-bold text-[#0D6EFD] mb-3">Dokter Piket Terdaftar</h4>
                             <div className="space-y-2.5">
                                {doctorsList.length === 0 && <p className="text-[10px] text-slate-400">Belum ada dokter. Tambahkan via Panel Admin.</p>}
                                {doctorsList.map(doc => (
                                   <div key={doc.id} className="flex justify-between items-center text-[10px]">
                                      <div className="flex items-center gap-2">
                                         <div className={cn("w-1.5 h-1.5 rounded-full", doc.available !== false ? "bg-emerald-500" : "bg-red-500")}></div>
                                         <span className="font-semibold text-slate-800">{doc.fullName}</span>
                                      </div>
                                      <span className="text-slate-500 max-w-[120px] truncate">{doc.schedule || '-'}</span>
                                   </div>
                                ))}
                             </div>
                          </div>
                          
                          <form onSubmit={handleLogin} className="space-y-4">
                            <div className="space-y-1.5">
                              <label className="text-[11px] font-semibold text-slate-700">Email Dokter</label>
                              <input 
                                type="email" 
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="dr.riza@dmc-clinic.id"
                                className="w-full bg-[#F5F8FF] border border-slate-100 rounded-xl px-4 py-3 text-sm text-slate-800 focus:ring-2 focus:ring-blue-600/10 focus:border-blue-600 transition-all outline-none"
                                required
                              />
                            </div>
                            <div className="space-y-1.5">
                              <label className="text-[11px] font-semibold text-slate-700">Password</label>
                              <div className="relative">
                                <input 
                                  type={showPassword ? "text" : "password"} 
                                  value={password}
                                  onChange={(e) => setPassword(e.target.value)}
                                  placeholder="••••••••••••••••"
                                  className="w-full bg-[#F5F8FF] border border-slate-100 rounded-xl pl-4 pr-10 py-3 text-sm text-slate-800 focus:ring-2 focus:ring-blue-600/10 focus:border-blue-600 transition-all outline-none tracking-widest placeholder:tracking-normal"
                                  required
                                />
                                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                                  <Eye className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                            
                            {error && <p className="text-red-500 text-xs italic font-medium">{error}</p>}

                            <button 
                              type="submit"
                              disabled={loading}
                              className="w-full bg-[#115CBB] text-white font-bold py-3.5 rounded-xl hover:bg-blue-800 transition-colors mt-2"
                            >
                              {loading ? "Tunggu..." : "Masuk sebagai Dokter"}
                            </button>
                          </form>

                          <p className="mt-8 text-center text-[10px] text-[#0D6EFD] leading-relaxed">
                            Laporan aktivitas dikirim ke <br/> delliyo.medicalcenter@gmail.com
                          </p>
                        </div>
                     )}

                     {/* TAB DAFTAR */}
                     {activeTab === 'daftar' && (
                        <div>
                          <div className="mb-6">
                            <h2 className="text-xl font-bold text-slate-800">Daftar Akun Baru</h2>
                            <p className="text-xs text-slate-500 mt-1.5">Bergabung dengan DMC</p>
                          </div>
                          
                          <form onSubmit={handleRegister} className="space-y-3.5">
                            <div className="space-y-1.5">
                              <label className="text-[11px] font-semibold text-slate-700">Nama Lengkap</label>
                              <div className="relative">
                                <UserIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                <input 
                                  type="text" 
                                  value={fullName}
                                  onChange={(e) => setFullName(e.target.value)}
                                  placeholder="John Doe"
                                  className="w-full bg-[#F5F8FF] border border-slate-100 rounded-xl pl-10 pr-4 py-3 text-sm text-slate-800 focus:ring-2 focus:ring-blue-600/10 focus:border-blue-600 transition-all outline-none"
                                  required
                                />
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <label className="text-[11px] font-semibold text-slate-700">Email</label>
                              <div className="relative">
                                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                <input 
                                  type="email" 
                                  value={email}
                                  onChange={(e) => setEmail(e.target.value)}
                                  placeholder="email@example.com"
                                  className="w-full bg-[#F5F8FF] border border-slate-100 rounded-xl pl-10 pr-4 py-3 text-sm text-slate-800 focus:ring-2 focus:ring-blue-600/10 focus:border-blue-600 transition-all outline-none"
                                  required
                                />
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <label className="text-[11px] font-semibold text-slate-700">No. HP</label>
                              <div className="relative">
                                <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                <input 
                                  type="tel" 
                                  value={phone}
                                  onChange={(e) => setPhone(e.target.value)}
                                  placeholder="0812..."
                                  className="w-full bg-[#F5F8FF] border border-slate-100 rounded-xl pl-10 pr-4 py-3 text-sm text-slate-800 focus:ring-2 focus:ring-blue-600/10 focus:border-blue-600 transition-all outline-none"
                                  required
                                />
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <label className="text-[11px] font-semibold text-slate-700">Password</label>
                              <div className="relative">
                                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                <input 
                                  type={showPassword ? "text" : "password"} 
                                  value={password}
                                  onChange={(e) => setPassword(e.target.value)}
                                  placeholder="••••••••"
                                  className="w-full bg-[#F5F8FF] border border-slate-100 rounded-xl pl-10 pr-10 py-3 text-sm text-slate-800 focus:ring-2 focus:ring-blue-600/10 focus:border-blue-600 transition-all outline-none tracking-widest placeholder:tracking-normal"
                                  required
                                />
                                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                                  <Eye className="w-4 h-4" />
                                </button>
                              </div>
                            </div>

                            {error && <p className="text-red-500 text-xs italic font-medium">{error}</p>}

                            <button 
                              type="submit"
                              disabled={loading}
                              className="w-full bg-[#115CBB] text-white font-bold py-3.5 rounded-xl hover:bg-blue-800 transition-colors mt-2"
                            >
                              {loading ? "Tunggu..." : "Daftar Sekarang"}
                            </button>
                          </form>

                          <p className="mt-8 text-center text-xs text-slate-500">
                            Sudah punya akun? <button onClick={() => setActiveTab('pasien')} className="text-[#0D6EFD] font-bold">Masuk</button>
                          </p>
                        </div>
                     )}
                   </motion.div>
                </AnimatePresence>
             </>
          )}
        </motion.div>

        {/* Akun Demo Card */}
        <div className="mt-4 bg-white rounded-[32px] p-6 shadow-sm border border-slate-100">
           <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-4">Akun Demo</h3>
           
           <div className="space-y-4">
              <div className="flex items-center justify-between">
                 <div className="flex gap-4 items-center">
                    <span className="text-[11px] font-bold text-[#34A853] w-12">Pasien</span>
                    <span className="text-[11px] text-slate-500">pasien@dmc-clinic.id</span>
                 </div>
                 <button onClick={() => loginAsDemo('patient')} className="flex items-center gap-1.5 text-[11px] font-bold text-[#0D6EFD] hover:text-blue-800 transition-colors">
                    <Copy className="w-3 h-3" /> Gunakan
                 </button>
              </div>
              
              <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                 <div className="flex gap-4 items-center">
                    <span className="text-[11px] font-bold text-[#0D6EFD] w-12">Dokter</span>
                    <span className="text-[11px] text-slate-500">{doctorsList.length > 0 ? doctorsList[0].email : 'dr.riza@dmc-clinic.id'}</span>
                 </div>
                 <button onClick={() => loginAsDemo('doctor')} className="flex items-center gap-1.5 text-[11px] font-bold text-[#0D6EFD] hover:text-blue-800 transition-colors">
                    <Copy className="w-3 h-3" /> Gunakan
                 </button>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                 <div className="flex gap-4 items-center">
                    <span className="text-[11px] font-bold text-[#EA4335] w-12">Admin</span>
                    <span className="text-[11px] text-slate-500">admin@dmc-clinic.id</span>
                 </div>
                 <button onClick={() => loginAsDemo('admin')} className="flex items-center gap-1.5 text-[11px] font-bold text-[#0D6EFD] hover:text-blue-800 transition-colors">
                    <Copy className="w-3 h-3" /> Gunakan
                 </button>
              </div>
           </div>
        </div>

        {/* Panel Admin Toggle */}
        <div className="mt-8 text-center pb-8">
           <button 
             onClick={() => setIsAdminView(!isAdminView)}
             className="text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors"
           >
             {isAdminView ? "Kembali ke Login User" : "Panel Admin"}
           </button>
        </div>
      </div>
    </div>
  );
}


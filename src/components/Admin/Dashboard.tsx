import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Calendar, 
  DollarSign, 
  Settings, 
  Activity, 
  Pill, 
  Download,
  Search,
  Plus,
  LogOut,
  Stethoscope,
  Trash2,
  Edit,
  Package,
  Archive
} from 'lucide-react';
import { useAuth } from '@/components/AuthContext';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { db, handleFirestoreError, OperationType } from '@/lib/firebase';
import { collection, onSnapshot, query, orderBy, setDoc, doc, deleteDoc, updateDoc, where, getDocs } from 'firebase/firestore';

const DATA_VISIT = [
  { name: 'Sen', value: 45 },
  { name: 'Sel', value: 52 },
  { name: 'Rab', value: 48 },
  { name: 'Kam', value: 61 },
  { name: 'Jum', value: 55 },
  { name: 'Sab', value: 67 },
  { name: 'Ming', value: 42 },
];

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<'dashboard' | 'doctors' | 'patients' | 'prescriptions' | 'medications' | 'inventory'>('dashboard');
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const currentDateFormatted = new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  
  const [stats, setStats] = useState({ totalPatients: 0, totalBookings: 0, totalPrescriptions: 0 });
  const [doctors, setDoctors] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [consultations, setConsultations] = useState<any[]>([]);
  const [medications, setMedications] = useState<any[]>([]);
  const [sosAlerts, setSosAlerts] = useState<any[]>([]);
  const [inventory, setInventory] = useState<any[]>([]);

  // Form State for Doctor
  const [showDocForm, setShowDocForm] = useState(false);
  const [docForm, setDocForm] = useState({ name: '', specialty: '', email: '', date: '', start: '', end: '', days: [] as string[] });

  // Form State for Medication
  const [medForm, setMedForm] = useState({ name: '', stock: '', unit: '', price: '' });

  // Form State for Pharmacy Inventory Component
  const [showInvForm, setShowInvForm] = useState(false);
  const [invForm, setInvForm] = useState({ name: '', category: 'Obat Bebas', sku: '', stock: '', minStock: '10', expirationDate: '', price: '', supplier: '' });

  const DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

  useEffect(() => {
    if (!db) return;

    // Listen to Users (Doctors & Patients)
    const unsubUsers = onSnapshot(collection(db, 'users'), (s) => {
      const docs: any[] = [];
      const pats: any[] = [];
      s.docs.forEach(d => {
        const data = d.data();
        if (data.role === 'doctor') docs.push({ id: d.id, ...data });
        if (data.role === 'patient') pats.push({ id: d.id, ...data });
      });
      setDoctors(docs);
      setPatients(pats);
      setStats(prev => ({ ...prev, totalPatients: pats.length }));
    });

    // Listen to Consultations for Prescriptions
    const unsubConsultations = onSnapshot(collection(db, 'consultations'), (s) => {
      const prescs = s.docs.map(d => ({ id: d.id, ...d.data() } as any)).filter(d => d.prescription);
      setConsultations(prescs);
      setStats(prev => ({ ...prev, totalPrescriptions: prescs.length }));
    });

    // Listen to Bookings
    const unsubBookings = onSnapshot(collection(db, 'bookings'), (s) => {
      setStats(prev => ({ ...prev, totalBookings: s.size }));
    });

    // Listen to Medications
    const unsubMedications = onSnapshot(collection(db, 'medications'), (s) => {
      setMedications(s.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    // Listen to SOS Alerts
    const unsubSos = onSnapshot(query(collection(db, 'sos_alerts'), orderBy('timestamp', 'desc')), (s) => {
      setSosAlerts(s.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    // Listen to Pharmacy & Medical supplies inventory
    const unsubInv = onSnapshot(collection(db, 'pharmacy_inventory'), (s) => {
      setInventory(s.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    
    return () => {
      unsubUsers();
      unsubConsultations();
      unsubBookings();
      unsubMedications();
      unsubSos();
      unsubInv();
    };
  }, []);

  const handleSaveDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db) return;
    try {
      const dayString = docForm.days.length > 0 ? docForm.days.join(', ') : '';
      const dateString = docForm.date ? docForm.date : '';
      const timeString = docForm.start && docForm.end ? `${docForm.start} - ${docForm.end}` : '';
      
      const scheduleParts = [];
      if (dayString) scheduleParts.push(dayString);
      if (dateString) scheduleParts.push(dateString);
      
      const scheduleString = `${scheduleParts.join(' | ')} ${timeString ? `(${timeString})` : ''}`.trim() || 'Belum diatur';

      const newId = `doc_${Date.now()}`;
      await setDoc(doc(db, 'users', newId), {
        uid: newId,
        fullName: docForm.name,
        email: docForm.email,
        specialty: docForm.specialty,
        schedule: scheduleString,
        role: 'doctor',
        available: true,
        createdAt: new Date().toISOString()
      });
      setShowDocForm(false);
      setDocForm({ name: '', specialty: '', email: '', date: '', start: '', end: '', days: [] });
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteDoctor = async (id: string) => {
    if (!db || !confirm('Yakin ingin menghapus dokter ini?')) return;
    await deleteDoc(doc(db, 'users', id));
  };

  const handleSaveMedication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db) return;
    try {
      await setDoc(doc(db, 'medications', `med_${Date.now()}`), {
        name: medForm.name,
        stock: Number(medForm.stock),
        unit: medForm.unit,
        price: Number(medForm.price) || 0,
        createdAt: new Date().toISOString()
      });
      setMedForm({ name: '', stock: '', unit: '', price: '' });
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteMedication = async (id: string) => {
    if (!db || !confirm('Yakin ingin menghapus obat ini?')) return;
    await deleteDoc(doc(db, 'medications', id));
  };

  const handleSaveInventory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db) return;
    try {
      const invId = `inv_${Date.now()}`;
      await setDoc(doc(db, 'pharmacy_inventory', invId), {
        name: invForm.name,
        category: invForm.category,
        sku: invForm.sku || `SKU-${Date.now().toString().slice(-6)}`,
        stock: Number(invForm.stock) || 0,
        minStock: Number(invForm.minStock) || 10,
        expirationDate: invForm.expirationDate || '',
        price: Number(invForm.price) || 0,
        supplier: invForm.supplier || 'DMC Supplier',
        createdAt: new Date().toISOString()
      });
      setShowInvForm(false);
      setInvForm({ name: '', category: 'Obat Bebas', sku: '', stock: '', minStock: '10', expirationDate: '', price: '', supplier: '' });
    } catch (err) {
      console.error(err);
      handleFirestoreError(err, OperationType.CREATE, 'pharmacy_inventory');
    }
  };

  const handleDeleteInventory = async (id: string) => {
    if (!db || !confirm('Yakin ingin menghapus item inventaris ini?')) return;
    try {
      await deleteDoc(doc(db, 'pharmacy_inventory', id));
    } catch (err) {
      console.error(err);
      handleFirestoreError(err, OperationType.DELETE, `pharmacy_inventory/${id}`);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col pb-24 lg:flex-row lg:pb-0 font-sans">
      {/* Sidebar */}
      <aside className="hidden lg:flex w-64 bg-white border-r border-slate-200 flex-col sticky top-0 h-screen">
        <div className="p-8 flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-200">
            <Activity className="w-6 h-6" strokeWidth={3} />
          </div>
          <div className="font-bold text-xl tracking-tight text-blue-900 leading-none">
            DMC<br/>
            <span className="text-[10px] font-medium text-slate-400 uppercase tracking-widest">Admin Site</span>
          </div>
        </div>
        
        <nav className="flex-1 px-4 space-y-2 mt-4">
          <button 
            onClick={() => setActiveTab('dashboard')}
            className={cn("w-full flex items-center justify-start gap-4 px-4 py-3.5 rounded-2xl font-bold transition-all text-sm", activeTab === 'dashboard' ? "bg-[#0D6EFD] text-white shadow-md shadow-blue-500/20" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800", "whitespace-nowrap")}
          >
            <Activity className={cn("w-5 h-5 flex-shrink-0", activeTab === 'dashboard' ? "text-white" : "text-slate-400")} /> Dashboard Terpusat
          </button>
          <button 
             onClick={() => setActiveTab('doctors')}
             className={cn("w-full flex items-center justify-start gap-4 px-4 py-3.5 rounded-2xl font-bold transition-all text-sm", activeTab === 'doctors' ? "bg-[#0D6EFD] text-white shadow-md shadow-blue-500/20" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800", "whitespace-nowrap")}
          >
            <Stethoscope className={cn("w-5 h-5 flex-shrink-0", activeTab === 'doctors' ? "text-white" : "text-slate-400")} /> Manajemen Dokter
          </button>
          <button 
             onClick={() => setActiveTab('patients')}
             className={cn("w-full flex items-center justify-start gap-4 px-4 py-3.5 rounded-2xl font-bold transition-all text-sm", activeTab === 'patients' ? "bg-[#0D6EFD] text-white shadow-md shadow-blue-500/20" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800", "whitespace-nowrap")}
          >
            <Users className={cn("w-5 h-5 flex-shrink-0", activeTab === 'patients' ? "text-white" : "text-slate-400")} /> Data & Status Pasien
          </button>
          <button 
            onClick={() => setActiveTab('prescriptions')}
            className={cn("w-full flex items-center justify-start gap-4 px-4 py-3.5 rounded-2xl font-bold transition-all text-sm", activeTab === 'prescriptions' ? "bg-[#0D6EFD] text-white shadow-md shadow-blue-500/20" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800", "whitespace-nowrap")}
          >
             <Pill className={cn("w-5 h-5 flex-shrink-0", activeTab === 'prescriptions' ? "text-white" : "text-slate-400")} /> Status Resep Dokter
          </button>
          <button 
             onClick={() => setActiveTab('medications')}
             className={cn("w-full flex items-center justify-start gap-4 px-4 py-3.5 rounded-2xl font-bold transition-all text-sm", activeTab === 'medications' ? "bg-[#0D6EFD] text-white shadow-md shadow-blue-500/20" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800", "whitespace-nowrap")}
          >
             <Package className={cn("w-5 h-5 flex-shrink-0", activeTab === 'medications' ? "text-white" : "text-slate-400")} /> Data Obat
          </button>
          <button 
             onClick={() => setActiveTab('inventory')}
             className={cn("w-full flex items-center justify-start gap-4 px-4 py-3.5 rounded-2xl font-bold transition-all text-sm", activeTab === 'inventory' ? "bg-[#0D6EFD] text-white shadow-md shadow-blue-500/20" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800", "whitespace-nowrap")}
          >
             <Archive className={cn("w-5 h-5 flex-shrink-0", activeTab === 'inventory' ? "text-white" : "text-slate-400")} /> Inventaris Farmasi
          </button>
        </nav>

        <div className="p-4 mt-auto">
           <button onClick={logout} className="w-full flex items-center gap-3 px-4 py-3 text-red-500 hover:bg-red-50 rounded-xl transition-all font-bold">
             <LogOut className="w-5 h-5" /> Logout Admin
           </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto">
        <header className="h-16 bg-white border-b border-slate-200 px-8 flex justify-between items-center sticky top-0 z-10">
          <h2 className="text-lg font-semibold text-slate-700 tracking-tight text-sm md:text-lg">
             <span className="hidden md:inline font-normal text-slate-500 capitalize mr-2">{currentDateFormatted} —</span>
             Admin Control Panel 👋
          </h2>
          <div className="flex items-center gap-4 relative">
             <button onClick={() => setShowProfileMenu(!showProfileMenu)} className="w-8 h-8 rounded-full bg-slate-900 flex items-center justify-center text-white text-xs font-bold shadow-lg cursor-pointer">
                AD
             </button>
             {showProfileMenu && (
               <div className="absolute right-0 top-full mt-2 w-48 bg-white rounded-xl shadow-xl border border-slate-100 py-2 z-50">
                  <div className="px-4 py-2 border-b border-slate-100 mb-1">
                     <p className="text-sm font-bold text-slate-800 truncate">Admin DMC</p>
                     <p className="text-[10px] text-slate-500 truncate">{user?.email}</p>
                  </div>
                  <button onClick={logout} className="w-full text-left px-4 py-2 text-sm text-red-600 font-bold hover:bg-slate-50 flex items-center gap-2">
                     <LogOut className="w-4 h-4" /> Keluar
                  </button>
               </div>
             )}
          </div>
        </header>

        <div className="p-8 lg:p-12">
          
          {activeTab === 'dashboard' && (
             <motion.div initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }}>
                {/* Active SOS Alerts */}
                {sosAlerts.filter(s => s.status === 'active').length > 0 && (
                   <div className="mb-8 space-y-3">
                      {sosAlerts.filter(s => s.status === 'active').map(sos => (
                         <motion.div 
                            key={sos.id}
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            className="bg-red-50 border-2 border-red-500 rounded-3xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-lg shadow-red-100"
                         >
                            <div className="flex items-center gap-4">
                               <div className="w-12 h-12 bg-red-500 text-white rounded-full flex items-center justify-center font-bold text-xl">
                                  🚨
                               </div>
                               <div>
                                  <h4 className="text-red-900 font-extrabold text-sm uppercase tracking-tight flex items-center gap-2">
                                     PANGGILAN DARURAT (SOS ALERT)
                                  </h4>
                                  <p className="text-red-700 text-xs font-semibold mt-0.5">
                                     {sos.patientName} ({sos.patientPhone || 'Tidak ada No. HP'}) memerlukan bantuan darurat segera!
                                  </p>
                                  {sos.location && (
                                     <a 
                                        href={`https://www.google.com/maps/search/?api=1&query=${sos.location.latitude},${sos.location.longitude}`}
                                        target="_blank" 
                                        rel="noopener noreferrer"
                                        className="text-blue-700 underline text-xs font-bold mt-1.5 inline-flex items-center gap-1 hover:text-blue-900"
                                     >
                                        📍 Buka Lokasi di Google Maps ({sos.location.latitude.toFixed(5)}, {sos.location.longitude.toFixed(5)})
                                     </a>
                                  )}
                               </div>
                            </div>
                            <div>
                               <button 
                                  onClick={async () => {
                                     if (!db) return;
                                     await updateDoc(doc(db, 'sos_alerts', sos.id), { status: 'resolved' });
                                  }}
                                  className="bg-red-600 hover:bg-red-700 text-white font-bold px-4 py-3 rounded-xl text-xs uppercase cursor-pointer"
                               >
                                  Tandai Selesai
                               </button>
                            </div>
                         </motion.div>
                      ))}
                   </div>
                )}

                {/* Stats Grid */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-10">
                   {[
                     { label: 'Total Patient', value: stats.totalPatients, icon: Users, color: 'text-blue-600', bg: 'bg-blue-50' },
                     { label: 'Active Booking', value: stats.totalBookings, icon: Calendar, color: 'text-indigo-600', bg: 'bg-indigo-50' },
                     { label: 'Total Resep', value: stats.totalPrescriptions, icon: Pill, color: 'text-emerald-600', bg: 'bg-emerald-50' },
                     { label: 'Doctors Active', value: doctors.length, icon: Stethoscope, color: 'text-rose-600', bg: 'bg-rose-50' },
                   ].map((stat, i) => (
                     <div key={i} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
                       <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center mb-4 transition-transform", stat.bg)}>
                         <stat.icon className={stat.color} />
                       </div>
                       <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">{stat.label}</p>
                       <h3 className="text-3xl font-extrabold text-slate-900 tracking-tight">{stat.value}</h3>
                     </div>
                   ))}
                </div>

                <div className="flex flex-col lg:flex-row gap-6 mb-10">
                   <div className="bg-white p-8 rounded-[32px] border border-slate-200 shadow-sm w-full lg:w-1/2">
                      <h3 className="font-bold text-slate-800 mb-8 border-b border-slate-100 pb-4">Weekly Patient Visit</h3>
                      <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={DATA_VISIT}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                            <XAxis dataKey="name" axisLine={false} tickLine={false} style={{ fontSize: 10, fontWeight: 600, color: '#94A3B8' }} />
                            <Tooltip cursor={{ fill: 'transparent' }} contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }} />
                            <Bar dataKey="value" fill="#2563EB" radius={[6, 6, 0, 0]} barSize={24} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                   </div>

                   <div className="bg-white p-8 rounded-[32px] border border-slate-200 shadow-sm w-full lg:w-1/2">
                      <h3 className="font-bold text-slate-800 mb-2">Riwayat Panggilan Darurat (SOS)</h3>
                      <p className="text-xs text-slate-400 mb-4 pb-2 border-b border-slate-100">Daftar alert emergency yang terpantau real-time dari koordinat GPS pasien</p>
                      
                      <div className="overflow-auto max-h-64 border border-slate-100 rounded-xl">
                         <table className="w-full text-left whitespace-nowrap text-sm">
                            <thead>
                               <tr className="bg-slate-50 border-b border-slate-100 text-xs uppercase text-slate-500 font-bold">
                                  <th className="p-3">Waktu</th>
                                  <th className="p-3">Nama Pasien</th>
                                  <th className="p-3">Lokasi (GPS)</th>
                                  <th className="p-3">Status</th>
                               </tr>
                            </thead>
                            <tbody>
                               {sosAlerts.map(sos => (
                                  <tr key={sos.id} className="border-b border-slate-50 hover:bg-slate-50 last:border-0">
                                     <td className="p-3 text-xs text-slate-400">
                                        {new Date(sos.timestamp).toLocaleString('id-ID')}
                                     </td>
                                     <td className="p-3 font-bold text-slate-800 text-xs">
                                        {sos.patientName}
                                     </td>
                                     <td className="p-3 text-xs">
                                        {sos.location ? (
                                           <a 
                                              href={`https://www.google.com/maps/search/?api=1&query=${sos.location.latitude},${sos.location.longitude}`}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="text-blue-600 hover:underline font-semibold"
                                           >
                                              {sos.location.latitude.toFixed(5)}, {sos.location.longitude.toFixed(5)}
                                           </a>
                                        ) : 'No GPS'}
                                     </td>
                                     <td className="p-3">
                                        <span className={cn(
                                           "px-2 py-0.5 rounded-full text-[9px] font-bold uppercase",
                                           sos.status === 'active' ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-500"
                                        )}>
                                           {sos.status === 'active' ? 'AKTIF' : 'TERPANDU'}
                                        </span>
                                     </td>
                                  </tr>
                               ))}
                               {sosAlerts.length === 0 && (
                                  <tr><td colSpan={4} className="p-6 text-center text-slate-400 font-semibold text-xs">Belum ada panggilan SOS darurat</td></tr>
                               )}
                            </tbody>
                         </table>
                      </div>
                   </div>
                </div>

                <div className="border border-slate-200 bg-white rounded-3xl p-6 shadow-sm mb-10 max-w-full overflow-hidden">
                   <div className="flex justify-between items-center mb-6">
                      <div>
                        <h3 className="text-xl font-bold text-slate-800">Akses Cepat: Manajemen Dokter</h3>
                        <p className="text-sm text-slate-500">Tambah akun dokter dan atur jadwal (Sinkron)</p>
                      </div>
                      <button onClick={() => setShowDocForm(!showDocForm)} className="bg-blue-600 text-white px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 hover:bg-blue-700 transition-colors shadow-sm">
                         <Plus className="w-4 h-4" /> {showDocForm ? 'Tutup Form' : 'Tambah Baru'}
                      </button>
                   </div>

                   {showDocForm && (
                      <form onSubmit={handleSaveDoctor} className="bg-slate-50 p-6 rounded-2xl border border-slate-200 mb-6 space-y-4">
                         <h4 className="font-bold text-slate-700 border-b border-slate-200 pb-3 mb-4">Input Data Dokter</h4>
                         <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="space-y-1.5 col-span-2">
                               <label className="text-xs font-semibold text-slate-600">Nama & Gelar</label>
                               <input required type="text" value={docForm.name} onChange={e => setDocForm({...docForm, name: e.target.value})} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white" placeholder="Dr. Riza, Sp.PD" />
                            </div>
                            <div className="space-y-1.5 col-span-2">
                               <label className="text-xs font-semibold text-slate-600">Spesialisasi</label>
                               <input required type="text" value={docForm.specialty} onChange={e => setDocForm({...docForm, specialty: e.target.value})} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white" placeholder="Spesialis Penyakit Dalam" />
                            </div>
                            <div className="space-y-1.5 col-span-2">
                               <label className="text-xs font-semibold text-slate-600">Email Akun (Login)</label>
                               <input required type="email" value={docForm.email} onChange={e => setDocForm({...docForm, email: e.target.value})} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white" placeholder="dr.riza@dmc-clinic.id" />
                            </div>
                            <div className="space-y-1.5 col-span-2">
                               <label className="text-xs font-semibold text-slate-600">Tanggal Spesifik (Ops.)</label>
                               <input type="date" value={docForm.date} onChange={e => setDocForm({...docForm, date: e.target.value})} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white" />
                            </div>
                            <div className="space-y-1.5 col-span-4">
                               <label className="text-xs font-semibold text-slate-600">Hari Piket Rutin</label>
                               <div className="flex flex-wrap gap-2">
                                  {DAYS.map(day => (
                                     <label key={day} className="flex items-center gap-1.5 text-xs bg-white border border-slate-300 px-3 py-1.5 rounded-lg cursor-pointer hover:bg-slate-100">
                                        <input type="checkbox" checked={docForm.days.includes(day)} onChange={(e) => {
                                             if (e.target.checked) setDocForm(p => ({...p, days: [...p.days, day]}));
                                             else setDocForm(p => ({...p, days: p.days.filter(d => d !== day)}));
                                          }} />
                                        <span className="font-medium text-slate-700">{day}</span>
                                     </label>
                                  ))}
                               </div>
                            </div>
                            <div className="space-y-1.5 col-span-2">
                               <label className="text-xs font-semibold text-slate-600">Jam Mulai</label>
                               <input required type="time" value={docForm.start} onChange={e => setDocForm({...docForm, start: e.target.value})} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white" />
                            </div>
                            <div className="space-y-1.5 col-span-2">
                               <label className="text-xs font-semibold text-slate-600">Jam Selesai</label>
                               <input required type="time" value={docForm.end} onChange={e => setDocForm({...docForm, end: e.target.value})} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white" />
                            </div>
                         </div>
                         <div className="pt-2">
                            <button type="submit" className="bg-emerald-500 text-white font-bold px-6 py-2 rounded-lg text-sm hover:bg-emerald-600">Simpan Akun Dokter</button>
                         </div>
                      </form>
                   )}

                   <div className="overflow-auto border border-slate-100 rounded-xl">
                      <table className="w-full text-left whitespace-nowrap">
                         <thead>
                            <tr className="bg-slate-50 border-b border-slate-100 text-xs uppercase text-slate-500 font-bold">
                               <th className="p-3">Data Dokter</th>
                               <th className="p-3">Login</th>
                               <th className="p-3">Jadwal</th>
                               <th className="p-3 text-right">Aksi</th>
                            </tr>
                         </thead>
                         <tbody className="text-sm">
                            {doctors.map(doc => (
                               <tr key={doc.id} className="border-b border-slate-50 hover:bg-slate-50 last:border-0">
                                  <td className="p-3">
                                    <div className="font-bold text-slate-800">{doc.fullName}</div>
                                    <div className="text-xs text-slate-500">{doc.specialty || '-'}</div>
                                  </td>
                                  <td className="p-3 text-blue-600 text-xs">{doc.email}</td>
                                  <td className="p-3 text-xs text-slate-600 truncate max-w-[200px]">{doc.schedule || '-'}</td>
                                  <td className="p-3 text-right">
                                     <button onClick={() => handleDeleteDoctor(doc.id)} className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg">
                                        <Trash2 className="w-4 h-4" />
                                     </button>
                                  </td>
                               </tr>
                            ))}
                            {doctors.length === 0 && (
                               <tr><td colSpan={4} className="p-6 text-center text-slate-400">Belum ada dokter terdaftar</td></tr>
                            )}
                         </tbody>
                      </table>
                   </div>
                </div>
             </motion.div>
          )}

          {activeTab === 'doctors' && (
             <motion.div initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }}>
                <div className="flex justify-between items-center mb-6">
                   <div>
                     <h3 className="text-2xl font-bold text-slate-800">Manajemen Dokter</h3>
                     <p className="text-sm text-slate-500">Tambah, hapus, dan atur jadwal piket dokter</p>
                   </div>
                   <button onClick={() => setShowDocForm(!showDocForm)} className="bg-blue-600 text-white px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 hover:bg-blue-700 transition-colors shadow-lg shadow-blue-200">
                      <Plus className="w-5 h-5" /> {showDocForm ? 'Batal' : 'Tambah Dokter'}
                   </button>
                </div>

                {showDocForm && (
                   <form onSubmit={handleSaveDoctor} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm mb-8 space-y-4 max-w-xl">
                      <h4 className="font-bold text-slate-700 border-b border-slate-100 pb-3 mb-4">Input Data Dokter Baru</h4>
                      <div className="grid grid-cols-2 gap-4">
                         <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-slate-600">Nama Lengkap & Gelar</label>
                            <input required type="text" value={docForm.name} onChange={e => setDocForm({...docForm, name: e.target.value})} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" placeholder="Dr. Riza, Sp.PD" />
                         </div>
                         <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-slate-600">Spesialisasi</label>
                            <input required type="text" value={docForm.specialty} onChange={e => setDocForm({...docForm, specialty: e.target.value})} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" placeholder="Spesialis Penyakit Dalam" />
                         </div>
                         <div className="space-y-1.5 col-span-2 md:col-span-1">
                            <label className="text-xs font-semibold text-slate-600">Email Akun (Login)</label>
                            <input required type="email" value={docForm.email} onChange={e => setDocForm({...docForm, email: e.target.value})} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" placeholder="dr.riza@dmc-clinic.id" />
                         </div>
                         <div className="space-y-1.5 col-span-2 md:col-span-1">
                            <label className="text-xs font-semibold text-slate-600">Tanggal Piket Spesifik (Opsional)</label>
                            <input type="date" value={docForm.date} onChange={e => setDocForm({...docForm, date: e.target.value})} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" />
                         </div>
                         <div className="space-y-1.5 col-span-2">
                            <label className="text-xs font-semibold text-slate-600">Hari Piket Rutin (Senin - Minggu)</label>
                            <div className="flex flex-wrap gap-2">
                               {DAYS.map(day => (
                                  <label key={day} className="flex items-center gap-1.5 text-sm bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg cursor-pointer hover:bg-slate-100">
                                     <input 
                                       type="checkbox" 
                                       checked={docForm.days.includes(day)}
                                       onChange={(e) => {
                                          if (e.target.checked) setDocForm(p => ({...p, days: [...p.days, day]}));
                                          else setDocForm(p => ({...p, days: p.days.filter(d => d !== day)}));
                                       }}
                                     />
                                     <span className="font-medium text-slate-700">{day}</span>
                                  </label>
                               ))}
                            </div>
                         </div>
                         <div className="space-y-1.5 col-span-1">
                            <label className="text-xs font-semibold text-slate-600">Jam Mulai</label>
                            <input required type="time" value={docForm.start} onChange={e => setDocForm({...docForm, start: e.target.value})} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" />
                         </div>
                         <div className="space-y-1.5 col-span-1">
                            <label className="text-xs font-semibold text-slate-600">Jam Selesai</label>
                            <input required type="time" value={docForm.end} onChange={e => setDocForm({...docForm, end: e.target.value})} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" />
                         </div>
                      </div>
                      <div className="pt-2">
                         <button type="submit" className="bg-emerald-500 text-white font-bold px-6 py-2 rounded-lg hover:bg-emerald-600">Simpan Akun Dokter</button>
                      </div>
                   </form>
                )}

                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                   <table className="w-full text-left border-collapse">
                      <thead>
                         <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500 font-bold">
                            <th className="p-4">Nama Dokter</th>
                            <th className="p-4">Spesialisasi</th>
                            <th className="p-4">Email</th>
                            <th className="p-4">Jadwal Piket</th>
                            <th className="p-4 text-right">Aksi</th>
                         </tr>
                      </thead>
                      <tbody className="text-sm">
                         {doctors.map(doc => (
                            <tr key={doc.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                               <td className="p-4 font-bold text-slate-800">{doc.fullName}</td>
                               <td className="p-4 text-slate-600">{doc.specialty || '-'}</td>
                               <td className="p-4 text-blue-600">{doc.email}</td>
                               <td className="p-4 text-slate-600 font-medium">{doc.schedule || '-'}</td>
                               <td className="p-4 text-right">
                                  <button onClick={() => handleDeleteDoctor(doc.id)} className="p-2 text-red-500 hover:bg-red-50 rounded-lg">
                                     <Trash2 className="w-4 h-4" />
                                  </button>
                               </td>
                            </tr>
                         ))}
                         {doctors.length === 0 && (
                            <tr><td colSpan={5} className="p-8 text-center text-slate-400">Belum ada data dokter</td></tr>
                         )}
                      </tbody>
                   </table>
                </div>
             </motion.div>
          )}

          {activeTab === 'patients' && (
             <motion.div initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }}>
                <div className="mb-6">
                   <h3 className="text-2xl font-bold text-slate-800">Data & Status Pasien</h3>
                   <p className="text-sm text-slate-500">Melihat daftar seluruh pasien terdaftar dan jumlahnya</p>
                </div>
                
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                   <table className="w-full text-left border-collapse">
                      <thead>
                         <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500 font-bold">
                            <th className="p-4">Nama Pasien</th>
                            <th className="p-4">Email</th>
                            <th className="p-4">No. HP</th>
                            <th className="p-4">Status / Role</th>
                            <th className="p-4">Tanggal Daftar</th>
                         </tr>
                      </thead>
                      <tbody className="text-sm">
                         {patients.map(p => (
                            <tr key={p.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                               <td className="p-4 font-bold text-slate-800">{p.fullName}</td>
                               <td className="p-4 text-slate-600">{p.email}</td>
                               <td className="p-4 text-slate-600">{p.phone || '-'}</td>
                               <td className="p-4"><span className="bg-emerald-100 text-emerald-700 px-2.5 py-1 rounded-md text-xs font-bold uppercase">Terdaftar</span></td>
                               <td className="p-4 text-slate-500">{new Date(p.createdAt).toLocaleDateString('id-ID')}</td>
                            </tr>
                         ))}
                         {patients.length === 0 && (
                            <tr><td colSpan={5} className="p-8 text-center text-slate-400">Belum ada data pasien</td></tr>
                         )}
                      </tbody>
                   </table>
                </div>
             </motion.div>
          )}

          {activeTab === 'prescriptions' && (
             <motion.div initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }}>
                <div className="mb-6">
                   <h3 className="text-2xl font-bold text-slate-800">Log Resep & Diagnosis</h3>
                   <p className="text-sm text-slate-500">Melihat status resep obat yang telah diberikan oleh dokter</p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                   <table className="w-full text-left border-collapse">
                      <thead>
                         <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500 font-bold">
                            <th className="p-4">Waktu</th>
                            <th className="p-4">ID Pasien</th>
                            <th className="p-4">Diagnosis</th>
                            <th className="p-4">Isi Resep Obat</th>
                            <th className="p-4">Status Farmasi</th>
                         </tr>
                      </thead>
                      <tbody className="text-sm">
                         {consultations.map(c => (
                            <tr key={c.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                               <td className="p-4 text-slate-500">{new Date(c.createdAt || Date.now()).toLocaleDateString('id-ID')}</td>
                               <td className="p-4 font-bold text-slate-800">{c.patientId || c.id}</td>
                               <td className="p-4 text-slate-600 font-medium">{c.diagnosis || '-'}</td>
                               <td className="p-4 text-amber-700 font-mono text-xs max-w-xs truncate">{JSON.stringify(c.prescription).replace(/[\[\]"]/g, '')}</td>
                               <td className="p-4"><span className="bg-blue-100 text-blue-700 px-2.5 py-1 rounded-md text-xs font-bold">Resep Masuk</span></td>
                            </tr>
                         ))}
                         {consultations.length === 0 && (
                            <tr><td colSpan={5} className="p-8 text-center text-slate-400">Belum ada data resep dari layanan Chat/Video Call</td></tr>
                         )}
                      </tbody>
                   </table>
                </div>
             </motion.div>
          )}

          {activeTab === 'medications' && (
             <motion.div initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }}>
                <div className="flex justify-between items-center mb-6">
                   <div>
                     <h3 className="text-2xl font-bold text-slate-800">Inventory Obat</h3>
                     <p className="text-sm text-slate-500">Kelola stok dan harga obat</p>
                   </div>
                </div>

                <form onSubmit={handleSaveMedication} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm mb-8 space-y-4 max-w-2xl">
                   <h4 className="font-bold text-slate-700 border-b border-slate-100 pb-3 mb-4">Input Data Obat Baru</h4>
                   <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="space-y-1.5 col-span-2 lg:col-span-1">
                         <label className="text-xs font-semibold text-slate-600">Nama Obat</label>
                         <input required type="text" value={medForm.name} onChange={e => setMedForm({...medForm, name: e.target.value})} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" placeholder="Paracetamol" />
                      </div>
                      <div className="space-y-1.5 col-span-1">
                         <label className="text-xs font-semibold text-slate-600">Jumlah / Stok</label>
                         <input required type="number" min="0" value={medForm.stock} onChange={e => setMedForm({...medForm, stock: e.target.value})} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" placeholder="100" />
                      </div>
                      <div className="space-y-1.5 col-span-1">
                         <label className="text-xs font-semibold text-slate-600">Satuan</label>
                         <input required type="text" value={medForm.unit} onChange={e => setMedForm({...medForm, unit: e.target.value})} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" placeholder="Strip / Tablet" />
                      </div>
                      <div className="space-y-1.5 col-span-2 lg:col-span-1">
                         <label className="text-xs font-semibold text-slate-600">Harga (Rp)</label>
                         <input required type="number" min="0" value={medForm.price} onChange={e => setMedForm({...medForm, price: e.target.value})} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" placeholder="5000" />
                      </div>
                   </div>
                   <div className="pt-2">
                      <button type="submit" className="bg-emerald-500 text-white font-bold px-6 py-2 rounded-lg hover:bg-emerald-600">Simpan Obat</button>
                   </div>
                </form>

                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                   <table className="w-full text-left border-collapse">
                      <thead>
                         <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500 font-bold">
                            <th className="p-4">Nama Obat</th>
                            <th className="p-4">Stok</th>
                            <th className="p-4">Satuan</th>
                            <th className="p-4">Harga</th>
                            <th className="p-4 text-right">Aksi</th>
                         </tr>
                      </thead>
                      <tbody className="text-sm">
                         {medications.map(m => (
                            <tr key={m.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                               <td className="p-4 font-bold text-slate-800">{m.name}</td>
                               <td className="p-4 text-emerald-600 font-bold">{m.stock}</td>
                               <td className="p-4 text-slate-600">{m.unit}</td>
                               <td className="p-4 text-slate-600">Rp {m.price?.toLocaleString('id-ID')}</td>
                               <td className="p-4 text-right">
                                  <button onClick={() => handleDeleteMedication(m.id)} className="p-2 text-red-500 hover:bg-red-50 rounded-lg">
                                     <Trash2 className="w-4 h-4" />
                                  </button>
                               </td>
                            </tr>
                         ))}
                         {medications.length === 0 && (
                            <tr><td colSpan={5} className="p-8 text-center text-slate-400">Belum ada data obat</td></tr>
                         )}
                      </tbody>
                   </table>
                </div>
             </motion.div>
          )}

        </div>
      </main>

           {activeTab === 'inventory' && (
              <motion.div initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }}>
                 <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                    <div>
                      <h3 className="text-2xl font-bold text-slate-800">Manajemen Inventaris Apotek & Alat Medis</h3>
                      <p className="text-sm text-slate-500">Pantau pasokan medis, ambang batas minimum, dan masa kedaluwarsa</p>
                    </div>
                    <button 
                      onClick={() => setShowInvForm(!showInvForm)} 
                      className="bg-blue-600 text-white px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 hover:bg-blue-700 transition-all shadow-sm active:scale-95 cursor-pointer"
                    >
                       <Plus className="w-5 h-5" /> {showInvForm ? 'Metode Ringkas' : 'Tambah Pasokan Medis'}
                    </button>
                 </div>

                 {/* Grid Analisis Pasokan */}
                 <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                    <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
                       <div className="text-slate-400 text-[10px] font-bold uppercase tracking-widest mb-1 font-sans">Merek Dagang & Alkes</div>
                       <div className="text-2xl font-black text-slate-800">{inventory.length} Item</div>
                       <p className="text-xs text-slate-400 mt-1 font-sans">Total ragam komoditas medis aktif</p>
                    </div>
                    <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm border-l-4 border-l-amber-500">
                       <div className="text-slate-400 text-[10px] font-bold uppercase tracking-widest mb-1 font-sans">Peringatan Kritis Stok</div>
                       <div className="text-2xl font-black text-amber-600">
                         {inventory.filter(i => Number(i.stock) <= Number(i.minStock || 10)).length} Item
                       </div>
                       <p className="text-xs text-slate-400 mt-1 font-sans">Stok di bawah ambang batas aman</p>
                    </div>
                    <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm border-l-4 border-l-rose-500 animate-none">
                       <div className="text-slate-400 text-[10px] font-bold uppercase tracking-widest mb-1 font-sans">Masa Kedaluwarsa Kritis</div>
                       <div className="text-2xl font-black text-rose-600">
                         {inventory.filter(i => {
                           if (!i.expirationDate) return false;
                           const exp = new Date(i.expirationDate);
                           const days = Math.ceil((exp.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                           return days < 90;
                         }).length} Item
                       </div>
                       <p className="text-xs text-slate-400 mt-1 font-sans">Kedaluwarsa atau kurang dari 90 hari</p>
                    </div>
                 </div>

                 {showInvForm && (
                    <form onSubmit={handleSaveInventory} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm mb-8 space-y-4">
                       <h4 className="font-bold text-slate-700 border-b border-slate-100 pb-3 mb-4">Form Registrasi Pasokan Medis</h4>
                       <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                          <div className="space-y-1.5 md:col-span-2">
                             <label className="text-xs font-semibold text-slate-600 font-sans">Nama Barang / Obat</label>
                             <input required type="text" value={invForm.name} onChange={e => setInvForm({...invForm, name: e.target.value})} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-slate-50 focus:bg-white text-slate-800" placeholder="Amoxilin 500mg / Jarum Suntik 3cc" />
                          </div>
                          <div className="space-y-1.5 font-sans">
                             <label className="text-xs font-semibold text-slate-600">Kategori</label>
                             <select value={invForm.category} onChange={e => setInvForm({...invForm, category: e.target.value})} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-slate-50 focus:bg-white text-slate-800">
                                <option value="Obat Bebas">Obat Bebas</option>
                                <option value="Obat Keras">Obat Keras (Rx)</option>
                                <option value="Alat Medis">Alat Medis / Disposable</option>
                                <option value="Alkes">Alat Kesehatan</option>
                                <option value="Cairan & Infus">Cairan & Infus</option>
                             </select>
                          </div>
                          <div className="space-y-1.5 font-sans">
                             <label className="text-xs font-semibold text-slate-600">Kode SKU / Batch (Opsional)</label>
                             <input type="text" value={invForm.sku} onChange={e => setInvForm({...invForm, sku: e.target.value})} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-slate-50 focus:bg-white text-slate-800" placeholder="SKU-88221" />
                          </div>

                          <div className="space-y-1.5 font-sans">
                             <label className="text-xs font-semibold text-slate-600">Jumlah Pasokan</label>
                             <input required type="number" min="0" value={invForm.stock} onChange={e => setInvForm({...invForm, stock: e.target.value})} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-slate-50 focus:bg-white text-slate-800" placeholder="100" />
                          </div>
                          <div className="space-y-1.5 font-sans">
                             <label className="text-xs font-semibold text-slate-600">Ambang Batas Minimum</label>
                             <input required type="number" min="1" value={invForm.minStock} onChange={e => setInvForm({...invForm, minStock: e.target.value})} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-slate-50 focus:bg-white text-slate-800" placeholder="10" />
                          </div>
                          <div className="space-y-1.5 font-sans">
                             <label className="text-xs font-semibold text-slate-600">Tanggal Kedaluwarsa</label>
                             <input required type="date" value={invForm.expirationDate} onChange={e => setInvForm({...invForm, expirationDate: e.target.value})} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-slate-50 focus:bg-white text-slate-800" />
                          </div>
                          <div className="space-y-1.5 font-sans">
                             <label className="text-xs font-semibold text-slate-600">Harga Satuan (Rp)</label>
                             <input required type="number" min="0" value={invForm.price} onChange={e => setInvForm({...invForm, price: e.target.value})} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-slate-50 focus:bg-white text-slate-800" placeholder="15000" />
                          </div>

                          <div className="space-y-1.5 md:col-span-4 font-sans">
                             <label className="text-xs font-semibold text-slate-600">Pemasok / Supplier</label>
                             <input type="text" value={invForm.supplier} onChange={e => setInvForm({...invForm, supplier: e.target.value})} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-slate-50 focus:bg-white text-slate-800" placeholder="PT. Kimia Farma Trading & Distribution" />
                          </div>
                       </div>
                       <div className="pt-2 flex justify-end gap-3 font-sans">
                          <button type="button" onClick={() => setShowInvForm(false)} className="px-4 py-2 text-sm font-semibold text-slate-500 rounded-lg hover:bg-slate-100 cursor-pointer">Batal</button>
                          <button type="submit" className="bg-emerald-500 text-white font-bold px-6 py-2 rounded-lg hover:bg-emerald-600 shadow-sm cursor-pointer">Simpan ke Inventaris</button>
                       </div>
                    </form>
                 )}

                 <div className="bg-white border border-slate-200/80 rounded-2xl shadow-sm overflow-hidden mb-10">
                    <table className="w-full text-left border-collapse">
                       <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500 font-bold font-sans">
                             <th className="p-4">Nama & Kategori</th>
                             <th className="p-4">SKU / Batch</th>
                             <th className="p-4">Stock</th>
                             <th className="p-4">Tgl Kedaluwarsa</th>
                             <th className="p-4">Pemasok</th>
                             <th className="p-4">Harga Satuan</th>
                             <th className="p-4 text-right font-sans">Aksi & Restock</th>
                          </tr>
                       </thead>
                       <tbody className="text-sm">
                          {inventory.map(item => {
                            const isLow = Number(item.stock) <= Number(item.minStock || 10);
                            const isExpiredItem = item.expirationDate && new Date(item.expirationDate).getTime() < Date.now();
                            const isSoonExpiry = !isExpiredItem && item.expirationDate && (new Date(item.expirationDate).getTime() - Date.now()) < (90 * 60 * 60 * 24 * 1000);

                            return (
                              <tr key={item.id} className={cn("border-b border-slate-100 last:border-0 hover:bg-slate-50/55", isLow ? 'bg-amber-50/30' : '', isExpiredItem ? 'bg-rose-50/20' : '')}>
                                 <td className="p-4">
                                    <div className="font-bold text-slate-850 flex items-center gap-1.5">
                                       {item.name}
                                       {isExpiredItem && <span className="bg-rose-100 text-rose-700 text-[8px] font-bold px-1.5 py-0.5 rounded uppercase font-sans">EXPIRED</span>}
                                    </div>
                                    <span className="text-xs bg-slate-100 text-slate-600 px-2.5 py-0.5 rounded-full mt-1.5 inline-block font-medium">
                                       {item.category || 'Medis'}
                                    </span>
                                 </td>
                                 <td className="p-4 text-slate-500 font-mono text-xs">{item.sku || '-'}</td>
                                 <td className="p-4">
                                    <span className={cn("font-bold text-base", isLow ? 'text-amber-600' : 'text-emerald-600')}>
                                       {item.stock}
                                    </span>
                                    <p className="text-[10px] text-slate-400 font-sans">Min. {item.minStock || 10}</p>
                                    {isLow && (
                                      <span className="text-[9px] text-amber-500 font-bold block mt-0.5 animate-pulse font-sans">Lakukan Restock!</span>
                                    )}
                                 </td>
                                 <td className="p-4 font-sans">
                                    <span className={cn("font-medium", isExpiredItem ? 'text-rose-600 line-through' : isSoonExpiry ? 'text-amber-600' : 'text-slate-700')}>
                                      {item.expirationDate ? new Date(item.expirationDate).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) : '-'}
                                    </span>
                                    {isSoonExpiry && (
                                       <p className="text-[9px] font-bold text-amber-500 mt-0.5">Masa simpan &lt; 90 hari</p>
                                    )}
                                 </td>
                                 <td className="p-4 text-xs text-slate-500 font-semibold font-sans">{item.supplier || '-'}</td>
                                 <td className="p-4 text-slate-700 font-bold font-sans">Rp {item.price?.toLocaleString('id-ID') || '0'}</td>
                                 <td className="p-4 text-right">
                                    <div className="flex items-center justify-end gap-2 font-sans">
                                       <button 
                                         onClick={async () => {
                                           if (!db) return;
                                           try {
                                              await updateDoc(doc(db, 'pharmacy_inventory', item.id), {
                                                stock: Number(item.stock || 0) + 50
                                              });
                                           } catch (err) {
                                              console.error(err);
                                           }
                                         }}
                                         className="bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-2.5 py-1.5 rounded text-[10px] font-bold cursor-pointer transition-colors"
                                         title="Tambah 50 stok"
                                       >
                                         +50
                                       </button>
                                       <button 
                                         onClick={async () => {
                                           if (!db) return;
                                           try {
                                              await updateDoc(doc(db, 'pharmacy_inventory', item.id), {
                                                stock: Number(item.stock || 0) + 100
                                              });
                                           } catch (err) {
                                              console.error(err);
                                           }
                                         }}
                                         className="bg-blue-50 text-blue-700 hover:bg-blue-105 px-2.5 py-1.5 rounded text-[10px] font-bold cursor-pointer transition-colors"
                                         title="Tambah 100 stok"
                                       >
                                         +100
                                       </button>
                                       <button 
                                         onClick={() => handleDeleteInventory(item.id)} 
                                         className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer transition-colors"
                                         title="Hapus"
                                       >
                                          <Trash2 className="w-4 h-4" />
                                       </button>
                                    </div>
                                 </td>
                              </tr>
                            );
                          })}
                          {inventory.length === 0 && (
                             <tr><td colSpan={7} className="p-8 text-center text-slate-400 font-semibold">Tabel Inventaris Kosong. Klik 'Tambah Pasokan Medis' untuk mendaftarkan bahan apotek.</td></tr>
                          )}
                       </tbody>
                    </table>
                 </div>
              </motion.div>
           )}

      {/* Mobile Bottom Nav */}
      <nav className="lg:hidden fixed bottom-4 left-4 right-4 bg-white border border-slate-200 px-4 py-3 flex justify-between items-center z-40 rounded-2xl shadow-[0_10px_40px_rgb(0,0,0,0.1)] overflow-x-auto hide-scroll">
        <div className="flex gap-4 sm:justify-between sm:w-full w-max">
           <button onClick={() => setActiveTab('dashboard')} className={cn("flex flex-col items-center gap-1 min-w-[48px]", activeTab === 'dashboard' ? "text-blue-600" : "text-slate-400")}>
             <Activity className="w-5 h-5" />
             <span className="text-[9px] font-bold">Resepsionis</span>
           </button>
           <button onClick={() => setActiveTab('doctors')} className={cn("flex flex-col items-center gap-1 min-w-[48px]", activeTab === 'doctors' ? "text-blue-600" : "text-slate-400")}>
             <Stethoscope className="w-5 h-5" />
             <span className="text-[9px] font-bold">Dokter</span>
           </button>
           <button onClick={() => setActiveTab('patients')} className={cn("flex flex-col items-center gap-1 min-w-[48px]", activeTab === 'patients' ? "text-blue-600" : "text-slate-400")}>
             <Users className="w-5 h-5" />
             <span className="text-[9px] font-bold">Pasien</span>
           </button>
           <button onClick={() => setActiveTab('prescriptions')} className={cn("flex flex-col items-center gap-1 min-w-[48px]", activeTab === 'prescriptions' ? "text-blue-600" : "text-slate-400")}>
             <Pill className="w-5 h-5" />
             <span className="text-[9px] font-bold">Resep</span>
           </button>
           <button onClick={() => setActiveTab('medications')} className={cn("flex flex-col items-center gap-1 min-w-[48px]", activeTab === 'medications' ? "text-blue-600" : "text-slate-400")}>
             <Pill className="w-5 h-5" />
             <span className="text-[9px] font-bold">Obat</span>
           </button>
           <button onClick={() => setActiveTab('inventory')} className={cn("flex flex-col items-center gap-1 min-w-[48px]", activeTab === 'inventory' ? "text-blue-600" : "text-slate-400")}>
             <Package className="w-5 h-5" />
             <span className="text-[9px] font-bold">Apotek</span>
           </button>
        </div>
      </nav>
    </div>
  );
}

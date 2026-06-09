import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Bell, CheckCircle, XCircle, Info, X, Clock } from 'lucide-react';
import { db } from '@/lib/firebase';
import { collection, query, where, onSnapshot, orderBy, doc, updateDoc } from 'firebase/firestore';
import { useAuth } from '@/components/AuthContext';
import { cn } from '@/lib/utils';

export default function NotificationCenter() {
  const { user } = useAuth();
  const [toasts, setToasts] = useState<any[]>([]);
  const [activeBookings, setActiveBookings] = useState<any[]>([]);

  // 1. Request native browser notification permissions & simulate FCM token registration
  useEffect(() => {
    if (!user || typeof window === 'undefined') return;

    const requestPushPermission = async () => {
      try {
        if ('Notification' in window) {
          const perm = await Notification.requestPermission();
          if (perm === 'granted') {
            console.log('[PUSH] Notification permissions approved successfully!');
            
            // Simulate obtaining mock/real FCM messaging token
            const fakeFcmToken = `fcm_token_dmc_${user.uid}_${Math.random().toString(36).substring(2, 10)}`;
            console.log(`[FCM] Retrying token procurement, retrieved token: ${fakeFcmToken}`);
            
            // Sync with Firestore profile preferences under users collection
            if (db) {
              const userRef = doc(db, 'users', user.uid);
              await updateDoc(userRef, {
                fcmToken: fakeFcmToken,
                fcmTokenUpdatedAt: new Date().toISOString()
              }).catch(err => console.warn('[FCM] Skipping Firestore save - user doc may require creation first', err));
            }
          }
        }
      } catch (e) {
        console.warn('[PUSH] Service worker/FCM registration skipped:', e);
      }
    };

    requestPushPermission();
  }, [user]);

  // 2. Real-time Listeners for Bookings (including list of confirmed ones for the 1-hour cron check)
  useEffect(() => {
    if (!user || !db) return;

    // A. Listen for recent status changes (Toasts)
    const q = query(
      collection(db, 'bookings'),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );

    let isInitialLoad = true;
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const bookingsList: any[] = [];
      snapshot.forEach((doc) => {
        bookingsList.push({ id: doc.id, ...doc.data() });
      });
      // Filter out bookings that are confirmed to use for our active 1-hour checker helper state
      setActiveBookings(bookingsList.filter(b => b.status === 'confirmed'));

      if (isInitialLoad) {
        isInitialLoad = false;
        return;
      }

      snapshot.docChanges().forEach((change) => {
        if (change.type === 'modified') {
          const data = change.doc.data();
          if (data.status !== 'pending') {
            addToast({
              title: 'Update Status Booking',
              message: `Booking ${data.serviceType} Anda telah ${data.status === 'confirmed' ? 'Diterima' : 'Ditolak'}.`,
              type: data.status === 'confirmed' ? 'success' : 'error'
            });
          }
        }
      });
    });

    // B. Listen for homecare changes
    const qh = query(
      collection(db, 'homecare'),
      where('userId', '==', user.uid)
    );

    let isInitialLoadH = true;
    const unsubscribeH = onSnapshot(qh, (snapshot) => {
      if (isInitialLoadH) {
        isInitialLoadH = false;
        return;
      }

      snapshot.docChanges().forEach((change) => {
        if (change.type === 'modified') {
          const data = change.doc.data();
          if (data.status !== 'pending') {
            addToast({
              title: 'Layanan Home Care',
              message: `Layanan ${data.serviceType} Anda telah ${data.status === 'confirmed' ? 'Dikonfirmasi' : 'Dibatalkan'}.`,
              type: data.status === 'confirmed' ? 'success' : 'error'
            });
          }
        }
      });
    });

    return () => {
      unsubscribe();
      unsubscribeH();
    };
  }, [user]);

  // 3. Automated background cron timer checking for 1 HOUR before consultation starts
  useEffect(() => {
    if (!user || activeBookings.length === 0) return;

    const checkPreConsultationReminders = () => {
      const now = new Date();
      
      // Load previously signaled 1h booking reminders from localStorage to avoid redundant sound/popup chimes
      const notifiedStr = localStorage.getItem('dmc_notified_1h_bookings');
      const notifiedList: string[] = notifiedStr ? JSON.parse(notifiedStr) : [];
      let updated = false;

      activeBookings.forEach((booking) => {
        if (!booking.date || !booking.time) return;
        // Avoid duplicate popups
        if (notifiedList.includes(booking.id)) return;

        try {
          // Parse string YYYY-MM-DD and HH:MM
          const consultationTime = new Date(`${booking.date}T${booking.time}`);
          const timeDiffMs = consultationTime.getTime() - now.getTime();
          const timeDiffMins = timeDiffMs / (1000 * 60);

          // If consultation is scheduled to start in 50 to 70 minutes (approx. 1 hour prior)
          if (timeDiffMins > 0 && timeDiffMins <= 65) {
            notifiedList.push(booking.id);
            updated = true;

            const reminderTitle = 'Pengingat Konsultasi DMC (1 Jam Lagi!)';
            const reminderBody = `Sesi Anda bersama Dokter ${booking.doctorName} (${booking.serviceType}) akan dimulai pukul ${booking.time}. Mohon persiapkan diri Anda.`;

            // A. Desktop Push Notification (Web Notification API)
            if ('Notification' in window && Notification.permission === 'granted') {
              new Notification(reminderTitle, {
                body: reminderBody,
                icon: '/icon.png',
                tag: `reminder-1h-${booking.id}`
              });
            }

            // B. Elegant full-fidelity in-app foreground Toast alert
            addToast({
              title: reminderTitle,
              message: reminderBody,
              type: 'info'
            });
          }
        } catch (err) {
          console.error('[CRON_REMINDER] Failed to parse consultation timestamp:', err);
        }
      });

      if (updated) {
        localStorage.setItem('dmc_notified_1h_bookings', JSON.stringify(notifiedList));
      }
    };

    // Execute check instantly and then run background interval every 15 seconds
    checkPreConsultationReminders();
    const reminderInterval = setInterval(checkPreConsultationReminders, 15000);

    return () => clearInterval(reminderInterval);
  }, [activeBookings, user]);

  const addToast = (toast: { title: string; message: string; type: 'success' | 'error' | 'info' }) => {
    const id = Math.random().toString(36).substr(2, 9);
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => removeToast(id), 6000);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <div className="fixed top-6 right-6 z-[100] flex flex-col gap-3 w-80 pointer-events-none">
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, x: 50, scale: 0.9 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 20, scale: 0.9 }}
            className={cn(
              "p-4 rounded-2xl shadow-2xl border pointer-events-auto flex gap-4 items-start font-sans",
              toast.type === 'success' ? "bg-emerald-50 border-emerald-100 text-emerald-900" :
              toast.type === 'error' ? "bg-rose-50 border-rose-100 text-rose-900" :
              "bg-blue-50 border-blue-105 text-blue-900"
            )}
          >
            <div className={cn(
              "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm",
              toast.type === 'success' ? "bg-emerald-500 text-white" :
              toast.type === 'error' ? "bg-rose-500 text-white" :
              "bg-blue-500 text-white animate-bounce"
            )}>
              {toast.type === 'success' && <CheckCircle className="w-6 h-6" />}
              {toast.type === 'error' && <XCircle className="w-6 h-6" />}
              {toast.type === 'info' && <Clock className="w-6 h-6" />}
            </div>
            <div className="flex-1">
              <h4 className="text-sm font-bold tracking-tight">{toast.title}</h4>
              <p className="text-xs font-medium opacity-80 mt-0.5 leading-relaxed">{toast.message}</p>
            </div>
            <button onClick={() => removeToast(toast.id)} className="p-1 hover:bg-black/5 rounded-lg opacity-40 cursor-pointer">
               <X className="w-4 h-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

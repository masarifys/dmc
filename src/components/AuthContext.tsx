import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db, initFirebase } from '@/lib/firebase';
import { User } from '@/types';

export interface AuthContextType {
  user: User | null;
  loading: boolean;
  error: string | null;
  initialized: boolean;
  loginAsDemo: (role: 'patient' | 'doctor' | 'admin') => void;
  logout: () => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
}

const AuthContext = createContext<AuthContextType>({ 
  user: null, 
  loading: true, 
  error: null, 
  initialized: false, 
  loginAsDemo: () => {}, 
  logout: () => {},
  theme: 'light',
  toggleTheme: () => {}
});

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [initialized, setInitialized] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('theme');
      if (saved === 'dark' || saved === 'light') return saved;
    }
    return 'light';
  });

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = async () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
    
    if (user && db && !user.uid.startsWith('demo_')) {
      try {
        const { updateDoc, doc } = await import('firebase/firestore');
        await updateDoc(doc(db, 'users', user.uid), {
          themePreference: newTheme
        });
      } catch (e) {
        console.warn("Failed to sync theme preference to Firestore:", e);
      }
    }
  };

  const loginAsDemo = async (role: 'patient' | 'doctor' | 'admin') => {
      const demoUser = {
        uid: `demo_${role}_123`,
        email: `demo_${role}@example.com`,
        fullName: role === 'doctor' ? 'Dr. Riza' : role === 'admin' ? 'Admin Delliyo' : 'Pasien Budi',
        role,
        available: true,
        createdAt: new Date().toISOString()
      };
      
      setUser(demoUser as User);

      // Save to active Firestore to allow relations
      if (db) {
        try {
          const { setDoc, doc } = await import('firebase/firestore');
          await setDoc(doc(db, 'users', demoUser.uid), demoUser, { merge: true });
        } catch (err) {
          console.warn("Failed to write demo user to db", err);
        }
      }
  };
  
  const logout = async () => {
    if (user?.uid.startsWith('demo_')) {
      setUser(null);
    } else if (auth) {
      const { signOut } = await import('firebase/auth');
      await signOut(auth);
    }
  };

  useEffect(() => {
    const startAuth = async () => {
      try {
        // Try to load config
        const response = await fetch('/firebase-applet-config.json');
        const contentType = response.headers.get("content-type");
        if (response.ok && contentType && contentType.includes("application/json")) {
          const config = await response.json();
          await initFirebase(config);
          setInitialized(true);
        } else {
          console.warn("Firebase config not found yet.");
          setInitialized(true);
          setLoading(false); // Stop loading if no config
        }
      } catch (err) {
        console.error("Auth init error:", err);
        setInitialized(true);
        setLoading(false);
      }
    };

    startAuth();
  }, []);

  useEffect(() => {
    if (!initialized || !auth || !db) return;

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser: FirebaseUser | null) => {
      if (firebaseUser) {
        try {
          const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
          if (userDoc.exists()) {
            const data = userDoc.data();
            setUser({ ...data, uid: firebaseUser.uid } as User);
            if (data.themePreference === 'dark' || data.themePreference === 'light') {
              setTheme(data.themePreference);
            }
          } else {
            // New user or incomplete profile
            setUser({
              uid: firebaseUser.uid,
              email: firebaseUser.email || '',
              fullName: firebaseUser.displayName || 'User',
              role: 'patient', // Default role
              createdAt: new Date().toISOString()
            } as User);
          }
        } catch (err: any) {
          setError(err.message);
        }
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, [initialized]);

  return (
    <AuthContext.Provider value={{ user, loading, error, initialized, loginAsDemo, logout, theme, toggleTheme }}>
      {children}
    </AuthContext.Provider>
  );
}

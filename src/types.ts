export interface User {
  uid: string;
  email: string;
  fullName: string;
  role: 'patient' | 'doctor' | 'admin';
  phone?: string;
  address?: string;
  createdAt: any;
}

export interface Booking {
  id?: string;
  userId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  serviceType: string;
  date: string;
  time: string;
  notes: string;
  status: 'pending' | 'confirmed' | 'cancelled';
  createdAt: any;
}

export interface HomeCare {
  id?: string;
  userId: string;
  patientName: string;
  locationPhotoUrl?: string;
  date: string;
  time: string;
  serviceType: string;
  notes: string;
  status: 'pending' | 'confirmed' | 'cancelled';
  createdAt: any;
}

export interface Medication {
  id: string;
  name: string;
  price: number;
  stock: number;
  imageUrl?: string;
  description: string;
  category: string;
}

export interface Message {
  senderId: string;
  text: string;
  timestamp: any;
  type: 'text' | 'image' | 'prescription';
}

export interface Consultation {
  id: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  messages: Message[];
  status: 'active' | 'closed';
  lastMessage: string;
  updatedAt: any;
  videoRoomId?: string;
  diagnosis?: string;
  prescription?: string[];
}

export interface Notification {
  id?: string;
  userId: string;
  title: string;
  message: string;
  type: 'booking' | 'homecare' | 'system';
  read: boolean;
  createdAt: any;
}

export interface Transaction {
  id?: string;
  userId: string;
  amount: number;
  items: any;
  status: 'pending' | 'verified' | 'cancelled';
  type: 'medication' | 'consultation' | 'other';
  createdAt: any;
}

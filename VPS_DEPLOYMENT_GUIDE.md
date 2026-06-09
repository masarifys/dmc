# 🚀 Panduan Migrasi & Deployment Aplikasi DMC ke VPS

Dokumen ini menjelaskan langkah-langkah praktis dan terperinci untuk mendeploy aplikasi web **Delliyo Medical Center (DMC)** dari workspace ini ke Virtual Private Server (VPS) Anda sendiri (misalnya DigitalOcean, Linode, AWS, GCP, Vultr, Biznet, dll.).

---

## 📋 Prasyarat di VPS Anda (Kebutuhan Awal)
Sebelum mulai, pastikan server VPS Anda (disarankan menggunakan OS **Ubuntu 20.04 / 22.04 LTS**) sudah terpasang:
1. **Node.js (versi 18 atau 20 LTS)**
2. **NPM (bawaan Node.js)**
3. **Git** (pilihan, jika Anda meng-pushed kode ke GitHub terlebih dahulu)
4. **PM2** (Process Manager untuk menjalankan server Node.js di latar belakang 24/7)

### Cara menginstall Node.js & PM2 di Ubuntu:
```bash
# Update package list
sudo apt update && sudo apt upgrade -y

# Install Node.js LTS via NodeSource
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# Verifikasi instalasi (harus menampilkan versi Node & NPM)
node -v
npm -v

# Install PM2 secara global
sudo npm install pm2 -g
```

---

## 🛠️ Langkah 1: Mempersiapkan Kode di VPS

Anda bisa mendownload ZIP dari AI Studio (melalui menu **Settings > Export to ZIP**) lalu mengunggahnya ke VPS menggunakan SCP/SFTP, atau mengunggahnya ke repositori Git privat (seperti GitHub/GitLab) lalu melakukan `git clone` di VPS.

Pastikan posisi folder proyek berada di direktori aman, misalnya `/var/www/dmc-clinic`.

```bash
# Buat direktori tujuan di VPS
sudo mkdir -p /var/www/dmc-clinic
sudo chown -R $USER:$USER /var/www/dmc-clinic

# Pindahkan file proyek Anda ke dalam folder tersebut
cd /var/www/dmc-clinic
```

---

## 🔑 Langkah 2: Mengkonfigurasi File Lingkungan (`.env`)

Kami telah menyiapkan file `.env` instan yang otomatis disesuaikan dengan konfigurasi database Firebase Anda dari AI Studio. Anda hanya perlu menyalin atau menggunakannya langsung tanpa perlu repot!

Semua variabel sekarang dipusatkan di file `.env` sehingga aman dari jangkauan repository publik.

### Isi dari file `.env` Anda di VPS:
```env
# Node environment & Port yang diinginkan
NODE_ENV="production"
PORT=3000

# API Key Gemini Anda untuk konsultasi & screening AI (Wajib diisi)
GEMINI_API_KEY="ISI_DENGAN_GEMINI_API_KEY_ANDA"

# URL Publik Aplikasi Anda setelah dikonfigurasi domain/IP
APP_URL="http://your_vps_ip_or_domain:3000"

# Kunci Database Firebase (Otomatis digunakan jika file firebase-applet-config.json tidak ada)
FIREBASE_PROJECT_ID="gen-lang-client-0413957242"
FIREBASE_APP_ID="1:669001734922:web:81089da6738a7ee29c78f3"
FIREBASE_API_KEY="AIzaSyCR_jJHpjNxCVLZUxTDWJAJnXGmYURM9yM"
FIREBASE_AUTH_DOMAIN="gen-lang-client-0413957242.firebaseapp.com"
FIREBASE_FIRESTORE_DATABASE_ID="ai-studio-89d9e29e-795e-472d-9241-4a45600caa54"
FIREBASE_STORAGE_BUCKET="gen-lang-client-0413957242.firebasestorage.app"
FIREBASE_MESSAGING_SENDER_ID="669001734922"
FIREBASE_MEASUREMENT_ID=""
```

Jika ingin menyunting file ini secara langsung di VPS, gunakan nano:
```bash
nano .env
```
*(Tempel baris konfigurasi di atas, lalu tekan `Ctrl + O` untuk menyimpan dan `Ctrl + X` untuk keluar).*

---

## 🏗️ Langkah 3: Menginstall Dependensi & Men-build Proyek

Jalankan perintah berikut untuk mengunduh semua package node yang diperlukan serta meluncurkan proses kompilasi bundel production:

```bash
# 1. Install seluruh dependensi package.json
npm install

# 2. Build aset frontend (Vite) dan backend server (esbuild) secara bersamaan
npm run build
```

Perintah `npm run build` akan secara cerdas:
- Mengompilasi frontend React + Tailwind CSS v4 ke folder statis `/dist`.
- Membundel file Node.js backend (`server.ts`) menjadi file CommonJS single yang mandiri di direktori `dist/server.cjs` untuk menjamin performa eksekusi backend yang maksimal.

---

## 🚀 Langkah 4: Menjalankan Server Menggunakan PM2 (24/7 Terus Aktif)

Untuk memastikan aplikasi terus berjalan di server dan otomatis menyala kembali jika VPS restart, jalankan menggunakan **PM2**:

```bash
# Jalankan aplikasi dmc melalui start script NPM menggunakan PM2
pm2 start npm --name "dmc-clinic" -- run start

# Menampilkan status proses untuk memastikan app berstatus 'online'
pm2 status

# Aktifkan auto-start PM2 saat server VPS mengalami reboot/restart
pm2 startup
# (Salin & tempel kode instruksi yang diberikan oleh terminal setelah memasukkan perintah di atas)

# Simpan daftar proses aktif ke sistem
pm2 save
```

### Beberapa perintah utilitas PM2 yang berguna:
- Melihat log aktivitas program secara langsung: `pm2 logs dmc-clinic`
- Me-restart aplikasi: `pm2 restart dmc-clinic`
- Menghentikan sementara aplikasi: `pm2 stop dmc-clinic`

---

## 🌐 Langkah 5: Setup Reverse Proxy Nginx & SSL (Opsional & Sangat Direkomendasikan)

Demi keamanan keamanan, optimasi, dan integrasi domain kustom Anda (misal: `https://dmc-clinic.id`), Anda harus membuat Nginx sebagai reverse proxy yang mengarahkan port HTTP (80) dan HTTPS (443) ke port internal aplikasi Anda (3000).

### 1. Install Nginx:
```bash
sudo apt install nginx -y
```

### 2. Atur Server Block Nginx:
Buat file konfigurasi baru di Nginx:
```bash
sudo nano /etc/nginx/sites-available/dmc-clinic
```

Tempelkan blok konfigurasi berikut (silakan ganti `domain_anda_atau_ip` sesuai IP VPS atau Domain asli):
```nginx
server {
    listen 80;
    server_name domain_anda_atau_ip;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Aktifkan konfigurasi baru ini dan restart Nginx:
```bash
sudo ln -s /etc/nginx/sites-available/dmc-clinic /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

### 3. Mengamankan dengan SSL Gratis dari Certbot (Let's Encrypt):
Untuk mengaktifkan protokol aman HTTPS (`https://`), pasang certbot:
```bash
sudo apt install certbot python3-certbot-nginx -y
sudo certbot --nginx -d domain_anda_atau_ip
```
Ikuti instruksi di layar, dan Certbot akan mengonfigurasi sertifikat enkripsi SSL secara otomatis dan gratis untuk domain Anda!

Aplikasi sekarang sukses di-deploy di VPS Anda dan siap melayani pasien maupun dokter dengan aman, cepat, dan stabil! 🎉

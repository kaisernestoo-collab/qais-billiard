# QAIS BILLIARD

Game billiard 8-ball 3D yang dimainkan langsung di browser, melawan AI (LOW / MEDIUM / HIGH).
Stack: Next.js 14 (App Router) · TypeScript · React · Three.js · Tailwind CSS · **Upstash Redis** · bcrypt · session cookie.
Tanpa Supabase, tanpa Prisma, tanpa server game yang berjalan terus-menerus.

## 1. Struktur folder
```
app/
  api/auth/{register,login,logout}/route.ts   akun & session
  api/shop/buy/route.ts                       pembelian
  api/inventory/use/route.ts                  pakai stick/meja
  api/match/{start,finish}/route.ts           mulai & selesai pertandingan, hadiah
  login/ register/ lobby/ play/ shop/ inventory/   halaman
components/   AuthForm, TopBar, TablePreview (3D lobby), PlayFlow, GameView (HUD game), ItemGrid (shop+inventory)
lib/
  catalog.ts      30 stick + 10 meja, harga, hadiah per level (sumber kebenaran server)
  store.ts        semua akses database (Upstash Redis)
  lua.ts          skrip atomik: daftar, beli, klaim hadiah
  auth.ts         session cookie
  game/           physics, rules (8-ball), ai (3 level), scene (Three.js), controller
scripts/          simulate.ts (uji AI vs AI), test-store.ts (uji database)
.env.example
```

## 2. Data di Redis
| Key | Isi |
|---|---|
| `user:{id}` (hash) | email, username, passwordHash (bcrypt), balance, stick, table |
| `email:{email}`, `uname:{nama}` | penunjuk ke id pemain (menjamin email & nama unik) |
| `inv:{id}` (set) | id barang yang dimiliki |
| `session:{hash}` | id pemain, otomatis kedaluwarsa 30 hari |
| `match:{id}` (hash) | pemain, level, status, hadiah, stick, meja, waktu mulai |
| `matches:{id}`, `tx:{id}` (list) | riwayat pertandingan dan riwayat transaksi (pembelian & hadiah) |

Tidak ada tabel yang perlu dibuat: key muncul sendiri saat dipakai.

## 3. Membuat database Upstash
1. Daftar di https://upstash.com → **Create Database** (Redis). Pilih region terdekat (mis. Singapore). Plan gratis cukup.
2. Buka database itu → tab **REST API** → salin **UPSTASH_REDIS_REST_URL** dan **UPSTASH_REDIS_REST_TOKEN**.
3. **Aktifkan persistence:** di Upstash data disimpan permanen secara bawaan, tidak perlu pengaturan tambahan.

## 4. Menjalankan lokal
```bash
npm install
cp .env.example .env     # isi dua nilai dari Upstash
npm run dev              # http://localhost:3000
```

## 5. Deploy ke Vercel
1. Push project ke GitHub.
2. Di Vercel: **Add New → Project** → impor repo (Next.js terdeteksi otomatis).
3. Isi **Environment Variables** (bagian 6) → **Deploy**. Selesai, tidak ada langkah database lain.

*(Alternatif: Vercel → Storage → Upstash Redis. Variabel `KV_REST_API_URL` dan `KV_REST_API_TOKEN` yang dibuat otomatis juga dikenali.)*

## 6. Environment variables
| Nama | Isi |
|---|---|
| `UPSTASH_REDIS_REST_URL` | dari tab REST API Upstash |
| `UPSTASH_REDIS_REST_TOKEN` | dari tab REST API Upstash |

Jangan commit file `.env` (sudah ada di `.gitignore`).

## 7. Panduan menguji
1. **Daftar** di `/register` (nama, email, password ≥ 8) → masuk lobby, saldo awal Rp1.000. Email/nama yang sama lagi → ditolak.
2. **Logout**, lalu **login** dengan email + password. Salah password → ditolak. Login dari perangkat lain → saldo & inventory sama.
3. **Lobby**: meja 3D berputar, PLAY/SHOP/INVENTORY, saldo, username, pengaturan (⚙), logout.
4. **Shop**: beli stick Rp100 → saldo berkurang, barang masuk Inventory. Beli ulang → ditolak. Saldo kurang → ditolak.
5. **Inventory**: **USE** stick/meja → tampil di lobby (meja) dan game (stick + meja); tetap setelah refresh.
6. **PLAY**: pilih level → pilih meja → main. Arahkan/geser di meja untuk membidik, atur Power, TEMBAK (atau Spasi). ↺ ↻ / panah kiri-kanan untuk bidik halus.
7. **Menang** → hadiah masuk saldo (LOW Rp100.000, MEDIUM Rp329, HIGH Rp782). Klaim kedua untuk pertandingan yang sama ditolak.
8. **Foul**: bola putih masuk lubang → lawan dapat ball-in-hand; saat gilirmu, sentuh meja, geser, lepas untuk menaruh bola putih.

Uji otomatis: `npm run test:sim` (AI vs AI) dan `npm run test:store` (butuh `.env` Upstash; **memakai database yang ada, gunakan database terpisah untuk uji**).

## 8. Keamanan & batasan
- Password di-hash bcrypt (`bcryptjs`, cost 12). Cookie `HttpOnly`, `Secure` (production), `SameSite=Lax`; cek `Origin` di semua POST. Di database hanya hash SHA-256 token session yang disimpan.
- Saldo, harga, dan hadiah dihitung server. Pembelian dan klaim hadiah berjalan sebagai skrip Lua atomik di Redis, jadi tidak bisa dobel-klaim atau saldo minus walau request dikirim bersamaan.
- **Batasan**: fisika berjalan di browser (sesuai permintaan), sehingga server tidak bisa membuktikan pemain benar-benar menang. Mitigasi: pertandingan harus dimulai lewat server, satu klaim per pertandingan, hadiah ditolak jika selesai < 20 detik. Pemain yang memodifikasi klien masih bisa mengklaim menang.
- Redis bukan database relasional: tidak ada query/laporan fleksibel. Untuk game ini cukup; kalau nanti perlu leaderboard atau analitik, tambahkan sorted set atau pindah ke SQL.
- Hadiah LOW Rp100.000 jauh di atas MEDIUM/HIGH (sesuai permintaan awal). Ubah di `lib/catalog.ts` (`DIFFICULTIES`) bila itu typo.

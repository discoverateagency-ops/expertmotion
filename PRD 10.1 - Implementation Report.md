# PRD 10.1 — Implementation Report

17 Desember 2026 · Expertmotion · Untuk founder, Web, App dan QA

## Ringkasan executive

Paket perbaikan lokal sudah bisa direview. Tombol harga membawa pengunjung ke penawaran, WhatsApp melayang mencatat peristiwa yang sesuai, dan salin tautan membedakan keberhasilan dari kegagalan. Pengunjung tetap dapat membaca panduan, FAQ dan penawaran saat JavaScript mati. Situs masih memakai WhatsApp untuk konfirmasi harga. Materi produk tambahan menunggu installer pelanggan dan aset berizin.

Workspace ini berisi checkout desktop `Code`, dengan HEAD `9b3af8b` dan perubahan programmer yang sedang berjalan. Checkout website yang dikelola tim belum tersedia. Karena itu, perbaikan dilakukan pada `Website-PRD10.1` di cabang terpisah `fix/prd10-website-followup`, berdasarkan salinan aset yang dilayani produksi. Baseline Git `cab4896` berisi snapshot HTML dan aset ditambah modul latar hero. Perubahan perlu dicocokkan dan dipindahkan ke template, generator dan aturan hosting kanonis. Checkout desktop tetap berada di cabangnya dengan perubahan tim yang sudah ada. Produksi, staging, DNS, pembayaran dan pesan eksternal berada di luar eksekusi sesi ini.

## Re-audit dan checklist prioritas

| ID | Status paket lokal | Temuan dan keputusan |
|---|---|---|
| P0-01 | Sementara, H01 | Mesin Klip dan Auto Clipping tidak masuk HTML, metadata, FAQ, sitemap atau `llms.txt`. Simulasi fitur terkonfirmasi memakai gerbang rilis. Halaman Mesin Klip hanya dibuat ketika F01–F06 dan video disetujui |
| P0-02 | Selesai untuk koreksi website | Tidak ditemukan janji endpoint bebas. Kode desktop menolak koneksi kustom dengan EM-9004. Ketersediaan penyedia per installer masih menunggu H01 |
| P0-03 | Selesai untuk katalog web | 50 nama unik dan 10 kategori. Teknologi berisi 4, Musiman 6 menurut data produksi dan Lampiran A. Hapus referensi PRD. Verifikasi ID lintas registri terbaru bagian T08 masih terbuka |
| P0-04 | Fallback selesai, H04 | Penawaran aktif dipilih saat build. Konfigurasi rilis kosong sehingga HTML, JSON dan draf WA memakai konfirmasi. Fixture membuktikan batas WIB dan penanganan tab basi. Jadwal rilis harga seharusnya dijalankan hanya setelah disahkan |
| P0-05 | Selesai lokal | `/harga/#penawaran` menampilkan lisensi Windows satu PC dan biaya API. CTA terlihat pada 360 dan 390 px, dan #perangkat tetap tersedia |
| P0-06 | Selesai lokal | Ringkasan opsi yang sudah ada dipertahankan. CTA utama berukuran minimal 44 px. Perbandingan Harga dapat diakses pada tiga ukuran ponsel dan zoom 200% |
| P0-07 | Kode siap, H08 | 308 satu langkah untuk protokol, host yang dilayani dan URL lama yang ditemukan. Query utuh dan 404 tetap 404 pada preview. Produksi masih 200 pada halaman HTTP dan 307 pada URL lama |
| P0-08 | Sebagian, H02/H03/H06 | Harga dan FAQ meminta konfirmasi kebijakan serta total biaya melalui kontak yang sudah tampil. Kebijakan dan identitas penjual memerlukan persetujuan formal |
| P1-01 | Siap integrasi, H07 | Hero demo, preview editor, sebelum/sesudah, audio, dan hasil ekspor memakai komponen media dengan fallback teks. Beranda saat ini memakai contoh alur edit tertulis |
| P1-02 | Selesai lokal untuk alur navigasi | Hero diringkas, bukti tertulis lebih dekat dengan layar pertama. CTA demo menuju `#contoh` dan CTA harga menuju `#penawaran` |
| P1-03 | Sebagian, H01/H07 | Galeri membawa ID fragmen dan pilihan yang bisa dioperasikan keyboard ketika aset tersedia. Tiga skenario latihan dan katalog tetap terbaca. QA media menguji panel dan pindah video dengan fixture |
| P1-04 | Sebagian, H01/H07 | Panduan dan fitur mengarahkan pengguna dari latihan rekaman ke ekspor. Draft F01–F35 siap diaktifkan dengan bukti. Screenshot serta batas versi rilis masih tertunda |
| P1-05 | Selesai teknis | Sebelas gambar berbagi dipertahankan. URL aset diperiksa lokal. Pratinjau klien WhatsApp dan cache sosial menunggu rilis |
| P1-06 | Sebagian, H08 | Tracking WA dan salin teruji dengan penerima tiruan, termasuk klik salin ganda. Perlu keputusan izin untuk mengaktifkan pengiriman analitik dan mengukur sampai aktivasi |
| P1-07 | Sebagian, H01 | Panduan PC RAM 8 GB, ruang dasar 5 GB, model dan troubleshooting ringan tersedia. Format impor, model dan pemulihan perlu hasil uji installer pelanggan |
| P1-08 | Selesai untuk fallback yang ada | Chrome menguji lebar 320, 360, 390, 768, 844 lanskap, 1280 dan 1440. Ulangi dengan media produksi dan perangkat asli setelah tersedia |
| P2-01 | H05 | WhatsApp tersedia untuk alur manual. DOKU dan rekonsiliasi order menunggu keputusan dan uji resmi |
| P2-02 | H07/H09 | Bukti pelanggan, izin media dan kepemilikan pembaruan masih terbuka |

## Cakupan fitur F01–F35

`product-features.mjs` berisi satu entri untuk tiap ID, draft publik, prasyarat, batas, target URL, status, versi dan metadata bukti. `Released` mensyaratkan versi, tanggal, penanggung jawab dan bukti. `Beta` disiapkan sebagai status internal sampai program dan akses disahkan. Registry memuat 34 `Awaiting Founder Confirmation`, satu `Internal` (F11) dan nol `Released` atau `Beta`. Status tersebut berlaku untuk peninjauan klaim per installer. Keterangan yang sudah terlihat di produksi diaudit dan dipertahankan sejauh bukti memungkinkan, dengan klaim berlebih direvisi.

| ID | Pemeriksaan website dan bukti yang masih dibutuhkan |
|---|---|
| F01, F02, F03 | Rute, tujuan dan contoh transkrip bertanda waktu disiapkan. Butuh uji installer pelanggan untuk potongan vertikal, jumlah kandidat dan format transkrip |
| F04, F05, F06 | Draft aturan/AI, bingkai dan peninjauan kandidat tersedia. Butuh dua ekspor asli yang menunjukkan sumber, skor, kalimat utuh dan kegagalan yang bisa dipulihkan |
| F07, F08, F09 | Katalog dan intensitas sudah tampil. Konfirmasi rekomendasi Diskusi, perubahan pengaturan dan unduhan pertama pada installer pembeli |
| F10, F11 | Latar adegan menunggu validasi ekspor dan bukti potret/lanskap. Pemisahan subjek tetap Internal |
| F12, F13 | Slot perbandingan kamera serta draf kontrol blok dan Undo siap. Perlu sumber 720p/1080p, satu wajah dan dua wajah |
| F14, F15 | Slot perbandingan gaya dan draf pengaturan caption siap. Perlu proyek lama/baru dan perbandingan pratinjau vs ekspor |
| F16 | Profil kanal ditemukan pada `Code/apps/ui/src/screens/ChannelProfile.tsx`. Uji cakupan Reels berikutnya, tahap impor dan gaya caption pada versi pembeli |
| F17, F18 | Klaim sisipan wajah dilunakkan. Kinetic Beats ada di catatan build November dan berkas hasil lokal. Perlu izin dan verifikasi katalog pada rilis yang akan ditautkan |
| F19, F20, F21, F22 | Penjelasan Diskusi/Editor, mic bawaan vs terpisah dan alur tinjau potongan tersedia. Perlu uji Execute/Undo, format dan codec impor serta hasil sebelum/sesudah |
| F23 | Kode `ProjectDialogs.tsx`, `s1/backup.ts`, dan `s1/zip.ts` membuktikan implementasi lokal. Uji ZIP dan restore pada installer pelanggan dengan salinan proyek terpisah |
| F24, F25 | Endpoint kustom ditolak kode. MCP tercatat di Entry 56 pada checkout desktop. Verifikasi paket yang didistribusikan dan contoh dengan data disamarkan |
| F26, F27, F28 | Kontrol generator ditemukan. Perlu bukti caption lokal Indonesia/Inggris, sampel suara berizin dan pemeriksaan unduhan serta hak musik |
| F29, F30, F31 | Draft sampul, hashtag dan model siap. `Generate.tsx` menunjukkan pilihan sampul dan hashtag. Uji hubungan dengan model Diskusi, ukuran unduhan serta kecocokan perangkat |
| F32, F33 | Website membedakan video, GIF dan gambar. Versi pelanggan harus memverifikasi codec, alpha, resolusi dan laju bingkai per format serta watermark |
| F34, F35 | Spesifikasi dan ruang diselaraskan. Uji dua konfigurasi PC serta aliran data pada Private Mode dan saat fitur pihak ketiga dinyalakan |

Checkout yang diperiksa memakai versi paket `0.0.0`. `Installer` memuat `Expertmotion-Setup-2026-11-06-kinetic-win.exe` dan SHA-256 hasil hitung cocok dengan manifest. Tidak ada bukti bahwa berkas tersebut adalah installer yang saat ini diterima pembeli. Lokasi `Expertmotion-clean` yang dirujuk dokumen audit belum ditemukan di workspace ini. Catatan audit untuk FR-353–380 belum bisa dicocokkan langsung dengan checkout November.

## Hasil acceptance test

| ID | Lokal | Staging | Produksi dan dependensi |
|---|---|---|---|
| T01 | Sebagian. 35 status divalidasi. Simulasi F29 aktif dan F30 tersembunyi, serta penolakan status Released tanpa bukti | Belum diuji | Mesin Klip tersembunyi pada baseline. ID installer pembeli dan uji fitur App menunggu H01 |
| T02 | Sebagian. Build fixture pada 23:59:58, 23:59:59, 00:00:00 dan 00:00:01 WIB menghasilkan harga sesuai pada HTML, schema, `llms.txt` dan WhatsApp. Tab basi dengan jam perangkat 2060 kembali ke fallback dan menghapus Offer usang | Belum diuji | `offer.json` dan fallback produksi tersedia. Jadwal penerbitan, cache CDN dan keputusan nominal H04/H08 masih diperlukan |
| T03 | Sebagian. 30 href WA dan draf didekode. Browser menguji clipboard berhasil/gagal dan salin manual dengan stub | Belum diuji | Tautan bersumber dari nomor yang sudah tampil di produksi. Uji aplikasi WA terpasang/tidak dan kepemilikan nomor masih perlu H03 |
| T04 | Pemeriksaan lokal lulus untuk 42 kombinasi halaman/viewport, tiga cek posisi CTA, lanskap dan zoom Chrome 200% pada tiga halaman. Nol luapan, target primer pendek atau clipping terdeteksi pada sampel | Belum diuji | Hanya bukti sebelum pada audit terdahulu dan tangkapan snapshot, perubahan belum tayang |
| T05 | Pemeriksaan lokal lulus. Enam kombinasi host/path dan empat permintaan 308 worker, parameter utuh, 404 asli | Belum diuji | Gagal. HTTP 200 dan URL varian 307. `www` ENOTFOUND dari jaringan uji. Pemilik hosting H08 |
| T06 | Sebagian. Fallback dan harga tanpa JS, media native, pergantian, satu suara aktif, error dan retry diuji dengan fixture internal di Chrome. Kontrol audio berisi narasi asli, throttling dan tab tidak aktif belum terselesaikan pada perangkat nyata | Belum diuji | Aset demo menunggu H07 |
| T07 | Belum diuji | Belum diuji | Perlu App, installer pembeli dan rekaman percakapan H01/H07 |
| T08 | Sebagian. 50 nama unik dan 10 kelompok web. Kamera, varian gaya, latar dan ekspor memerlukan instalasi dan QA App | Belum diuji | Audit produksi menilai katalog, bagian App belum tersedia |
| T09 | Pemeriksaan lokal lulus untuk 11 URL, 73 tautan, 26 aset, canonical, bahasa, 31 FAQ, robots, schema JSON-LD dan 404. Rich Results Test/Search Console belum diuji | Belum diuji | 11 URL sitemap HTTPS ditemukan aktif melalui capture. Temuan redirect dilacak di T05 |
| T10 | Sebagian. Menu memberi fokus ke tautan pertama, Escape kembali ke tombol, #faq-tutorial terbuka, akses tanpa JS dan target utama ≥44 px. Pembaca layar, audit kontras menyeluruh dan seluruh urutan Tab belum diuji | Belum diuji | Temuan sebelumnya ada di dokumen audit, perubahan belum tayang |
| T11 | Sebagian. Artefak diperiksa untuk referensi PRD, fitur tertahan, promo statis, umur lisensi dan klaim hasil. Klaim produk tersisa perlu pengecekan H01–H06 | Belum diuji | Produksi masih bersumber dari snapshot yang memuat temuan audit |
| T12 | Sebagian. 144 pengukuran Chrome lokal sebelum/sesudah, cold/warm, enam template dan dua viewport. Transfer awal homepage sesudah median sekitar 192 KB | Belum diuji | Audit sebelumnya memberi sampel transfer aset. Butuh lab di staging, media dan p75 lapangan |
| T13 | Sebagian. Empat event tiruan terpisah, klik ganda saat clipboard masih berjalan menghasilkan satu sukses, dan alur tetap bekerja saat penerima dicabut. Pengiriman dan persetujuan analitik aktual belum disetel | Belum diuji | Adapter produksi yang diperiksa belum memberi `data-ask` pada WA melayang. H08 menetapkan pengiriman |
| T14 | Belum diuji. Langkah bantuan dan checkout fallback bisa dibaca | Belum diuji | H05 memerlukan order uji, aktivasi dan skenario duplikasi. Tidak ada transaksi atau pengiriman chat |

## Bukti dan file utama

- HTTP produksi di `evidence/production-http.json`. Uji struktur dan alur di `evidence/local-static.json`, `evidence/local-browser.json`, `evidence/local-media.json` dan `evidence/local-release-browser.json`.
- `public/index.html`, `public/fitur/index.html`, `public/harga/index.html`, `public/panduan/mulai/index.html`, halaman blog, dan `public/404.html` menerima revisi copy, CTA, navigasi, FAQ terstruktur, ikon dan atribut pelacakan. `public/llms.txt` menyelaraskan ringkasan. `public/assets/css/style.css` dan `public/assets/js/main.js` menangani sentuhan, menu, fallback clipboard, media dan freshness penawaran.
- `build.mjs`, `site-config.mjs` dan `product-features.mjs` memisahkan data tersetujui dari artefak publik. `hosting/` memuat fungsi canonical dan worker contoh. `preview.mjs`, `verify*.mjs` dan `capture.mjs` menjalankan audit lokal dan capture ulang. Build standar tidak memasukkan fixture, folder bukti, draft atau data internal.
- Tangkapan di `evidence/screenshots/` membandingkan baseline dan build lokal pada 360, 390 dan 1280 px. Contoh harga berikut menunjukkan posisi tautan sebelum dan sesudah. Berkas lain termasuk `after-price-zoom-200.png`.

| Sebelum, CTA harga 390 px | Sesudah, CTA harga 390 px |
|---|---|
| [Spesifikasi lebih dulu](evidence/screenshots/before-price-cta-390.png) | [Penawaran dan bantuan terlihat](evidence/screenshots/after-price-cta-390.png) |
| [Beranda sebelum](evidence/screenshots/before-home-390.png) | [Beranda sesudah](evidence/screenshots/after-home-390.png) |

Untuk mereproduksi browser QA, ekstrak hasil `git archive cab4896 public` ke `baseline/` dan tambahkan Apple touch icon yang tercatat di capture produksi ke `baseline/public/apple-touch-icon.png`. Jalankan Chrome headless dengan profil QA terisolasi dan `--remote-debugging-port=9327`. Jalankan uji struktur, lalu uji browser. Untuk uji media internal, siapkan cuplikan MP4 H.264 berdurasi dua detik ukuran 320 × 180 di `dist-fixtures/qa-video.mp4`. Jalankan `verify-media.mjs`, lalu `verify-release-browser.mjs`. Kedua uji memakai rute output tersendiri di `dist-qa-*` dan menulis bukti lokal.

## Deployment dan rollback

1. Programmer mengambil perubahan cabang `fix/prd10-website-followup`, mencocokkan dengan template serta konfigurasi asli, dan mengulang diff terhadap branch kerja tim. Pastikan sumber repo, jenis hosting, aturan redirect yang berjalan sekarang dan asset binding yang dipakai. `Server: cloudflare` membuktikan trafik melewati Cloudflare dan belum mengidentifikasi proyek hostingnya.
2. Dari folder paket, jalankan `node build.mjs dist-review` dengan Node 20+ pada tujuan yang belum ada. Pada sandbox Windows ini gunakan `node --preserve-symlinks --preserve-symlinks-main build.mjs dist-review`. Serve via `node preview.mjs dist-review`. Jalankan `verify.mjs dist-review` dan `verify-browser.mjs dist-review`. QA HTML dan Chrome memakai `jsdom` dan `ws` yang tersedia di `../Code/node_modules`. Build rilis memakai modul bawaan Node.
3. Siapkan staging yang terlindung dari indeks. Pada Cloudflare Pages, integrasikan logika `hosting/` ke worker yang sudah ada. Advanced mode mengambil alih direktori `/functions`, sehingga proyek yang punya fungsi lain harus menggabungkan logika. Pada host lain, petakan aturan ke konfigurasi server/edge. Jangan mengunggah paket mentah sebagai dokumen web. Target web adalah artefak `dist-review` hasil build. Pertahankan kebijakan keamanan dan cache proyek. [Cloudflare Pages advanced mode](https://developers.cloudflare.com/pages/functions/advanced-mode/)
4. Uji GET tanpa mengikuti redirect untuk HTTP, variasi path HTTPS, variasi dengan query, `/index.html`, dan 404. Pastikan Location HTTPS langsung ke slash kanonis. Uji stempel versi harga, `offer.json` (tanpa cache), versi HTML, FAQ, data terstruktur dan WA. Bila aturan HTTP di CDN dieksekusi sebelum worker, gabungkan normalisasi host dan path di lapisan yang menerima permintaan pertama. Jalankan pengujian www setelah persetujuan DNS/sertifikat, bila alias memang akan dilayani.
5. Simpan ID deployment terakhir yang stabil, artefak, versi penawaran dan salinan aturan CDN. Untuk harga berjadwal, buat artefak berikutnya dan tetapkan penanggung jawab rebuild serta purge pada batas eksklusif WIB. Setelah persetujuan pemilik, terbitkan build tepat waktu dan uji ulang dari luar cache. Jika regresi kritis, kembalikan deployment serta aturan yang kompatibel, lalu gunakan artefak dengan harga yang masih sah atau fallback WhatsApp, bersihkan cache dan uji ulang canonical, CTA, FAQ dan 404.

## Utang teknis tersisa

Integrasi sumber kanonis serta redirect produksi adalah blocker teknis pertama. Verifikasi staging asli, laporan aksesibilitas penuh, perangkat ponsel nyata, kontrol di atas pemutar, dan pengukuran performa jaringan nyata sebelum menyatakan semua acceptance test lulus. Selaraskan katalog web dengan ID dan build pelanggan saat registry aplikasi terbaru tersedia. Konten yang memerlukan keputusan dan bukti dilacak pada Founder Action Checklist dan Required Media Assets.

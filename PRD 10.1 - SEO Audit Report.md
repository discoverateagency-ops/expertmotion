# PRD 10.1 — SEO Audit Report

17 Desember 2026 · Bahasa Indonesia · Produksi dibaca melalui HTTP/HTTPS. Perbaikan diuji pada artefak lokal.

| Pemeriksaan | Produksi sebelum perubahan | Artefak lokal setelah perubahan |
|---|---|---|
| Protokol dan URL | Beranda HTTP dan `/fitur/?ref=prd10` memberi 200 di HTTP. `/fitur`, `/harga`, `/blog`, `/panduan/mulai`, `/index.html`, `/fitur.html`, `/harga.html` dan `/blog.html` memberi 307. `www` menghasilkan `ENOTFOUND` | Worker memberi 308 dalam satu langkah untuk URL terkelola yang diuji dan mempertahankan query. Enam kasus host/path pada fungsi dan empat request melalui preview worker. Hosting produksi perlu integrasi H08 |
| Crawl, 404 dan canonical | Sebelas URL sitemap memberi 200 lewat HTTPS. URL fiktif memberi 404 | Sebelas URL 200 lokal, 73 tujuan internal termasuk fragmen, 26 aset yang dirujuk, canonical HTTPS dan satu H1 per halaman, serta 404 asli. Staging memakai header `X-Robots-Tag: noindex, nofollow` melalui worker di hostname selain produksi |
| Sitemap, robots dan `llms.txt` | Sitemap dan robots aktif. `llms.txt` masih menyebut cakupan seumur hidup dan ruang 5 GB tanpa menyebut kebutuhan media, model, cache dan hasil ekspor | Pertahankan 11 URL dan tanggal 17 Desember untuk audit dan revisi pada hari yang sama. `llms.txt` menyelaraskan lisensi, konfirmasi harga dan kebutuhan ruang. Halaman video yang memenuhi gate build menambahkan entri sitemap pada saat diaktifkan |
| Metadata sosial | Sebelas sampul per halaman telah tersedia menurut audit, plus metadata Open Graph dan Twitter | Sampul dan metadata tetap tersedia. Pemeriksaan aset lokal memuat semua URL gambar berbagi yang dirujuk. Apple touch icon memakai ikon 192 px yang sudah ada. Uji pratinjau WhatsApp aktual masih tertunda |
| JSON-LD | Organisasi, situs, aplikasi, breadcrumb, artikel dan FAQ sudah ada. Belum ada penawaran aktif atau rating terverifikasi | Entitas yang ada dipertahankan. 31 jawaban terstruktur diuji identik dengan teks FAQ. Offer muncul pada halaman penawaran saat versi harga disahkan. Data aplikasi dapat diparse. Rich result aplikasi masih membutuhkan properti Google yang relevan dan ulasan/rating yang memenuhi syarat. [SoftwareApplication](https://developers.google.com/search/docs/appearance/structured-data/software-app) |
| Konten inti dan aksesibilitas | HTML awal berisi harga fallback, panduan, katalog dan contoh tertulis. Ada referensi internal, arahan harga yang membingungkan dan tombol sentuh kecil | Copy langsung menjawab Windows, lisensi satu PC dan biaya agen. FAQ dan katalog tersedia dalam HTML, tautan harga menuju penawaran, CTA primer terukur minimal 44 px, menu dan FAQ bisa dipakai saat JavaScript mati |
| Video | Halaman yang diperiksa berisi nol pemutar demo | Build menyediakan halaman tonton dengan `VideoObject`, `contentUrl`, poster, tanggal unggah dan transkrip ketika materi asli disetujui. Sebelum itu, fallback latihan dapat dirayapi dan URL demo belum masuk sitemap. [Panduan video Google Search](https://developers.google.com/search/docs/appearance/video) |

## Konten pencarian Indonesia

| Kebutuhan pengunjung | Halaman utama | Pekerjaan lanjutan |
|---|---|---|
| Aplikasi edit video AI untuk Windows atau PC | Beranda, Fitur | Tambah rekaman awal dan hasil untuk memperkuat jawaban tentang fungsi dan batas aplikasi |
| Edit video talking head otomatis | Panduan mulai dan artikel talking head | Perlihatkan jalur mic bawaan dan mic terpisah, pengambilan yang dipilih, caption, revisi dan ekspor |
| Caption otomatis bahasa Indonesia | Fitur dan panduan mulai | Setelah F26 disetujui, pisahkan bukti caption dari suara dan perataan naskah pada versi pembeli |
| Motion graphics dan aplikasi edit video untuk UMKM | Katalog, contoh jualan dan artikel Paket Motion | Tambah satu klip yang menunjukkan fokus berbeda pada paket dan sisipan |
| Aplikasi edit video sekali bayar | Harga dan artikel biaya | Jelaskan lisensi, biaya API dan jalur konfirmasi sebelum transfer. Perbarui penawaran saat H04 selesai |
| Potong podcast otomatis | Rute Mesin Klip yang disiapkan | Publikasikan setelah F01–F06 dan V04 disetujui. Tunjukkan hasil, batas kandidat dan cara meninjau |

## Performa dan Core Web Vitals

- Bukti mentah browser ada di `evidence/local-browser.json`. Matriks terdiri dari tiga pengulangan cold/warm pada enam jenis halaman, dua viewport, sebelum dan sesudah. Statistik browser menggunakan transfer terkompresi preview lokal, waktu load, DCL, sampel LCP dan CLS. Kondisinya Chrome headless pada loopback tanpa simulasi jaringan operator seluler.
- Sasaran PRD untuk transfer awal beranda adalah ≤1 MB. Poster hero dibatasi ≤200 KB saat build. Komponen media memakai kontrol native dan `preload="none"`. Pengukuran poster, media di bawah layar, dan perilaku ponsel nyata diulang dengan aset produksi.
- Data p75 lapangan belum tersedia. Pakai Search Console atau CrUX untuk LCP, INP dan CLS per tipe perangkat setelah rilis. Uji lokal membantu diagnosis waktu respons, ukuran aset dan pergeseran layout. [Web Vitals](https://web.dev/articles/vitals)

| Beranda · median tiga pengukuran | Transfer sebelum → sesudah | LCP lab sebelum → sesudah | CLS lab sebelum → sesudah |
|---|---:|---:|---:|
| 390 × 844 · cold | 191.812 → 192.210 B | 100 → 108 ms | 0,0071 → 0 |
| 390 × 844 · warm | 7.772 → 7.711 B | 56 → 44 ms | 0 → 0 |
| 1280 × 720 · cold | 191.812 → 192.210 B | 104 → 164 ms | 0 → 0 |
| 1280 × 720 · warm | 7.772 → 7.711 B | 52 → 60 ms | 0 → 0 |

Sampel cold lokal mencatat LCP desktop lebih lambat 60 ms. Transfer bertambah 398 byte. Ulangi profil jaringan pada lingkungan staging untuk menilai selisih dengan kompresi, cache dan latensi aktual.

## Search Console dan pencarian dengan AI

1. H08 menetapkan pemilik properti. Setelah rilis disetujui, kirim `sitemap.xml` dan periksa statusnya. Lakukan URL Inspection pada beranda, Harga, Fitur, satu artikel dan `/demo/` ketika tersedia. Periksa canonical pilihan Google, kemampuan crawl, indeks dan render. [Panduan sitemap](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)
2. Uji HTTPS 308, canonical dan query dari jaringan eksternal. Jika www akan dipakai sebagai alias, pastikan DNS dan sertifikat memenuhi kebijakan pemilik sebelum menguji 308. Periksa apakah aturan pengalihan yang berjalan lebih awal membentuk dua hop. [Panduan redirect Google](https://developers.google.com/search/docs/crawling-indexing/301-redirects)
3. Pertahankan HTML Indonesia yang menjawab kebutuhan pengguna. Tambah rekaman dan hasil Expertmotion yang berizin, prasyarat, keterbatasan, versi dan bukti yang bisa dinilai. Kelayakan generatif mengikuti crawl, indeks, kelayakan snippet dan pengaturan fitur generatif Search Console yang berlaku. `llms.txt` dipelihara sebagai ringkasan produk, sementara data terstruktur menjelaskan entitas aktual. [Panduan resmi AI Overviews dan AI Mode](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide)
4. Setelah data tersedia, tinjau halaman dan kueri Indonesia per perangkat. Gunakan laporan generatif jika tersedia untuk properti. Catat periode promo, perubahan versi dan materi baru saat membandingkan hasil. Pisahkan klik situs dari pembayaran dan aktivasi.
5. Tambahkan `/en/` bila ada halaman Inggris yang selesai, lengkap dan didukung operasional. Gunakan canonical per bahasa dan hreflang timbal balik. Pertahankan URL Indonesia serta setelan IDR dan WIB.

## Isu tersisa

Kendali origin/CDN, www, staging, akses Search Console, konfigurasi crawl tingkat CDN, rich results di Google, data p75 lapangan, video SEO produksi dan pratinjau sosial lintas klien belum diverifikasi. Status indeks atau ranking aktual memerlukan data properti. Rincian tes dan pemilik dependensi tersedia di Implementation Report dan Founder Action Checklist.

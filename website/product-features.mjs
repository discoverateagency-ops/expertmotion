export const releaseStatuses = ['Released', 'Beta', 'Internal', 'Awaiting Founder Confirmation'];

// Drafts stay outside public/. A matching customer installer and QA evidence are required for publication.
const drafts = [
  ['Mesin Klip', 'Ubah percakapan panjang menjadi pilihan klip vertikal untuk ditinjau.', 'Impor rekaman percakapan.', 'Periksa bagian sumber dan hasil 9:16 dari versi pembeli.'],
  ['Tujuan pencarian klip', 'Cari momen tanya-jawab atau tips dalam bagian video yang kamu pilih.', 'Pilih tujuan dan rentang pencarian.', 'Jumlah yang diminta adalah batas maksimum kandidat.'],
  ['Transkrip bertanda waktu', 'Gunakan transkrip untuk melihat kalimat yang mengawali klip.', 'Pilih bahasa atau impor transkrip dengan waktu.', 'Uji SRT, VTT, TXT, waktu mulai dan pesan saat format salah.'],
  ['Pilihan mode pencarian', 'Pilih pencarian berdasarkan aturan atau gunakan penyedia AI yang tersambung.', 'Siapkan transkrip atau model transkripsi. Periksa biaya jika memilih AI.', 'Uji mode aturan tanpa kunci dan jelaskan data yang diproses oleh penyedia.'],
  ['Bingkai klip', 'Sesuaikan bingkai untuk pembicara tunggal, wawancara atau slide.', 'Pilih bingkai dan tinjau pergantian pembicara.', 'Uji dua wajah, slide, caption dan pemilihan kait pembuka.'],
  ['Tinjau dan ekspor klip', 'Bandingkan kandidat, periksa alasan dan pilih klip yang akan diekspor.', 'Cek waktu sumber, rapikan batas kalimat dan uji dua ekspor.', 'Skor membantu memilih. Jumlah dan kualitas hasil bergantung pada rekaman.'],
  ['Paket Motion', 'Pilih gaya yang cocok untuk tutorial, video produk atau percakapan.', 'Bandingkan paket pada rekaman yang sama lalu pilih intensitas.', 'Periksa 50 ID dan 10 kategori pada versi pembeli.'],
  ['Rekomendasi paket', 'Siapkan pilihan paket berdasarkan jenis rekamanmu.', 'Pilih manual atau tinjau draf rekomendasi di Diskusi.', 'Periksa kebutuhan koneksi sebelum mengirim draf.'],
  ['Sesuaikan Paket Motion', 'Atur satu gaya agar lebih cocok dengan warna dan suara kanalmu.', 'Coba satu perubahan dan tinjau pratinjau.', 'Unduhan musik pertama dapat membutuhkan koneksi.'],
  ['Latar adegan', 'Letakkan angka dan grafik di latar yang selaras dengan paket.', 'Uji adegan penjelasan dengan wajah di bingkai kecil.', 'Periksa potret, lanskap, warna kustom dan intensitas Kalem.'],
  ['Pemisahan subjek', 'Riset pemisahan orang dari latar rekamannya.', 'Uji rambut, hijab, dua subjek, cahaya rendah dan ekspor penuh.', 'Internal. Audit membuktikan latar adegan grafis saja.'],
  ['Gerakan kamera per paket', 'Bandingkan kamera diam dan gerak digital pada kalimat yang sama.', 'Tinjau blok kamera dan periksa hasil ekspor.', 'Sumber rendah resolusi dan wajah sulit terdeteksi membatasi hasil.'],
  ['Ubah blok kamera', 'Periksa waktu dan kekuatan gerak lalu sesuaikan bila perlu.', 'Ubah satu blok, periksa pratinjau, lalu coba Undo.', 'Jangan samakan rujukan resep dengan jumlah gerakan unik.'],
  ['Caption khas paket', 'Bandingkan kapan kata, angka dan jeda disorot.', 'Coba satu kalimat Indonesia dengan tiga gaya yang sudah diuji.', 'Proyek lama dapat mempertahankan gaya lama.'],
  ['Atur gaya caption', 'Sesuaikan ukuran, posisi, jumlah kata dan warna sorotan.', 'Ubah gaya, ganti paket, lalu periksa pratinjau dan ekspor.', 'Bandingkan varian ekspor secara terpisah.'],
  ['Profil kanal', 'Simpan arahan seperti nada, format dan ajakan untuk proyek berikutnya.', 'Coba profil contoh, lalu buat satu proyek Reels baru.', 'Verifikasi perbedaan pengaruh pada Reels, proyek lama dan Mesin Klip.'],
  ['Sisipan Cerita', 'Tampilkan angka, lokasi atau perbandingan pada bagian penting.', 'Letakkan satu sisipan dan cek posisi wajah saat pembicara bergerak.', 'Pelacakan membantu penempatan. Periksa setiap adegan.'],
  ['Kinetic Beats', 'Beri aksen gerak pada satu momen dalam video.', 'Bandingkan aksen singkat, sisipan, dan Paket Motion.', 'Verifikasi kontrol publik dan hindari menjumlahkan katalog yang tumpang tindih.'],
  ['Diskusi dan Editor', 'Mulai dari ide atau dari rekaman, lalu tinjau rencana edit.', 'Coba “Buang pengulangan dan pertahankan harga terakhir”, tinjau Execute dan Undo.', 'Pisahkan edit manual dari perubahan lewat agen.'],
  ['Siapkan rekaman', 'Rapikan pilihan pengambilan dan cocokkan audio dengan video.', 'Gunakan jalur mic terpisah jika ada dua berkas. Coba jalur video dengan suara bawaan secara terpisah.', 'Periksa ucapan, jeda dan tingkat suara pada hasil.'],
  ['Impor media', 'Simpan video, gambar dan audio di pustaka proyek sebelum menyusun adegan.', 'Impor sampel, tinjau di pustaka dan masukkan ke linimasa.', 'Uji codec per format. Format impor dan ekspor berbeda.'],
  ['Edit manual', 'Potong dan susun ulang bagian di linimasa.', 'Ubah satu potongan, maju per frame dan coba Undo atau Redo.', 'Periksa pintasan di versi yang diuji.'],
  ['Cadangan dan pemulihan proyek', 'Simpan cadangan sebelum perubahan besar dan pulihkan proyek bila dibutuhkan.', 'Buat ZIP uji dan pulihkan di folder terpisah.', 'Verifikasi aset asli yang disertakan sebelum memindahkan proyek.'],
  ['Koneksi AI', 'Gunakan akun penyedia yang didukung sesuai pekerjaanmu.', 'Verifikasi pilihan koneksi dan biaya pada akun uji.', 'Ketersediaan model mengikuti akun dan versi. Endpoint bebas ditolak pada kode yang diperiksa.'],
  ['Hubungkan Claude', 'Tinjau brief, paket atau frame melalui koneksi Claude.', 'Ikuti langkah izin di panduan dan gunakan contoh yang disamarkan.', 'Verifikasi mode baca dan izin perubahan secara terpisah.'],
  ['Caption dari rekaman', 'Buat caption dari ucapan dan periksa kata serta angka yang penting.', 'Bandingkan caption berbasis suara dengan perataan caption dari naskah.', 'Uji model lokal dan bahasa Indonesia serta Inggris pada installer.'],
  ['Narasi suara', 'Bandingkan dua pilihan suara yang membaca naskah yang sama.', 'Pasang model lokal atau gunakan pilihan premium jika tersedia.', 'Periksa hak penggunaan, unduhan awal dan biaya penyedia premium.'],
  ['Pustaka musik', 'Dengarkan musik latar dan cek volume saat ada ucapan.', 'Pilih lagu sesuai suasana, unduh bila diminta dan dengarkan hasil.', 'Periksa izin penggunaan untuk lagu demo dan perilaku unduhan pertama.'],
  ['Pembuat sampul', 'Buat pilihan sampul dari satu frame dan judul.', 'Pilih frame, judul dan gaya. Bandingkan tiga kandidat yang benar-benar dihasilkan.', 'Pembuatan gambar dengan model tambahan memiliki kebutuhan perangkat berbeda.'],
  ['Saran hashtag', 'Pilih ide hashtag berdasarkan isi video dan kanal tujuan.', 'Pilih bahasa dan platform, lalu salin saran yang relevan.', 'Periksa prasyarat model Diskusi. Jangkauan bergantung pada platform dan isi video.'],
  ['Pengelola model', 'Pilih model yang sesuai dengan perangkat dan pekerjaan.', 'Cek model yang sudah terpasang dan ruang kosong sebelum mengunduh.', 'Ukuran dan kebutuhan perangkat mengikuti model dan versi.'],
  ['Format ekspor', 'Pilih format sesuai kebutuhan unggahan atau gambar diam.', 'Uji MP4, GIF, PNG, JPG dan WebM transparan secara terpisah jika tersedia.', 'GIF memiliki batas berbeda dari video. WebM transparan memerlukan proyek yang sesuai.'],
  ['Rasio dan resolusi', 'Sesuaikan bentuk video dengan tujuan unggahan.', 'Ekspor MP4 pendek dan periksa rasio, resolusi, laju bingkai serta hasil akhir.', 'Konfirmasi batas perangkat, profil ekspor dan watermark pada versi pembeli.'],
  ['Kebutuhan PC', 'Cek kecocokan Windows, memori dan ruang sebelum membeli.', 'Coba proyek ringan pada RAM 8 GB dan simpan ruang untuk hasil ekspor.', 'Uji dengan model kosong dan terpasang. GPU opsional untuk fungsi dasar.'],
  ['Privasi dan koneksi', 'Kenali proses yang berjalan di PC dan tindakan yang memakai koneksi.', 'Uji render lokal, unduhan model dan permintaan yang dikirim ke penyedia.', 'Periksa Private Mode dan aliran data di versi pembeli.'],
];

export const features = drafts.map(([title, publicCopy, prerequisites, limits], index) => {
  const id = `F${String(index + 1).padStart(2, '0')}`;
  return {
    id, title, publicCopy, prerequisites, limits,
    status: id === 'F11' ? 'Internal' : 'Awaiting Founder Confirmation',
    build: null, verifiedAt: null, verifiedBy: null, evidence: null, media: [],
    routes: index < 6 ? ['/fitur/mesin-klip/'] : ['/fitur/'],
  };
});

export function releasedFeatures(entries) {
  const ids = new Set();
  return entries.filter(feature => {
    if (ids.has(feature.id) || !releaseStatuses.includes(feature.status)) throw new Error(`Invalid feature ${feature.id}`);
    ids.add(feature.id);
    if (feature.status !== 'Released') return false;
    for (const key of ['build','verifiedAt','verifiedBy','evidence','publicCopy','limits','prerequisites']) {
      if (!feature[key]) throw new Error(`Released feature ${feature.id} requires ${key}`);
    }
    return true;
  });
}

import type { StudioSettings, StudioTemplate } from '../types';

export const SPEAKING_STYLES = [
  'Natural',
  'Conversational',
  'Professional',
  'Friendly',
  'Documentary',
  'News Anchor',
  'Storytelling',
  'Dramatic',
  'Motivational',
  'Emotional',
  'Calm',
  'Whispering',
  'Energetic',
  'Cinematic',
] as const;

export const EMOTIONS = [
  'Bahagia',
  'Sedih',
  'Marah',
  'Takut',
  'Semangat',
  'Tenang',
  'Terharu',
  'Serius',
  'Antusias',
  'Meyakinkan',
  'Misterius',
  'Lucu',
] as const;

export const LANGUAGES = [
  'Bahasa Indonesia',
  'English (US)',
  'English (UK)',
  'Bahasa Melayu',
  '日本語 (Japanese)',
  '한국어 (Korean)',
  'العربية (Arabic)',
  'Español',
  'Français',
  'Deutsch',
] as const;

export const SPEED_OPTIONS = ['Sangat Lambat', 'Lambat', 'Normal', 'Cepat', 'Sangat Cepat'] as const;
export const INTONATION_OPTIONS = ['Alami', 'Datar & Stabil', 'Ekspresif', 'Tegas & Menekankan', 'Melodius'] as const;
export const PITCH_OPTIONS = ['Rendah / Berat', 'Agak Rendah', 'Normal', 'Agak Tinggi', 'Tinggi / Cerah'] as const;
export const PAUSE_OPTIONS = ['Singkat', 'Normal', 'Panjang / Dramatis'] as const;

export interface AudioTagItem {
  id: string;
  label: string;
  tag: string;
  category: 'Jeda' | 'Napas & Ekspresi' | 'Backchannel';
  description: string;
}

export const AUDIO_TAGS: AudioTagItem[] = [
  { id: 'pause', label: 'Pause', tag: '[pause]', category: 'Jeda', description: 'Jeda standar antar frasa' },
  { id: 'short-pause', label: 'Short Pause', tag: '[short pause]', category: 'Jeda', description: 'Jeda singkat 0.3 detik' },
  { id: 'long-pause', label: 'Long Pause', tag: '[long pause]', category: 'Jeda', description: 'Jeda panjang dramatis' },
  { id: 'breath', label: 'Breath', tag: '<breath>', category: 'Napas & Ekspresi', description: 'Tarikan napas alami sebelum kalimat' },
  { id: 'sigh', label: 'Sigh', tag: '<sigh>', category: 'Napas & Ekspresi', description: 'Helaan napas emosional atau lega' },
  { id: 'laugh', label: 'Laugh', tag: '<laugh>', category: 'Napas & Ekspresi', description: 'Tawa ringan alami' },
  { id: 'chuckle', label: 'Chuckle', tag: '<chuckle>', category: 'Napas & Ekspresi', description: 'Tawa kecil / terkekeh hangat' },
  { id: 'whisper', label: 'Whispering', tag: '(berbisik lembut)', category: 'Napas & Ekspresi', description: 'Instruksi nada berbisik' },
  { id: 'shout', label: 'Shout', tag: '(suara lantang penuh tenaga)', category: 'Napas & Ekspresi', description: 'Penekanan suara keras dan tegas' },
  { id: 'cry', label: 'Cry', tag: '(suara bergetar haru)', category: 'Napas & Ekspresi', description: 'Ekspresi sedih atau menangis lirih' },
  { id: 'gasp', label: 'Gasp', tag: '<gasp>', category: 'Napas & Ekspresi', description: 'Tarik napas kaget / takjub' },
  { id: 'giggle', label: 'Giggle', tag: '<giggle>', category: 'Napas & Ekspresi', description: 'Tawa ceria singkat' },
  { id: 'mhm', label: 'Mhm', tag: '|mhm|', category: 'Backchannel', description: 'Respons persetujuan alami dalam dialog' },
  { id: 'yeah', label: 'Yeah', tag: '|yeah|', category: 'Backchannel', description: 'Respons antusias dalam percakapan' },
];

export interface StudioThemeOption {
  id: 'studio-dark' | 'studio-light' | 'midnight-amber' | 'emerald-broadcast';
  label: string;
  subtitle: string;
  isDark: boolean;
  swatchBg: string;
  swatchCard: string;
  swatchAccent: string;
}

export const STUDIO_THEMES: StudioThemeOption[] = [
  {
    id: 'studio-dark',
    label: 'Obsidian Azure',
    subtitle: 'Dark Mode Studio Utama',
    isDark: true,
    swatchBg: '#090D16',
    swatchCard: '#111827',
    swatchAccent: '#0EA5E9',
  },
  {
    id: 'studio-light',
    label: 'Studio Terang',
    subtitle: 'Light Mode Bersih',
    isDark: false,
    swatchBg: '#F8FAFC',
    swatchCard: '#FFFFFF',
    swatchAccent: '#0284C7',
  },
  {
    id: 'midnight-amber',
    label: 'Mastering Amber',
    subtitle: 'Meja Mastering Hangat',
    isDark: true,
    swatchBg: '#120E0A',
    swatchCard: '#1D1610',
    swatchAccent: '#F59E0B',
  },
  {
    id: 'emerald-broadcast',
    label: 'Siaran Emerald',
    subtitle: 'Konsol Radio Modern',
    isDark: true,
    swatchBg: '#061311',
    swatchCard: '#0E211D',
    swatchAccent: '#10B981',
  },
];

export const DEFAULT_SETTINGS: StudioSettings = {
  theme: 'studio-dark',
  defaultModel: 'gemini-3.8-flash-tts',
  defaultVoice: 'Kore',
  defaultLanguage: 'Bahasa Indonesia',
  defaultExportFormat: 'WAV',
  autoSaveProjects: true,
};

export const STUDIO_TEMPLATES: StudioTemplate[] = [
  {
    id: 'tpl-berita',
    title: 'Berita Utama Harian',
    categoryLabel: 'Berita',
    targetSection: 'tts',
    description: 'Format penyiar berita televisi atau radio dengan artikulasi presisi dan tempo tegas.',
    voiceName: 'Kore',
    model: 'gemini-3.8-flash-lite-tts',
    style: 'News Anchor',
    emotion: 'Serius',
    language: 'Bahasa Indonesia',
    sampleScript:
      'Selamat malam pemirsa, Anda menyaksikan kilas berita utama malam ini. Pemerintah resmi meluncurkan program transformasi digital bagi pelaku UMKM di tiga puluh empat provinsi guna memperluas akses pasar ekspor.',
  },
  {
    id: 'tpl-dokumenter',
    title: 'Narasi Dokumenter Alam',
    categoryLabel: 'Dokumenter',
    targetSection: 'tts',
    description: 'Narasi suara dalam, tenang, dan sinematik untuk film dokumenter atau profil sejarah.',
    voiceName: 'Charon',
    model: 'gemini-3.8-flash-tts',
    style: 'Documentary',
    emotion: 'Tenang',
    language: 'Bahasa Indonesia',
    sampleScript:
      '<breath> Di balik kabut pagi pegunungan Papua, ribuan spesies endemik menjaga keseimbangan ekosistem yang telah bertahan jutaan tahun. [long pause] Setiap tetes embun menyimpan kisah kehidupan yang jarang tersentuh manusia.',
  },
  {
    id: 'tpl-cerita-anak',
    title: 'Cerita Anak Interaktif',
    categoryLabel: 'Cerita Anak',
    targetSection: 'tts',
    description: 'Nada suara ceria, ekspresif, dan hangat untuk konten edukasi dan hiburan anak.',
    voiceName: 'Puck',
    model: 'gemini-3.8-flash-tts',
    style: 'Storytelling',
    emotion: 'Bahagia',
    language: 'Bahasa Indonesia',
    sampleScript:
      '<giggle> Halo teman-teman! Hari ini Kiko si kelinci kecil menemukan peta harta karun di balik pohon mangga! <gasp> Kira-kira ada apa ya di ujung pelangi sana? Ayo kita ikuti jejaknya bersama-sama!',
  },
  {
    id: 'tpl-dongeng',
    title: 'Dongeng Sebelum Tidur',
    categoryLabel: 'Dongeng',
    targetSection: 'tts',
    description: 'Pembacaan cerita klasik dengan intonasi lembut dan ritme menenangkan.',
    voiceName: 'Aoede',
    model: 'gemini-3.8-flash-tts',
    style: 'Calm',
    emotion: 'Terharu',
    language: 'Bahasa Indonesia',
    sampleScript:
      '<sigh> Malam pun tiba menyelimuti desa kecil di tepi danau perak. Di beranda kayu, sang nenek mulai memetik kecapi tuanya, mengantar angin malam membawa pesan tentang ketulusan dan harapan.',
  },
  {
    id: 'tpl-pengumuman',
    title: 'Pengumuman Resmi Gedung & Bandara',
    categoryLabel: 'Pengumuman',
    targetSection: 'tts',
    description: 'Suara jernih dan berwibawa untuk informasi publik, acara, atau fasilitas umum.',
    voiceName: 'Orus',
    model: 'gemini-3.8-flash-lite-tts',
    style: 'Professional',
    emotion: 'Serius',
    language: 'Bahasa Indonesia',
    sampleScript:
      'Perhatian kepada seluruh pengunjung. Acara seminar utama akan segera dimulai dalam sepuluh menit di Ruang Nusantara lantai dua. Dimohon untuk menyiapkan tanda pengenal dan menempati kursi yang telah disediakan. Terima kasih.',
  },
  {
    id: 'tpl-podcast',
    title: 'Podcast Obrolan Teknologi',
    categoryLabel: 'Podcast',
    targetSection: 'podcast',
    description: 'Template podcast dua pembicara dengan alur diskusi santai namun berbobot.',
    voiceName: 'Puck',
    model: 'gemini-3.8-flash-tts',
    style: 'Conversational',
    emotion: 'Antusias',
    language: 'Bahasa Indonesia',
    sampleScript:
      'Selamat datang di episode terbaru Ruang Suara! Hari ini kita bakal mengupas bagaimana kecerdasan buatan mengubah cara kreator Indonesia memproduksi konten audio berkualitas studio dari rumah.',
  },
  {
    id: 'tpl-iklan-radio',
    title: 'Spot Iklan Radio 30 Detik',
    categoryLabel: 'Iklan Radio',
    targetSection: 'ads',
    description: 'Struktur iklan cepat yang langsung menarik perhatian pendengar sejak detik pertama.',
    voiceName: 'Fenrir',
    model: 'gemini-3.8-flash-tts',
    style: 'Energetic',
    emotion: 'Semangat',
    language: 'Bahasa Indonesia',
    sampleScript:
      'Butuh kopi racikan asli Nusantara untuk menemani lembur malam ini? Kunjungi Kopi Senja di Jalan Sudirman! Racikan biji pilihan, aroma khas, dan suasana nyaman menanti Anda setiap hari.',
  },
  {
    id: 'tpl-audiobook',
    title: 'Pembuka Bab Audiobook',
    categoryLabel: 'Audiobook',
    targetSection: 'tts',
    description: 'Tempo teratur dengan artikulasi jelas untuk kenyamanan mendengar jangka panjang.',
    voiceName: 'Charon',
    model: 'gemini-3.8-flash-lite-tts',
    style: 'Storytelling',
    emotion: 'Tenang',
    language: 'Bahasa Indonesia',
    sampleScript:
      'Bab Satu: Jejak di Pelabuhan Lama. Angin selatan bertiup kencang membawa aroma garam laut ketika kapal kayu terakhir merapat di dermaga batu itu.',
  },
  {
    id: 'tpl-motivasi',
    title: 'Monolog Motivasi Pagi',
    categoryLabel: 'Motivasi',
    targetSection: 'tts',
    description: 'Intonasi menggugah, penuh keyakinan, dan bertenaga untuk konten pengembangan diri.',
    voiceName: 'Fenrir',
    model: 'gemini-3.8-flash-tts',
    style: 'Motivational',
    emotion: 'Meyakinkan',
    language: 'Bahasa Indonesia',
    sampleScript:
      '<breath> Setiap langkah besar selalu dimulai dari keberanian mengambil satu keputusan kecil hari ini. [short pause] Jangan menunggu keadaan menjadi sempurna; mulailah dengan apa yang ada di tanganmu sekarang.',
  },
  {
    id: 'tpl-edukasi',
    title: 'Penjelasan Konsep Edukasi',
    categoryLabel: 'Edukasi',
    targetSection: 'tts',
    description: 'Gaya pengajar yang ramah, terstruktur, dan mudah dipahami siswa atau mahasiswa.',
    voiceName: 'Zephyr',
    model: 'gemini-3.8-flash-lite-tts',
    style: 'Friendly',
    emotion: 'Tenang',
    language: 'Bahasa Indonesia',
    sampleScript:
      'Pernahkah kalian bertanya bagaimana gelombang suara berubah menjadi sinyal digital? Proses ini dimulai ketika mikrofon menangkap getaran udara, lalu mencacahnya menjadi ribuan titik sampel setiap detik.',
  },
  {
    id: 'tpl-wisata',
    title: 'Narasi Promosi Destinasi Wisata',
    categoryLabel: 'Narasi Wisata',
    targetSection: 'tts',
    description: 'Narasi puitis dan memikat untuk video profil pariwisata dan budaya daerah.',
    voiceName: 'Aoede',
    model: 'gemini-3.8-flash-tts',
    style: 'Cinematic',
    emotion: 'Antusias',
    language: 'Bahasa Indonesia',
    sampleScript:
      '<breath> Saksikan keajaiban matahari terbit di ufuk timur Danau Toba. Perpaduan budaya Batak yang hangat, kuliner otentik, dan panorama alam menakjubkan siap menyambut perjalanan Anda.',
  },
  {
    id: 'tpl-video-promo',
    title: 'Voice Over Video Promosi Produk',
    categoryLabel: 'Video Promosi',
    targetSection: 'tts',
    description: 'Suara modern dan dinamis untuk iklan video pendek, reel, atau peluncuran aplikasi.',
    voiceName: 'Leda',
    model: 'gemini-3.8-flash-tts',
    style: 'Energetic',
    emotion: 'Bahagia',
    language: 'Bahasa Indonesia',
    sampleScript:
      'Kelola keuangan usaha Anda tanpa ribet! Dengan satu aplikasi terpadu, catat pemasukan, pantau stok barang, dan buat laporan bulanan hanya dalam hitungan detik.',
  },
  {
    id: 'tpl-presentasi',
    title: 'Narasi Presentasi Korporat',
    categoryLabel: 'Presentasi',
    targetSection: 'tts',
    description: 'Profesional, meyakinkan, dan rapi untuk video profil perusahaan atau pitch deck.',
    voiceName: 'Orus',
    model: 'gemini-3.8-flash-lite-tts',
    style: 'Professional',
    emotion: 'Meyakinkan',
    language: 'Bahasa Indonesia',
    sampleScript:
      'Sepanjang tahun berjalan, kolaborasi lintas tim berhasil meningkatkan efisiensi operasional sebesar dua puluh delapan persen sekaligus menjaga kepuasan mitra di seluruh Indonesia.',
  },
  {
    id: 'tpl-pembelajaran',
    title: 'Modul Materi Pembelajaran E-Learning',
    categoryLabel: 'Materi Pembelajaran',
    targetSection: 'tts',
    description: 'Artikulasi lambat-sedang yang nyaman disimak peserta pelatihan daring.',
    voiceName: 'Kore',
    model: 'gemini-3.8-flash-lite-tts',
    style: 'Natural',
    emotion: 'Tenang',
    language: 'Bahasa Indonesia',
    sampleScript:
      'Pada modul ketiga ini, kita akan mempelajari tiga prinsip dasar desain antarmuka: hierarki visual, konsistensi komponen, dan keterbacaan tipografi.',
  },
  {
    id: 'tpl-drama-audio',
    title: 'Adegan Drama Audio Misteri',
    categoryLabel: 'Drama Audio',
    targetSection: 'multispeaker',
    description: 'Format dialog dramatis penuh emosi dan jeda atmosferik untuk sandiwara radio.',
    voiceName: 'Charon',
    model: 'gemini-3.8-flash-tts',
    style: 'Dramatic',
    emotion: 'Misterius',
    language: 'Bahasa Indonesia',
    sampleScript:
      '<breath> Pintu gudang tua itu berderit pelan. [short pause] Jangan melangkah lebih jauh sebelum senternya menyala, ada sesuatu yang bergerak di sudut ruangan.',
  },
];

export function formatTanggalID(timestamp: number): string {
  const date = new Date(timestamp);
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatWaktuWIB(timestamp: number): string {
  const date = new Date(timestamp);
  const formatted = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
  return `${formatted} WIB`;
}

export function formatTanggalWaktuWIB(timestamp: number): string {
  const date = new Date(timestamp);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.day}/${map.month}/${map.year} · ${map.hour}:${map.minute} WIB`;
}

export function formatAngkaID(num: number): string {
  return new Intl.NumberFormat('id-ID').format(num);
}

export function formatDurasi(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export type AdminSectionId =
  | 'ringkasan'
  | 'umkm'
  | 'investor'
  | 'produk'
  | 'kemitraan'
  | 'ekspansi'
  | 'laporan'
  | 'bantuan'
  | 'aktivitas'
  | 'pengaturan';

export type BackendModerationAction = {
  id: string;
  action: 'suspend' | 'restore' | 'dismiss' | string;
  note: string;
  created_at: string;
};

export type BackendReport = {
  id: string;
  business_name: string;
  reason: string;
  status: 'open' | 'in_progress' | 'resolved' | 'dismissed' | string;
  account_status: 'active' | 'suspended' | string;
  created_at: string;
  reporter_name?: string;
  category?: string;
  has_evidence?: boolean;
  target_type?: 'UMKM' | 'Akun' | string;
  rejection_reason?: string;
  actions: BackendModerationAction[];
};

export type UmkmRow = {
  imageId?: string | null;
  id: string;
  code: string;
  name: string;
  owner: string;
  email: string;
  category: string;
  region: string;
  accountStatus: 'Aktif' | 'Ditangguhkan';
  verificationStatus: 'Terverifikasi' | 'Perlu Verifikasi';
  createdAt: string;
  avatarTone: 'indigo' | 'violet' | 'amber' | 'emerald';
  note?: string;
};

export type InvestorRow = {
  id: string;
  handle: string;
  fullName: string;
  email: string;
  investorType: 'Individu' | 'Institusi';
  region: string;
  profileStatus: 'Aktif' | 'Ditangguhkan';
  verificationStatus: 'Terverifikasi' | 'Perlu Verifikasi';
  joinedAt: string;
  avatarTone: 'indigo' | 'violet' | 'amber' | 'emerald';
  note?: string;
};

export type ProductRow = {
  id: string;
  name: string;
  sku: string;
  category: string;
  umkmName: string;
  umkmCode: string;
  status: 'Dipublikasikan' | 'Perlu Peninjauan' | 'Ditolak';
  reviewedAt: string;
  image: string;
  imageId?: string | null;
  rejectionReason?: string;
  note?: string;
};

export type PartnershipRow = {
  id: string;
  code: string;
  umkmName: string;
  partnerName: string;
  partnershipType: 'Pendanaan' | 'Distribusi' | 'Pengembangan Produk' | 'Ekspansi Pasar';
  status: 'Aktif' | 'Dalam Proses' | 'Bermasalah' | 'Selesai';
  flagType: 'none' | 'review' | 'complaint';
  flagLabel: string;
  updatedAt: string;
  note?: string;
};

export type ExpansionRow = {
  id: string;
  code: string;
  title: string;
  umkmName: string;
  umkmCode: string;
  sector: string;
  targetRegion: string;
  reviewStatus: 'Disetujui' | 'Dalam Review' | 'Perlu Revisi' | 'Ditolak';
  planStatus?: string;
  submittedAt: string;
  reason?: string;
  note?: string;
};

export type UserReportRow = {
  id: string;
  reportCode: string;
  reporterName: string;
  targetType: 'UMKM' | 'Akun';
  targetLabel: string;
  targetName: string;
  category: 'Spam Listing' | 'Penyalahgunaan Akun' | 'Konten Menyesatkan' | 'Pelanggaran Hak Cipta';
  hasEvidence: boolean;
  status: 'Baru' | 'Diproses' | 'Ditinjau' | 'Ditolak';
  reportedAt: string;
  summary: string;
  rejectionReason?: string;
  backendReport?: BackendReport;
};

export type SupportTicketRow = {
  id: string;
  ticketCode: string;
  userName: string;
  subject: string;
  category: 'Akun & Profil' | 'Verifikasi' | 'Fitur & Layanan' | 'Peluang Ekspansi';
  status: 'Baru' | 'Diproses' | 'Menunggu Respon' | 'Selesai';
  createdAt: string;
  lastRepliedAt: string;
  message: string;
  replies: { sender: string; body: string; time: string }[];
};

export type ActivityLogRow = {
  id: string;
  time: string;
  admin: string;
  activity: string;
  activityType: 'Moderasi Akun' | 'Moderasi Produk' | 'Laporan Pengguna' | 'Bantuan Pengguna';
  targetId: string;
  detail: string;
  shortSentence: string;
  shortTarget: string;
};

export type AdminProfileSettings = {
  fullName: string;
  roleTitle: string;
  email: string;
  phone: string;
  bio: string;
  photoPreview?: string;
};

export type AdminNotificationPrefs = {
  newReports: boolean;
  urgentTickets: boolean;
  expansionSubmissions: boolean;
  dailyDigest: boolean;
};

export type AdminSystemPrefs = {
  autoFlagThreshold: string;
  productModerationMode: 'manual' | 'semi' | 'auto';
  logRetentionDays: string;
  maintenanceBanner: boolean;
};

export const ADMIN_SECTION_META: Record<
  AdminSectionId,
  {
    path: string;
    navLabel: string;
    pageTitle: string;
    subtitle: string;
    searchPlaceholder: string;
  }
> = {
  ringkasan: {
    path: '/admin',
    navLabel: 'Dashboard',
    pageTitle: 'Dashboard',
    subtitle: 'Kelola pengguna, moderasi platform, dan pantau aktivitas Lokama.',
    searchPlaceholder: 'Cari UMKM, investor, laporan, atau pengguna...',
  },
  umkm: {
    path: '/admin/umkm',
    navLabel: 'UMKM',
    pageTitle: 'UMKM',
    subtitle: 'Kelola data UMKM, verifikasi, dan moderasi akun pelaku usaha.',
    searchPlaceholder: 'Cari UMKM, nama usaha, atau email...',
  },
  investor: {
    path: '/admin/investor',
    navLabel: 'Investor',
    pageTitle: 'Investor',
    subtitle: 'Kelola data investor, verifikasi profil, dan pantau aktivitas investasi.',
    searchPlaceholder: 'Cari nama investor atau email...',
  },
  produk: {
    path: '/admin/produk',
    navLabel: 'Katalog Produk',
    pageTitle: 'Katalog Produk',
    subtitle: 'Kelola, tinjau, dan moderasi produk yang dipublikasikan oleh UMKM.',
    searchPlaceholder: 'Cari nama produk, UMKM, atau SKU...',
  },
  kemitraan: {
    path: '/admin/kemitraan',
    navLabel: 'Kemitraan',
    pageTitle: 'Kemitraan',
    subtitle: 'Pantau aktivitas kemitraan, kelola pengajuan, dan tangani isu kemitraan.',
    searchPlaceholder: 'Cari nama UMKM/investor atau ID kemitraan...',
  },
  ekspansi: {
    path: '/admin/ekspansi',
    navLabel: 'Peluang Ekspansi',
    pageTitle: 'Peluang Ekspansi',
    subtitle: 'Kelola peluang ekspansi UMKM, tinjau kelayakan, dan moderasi publikasi.',
    searchPlaceholder: 'Cari judul peluang, UMKM, atau wilayah...',
  },
  laporan: {
    path: '/admin/laporan',
    navLabel: 'Laporan Pengguna',
    pageTitle: 'Laporan Pengguna',
    subtitle:
      'Tinjau dan tindak lanjuti laporan dari pengguna terkait akun, konten, atau aktivitas di platform.',
    searchPlaceholder: 'Cari ID laporan, pelapor, atau target...',
  },
  bantuan: {
    path: '/admin/bantuan',
    navLabel: 'Bantuan Pengguna',
    pageTitle: 'Bantuan Pengguna',
    subtitle:
      'Kelola tiket bantuan, tanggapi pertanyaan, dan pastikan kendala pengguna terselesaikan.',
    searchPlaceholder: 'Cari nomor tiket, subjek, atau pengguna...',
  },
  aktivitas: {
    path: '/admin/aktivitas',
    navLabel: 'Log Aktivitas',
    pageTitle: 'Log Aktivitas',
    subtitle: 'Audit trail seluruh aktivitas admin di sistem Lokama.',
    searchPlaceholder: 'Cari aktivitas, admin, atau ID terkait...',
  },
  pengaturan: {
    path: '/admin/pengaturan',
    navLabel: 'Pengaturan',
    pageTitle: 'Pengaturan',
    subtitle:
      'Kelola profil admin, pengaturan akun, keamanan, notifikasi, dan preferensi sistem Lokama.',
    searchPlaceholder: 'Cari pengaturan, fitur, atau bantuan...',
  },
};

const TONES: ('indigo' | 'violet' | 'amber' | 'emerald')[] = [
  'indigo',
  'violet',
  'amber',
  'emerald',
];

const EXTRA_UMKM_TEMPLATES = [
  ['Tenun Sikka Mandiri', 'Yohanes Laka', 'yohanes@tenunsikka.id', 'Fashion & Kriya', 'Yogyakarta'],
  [
    'Sari Rempah Nusantara',
    'Hendrik Gunawan',
    'hendrik@sarirempah.id',
    'Olahan Pangan',
    'Surabaya',
  ],
  ['Kedai Kopi Lereng', 'Bagas Pratama', 'bagas@kopilereng.id', 'Minuman', 'Semarang'],
  ['Roti Susu Lembang', 'Lestari Putri', 'lestari@rotilembang.id', 'Makanan & Minuman', 'Bandung'],
  ['Anyaman Pandan Bali', 'Made Suartika', 'made@pandanbali.id', 'Fashion & Kriya', 'Yogyakarta'],
  ['Sambal Roa Manado', 'Meiske Tumbel', 'meiske@sambalroa.id', 'Olahan Pangan', 'Jakarta'],
  ['Teh Herbal Dieng', 'Slamet Raharjo', 'slamet@tehdieng.id', 'Minuman', 'Semarang'],
  [
    'Keripik Tempe Malang',
    'Wahyu Setiawan',
    'wahyu@tempemalang.id',
    'Makanan & Minuman',
    'Surabaya',
  ],
  [
    'Songket Palembang Jaya',
    'Fitriani Rahman',
    'fitri@songketjaya.id',
    'Fashion & Kriya',
    'Jakarta',
  ],
  ['Madu Hutan Sumbawa', 'Rizal Fahmi', 'rizal@madusumbawa.id', 'Olahan Pangan', 'Bandung'],
  [
    'Cokelat Artisan Jogja',
    'Nadia Kusuma',
    'nadia@cokelatjogja.id',
    'Makanan & Minuman',
    'Yogyakarta',
  ],
  ['Kopi Robusta Temanggung', 'Agus Salim', 'agus@kopitemanggung.id', 'Minuman', 'Semarang'],
  [
    'Batik Tulis Pekalongan',
    'Sri Wahyuni',
    'sri@batikpekalongan.id',
    'Fashion & Kriya',
    'Semarang',
  ],
  ['Kerupuk Ikan Tenggiri', 'Hendra Wijaya', 'hendra@kerupukikan.id', 'Olahan Pangan', 'Surabaya'],
  ['Sirup Markisa Medan', 'Rina Siregar', 'rina@markisamedan.id', 'Minuman', 'Jakarta'],
  ['Kue Lapis Legit Ponti', 'Susi Susanti', 'susi@lapisponti.id', 'Makanan & Minuman', 'Bandung'],
  ['Kulit Garut Heritage', 'Dedi Mulyadi', 'dedi@kulitgarut.id', 'Fashion & Kriya', 'Bandung'],
  ['Dendeng Balado Padang', 'Yusuf Hakim', 'yusuf@dendengpadang.id', 'Olahan Pangan', 'Jakarta'],
] as const;

const BASE_UMKM_ROWS: UmkmRow[] = [
  {
    id: 'umkm-1',
    code: 'UMKM-00124',
    name: 'Batik Citra Rasa',
    owner: 'Budi Santoso',
    email: 'budi@citrarasa.id',
    category: 'Fashion & Kriya',
    region: 'Yogyakarta',
    accountStatus: 'Aktif',
    verificationStatus: 'Terverifikasi',
    createdAt: '12 Jan 2025',
    avatarTone: 'indigo',
  },
  {
    id: 'umkm-2',
    code: 'UMKM-00231',
    name: 'Dapur Mamas',
    owner: 'Nur Aini',
    email: 'nuraini@dapurmamas.id',
    category: 'Makanan & Minuman',
    region: 'Bandung',
    accountStatus: 'Aktif',
    verificationStatus: 'Terverifikasi',
    createdAt: '10 Jan 2025',
    avatarTone: 'violet',
  },
  {
    id: 'umkm-3',
    code: 'UMKM-00276',
    name: 'Kopi Langit',
    owner: 'Andi Pratama',
    email: 'andi@kopilangit.id',
    category: 'Minuman',
    region: 'Jakarta',
    accountStatus: 'Ditangguhkan',
    verificationStatus: 'Perlu Verifikasi',
    createdAt: '08 Jan 2025',
    avatarTone: 'amber',
  },
  {
    id: 'umkm-4',
    code: 'UMKM-00301',
    name: 'Kreasi Pangan',
    owner: 'Fajar Hidayat',
    email: 'fajar@kreasipangan.id',
    category: 'Olahan Pangan',
    region: 'Surabaya',
    accountStatus: 'Aktif',
    verificationStatus: 'Terverifikasi',
    createdAt: '05 Jan 2025',
    avatarTone: 'emerald',
  },
  {
    id: 'umkm-5',
    code: 'UMKM-00319',
    name: 'Kriya Nusantara',
    owner: 'Dewi Anggraini',
    email: 'dewi@kriyanusantara.id',
    category: 'Fashion & Kriya',
    region: 'Yogyakarta',
    accountStatus: 'Aktif',
    verificationStatus: 'Terverifikasi',
    createdAt: '04 Jan 2025',
    avatarTone: 'indigo',
  },
  {
    id: 'umkm-6',
    code: 'UMKM-00342',
    name: 'Brownies Bu Rina',
    owner: 'Rina Kusuma',
    email: 'rina@browniesrina.id',
    category: 'Makanan & Minuman',
    region: 'Semarang',
    accountStatus: 'Aktif',
    verificationStatus: 'Terverifikasi',
    createdAt: '02 Jan 2025',
    avatarTone: 'violet',
  },
];

export const INITIAL_UMKM_ROWS: UmkmRow[] = [
  ...BASE_UMKM_ROWS,
  ...Array.from({ length: 114 }, (_, idx) => {
    const [baseName, owner, email, category, region] =
      EXTRA_UMKM_TEMPLATES[idx % EXTRA_UMKM_TEMPLATES.length];
    const batch = Math.floor(idx / EXTRA_UMKM_TEMPLATES.length);
    const suffix = batch === 0 ? '' : ` Cabang ${batch + 1}`;
    const suspended = idx % 9 === 4;
    const day = String(28 - (idx % 27)).padStart(2, '0');
    const month = idx < 28 ? 'Des 2024' : idx < 56 ? 'Nov 2024' : 'Okt 2024';
    return {
      id: `umkm-ext-${idx + 1}`,
      code: `UMKM-${String(360 + idx * 7).padStart(5, '0')}`,
      name: `${baseName}${suffix}`,
      owner,
      email: batch === 0 ? email : email.replace('@', `${batch + 1}@`),
      category,
      region,
      accountStatus: suspended ? ('Ditangguhkan' as const) : ('Aktif' as const),
      verificationStatus:
        suspended || idx % 7 === 3 ? ('Perlu Verifikasi' as const) : ('Terverifikasi' as const),
      createdAt: `${day} ${month}`,
      avatarTone: TONES[idx % TONES.length],
    };
  }),
];

const EXTRA_INVESTOR_TEMPLATES = [
  ['inv_dharmavc', 'Dharma Capital', 'desk@dharmacapital.id', 'Institusi', 'Jakarta'],
  ['inv_nadia_p', 'Nadia Permata', 'nadia.p@investor.id', 'Individu', 'Bandung'],
  ['inv_samudera', 'Samudera Growth', 'deal@samuderagrowth.co', 'Institusi', 'Surabaya'],
  ['inv_rizky_w', 'Rizky Wijaya', 'rizky.w@mail.id', 'Individu', 'Yogyakarta'],
  ['inv_merdeka', 'Merdeka Equity', 'hello@merdekaequity.id', 'Institusi', 'Jakarta'],
  ['inv_tiara_s', 'Tiara Sari', 'tiara.sari@angel.id', 'Individu', 'Bandung'],
  ['inv_kencana', 'Kencana Fund', 'invest@kencanafund.id', 'Institusi', 'Surabaya'],
  ['inv_bima_k', 'Bima Kusuma', 'bima@kusumainvest.id', 'Individu', 'Jakarta'],
  ['inv_cakra', 'Cakra Ventures', 'team@cakraventures.id', 'Institusi', 'Yogyakarta'],
  ['inv_putri_a', 'Putri Amanda', 'putri.amanda@email.id', 'Individu', 'Bandung'],
  ['inv_garuda_id', 'Garuda Impact Fund', 'impact@garudafund.id', 'Institusi', 'Jakarta'],
  ['inv_hendra_t', 'Hendra Tanoto', 'hendra.t@invest.co', 'Individu', 'Surabaya'],
] as const;

const BASE_INVESTOR_ROWS: InvestorRow[] = [
  {
    id: 'inv-1',
    handle: 'inv_arya88',
    fullName: 'Arya Wibowo',
    email: 'arya88@email.com',
    investorType: 'Individu',
    region: 'Jakarta',
    profileStatus: 'Aktif',
    verificationStatus: 'Terverifikasi',
    joinedAt: '15 Jan 2025',
    avatarTone: 'indigo',
  },
  {
    id: 'inv-2',
    handle: 'inv_salsabila',
    fullName: 'Salsabila Putri',
    email: 'salsabila@invest.id',
    investorType: 'Institusi',
    region: 'Bandung',
    profileStatus: 'Aktif',
    verificationStatus: 'Terverifikasi',
    joinedAt: '12 Jan 2025',
    avatarTone: 'violet',
  },
  {
    id: 'inv-3',
    handle: 'inv_rajaputra',
    fullName: 'Raja Putra',
    email: 'raja@investasi.co',
    investorType: 'Individu',
    region: 'Surabaya',
    profileStatus: 'Ditangguhkan',
    verificationStatus: 'Perlu Verifikasi',
    joinedAt: '09 Jan 2025',
    avatarTone: 'amber',
  },
  {
    id: 'inv-4',
    handle: 'inv_nusantara',
    fullName: 'Nusantara Capital',
    email: 'info@nusantaracapital.id',
    investorType: 'Institusi',
    region: 'Jakarta',
    profileStatus: 'Aktif',
    verificationStatus: 'Terverifikasi',
    joinedAt: '06 Jan 2025',
    avatarTone: 'emerald',
  },
  {
    id: 'inv-5',
    handle: 'inv_pramudya',
    fullName: 'Pramudya Ventures',
    email: 'desk@pramudya.vc',
    investorType: 'Institusi',
    region: 'Yogyakarta',
    profileStatus: 'Aktif',
    verificationStatus: 'Terverifikasi',
    joinedAt: '03 Jan 2025',
    avatarTone: 'indigo',
  },
];

export const INITIAL_INVESTOR_ROWS: InvestorRow[] = [
  ...BASE_INVESTOR_ROWS,
  ...Array.from({ length: 115 }, (_, idx) => {
    const [baseHandle, fullName, email, investorType, region] =
      EXTRA_INVESTOR_TEMPLATES[idx % EXTRA_INVESTOR_TEMPLATES.length];
    const batch = Math.floor(idx / EXTRA_INVESTOR_TEMPLATES.length);
    const suspended = idx % 10 === 4;
    const day = String(28 - (idx % 27)).padStart(2, '0');
    const month = idx < 28 ? 'Des 2024' : idx < 56 ? 'Nov 2024' : 'Okt 2024';
    return {
      id: `inv-ext-${idx + 1}`,
      handle: batch === 0 ? baseHandle : `${baseHandle}_${batch + 1}`,
      fullName: batch === 0 ? fullName : `${fullName} ${batch + 1}`,
      email: batch === 0 ? email : email.replace('@', `${batch + 1}@`),
      investorType,
      region,
      profileStatus: suspended ? ('Ditangguhkan' as const) : ('Aktif' as const),
      verificationStatus:
        suspended || idx % 6 === 2 ? ('Perlu Verifikasi' as const) : ('Terverifikasi' as const),
      joinedAt: `${day} ${month}`,
      avatarTone: TONES[idx % TONES.length],
    };
  }),
];

const EXTRA_PRODUCT_TEMPLATES = [
  [
    'Roti Susu Lembut',
    'ROT',
    'Makanan & Minuman',
    'Roti Susu Lembang',
    'UMKM-00381',
    '/images/lokama-product-bread.webp',
  ],
  [
    'Kukis Choco Chip',
    'KUK',
    'Makanan & Minuman',
    'Brownies Bu Rina',
    'UMKM-00342',
    '/images/lokama-product-cookies.webp',
  ],
  [
    'Tas Anyaman Rotan',
    'TAS',
    'Fashion',
    'Kriya Nusantara',
    'UMKM-00319',
    '/images/lokama-product-rattan.webp',
  ],
  [
    'Cold Brew Arabika 250ml',
    'CLD',
    'Minuman',
    'Kedai Kopi Lereng',
    'UMKM-00374',
    '/images/lokama-product-coffee.webp',
  ],
  [
    'Keripik Singkong Balado',
    'SNG',
    'Olahan Pangan',
    'Keripik Tempe Malang',
    'UMKM-00409',
    '/images/lokama-product-chips.webp',
  ],
  [
    'Selendang Tenun Ikat',
    'TEN',
    'Fashion',
    'Tenun Sikka Mandiri',
    'UMKM-00360',
    '/images/lokama-store-craft.webp',
  ],
  [
    'Sambal Roa Kemasan Jar',
    'SBL',
    'Olahan Pangan',
    'Sambal Roa Manado',
    'UMKM-00395',
    '/images/lokama-food.webp',
  ],
  [
    'Teh Herbal Rosella',
    'TEH',
    'Minuman',
    'Teh Herbal Dieng',
    'UMKM-00402',
    '/images/lokama-store-coffee.webp',
  ],
] as const;

const BASE_PRODUCT_ROWS: ProductRow[] = [
  {
    id: 'prd-1',
    name: 'Kemeja Batik Parang',
    sku: 'SKU: BTP-001',
    category: 'Fashion',
    umkmName: 'Batik Citra Rasa',
    umkmCode: 'UMKM-00124',
    status: 'Dipublikasikan',
    reviewedAt: '12 Jan 2025',
    image: '/images/lokama-store-craft.webp',
  },
  {
    id: 'prd-2',
    name: 'Keripik Pisang Original',
    sku: 'SKU: KRP-014',
    category: 'Makanan & Minuman',
    umkmName: 'Dapur Mamas',
    umkmCode: 'UMKM-00231',
    status: 'Dipublikasikan',
    reviewedAt: '11 Jan 2025',
    image: '/images/lokama-product-chips.webp',
  },
  {
    id: 'prd-3',
    name: 'Kopi Arabika Gayo',
    sku: 'SKU: KOP-078',
    category: 'Minuman',
    umkmName: 'Kopi Langit',
    umkmCode: 'UMKM-00276',
    status: 'Perlu Peninjauan',
    reviewedAt: '10 Jan 2025',
    image: '/images/lokama-product-coffee.webp',
  },
  {
    id: 'prd-4',
    name: 'Abon Sapi Premium',
    sku: 'SKU: ABN-022',
    category: 'Olahan Pangan',
    umkmName: 'Kreasi Pangan',
    umkmCode: 'UMKM-00301',
    status: 'Ditolak',
    reviewedAt: '09 Jan 2025',
    image: '/images/lokama-food.webp',
    rejectionReason: 'Foto kemasan belum mencantumkan informasi berat bersih dan nomor P-IRT.',
  },
  {
    id: 'prd-5',
    name: 'Brownies Cokelat Panggang',
    sku: 'SKU: BRW-055',
    category: 'Makanan & Minuman',
    umkmName: 'Brownies Bu Rina',
    umkmCode: 'UMKM-00342',
    status: 'Dipublikasikan',
    reviewedAt: '07 Jan 2025',
    image: '/images/lokama-product-brownies.webp',
  },
];

export const INITIAL_PRODUCT_ROWS: ProductRow[] = [
  ...BASE_PRODUCT_ROWS,
  ...Array.from({ length: 115 }, (_, idx) => {
    const [baseName, prefix, category, umkmName, umkmCode, image] =
      EXTRA_PRODUCT_TEMPLATES[idx % EXTRA_PRODUCT_TEMPLATES.length];
    const batch = Math.floor(idx / EXTRA_PRODUCT_TEMPLATES.length);
    const status: ProductRow['status'] =
      idx % 8 === 5 ? 'Ditolak' : idx % 5 === 2 ? 'Perlu Peninjauan' : 'Dipublikasikan';
    const day = String(28 - (idx % 27)).padStart(2, '0');
    const month = idx < 28 ? 'Des 2024' : idx < 56 ? 'Nov 2024' : 'Okt 2024';
    return {
      id: `prd-ext-${idx + 1}`,
      name: batch === 0 ? baseName : `${baseName} Varian ${batch + 1}`,
      sku: `SKU: ${prefix}-${String(100 + idx).padStart(3, '0')}`,
      category,
      umkmName,
      umkmCode,
      status,
      reviewedAt: `${day} ${month}`,
      image,
      rejectionReason:
        status === 'Ditolak'
          ? 'Informasi komposisi dan tanggal kedaluwarsa belum tercantum pada deskripsi produk.'
          : undefined,
    };
  }),
];

const PARTNERSHIP_TYPES: PartnershipRow['partnershipType'][] = [
  'Pendanaan',
  'Distribusi',
  'Pengembangan Produk',
  'Ekspansi Pasar',
];

const BASE_PARTNERSHIP_ROWS: PartnershipRow[] = [
  {
    id: 'kmt-1',
    code: 'KMT-00291',
    umkmName: 'Dapur Mamas',
    partnerName: 'inv_arya88',
    partnershipType: 'Pendanaan',
    status: 'Aktif',
    flagType: 'none',
    flagLabel: '–',
    updatedAt: '15 Jan 2025',
  },
  {
    id: 'kmt-2',
    code: 'KMT-00287',
    umkmName: 'Batik Citra Rasa',
    partnerName: 'inv_salsabila',
    partnershipType: 'Distribusi',
    status: 'Dalam Proses',
    flagType: 'review',
    flagLabel: 'Perlu Tinjauan',
    updatedAt: '14 Jan 2025',
  },
  {
    id: 'kmt-3',
    code: 'KMT-00276',
    umkmName: 'Kopi Langit',
    partnerName: 'inv_rajaputra',
    partnershipType: 'Pengembangan Produk',
    status: 'Bermasalah',
    flagType: 'complaint',
    flagLabel: 'Keluhan Pelaporan',
    updatedAt: '12 Jan 2025',
  },
  {
    id: 'kmt-4',
    code: 'KMT-00258',
    umkmName: 'Kreasi Pangan',
    partnerName: 'inv_nusantara',
    partnershipType: 'Ekspansi Pasar',
    status: 'Selesai',
    flagType: 'none',
    flagLabel: '–',
    updatedAt: '10 Jan 2025',
  },
];

export const INITIAL_PARTNERSHIP_ROWS: PartnershipRow[] = [
  ...BASE_PARTNERSHIP_ROWS,
  ...Array.from({ length: 116 }, (_, idx) => {
    const umkm = INITIAL_UMKM_ROWS[(idx + 4) % INITIAL_UMKM_ROWS.length];
    const inv = INITIAL_INVESTOR_ROWS[(idx + 3) % INITIAL_INVESTOR_ROWS.length];
    const status: PartnershipRow['status'] =
      idx % 9 === 3
        ? 'Bermasalah'
        : idx % 5 === 1
          ? 'Dalam Proses'
          : idx % 4 === 3
            ? 'Selesai'
            : 'Aktif';
    const flagType: PartnershipRow['flagType'] =
      status === 'Bermasalah'
        ? 'complaint'
        : status === 'Dalam Proses' && idx % 2 === 1
          ? 'review'
          : 'none';
    const day = String(28 - (idx % 27)).padStart(2, '0');
    const month = idx < 28 ? 'Des 2024' : idx < 56 ? 'Nov 2024' : 'Okt 2024';
    return {
      id: `kmt-ext-${idx + 1}`,
      code: `KMT-${String(255 - idx).padStart(5, '0')}`,
      umkmName: umkm.name,
      partnerName: inv.handle,
      partnershipType: PARTNERSHIP_TYPES[idx % PARTNERSHIP_TYPES.length],
      status,
      flagType,
      flagLabel:
        flagType === 'complaint'
          ? 'Keluhan Pelaporan'
          : flagType === 'review'
            ? 'Perlu Tinjauan'
            : '–',
      updatedAt: `${day} ${month}`,
    };
  }),
];

const EXPANSION_TITLES = [
  ['Ekspansi Gerai Kopi Jawa Barat', 'Minuman', 'Bandung'],
  ['Peningkatan Kapasitas Produksi Snack', 'Makanan & Minuman', 'Surabaya'],
  ['Pengembangan Outlet Kriya Bandara', 'Fashion & Kriya', 'Yogyakarta'],
  ['Ekspansi Distribusi Modern Market', 'Olahan Pangan', 'Jakarta'],
  ['Pembukaan Rumah Produksi Baru', 'Makanan & Minuman', 'Semarang'],
  ['Ekspansi Katalog Ekspor ASEAN', 'Fashion & Kriya', 'Singapura'],
] as const;

const BASE_EXPANSION_ROWS: ExpansionRow[] = [
  {
    id: 'exp-1',
    code: 'EXP-0142',
    title: 'Ekspansi Outlet ke Jawa Tengah',
    umkmName: 'Kopi Langit',
    umkmCode: 'UMKM-00276',
    sector: 'Minuman',
    targetRegion: 'Semarang',
    reviewStatus: 'Disetujui',
    submittedAt: '15 Jan 2025',
  },
  {
    id: 'exp-2',
    code: 'EXP-0137',
    title: 'Pembukaan Gerai Baru di Bali',
    umkmName: 'Dapur Mamas',
    umkmCode: 'UMKM-00231',
    sector: 'Makanan & Minuman',
    targetRegion: 'Denpasar',
    reviewStatus: 'Dalam Review',
    submittedAt: '14 Jan 2025',
  },
  {
    id: 'exp-3',
    code: 'EXP-0135',
    title: 'Ekspansi Distribusi Nasional',
    umkmName: 'Batik Citra Rasa',
    umkmCode: 'UMKM-00124',
    sector: 'Fashion & Kriya',
    targetRegion: 'Nasional',
    reviewStatus: 'Perlu Revisi',
    submittedAt: '12 Jan 2025',
    reason: 'Rincian alokasi anggaran logistik nasional dan target kapasitas perlu dilengkapi.',
  },
  {
    id: 'exp-4',
    code: 'EXP-0131',
    title: 'Ekspansi ke Pasar Ekspor (Malaysia)',
    umkmName: 'Kreasi Pangan',
    umkmCode: 'UMKM-00301',
    sector: 'Olahan Pangan',
    targetRegion: 'Malaysia',
    reviewStatus: 'Ditolak',
    submittedAt: '10 Jan 2025',
    reason: 'Dokumen legalitas ekspor dan sertifikasi standar pangan tujuan belum tersedia.',
  },
];

export const INITIAL_EXPANSION_ROWS: ExpansionRow[] = [
  ...BASE_EXPANSION_ROWS,
  ...Array.from({ length: 116 }, (_, idx) => {
    const [baseTitle, sector, targetRegion] = EXPANSION_TITLES[idx % EXPANSION_TITLES.length];
    const umkm = INITIAL_UMKM_ROWS[(idx + 2) % INITIAL_UMKM_ROWS.length];
    const reviewStatus: ExpansionRow['reviewStatus'] =
      idx % 7 === 6
        ? 'Ditolak'
        : idx % 5 === 3
          ? 'Perlu Revisi'
          : idx % 3 === 1
            ? 'Dalam Review'
            : 'Disetujui';
    const day = String(28 - (idx % 27)).padStart(2, '0');
    const month = idx < 28 ? 'Des 2024' : idx < 56 ? 'Nov 2024' : 'Okt 2024';
    return {
      id: `exp-ext-${idx + 1}`,
      code: `EXP-${String(130 - idx).padStart(4, '0')}`,
      title: `${baseTitle} #${idx + 1}`,
      umkmName: umkm.name,
      umkmCode: umkm.code,
      sector,
      targetRegion,
      reviewStatus,
      submittedAt: `${day} ${month}`,
      reason:
        reviewStatus === 'Perlu Revisi'
          ? 'Mohon lengkapi proyeksi arus kas 6 bulan dan rincian mitra distribusi.'
          : reviewStatus === 'Ditolak'
            ? 'Target kapasitas belum didukung data riwayat penjualan operasional.'
            : undefined,
    };
  }),
];

const REPORT_CATEGORIES: UserReportRow['category'][] = [
  'Spam Listing',
  'Penyalahgunaan Akun',
  'Konten Menyesatkan',
  'Pelanggaran Hak Cipta',
];

const REPORTER_NAMES = [
  'Budi Santoso',
  'Sari Wulandari',
  'Rizky Pratama',
  'Nur Aini',
  'Dewi Anggraini',
  'Fajar Hidayat',
  'Bagas Pratama',
  'Lestari Putri',
  'Hendra Wijaya',
  'Nadia Kusuma',
];

const BASE_REPORT_ROWS: UserReportRow[] = [
  {
    id: 'rep-1',
    reportCode: '#LP-4521',
    reporterName: 'Budi Santoso',
    targetType: 'UMKM',
    targetLabel: 'UMKM: Batik Citra Rasa',
    targetName: 'Batik Citra Rasa',
    category: 'Spam Listing',
    hasEvidence: true,
    status: 'Baru',
    reportedAt: 'Hari Ini, 10:24',
    summary: 'Terdeteksi pengunggahan katalog produk yang berulang dengan deskripsi identik.',
  },
  {
    id: 'rep-2',
    reportCode: '#LP-4519',
    reporterName: 'Sari Wulandari',
    targetType: 'Akun',
    targetLabel: 'Akun: inv_arya88',
    targetName: 'inv_arya88',
    category: 'Penyalahgunaan Akun',
    hasEvidence: true,
    status: 'Diproses',
    reportedAt: 'Hari Ini, 09:17',
    summary: 'Laporan terkait permintaan data di luar mekanisme ruang diskusi resmi Lokama.',
  },
  {
    id: 'rep-3',
    reportCode: '#LP-4515',
    reporterName: 'Rizky Pratama',
    targetType: 'UMKM',
    targetLabel: 'UMKM: Dapur Mamas',
    targetName: 'Dapur Mamas',
    category: 'Konten Menyesatkan',
    hasEvidence: false,
    status: 'Ditinjau',
    reportedAt: 'Kemarin, 21:05',
    summary: 'Klaim harga konsinyasi pada profil berbeda dengan rincian katalog aktif.',
  },
  {
    id: 'rep-4',
    reportCode: '#LP-4510',
    reporterName: 'Nur Aini',
    targetType: 'UMKM',
    targetLabel: 'UMKM: Kopi Langit',
    targetName: 'Kopi Langit',
    category: 'Pelanggaran Hak Cipta',
    hasEvidence: true,
    status: 'Ditolak',
    reportedAt: 'Kemarin, 18:32',
    summary: 'Pelapor mengklaim foto produk berasal dari katalog usaha lain.',
    rejectionReason:
      'Hasil verifikasi membuktikan foto merupakan dokumentasi asli milik Kopi Langit.',
  },
];

export const INITIAL_REPORT_ROWS: UserReportRow[] = [
  ...BASE_REPORT_ROWS,
  ...Array.from({ length: 114 }, (_, idx) => {
    const isAccount = idx % 4 === 1;
    const targetName = isAccount
      ? INITIAL_INVESTOR_ROWS[idx % INITIAL_INVESTOR_ROWS.length].handle
      : INITIAL_UMKM_ROWS[idx % INITIAL_UMKM_ROWS.length].name;
    const status: UserReportRow['status'] =
      idx % 6 === 5 ? 'Ditolak' : idx % 4 === 0 ? 'Baru' : idx % 4 === 1 ? 'Diproses' : 'Ditinjau';
    const day = String(28 - (idx % 27)).padStart(2, '0');
    const hour = String(8 + (idx % 12)).padStart(2, '0');
    const min = String((idx * 13) % 60).padStart(2, '0');
    return {
      id: `rep-ext-${idx + 1}`,
      reportCode: `#LP-${4509 - idx}`,
      reporterName: REPORTER_NAMES[idx % REPORTER_NAMES.length],
      targetType: isAccount ? ('Akun' as const) : ('UMKM' as const),
      targetLabel: isAccount ? `Akun: ${targetName}` : `UMKM: ${targetName}`,
      targetName,
      category: REPORT_CATEGORIES[idx % REPORT_CATEGORIES.length],
      hasEvidence: idx % 3 !== 2,
      status,
      reportedAt: `${day} Des, ${hour}:${min}`,
      summary: `Laporan moderasi rutin terhadap ${targetName} terkait kepatuhan pedoman platform Lokama.`,
      rejectionReason:
        status === 'Ditolak'
          ? 'Tidak ditemukan pelanggaran berdasarkan bukti dan riwayat aktivitas akun.'
          : undefined,
    };
  }),
];

const TICKET_SUBJECTS: [string, SupportTicketRow['category']][] = [
  ['Kendala unggah foto katalog produk', 'Akun & Profil'],
  ['Permintaan percepatan verifikasi usaha', 'Verifikasi'],
  ['Cara rekonsiliasi stok konsinyasi', 'Fitur & Layanan'],
  ['Panduan simulasi pendanaan ekspansi', 'Peluang Ekspansi'],
  ['Perubahan email akun pemilik UMKM', 'Akun & Profil'],
  ['Tautan verifikasi investor kedaluwarsa', 'Verifikasi'],
  ['Laporan penjualan harian belum sinkron', 'Fitur & Layanan'],
  ['Syarat publikasi rencana ekspansi', 'Peluang Ekspansi'],
];

const BASE_TICKET_ROWS: SupportTicketRow[] = [
  {
    id: 'tkt-1',
    ticketCode: '#BP-10584',
    userName: 'Budi Santoso',
    subject: 'Tidak bisa mengubah profil UMKM',
    category: 'Akun & Profil',
    status: 'Baru',
    createdAt: 'Hari Ini, 11:03',
    lastRepliedAt: '–',
    message:
      'Halo tim Lokama, saat saya menyimpan perubahan alamat usaha di halaman Pengaturan, tombol simpan tidak merespons.',
    replies: [],
  },
  {
    id: 'tkt-2',
    ticketCode: '#BP-10585',
    userName: 'Sari Wulandari',
    subject: 'Kesulitan verifikasi akun',
    category: 'Verifikasi',
    status: 'Diproses',
    createdAt: 'Hari Ini, 10:11',
    lastRepliedAt: 'Hari Ini, 10:45',
    message:
      'Email verifikasi akun investor saya belum masuk ke kotak masuk utama setelah 15 menit.',
    replies: [
      {
        sender: 'Admin Internal',
        body: 'Halo Sari, kami sudah memeriksa log pengiriman email dan mengirim ulang tautan verifikasi baru.',
        time: 'Hari Ini, 10:45',
      },
    ],
  },
  {
    id: 'tkt-3',
    ticketCode: '#BP-10582',
    userName: 'Rizky Pratama',
    subject: 'Pertanyaan tentang fitur kemitraan',
    category: 'Fitur & Layanan',
    status: 'Menunggu Respon',
    createdAt: 'Kemarin, 18:27',
    lastRepliedAt: '–',
    message:
      'Apakah satu UMKM produsen dapat menjalin kemitraan konsinyasi dengan lebih dari lima toko ritel sekaligus?',
    replies: [],
  },
  {
    id: 'tkt-4',
    ticketCode: '#BP-10580',
    userName: 'Fajar Hidayat',
    subject: 'Bagaimana mengajukan peluang ekspansi?',
    category: 'Peluang Ekspansi',
    status: 'Selesai',
    createdAt: 'Kemarin, 16:47',
    lastRepliedAt: 'Kemarin, 17:10',
    message:
      'Dokumen apa saja yang wajib disiapkan sebelum memublikasikan rencana ekspansi usaha di Lokama?',
    replies: [
      {
        sender: 'Admin Internal',
        body: 'Silakan buka menu Ekspansi di Dashboard UMKM lalu lengkapi ringkasan publik, target kapasitas, dan rincian anggaran.',
        time: 'Kemarin, 17:10',
      },
    ],
  },
];

export const INITIAL_TICKET_ROWS: SupportTicketRow[] = [
  ...BASE_TICKET_ROWS,
  ...Array.from({ length: 115 }, (_, idx) => {
    const [subject, category] = TICKET_SUBJECTS[idx % TICKET_SUBJECTS.length];
    const userName = REPORTER_NAMES[idx % REPORTER_NAMES.length];
    const status: SupportTicketRow['status'] =
      idx % 5 === 0
        ? 'Baru'
        : idx % 5 === 1
          ? 'Menunggu Respon'
          : idx % 5 === 2
            ? 'Diproses'
            : 'Selesai';
    const day = String(28 - (idx % 27)).padStart(2, '0');
    const hour = String(8 + (idx % 10)).padStart(2, '0');
    return {
      id: `tkt-ext-${idx + 1}`,
      ticketCode: `#BP-${10579 - idx}`,
      userName,
      subject,
      category,
      status,
      createdAt: `${day} Des, ${hour}:15`,
      lastRepliedAt:
        status === 'Baru' || status === 'Menunggu Respon' ? '–' : `${day} Des, ${hour}:42`,
      message: `Halo tim Lokama, saya membutuhkan bantuan terkait "${subject}". Mohon arahannya.`,
      replies:
        status === 'Diproses' || status === 'Selesai'
          ? [
              {
                sender: 'Admin Internal',
                body: 'Terima kasih telah menghubungi Lokama. Tim kami telah memeriksa kendala tersebut dan memperbarui status akun Anda.',
                time: `${day} Des, ${hour}:42`,
              },
            ]
          : [],
    };
  }),
];

const ACTIVITY_TEMPLATES: [string, ActivityLogRow['activityType'], string][] = [
  ['Menyetujui verifikasi profil UMKM', 'Moderasi Akun', 'menyetujui verifikasi'],
  ['Menyetujui publikasi katalog produk', 'Moderasi Produk', 'menyetujui produk'],
  ['Meninjau laporan pelanggaran pengguna', 'Laporan Pengguna', 'meninjau laporan'],
  ['Menyelesaikan tiket bantuan pengguna', 'Bantuan Pengguna', 'menyelesaikan tiket'],
];

const BASE_ACTIVITY_LOGS: ActivityLogRow[] = [
  {
    id: 'log-1',
    time: 'Hari Ini, 09:20',
    admin: 'Admin Internal',
    activity: 'Menangguhkan akun pengguna',
    activityType: 'Moderasi Akun',
    targetId: 'inv_arya88',
    detail: 'Akun ditangguhkan karena pelanggaran S&K.',
    shortSentence: 'menangguhkan akun',
    shortTarget: 'inv_arya88',
  },
  {
    id: 'log-2',
    time: 'Kemarin, 21:12',
    admin: 'Admin Internal',
    activity: 'Menyetujui listing produk',
    activityType: 'Moderasi Produk',
    targetId: 'PRD-0783',
    detail: 'Produk "Kopi Arabika Gayo" disetujui dan dipublikasikan.',
    shortSentence: 'menyetujui listing',
    shortTarget: 'Batik Citra Rasa',
  },
  {
    id: 'log-3',
    time: 'Kemarin, 20:05',
    admin: 'Admin Internal',
    activity: 'Menandai laporan sebagai Ditinjau',
    activityType: 'Laporan Pengguna',
    targetId: '#LP-4521',
    detail: 'Laporan terkait Batik Citra Rasa ditandai Ditinjau.',
    shortSentence: 'menandai laporan #LP-4521 sebagai',
    shortTarget: 'Ditinjau',
  },
  {
    id: 'log-4',
    time: 'Kemarin, 17:30',
    admin: 'Admin Internal',
    activity: 'Menyelesaikan tiket bantuan',
    activityType: 'Bantuan Pengguna',
    targetId: '#BP-10576',
    detail: 'Permasalahan login telah ditangani.',
    shortSentence: 'menyelesaikan tiket bantuan',
    shortTarget: '#BP-10576',
  },
];

export const INITIAL_ACTIVITY_LOGS: ActivityLogRow[] = [
  ...BASE_ACTIVITY_LOGS,
  ...Array.from({ length: 115 }, (_, idx) => {
    const [activity, activityType, shortSentence] =
      ACTIVITY_TEMPLATES[idx % ACTIVITY_TEMPLATES.length];
    const targetId =
      activityType === 'Moderasi Akun'
        ? `UMKM-${String(360 + idx).padStart(5, '0')}`
        : activityType === 'Moderasi Produk'
          ? `PRD-${String(780 - idx).padStart(4, '0')}`
          : activityType === 'Laporan Pengguna'
            ? `#LP-${4508 - idx}`
            : `#BP-${10575 - idx}`;
    const day = String(28 - (idx % 27)).padStart(2, '0');
    const hour = String(9 + (idx % 10)).padStart(2, '0');
    const min = String((idx * 17) % 60).padStart(2, '0');
    return {
      id: `log-ext-${idx + 1}`,
      time: `${day} Des, ${hour}:${min}`,
      admin: idx % 4 === 2 ? 'Moderator Sistem' : 'Admin Internal',
      activity,
      activityType,
      targetId,
      detail: `${activity} untuk entitas ${targetId} telah dicatat pada audit trail.`,
      shortSentence,
      shortTarget: targetId,
    };
  }),
];

export type BackendAdminOverview = {
  total_umkm: number;
  total_investors: number;
  total_reports: number;
  suspended_accounts: number;
};

export type BackendAdminUmkm = {
  image_id?: string | null;
  id: string;
  owner_id: string;
  slug: string;
  code: string;
  name: string;
  owner: string;
  email: string;
  category: string;
  region: string;
  account_status: string;
  verification_status: string;
  visibility: string;
  admin_note: string;
  created_at: string;
};

export type BackendAdminInvestor = {
  id: string;
  handle: string;
  full_name: string;
  email: string;
  investor_type: string;
  region: string;
  profile_status: string;
  verification_status: string;
  sandbox_participant: boolean;
  admin_note: string;
  created_at: string;
};

export function formatAdminDate(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return 'Baru saja';
  return dt.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function mapBackendUmkmToRow(item: BackendAdminUmkm, index: number): UmkmRow {
  return {
    imageId: item.image_id,
    id: item.id,
    code: item.code,
    name: item.name,
    owner: item.owner || item.name,
    email: item.email || '–',
    category: item.category || 'Lainnya',
    region: item.region || 'Indonesia',
    accountStatus: item.account_status === 'suspended' ? 'Ditangguhkan' : 'Aktif',
    verificationStatus:
      item.verification_status === 'pending' ? 'Perlu Verifikasi' : 'Terverifikasi',
    createdAt: formatAdminDate(item.created_at),
    avatarTone: TONES[index % TONES.length],
    note: item.admin_note || undefined,
  };
}

export function mapBackendInvestorToRow(item: BackendAdminInvestor, index: number): InvestorRow {
  return {
    id: item.id,
    handle: item.handle,
    fullName: item.full_name || 'Mitra Modal',
    email: item.email || '–',
    investorType: item.investor_type === 'Institusi' ? 'Institusi' : 'Individu',
    region: item.region || 'Indonesia',
    profileStatus: item.profile_status === 'suspended' ? 'Ditangguhkan' : 'Aktif',
    verificationStatus:
      item.verification_status === 'pending' ? 'Perlu Verifikasi' : 'Terverifikasi',
    joinedAt: formatAdminDate(item.created_at),
    avatarTone: TONES[index % TONES.length],
    note: item.admin_note || undefined,
  };
}

export type BackendAdminProduct = {
  id: string;
  name: string;
  sku: string;
  category: string;
  umkm_name: string;
  umkm_code: string;
  moderation_status: string;
  visibility: string;
  moderation_reason: string;
  image_id?: string | null;
  reviewed_at: string;
};

export type BackendAdminPartnership = {
  id: string;
  code: string;
  umkm_name: string;
  partner_name: string;
  product_name: string;
  status: string;
  admin_flag: string;
  admin_flag_note: string;
  updated_at: string;
};

export type BackendAdminExpansion = {
  id: string;
  code: string;
  title: string;
  umkm_name: string;
  umkm_code: string;
  sector: string;
  target_region: string;
  status: string;
  review_status: string;
  review_note: string;
  funding_need: number;
  created_at: string;
};

export function mapBackendProductToRow(item: BackendAdminProduct): ProductRow {
  const statusMap: Record<string, ProductRow['status']> = {
    published: 'Dipublikasikan',
    review: 'Perlu Peninjauan',
    rejected: 'Ditolak',
  };
  return {
    id: item.id,
    name: item.name,
    sku: item.sku.startsWith('SKU:') ? item.sku : `SKU: ${item.sku}`,
    category: item.category || 'Lainnya',
    umkmName: item.umkm_name,
    umkmCode: item.umkm_code,
    status:
      statusMap[item.moderation_status] ??
      (item.visibility === 'public' ? 'Dipublikasikan' : 'Perlu Peninjauan'),
    reviewedAt: formatAdminDate(item.reviewed_at),
    image: '',
    imageId: item.image_id,
    rejectionReason: item.moderation_reason || undefined,
  };
}

export function mapBackendPartnershipToRow(item: BackendAdminPartnership): PartnershipRow {
  const isComplaint = item.admin_flag === 'complaint' && item.status !== 'ended';
  const status: PartnershipRow['status'] = isComplaint
    ? 'Bermasalah'
    : item.status === 'active'
      ? 'Aktif'
      : item.status === 'ended'
        ? 'Selesai'
        : 'Dalam Proses';
  const flagType: PartnershipRow['flagType'] =
    item.admin_flag === 'complaint'
      ? 'complaint'
      : item.admin_flag === 'review'
        ? 'review'
        : 'none';
  return {
    id: item.id,
    code: item.code,
    umkmName: item.umkm_name,
    partnerName: item.partner_name,
    partnershipType: 'Distribusi',
    status,
    flagType,
    flagLabel:
      flagType === 'complaint'
        ? 'Keluhan Pelaporan'
        : flagType === 'review'
          ? 'Perlu Tinjauan'
          : '–',
    updatedAt: formatAdminDate(item.updated_at),
    note: item.admin_flag_note || undefined,
  };
}

export function mapBackendExpansionToRow(item: BackendAdminExpansion): ExpansionRow {
  const reviewMap: Record<string, ExpansionRow['reviewStatus']> = {
    approved: 'Disetujui',
    in_review: 'Dalam Review',
    needs_revision: 'Perlu Revisi',
    rejected: 'Ditolak',
  };
  return {
    id: item.id,
    code: item.code,
    title: item.title,
    umkmName: item.umkm_name,
    umkmCode: item.umkm_code,
    sector: item.sector || 'Lainnya',
    targetRegion: item.target_region || 'Indonesia',
    reviewStatus: reviewMap[item.review_status] ?? 'Dalam Review',
    planStatus: item.status,
    submittedAt: formatAdminDate(item.created_at),
    reason: item.review_note || undefined,
  };
}

export type BackendAdminTicket = {
  id: string;
  ticket_code: string;
  user_name: string;
  subject: string;
  category: string;
  status: string;
  message: string;
  created_at: string;
  last_replied_at?: string | null;
  replies: { sender: string; body: string; created_at: string }[];
};

export type BackendAdminActivityLog = {
  id: string;
  admin_name: string;
  activity: string;
  activity_type: string;
  target_id: string;
  detail: string;
  short_sentence: string;
  short_target: string;
  created_at: string;
};

export type BackendAdminSettings = {
  full_name: string;
  role_title: string;
  email: string;
  phone: string;
  bio: string;
  photo_data: string;
  notifications: AdminNotificationPrefs;
  system_prefs: AdminSystemPrefs;
  last_login_at?: string;
  created_at?: string;
};

export function formatAdminDateTime(iso?: string | null): string {
  if (!iso) return '–';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return 'Baru saja';
  return dt.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function mapBackendTicketToRow(item: BackendAdminTicket): SupportTicketRow {
  const statusMap: Record<string, SupportTicketRow['status']> = {
    open: 'Baru',
    in_progress: 'Diproses',
    waiting_response: 'Menunggu Respon',
    resolved: 'Selesai',
  };
  const validCat = (
    ['Akun & Profil', 'Verifikasi', 'Fitur & Layanan', 'Peluang Ekspansi'] as const
  ).includes(item.category as SupportTicketRow['category'])
    ? (item.category as SupportTicketRow['category'])
    : 'Fitur & Layanan';
  return {
    id: item.id,
    ticketCode: item.ticket_code,
    userName: item.user_name || 'Pengguna Lokama',
    subject: item.subject,
    category: validCat,
    status: statusMap[item.status] ?? 'Baru',
    createdAt: formatAdminDateTime(item.created_at),
    lastRepliedAt: item.last_replied_at ? formatAdminDateTime(item.last_replied_at) : '–',
    message: item.message,
    replies: (item.replies ?? []).map((reply) => ({
      sender: reply.sender,
      body: reply.body,
      time: formatAdminDateTime(reply.created_at),
    })),
  };
}

export function mapBackendActivityLogToRow(item: BackendAdminActivityLog): ActivityLogRow {
  const validType = (
    ['Moderasi Akun', 'Moderasi Produk', 'Laporan Pengguna', 'Bantuan Pengguna'] as const
  ).includes(item.activity_type as ActivityLogRow['activityType'])
    ? (item.activity_type as ActivityLogRow['activityType'])
    : 'Moderasi Akun';
  return {
    id: item.id,
    time: formatAdminDateTime(item.created_at),
    admin: item.admin_name || 'Admin Internal',
    activity: item.activity,
    activityType: validType,
    targetId: item.target_id,
    detail: item.detail,
    shortSentence: item.short_sentence || item.activity.toLowerCase(),
    shortTarget: item.short_target || item.target_id,
  };
}

export function mapBackendSettings(
  data: BackendAdminSettings,
  fallbackEmail?: string,
): {
  profile: AdminProfileSettings;
  notifications: AdminNotificationPrefs;
  systemPrefs: AdminSystemPrefs;
  lastLoginAt: string;
  createdAt: string;
} {
  return {
    profile: {
      fullName:
        data.full_name && data.full_name !== 'Admin Internal' ? data.full_name : 'Administrator',
      roleTitle:
        data.role_title && data.role_title !== 'Administrator Lokama'
          ? data.role_title
          : 'Administrator',
      email: data.email || fallbackEmail || 'admin@lokama.id',
      phone: data.phone || '+62 812-3456-7890',
      bio: data.bio || 'Akun admin utama untuk pengelolaan dan moderasi platform Lokama.',
      photoPreview: data.photo_data || undefined,
    },
    notifications: data.notifications ?? {
      newReports: true,
      urgentTickets: true,
      expansionSubmissions: true,
      dailyDigest: false,
    },
    systemPrefs: data.system_prefs ?? {
      autoFlagThreshold: '3',
      productModerationMode: 'manual',
      logRetentionDays: '365',
      maintenanceBanner: false,
    },
    lastLoginAt: data.last_login_at ? formatAdminDateTime(data.last_login_at) : 'Hari Ini',
    createdAt: data.created_at ? formatAdminDate(data.created_at) : '01 Jan 2025',
  };
}

export function mapBackendReportToRow(report: BackendReport): UserReportRow {
  const statusMap: Record<string, UserReportRow['status']> = {
    open: 'Baru',
    in_progress: 'Diproses',
    resolved: 'Ditinjau',
    dismissed: 'Ditolak',
  };
  const validCat = (
    ['Spam Listing', 'Penyalahgunaan Akun', 'Konten Menyesatkan', 'Pelanggaran Hak Cipta'] as const
  ).includes(report.category as UserReportRow['category'])
    ? (report.category as UserReportRow['category'])
    : 'Konten Menyesatkan';
  const targetType: UserReportRow['targetType'] = report.target_type === 'Akun' ? 'Akun' : 'UMKM';
  return {
    id: report.id,
    reportCode: `#LP-${report.id.replace(/-/g, '').slice(0, 4).toUpperCase()}`,
    reporterName: report.reporter_name || 'Pengguna Lokama',
    targetType,
    targetLabel: `${targetType}: ${report.business_name}`,
    targetName: report.business_name,
    category: validCat,
    hasEvidence: report.has_evidence ?? true,
    status: statusMap[report.status] ?? 'Diproses',
    reportedAt: formatAdminDateTime(report.created_at),
    summary: report.reason,
    rejectionReason: report.rejection_reason || undefined,
    backendReport: report,
  };
}

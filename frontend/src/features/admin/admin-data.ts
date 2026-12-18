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
  status: 'Menunggu Respon' | 'Diproses' | 'Selesai';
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
    email: item.email || 'â€“',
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
    email: item.email || 'â€“',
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
          : '—',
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
  if (!iso) return '—';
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
    open: 'Menunggu Respon',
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
    status: statusMap[item.status] ?? 'Menunggu Respon',
    createdAt: formatAdminDateTime(item.created_at),
    lastRepliedAt: item.last_replied_at ? formatAdminDateTime(item.last_replied_at) : '—',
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
      fullName: data.full_name || 'Admin Internal',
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

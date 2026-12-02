type SignupError = {
  code?: string;
  status?: number;
  name?: string;
  message?: string;
  reasons?: string[];
};

/** Keep service failures distinct from invalid user input. Never include credentials. */
export function signupErrorMessage(error: SignupError): string {
  switch (error.code) {
    case 'email_address_not_authorized':
      return 'Layanan pengiriman email verifikasi belum mengizinkan alamat ini. Pengelola Lokama perlu menyiapkan pengiriman email untuk pengguna umum.';
    case 'over_email_send_rate_limit':
      return 'Batas pengiriman email verifikasi sedang tercapai. Tunggu beberapa saat sebelum mencoba lagi. Jika berulang, hubungi pengelola Lokama.';
    case 'email_address_invalid':
      return 'Alamat email tidak diterima oleh layanan akun. Periksa penulisannya dan gunakan alamat email aktif.';
    case 'email_exists':
    case 'user_already_exists':
      return 'Email ini sudah terdaftar. Silakan masuk atau gunakan lupa kata sandi.';
    case 'signup_disabled':
    case 'email_provider_disabled':
      return 'Pendaftaran email sedang dinonaktifkan oleh pengelola Lokama.';
    case 'weak_password':
      // Supabase's password error describes the configured policy, not the submitted password.
      return (
        'Kata sandi belum memenuhi aturan layanan akun. ' +
        (error.message || 'Gunakan kata sandi yang lebih panjang dan tidak umum.')
      );
    case 'captcha_failed':
      return 'Verifikasi keamanan belum berhasil. Muat ulang halaman dan coba lagi. Jika berulang, hubungi pengelola Lokama.';
    case 'over_request_rate_limit':
      return 'Terlalu banyak percobaan pendaftaran. Tunggu beberapa saat sebelum mencoba lagi.';
    case 'request_timeout':
      return 'Layanan akun terlalu lama merespons. Periksa koneksi dan coba lagi.';
  }
  if (error.status === 429)
    return 'Terlalu banyak percobaan. Tunggu beberapa saat sebelum mencoba lagi.';
  if (error.status && error.status >= 500)
    return 'Layanan pendaftaran sedang mengalami gangguan. Coba lagi nanti; jika berulang, hubungi pengelola Lokama.';
  if (error.name === 'AuthRetryableFetchError' || error.name === 'TypeError')
    return 'Koneksi ke layanan akun terputus. Periksa koneksi internet dan coba lagi.';
  return 'Pendaftaran belum dapat diproses oleh layanan akun. Coba lagi; jika berulang, hubungi pengelola Lokama.';
}

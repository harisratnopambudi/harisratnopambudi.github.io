/*
 * ══════════════════════════════════════════════════════════════════
 *                     H A R I S   D E V L A B
 *       Professional Network Solution & Web Development
 *                  LoginHotspot 13 (Teal Edition)
 * ══════════════════════════════════════════════════════════════════
 *  Website : https://harisdevlab.online/
 *  Shopee  : https://shopee.co.id/harisratnopambudi
 *  PERINGATAN KERAS: DILARANG mengubah/menghapus kredit (hak cipta).
 * ══════════════════════════════════════════════════════════════════
 *  >> Edit HANYA file ini. JANGAN ubah bagian SYSTEM di bawah. <<
 */

/* ── 1. IDENTITAS USAHA ───────────────────────────────────────── */
var BUYER_CONFIG = {
    businessName: "StarNet WiFi",       // nama usaha (tampil di brand & judul)
    whatsappNumber: "6281234567890",          // format 628xxxxxxxxxx
    address: "Jl. Merdeka No. 10, Purwakarta",    // lokasi (halaman Informasi)
    tagline: "Internet Cepat, Harga Bersahabat"  // kalimat italic di pojok atas
};

/* ── 2. MODE LOGIN ────────────────────────────────────────────── */
/* loginMode: 1=Voucher, 2=Member (user+password), 3=Keduanya (tab) */
var LOGIN_CONFIG = {
    loginMode: 3,
    defaultTab: "voucher"
};

/* ── 3. DAFTAR PAKET ──────────────────────────────────────────── */
var PACKAGES = [
    { title: "6 Jam",   subtitle: "Durasi 6 jam, 1 perangkat",  price: "Rp 2.000",  popular: false },
    { title: "1 Hari",  subtitle: "Akses 24 jam, 2 perangkat",  price: "Rp 3.000",  popular: true  },
    { title: "7 Hari",  subtitle: "Akses 1 minggu, 2 perangkat", price: "Rp 25.000", popular: false },
    { title: "30 Hari", subtitle: "Akses 1 bulan, 3 perangkat",  price: "Rp 90.000", popular: false }
];

/* ── 4. WARNA TEMA ────────────────────────────────────────────── */
var THEME_CONFIG = {
    primary:    "#14b8a6",   // teal (tombol & aksen)
    secondary:  "#0d9488",   // teal gelap (gradasi tombol)
    accent:     "#2dd4bf",   // teal terang (ikon)
    background: "#0a1322"     // navy gelap (latar)
};


/* ══════════════════════════════════════════════════════════════════
 *  S Y S T E M   —   JANGAN DIUBAH / DO NOT EDIT BELOW THIS LINE
 * ══════════════════════════════════════════════════════════════════ */

/* Blok kredit terproteksi (cek HASH). JANGAN ubah/hapus baris apa pun
   di antara @HDLCREDIT_START@ dan @HDLCREDIT_END@ — portal akan NONAKTIF. */
var __HDL_CREDIT__ = [
    "@HDLCREDIT_START@",
    "HARIS DEVLAB - LoginHotspot 13",
    "Website: https://harisdevlab.online/",
    "Shopee: https://shopee.co.id/harisratnopambudi",
    "PERINGATAN KERAS: DILARANG mengubah atau menghapus blok kredit ini.",
    "Mengedit blok ini akan menonaktifkan portal (pelanggaran hak cipta).",
    "@HDLCREDIT_END@"
].join("\n");

/* Terapkan warna tema ke CSS variables. */
(function () {
    try {
        if (typeof document === 'undefined' || typeof THEME_CONFIG === 'undefined') return;
        var root = document.documentElement;
        function hex6(c) { return (c && c.length > 7) ? c.substring(0, 7) : c; }
        function rgb(hex) {
            var h = (hex || '').replace('#', '').substring(0, 6);
            if (h.length === 3) h = h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
            var n = parseInt(h, 16);
            if (isNaN(n)) return '20, 184, 166';
            return ((n>>16)&255)+', '+((n>>8)&255)+', '+(n&255);
        }
        root.style.setProperty('--primary', hex6(THEME_CONFIG.primary));
        root.style.setProperty('--primary-rgb', rgb(THEME_CONFIG.primary));
        root.style.setProperty('--secondary', hex6(THEME_CONFIG.secondary));
        root.style.setProperty('--accent', hex6(THEME_CONFIG.accent));
        root.style.setProperty('--space', hex6(THEME_CONFIG.background));
    } catch (e) { }
})();

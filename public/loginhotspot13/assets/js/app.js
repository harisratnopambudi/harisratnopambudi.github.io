/*
 * ══════════════════════════════════════════════════════════════════
 *   HARIS DEVLAB — LoginHotspot 13 (Teal Edition)
 *   https://harisdevlab.online/  |  shopee.co.id/harisratnopambudi
 *   PERINGATAN KERAS: Dilarang menghapus/mengubah kredit (hak cipta).
 *   File ini TIDAK untuk diedit. Semua pengaturan ada di config.js.
 * ══════════════════════════════════════════════════════════════════
 */
(function () {
    'use strict';

    /* ── PROTEKSI KREDIT (cek HASH isi blok, bukan kata kunci) ── */
    var __HDL_A__ = [
        "@HDLCREDIT_START@",
        "HARIS DEVLAB - LoginHotspot 13",
        "Website: https://harisdevlab.online/",
        "Shopee: https://shopee.co.id/harisratnopambudi",
        "PERINGATAN KERAS: DILARANG mengubah atau menghapus blok kredit ini.",
        "Mengedit blok ini akan menonaktifkan portal (pelanggaran hak cipta).",
        "@HDLCREDIT_END@"
    ].join("\n");

    var __HDL_EXPECT__ = "3626884306542817";

    function __hdlHash(str) { // cyrb53
        var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
        for (var i = 0; i < str.length; i++) {
            var ch = str.charCodeAt(i);
            h1 = Math.imul(h1 ^ ch, 2654435761);
            h2 = Math.imul(h2 ^ ch, 1597334677);
        }
        h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507); h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
        h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507); h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
        return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString();
    }
    function __hdlInner(src) {
        var m = /@HDLCREDIT_START@([\s\S]*?)@HDLCREDIT_END@/.exec(String(src));
        return m ? m[1].replace(/\s+/g, '') : null;
    }
    function __hdlPart(src) { var e = __hdlInner(src); return e !== null && __hdlHash(e) === __HDL_EXPECT__; }
    function __hdlHtmlComment() {
        function scan(nodes) {
            for (var i = 0; i < nodes.length; i++) {
                var n = nodes[i];
                if (n.nodeType === 8 && n.nodeValue && n.nodeValue.indexOf('@HDLCREDIT_START@') !== -1) return n.nodeValue;
            }
            return null;
        }
        return scan(document.childNodes) || (document.documentElement ? scan(document.documentElement.childNodes) : null);
    }
    function integrityOK() {
        try {
            if (!__hdlPart(__HDL_A__)) return false;
            if (typeof __HDL_CREDIT__ === 'undefined' || !__hdlPart(__HDL_CREDIT__)) return false;
            var c = __hdlHtmlComment();
            if (c === null || !__hdlPart(c)) return false;
            return true;
        } catch (e) { return false; }
    }
    function showBlock() {
        try {
            var f = document.querySelector('form[name="login"]'); if (f) f.onsubmit = function () { return false; };
            document.querySelectorAll('#mainContent, .topbar, .wrap, .container').forEach(function (el) { el.style.display = 'none'; });
            var o = document.createElement('div'); o.className = 'block-screen';
            o.innerHTML = '<div class="block-card">' +
                '<div class="block-icon"><svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg></div>' +
                '<h2 class="block-title">Portal Dinonaktifkan</h2>' +
                '<p class="block-message">File portal telah dimodifikasi (kode kredit diubah/dihapus). Gunakan file asli dari Haris DevLab.</p>' +
                '<a href="https://harisdevlab.online/" target="_blank" class="btn-login" style="max-width:220px;margin:0 auto;">Kunjungi Website Asli</a>' +
                '</div>';
            document.body.appendChild(o);
        } catch (e) { }
    }
    var GUARD_PASSED = integrityOK();

    /* ── CONFIG helpers ── */
    function cfg() { return (typeof BUYER_CONFIG !== 'undefined') ? BUYER_CONFIG : {}; }
    function bizName() { return cfg().businessName || 'Hotspot'; }
    function waNumber() { return cfg().whatsappNumber || ''; }
    function waLink(t) { var n = waNumber(); return 'https://wa.me/' + n + (t ? '?text=' + encodeURIComponent(t) : ''); }

    /* ── Clock ── */
    function initClock() {
        var el = document.getElementById('clockData'); if (!el) return;
        var M = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
        function tick() {
            var d = new Date();
            var hh = ('0' + d.getHours()).slice(-2), mm = ('0' + d.getMinutes()).slice(-2);
            el.textContent = d.getDate() + ' ' + M[d.getMonth()] + ' ' + d.getFullYear() + ' ' + hh + ':' + mm;
        }
        tick(); setInterval(tick, 10000);
    }

    /* ── Toggle password ── */
    function initEye() {
        var btn = document.getElementById('eyeToggle'); if (!btn) return;
        btn.addEventListener('click', function () {
            var inp = document.querySelector('input[name="password"]'); if (!inp) return;
            var show = inp.type === 'password';
            inp.type = show ? 'text' : 'password';
            btn.setAttribute('aria-label', show ? 'Sembunyikan password' : 'Tampilkan password');
            document.getElementById('eyeOpen').style.display = show ? 'none' : '';
            document.getElementById('eyeOff').style.display = show ? '' : 'none';
        });
    }

    /* ── Login mode (voucher/member) ── */
    window.currentLoginMode = 'member';
    window.setLoginMode = function (mode) {
        window.currentLoginMode = mode;
        var bV = document.getElementById('modeVoucher'), bM = document.getElementById('modeMember'),
            pf = document.getElementById('passwordField'), ui = document.querySelector('input[name="username"]');
        if (mode === 'voucher') {
            if (bV) bV.classList.add('active'); if (bM) bM.classList.remove('active');
            if (pf) { pf.style.display = 'none'; var pi = pf.querySelector('input'); if (pi) pi.value = ''; }
            if (ui) ui.placeholder = 'Kode Voucher';
        } else {
            if (bV) bV.classList.remove('active'); if (bM) bM.classList.add('active');
            if (pf) pf.style.display = 'block';
            if (ui) ui.placeholder = 'Username';
        }
    };
    function initLoginMode() {
        var sw = document.querySelector('.mode-switch');
        var c = (typeof LOGIN_CONFIG !== 'undefined') ? LOGIN_CONFIG : { loginMode: 3, defaultTab: 'voucher' };
        if (!sw) return;
        if (c.loginMode === 1) { sw.style.display = 'none'; window.setLoginMode('voucher'); }
        else if (c.loginMode === 2) { sw.style.display = 'none'; window.setLoginMode('member'); }
        else { sw.style.display = 'flex'; window.setLoginMode(c.defaultTab || 'voucher'); }
    }

    /* ── QR voucher panel (buka/tutup) ── */
    window.toggleQR = function () {
        var p = document.getElementById('qrPanel'); if (!p) return;
        var open = p.classList.toggle('show');
        if (open) { window.setLoginMode('voucher'); var ui = document.querySelector('input[name="username"]'); if (ui) ui.focus(); }
    };

    /* ── Terapkan config ke DOM ── */
    function applyConfig() {
        document.querySelectorAll('[data-biz]').forEach(function (el) { el.textContent = bizName(); });
        document.querySelectorAll('[data-initial]').forEach(function (el) { el.textContent = (bizName().trim()[0] || 'H').toUpperCase(); });
        var tg = document.getElementById('heroTagline'); if (tg && cfg().tagline) tg.textContent = cfg().tagline;
        document.querySelectorAll('a[data-wa]').forEach(function (a) { a.setAttribute('href', waLink(a.getAttribute('data-wa') || '')); });
        document.querySelectorAll('[data-wa-text]').forEach(function (el) { el.textContent = waNumber().replace(/^62/, '0'); });
        document.querySelectorAll('[data-address]').forEach(function (el) { el.textContent = cfg().address || '-'; });
    }

    /* ── Render paket (halaman Paket) ── */
    function renderPackages() {
        var box = document.getElementById('packageList'); if (!box || typeof PACKAGES === 'undefined') return;
        var html = '';
        PACKAGES.forEach(function (p) {
            html += '<a href="' + waLink('Halo, saya mau beli paket ' + p.title + ' (' + p.price + ')') + '" target="_blank" class="pkg">' +
                (p.popular ? '<span class="badge">POPULER</span>' : '') +
                '<div><div class="t">' + p.title + '</div><div class="s">' + p.subtitle + '</div></div>' +
                '<div class="p">' + p.price + '</div></a>';
        });
        box.innerHTML = html;
    }

    /* ── Preview paket (halaman Login) ── */
    function renderPreview() {
        var box = document.getElementById('pkgPreview'); if (!box || typeof PACKAGES === 'undefined') return;
        var html = '';
        PACKAGES.slice(0, 4).forEach(function (p) {
            html += '<a href="paket.html" class="mini-pkg">' +
                (p.popular ? '<span class="mini-badge">Populer</span>' : '') +
                '<div class="mini-t">' + p.title + '</div>' +
                '<div class="mini-p">' + p.price + '</div></a>';
        });
        box.innerHTML = html;
    }

    function initFormLoading() {
        var f = document.getElementById('loginForm'); if (!f) return;
        f.addEventListener('submit', function () { var b = document.getElementById('submitBtn'); if (b && !b.disabled) b.classList.add('loading'); });
    }
    function translateError() {
        var el = document.getElementById('mikrotik-error'); if (!el) return;
        var t = el.textContent.toLowerCase();
        if (t.indexOf('invalid') !== -1) el.textContent = 'Username atau kode voucher salah.';
        else if (t.indexOf('no more sessions') !== -1) el.textContent = 'Batas perangkat untuk akun ini sudah tercapai.';
    }

    function boot() {
        if (!GUARD_PASSED) { showBlock(); return; }
        applyConfig(); initClock(); initEye(); initLoginMode();
        renderPackages(); renderPreview(); initFormLoading(); translateError();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();

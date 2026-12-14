#!/usr/bin/env node
/*
 * ══════════════════════════════════════════════════════════════════
 *                  H A R I S   D E V L A B  —  DEPLOY
 *   Satu perintah untuk menerbitkan template login page:
 *     zip  ->  screenshot  ->  Google Drive (arsip lengkap)  ->  katalog web
 *
 *   Pemakaian:   node deploy/deploy.js <folder-template>
 *   Contoh:      node deploy/deploy.js loginhotspot13
 *   (atau lewat deploy.bat:  deploy loginhotspot13)
 *
 *   Tiap template dapat FOLDER sendiri di Drive berisi zip + semua
 *   screenshot, dan produknya langsung tayang/terupdate di katalog web.
 *   Jalan di KOMPUTER kamu, baca kredensial dari deploy/.env (jangan commit).
 * ══════════════════════════════════════════════════════════════════
 */
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

const log  = (...a) => console.log('  ' + a.join(' '));
const step = (n, t) => console.log(`\n[${n}] ${t}`);
const die  = (m) => { console.error('\n✗ ERROR: ' + m); process.exit(1); };

function loadEnv() {
    const envPath = path.join(__dirname, '.env');
    try { require('dotenv').config({ path: envPath }); } catch (_) {
        if (fs.existsSync(envPath)) {
            for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
                const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
                if (m) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
            }
        }
    }
}

/* ── 1. netralisasi token MikroTik + identitas demo (dipakai preview & demo) ── */
function neutralizeDir(dir, opts) {
    opts = opts || {};
    const biz = opts.biz || 'StarNet WiFi';
    const cfgPath = path.join(dir, 'config.js');
    if (fs.existsSync(cfgPath)) {
        let cfg = fs.readFileSync(cfgPath, 'utf8');
        cfg = cfg
            .replace(/businessName:\s*"[^"]*"/,   'businessName: "' + biz + '"')
            .replace(/whatsappNumber:\s*"[^"]*"/, 'whatsappNumber: "6281234567890"')
            .replace(/address:\s*"[^"]*"/,        'address: "Jl. Merdeka No. 10, Purwakarta"')
            .replace(/tagline:\s*"[^"]*"/,        'tagline: "Internet Cepat, Harga Bersahabat"');
        fs.writeFileSync(cfgPath, cfg);
    }
    const common = {
        '$(link-login-only)': '#', '$(link-orig)': '#', '$(link-redirect)': 'status.html',
        '$(link-logout)': 'logout.html', '$(chap-id)': '', '$(chap-challenge)': '',
        '$(ip)': '10.20.30.132', '$(mac)': 'E2:B6:AF:32:C8:F1',
        '$(uptime)': '19m41s', '$(bytes-in-nice)': '2.58 MiB', '$(bytes-out-nice)': '0.84 MiB',
        '$(comment)': '',
    };
    const withUser = new Set(['status.html', 'alogin.html', 'logout.html']);
    for (const fn of fs.readdirSync(dir)) {
        if (!fn.endsWith('.html')) continue;
        const p = path.join(dir, fn);
        let html = fs.readFileSync(p, 'utf8');
        html = html.replace(/\$\(if error\)[\s\S]*?\$\(endif\)/g, '');
        html = html.replace(/\$\(if chap-id\)[\s\S]*?\$\(endif\)/g, '');
        html = html.replace(/\$\(if [^)]*\)/g, '').replace(/\$\(endif\)/g, '');
        html = html.split('$(username)').join(withUser.has(fn) ? 'Budi Santoso' : '');
        for (const [k, v] of Object.entries(common)) html = html.split(k).join(v);
        if (opts.simulateLogin && fn === 'login.html') {
            // demo: klik Login -> simulasi "terhubung" (ke status.html), tanpa MikroTik
            html = html.replace(/onsubmit="return doLogin\(\)"/, 'onsubmit="window.location.href=\'alogin.html\';return false"');
        }
        if (opts.keepRefresh !== true) html = html.replace(/<meta[^>]*http-equiv=["']refresh["'][^>]*>/gi, '');
        fs.writeFileSync(p, html);
    }
}

/* preview sementara (untuk screenshot) */
function buildPreview(srcDir) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hdl-preview-'));
    copyDir(srcDir, tmp);
    neutralizeDir(tmp, {});
    return tmp;
}

/* demo permanen (standalone, untuk di-host) */
function buildDemo(srcDir, outDir) {
    if (fs.existsSync(outDir)) fs.rmSync(outDir, { recursive: true, force: true });
    copyDir(srcDir, outDir);
    for (const junk of ['product.json', 'errors.txt', 'README.md', 'PANDUAN_PEMASANGAN.txt']) {
        const p = path.join(outDir, junk); if (fs.existsSync(p)) fs.rmSync(p);
    }
    neutralizeDir(outDir, { biz: 'StarNet WiFi', simulateLogin: true, keepRefresh: true });
    return outDir;
}

const CT = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8',
    '.svg':'image/svg+xml', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.png':'image/png', '.ico':'image/x-icon',
    '.txt':'text/plain; charset=utf-8', '.json':'application/json' };
function walkFiles(dir, rel) {
    let out = []; rel = rel || '';
    for (const n of fs.readdirSync(dir)) {
        const f = path.join(dir, n), r = rel ? rel + '/' + n : n;
        if (fs.statSync(f).isDirectory()) out = out.concat(walkFiles(f, r)); else out.push([f, r]);
    }
    return out;
}
async function uploadDemo(supabase, bucket, slug, demoDir) {
    const base = 'demo/' + slug;
    for (const [full, rel] of walkFiles(demoDir)) {
        const ct = CT[path.extname(rel).toLowerCase()] || 'application/octet-stream';
        const up = await supabase.storage.from(bucket).upload(base + '/' + rel, fs.readFileSync(full), { upsert: true, contentType: ct, cacheControl: '3600' });
        if (up.error) die('Upload demo gagal (' + rel + '): ' + up.error.message);
    }
    return supabase.storage.from(bucket).getPublicUrl(base + '/login.html').data.publicUrl;
}

/* ── 2. screenshot tiap halaman (simpan ke disk + kembalikan buffer) ── */
async function screenshotPages(previewDir, screens, outDir) {
    const puppeteer = require('puppeteer');
    const launchOpts = { headless: 'new', args: ['--no-sandbox', '--disable-setuid-sandbox', '--hide-scrollbars', '--force-color-profile=srgb'] };
    if (process.env.PUPPETEER_EXECUTABLE_PATH) launchOpts.executablePath = process.env.PUPPETEER_EXECUTABLE_PATH;
    fs.mkdirSync(outDir, { recursive: true });
    const browser = await puppeteer.launch(launchOpts);
    const out = [];
    for (const s of screens) {
        const file = path.join(previewDir, s.file);
        if (!fs.existsSync(file)) { log('! lewati (tidak ada):', s.file); continue; }
        const page = await browser.newPage();
        await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true });
        await page.goto('file://' + file, { waitUntil: 'networkidle0', timeout: 60000 });
        await new Promise(r => setTimeout(r, 1200));
        const blocked = await page.evaluate(() => !!document.querySelector('.block-screen,.hdl-block'));
        if (blocked) { await browser.close(); die('Preview ' + s.file + ' KEBLOKIR proteksi — config rusak?'); }
        const buf = await page.screenshot({ type: 'jpeg', quality: 82 });
        fs.writeFileSync(path.join(outDir, s.name + '.jpg'), buf);
        out.push({ name: s.name, buffer: buf });
        log('shot', s.name);
        await page.close();
    }
    await browser.close();
    return out;
}

/* ── 3. zip template (buang file meta/debug) ── */
function zipTemplate(srcDir, outZip, folderName) {
    return new Promise((resolve, reject) => {
        const archiver = require('archiver');
        fs.mkdirSync(path.dirname(outZip), { recursive: true });
        const output = fs.createWriteStream(outZip);
        const archive = archiver('zip', { zlib: { level: 9 } });
        const skip = new Set(['product.json', 'errors.txt', 'README.md', '.DS_Store']);
        output.on('close', () => resolve(archive.pointer()));
        archive.on('error', reject);
        archive.pipe(output);
        (function add(dir, base) {
            for (const name of fs.readdirSync(dir)) {
                if (name.startsWith('.')) continue;
                if (base === '' && skip.has(name)) continue;
                const full = path.join(dir, name);
                const rel = base ? base + '/' + name : name;
                if (fs.statSync(full).isDirectory()) add(full, rel);
                else archive.file(full, { name: folderName + '/' + rel });
            }
        })(srcDir, '');
        archive.finalize();
    });
}

/* ── 4. Google Drive: folder per produk (zip + semua gambar) via rclone ── */
function rc(args) { return execFileSync('rclone', args, { encoding: 'utf8' }); }
function uploadBundleToDrive(slug, zipPath, webDir, shopeeDir, demoDir) {
    const remote = process.env.RCLONE_REMOTE || 'harisdrive';
    const folder = process.env.RCLONE_FOLDER || 'HARISDEVLAB/JUAL';
    const prodFolder = `${remote}:${folder}/${slug}`;             // folder khusus produk ini
    const zipName = path.basename(zipPath);
    try {
        rc(['copyto', zipPath, `${prodFolder}/${zipName}`, '--drive-chunk-size', '32M']);
        if (webDir && fs.existsSync(webDir)) rc(['copy', webDir, `${prodFolder}/screenshot`, '--drive-chunk-size', '32M']);
        if (shopeeDir && fs.existsSync(shopeeDir)) rc(['copy', shopeeDir, `${prodFolder}/shopee`, '--drive-chunk-size', '32M']);
        if (demoDir && fs.existsSync(demoDir)) rc(['copy', demoDir, `${prodFolder}/demo`, '--drive-chunk-size', '32M']);
    } catch (e) { die('rclone upload gagal. Pastikan rclone terpasang & remote "' + remote + '" sudah dikonfigurasi.'); }
    let linkRaw = '';
    try { linkRaw = rc(['link', `${prodFolder}/${zipName}`]).trim(); }
    catch (e) { die('rclone link gagal (tidak bisa buat link publik untuk zip).'); }
    const idm = linkRaw.match(/[-\w]{25,}/);
    const id = idm ? idm[0] : null;
    const download = id ? `https://drive.google.com/uc?export=download&id=${id}` : linkRaw;
    let folderLink = '';
    try { folderLink = rc(['link', prodFolder]).trim(); } catch (e) {}
    return { download, folderLink };
}

/* ── 5. supabase: login admin, upload gambar, upsert produk ── */
async function publishToWeb(product, shots, zipUrl, demoDir) {
    const { createClient } = require('@supabase/supabase-js');
    const url = must('SUPABASE_URL'), key = must('SUPABASE_KEY');
    const bucket = process.env.STORAGE_BUCKET || 'product-images';
    const supabase = createClient(url, key);
    const { error: authErr } = await supabase.auth.signInWithPassword({ email: must('ADMIN_EMAIL'), password: must('ADMIN_PASSWORD') });
    if (authErr) die('Login admin gagal: ' + authErr.message);
    const slug = product.slug;
    const imageUrls = [];
    for (const s of shots) {
        const key2 = `${slug}/${s.name}.jpg`;
        const up = await supabase.storage.from(bucket).upload(key2, s.buffer, { upsert: true, contentType: 'image/jpeg', cacheControl: '3600' });
        if (up.error) die('Upload gambar gagal (' + key2 + '): ' + up.error.message);
        imageUrls.push(supabase.storage.from(bucket).getPublicUrl(key2).data.publicUrl);
    }
    // demo standalone -> Supabase Storage (tanpa GitHub)
    let hostedDemo = null;
    if (demoDir) { hostedDemo = await uploadDemo(supabase, bucket, slug, demoDir); log('demo :', hostedDemo); }
    const demoUrl = product.demoUrl || hostedDemo || null;
    const payload = {
        title: product.title, price: Number(product.price) || 0, original_price: Number(product.originalPrice) || 0,
        category: product.category || null, domain: product.domain || null, short_desc: product.shortDesc || null,
        description: product.description || null, image_url: imageUrls[0] || null, gallery_urls: imageUrls,
        features: product.features || [], demo_url: demoUrl, shopee_url: product.shopeeUrl || null,
        zip_url: zipUrl || null, size: product.size || null,
    };
    const { data: existing } = await supabase.from('products').select('id').eq('title', product.title).maybeSingle();
    let res;
    if (existing && existing.id) res = await supabase.from('products').update(payload).eq('id', existing.id);
    else res = await supabase.from('products').insert([payload]);
    if (res.error) die('Simpan ke database gagal: ' + res.error.message);
    return { updated: !!(existing && existing.id), imageUrls, demoUrl };
}

/* ── helpers ── */
function must(name) { const v = process.env[name]; if (!v) die('Env ' + name + ' belum diisi di deploy/.env'); return v; }
function copyDir(src, dst) {
    fs.mkdirSync(dst, { recursive: true });
    for (const name of fs.readdirSync(src)) {
        const s = path.join(src, name), d = path.join(dst, name);
        if (fs.statSync(s).isDirectory()) copyDir(s, d); else fs.copyFileSync(s, d);
    }
}
function humanSize(bytes) { return bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.round(bytes / 1024) + ' KB'; }

const DEFAULT_SCREENS = [
    { file: 'login.html',   name: '01-login'   },
    { file: 'paket.html',   name: '02-paket'   },
    { file: 'info.html',    name: '03-info'    },
    { file: 'kontak.html',  name: '04-kontak'  },
    { file: 'status.html',  name: '05-status'  },
    { file: 'alogin.html',  name: '06-berhasil'},
    { file: 'logout.html',  name: '07-logout'  },
];

async function main() {
    loadEnv();
    const arg = process.argv[2];
    if (!arg) die('Pakai: node deploy/deploy.js <folder-template>   (mis: node deploy/deploy.js loginhotspot13)');
    const srcDir = path.resolve(arg);
    if (!fs.existsSync(srcDir)) die('Folder template tidak ada: ' + srcDir);
    const metaPath = path.join(srcDir, 'product.json');
    if (!fs.existsSync(metaPath)) die('product.json tidak ada di ' + srcDir + ' (lihat contoh-product.json).');
    const product = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    if (!product.title || !product.slug) die('product.json wajib punya "title" dan "slug".');
    const screens = product.screens && product.screens.length ? product.screens : DEFAULT_SCREENS;

    console.log(`\n═══ DEPLOY: ${product.title} ═══`);
    const distDir = path.resolve('dist');
    const workDir = path.join(distDir, product.slug);
    const webDir = path.join(workDir, 'web');

    // 1. ZIP
    step(1, 'Mengemas ZIP…');
    const zipName = `${product.slug}-HarisDevLab.zip`;
    const zipPath = path.join(distDir, zipName);
    const bytes = await zipTemplate(srcDir, zipPath, `${product.slug}-HarisDevLab`);
    if (!product.size) product.size = humanSize(bytes);
    log('ok', zipName, `(${humanSize(bytes)})`);

    // 2. SCREENSHOT (simpan ke dist/<slug>/web)
    step(2, 'Mengambil screenshot…');
    const preview = buildPreview(srcDir);
    let shots;
    try { shots = await screenshotPages(preview, screens, webDir); }
    finally { fs.rmSync(preview, { recursive: true, force: true }); }
    if (!shots.length) die('Tidak ada screenshot terbentuk.');
    log('ok', shots.length, 'gambar ->', path.relative(process.cwd(), webDir));

    // 3. DEMO (versi standalone untuk di-host)
    step(3, 'Menyiapkan demo standalone…');
    const demoDir = path.join(workDir, 'demo');
    buildDemo(srcDir, demoDir);
    log('ok demo disiapkan');

    // 4. DRIVE (folder per produk: zip + screenshot + demo [+ shopee jika ada])
    step(4, 'Upload ke Google Drive (arsip lengkap)…');
    const shopeeDir = path.join(srcDir, 'shopee');   // opsional: taruh aset shopee di <template>/shopee
    const drive = uploadBundleToDrive(product.slug, zipPath, webDir, shopeeDir, demoDir);
    log('ok zip  :', drive.download);
    if (drive.folderLink) log('ok folder:', drive.folderLink);

    // 5. WEB (katalog + host demo)
    step(5, 'Menerbitkan ke katalog web + demo…');
    const pub = await publishToWeb(product, shots, drive.download, demoDir);
    log('ok', pub.updated ? '(produk diperbarui)' : '(produk baru dibuat)');

    const siteBase = (process.env.SITE_URL || 'https://harisdevlab.online').replace(/\/$/, '');
    console.log(`\n✓ BERES — ${product.title}`);
    console.log(`  Web    : ${siteBase}  (cek katalog)`);
    if (pub.demoUrl) console.log(`  Demo   : ${pub.demoUrl}`);
    console.log(`  Drive  : ${drive.folderLink || drive.download}`);
    console.log(`  Arsip  : zip + ${shots.length} screenshot + demo${fs.existsSync(shopeeDir) ? ' + aset shopee' : ''} di folder Drive "${product.slug}"\n`);
}

if (require.main === module) { main().catch(e => die(e && e.stack ? e.stack : String(e))); }
module.exports = { buildPreview, buildDemo, zipTemplate, DEFAULT_SCREENS };

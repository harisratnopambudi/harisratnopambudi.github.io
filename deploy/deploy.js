#!/usr/bin/env node
/*
 * ══════════════════════════════════════════════════════════════════
 *                  H A R I S   D E V L A B  —  DEPLOY
 *   Satu perintah untuk menerbitkan template login page:
 *     zip  ->  upload Google Drive  ->  screenshot  ->  tayang di katalog web
 *
 *   Pemakaian:   node deploy/deploy.js <folder-template>
 *   Contoh:      node deploy/deploy.js starlink
 *   (atau lewat deploy.bat:  deploy starlink)
 *
 *   Skrip ini jalan di KOMPUTER kamu, membaca kredensial dari deploy/.env
 *   (file itu TIDAK boleh di-commit). Lihat deploy/README.md untuk setup.
 * ══════════════════════════════════════════════════════════════════
 */
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

// ---------- util kecil ----------
const log  = (...a) => console.log('  ' + a.join(' '));
const step = (n, t) => console.log(`\n[${n}] ${t}`);
const die  = (m) => { console.error('\n✗ ERROR: ' + m); process.exit(1); };

function loadEnv() {
  // dotenv opsional; kalau tidak ada, baca manual .env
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

// ---------- 1. preview (bikin salinan aman untuk screenshot) ----------
// Mengganti token MikroTik $() dengan nilai demo, memakai tema ASLI template,
// dan menyuntik identitas usaha demo biar screenshot terlihat hidup.
// Blok kredit terproteksi (__HDL_CREDIT__) TIDAK diubah -> integrity tetap lolos.
function buildPreview(srcDir) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hdl-preview-'));
  copyDir(srcDir, tmp);

  // -- patch config.js: ganti identitas usaha saja, tema & paket dibiarkan asli --
  const cfgPath = path.join(tmp, 'config.js');
  if (fs.existsSync(cfgPath)) {
    let cfg = fs.readFileSync(cfgPath, 'utf8');
    cfg = cfg
      .replace(/businessName:\s*"[^"]*"/,   'businessName: "StarNet WiFi"')
      .replace(/whatsappNumber:\s*"[^"]*"/, 'whatsappNumber: "6281234567890"')
      .replace(/address:\s*"[^"]*"/,        'address: "Jl. Merdeka No. 10, Purwakarta"')
      .replace(/tagline:\s*"[^"]*"/,        'tagline: "Internet Cepat, Kapan Saja"');
    fs.writeFileSync(cfgPath, cfg);
  }

  // -- token MikroTik -> nilai demo --
  const common = {
    '$(link-login-only)': '#', '$(link-orig)': '#', '$(link-redirect)': '#',
    '$(link-logout)': '#', '$(chap-id)': '', '$(chap-challenge)': '',
    '$(ip)': '10.20.30.132', '$(mac)': 'E2:B6:AF:32:C8:F1',
    '$(uptime)': '19m41s', '$(bytes-in-nice)': '2.58 MiB', '$(bytes-out-nice)': '0.84 MiB',
    '$(comment)': '',
  };
  // username hanya tampil di halaman sesudah login
  const withUser = new Set(['status.html', 'alogin.html', 'logout.html']);
  for (const fn of fs.readdirSync(tmp)) {
    if (!fn.endsWith('.html')) continue;
    const p = path.join(tmp, fn);
    let html = fs.readFileSync(p, 'utf8');
    html = html.replace(/\$\(if error\)[\s\S]*?\$\(endif\)/g, '');   // tidak ada error di preview
    html = html.replace(/\$\(if chap-id\)[\s\S]*?\$\(endif\)/g, ''); // blok chap -> buang
    html = html.replace(/\$\(if [^)]*\)/g, '').replace(/\$\(endif\)/g, '');
    html = html.split('$(username)').join(withUser.has(fn) ? 'Budi Santoso' : '');
    for (const [k, v] of Object.entries(common)) html = html.split(k).join(v);
    html = html.replace(/<meta[^>]*http-equiv=["']refresh["'][^>]*>/gi, ''); // jangan auto-pindah
    fs.writeFileSync(p, html);
  }
  return tmp;
}

// ---------- 2. screenshot tiap halaman ----------
async function screenshotPages(previewDir, screens) {
  const puppeteer = require('puppeteer');
  const launchOpts = {
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--hide-scrollbars', '--force-color-profile=srgb'],
  };
  if (process.env.PUPPETEER_EXECUTABLE_PATH) launchOpts.executablePath = process.env.PUPPETEER_EXECUTABLE_PATH;

  const browser = await puppeteer.launch(launchOpts);
  const out = [];
  for (const s of screens) {
    const file = path.join(previewDir, s.file);
    if (!fs.existsSync(file)) { log('! lewati (tidak ada):', s.file); continue; }
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true });
    await page.goto('file://' + file, { waitUntil: 'networkidle0', timeout: 60000 });
    await new Promise(r => setTimeout(r, 1200)); // tunggu jam/animasi
    const blocked = await page.evaluate(() => !!document.querySelector('.block-screen,.hdl-block'));
    if (blocked) { await browser.close(); die('Preview ' + s.file + ' KEBLOKIR proteksi — config rusak?'); }
    const buf = await page.screenshot({ type: 'jpeg', quality: 82 });
    out.push({ name: s.name, buffer: buf });
    log('shot', s.name);
    await page.close();
  }
  await browser.close();
  return out;
}

// ---------- 3. zip template (buang file meta/debug) ----------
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

// ---------- 4. upload zip ke Google Drive via rclone ----------
function uploadZipToDrive(localZip, remoteName) {
  const remote = process.env.RCLONE_REMOTE || 'harisdrive';
  const folder = process.env.RCLONE_FOLDER || 'HARISDEVLAB/JUAL';
  const dest = `${remote}:${folder}/${remoteName}`;
  try {
    execFileSync('rclone', ['copyto', localZip, dest, '--drive-chunk-size', '32M'], { stdio: 'inherit' });
  } catch (e) { die('rclone upload gagal. Pastikan rclone terpasang & remote "' + remote + '" sudah dikonfigurasi.'); }
  let linkRaw = '';
  try { linkRaw = execFileSync('rclone', ['link', dest], { encoding: 'utf8' }).trim(); }
  catch (e) { die('rclone link gagal (tidak bisa buat link publik).'); }
  const idm = linkRaw.match(/[-\w]{25,}/);
  const id = idm ? idm[0] : null;
  const download = id ? `https://drive.google.com/uc?export=download&id=${id}` : linkRaw;
  return { id, link: linkRaw, download };
}

// ---------- 5. supabase: login admin, upload gambar, upsert produk ----------
async function publishToWeb(product, shots, zipUrl) {
  const { createClient } = require('@supabase/supabase-js');
  const url = must('SUPABASE_URL'), key = must('SUPABASE_KEY');
  const bucket = process.env.STORAGE_BUCKET || 'product-images';
  const supabase = createClient(url, key);

  // login sebagai admin (hak yang sama seperti panel Admin)
  const { error: authErr } = await supabase.auth.signInWithPassword({
    email: must('ADMIN_EMAIL'), password: must('ADMIN_PASSWORD'),
  });
  if (authErr) die('Login admin gagal: ' + authErr.message);

  // upload screenshot -> Storage -> URL publik
  const slug = product.slug;
  const imageUrls = [];
  for (const s of shots) {
    const key2 = `${slug}/${s.name}.jpg`;
    const up = await supabase.storage.from(bucket).upload(key2, s.buffer, {
      upsert: true, contentType: 'image/jpeg', cacheControl: '3600',
    });
    if (up.error) die('Upload gambar gagal (' + key2 + '): ' + up.error.message);
    const { data } = supabase.storage.from(bucket).getPublicUrl(key2);
    imageUrls.push(data.publicUrl);
  }

  const payload = {
    title: product.title,
    price: Number(product.price) || 0,
    original_price: Number(product.originalPrice) || 0,
    category: product.category || null,
    domain: product.domain || null,
    short_desc: product.shortDesc || null,
    description: product.description || null,
    image_url: imageUrls[0] || null,
    gallery_urls: imageUrls,
    features: product.features || [],
    demo_url: product.demoUrl || null,
    shopee_url: product.shopeeUrl || null,
    zip_url: zipUrl || null,
    size: product.size || null,
  };

  // sudah ada? (cocokkan judul) -> update, else insert
  const { data: existing } = await supabase.from('products').select('id').eq('title', product.title).maybeSingle();
  let res;
  if (existing && existing.id) {
    res = await supabase.from('products').update(payload).eq('id', existing.id);
  } else {
    res = await supabase.from('products').insert([payload]);
  }
  if (res.error) die('Simpan ke database gagal: ' + res.error.message);
  return { updated: !!(existing && existing.id), imageUrls };
}

// ---------- helpers ----------
function must(name) { const v = process.env[name]; if (!v) die('Env ' + name + ' belum diisi di deploy/.env'); return v; }
function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const name of fs.readdirSync(src)) {
    const s = path.join(src, name), d = path.join(dst, name);
    if (fs.statSync(s).isDirectory()) copyDir(s, d); else fs.copyFileSync(s, d);
  }
}
function humanSize(bytes) {
  if (bytes >= 1048576) return (bytes / 1048576).toFixed(1) + ' MB';
  return Math.round(bytes / 1024) + ' KB';
}

const DEFAULT_SCREENS = [
  { file: 'login.html',   name: '01-login'   },
  { file: 'paket.html',   name: '02-paket'   },
  { file: 'info.html',    name: '03-info'    },
  { file: 'kontak.html',  name: '04-kontak'  },
  { file: 'status.html',  name: '05-status'  },
  { file: 'alogin.html',  name: '06-berhasil'},
  { file: 'logout.html',  name: '07-logout'  },
];

// ---------- main ----------
async function main() {
  loadEnv();
  const arg = process.argv[2];
  if (!arg) die('Pakai: node deploy/deploy.js <folder-template>   (mis: node deploy/deploy.js starlink)');
  const srcDir = path.resolve(arg);
  if (!fs.existsSync(srcDir)) die('Folder template tidak ada: ' + srcDir);

  const metaPath = path.join(srcDir, 'product.json');
  if (!fs.existsSync(metaPath)) die('product.json tidak ada di ' + srcDir + ' (lihat contoh di README).');
  const product = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  if (!product.title || !product.slug) die('product.json wajib punya "title" dan "slug".');
  const screens = product.screens && product.screens.length ? product.screens : DEFAULT_SCREENS;

  console.log(`\n═══ DEPLOY: ${product.title} ═══`);

  // 1. ZIP
  step(1, 'Mengemas ZIP…');
  const distDir = path.resolve('dist');
  const zipName = `${product.slug}-HarisDevLab.zip`;
  const zipPath = path.join(distDir, zipName);
  const bytes = await zipTemplate(srcDir, zipPath, `${product.slug}-HarisDevLab`);
  if (!product.size) product.size = humanSize(bytes);
  log('ok', zipName, `(${humanSize(bytes)})`);

  // 2. DRIVE
  step(2, 'Upload ke Google Drive…');
  const drive = uploadZipToDrive(zipPath, zipName);
  log('ok link:', drive.download);

  // 3. SCREENSHOT
  step(3, 'Mengambil screenshot…');
  const preview = buildPreview(srcDir);
  let shots;
  try { shots = await screenshotPages(preview, screens); }
  finally { fs.rmSync(preview, { recursive: true, force: true }); }
  if (!shots.length) die('Tidak ada screenshot terbentuk.');
  log('ok', shots.length, 'gambar');

  // 4. WEB
  step(4, 'Menerbitkan ke katalog web…');
  const pub = await publishToWeb(product, shots, drive.download);
  log('ok', pub.updated ? '(produk diperbarui)' : '(produk baru dibuat)');

  const siteBase = (process.env.SITE_URL || 'https://harisdevlab.online').replace(/\/$/, '');
  console.log(`\n✓ BERES — ${product.title}`);
  console.log(`  Web   : ${siteBase}  (cek katalog)`);
  console.log(`  Drive : ${drive.download}`);
  console.log(`  Gambar: ${pub.imageUrls.length} slide ter-upload\n`);
}

if (require.main === module) {
  main().catch(e => die(e && e.stack ? e.stack : String(e)));
}
module.exports = { buildPreview, zipTemplate, DEFAULT_SCREENS };

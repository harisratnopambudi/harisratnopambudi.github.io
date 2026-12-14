import React, { useState, useEffect, useRef } from 'react';
import { ProductCard } from '../components/ProductCard';
import { DeviceFrame } from '../components/DeviceFrame';
import { Button } from '../components/ui/Button';
import { Plus, Trash2, Copy, Check, Mail, MessageSquare, Loader2, Download, Upload, Save, Edit, FileJson, Send, ShoppingBag, RefreshCw, LogOut } from 'lucide-react';
// import { SAVED_LINKS } from '../data/savedLinks'; // REMOVED - Using Dynamic DB
import emailjs from '@emailjs/browser';
import { supabase } from '../lib/supabaseClient';

// CONFIGURATION & SECRETS
// CRYPTO UTILITIES REMOVED - Logic moved to Supabase RPC 'generate_license_key'

export const Admin = () => {
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [password, setPassword] = useState('');
    const [activeTab, setActiveTab] = useState('generator');

    // Generator State
    const [product, setProduct] = useState({
        id: Date.now(),
        title: '',
        price: '',
        originalPrice: '',
        category: '',
        domain: '',
        desc: '',
        demoUrl: '',
        shopeeUrl: '', // Add this
        img: 'https://placehold.co/600x338/2563eb/ffffff?text=Thumbnail',
        images: ['https://placehold.co/600x338/2563eb/ffffff?text=Thumbnail'],
        features: [''],
        size: '', // Manual override size
        zipUrl: '' // GDrive Link definition
    });

    // Email/License State
    const [emailData, setEmailData] = useState({
        buyerEmail: '',
        productName: '',
        licenseKey: '',
        fileLink: ''
    });
    const [isGenerating, setIsGenerating] = useState(false); // Valid state
    const [isSaving, setIsSaving] = useState(false);
    const [isSending, setIsSending] = useState(false);
    const [uploadingIndex, setUploadingIndex] = useState(null); // Track which index is uploading
    const [editingId, setEditingId] = useState(null); // ID if editing existing product

    // Management State
    const [manageProducts, setManageProducts] = useState([]);
    const [isLoadingManage, setIsLoadingManage] = useState(false);

    // Screenshot Tool State
    const [screenshotUrl, setScreenshotUrl] = useState('https://harisdevlab.online/loginhotspot3/login.html');
    const [iframeUrl, setIframeUrl] = useState('');

    const [deviceType, setDeviceType] = useState('mobile'); // 'mobile', 'tablet', 'laptop'
    const [zoomLevel, setZoomLevel] = useState(0.8);
    const iframeRef = useRef(null);

    // Chat State
    const [orderNumber, setOrderNumber] = useState('');
    const [copied, setCopied] = useState(false);

    // Transaction State
    const [transactions, setTransactions] = useState([]);
    const [totalRevenue, setTotalRevenue] = useState(0);
    const [isLoadingTransactions, setIsLoadingTransactions] = useState(false);



    const [email, setEmail] = useState('');

    useEffect(() => {
        // Cek sesi login saat aplikasi dimuat
        const checkSession = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            if (session) {
                setIsAuthenticated(true);
            }
        };
        checkSession();

        // Listen for Auth changes
        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
            setIsAuthenticated(!!session);
        });

        return () => subscription.unsubscribe();
    }, []);

    const handleLogin = async (e) => {
        e.preventDefault();
        try {
            const { error } = await supabase.auth.signInWithPassword({
                email: email,
                password: password,
            });

            if (error) {
                alert('Login Gagal: ' + error.message);
            } else {
                // setIsAuthenticated(true) handled by onAuthStateChange
            }
        } catch (err) {
            console.error(err);
            alert('Terjadi kesalahan sistem');
        }
    };

    const handleLogout = async () => {
        await supabase.auth.signOut();
        setIsAuthenticated(false);
    };

    // --- Generator Handlers ---
    const handleChange = (e) => {
        const { name, value } = e.target;
        setProduct(prev => ({ ...prev, [name]: value }));
    };

    const handleArrayChange = (index, value, field) => {
        const newArray = [...product[field]];
        newArray[index] = value;
        setProduct(prev => ({ ...prev, [field]: newArray }));
    };

    const addArrayItem = (field) => {
        setProduct(prev => ({ ...prev, [field]: [...prev[field], ''] }));
    };

    const removeArrayItem = (index, field) => {
        const newArray = product[field].filter((_, i) => i !== index);
        setProduct(prev => ({ ...prev, [field]: newArray }));
    };

    const generateCode = () => {
        const code = `
  {
    id: ${Date.now()},
    title: "${product.title}",
    price: ${product.price || 0},
    originalPrice: ${product.originalPrice || 0},
    category: "${product.category}",
    domain: "${product.domain}",
    shortDesc: "${product.shortDesc}",
    desc: "${product.desc}",
    demoUrl: "${product.demoUrl}",
    shopeeUrl: "${product.shopeeUrl}",
    img: "${product.images[0] || product.img}",
    images: ${JSON.stringify(product.images, null, 6).replace(/\[\s+/g, '[').replace(/\s+\]/g, ']')},
    features: ${JSON.stringify(product.features)}
  },`;
        return code;
    };

    const copyToClipboard = () => {
        navigator.clipboard.writeText(generateCode());
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const previewProduct = {
        ...product,
        price: parseInt(product.price) || 0,
        originalPrice: parseInt(product.originalPrice) || 0
    };

    // --- Database & Storage Handlers ---
    const handleImageUpload = async (e, index) => {
        const file = e.target.files[0];
        if (!file) return;

        setUploadingIndex(index);
        try {
            // 1. Upload to Supabase Storage
            const fileName = `img-${Date.now()}-${file.name.replace(/\s+/g, '-')}`;
            const { data, error } = await supabase.storage
                .from('product-images')
                .upload(fileName, file, {
                    cacheControl: '3600',
                    upsert: false
                });

            if (error) throw error;

            // 2. Get Public URL
            const { data: { publicUrl } } = supabase.storage
                .from('product-images')
                .getPublicUrl(fileName);

            // 3. Update State
            handleArrayChange(index, publicUrl, 'images');

        } catch (error) {
            console.error('Upload error:', error);
            alert('Upload failed: ' + (error.message || 'Unknown error'));
        } finally {
            setUploadingIndex(null);
        }
    };



    // --- Management Handlers ---
    const fetchManageProducts = async () => {
        setIsLoadingManage(true);
        try {
            const { data, error } = await supabase
                .from('products')
                .select('*')
                .order('created_at', { ascending: false });

            if (error) throw error;
            setManageProducts(data || []);
        } catch (err) {
            console.error('Error fetching products:', err);
            alert('Failed to load products.');
        } finally {
            setIsLoadingManage(false);
        }
    };

    const handleEditProduct = (prod) => {
        // Map DB columns back to state
        setProduct({
            id: prod.id, // Keep DB ID
            title: prod.title,
            price: prod.price,
            originalPrice: prod.original_price,
            category: prod.category,
            domain: prod.domain,
            shortDesc: prod.short_desc,
            desc: prod.description,
            img: prod.image_url,
            images: prod.gallery_urls || [],
            features: prod.features || [],
            demoUrl: prod.demo_url,
            shopeeUrl: prod.shopee_url,
            zipUrl: prod.zip_url || '',
            size: prod.size || ''
        });
        setEditingId(prod.id);
        setActiveTab('generator');
    };

    const handleDeleteProduct = async (id) => {
        if (!window.confirm("Are you sure you want to delete this product?")) return;

        try {
            const { error } = await supabase.from('products').delete().eq('id', id);
            if (error) throw error;
            fetchManageProducts(); // Refresh list
        } catch (err) {
            console.error('Delete error:', err);
            alert('Failed to delete product.');
        }
    };

    const handleExportJson = () => {
        const jsonString = `data:text/json;chatset=utf-8,${encodeURIComponent(
            JSON.stringify(manageProducts, null, 2)
        )}`;
        const linkContainer = document.createElement("a");
        linkContainer.href = jsonString;
        linkContainer.download = "products_backup.json";
        linkContainer.click();
    };



    // Update Save Handler for Edit Mode
    const handleSaveToDatabase = async () => {
        const mode = editingId ? 'Update' : 'Save';
        if (!window.confirm(`${mode} this product to the Database?`)) return;

        setIsSaving(true);
        try {
            const payload = {
                title: product.title,
                price: parseFloat(product.price) || 0,
                original_price: parseFloat(product.originalPrice) || 0,
                category: product.category,
                domain: product.domain,
                short_desc: product.shortDesc,
                description: product.desc,
                image_url: product.images[0] || product.img,
                gallery_urls: product.images,
                features: product.features,
                demo_url: product.demoUrl || null,
                shopee_url: product.shopeeUrl || null,
                zip_url: product.zipUrl || null,
                size: product.size || null
            };

            let error;
            if (editingId) {
                // Update existing
                const { error: updateError } = await supabase
                    .from('products')
                    .update(payload)
                    .eq('id', editingId);
                error = updateError;
            } else {
                // Insert new
                const { error: insertError } = await supabase
                    .from('products')
                    .insert([payload]);
                error = insertError;
            }

            if (error) throw error;

            alert(`✅ Product ${mode}d Successfully!`);
            // Reset state after success
            if (editingId) {
                setEditingId(null);
                setProduct({
                    ...product,
                    id: Date.now() // Reset ID for next new product
                });
            }
        } catch (err) {
            console.error("Save error:", err);
            alert(`❌ Failed to ${mode.toLowerCase()}: ` + err.message);
        } finally {
            setIsSaving(false);
        }
    };

    // --- Screenshot Handlers ---
    const handleLoadUrl = (e) => {
        e.preventDefault();
        setIframeUrl(screenshotUrl);
    };



    // --- License Handlers ---
    const handleGenerateKey = async () => {
        if (!emailData.buyerEmail) {
            alert('Please enter Buyer Email first!');
            return;
        }
        setIsGenerating(true);
        try {
            // Call Supabase RPC function (Server-Side Generation)
            const { data, error } = await supabase.rpc('generate_license_key', {
                buyer_email: emailData.buyerEmail,
                product_name: emailData.productName || 'LoginHotspot3'
            });

            if (error) throw error;
            setEmailData(prev => ({ ...prev, licenseKey: data }));
        } catch (error) {
            console.error("Key gen failed:", error);
            alert("Failed to generate key");
        } finally {
            setIsGenerating(false);
        }
    };

    const handleRecordTransaction = async () => {
        const productInfo = manageProducts.find(p => p.title === emailData.productName);
        const price = productInfo ? parseFloat(productInfo.price) : 0;
        // const netPrice = Math.max(0, price - 3500); // REVERTED: Now using full price as per user request


        try {
            const { error } = await supabase
                .from('transactions')
                .insert([{
                    buyer_email: emailData.buyerEmail,
                    product_name: emailData.productName,
                    license_key: emailData.licenseKey,
                    price: price, // Modified: Display full price
                    created_at: new Date().toISOString()

                }]);

            if (error) {
                console.error('Supabase Insert Error:', error);
                alert('Warning: Gagal menyimpan data penjualan ke Supabase. Cek console.');
            } else {
                console.log('Transaction recorded successfully');
            }
        } catch (err) {
            console.error('Transaction Error:', err);
        }
    };

    // --- Transaction Handlers ---
    const fetchTransactions = async () => {
        setIsLoadingTransactions(true);
        try {
            const { data, error } = await supabase
                .from('transactions')
                .select('*')
                .order('created_at', { ascending: false });

            if (error) throw error;

            setTransactions(data || []);
            const total = (data || []).reduce((sum, item) => sum + (item.price || 0), 0);
            setTotalRevenue(total);
        } catch (err) {
            console.error('Error fetching transactions:', err);
        } finally {
            setIsLoadingTransactions(false);
        }
    };

    const handleDeleteTransaction = async (id) => {
        if (!window.confirm("Apakah Anda yakin ingin menghapus data ini?")) return;

        try {
            const { error } = await supabase.from('transactions').delete().eq('id', id);
            if (error) throw error;
            // Refresh table
            fetchTransactions();
        } catch (err) {
            console.error('Error deleting transaction:', err);
            alert('Gagal menghapus data.');
        }
    };

    const handleCopyKey = (key) => {
        navigator.clipboard.writeText(key);
        alert('License Key disalin: ' + key);
    };






    useEffect(() => {
        if (activeTab === 'transactions') {
            fetchTransactions();
        } else if (activeTab === 'manage' || activeTab === 'email') {
            fetchManageProducts();
        }
    }, [activeTab]);

    // Clear editing state when switching tabs manually
    useEffect(() => {
        if (activeTab !== 'generator' && editingId) {
            // Optional: Alert user they are leaving edit mode? 
            // For now we keep state but maybe reset if they start fresh.
            // Let's reset if they go to 'manage' to avoid confusion.
            if (activeTab === 'manage') {
                setEditingId(null);
                setProduct({ ...product, id: Date.now(), title: '', price: '', category: '' }); // Partial reset or full reset
            }
        }
    }, [activeTab]);


    // ── Dark-pro design tokens (konsisten, anti-slop: tanpa gradient/glow berlebih) ──
    const T = {
        page: "min-h-[calc(100vh-4rem)] bg-[#0b0f17] text-slate-200",
        wrap: "max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10",
        panel: "bg-[#131a26] border border-[#223047] rounded-xl",
        input: "w-full bg-[#0e141f] border border-[#223047] rounded-lg px-3 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#3b82f6] focus:ring-2 focus:ring-[#3b82f6]/30 transition",
        label: "block text-xs font-medium text-slate-400 mb-1.5",
        btnBase: "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-offset-0 disabled:opacity-50 disabled:cursor-not-allowed transition",
        primary: "bg-[#2563eb] text-white hover:bg-[#1d4ed8] focus:ring-[#3b82f6]/40",
        ghost: "bg-[#1b2433] text-slate-200 border border-[#223047] hover:bg-[#222d3f] focus:ring-[#3b82f6]/30",
        danger: "bg-transparent text-red-400 border border-red-500/30 hover:bg-red-500/10 focus:ring-red-500/30",
        success: "bg-[#16a34a] text-white hover:bg-[#15803d] focus:ring-green-500/40",
        warn: "bg-[#d97706] text-white hover:bg-[#b45309] focus:ring-amber-500/40",
    };

    if (!isAuthenticated) {
        return (
            <div className={`${T.page} flex items-center justify-center px-4`}>
                <form onSubmit={handleLogin} className={`${T.panel} p-8 max-w-md w-full`}>
                    <div className="flex items-center gap-2.5 mb-1">
                        <div className="w-9 h-9 rounded-lg bg-[#2563eb] flex items-center justify-center text-white"><ShoppingBag size={18} /></div>
                        <span className="font-bold text-lg text-white">Haris <span className="text-[#3b82f6]">DevLab</span></span>
                    </div>
                    <h2 className="text-xl font-bold text-white mt-5 mb-1">Masuk Admin</h2>
                    <p className="text-sm text-slate-400 mb-6">Area khusus pengelola. Masukkan kredensialmu.</p>
                    <label className={T.label}>Email</label>
                    <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={`${T.input} mb-4`} placeholder="admin@email.com" autoFocus />
                    <label className={T.label}>Password</label>
                    <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className={`${T.input} mb-6`} placeholder="Password" />
                    <button type="submit" className={`${T.btnBase} ${T.primary} w-full`}>Masuk</button>
                </form>
            </div>
        );
    }

    const tabs = [
        { id: 'generator', label: editingId ? 'Edit Produk' : 'Tambah Produk' },
        { id: 'manage', label: 'Kelola Produk' },
        { id: 'screenshot', label: 'Screenshot' },
        { id: 'email', label: 'Kirim Lisensi' },
        { id: 'transactions', label: 'Transaksi' },
        { id: 'order-chat', label: 'Chat Pesanan' },
    ];

    return (
        <div className={T.page}>
            <div className={T.wrap}>
                {/* Header */}
                <div className="flex flex-wrap gap-4 justify-between items-center mb-8">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-lg bg-[#2563eb] flex items-center justify-center text-white"><ShoppingBag size={18} /></div>
                        <div>
                            <h1 className="text-lg font-bold text-white leading-tight">Panel Admin</h1>
                            <p className="text-xs text-slate-500">Haris DevLab</p>
                        </div>
                    </div>
                    <button onClick={handleLogout} className={`${T.btnBase} ${T.ghost}`}><LogOut size={16} /> Keluar</button>
                </div>

                {/* Tabs */}
                <div className="flex gap-1 mb-8 border-b border-[#223047] overflow-x-auto">
                    {tabs.map(t => (
                        <button key={t.id} onClick={() => setActiveTab(t.id)}
                            className={`px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 -mb-px transition ${activeTab === t.id ? 'border-[#2563eb] text-white' : 'border-transparent text-slate-400 hover:text-slate-200'}`}>
                            {t.label}
                        </button>
                    ))}
                </div>

                {activeTab === 'generator' ? (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* Form */}
                        <div className={`${T.panel} p-6`}>
                            <h2 className="text-base font-semibold text-white mb-5">Detail Produk</h2>
                            <div className="space-y-4">
                                <div className="grid grid-cols-2 gap-4">
                                    <div><label className={T.label}>Judul</label><input name="title" value={product.title} onChange={handleChange} className={T.input} placeholder="Nama produk" /></div>
                                    <div><label className={T.label}>Kategori</label><input name="category" value={product.category} onChange={handleChange} className={T.input} placeholder="mis. Login Page MikroTik" /></div>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div><label className={T.label}>Harga (IDR)</label><input name="price" type="number" value={product.price} onChange={handleChange} className={T.input} placeholder="49900" /></div>
                                    <div><label className={T.label}>Harga Coret (ops)</label><input name="originalPrice" type="number" value={product.originalPrice} onChange={handleChange} className={T.input} placeholder="99000" /></div>
                                </div>
                                <div><label className={T.label}>Domain / Label</label><input name="domain" value={product.domain} onChange={handleChange} className={T.input} placeholder="mis. MikroTik Hotspot" /></div>
                                <div><label className={T.label}>Demo URL (ops)</label><input name="demoUrl" value={product.demoUrl} onChange={handleChange} className={T.input} placeholder="https://..." /></div>
                                <div><label className={T.label}>Shopee URL (ops)</label><input name="shopeeUrl" value={product.shopeeUrl} onChange={handleChange} className={T.input} placeholder="https://shopee.co.id/..." /></div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div><label className={T.label}>Ukuran</label><input name="size" value={product.size} onChange={handleChange} className={T.input} placeholder="mis. 27 KB" /></div>
                                    <div><label className={T.label}>Link GDrive (zip)</label><input name="zipUrl" value={product.zipUrl} onChange={handleChange} className={T.input} placeholder="https://drive.google..." /></div>
                                </div>
                                <div><label className={T.label}>Deskripsi Singkat</label><input name="shortDesc" value={product.shortDesc} onChange={handleChange} className={T.input} placeholder="Satu kalimat ringkas" /></div>
                                <div><label className={T.label}>Deskripsi Lengkap</label><textarea name="desc" value={product.desc} onChange={handleChange} className={T.input} rows="3" placeholder="Penjelasan produk" /></div>

                                {/* Images */}
                                <div>
                                    <label className={T.label}>Gambar (URL) <span className="text-slate-600">— tempel link atau klik unggah</span></label>
                                    {product.images.map((img, idx) => (
                                        <div key={idx} className="flex gap-2 mb-2 items-center">
                                            <div className="relative flex-1">
                                                <input value={img} onChange={(e) => handleArrayChange(idx, e.target.value, 'images')} className={`${T.input} pr-10`} placeholder="https://..." />
                                                <label className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer p-1.5 rounded-md hover:bg-[#223047] block" title="Unggah gambar">
                                                    {uploadingIndex === idx ? <Loader2 size={16} className="animate-spin text-[#3b82f6]" /> : <Upload size={16} className="text-slate-400" />}
                                                    <input type="file" className="hidden" accept="image/*" onChange={(e) => handleImageUpload(e, idx)} disabled={uploadingIndex !== null} />
                                                </label>
                                            </div>
                                            <button onClick={() => removeArrayItem(idx, 'images')} className="p-2 rounded-md text-red-400 hover:bg-red-500/10" title="Hapus"><Trash2 size={18} /></button>
                                        </div>
                                    ))}
                                    <button type="button" onClick={() => addArrayItem('images')} className={`${T.btnBase} ${T.ghost} mt-1 px-3 py-2 text-xs`}><Plus size={15} /> Tambah Gambar</button>
                                </div>

                                {/* Features */}
                                <div>
                                    <label className={T.label}>Fitur</label>
                                    {product.features.map((feat, idx) => (
                                        <div key={idx} className="flex gap-2 mb-2">
                                            <input value={feat} onChange={(e) => handleArrayChange(idx, e.target.value, 'features')} className={T.input} placeholder="Nama fitur" />
                                            <button onClick={() => removeArrayItem(idx, 'features')} className="p-2 rounded-md text-red-400 hover:bg-red-500/10" title="Hapus"><Trash2 size={18} /></button>
                                        </div>
                                    ))}
                                    <button type="button" onClick={() => addArrayItem('features')} className={`${T.btnBase} ${T.ghost} mt-1 px-3 py-2 text-xs`}><Plus size={15} /> Tambah Fitur</button>
                                </div>
                            </div>
                        </div>

                        {/* Preview & actions */}
                        <div className="space-y-6">
                            <div className={`${T.panel} p-6`}>
                                <div className="flex flex-wrap gap-2 justify-between items-center mb-5">
                                    <h2 className="text-base font-semibold text-white">Simpan Produk</h2>
                                    <div className="flex gap-2">
                                        <button onClick={handleSaveToDatabase} disabled={isSaving} className={`${T.btnBase} ${editingId ? T.warn : T.success}`}>
                                            {isSaving ? <Loader2 className="animate-spin" size={16} /> : (editingId ? <Edit size={16} /> : <Save size={16} />)}
                                            {isSaving ? 'Memproses...' : (editingId ? 'Perbarui Produk' : 'Simpan ke Katalog')}
                                        </button>
                                        <button onClick={copyToClipboard} className={`${T.btnBase} ${T.ghost}`} title="Salin kode (opsional, untuk backup)">
                                            {copied ? <Check size={16} /> : <Copy size={16} />}{copied ? 'Tersalin' : 'Salin Kode'}
                                        </button>
                                    </div>
                                </div>
                                <p className="text-xs text-slate-500 mb-3">Pratinjau kartu seperti tampil di katalog:</p>
                                <div className="max-w-sm"><ProductCard product={previewProduct} /></div>
                            </div>

                            <div className={`${T.panel} p-6`}>
                                <h2 className="text-sm font-semibold text-slate-300 mb-3">Kode Config (opsional, untuk arsip)</h2>
                                <pre className="bg-[#0a0e16] border border-[#1b2433] p-4 rounded-lg overflow-x-auto text-xs font-mono text-emerald-400 leading-relaxed">{generateCode()}</pre>
                                <p className="text-slate-500 text-xs mt-3">Penyimpanan utama lewat tombol <span className="text-slate-300 font-medium">Simpan ke Katalog</span>. Kode ini hanya cadangan manual.</p>
                            </div>
                        </div>
                    </div>
                ) : activeTab === 'manage' ? (
                    <div className="space-y-5">
                        <div className={`${T.panel} p-5 flex flex-wrap gap-4 justify-between items-center`}>
                            <div>
                                <h2 className="text-base font-semibold text-white">Kelola Produk</h2>
                                <p className="text-sm text-slate-400">Edit atau hapus produk yang sudah tayang.</p>
                            </div>
                            <div className="flex gap-2">
                                <button onClick={fetchManageProducts} className={`${T.btnBase} ${T.ghost} px-3 py-2 text-xs`}>
                                    {isLoadingManage ? <Loader2 className="animate-spin" size={15} /> : <RefreshCw size={15} />} Muat Ulang
                                </button>
                                <button onClick={handleExportJson} className={`${T.btnBase} ${T.ghost} px-3 py-2 text-xs`}><FileJson size={15} /> Export JSON</button>
                            </div>
                        </div>

                        <div className={`${T.panel} overflow-hidden`}>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="bg-[#0f1621] text-slate-400 text-xs uppercase tracking-wide">
                                        <tr>
                                            <th className="p-4 font-semibold">Gambar</th>
                                            <th className="p-4 font-semibold">Judul</th>
                                            <th className="p-4 font-semibold">Kategori</th>
                                            <th className="p-4 font-semibold">Harga</th>
                                            <th className="p-4 font-semibold text-center">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[#1b2433]">
                                        {manageProducts.length === 0 ? (
                                            <tr><td colSpan="5" className="p-10 text-center text-slate-500">Belum ada produk di katalog.</td></tr>
                                        ) : (
                                            manageProducts.map((prod) => (
                                                <tr key={prod.id} className="hover:bg-[#0f1621] transition-colors">
                                                    <td className="p-4"><img src={prod.image_url} alt="" className="w-12 h-12 object-cover rounded-lg bg-[#0e141f] border border-[#223047]" /></td>
                                                    <td className="p-4 font-medium text-slate-100">{prod.title}</td>
                                                    <td className="p-4 text-slate-400">{prod.category}</td>
                                                    <td className="p-4 text-emerald-400 font-medium">Rp {prod.price?.toLocaleString('id-ID')}</td>
                                                    <td className="p-4">
                                                        <div className="flex justify-center gap-2">
                                                            <button onClick={() => handleEditProduct(prod)} className={`${T.btnBase} ${T.ghost} px-3 py-1.5 text-xs`}><Edit size={14} /> Edit</button>
                                                            <button onClick={() => handleDeleteProduct(prod.id)} className={`${T.btnBase} ${T.danger} px-3 py-1.5 text-xs`}><Trash2 size={14} /> Hapus</button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                ) : activeTab === 'screenshot' ? (
                    <div className="flex flex-col lg:flex-row gap-6 items-start">
                        <div className="w-full lg:w-1/3 space-y-5">
                            <div className={`${T.panel} p-6`}>
                                <h2 className="text-base font-semibold text-white mb-4">URL Target</h2>
                                <form onSubmit={handleLoadUrl} className="space-y-4">
                                    <div><label className={T.label}>Alamat Website</label><input value={screenshotUrl} onChange={(e) => setScreenshotUrl(e.target.value)} className={T.input} placeholder="https://..." /></div>
                                    <button type="submit" className={`${T.btnBase} ${T.primary} w-full`}>Muat Website</button>
                                </form>
                            </div>

                            <div className={`${T.panel} p-6`}>
                                <h2 className="text-base font-semibold text-white mb-4">Perangkat</h2>
                                <div className="flex gap-2 mb-5">
                                    {['mobile', 'tablet', 'laptop'].map(d => (
                                        <button key={d} onClick={() => setDeviceType(d)} className={`${T.btnBase} px-3 py-2 text-xs capitalize ${deviceType === d ? T.primary : T.ghost}`}>{d}</button>
                                    ))}
                                </div>
                                <label className={T.label}>Zoom ({Math.round(zoomLevel * 100)}%)</label>
                                <input type="range" min="0.3" max="1.5" step="0.1" value={zoomLevel} onChange={(e) => setZoomLevel(parseFloat(e.target.value))} className="w-full h-2 bg-[#0e141f] rounded-lg appearance-none cursor-pointer accent-[#2563eb]" />
                            </div>

                            <div className={`${T.panel} p-6`}>
                                <h3 className="font-semibold text-slate-200 mb-2 text-sm">Cara pakai</h3>
                                <ol className="text-sm text-slate-400 space-y-1.5 list-decimal list-inside">
                                    <li>Masukkan URL lalu muat.</li>
                                    <li>Atur perangkat dan zoom.</li>
                                    <li>Tangkap layar dengan Snipping Tool (Win+Shift+S).</li>
                                </ol>
                            </div>
                        </div>

                        <div className="w-full lg:w-2/3 flex justify-center bg-[#0e141f] border border-[#223047] p-8 rounded-xl min-h-[950px] overflow-auto">
                            <div className="relative origin-top">
                                <DeviceFrame type={deviceType} scale={zoomLevel}>
                                    {iframeUrl ? (
                                        <iframe ref={iframeRef} src={iframeUrl} className="w-full h-full border-0" title="Preview" sandbox="allow-scripts allow-same-origin allow-forms" />
                                    ) : (
                                        <div className="flex items-center justify-center h-full text-gray-400 bg-gray-50">Masukkan URL untuk memuat</div>
                                    )}
                                </DeviceFrame>
                            </div>
                        </div>
                    </div>
                ) : activeTab === 'email' ? (
                    <div className="max-w-2xl mx-auto">
                        <div className={`${T.panel} p-8`}>
                            <h2 className="text-base font-semibold text-white mb-6 flex items-center gap-2.5"><Mail size={18} className="text-[#3b82f6]" /> Kirim Lisensi Produk</h2>
                            <div className="space-y-5">
                                <div><label className={T.label}>Email Pembeli</label><input type="email" name="buyerEmail" value={emailData.buyerEmail} onChange={(e) => setEmailData({ ...emailData, buyerEmail: e.target.value })} className={T.input} placeholder="pembeli@email.com" /></div>
                                <div>
                                    <label className={T.label}>Produk</label>
                                    <select name="productName" value={emailData.productName} onChange={(e) => {
                                        const selectedName = e.target.value;
                                        const selectedProduct = manageProducts.find(p => p.title === selectedName);
                                        setEmailData({ ...emailData, productName: selectedName, fileLink: selectedProduct ? (selectedProduct.zip_url || '') : '' });
                                    }} className={T.input}>
                                        <option value="">-- Pilih Produk --</option>
                                        {manageProducts.map(prod => (<option key={prod.id} value={prod.title}>{prod.title}</option>))}
                                    </select>
                                </div>
                                <div>
                                    <label className={T.label}>License Key</label>
                                    <div className="flex gap-2">
                                        <input name="licenseKey" value={emailData.licenseKey} readOnly className={`${T.input} font-mono text-[#3b82f6] flex-1`} placeholder="XXXX-XXXX-XXXX-XXXX" />
                                        <button onClick={handleGenerateKey} disabled={isGenerating || !emailData.buyerEmail} className={`${T.btnBase} ${T.primary} whitespace-nowrap`} title="Buat otomatis dari email">
                                            {isGenerating ? <Loader2 className="animate-spin" size={16} /> : 'Buat Key'}
                                        </button>
                                    </div>
                                </div>
                                <div><label className={T.label}>Link Unduh (ZIP)</label><input name="fileLink" value={emailData.fileLink} readOnly className={`${T.input} text-slate-400 cursor-not-allowed`} placeholder="Terisi otomatis dari data produk" /></div>
                                <div className="pt-2">
                                    <button onClick={async () => {
                                        if (!emailData.buyerEmail || !emailData.productName) return;

                                        // Simple validation for keys
                                        if (!import.meta.env.VITE_EMAILJS_SERVICE_ID || import.meta.env.VITE_EMAILJS_SERVICE_ID.includes('YOUR_')) {
                                            alert('⚠️ Please configure EmailJS keys in .env file first!');
                                            return;
                                        }

                                        setIsSending(true);
                                        try {
                                            // 1. Record Transaction first
                                            await handleRecordTransaction();

                                            // 2. Get Product Details
                                            const selectedProduct = manageProducts.find(p => p.title === emailData.productName);
                                            const price = selectedProduct ? parseFloat(selectedProduct.price) : 0;
                                            const serviceFee = 2000;
                                            const total = price + serviceFee;

                                            const formattedPrice = new Intl.NumberFormat('id-ID').format(price);
                                            const formattedTotal = new Intl.NumberFormat('id-ID').format(total);

                                            const imageUrl = selectedProduct ? (selectedProduct.image_url || selectedProduct.img) : 'https://placehold.co/100';

                                            // 2. Prepare Template Params
                                            const templateParams = {
                                                buyer_email: emailData.buyerEmail,
                                                order_id: `ORD-${Date.now().toString().slice(-6)}`,
                                                product_name: emailData.productName,
                                                product_image: imageUrl,
                                                product_price: formattedPrice,
                                                service_fee: '2.000',
                                                total_price: formattedTotal,
                                                license_key: emailData.licenseKey,
                                                download_link: emailData.fileLink || 'Link not provided',
                                                site_link: window.location.origin
                                            };

                                            // 3. Send Email
                                            await emailjs.send(
                                                import.meta.env.VITE_EMAILJS_SERVICE_ID,
                                                import.meta.env.VITE_EMAILJS_TEMPLATE_ID,
                                                templateParams,
                                                import.meta.env.VITE_EMAILJS_PUBLIC_KEY
                                            );

                                            alert('✅ Email sent successfully!');
                                        } catch (error) {
                                            console.error('Email sending failed:', error);
                                            alert('❌ Failed to send email: ' + (error.text || error.message));
                                        } finally {
                                            setIsSending(false);
                                        }
                                    }} className={`${T.btnBase} ${T.primary} w-full py-3.5 text-base`} disabled={isSending || !emailData.buyerEmail || !emailData.productName}>
                                        {isSending ? <Loader2 className="animate-spin" size={18} /> : <Send size={18} />}
                                        {isSending ? 'Mengirim...' : 'Kirim Email'}
                                    </button>
                                    <p className="text-center text-xs text-slate-500 mt-2.5">Pastikan kredensial EmailJS sudah diisi di file .env.</p>
                                </div>
                            </div>
                        </div>
                    </div>
                ) : activeTab === 'order-chat' ? (
                    <div className="max-w-2xl mx-auto">
                        <div className={`${T.panel} p-8`}>
                            <h2 className="text-base font-semibold text-white mb-6 flex items-center gap-2.5"><MessageSquare size={18} className="text-[#3b82f6]" /> Chat Status Pesanan</h2>
                            <div className="space-y-5">
                                <div><label className={T.label}>No. Pesanan</label><input value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} className={T.input} placeholder="mis. 251230PUVFNH59" /></div>
                                <div>
                                    <label className={T.label}>Pesan yang dibuat</label>
                                    <textarea className={`${T.input} font-mono h-32 resize-none`} readOnly value={orderNumber ? `Halo Admin, mohon bantuannya untuk merubah status pesanan berikut menjadi Terkirim karena produk digital sudah dikirim via email/chat.\n\nNo. Pesanan: ${orderNumber}\n\nTerima kasih.` : 'Masukkan nomor pesanan untuk membuat pesan...'} />
                                </div>
                                <button onClick={() => {
                                    const text = `Halo Admin, mohon bantuannya untuk merubah status pesanan berikut menjadi Terkirim karena produk digital sudah dikirim via email/chat.\n\nNo. Pesanan: ${orderNumber}\n\nTerima kasih.`;
                                    navigator.clipboard.writeText(text);
                                    setCopied(true);
                                    setTimeout(() => setCopied(false), 2000);
                                }} className={`${T.btnBase} ${T.primary} w-full py-3.5 text-base`} disabled={!orderNumber}>
                                    {copied ? <Check size={18} /> : <Copy size={18} />} {copied ? 'Tersalin!' : 'Salin Pesan'}
                                </button>
                            </div>
                        </div>
                    </div>
                ) : activeTab === 'transactions' ? (
                    <div className="max-w-6xl mx-auto space-y-5">
                        <div className={`${T.panel} p-6 flex items-center gap-4`}>
                            <div className="w-12 h-12 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 font-bold">Rp</div>
                            <div>
                                <p className="text-sm text-slate-400">Total Pendapatan</p>
                                <h2 className="text-2xl font-bold text-white">Rp {totalRevenue.toLocaleString('id-ID')}</h2>
                            </div>
                        </div>
                        <div className={`${T.panel} overflow-hidden`}>
                            <div className="p-5 border-b border-[#1b2433] flex justify-between items-center">
                                <h2 className="text-base font-semibold text-white">Riwayat Transaksi</h2>
                                <button onClick={fetchTransactions} disabled={isLoadingTransactions} className={`${T.btnBase} ${T.ghost} px-3 py-2 text-xs`}>{isLoadingTransactions ? <Loader2 className="animate-spin" size={15} /> : <RefreshCw size={15} />} Muat Ulang</button>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="bg-[#0f1621] text-slate-400 text-xs uppercase tracking-wide">
                                        <tr>
                                            <th className="p-4 font-semibold">Tanggal</th><th className="p-4 font-semibold">Produk</th><th className="p-4 font-semibold">Email Pembeli</th><th className="p-4 font-semibold">License Key</th><th className="p-4 font-semibold text-right">Harga</th><th className="p-4 font-semibold text-center">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[#1b2433]">
                                        {isLoadingTransactions ? (
                                            <tr><td colSpan="6" className="p-10 text-center text-slate-500">Memuat data...</td></tr>
                                        ) : transactions.length === 0 ? (
                                            <tr><td colSpan="6" className="p-10 text-center text-slate-500">Belum ada transaksi.</td></tr>
                                        ) : (
                                            transactions.map((tx) => (
                                                <tr key={tx.id} className="hover:bg-[#0f1621] transition-colors">
                                                    <td className="p-4 whitespace-nowrap text-slate-400">{new Date(tx.created_at).toLocaleString('id-ID')}</td>
                                                    <td className="p-4 font-medium text-slate-100">{tx.product_name}</td>
                                                    <td className="p-4 text-slate-400">{tx.buyer_email}</td>
                                                    <td className="p-4 font-mono text-xs text-slate-300 select-all">{tx.license_key}</td>
                                                    <td className="p-4 text-right font-medium text-emerald-400">Rp {parseFloat(tx.price).toLocaleString('id-ID')}</td>
                                                    <td className="p-4">
                                                        <div className="flex justify-center gap-2">
                                                            <button onClick={() => handleCopyKey(tx.license_key)} title="Salin Key" className={`${T.btnBase} ${T.ghost} px-3 py-1.5 text-xs`}><Copy size={14} /> Salin</button>
                                                            <button onClick={() => handleDeleteTransaction(tx.id)} title="Hapus" className={`${T.btnBase} ${T.danger} px-3 py-1.5 text-xs`}><Trash2 size={14} /> Hapus</button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                ) : null}
            </div>
        </div>
    );
};

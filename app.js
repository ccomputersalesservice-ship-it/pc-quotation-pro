/* C COMPUTER - PC QUOTATION PRO
   Module 1: Login / Users     Module 2: Product Master */

const CATEGORIES = ['Processor','Motherboard','RAM','SSD','HDD','Graphics Card','Cabinet','SMPS','Monitor','Accessories'];
const CAT_ICON = {Processor:'🧠',Motherboard:'🔌',RAM:'💾','SSD':'⚡',HDD:'🗄️','Graphics Card':'🎮',Cabinet:'🖥️',SMPS:'🔋',Monitor:'📺',Accessories:'🖱️'};
const LOW_STOCK = 5;

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const inr = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', {maximumFractionDigits: 2});
const isOwner = () => me && me.role === 'owner';
const isDesktop = () => window.matchMedia('(min-width:1201px)').matches;

let sb = null, me = null;
let products = [], costs = {};
let filterCat = 'All', filterStatus = 'active', searchText = '', selId = null;
let useLogoImg = false;

/* ---------- LOGO (C COMPUTER) ----------
   Tamaro asli logo vapravo hoy to fakt 'img/logo.png' naam thi folder ma mukvo. */
function logoHTML(size) {
  const px = size === 'lg' ? 84 : size === 'sm' ? 36 : 46;
  const mark = useLogoImg
    ? `<img class="mark" src="img/logo.png" width="${px}" height="${px}" alt="C COMPUTER" style="object-fit:contain">`
    : `<svg class="mark" width="${px}" height="${px}" viewBox="0 0 64 64" fill="none" stroke-linecap="round">
        <defs><linearGradient id="lg${size}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5ff0ff"/><stop offset="1" stop-color="#1b8cff"/></linearGradient></defs>
        <path d="M50 11 A27 27 0 1 0 50 53" stroke="url(#lg${size})" stroke-width="3"/>
        <path d="M46 18 A19 19 0 1 0 46 46" stroke="url(#lg${size})" stroke-width="8"/>
        <path d="M39 25 A11 11 0 1 0 39 39" stroke="url(#lg${size})" stroke-width="5"/>
      </svg>`;
  return `<div class="logo ${size}">${mark}<div class="lt"><b>C COMPUTER</b><small>— The Computer House —</small></div></div>`;
}
async function drawLogos() {
  try {
    const r = await fetch('img/logo.png', { method: 'HEAD' });
    useLogoImg = r.ok && (r.headers.get('content-type') || '').startsWith('image');
  } catch (e) { useLogoImg = false; }
  document.querySelectorAll('[data-logo]').forEach(el => el.innerHTML = logoHTML(el.dataset.logo));
}

/* ---------- helpers ---------- */
function toast(msg, isErr) {
  const t = $('toast');
  t.textContent = msg; t.className = 'toast show' + (isErr ? ' err' : '');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.className = 'toast', 3200);
}
function show(id) { ['loading','loginScreen','appScreen'].forEach(x => $(x).classList.toggle('hidden', x !== id)); }
function openModal(html) { $('modal').innerHTML = html; $('modalBg').classList.remove('hidden'); }
function closeModal() { $('modalBg').classList.add('hidden'); $('modal').innerHTML = ''; }

/* ---------- START ---------- */
async function boot() {
  await drawLogos();
  const c = window.CONFIG || {};
  if (!c.SUPABASE_URL || c.SUPABASE_URL.includes('PASTE_') || !c.SUPABASE_ANON_KEY || c.SUPABASE_ANON_KEY.includes('PASTE_')) {
    show('loginScreen');
    $('loginMsg').textContent = 'js/config.js ma Supabase URL ane Key haju paste nathi kari.';
    $('loginBtn').disabled = true; return;
  }
  sb = window.supabase.createClient(c.SUPABASE_URL, c.SUPABASE_ANON_KEY);
  const { data } = await sb.auth.getSession();
  if (data.session) await enterApp(); else show('loginScreen');
}

/* ---------- MODULE 1 : LOGIN ---------- */
$('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = $('loginBtn'), msg = $('loginMsg');
  msg.textContent = ''; btn.disabled = true; btn.textContent = 'Please wait...';
  const uname = $('loginEmail').value.trim().toLowerCase();
  const loginId = uname.includes('@') ? uname : uname + '@ccomputer.app';   // Username thi login: andar thi email banavi daiye
  const { error } = await sb.auth.signInWithPassword({ email: loginId, password: $('loginPass').value });
  btn.disabled = false; btn.textContent = 'LOGIN';
  if (error) { msg.textContent = 'Username athva password khotu che.'; return; }
  await enterApp();
});

async function logout() {
  await sb.auth.signOut();
  me = null; products = []; costs = {}; selId = null;
  $('loginPass').value = ''; show('loginScreen');
}
$('logoutBtn').onclick = logout;

async function enterApp() {
  show('loading');
  const { data: { user } } = await sb.auth.getUser();
  const { data: prof, error } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
  if (error || !prof) { await sb.auth.signOut(); show('loginScreen'); $('loginMsg').textContent = 'Aa user no profile malyo nahi. Owner ne puchho.'; return; }
  if (!prof.is_active) { await sb.auth.signOut(); show('loginScreen'); $('loginMsg').textContent = 'Aa user band (disable) karel che. Owner ne puchho.'; return; }
  me = prof;
  const nm = me.full_name || me.email || 'User';
  $('userName').textContent = nm;
  $('userRole').textContent = isOwner() ? 'Owner / Admin' : 'Staff';
  $('avatar').textContent = nm.trim().charAt(0).toUpperCase();
  buildNav(); show('appScreen');
  await loadProducts();
  go('home');
}

/* ---------- NAVIGATION (fakt je module banya che te j batavya) ---------- */
function buildNav() {
  const items = [['home','🏠','Dashboard'], ['products','📦','Products']];
  if (isOwner()) items.push(['users','👥','Users']);
  const html = items.map(([k, ic, nm]) => `<div class="nav-item" data-page="${k}"><span class="ic">${ic}</span><span>${nm}</span></div>`).join('');
  $('navList').innerHTML = html; $('bottomNav').innerHTML = html;
  document.querySelectorAll('.nav-item').forEach(el => el.onclick = () => go(el.dataset.page));
}
function go(page) {
  document.querySelectorAll('.nav-item').forEach(el => el.classList.toggle('active', el.dataset.page === page));
  const t = {home:['Dashboard','Custom PC Configuration & Quotation System'], products:['PC Quotation Pro','Product Master'], users:['PC Quotation Pro','Users & Permissions']}[page];
  $('pageTitle').textContent = t[0]; $('pageSub').textContent = t[1];
  if (page === 'home') renderHome();
  if (page === 'products') renderProducts();
  if (page === 'users') renderUsers();
  window.scrollTo(0, 0);
}
$('globalSearch').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  searchText = e.target.value; filterCat = 'All'; go('products');
});

/* ---------- STATS ---------- */
function stats() {
  const act = products.filter(p => p.is_active);
  return {
    total: products.length, active: act.length,
    low: products.filter(p => p.stock > 0 && p.stock <= LOW_STOCK).length,
    out: products.filter(p => p.stock <= 0).length,
    value: products.reduce((s, p) => s + p.selling_price * Math.max(p.stock, 0), 0),
    costValue: products.reduce((s, p) => s + (costs[p.id] || 0) * Math.max(p.stock, 0), 0)
  };
}
function statCards(s) {
  return `<div class="stats">
    <div class="stat blue"><div class="si">📦</div><div><span>Total Products</span><b>${s.total}</b></div></div>
    <div class="stat green"><div class="si">✅</div><div><span>Active Products</span><b>${s.active}</b></div></div>
    <div class="stat amber"><div class="si">⚠️</div><div><span>Low Stock (≤ ${LOW_STOCK})</span><b>${s.low}</b></div></div>
    <div class="stat red"><div class="si">⛔</div><div><span>Out of Stock</span><b>${s.out}</b></div></div>
    <div class="stat val"><div class="si">🏷️</div><div><span>Total Value (Selling)</span><b>${inr(s.value)}</b></div></div>
  </div>`;
}

/* ---------- HOME ---------- */
function renderHome() {
  const s = stats();
  const owner = isOwner() ? `
    <div class="card owner-box" style="margin-top:14px"><h4>👑 Owner / Admin Analytics</h4><small>Purchase Price &amp; Profit (fakt Owner)</small>
      <div class="four" style="grid-template-columns:repeat(3,1fr)">
        <div><span>Stock Purchase Value</span><b>${inr(s.costValue)}</b></div>
        <div><span>Stock Selling Value</span><b>${inr(s.value)}</b></div>
        <div><span>Possible Profit</span><b class="g">${inr(s.value - s.costValue)}</b></div>
      </div></div>` : '';
  $('main').innerHTML = `
    <div class="page-head"><div><h2>Namaste, ${esc(me.full_name || 'User')} 👋</h2><p>Aaj nu product ane stock nu summary</p></div></div>
    ${statCards(s)}${owner}
    <div class="card" style="margin-top:14px"><b>Aagal na modules</b>
      <p style="color:var(--mute);margin:6px 0 0">Saved Configurations, Smart Search, Quotation, PDF ane Quotation Dashboard aapde ek ek karine umerisu. Banta j aa menu ma dekhashe.</p></div>`;
}

/* ---------- MODULE 2 : PRODUCT MASTER ---------- */
async function loadProducts() {
  const { data, error } = await sb.from('products').select('*').order('category').order('name');
  if (error) { toast('Products load na thaya: ' + error.message, true); return; }
  products = data || []; costs = {};
  if (isOwner()) {
    const r = await sb.from('product_costs').select('*');   // database fakt Owner ne j aape che
    if (r.error) toast('Purchase price load na thayo: ' + r.error.message, true);
    (r.data || []).forEach(c => costs[c.product_id] = Number(c.purchase_price));
  }
}

function filtered() {
  const q = searchText.trim().toLowerCase();
  return products.filter(p =>
    (filterCat === 'All' || p.category === filterCat) &&
    (filterStatus === 'all' || (filterStatus === 'active') === p.is_active) &&
    (!q || [p.name, p.brand, p.model, p.category, p.specifications].join(' ').toLowerCase().includes(q)));
}

function renderProducts() {
  $('main').innerHTML = `
    <div class="page-head">
      <div><h2>📦 Product Master</h2><p>PC components, pricing, stock ane warranty manage karo</p></div>
      ${isOwner() ? '<button class="btn primary" id="addProd">＋ Add Product</button>' : ''}
    </div>
    ${statCards(stats())}
    <div class="filters">
      <select id="fCatSel"><option value="All">All Categories</option>${CATEGORIES.map(c => `<option ${c === filterCat ? 'selected' : ''}>${c}</option>`).join('')}</select>
      <select id="fStatSel">
        <option value="active" ${filterStatus==='active'?'selected':''}>Status: Active</option>
        <option value="inactive" ${filterStatus==='inactive'?'selected':''}>Status: Hidden</option>
        <option value="all" ${filterStatus==='all'?'selected':''}>Status: All</option></select>
      <input id="prodSearch" placeholder="🔍 Search: naam, brand, model..." value="${esc(searchText)}">
    </div>
    <div class="pgrid"><div id="listArea"></div><div class="side-panels" id="sidePanels"></div></div>`;
  $('fCatSel').onchange = (e) => { filterCat = e.target.value; drawList(); };
  $('fStatSel').onchange = (e) => { filterStatus = e.target.value; drawList(); };
  $('prodSearch').oninput = (e) => { searchText = e.target.value; drawList(); };
  if (isOwner()) $('addProd').onclick = () => openProductForm(null);
  drawList();
}

function stockTag(p) {
  const c = p.stock <= 0 ? 'out' : p.stock <= LOW_STOCK ? 'low' : 'ok';
  return `<span class="stk ${c}">${p.stock}</span>`;
}
function thumb(p) { return `<div class="thumb">${p.image_url ? `<img src="${esc(p.image_url)}" alt="" loading="lazy">` : (CAT_ICON[p.category] || '📦')}</div>`; }

function drawList() {
  const list = filtered();
  if (!list.length) { $('listArea').innerHTML = '<div class="card empty">Koi product malyu nahi.</div>'; $('sidePanels').innerHTML = ''; return; }
  if (!list.find(p => p.id === selId)) selId = list[0].id;

  const rows = list.map((p, i) => `
    <tr class="prow ${p.id === selId ? 'sel' : ''}" data-id="${p.id}">
      <td>${i + 1}</td>
      <td><span class="cat-pill">${esc(p.category)}</span></td>
      <td><div class="pt">${thumb(p)}<div><b>${esc(p.name)}</b><small>${esc([p.brand, p.model].filter(Boolean).join(' | '))}</small></div></div></td>
      <td class="price">${inr(p.selling_price)}</td>
      <td>${stockTag(p)}</td>
      <td>${p.gst_percent}%</td>
      <td>${esc(p.warranty || '-')}</td>
      <td><span class="st ${p.is_active ? 'on' : 'off'}">${p.is_active ? 'Active' : 'Hidden'}</span></td>
      ${isOwner() ? `<td><button class="icbtn" data-edit="${p.id}" title="Edit">✏️</button></td>` : ''}
    </tr>`).join('');
  const cards = list.map(p => `
    <div class="mcard" data-id="${p.id}">${thumb(p)}
      <div class="mi"><span class="cat-pill">${esc(p.category)}${p.is_active ? '' : ' · Hidden'}</span>
        <div class="nm" style="margin-top:4px">${esc(p.name)}</div>
        <div class="r"><span class="price">${inr(p.selling_price)}</span>${stockTag(p)}</div>
        <div class="r"><span>GST ${p.gst_percent}% · ${esc(p.warranty || '')}</span></div>
        ${isOwner() ? `<div class="r own"><span>Purchase ${inr(costs[p.id] || 0)}</span><span>Profit ${inr(p.selling_price - (costs[p.id] || 0))}</span></div>` : ''}
      </div></div>`).join('');

  $('listArea').innerHTML = `
    <div class="tablewrap"><table>
      <tr><th>#</th><th>Category</th><th>Product (Brand / Model)</th><th>Selling Price</th><th>Stock</th><th>GST</th><th>Warranty</th><th>Status</th>${isOwner() ? '<th>Edit</th>' : ''}</tr>
      ${rows}</table></div>
    <div class="mlist">${cards}</div>
    <p style="color:var(--mute);font-size:12px">Showing ${list.length} of ${products.length} products</p>`;

  document.querySelectorAll('tr.prow').forEach(tr => tr.onclick = () => { selId = tr.dataset.id; drawList(); });
  document.querySelectorAll('[data-edit]').forEach(b => b.onclick = (e) => { e.stopPropagation(); openProductForm(products.find(x => x.id === b.dataset.edit)); });
  document.querySelectorAll('.mcard').forEach(el => el.onclick = () => {
    const p = products.find(x => x.id === el.dataset.id);
    isOwner() ? openProductForm(p) : openProductView(p);
  });
  drawSide(products.find(p => p.id === selId));
}

function drawSide(p) {
  if (!p) { $('sidePanels').innerHTML = ''; return; }
  let owner = '';
  if (isOwner()) {
    const cost = costs[p.id] || 0, profit = p.selling_price - cost;
    const margin = p.selling_price > 0 ? (profit / p.selling_price * 100) : 0;
    owner = `<div class="card owner-box"><h4>👑 Owner / Admin Analytics</h4><small>🔒 Purchase Price &amp; Profit (Owner Only)</small>
      <div class="four"><div><span>Purchase</span><b>${inr(cost)}</b></div><div><span>Selling</span><b>${inr(p.selling_price)}</b></div>
      <div><span>Profit</span><b class="g">${inr(profit)}</b></div><div><span>Margin</span><b class="g">${margin.toFixed(1)}%</b></div></div></div>`;
  }
  $('sidePanels').innerHTML = owner + `
    <div class="card"><b>Product Preview</b>
      <div class="prev-img">${p.image_url ? `<img src="${esc(p.image_url)}" alt="">` : (CAT_ICON[p.category] || '📦')}</div>
      <h3 style="font-size:17px">${esc(p.name)}</h3><div style="color:var(--neon);margin-bottom:8px">${esc(p.category)}</div>
      <div class="kv"><span>Brand</span><b>${esc(p.brand || '-')}</b><span>Model</span><b>${esc(p.model || '-')}</b>
        <span>Selling</span><b class="price">${inr(p.selling_price)}</b><span>GST</span><b>${p.gst_percent}%</b>
        <span>Stock</span><b>${p.stock}</b><span>Warranty</span><b>${esc(p.warranty || '-')}</b></div>
      <p style="white-space:pre-wrap;color:var(--mute);font-size:13px">${esc(p.specifications || '')}</p></div>`;
}

/* Staff mate: fakt jovanu (selling price j) */
function openProductView(p) {
  openModal(`
    <h3>${esc(p.name)}</h3>
    <div style="color:var(--mute)">${esc(p.category)} ${p.brand ? '· ' + esc(p.brand) : ''} ${p.model ? '· ' + esc(p.model) : ''}</div>
    ${p.image_url ? `<img class="preview" src="${esc(p.image_url)}" alt="">` : ''}
    <p><span class="price" style="font-size:24px">${inr(p.selling_price)}</span> &nbsp; GST ${p.gst_percent}%</p>
    <p>Stock: <b>${p.stock}</b> &nbsp; Warranty: <b>${esc(p.warranty || '-')}</b></p>
    <p style="white-space:pre-wrap;color:var(--mute)">${esc(p.specifications || '')}</p>
    <div class="actions"><button class="btn" id="mClose">Close</button></div>`);
  $('mClose').onclick = closeModal;
}

/* Owner mate: add / edit */
function openProductForm(p) {
  const isNew = !p;
  p = p || { category: filterCat !== 'All' ? filterCat : 'Processor', name:'', brand:'', model:'', specifications:'',
             selling_price:'', gst_percent:18, stock:0, warranty:'', image_url:'', is_active:true };
  const cost = isNew ? '' : (costs[p.id] ?? 0);
  openModal(`
    <h3>${isNew ? 'Navu Product' : 'Product Edit'}</h3>
    <label>Category</label>
    <select id="fCat">${CATEGORIES.map(c => `<option ${c === p.category ? 'selected' : ''}>${c}</option>`).join('')}</select>
    <label>Product Naam *</label><input id="fName" value="${esc(p.name)}" placeholder="jem ke: Intel Core i5-12400F">
    <div class="two"><div><label>Brand</label><input id="fBrand" value="${esc(p.brand)}"></div>
      <div><label>Model</label><input id="fModel" value="${esc(p.model)}"></div></div>
    <div class="two"><div><label>Purchase Price (fakt Owner)</label><input id="fCost" type="number" inputmode="decimal" min="0" value="${cost}"></div>
      <div><label>Selling Price *</label><input id="fSell" type="number" inputmode="decimal" min="0" value="${p.selling_price}"></div></div>
    <div class="two"><div><label>GST %</label><input id="fGst" type="number" inputmode="decimal" min="0" max="100" value="${p.gst_percent}"></div>
      <div><label>Stock (nang)</label><input id="fStock" type="number" inputmode="numeric" value="${p.stock}"></div></div>
    <label>Warranty</label><input id="fWar" value="${esc(p.warranty)}" placeholder="jem ke: 3 Years">
    <label>Specifications</label><textarea id="fSpec" placeholder="6 Core, 12 Thread, 4.4GHz...">${esc(p.specifications)}</textarea>
    <label>Product Photo</label>
    <input id="fImg" type="file" accept="image/*">
    <img id="fPrev" class="preview ${p.image_url ? '' : 'hidden'}" src="${esc(p.image_url)}" alt="">
    <label style="display:flex;gap:8px;align-items:center"><input id="fActive" type="checkbox" style="width:auto" ${p.is_active ? 'checked' : ''}> Quotation ma batavo (Active)</label>
    <div id="fMsg" class="msg"></div>
    <div class="actions"><button class="btn primary" id="fSave">Save</button><button class="btn" id="fCancel">Cancel</button>
      ${isNew ? '' : '<button class="btn danger" id="fDel">Delete</button>'}</div>`);
  $('fCancel').onclick = closeModal;
  $('fImg').onchange = (e) => { const f = e.target.files[0]; if (f) { $('fPrev').src = URL.createObjectURL(f); $('fPrev').classList.remove('hidden'); } };
  if (!isNew) $('fDel').onclick = async () => {
    if (!confirm('Sachu delete karvu? Aa product kayam mate jashe.')) return;
    const { error } = await sb.from('products').delete().eq('id', p.id);
    if (error) { toast('Delete na thayu: ' + error.message, true); return; }
    toast('Delete thayu'); closeModal(); await loadProducts(); renderProducts();
  };
  $('fSave').onclick = () => saveProduct(p, isNew);
}

async function saveProduct(p, isNew) {
  const msg = $('fMsg'), btn = $('fSave'); msg.textContent = '';
  const name = $('fName').value.trim();
  const sell = parseFloat($('fSell').value), cost = parseFloat($('fCost').value || '0');
  const gst = parseFloat($('fGst').value || '0'), stock = parseInt($('fStock').value || '0', 10);
  if (!name) { msg.textContent = 'Product naam lakho.'; return; }
  if (isNaN(sell) || sell < 0) { msg.textContent = 'Selling price barabar lakho.'; return; }
  if (isNaN(cost) || cost < 0) { msg.textContent = 'Purchase price barabar lakho.'; return; }
  if (isNaN(gst) || gst < 0 || gst > 100) { msg.textContent = 'GST 0 thi 100 vacche hovu joiye.'; return; }
  btn.disabled = true; btn.textContent = 'Saving...';
  try {
    let image_url = p.image_url || '';
    const file = $('fImg').files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) throw new Error('Photo 5MB thi nani rakho.');
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
      const path = `${crypto.randomUUID()}.${ext || 'jpg'}`;
      const up = await sb.storage.from('product-images').upload(path, file, { contentType: file.type });
      if (up.error) throw up.error;
      image_url = sb.storage.from('product-images').getPublicUrl(path).data.publicUrl;
    }
    const row = { category: $('fCat').value, name, brand: $('fBrand').value.trim(), model: $('fModel').value.trim(),
      specifications: $('fSpec').value.trim(), selling_price: sell, gst_percent: gst, stock,
      warranty: $('fWar').value.trim(), image_url, is_active: $('fActive').checked };
    let id = p.id;
    if (isNew) {
      row.created_by = me.id;
      const r = await sb.from('products').insert(row).select().single();
      if (r.error) throw r.error; id = r.data.id;
    } else {
      const r = await sb.from('products').update(row).eq('id', id);
      if (r.error) throw r.error;
    }
    const c = await sb.from('product_costs').upsert({ product_id: id, purchase_price: cost });
    if (c.error) throw c.error;
    selId = id; toast('Save thayu ✔'); closeModal(); await loadProducts(); renderProducts();
  } catch (err) {
    msg.textContent = 'Save na thayu: ' + (err.message || err);
    btn.disabled = false; btn.textContent = 'Save';
  }
}

/* ---------- USERS (fakt Owner) ---------- */
async function renderUsers() {
  $('main').innerHTML = '<div class="page-head"><div><h2>👥 Users &amp; Permissions</h2><p>Owner ane Staff ni access</p></div></div><div id="usersBox" class="card">Loading...</div>';
  const { data, error } = await sb.from('profiles').select('*').order('created_at');
  if (error) { $('usersBox').textContent = 'Load na thayu: ' + error.message; return; }
  $('usersBox').innerHTML = `
    <div class="tablewrap" style="border:0"><table>
      <tr><th>Naam</th><th>Username</th><th>Role</th><th>Status</th><th></th></tr>
      ${data.map(u => `<tr>
        <td><input class="un" data-id="${u.id}" value="${esc(u.full_name)}" style="min-width:130px"></td>
        <td>${esc((u.email || '').replace('@ccomputer.app',''))}</td>
        <td>${u.id === me.id ? 'Owner (tame)' : `<select class="ur" data-id="${u.id}"><option value="staff" ${u.role==='staff'?'selected':''}>Staff</option><option value="owner" ${u.role==='owner'?'selected':''}>Owner</option></select>`}</td>
        <td>${u.id === me.id ? 'Active' : `<select class="ua" data-id="${u.id}"><option value="1" ${u.is_active?'selected':''}>Active</option><option value="0" ${!u.is_active?'selected':''}>Band</option></select>`}</td>
        <td><button class="btn sm primary us" data-id="${u.id}">Save</button></td></tr>`).join('')}
    </table></div>
    <p class="note">Navo staff user banavava: Supabase &gt; Authentication &gt; Users &gt; Add user. Email ma <b>username@ccomputer.app</b> lakho (jem ke staff1@ccomputer.app). Staff login ma fakt <b>staff1</b> lakhse.</p>`;
  document.querySelectorAll('.us').forEach(b => b.onclick = async () => {
    const id = b.dataset.id;
    const upd = { full_name: document.querySelector(`.un[data-id="${id}"]`).value.trim() };
    const r = document.querySelector(`.ur[data-id="${id}"]`), a = document.querySelector(`.ua[data-id="${id}"]`);
    if (r) upd.role = r.value; if (a) upd.is_active = a.value === '1';
    const { error } = await sb.from('profiles').update(upd).eq('id', id);
    if (error) toast('Save na thayu: ' + error.message, true); else toast('Save thayu ✔');
  });
}

$('modalBg').addEventListener('mousedown', (e) => { if (e.target === $('modalBg')) closeModal(); });
boot();

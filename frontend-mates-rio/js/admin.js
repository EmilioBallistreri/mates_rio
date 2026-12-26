/**
 * MATES RÍO - PANEL DE ADMINISTRACIÓN (ADMIN ENGINE)
 * Seguridad, Control de Stock, Métricas de Ventas y Gestión de Pedidos
 */

// ==========================================================================
// 1. CONFIG & CREDENTIALS
// ==========================================================================
const ADMIN_CREDENTIALS = [];

// Current Admin Session State
let currentAdminUser = null;
let currentActiveSection = 'dashboard';

// Currency Formatter (safe check)
if (typeof formatARS !== 'function') {
  window.formatARS = function(amount) {
    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      maximumFractionDigits: 0
    }).format(amount).replace('ARS', '$');
  };
}

// HTML escape helper (anti-XSS)
if (typeof escapeHtml !== 'function') {
  window.escapeHtml = function(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };
}

function escapeJsAttr(val) {
  return escapeHtml(String(val == null ? '' : val).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, ' '));
}

// Accent-insensitive normalization helper
if (typeof cleanStr !== 'function') {
  window.cleanStr = function(s) {
    return (s || '')
      .toString()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();
  };
}

// ==========================================================================
// 2. INITIALIZATION & SECURITY CHECK
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
  initLiveClock();
  window._isInitialSeeding = true;
  try {
    initInventoryDB();
    initOrdersDB();
    initUsersDB();
    if (typeof initWholesaleOrders === 'function') {
      initWholesaleOrders();
    }
  } finally {
    window._isInitialSeeding = false;
  }
  initDragAndDropZones();
  onCategorySelectChange('new');
  initAdminThemeMode();
  checkAdminSession();
});

// Check if an admin session already exists (valida SIEMPRE el token firmado contra GET /api/admin-auth)
async function checkAdminSession() {
  const token = sessionStorage.getItem('mates_rio_admin_token') || localStorage.getItem('mates_rio_admin_token') || '';
  const isEmbedded = !!document.getElementById('admin-embedded-view');

  const clearInvalidAdminSession = () => {
    try {
      sessionStorage.removeItem('mates_rio_admin_token');
      localStorage.removeItem('mates_rio_admin_token');
      sessionStorage.removeItem('mates_rio_admin_session');
      localStorage.removeItem('mates_rio_admin_session');
    } catch (e) {}
    if (!isEmbedded) {
      showSecurityGate();
    }
  };

  if (!token) {
    clearInvalidAdminSession();
    if (window.location.hash === '#admin') {
      openAdminEmbeddedView();
    }
    return;
  }

  try {
    const res = await fetch('/api/admin-auth', {
      method: 'GET',
      cache: 'no-store',
      headers: { Authorization: `Bearer ${token}` }
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json && json.success && json.authenticated && json.user) {
      try {
        sessionStorage.setItem('mates_rio_admin_session', JSON.stringify(json.user));
        localStorage.setItem('mates_rio_admin_session', JSON.stringify(json.user));
      } catch (e) {}
      loginAdminSuccess(json.user, false);
      if (window.MatesRioCloudSync && typeof window.MatesRioCloudSync.pull === 'function') {
        window.MatesRioCloudSync.pull();
      }
      return;
    }
    clearInvalidAdminSession();
  } catch (e) {
    // Error de red: no conceder acceso sin verificación real del servidor
    clearInvalidAdminSession();
  }

  if (window.location.hash === '#admin') {
    openAdminEmbeddedView();
  }
}

function showSecurityGate() {
  const gate = document.getElementById('admin-gate-screen');
  const app = document.getElementById('admin-app-wrapper');
  if (gate) gate.style.display = 'flex';
  if (app) app.style.display = 'none';
}

function hideSecurityGate() {
  const gate = document.getElementById('admin-gate-screen');
  const app = document.getElementById('admin-app-wrapper');
  if (gate) gate.style.display = 'none';
  if (app) app.style.display = 'flex';
}

// Open Hidden Embedded Admin View inside index.html
function openAdminEmbeddedView() {
  const embedded = document.getElementById('admin-embedded-view');
  if (!embedded) {
    window.location.href = 'admin.html';
    return;
  }

  embedded.classList.add('active');
  document.body.style.overflow = 'hidden';

  const session = sessionStorage.getItem('mates_rio_admin_session') || localStorage.getItem('mates_rio_admin_session');
  if (session) {
    try {
      const user = JSON.parse(session);
      if (user && (user.role === 'admin' || user.role === 'Super Administrador' || user.role === 'Taller & Depósito')) {
        loginAdminSuccess(user, false);
        return;
      }
    } catch (e) {}
  }

  showSecurityGate();
}

// Close Hidden Embedded Admin View
function closeAdminEmbeddedView() {
  const embedded = document.getElementById('admin-embedded-view');
  if (embedded) {
    embedded.classList.remove('active');
    document.body.style.overflow = '';
    if (window.location.hash === '#admin') {
      history.replaceState(null, null, ' ');
    }
  }
}

// Secret click trigger (e.g. 3 rapid clicks on footer copyright or logo)
let secretClickCount = 0;
let secretClickTimer = null;

function handleSecretAdminTrigger() {
  secretClickCount++;
  clearTimeout(secretClickTimer);

  if (secretClickCount >= 3) {
    secretClickCount = 0;
    openAdminEmbeddedView();
    showAdminToast('Portal Secreto Activado: Abriendo Panel Admin', 'fa-key');
  } else {
    secretClickTimer = setTimeout(() => {
      secretClickCount = 0;
    }, 1500);
  }
}

// Secret Keyboard Shortcut: Ctrl + Shift + A
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.shiftKey && (e.key === 'A' || e.key === 'a')) {
    e.preventDefault();
    openAdminEmbeddedView();
  }
});

// Handle login attempt via server-side /api/admin-auth (sin contraseñas en el navegador)
async function handleAdminLogin(e) {
  e.preventDefault();

  const email = document.getElementById('admin-email')?.value.trim().toLowerCase();
  const password = document.getElementById('admin-password')?.value;
  const errorBox = document.getElementById('admin-error-box');
  const submitBtn = document.getElementById('btn-admin-submit');

  if (!email || !password) return;

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Verificando...';
  }

  try {
    let found = null;
    let authToken = null;

    // Autenticación exclusiva en servidor (/api/admin-auth), sin fallback inseguro en cliente
    try {
      const res = await fetch('/api/admin-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json && json.success && json.token && json.user) {
        found = json.user;
        authToken = json.token;
      } else {
        showGateError((json && json.message) || 'Credenciales incorrectas. Verificá tu correo y contraseña de administrador.');
        return;
      }
    } catch (netErr) {
      showGateError('No se pudo conectar con el servidor de autenticación. Verificá tu conexión.');
      return;
    }

    if (found) {
      if (authToken) {
        try {
          sessionStorage.setItem('mates_rio_admin_token', authToken);
          localStorage.setItem('mates_rio_admin_token', authToken);
        } catch (err) {}
      }
      if (errorBox) errorBox.style.display = 'none';
      loginAdminSuccess(found, true);
      if (window.MatesRioCloudSync && typeof window.MatesRioCloudSync.pull === 'function') {
        window.MatesRioCloudSync.pull();
      }
    } else {
      showGateError('Credenciales incorrectas. Verificá tu correo y contraseña de administrador.');
    }
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<i class="fas fa-key"></i> Iniciar Sesión en el Panel';
    }
  }
}

function showGateError(msg) {
  const errorBox = document.getElementById('admin-error-box');
  const errorText = document.getElementById('admin-error-text');
  if (errorBox && errorText) {
    errorText.textContent = msg;
    errorBox.style.display = 'flex';
    // Shake animation
    const box = document.querySelector('.admin-gate-box');
    box.style.animation = 'none';
    setTimeout(() => {
      box.style.animation = 'gateFadeIn 0.3s ease-out';
    }, 10);
  }
}

function loginAdminSuccess(user, isNewLogin = true) {
  currentAdminUser = user;
  sessionStorage.setItem('mates_rio_admin_session', JSON.stringify(user));
  localStorage.setItem('mates_rio_admin_session', JSON.stringify(user));

  // Update sidebar info
  const nameEl = document.getElementById('sidebar-admin-name');
  const roleEl = document.getElementById('sidebar-admin-role');
  const avatarEl = document.getElementById('sidebar-admin-avatar');

  if (nameEl) nameEl.textContent = user.name;
  if (roleEl) roleEl.textContent = user.role;
  if (avatarEl) avatarEl.textContent = user.name.charAt(0).toUpperCase();

  hideSecurityGate();

  if (isNewLogin) {
    showAdminToast(`¡Bienvenido al Panel, ${user.name.split(' ')[0]}!`, 'fa-circle-check');
    logAuditAction('Inicio de Sesión', `Usuario ${user.name} (${user.role}) inició sesión en el panel.`);
  }

  // Load all dashboard sections
  refreshDashboardData();
}

function handleAdminLogout() {
  if (confirm('¿Deseás cerrar la sesión administrativa?')) {
    logAuditAction('Cierre de Sesión', `Usuario ${currentAdminUser?.name || 'Admin'} cerró su sesión.`);
    sessionStorage.removeItem('mates_rio_admin_session');
    localStorage.removeItem('mates_rio_admin_session');
    sessionStorage.removeItem('mates_rio_admin_token');
    localStorage.removeItem('mates_rio_admin_token');
    currentAdminUser = null;
    showSecurityGate();
    showAdminToast('Sesión administrativa finalizada correctamente', 'fa-arrow-right-from-bracket');
  }
}

function fillAdminDemo(email, pass) {
  const emailInput = document.getElementById('admin-email');
  const passInput = document.getElementById('admin-password');
  if (emailInput && passInput) {
    emailInput.value = email;
    passInput.value = pass;
    document.getElementById('admin-login-form')?.dispatchEvent(new Event('submit'));
  }
}

function toggleAdminPasswordVisibility() {
  const pwdInput = document.getElementById('admin-password');
  const icon = document.getElementById('pwd-eye-icon');
  if (pwdInput && icon) {
    const isPwd = pwdInput.type === 'password';
    pwdInput.type = isPwd ? 'text' : 'password';
    icon.className = isPwd ? 'fas fa-eye-slash' : 'fas fa-eye';
  }
}

// ==========================================================================
// 3. NAVIGATION & TABS (CON HISTORIAL PARA VOLVER DESDE NOTIFICACIONES)
// ==========================================================================
let previousAdminSection = null;
let openedViaNotifBell = false;

const ADMIN_SECTION_LABELS = {
  dashboard: 'Dashboard General',
  inventory: 'Control de Inventario & Stock',
  purchases: 'Compras a Proveedores',
  orders: 'Ventas & Gestión de Pedidos',
  'wholesale-orders': 'Pedidos Mayoristas B2B',
  stats: 'Estadísticas & Rendimiento',
  customizer: 'Personalizador & Grabados Láser',
  'home-design': 'Diseño & Inicio Web',
  users: 'Clientes & Accesos',
  audit: 'Registro de Actividad',
  sync: 'Sincronización & Multi-Dispositivos'
};

function updateAdminBackButtonsUI() {
  const topbarBackBtn = document.getElementById('admin-topbar-back-btn');
  const topbarBackLabel = document.getElementById('admin-topbar-back-label');
  const notifBanner = document.getElementById('admin-notif-back-banner');
  const notifBackText = document.getElementById('admin-notif-back-text');

  const hasBackTarget = !!previousAdminSection && previousAdminSection !== currentActiveSection;
  const prevName = ADMIN_SECTION_LABELS[previousAdminSection] || 'Sección anterior';

  if (topbarBackBtn) {
    topbarBackBtn.style.display = hasBackTarget ? 'inline-flex' : 'none';
    topbarBackBtn.title = `Volver a ${prevName}`;
  }
  if (topbarBackLabel) {
    topbarBackLabel.textContent = `Volver a ${prevName}`;
  }

  if (notifBanner) {
    notifBanner.style.display = (currentActiveSection === 'orders' && hasBackTarget) ? 'flex' : 'none';
  }
  if (notifBackText) {
    notifBackText.textContent = `Volver a ${prevName}`;
  }
}

function handleAdminNotifBellClick() {
  if (currentActiveSection === 'orders' && previousAdminSection && previousAdminSection !== 'orders') {
    goBackAdminSection();
    return;
  }
  openedViaNotifBell = true;
  switchAdminSection('orders', true);
}

function goBackAdminSection() {
  const target = previousAdminSection || 'dashboard';
  previousAdminSection = null;
  openedViaNotifBell = false;
  switchAdminSection(target, false, true);
}

async function forceAdminCloudSync() {
  const icon = document.getElementById('admin-sync-icon');
  const label = document.getElementById('admin-sync-label');
  if (icon) icon.classList.add('fa-spin');
  if (label) label.textContent = 'Sincronizando...';

  try {
    if (window.MatesRioCloudSync && typeof window.MatesRioCloudSync.push === 'function') {
      await window.MatesRioCloudSync.push();
      await window.MatesRioCloudSync.pull();
    }
    showAdminToast('¡Sincronización en la Nube exitosa! Todos los cambios están guardados en el servidor y visibles en toda la web.', 'fa-cloud-arrow-up');
  } catch (err) {
    console.error('Error sincronizando nube:', err);
    showAdminToast('Cambios guardados localmente. Iniciá el servidor backend (npm run dev) para sincronizar entre dispositivos.', 'fa-triangle-exclamation');
  } finally {
    setTimeout(() => {
      if (icon) icon.classList.remove('fa-spin');
      if (label) label.textContent = 'Sincronizar Nube';
    }, 700);
  }
}

function switchAdminSection(sectionId, fromNotifBell = false, isGoingBack = false) {
  if (!isGoingBack && currentActiveSection && currentActiveSection !== sectionId) {
    previousAdminSection = currentActiveSection;
  }
  if (!fromNotifBell && sectionId !== 'orders') {
    openedViaNotifBell = false;
  }
  currentActiveSection = sectionId;

  // 1. Sidebar items
  document.querySelectorAll('.sidebar-nav-item').forEach(item => {
    item.classList.toggle('active', item.getAttribute('data-section') === sectionId);
  });

  // 2. Sections
  document.querySelectorAll('.admin-section').forEach(sec => {
    sec.classList.remove('active');
  });

  const targetSec = document.getElementById(`sec-${sectionId}`);
  if (targetSec) targetSec.classList.add('active');

  // 3. Topbar breadcrumb
  const breadcrumb = document.getElementById('topbar-current-page');
  if (breadcrumb) breadcrumb.textContent = ADMIN_SECTION_LABELS[sectionId] || 'Panel';

  updateAdminBackButtonsUI();

  // 4. Refresh section data
  if (sectionId === 'dashboard') refreshDashboardData();
  if (sectionId === 'inventory') renderInventoryTable();
  if (sectionId === 'purchases') renderPurchasesSection();
  if (sectionId === 'orders') renderOrdersTable();
  if (sectionId === 'wholesale-orders') renderWholesaleOrdersTable();
  if (sectionId === 'stats') renderStatsSection();
  if (sectionId === 'customizer') renderCustomizerAdminSection();
  if (sectionId === 'home-design') renderHomeDesignSection();
  if (sectionId === 'users') renderUsersTable();
  if (sectionId === 'audit') renderAuditTable();
  if (sectionId === 'sync') renderSyncSection();

  // Close mobile sidebar if open
  closeMobileSidebar();
}

function toggleMobileSidebar() {
  const sidebar = document.getElementById('admin-sidebar');
  const overlay = document.getElementById('admin-sidebar-overlay');
  const isOpen = sidebar?.classList.toggle('sidebar-open');
  if (overlay) overlay.classList.toggle('active', !!isOpen);
}

function closeMobileSidebar() {
  document.getElementById('admin-sidebar')?.classList.remove('sidebar-open');
  document.getElementById('admin-sidebar-overlay')?.classList.remove('active');
}

// Live Clock for Buenos Aires
function initLiveClock() {
  const clockEl = document.getElementById('clock-display');
  function updateTime() {
    if (clockEl) {
      const now = new Date();
      clockEl.textContent = now.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    }
  }
  updateTime();
  setInterval(updateTime, 1000);
}

// ==========================================================================
// 4. INVENTORY & STOCK ENGINE
// ==========================================================================
function initInventoryDB() {
  let inventory = JSON.parse(localStorage.getItem('mates_rio_inventory'));
  const deletedRaw = localStorage.getItem('mates_rio_deleted_products');
  const deletedIds = new Set(deletedRaw ? (JSON.parse(deletedRaw) || []) : []);

  if (typeof window.syncProductsFromStorage === 'function') {
    window.syncProductsFromStorage();
  }

  let editsMap = {};
  try {
    editsMap = JSON.parse(localStorage.getItem('mates_rio_edited_products') || '{}') || {};
  } catch (e) {}

  const realProductsById = new Map();
  if (typeof PRODUCTS_DATA !== 'undefined' && Array.isArray(PRODUCTS_DATA)) {
    PRODUCTS_DATA.forEach(p => {
      if (p && p.id && !deletedIds.has(p.id)) {
        realProductsById.set(p.id, p);
      }
    });
  }

  const buildInventoryEntry = (p, prevItem = null) => {
    const stockVal = prevItem && typeof prevItem.stock === 'number'
      ? prevItem.stock
      : (typeof p.stock === 'number' ? p.stock : 20);
    const minStockVal = prevItem && typeof prevItem.minStock === 'number'
      ? prevItem.minStock
      : (typeof p.minStock === 'number' ? p.minStock : 5);
    const hasCustomUpload = prevItem && (
      (typeof prevItem.image === 'string' && (/^https?:\/\//i.test(prevItem.image) || prevItem.image.startsWith('data:image/'))) ||
      (Array.isArray(prevItem.images) && prevItem.images.some(src => typeof src === 'string' && (/^https?:\/\//i.test(src) || src.startsWith('data:image/'))))
    );
    const finalImage = hasCustomUpload ? prevItem.image : (p.image || '');
    const finalImages = hasCustomUpload
      ? (Array.isArray(prevItem.images) ? prevItem.images : (prevItem.image ? [prevItem.image] : []))
      : (Array.isArray(p.images) ? p.images : (p.image ? [p.image] : []));
    return {
      id: p.id,
      name: p.name,
      category: p.category,
      categoryName: p.categoryName || (p.category ? p.category.toUpperCase() : 'GENERAL'),
      subcategory: p.subcategory || '',
      price: p.price,
      transferPrice: p.transferPrice || null,
      originalPrice: p.originalPrice || null,
      cost: typeof p.cost === 'number' ? p.cost : (prevItem && typeof prevItem.cost === 'number' ? prevItem.cost : null),
      wholesalePrice: typeof p.wholesalePrice === 'number' ? p.wholesalePrice : (prevItem && typeof prevItem.wholesalePrice === 'number' ? prevItem.wholesalePrice : null),
      sku: p.sku || (prevItem && prevItem.sku) || '',
      image: finalImage,
      images: finalImages,
      hasRealPhoto: Boolean(finalImage || finalImages.length > 0),
      colors: Array.isArray(p.colors) ? p.colors : [],
      colorImages: (p.colorImages && typeof p.colorImages === 'object') ? p.colorImages : {},
      stock: stockVal,
      minStock: minStockVal,
      inStock: stockVal > 0,
      badge: p.badge || '',
      badgeType: p.badgeType || 'new',
      description: p.description || '',
      specs: p.specs || {},
      featured: Boolean(p.featured),
      isCustom: !!p.isCustom
    };
  };

  if (!inventory || Object.keys(inventory).length === 0) {
    inventory = {};
    realProductsById.forEach(p => {
      inventory[p.id] = buildInventoryEntry(p, null);
    });
    localStorage.setItem('mates_rio_inventory', JSON.stringify(inventory));
  } else {
    let changed = false;

    // Quitar del inventario productos eliminados o legados de ejemplo que ya no existen en el catálogo real
    Object.keys(inventory).forEach(id => {
      const item = inventory[id];
      if (deletedIds.has(id) || (!realProductsById.has(id) && !(item && item.isCustom === true))) {
        delete inventory[id];
        changed = true;
      }
    });

    realProductsById.forEach(p => {
      const prev = inventory[p.id] || null;
      const next = buildInventoryEntry(p, prev);
      if (editsMap[p.id] || p.isCustom) {
        const src = editsMap[p.id] || p;
        if (src.name) next.name = src.name;
        if (typeof src.price === 'number') next.price = src.price;
        if (src.category) next.category = src.category;
        if (src.categoryName) next.categoryName = src.categoryName;
        if (typeof src.stock === 'number') {
          next.stock = src.stock;
          next.inStock = src.stock > 0;
        }
      }
      if (
        !prev ||
        prev.name !== next.name ||
        prev.price !== next.price ||
        prev.image !== next.image ||
        prev.category !== next.category ||
        prev.categoryName !== next.categoryName ||
        Boolean(prev.hasRealPhoto) !== Boolean(next.hasRealPhoto)
      ) {
        inventory[p.id] = next;
        changed = true;
      }
    });

    if (changed) {
      localStorage.setItem('mates_rio_inventory', JSON.stringify(inventory));
    }
  }
}

function getInventory() {
  return JSON.parse(localStorage.getItem('mates_rio_inventory')) || {};
}

function saveInventory(inv) {
  localStorage.setItem('mates_rio_inventory', JSON.stringify(inv));
  updateInventoryBadges();
}

function updateInventoryBadges() {
  const inv = getInventory();
  let lowCount = 0;

  Object.values(inv).forEach(p => {
    if (p.stock <= p.minStock) lowCount++;
  });

  const badge = document.getElementById('sidebar-low-stock-badge');
  if (badge) {
    badge.textContent = lowCount;
    badge.style.display = lowCount > 0 ? 'inline-block' : 'none';
  }
}

const inventorySelectedColorByProduct = {};

function normalizeInvColorKey(c) {
  const k = String(c || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  if (k === 'negra') return 'negro';
  if (k === 'blanca') return 'blanco';
  return k;
}

function getFullCatalogProduct(item) {
  if (!item) return null;
  if (typeof PRODUCTS_DATA !== 'undefined' && Array.isArray(PRODUCTS_DATA)) {
    const found = PRODUCTS_DATA.find(p => p && p.id === item.id);
    if (found) {
      return Object.assign({}, found, item, {
        colors: (Array.isArray(item.colors) && item.colors.length > 0) ? item.colors : (found.colors || []),
        colorImages: (item.colorImages && Object.keys(item.colorImages).length > 0) ? item.colorImages : (found.colorImages || {})
      });
    }
  }
  return item;
}

function getProductMatchingColor(product, filterColorKey) {
  if (!product || !filterColorKey || filterColorKey === 'all') return null;
  const target = normalizeInvColorKey(filterColorKey);
  const colorsArr = Array.isArray(product.colors) ? product.colors : [];
  for (const c of colorsArr) {
    if (normalizeInvColorKey(c) === target) return c;
  }
  const nameNorm = normalizeInvColorKey(product.name);
  if (target === 'negro' && /\b(negro|negra)\b/.test(nameNorm)) return 'Negro';
  if (target === 'blanco' && /\b(blanco|blanca)\b/.test(nameNorm)) return 'Blanco';
  if (target === 'cuero crudo' && nameNorm.includes('cuero crudo')) return 'Cuero Crudo';
  if (target === 'animal print' && nameNorm.includes('animal print')) return 'Animal Print';
  if (target && nameNorm.includes(target)) {
    return target.charAt(0).toUpperCase() + target.slice(1);
  }
  return null;
}

function setInventoryColorFilter(colorKey) {
  const input = document.getElementById('inventory-color-filter');
  const current = input ? input.value : 'all';
  // Si hace clic de nuevo en el mismo círculo activo, volver a "Todos"
  const nextVal = (colorKey !== 'all' && current === colorKey) ? 'all' : (colorKey || 'all');
  if (input) input.value = nextVal;

  const bar = document.getElementById('inventory-color-swatches-bar');
  if (bar) {
    bar.querySelectorAll('[data-color]').forEach(btn => {
      btn.classList.toggle('is-active', btn.getAttribute('data-color') === nextVal);
    });
  }
  renderInventoryTable();
}

function selectInventoryRowColor(productId, colorName) {
  if (!productId) return;
  inventorySelectedColorByProduct[productId] = colorName;
  renderInventoryTable();
}

function resetInventoryFilters() {
  const s = document.getElementById('inventory-search-input');
  const c = document.getElementById('inventory-cat-filter');
  const st = document.getElementById('inventory-stock-filter');
  const col = document.getElementById('inventory-color-filter');
  if (s) s.value = '';
  if (c) c.value = 'all';
  if (st) st.value = 'all';
  if (col) col.value = 'all';
  const bar = document.getElementById('inventory-color-swatches-bar');
  if (bar) {
    bar.querySelectorAll('[data-color]').forEach(btn => {
      btn.classList.toggle('is-active', btn.getAttribute('data-color') === 'all');
    });
  }
  Object.keys(inventorySelectedColorByProduct).forEach(k => delete inventorySelectedColorByProduct[k]);
  renderInventoryTable();
}

function renderInventoryTable() {
  const inv = getInventory();
  const tbody = document.getElementById('inventory-table-tbody');
  if (!tbody) return;

  const allItems = Object.values(inv).map(getFullCatalogProduct);

  // Actualizar KPIs de Control de Stock sobre todo el catálogo
  let totalUnits = 0;
  let totalValue = 0;
  let outCount = 0;
  let lowCount = 0;
  let withColorsCount = 0;

  allItems.forEach(p => {
    const qty = Number(p.stock) || 0;
    const minQty = typeof p.minStock === 'number' ? p.minStock : 5;
    totalUnits += qty;
    totalValue += qty * (Number(p.price) || 0);
    if (qty === 0) outCount++;
    else if (qty <= minQty) lowCount++;
    if (Array.isArray(p.colors) && p.colors.length > 0) withColorsCount++;
  });

  const kpiTotal = document.getElementById('kpi-inv-total');
  const kpiColorsMeta = document.getElementById('kpi-inv-colors-meta');
  const kpiUnits = document.getElementById('kpi-inv-units');
  const kpiAlerts = document.getElementById('kpi-inv-alerts');
  const kpiAlertsMeta = document.getElementById('kpi-inv-alerts-meta');
  const kpiValue = document.getElementById('kpi-inv-value');

  if (kpiTotal) kpiTotal.textContent = allItems.length;
  if (kpiColorsMeta) kpiColorsMeta.textContent = `${withColorsCount} con variantes de color`;
  if (kpiUnits) kpiUnits.textContent = `${totalUnits.toLocaleString('es-AR')} un.`;
  if (kpiAlerts) kpiAlerts.textContent = outCount + lowCount;
  if (kpiAlertsMeta) kpiAlertsMeta.textContent = `${outCount} agotados · ${lowCount} bajos`;
  if (kpiValue) kpiValue.textContent = formatARS(totalValue);

  const searchQuery = cleanStr(document.getElementById('inventory-search-input')?.value);
  const catFilter = document.getElementById('inventory-cat-filter')?.value || 'all';
  const stockFilter = document.getElementById('inventory-stock-filter')?.value || 'all';
  const colorFilter = document.getElementById('inventory-color-filter')?.value || 'all';

  let list = [...allItems];

  // Filter by category
  if (catFilter !== 'all') {
    list = list.filter(p => String(p.category || '').toLowerCase() === catFilter.toLowerCase());
  }

  // Filter by search (nombre, ID, SKU, subcategoría o colores)
  if (searchQuery) {
    list = list.filter(p => {
      const colorsStr = Array.isArray(p.colors) ? p.colors.join(' ') : '';
      return (
        cleanStr(p.name).includes(searchQuery) ||
        cleanStr(p.id).includes(searchQuery) ||
        cleanStr(p.sku).includes(searchQuery) ||
        cleanStr(p.subcategory).includes(searchQuery) ||
        cleanStr(colorsStr).includes(searchQuery)
      );
    });
  }

  // Filter by stock status
  if (stockFilter === 'low') {
    list = list.filter(p => p.stock > 0 && p.stock <= (typeof p.minStock === 'number' ? p.minStock : 5));
  } else if (stockFilter === 'out') {
    list = list.filter(p => p.stock === 0);
  } else if (stockFilter === 'healthy') {
    list = list.filter(p => p.stock > (typeof p.minStock === 'number' ? p.minStock : 5));
  }

  // Filter by Excel color
  if (colorFilter !== 'all') {
    list = list.filter(p => Boolean(getProductMatchingColor(p, colorFilter)));
  }

  const countLabel = document.getElementById('inventory-count-label');
  if (countLabel) {
    countLabel.textContent = list.length === allItems.length
      ? `${allItems.length} ${allItems.length === 1 ? 'producto' : 'productos'}`
      : `${list.length} de ${allItems.length} productos`;
  }

  if (list.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6">
          <div class="pro-empty-state">
            <div class="pro-empty-icon"><i class="fas fa-palette"></i></div>
            <p class="pro-empty-title">No se encontraron productos</p>
            <p class="pro-empty-desc">Probá con otro color, término de búsqueda o restablecé los filtros activos.</p>
            <button type="button" class="pro-btn-secondary" onclick="resetInventoryFilters()" style="margin-top: 6px;">
              <i class="fas fa-rotate-left"></i> Restablecer filtros
            </button>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = list.map(item => {
    const minQty = typeof item.minStock === 'number' ? item.minStock : 5;
    let stockPillClass = 'is-good';
    let stockPillText = 'En stock';

    if (item.stock === 0) {
      stockPillClass = 'is-out';
      stockPillText = 'Agotado';
    } else if (item.stock <= minQty) {
      stockPillClass = 'is-low';
      stockPillText = `Bajo (${item.stock})`;
    }

    const colorsArr = Array.isArray(item.colors) ? item.colors.filter(Boolean) : [];
    const matchedFilterColor = colorFilter !== 'all' ? getProductMatchingColor(item, colorFilter) : null;
    const activeColor = matchedFilterColor || inventorySelectedColorByProduct[item.id] || (colorsArr.length > 0 ? colorsArr[0] : null);

    // Resolver la imagen según el color filtrado o seleccionado en la fila
    let displayImg = item.image && String(item.image).trim() ? item.image : '';
    let activeColorHasExact = false;
    if (activeColor && typeof window.getProductImageForColor === 'function') {
      const colorImgRes = window.getProductImageForColor(item, activeColor);
      if (colorImgRes && colorImgRes.src) {
        displayImg = colorImgRes.src;
        activeColorHasExact = Boolean(colorImgRes.hasExact);
      }
    }

    const hasImg = Boolean(displayImg && String(displayImg).trim());
    const photoCount = Array.isArray(item.images) ? item.images.filter(Boolean).length : (hasImg ? 1 : 0);
    const thumbHtml = hasImg
      ? `<img src="${escapeHtml(displayImg)}" alt="${escapeHtml(item.name)}${activeColor ? ' - ' + escapeHtml(activeColor) : ''}" class="pro-prod-thumb" loading="lazy" />`
      : `<div class="pro-prod-thumb-empty" title="Sin imagen cargada"><i class="far fa-image"></i><span>Sin foto</span></div>`;

    const safeIdJs = escapeJsAttr(item.id);
    const skuLabel = item.sku || item.id;
    const metaParts = [`<span class="pro-sku-tag">${escapeHtml(skuLabel)}</span>`];

    if (colorsArr.length > 0) {
      const swatchesHtml = colorsArr.map(colName => {
        const sw = typeof window.getProductColorSwatch === 'function'
          ? window.getProductColorSwatch(colName)
          : { bg: '#71717a', border: '#52525b' };
        const isActive = activeColor && normalizeInvColorKey(colName) === normalizeInvColorKey(activeColor);
        const safeColJs = escapeJsAttr(colName);
        return `<button type="button" class="pro-inv-swatch-dot ${isActive ? 'is-active' : ''}" onclick="selectInventoryRowColor('${safeIdJs}', '${safeColJs}')" title="${escapeHtml(colName)}" aria-label="${escapeHtml(colName)}" style="background: ${sw.bg}; border-color: ${sw.border};"></button>`;
      }).join('');
      metaParts.push(`<span class="pro-inv-swatches">${swatchesHtml}</span>`);
    } else if (matchedFilterColor) {
      const sw = typeof window.getProductColorSwatch === 'function'
        ? window.getProductColorSwatch(matchedFilterColor)
        : { bg: '#71717a', border: '#52525b' };
      metaParts.push(`<span class="pro-inv-swatches"><span class="pro-inv-swatch-dot is-active" title="${escapeHtml(matchedFilterColor)}" style="background: ${sw.bg}; border-color: ${sw.border}; cursor: default;"></span></span>`);
    }

    if (photoCount > 1 && !matchedFilterColor) {
      metaParts.push(`<span>${photoCount} fotos</span>`);
    }

    const priceSubParts = [];
    if (typeof item.transferPrice === 'number' && item.transferPrice > 0) {
      priceSubParts.push(`Transf. ${formatARS(item.transferPrice)}`);
    }
    if (typeof item.wholesalePrice === 'number' && item.wholesalePrice > 0) {
      priceSubParts.push(`May. ${formatARS(item.wholesalePrice)}`);
    }

    const catDisplay = item.categoryName || String(item.category || 'General').toUpperCase();

    return `
      <tr>
        <td>
          <div class="pro-prod-cell">
            ${thumbHtml}
            <div class="pro-prod-info">
              <div class="pro-prod-name-row">
                <span class="pro-prod-name">${escapeHtml(item.name)}</span>
                ${item.isCustom ? '<span class="pro-prod-new-badge">Nuevo</span>' : ''}
              </div>
              <div class="pro-prod-meta-row">
                ${metaParts.join('<span class="pro-meta-dot">•</span>')}
              </div>
            </div>
          </div>
        </td>
        <td>
          <span class="pro-cat-pill">${escapeHtml(catDisplay)}</span>
          ${item.subcategory ? `<span class="pro-cell-secondary">${escapeHtml(item.subcategory)}</span>` : ''}
        </td>
        <td class="is-num">
          <div class="pro-price-stack">
            <span class="pro-price-main">${item.originalPrice && item.originalPrice > item.price ? `<span class="pro-price-orig">${formatARS(item.originalPrice)}</span>` : ''}${formatARS(item.price)}</span>
            ${priceSubParts.length > 0 ? `<span class="pro-price-sub">${priceSubParts.join(' · ')}</span>` : ''}
          </div>
        </td>
        <td class="is-center">
          <div class="pro-stepper">
            <button type="button" class="pro-stepper-btn" onclick="quickAdjustStock('${safeIdJs}', -1)" title="Restar 1 unidad" aria-label="Restar 1">−</button>
            <span class="pro-stepper-val">${item.stock}</span>
            <button type="button" class="pro-stepper-btn" onclick="quickAdjustStock('${safeIdJs}', 1)" title="Sumar 1 unidad" aria-label="Sumar 1">+</button>
          </div>
        </td>
        <td>
          <span class="pro-stock-pill ${stockPillClass}">${stockPillText}</span>
        </td>
        <td class="is-center">
          <div class="pro-actions-group">
            <button type="button" class="pro-icon-btn ${item.featured ? 'is-featured' : ''}" onclick="toggleProductFeatured('${safeIdJs}')" title="${item.featured ? 'Quitar de Destacados' : 'Marcar como Destacado en Inicio'}">
              <i class="${item.featured ? 'fas' : 'far'} fa-star"></i>
            </button>
            <button type="button" class="pro-icon-btn" onclick="openEditProductModal('${safeIdJs}')" title="Editar producto">
              <i class="fas fa-pen"></i>
            </button>
            <button type="button" class="pro-icon-btn" onclick="quickAdjustStock('${safeIdJs}', 10)" title="Reabastecer +10 unidades">
              <i class="fas fa-truck-ramp-box"></i>
            </button>
            <button type="button" class="pro-icon-btn is-danger" onclick="deleteProduct('${safeIdJs}')" title="Eliminar producto del catálogo">
              <i class="fas fa-trash-can"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function toggleProductFeatured(id) {
  const inv = getInventory();
  if (!inv[id]) return;
  inv[id].featured = !inv[id].featured;
  saveInventory(inv);

  try {
    let edited = JSON.parse(localStorage.getItem('mates_rio_edited_products') || '{}');
    edited[id] = Object.assign(edited[id] || {}, { featured: inv[id].featured });
    localStorage.setItem('mates_rio_edited_products', JSON.stringify(edited));
  } catch (e) {}

  if (typeof syncProductsFromStorage === 'function') syncProductsFromStorage();
  if (typeof broadcastStoreStateChange === 'function') broadcastStoreStateChange('inventory');
  renderInventoryTable();
  showNotificationToast(inv[id].featured ? 'Producto marcado como Destacado en Inicio' : 'Producto quitado de Destacados', 'fa-star');
}
window.toggleProductFeatured = toggleProductFeatured;

function filterInventoryTable() {
  renderInventoryTable();
}

function quickAdjustStock(productId, delta) {
  const inv = getInventory();
  if (!inv[productId]) return;

  const oldStock = inv[productId].stock;
  inv[productId].stock = Math.max(0, inv[productId].stock + delta);
  inv[productId].inStock = inv[productId].stock > 0;
  saveInventory(inv);

  renderInventoryTable();
  updateKPIs();

  logAuditAction('Ajuste Rápido de Stock', `${inv[productId].name}: ${oldStock} → ${inv[productId].stock} unidades.`);
  showAdminToast(`Stock de "${inv[productId].name}" actualizado a ${inv[productId].stock} un.`);
}

// ==========================================================================
// 4.0 PRODUCT MULTI-IMAGE & SUBCATEGORY HELPERS
// ==========================================================================
let uploadedImagesNew = [];
let uploadedImagesEdit = [];

function onCategorySelectChange(mode) {
  const catSelect = document.getElementById(mode === 'edit' ? 'edit-prod-category' : 'new-prod-category');
  const subcatSelect = document.getElementById(mode === 'edit' ? 'edit-prod-subcategory' : 'new-prod-subcategory');
  if (!catSelect || !subcatSelect) return;

  const catId = catSelect.value;
  const categories = typeof getActiveCategories === 'function' ? getActiveCategories() : (typeof CATEGORIES_DATA !== 'undefined' ? CATEGORIES_DATA : []);
  const foundCat = categories.find(c => c.id === catId);
  const subcats = (foundCat && foundCat.subcategories && foundCat.subcategories.length > 0)
    ? foundCat.subcategories
    : ['General'];

  subcatSelect.innerHTML = subcats.map(sc => `<option value="${sc}">${sc}</option>`).join('');
}

function handleProductFilesSelect(event, mode) {
  const files = event.target.files;
  if (!files || files.length === 0) return;

  const targetList = mode === 'edit' ? uploadedImagesEdit : uploadedImagesNew;

  Array.from(files).forEach(file => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      targetList.push(e.target.result);
      renderUploadedImagesPreview(mode);
    };
    reader.readAsDataURL(file);
  });
  event.target.value = '';
}

function renderUploadedImagesPreview(mode) {
  const container = document.getElementById(mode === 'edit' ? 'edit-prod-preview-grid' : 'new-prod-preview-grid');
  if (!container) return;

  const list = mode === 'edit' ? uploadedImagesEdit : uploadedImagesNew;
  if (list.length === 0) {
    container.innerHTML = '<p style="grid-column: 1/-1; font-size: 0.8rem; color: var(--admin-text-muted); text-align: center; margin: 6px 0;">Sin imágenes adicionales cargadas aún.</p>';
    return;
  }

  container.innerHTML = list.map((imgSrc, idx) => `
    <div class="preview-thumb-card ${idx === 0 ? 'is-primary' : ''}">
      <img src="${imgSrc}" alt="Foto ${idx + 1}" />
      ${idx === 0 ? '<span class="thumb-badge-primary">Portada</span>' : ''}
      <button type="button" class="btn-remove-thumb" onclick="removeUploadedImage('${mode}', ${idx})" title="Eliminar foto">
        <i class="fas fa-times"></i>
      </button>
    </div>
  `).join('');

  if (mode === 'edit') {
    const previewThumb = document.getElementById('edit-prod-preview-thumb');
    if (previewThumb && list.length > 0) previewThumb.src = list[0];
  }
}

function removeUploadedImage(mode, idx) {
  if (mode === 'edit') {
    uploadedImagesEdit.splice(idx, 1);
    renderUploadedImagesPreview('edit');
  } else {
    uploadedImagesNew.splice(idx, 1);
    renderUploadedImagesPreview('new');
  }
}

function initDragAndDropZones() {
  ['new', 'edit'].forEach(mode => {
    const dropzone = document.getElementById(mode === 'new' ? 'new-prod-dropzone' : 'edit-prod-dropzone');
    if (!dropzone) return;

    ['dragenter', 'dragover'].forEach(eventName => {
      dropzone.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropzone.classList.add('drag-over');
      }, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
      dropzone.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropzone.classList.remove('drag-over');
      }, false);
    });

    dropzone.addEventListener('drop', (e) => {
      const dt = e.dataTransfer;
      const files = dt ? dt.files : null;
      if (files && files.length > 0) {
        handleProductFilesSelect({ target: { files: files, value: '' } }, mode);
      }
    }, false);
  });
}

function updateWholesaleTiersPreview(prefix) {
  let wsInput = document.getElementById(`${prefix}-prod-wholesale-price`);
  let wsPrice = wsInput ? parseInt(wsInput.value, 10) : 0;
  if (!wsPrice || wsPrice <= 0) {
    const retailPrice = parseInt(document.getElementById(`${prefix}-prod-price`)?.value, 10) || 0;
    wsPrice = Math.round(retailPrice * 0.70);
    if (wsInput && !wsInput.value && wsPrice > 0) wsInput.value = wsPrice;
  }
  const tier50 = Math.round(wsPrice * 0.92);
  const tier100 = Math.round(wsPrice * 0.85);
  const tier300 = Math.round(wsPrice * 0.78);

  const infoEl = document.getElementById(`${prefix}-prod-ws-tiers-info`);
  if (infoEl) {
    infoEl.innerHTML = `
      <div style="display: flex; gap: 8px; flex-wrap: wrap; align-items: center;">
        <span>5-49 u: <b style="color: var(--admin-text-main);">${formatARS(wsPrice)}</b> (Base)</span>
        <span>•</span>
        <span>50-100 u: <b style="color: #27ae60;">${formatARS(tier50)}</b> (-8%)</span>
        <span>•</span>
        <span>100-300 u: <b style="color: #27ae60;">${formatARS(tier100)}</b> (-15%)</span>
        <span>•</span>
        <span>+300 u: <b style="color: #27ae60;">${formatARS(tier300)}</b> (-22%)</span>
      </div>
    `;
  }
}
window.updateWholesaleTiersPreview = updateWholesaleTiersPreview;

function openEditProductModal(productId) {
  const inv = getInventory();
  let prod = inv[productId];

  // Si no está en inventario, buscar en PRODUCTS_DATA
  if (!prod && typeof PRODUCTS_DATA !== 'undefined') {
    const p = PRODUCTS_DATA.find(x => x.id === productId);
    if (p) {
      prod = {
        id: p.id,
        name: p.name,
        category: p.category,
        categoryName: p.categoryName || (p.category ? p.category.toUpperCase() : 'GENERAL'),
        subcategory: p.subcategory || '',
        price: p.price,
        originalPrice: p.originalPrice || null,
        stock: p.stock !== undefined ? p.stock : 10,
        minStock: p.minStock || 5,
        image: p.image || 'assets/images/prod_mate_imperial.jpg',
        images: Array.isArray(p.images) ? p.images : [p.image || 'assets/images/prod_mate_imperial.jpg'],
        badge: p.badge || '',
        badgeType: p.badgeType || 'new',
        description: p.description || '',
        specs: p.specs || {}
      };
    }
  }

  if (!prod) return;

  const idEl = document.getElementById('edit-product-id');
  if (idEl) idEl.value = prod.id;

  const skuEl = document.getElementById('edit-prod-sku-display');
  if (skuEl) skuEl.textContent = `ID: ${prod.id}`;

  const catBadgeEl = document.getElementById('edit-prod-cat-badge');
  if (catBadgeEl) catBadgeEl.textContent = prod.categoryName || (prod.category ? prod.category.toUpperCase() : 'PRODUCTO');

  const titleEl = document.getElementById('edit-prod-preview-title');
  if (titleEl) titleEl.textContent = prod.name;

  const pricePreviewEl = document.getElementById('edit-prod-preview-price');
  if (pricePreviewEl) pricePreviewEl.textContent = formatARS(prod.price);

  const thumbEl = document.getElementById('edit-prod-preview-thumb');
  if (thumbEl) thumbEl.src = prod.image || 'assets/images/prod_mate_imperial.jpg';

  const nameEl = document.getElementById('edit-prod-name');
  if (nameEl) nameEl.value = prod.name;

  const catEl = document.getElementById('edit-prod-category');
  if (catEl) {
    catEl.value = prod.category || 'mates';
    onCategorySelectChange('edit');
  }

  const subcatEl = document.getElementById('edit-prod-subcategory');
  if (subcatEl && prod.subcategory) {
    let exists = Array.from(subcatEl.options).some(o => o.value === prod.subcategory);
    if (!exists) {
      const opt = document.createElement('option');
      opt.value = prod.subcategory;
      opt.textContent = prod.subcategory;
      subcatEl.appendChild(opt);
    }
    subcatEl.value = prod.subcategory;
  }

  const priceEl = document.getElementById('edit-prod-price');
  if (priceEl) priceEl.value = prod.price;

  const origPriceEl = document.getElementById('edit-prod-orig-price');
  if (origPriceEl) origPriceEl.value = prod.originalPrice || '';

  const badgeEl = document.getElementById('edit-prod-badge');
  if (badgeEl) badgeEl.value = prod.badge || '';

  const badgeTypeEl = document.getElementById('edit-prod-badge-type');
  if (badgeTypeEl) badgeTypeEl.value = prod.badgeType || 'new';

  const stockEl = document.getElementById('edit-prod-stock');
  if (stockEl) stockEl.value = prod.stock !== undefined ? prod.stock : 10;

  const minStockEl = document.getElementById('edit-prod-min-stock');
  if (minStockEl) minStockEl.value = prod.minStock !== undefined ? prod.minStock : 5;

  // Cargar lista de imágenes (sin inyectar imágenes de ejemplo si el producto no tiene foto)
  if (Array.isArray(prod.images) && prod.images.length > 0) {
    uploadedImagesEdit = prod.images.filter(Boolean);
  } else if (prod.image) {
    uploadedImagesEdit = [prod.image];
  } else {
    uploadedImagesEdit = [];
  }
  renderUploadedImagesPreview('edit');

  // Descripción y specs
  let fullProd = (typeof PRODUCTS_DATA !== 'undefined' ? PRODUCTS_DATA.find(p => p.id === prod.id) : null) || prod;
  const descEl = document.getElementById('edit-prod-desc');
  if (descEl) descEl.value = fullProd.description || prod.description || '';

  const specMatEl = document.getElementById('edit-prod-spec-material');
  if (specMatEl) specMatEl.value = (fullProd.specs && fullProd.specs.material) || '';

  const specVirEl = document.getElementById('edit-prod-spec-virola');
  if (specVirEl) specVirEl.value = (fullProd.specs && fullProd.specs.virola) || '';

  const specExtraEl = document.getElementById('edit-prod-spec-extra');
  if (specExtraEl) specExtraEl.value = (fullProd.specs && (fullProd.specs.garantia || fullProd.specs.extra)) || '';

  // Precios Mayoristas y escala por volumen
  const wsPriceVal = (fullProd && fullProd.wholesalePrice) || prod.wholesalePrice || Math.round(prod.price * 0.70);
  const wsPriceEl = document.getElementById('edit-prod-wholesale-price');
  if (wsPriceEl) wsPriceEl.value = wsPriceVal;
  updateWholesaleTiersPreview('edit');

  const featEl = document.getElementById('edit-prod-featured');
  if (featEl) featEl.checked = Boolean(fullProd.featured || prod.featured);

  const modal = document.getElementById('edit-product-modal');
  if (modal) modal.classList.add('active');
}

function closeEditProductModal() {
  const modal = document.getElementById('edit-product-modal');
  if (modal) modal.classList.remove('active');
}

function saveProductEdits() {
  const id = document.getElementById('edit-product-id')?.value;
  if (!id) return;

  const name = document.getElementById('edit-prod-name')?.value.trim();
  const category = document.getElementById('edit-prod-category')?.value;
  const subcategory = document.getElementById('edit-prod-subcategory')?.value || '';
  const price = parseInt(document.getElementById('edit-prod-price')?.value, 10);
  const origPriceVal = document.getElementById('edit-prod-orig-price')?.value;
  const origPrice = origPriceVal ? parseInt(origPriceVal, 10) : null;
  const badge = document.getElementById('edit-prod-badge')?.value.trim();
  const badgeType = document.getElementById('edit-prod-badge-type')?.value || 'new';
  const stock = parseInt(document.getElementById('edit-prod-stock')?.value, 10);
  const minStock = parseInt(document.getElementById('edit-prod-min-stock')?.value, 10) || 5;

  const mainImage = uploadedImagesEdit.length > 0 ? uploadedImagesEdit[0] : '';
  const allImages = uploadedImagesEdit.length > 0 ? [...uploadedImagesEdit] : [];

  const desc = document.getElementById('edit-prod-desc')?.value.trim();
  const specMaterial = document.getElementById('edit-prod-spec-material')?.value.trim();
  const specVirola = document.getElementById('edit-prod-spec-virola')?.value.trim();
  const specExtra = document.getElementById('edit-prod-spec-extra')?.value.trim();
  const wsPriceVal = parseInt(document.getElementById('edit-prod-wholesale-price')?.value, 10);
  const wsPrice = (!isNaN(wsPriceVal) && wsPriceVal > 0) ? wsPriceVal : Math.round(price * 0.70);

  if (!name || !category || isNaN(price) || price <= 0 || isNaN(stock) || stock < 0) {
    alert('Por favor completá los campos obligatorios con valores válidos (Nombre, Categoría, Precio y Stock).');
    return;
  }

  const catNamesMap = {
    'mates': 'Mates',
    'promos': 'Promos',
    'termos': 'Termos',
    'bombillas': 'Bombillas/Bombillones',
    'accesorios': 'Accesorios',
    'yerbas': 'Yerbas',
    'equipos': 'Materas'
  };
  const categoryName = catNamesMap[category] || category.toUpperCase();

  const inv = getInventory();
  if (!inv[id]) {
    inv[id] = { id: id };
  }

  inv[id].name = name;
  inv[id].category = category;
  inv[id].categoryName = categoryName;
  inv[id].subcategory = subcategory;
  inv[id].price = price;
  inv[id].wholesalePrice = wsPrice;
  inv[id].originalPrice = origPrice;
  inv[id].stock = stock;
  inv[id].minStock = minStock;
  inv[id].inStock = stock > 0;
  inv[id].image = mainImage;
  inv[id].images = allImages;
  inv[id].badge = badge;
  inv[id].badgeType = badgeType;
  inv[id].description = desc;
  const isFeatured = Boolean(document.getElementById('edit-prod-featured')?.checked);
  inv[id].featured = isFeatured;

  saveInventory(inv);

  // Guardar en mates_rio_edited_products para persistir cambios en todo el sitio
  try {
    let edited = JSON.parse(localStorage.getItem('mates_rio_edited_products') || '{}');
    const isMateCat = String(category || '').toLowerCase() === 'mates';
    const cleanSpecs = {
      material: specMaterial || 'Material artesanal de primera calidad',
      garantia: specExtra || 'Garantía artesanal Mates Río'
    };
    if (specVirola) {
      cleanSpecs.virola = specVirola;
    } else if (isMateCat) {
      cleanSpecs.virola = 'Terminación artesanal';
    }

    edited[id] = {
      name,
      category,
      categoryName,
      subcategory,
      price,
      wholesalePrice: wsPrice,
      originalPrice,
      stock,
      minStock,
      inStock: stock > 0,
      image: mainImage,
      images: allImages,
      badge,
      badgeType,
      featured: isFeatured,
      description: desc,
      specs: cleanSpecs
    };
    localStorage.setItem('mates_rio_edited_products', JSON.stringify(edited));
  } catch (e) {
    console.warn('Error al guardar producto editado:', e);
  }

  // Actualizar en custom products si aplica
  try {
    let customProducts = JSON.parse(localStorage.getItem('mates_rio_custom_products')) || [];
    const cp = customProducts.find(x => x.id === id);
    if (cp) {
      cp.name = name;
      cp.category = category;
      cp.categoryName = categoryName;
      cp.subcategory = subcategory;
      cp.price = price;
      cp.wholesalePrice = wsPrice;
      cp.originalPrice = origPrice;
      cp.stock = stock;
      cp.minStock = minStock;
      cp.inStock = stock > 0;
      cp.image = mainImage;
      cp.images = allImages;
      cp.badge = badge;
      cp.badgeType = badgeType;
      cp.featured = isFeatured;
      cp.description = desc;
      if (!cp.specs) cp.specs = {};
      if (specMaterial) cp.specs.material = specMaterial;
      if (specVirola) cp.specs.virola = specVirola;
      if (specExtra) cp.specs.garantia = specExtra;
      localStorage.setItem('mates_rio_custom_products', JSON.stringify(customProducts));
    }
  } catch (e) {}

  // Sincronizar en memoria PRODUCTS_DATA
  if (typeof PRODUCTS_DATA !== 'undefined') {
    const p = PRODUCTS_DATA.find(x => x.id === id);
    if (p) {
      p.name = name;
      p.category = category;
      p.categoryName = categoryName;
      p.subcategory = subcategory;
      p.price = price;
      p.wholesalePrice = wsPrice;
      p.originalPrice = origPrice;
      p.stock = stock;
      p.minStock = minStock;
      p.inStock = stock > 0;
      p.image = mainImage;
      p.images = allImages;
      p.badge = badge;
      p.badgeType = badgeType;
      p.featured = isFeatured;
      if (desc) p.description = desc;
      if (!p.specs) p.specs = {};
      if (specMaterial) p.specs.material = specMaterial;
      if (specVirola) p.specs.virola = specVirola;
      if (specExtra) p.specs.garantia = specExtra;
    }
  }

  closeEditProductModal();
  renderInventoryTable();
  updateKPIs();

  if (typeof renderProducts === 'function') {
    renderProducts();
  }
  if (typeof renderCategoriesGrid === 'function') {
    renderCategoriesGrid();
  }

  logAuditAction('Edición de Producto', `Producto "${name}" actualizado: ${formatARS(price)}, Stock: ${stock} un.`);
  showAdminToast(`¡"${name}" actualizado exitosamente!`, 'fa-circle-check');
}

function restockAllProducts(qty = 10) {
  if (confirm(`¿Deseás sumar +${qty} unidades a todos los productos con stock bajo o agotados?`)) {
    const inv = getInventory();
    let count = 0;

    Object.values(inv).forEach(p => {
      if (p.stock <= p.minStock) {
        p.stock += qty;
        p.inStock = true;
        count++;
      }
    });

    saveInventory(inv);
    renderInventoryTable();
    updateKPIs();

    logAuditAction('Reabastecimiento Masivo', `Se sumaron +${qty} unidades a ${count} productos en alerta.`);
    showAdminToast(`¡Reabastecimiento masivo aplicado a ${count} productos!`, 'fa-boxes-packing');
  }
}

// ==========================================================================
// 4.1 PRODUCT CREATION & DELETION (ADMIN ENGINE)
// ==========================================================================
function openCreateProductModal() {
  const modal = document.getElementById('create-product-modal');
  if (!modal) return;

  const form = document.getElementById('new-product-form');
  if (form) form.reset();

  uploadedImagesNew = [];
  renderUploadedImagesPreview('new');
  onCategorySelectChange('new');

  modal.classList.add('active');
}

function closeCreateProductModal() {
  const modal = document.getElementById('create-product-modal');
  if (modal) modal.classList.remove('active');
}

function handleCreateProduct() {
  const name = document.getElementById('new-prod-name')?.value.trim();
  const category = document.getElementById('new-prod-category')?.value;
  const subcategory = document.getElementById('new-prod-subcategory')?.value || '';
  const price = parseInt(document.getElementById('new-prod-price')?.value, 10);
  const origPriceVal = document.getElementById('new-prod-orig-price')?.value;
  const origPrice = origPriceVal ? parseInt(origPriceVal, 10) : null;
  const badge = document.getElementById('new-prod-badge')?.value.trim();
  const badgeType = document.getElementById('new-prod-badge-type')?.value || 'new';

  const mainImage = uploadedImagesNew.length > 0 ? uploadedImagesNew[0] : '';
  const allImages = uploadedImagesNew.length > 0 ? [...uploadedImagesNew] : [];

  const desc = document.getElementById('new-prod-desc')?.value.trim();
  const specMaterial = document.getElementById('new-prod-spec-material')?.value.trim();
  const specVirola = document.getElementById('new-prod-spec-virola')?.value.trim();
  const specExtra = document.getElementById('new-prod-spec-extra')?.value.trim();
  const stock = parseInt(document.getElementById('new-prod-stock')?.value, 10);
  const minStock = parseInt(document.getElementById('new-prod-min-stock')?.value, 10) || 5;

  if (!name || !category || isNaN(price) || price <= 0 || isNaN(stock) || stock < 0 || !desc) {
    alert('Por favor completá todos los campos obligatorios con valores válidos (Nombre, Categoría, Precio, Stock y Descripción).');
    return;
  }

  const prodId = `prod-custom-${Date.now()}`;
  const catNamesMap = {
    'mates': 'Mates',
    'promos': 'Promos',
    'termos': 'Termos',
    'bombillas': 'Bombillas/Bombillones',
    'accesorios': 'Accesorios',
    'yerbas': 'Yerbas',
    'equipos': 'Materas'
  };

  const newProduct = {
    id: prodId,
    name: name,
    category: category,
    categoryName: catNamesMap[category] || category.toUpperCase(),
    subcategory: subcategory,
    price: price,
    originalPrice: origPrice && origPrice > price ? origPrice : null,
    badge: badge || (origPrice && origPrice > price ? 'OFERTA' : 'NUEVO'),
    badgeType: badgeType,
    image: mainImage,
    images: allImages,
    description: desc,
    specs: {
      material: specMaterial || 'Material artesanal de primera calidad',
      virola: specVirola || 'Terminación artesanal',
      garantia: specExtra || 'Garantía artesanal Mates Río'
    },
    inStock: stock > 0,
    isCustom: true
  };

  // 1. Guardar en localStorage custom products
  let customProducts = [];
  try {
    const raw = localStorage.getItem('mates_rio_custom_products');
    if (raw) customProducts = JSON.parse(raw) || [];
  } catch (e) {
    customProducts = [];
  }
  customProducts.push(newProduct);
  localStorage.setItem('mates_rio_custom_products', JSON.stringify(customProducts));

  // 2. Insertar en tiempo de ejecución en PRODUCTS_DATA
  if (typeof PRODUCTS_DATA !== 'undefined' && !PRODUCTS_DATA.some(p => p.id === newProduct.id)) {
    PRODUCTS_DATA.push(newProduct);
  }

  // 3. Registrar en base de datos de inventario
  const inv = getInventory();
  inv[newProduct.id] = {
    id: newProduct.id,
    name: newProduct.name,
    category: newProduct.category,
    categoryName: newProduct.categoryName,
    subcategory: newProduct.subcategory,
    price: newProduct.price,
    image: newProduct.image,
    images: newProduct.images,
    stock: stock,
    minStock: minStock,
    inStock: stock > 0,
    isCustom: true
  };
  saveInventory(inv);

  // 4. Actualizar interfaz
  closeCreateProductModal();
  renderInventoryTable();
  updateKPIs();

  if (typeof renderProducts === 'function') {
    renderProducts();
  }
  if (typeof renderCategoriesGrid === 'function') {
    renderCategoriesGrid();
  }

  logAuditAction('Carga de Producto', `Nuevo producto creado: "${newProduct.name}" (${newProduct.categoryName} - ${subcategory || 'General'}) con ${stock} un.`);
  showAdminToast(`¡"${newProduct.name}" publicado exitosamente!`, 'fa-circle-check');
}

function deleteProduct(productId) {
  const inv = getInventory();
  const prod = inv[productId] || (typeof PRODUCTS_DATA !== 'undefined' ? PRODUCTS_DATA.find(p => p.id === productId) : null);
  const prodName = prod ? prod.name : productId;

  if (!confirm(`¿Estás seguro de que deseás eliminar permanentemente "${prodName}" del catálogo y del inventario? Esta acción no se puede deshacer.`)) {
    return;
  }

  // 1. Agregar a lista de productos eliminados para que no vuelva a cargarse
  try {
    let deleted = JSON.parse(localStorage.getItem('mates_rio_deleted_products') || '[]');
    if (!deleted.includes(productId)) {
      deleted.push(productId);
      localStorage.setItem('mates_rio_deleted_products', JSON.stringify(deleted));
    }
  } catch (e) {
    console.warn('Error al guardar producto eliminado:', e);
  }

  // 2. Eliminar de custom products en localStorage
  try {
    let customProducts = JSON.parse(localStorage.getItem('mates_rio_custom_products')) || [];
    customProducts = customProducts.filter(p => p.id !== productId);
    localStorage.setItem('mates_rio_custom_products', JSON.stringify(customProducts));
  } catch (e) {
    console.warn('Error al actualizar custom products:', e);
  }

  // 3. Eliminar de edited products en localStorage si existía
  try {
    let edited = JSON.parse(localStorage.getItem('mates_rio_edited_products') || '{}');
    if (edited[productId]) {
      delete edited[productId];
      localStorage.setItem('mates_rio_edited_products', JSON.stringify(edited));
    }
  } catch (e) {}

  // 4. Eliminar de PRODUCTS_DATA en memoria
  if (typeof PRODUCTS_DATA !== 'undefined') {
    const idx = PRODUCTS_DATA.findIndex(p => p.id === productId);
    if (idx !== -1) {
      PRODUCTS_DATA.splice(idx, 1);
    }
  }

  // 5. Eliminar de inventario
  delete inv[productId];
  saveInventory(inv);

  // 6. Cerrar modal de edición si estaba abierto
  closeEditProductModal();

  // 7. Actualizar vistas y KPIs
  renderInventoryTable();
  updateKPIs();

  if (typeof renderProducts === 'function') {
    renderProducts();
  }
  if (typeof renderCategoriesGrid === 'function') {
    renderCategoriesGrid();
  }

  logAuditAction('Eliminación de Producto', `Producto "${prodName}" eliminado permanentemente del catálogo.`);
  showAdminToast(`Producto "${prodName}" eliminado del catálogo`, 'fa-trash-alt');
}

function deleteProductFromModal() {
  const id = document.getElementById('edit-product-id')?.value;
  if (id) {
    deleteProduct(id);
  }
}

// Compatibilidad con llamadas previas a deleteCustomProduct
function deleteCustomProduct(productId) {
  deleteProduct(productId);
}

// ==========================================================================
// 5. SALES & ORDERS MANAGEMENT
// ==========================================================================
function initOrdersDB() {
  const raw = localStorage.getItem('mates_rio_orders');
  if (raw === null) {
    localStorage.setItem('mates_rio_orders', '[]');
  }
}

function getOrders() {
  return JSON.parse(localStorage.getItem('mates_rio_orders')) || [];
}

function saveOrders(orders) {
  localStorage.setItem('mates_rio_orders', JSON.stringify(orders));
  updateOrdersBadge();
}

function updateOrdersBadge() {
  const orders = getOrders();
  const activeOrders = orders.filter(o => o.status.includes('preparación') || o.status.includes('Confirmado')).length;

  const badge = document.getElementById('sidebar-orders-badge');
  if (badge) {
    badge.textContent = activeOrders;
    badge.style.display = activeOrders > 0 ? 'inline-block' : 'none';
  }
}

function renderOrdersTable() {
  const orders = getOrders();
  const tbody = document.getElementById('orders-table-tbody');
  if (!tbody) return;

  const search = cleanStr(document.getElementById('orders-search-input')?.value);
  const statusFilter = document.getElementById('orders-status-filter')?.value || 'all';

  let list = [...orders];

  if (search) {
    list = list.filter(o => 
      cleanStr(o.id).includes(search) || 
      (o.customerName && cleanStr(o.customerName).includes(search)) ||
      (o.items && cleanStr(o.items).includes(search))
    );
  }

  if (statusFilter === 'prep') {
    list = list.filter(o => o.status.includes('preparación') || o.status.includes('Confirmado'));
  } else if (statusFilter === 'shipped') {
    list = list.filter(o => o.status.toLowerCase().includes('enviado') || o.status.toLowerCase().includes('despachado'));
  } else if (statusFilter === 'delivered') {
    list = list.filter(o => o.status.toLowerCase().includes('entregado'));
  } else if (statusFilter === 'cancelled') {
    list = list.filter(o => o.status.toLowerCase().includes('cancelado'));
  }

  const countLabel = document.getElementById('orders-count-label');
  if (countLabel) countLabel.textContent = `Total: ${list.length} de ${orders.length} pedidos`;

  if (list.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="8" style="text-align: center; padding: 36px 14px; color: var(--admin-text-muted);">
          <i class="fas fa-receipt" style="font-size: 2rem; margin-bottom: 8px; opacity: 0.4;"></i>
          <p>No se encontraron pedidos con el criterio seleccionado.</p>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = list.map(order => {
    const statusStr = String(order.status || 'Confirmado - En preparación artesanal');
    const statusLow = statusStr.toLowerCase();
    const itemsStr = Array.isArray(order.items)
      ? order.items.map(it => `${it.quantity || 1}x ${it.name || it.title || 'Producto'}`).join(', ')
      : String(order.items || '');
    const payStr = String(order.paymentMethod || '').toLowerCase();

    let statusClass = 'status-prep';
    if (statusLow.includes('enviado') || statusLow.includes('despachado')) {
      statusClass = 'status-shipped';
    } else if (statusLow.includes('entregado') || statusLow.includes('pagado')) {
      statusClass = 'status-delivered';
    } else if (statusLow.includes('cancelado') || statusLow.includes('rechazado')) {
      statusClass = 'status-cancelled';
    }

    const payLabel = payStr.includes('transfer')
      ? '<span style="display:inline-block;">🏦 Transferencia</span> <span style="display:inline-block; font-size:0.67rem; color:var(--admin-gold); font-weight:700;">(10% OFF)</span>'
      : (payStr.includes('mercado')
        ? '💙 Mercado Pago'
        : '💳 Tarjeta de Crédito');

    const safeId = escapeHtml(order.id);
    const safeIdJs = escapeJsAttr(order.id);
    const safePhoneJs = escapeJsAttr(order.customerPhone || '5493513830111');
    const safeNameJs = escapeJsAttr(order.customerName || 'Cliente');
    const safeStatusJs = escapeJsAttr(statusStr);

    return `
      <tr>
        <td class="col-order-id">
          <strong style="color: var(--admin-leather); font-family: var(--font-heading);">${safeId}</strong>
        </td>
        <td class="col-order-date" style="color: var(--admin-text-muted); font-size: 0.74rem;">${escapeHtml(order.date || '-')}</td>
        <td class="col-order-customer">
          <div style="font-weight: 700; color: var(--admin-text-main); font-size: 0.8rem; line-height: 1.25;">${escapeHtml(order.customerName || 'Cliente Web')}</div>
          <div style="font-size: 0.68rem; color: var(--admin-text-muted); margin-top: 2px;">${escapeHtml(order.customerPhone || '-')}</div>
        </td>
        <td class="col-order-items">
          <div class="order-items-summary">${escapeHtml(itemsStr)}</div>
          ${order.hasCustomEngraving ? `<span class="engraving-tag"><i class="fas fa-magic"></i> Grabado</span>` : ''}
        </td>
        <td class="col-order-total">
          <strong style="font-size: 0.92rem; color: var(--admin-text-main);">${formatARS(order.total || 0)}</strong>
        </td>
        <td class="col-order-payment">${payLabel}</td>
        <td class="col-order-status">
          <select class="order-status-select ${statusClass}" onchange="changeOrderStatus('${safeIdJs}', this.value)" title="Cambiar estado del pedido">
            <option value="Pendiente de pago (Mercado Pago)" ${statusLow.includes('pendiente') ? 'selected' : ''}>🕒 Pendiente de Pago</option>
            <option value="Pagado (Confirmado por Mercado Pago)" ${statusLow.includes('pagado') ? 'selected' : ''}>💳 Pagado (MP)</option>
            <option value="Confirmado - En preparación artesanal" ${statusLow.includes('preparación') ? 'selected' : ''}>⏳ En Taller / Prep.</option>
            <option value="Enviado" ${statusStr === 'Enviado' ? 'selected' : ''}>🚚 Despachado</option>
            <option value="Entregado" ${statusStr === 'Entregado' ? 'selected' : ''}>✅ Entregado</option>
            <option value="Cancelado" ${statusLow.includes('cancelado') || statusLow.includes('rechazado') ? 'selected' : ''}>❌ Cancelado</option>
          </select>
        </td>
        <td class="col-order-actions">
          <div class="action-btn-cell">
            <button type="button" class="btn-table-action" onclick="openOrderDetailModal('${safeIdJs}')" title="Ver Detalle / Remito">
              <i class="fas fa-eye"></i>
            </button>
            <button type="button" class="btn-table-action" onclick="contactCustomerWhatsApp('${safePhoneJs}', '${safeIdJs}', '${safeNameJs}', '${safeStatusJs}')" title="Contactar por WhatsApp">
              <i class="fab fa-whatsapp" style="color: #27ae60;"></i>
            </button>
            <button type="button" class="btn-table-action" onclick="deleteOrder('${safeIdJs}')" title="Eliminar Venta / Pedido" style="color: #ef4444;">
              <i class="fas fa-trash-can"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function filterOrdersTable() {
  renderOrdersTable();
}

function deleteOrder(orderId) {
  if (!confirm(`¿Estás seguro de que deseás eliminar permanentemente la venta #${orderId}? Esta acción no se puede deshacer.`)) {
    return;
  }
  let orders = getOrders();
  const orderToDelete = orders.find(o => o.id === orderId);
  orders = orders.filter(o => o.id !== orderId);
  saveOrders(orders);
  
  renderOrdersTable();
  if (typeof refreshDashboardData === 'function') refreshDashboardData();
  if (typeof renderDashboardRecentOrders === 'function') renderDashboardRecentOrders();
  if (typeof updateKPIs === 'function') updateKPIs();
  
  logAuditAction('Eliminación de Venta', `Se eliminó el pedido #${orderId} (${orderToDelete?.customerName || 'Cliente'}).`);
  showAdminToast(`Venta #${orderId} eliminada correctamente`, 'fa-trash-can');
}

function changeOrderStatus(orderId, newStatus) {
  const orders = getOrders();
  const order = orders.find(o => o.id === orderId);
  if (!order) return;

  const oldStatus = order.status;
  order.status = newStatus;
  saveOrders(orders);

  renderOrdersTable();
  renderDashboardRecentOrders();
  updateKPIs();

  logAuditAction('Cambio de Estado de Pedido', `Pedido ${orderId}: "${oldStatus}" → "${newStatus}".`);
  showAdminToast(`Pedido #${orderId} actualizado a "${newStatus}"`, 'fa-rotate');
}

function openOrderDetailModal(orderId) {
  const orders = getOrders();
  const order = orders.find(o => o.id === orderId);
  if (!order) return;

  const body = document.getElementById('order-detail-modal-body');
  if (!body) return;

  const payStr = String(order.paymentMethod || '').toLowerCase();
  const payLabel = payStr.includes('transfer')
    ? 'Transferencia Bancaria Directa (-10% OFF aplicado)'
    : (payStr.includes('mercado') ? 'Mercado Pago (Checkout Pro)' : 'Tarjeta de Crédito / Débito (3 Cuotas)');
  const itemsText = Array.isArray(order.items)
    ? order.items.map(it => `${it.quantity || 1}x ${it.name || it.title || 'Producto'}`).join(', ')
    : String(order.items || '');
  const ed = order.engravingDetails || {};

  body.innerHTML = `
    <div class="admin-modal-order-header">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
        <span style="font-family: var(--font-heading); font-size: 1.25rem; font-weight: 800; color: var(--admin-leather);">${escapeHtml(order.id)}</span>
        <span class="badge-stock stock-good" style="font-size: 0.75rem;">${escapeHtml(order.status || '')}</span>
      </div>
      <div style="font-size: 0.78rem; color: var(--admin-text-muted);">Fecha de Emisión: <b>${escapeHtml(order.date || '-')}</b></div>
    </div>

    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 16px;">
      <div class="admin-modal-info-box">
        <strong style="display: block; font-size: 0.78rem; color: var(--admin-leather); margin-bottom: 4px;">Datos del Cliente</strong>
        <div style="font-size: 0.84rem; font-weight: 700;">${escapeHtml(order.customerName || 'Cliente de la Tienda')}</div>
        <div style="font-size: 0.74rem; color: var(--admin-text-muted);"><i class="fas fa-phone"></i> ${escapeHtml(order.customerPhone || 'Sin teléfono')}</div>
        <div style="font-size: 0.74rem; color: var(--admin-text-muted);"><i class="fas fa-envelope"></i> ${escapeHtml(order.customerEmail || 'Sin email')}</div>
      </div>

      <div class="admin-modal-info-box">
        <strong style="display: block; font-size: 0.78rem; color: var(--admin-leather); margin-bottom: 4px;">Envío & Entrega</strong>
        <div style="font-size: 0.82rem; font-weight: 700;"><i class="fas fa-location-dot" style="color: var(--admin-gold);"></i> ${escapeHtml(order.address || 'Taller Río Ceballos, Córdoba')}</div>
        <div style="font-size: 0.74rem; color: var(--admin-text-muted); margin-top: 4px;">Método de Pago: <b>${escapeHtml(payLabel)}</b></div>
      </div>
    </div>

    <div style="margin-bottom: 16px;">
      <h4 style="font-size: 0.88rem; font-weight: 800; margin-bottom: 8px;">Artículos incluidos en el remito:</h4>
      <div class="admin-modal-items-box">
        ${escapeHtml(itemsText)}
      </div>
    </div>

    ${order.hasCustomEngraving && order.engravingDetails ? `
      <div class="admin-modal-engraving-box">
        <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
          <i class="fas fa-magic" style="color: var(--admin-gold); font-size: 1.1rem;"></i>
          <strong style="color: var(--admin-leather); font-size: 0.9rem;">Instrucciones para el Taller de Grabado en Virola:</strong>
        </div>
        <ul style="font-size: 0.8rem; list-style: none; padding-left: 0; line-height: 1.6;">
          ${ed.summary ? `<li>• <b>Resumen Diseño:</b> ${escapeHtml(ed.summary)}</li>` : ''}
          ${ed.text ? `<li>• <b>Texto a Grabar:</b> <span class="admin-modal-engraving-badge">"${escapeHtml(ed.text)}"</span></li>` : ''}
          ${ed.technique ? `<li>• <b>Técnica en Virola:</b> ${escapeHtml(ed.technique)}</li>` : ''}
          ${ed.metalFinish ? `<li>• <b>Terminación Virola:</b> ${escapeHtml(ed.metalFinish)}</li>` : ''}
          ${ed.font ? `<li>• <b>Tipografía:</b> ${escapeHtml(ed.font)}</li>` : ''}
          ${ed.guarda && ed.guarda !== 'Sin guarda' && ed.guarda !== 'Lisa' ? `<li>• <b>Guarda Perimetral:</b> ${escapeHtml(ed.guarda)}</li>` : ''}
          ${ed.location ? `<li>• <b>Ubicación:</b> ${escapeHtml(ed.location)}</li>` : ''}
          ${ed.uploadedFile ? `<li>• <b>Archivo Adjunto:</b> <code>${escapeHtml(ed.uploadedFile)}</code></li>` : ''}
          ${ed.notes ? `<li>• <b>Notas del Cliente:</b> <em>"${escapeHtml(ed.notes)}"</em></li>` : ''}
        </ul>
        ${(() => {
          const urls = [];
          if (ed.designPreviewUrl) urls.push({ label: 'Vista previa del diseño', url: ed.designPreviewUrl });
          if (Array.isArray(ed.batches)) {
            ed.batches.forEach((b, idx) => {
              if (b && b.designPreviewUrl && !urls.some(u => u.url === b.designPreviewUrl)) {
                urls.push({ label: `Diseño ${idx + 1} (${b.quantity || 1} u.${b.color && b.color !== 'Estándar' ? ` · ${b.color}` : ''})`, url: b.designPreviewUrl });
              }
            });
          }
          if (urls.length === 0) return '';
          return `
            <div style="display: flex; flex-wrap: wrap; gap: 10px; margin-top: 10px;">
              ${urls.map(u => `
                <a href="${escapeHtml(u.url)}" target="_blank" rel="noopener noreferrer" style="display: inline-flex; align-items: center; gap: 8px; padding: 6px 10px; background: #ffffff; border: 1px solid #e4e4e7; border-radius: 8px; text-decoration: none; color: #111111; font-size: 0.76rem; font-weight: 700;">
                  <img src="${escapeHtml(u.url)}" alt="${escapeHtml(u.label)}" style="width: 42px; height: 42px; object-fit: contain; border-radius: 5px; border: 1px solid #ececef; background: #ffffff;" />
                  <span><i class="fas fa-external-link-alt" style="margin-right: 4px;"></i>${escapeHtml(u.label)}</span>
                </a>
              `).join('')}
            </div>
          `;
        })()}
      </div>
    ` : ''}

    <div class="purchase-cost-summary-box">
      <span style="font-weight: 700;">Monto Total Facturado:</span>
      <strong style="font-size: 1.3rem; color: var(--admin-leather); font-family: var(--font-heading);">${formatARS(order.total || 0)}</strong>
    </div>
  `;

  // Set WhatsApp button handler
  const btnWa = document.getElementById('btn-modal-whatsapp-contact');
  if (btnWa) {
    btnWa.onclick = () => contactCustomerWhatsApp(order.customerPhone || '5493513830111', order.id, order.customerName || 'Cliente', order.status);
  }

  document.getElementById('order-detail-modal').classList.add('active');
}

function closeOrderDetailModal() {
  document.getElementById('order-detail-modal').classList.remove('active');
}

function contactCustomerWhatsApp(phone, orderId, name, status) {
  const cleanPhone = (phone || '').replace(/\D/g, '') || '5493513830111';
  const msg = `¡Hola ${name}! Te escribimos desde *Mates Río* respecto a tu pedido *#${orderId}*. Tu orden se encuentra en estado: *${status}*. Si necesitás realizar alguna consulta o requerimiento para el taller, estamos a tu disposición. ¡Muchas gracias!`;
  const url = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
  window.open(url, '_blank');
}

function createSampleOrder() {
  const orders = getOrders();
  const sampleNames = ["Federico Rossi", "Camila Gómez", "Martín Palermo", "Luciana Méndez", "Ignacio Soria"];
  const randomName = sampleNames[Math.floor(Math.random() * sampleNames.length)];
  const randomNum = Math.floor(1000 + Math.random() * 9000);
  const newOrderId = `RIO-${randomNum}`;

  const inv = getInventory();
  const prodKeys = Object.keys(inv);
  const randomProd1 = inv[prodKeys[Math.floor(Math.random() * prodKeys.length)]];
  const randomProd2 = inv[prodKeys[Math.floor(Math.random() * prodKeys.length)]];

  const total = randomProd1.price + (randomProd1.id !== randomProd2.id ? randomProd2.price : 0);
  const hasEngraving = Math.random() > 0.4;

  const newOrder = {
    id: newOrderId,
    date: new Date().toLocaleDateString('es-AR'),
    customerName: randomName,
    customerPhone: "11" + Math.floor(10000000 + Math.random() * 90000000),
    customerEmail: randomName.toLowerCase().replace(' ', '.') + "@gmail.com",
    items: `1x ${randomProd1.name}${randomProd1.id !== randomProd2.id ? `, 1x ${randomProd2.name}` : ''}`,
    total: total,
    status: "Confirmado - En preparación artesanal",
    address: "Av. Rivadavia " + Math.floor(1000 + Math.random() * 8000) + ", CABA",
    paymentMethod: Math.random() > 0.5 ? "transferencia" : "tarjeta",
    hasCustomEngraving: hasEngraving,
    engravingDetails: hasEngraving ? {
      text: randomName.toUpperCase(),
      technique: "Grabado Láser HD",
      font: "Gauchesca Criolla",
      location: "Frente Centrado"
    } : null
  };

  orders.unshift(newOrder);
  saveOrders(orders);

  renderOrdersTable();
  refreshDashboardData();

  logAuditAction('Nuevo Pedido Registrado', `Pedido de prueba #${newOrderId} generado por ${formatARS(total)}.`);
  showAdminToast(`¡Pedido #${newOrderId} generado con éxito!`, 'fa-circle-plus');
}

// ==========================================================================
// 6. METRICS & DASHBOARD CALCULATIONS
// ==========================================================================
function refreshDashboardData() {
  updateKPIs();
  renderCategoryBars();
  renderPaymentMethods();
  renderDashboardRecentOrders();
  updateInventoryBadges();
  updateOrdersBadge();
  if (typeof updateWholesaleBadge === 'function') updateWholesaleBadge();
}

function isOrderCountedAsRevenue(o) {
  if (!o) return false;
  const st = String(o.status || '').toLowerCase();
  if (st.includes('cancelado') || st.includes('rechazado')) return false;
  if (st.includes('pendiente de pago')) return false;
  return true;
}

function updateKPIs() {
  const orders = getOrders();

  // 1. Total Revenue (solo pedidos confirmados/pagados; excluye cancelados y pendientes de pago MP)
  const revenueOrders = orders.filter(isOrderCountedAsRevenue);
  const totalRevenue = revenueOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);

  const kpiRevenue = document.getElementById('kpi-total-revenue');
  if (kpiRevenue) kpiRevenue.textContent = formatARS(totalRevenue);

  // 2. Total Orders & Pending in Workshop
  const kpiOrders = document.getElementById('kpi-total-orders');
  if (kpiOrders) kpiOrders.textContent = orders.length;

  const prepCount = orders.filter(o => {
    const st = String(o.status || '').toLowerCase();
    return st.includes('preparación') || st.includes('confirmado') || st.includes('pagado');
  }).length;
  const kpiPendingText = document.getElementById('kpi-pending-orders-text');
  if (kpiPendingText) kpiPendingText.textContent = `${prepCount} pedidos activos / taller`;

  // 3. Average Ticket
  const avgTicket = revenueOrders.length > 0 ? Math.round(totalRevenue / revenueOrders.length) : 0;
  const kpiAvg = document.getElementById('kpi-avg-ticket');
  if (kpiAvg) kpiAvg.textContent = formatARS(avgTicket);

  // 4. Virola Engraving Rate
  const engravedCount = orders.filter(o => o.hasCustomEngraving).length;
  const engRate = orders.length > 0 ? Math.round((engravedCount / orders.length) * 100) : 0;
  const kpiEng = document.getElementById('kpi-engraving-rate');
  if (kpiEng) kpiEng.textContent = `${engRate}%`;
}

function renderCategoryBars() {
  const container = document.getElementById('category-bars-list');
  if (!container) return;

  const orders = getOrders().filter(isOrderCountedAsRevenue);
  const catDefs = [
    { id: 'mates', name: 'Mates', kw: ['mate', 'imperial', 'camionero', 'torpedo', 'algarrobo'] },
    { id: 'termos', name: 'Termos', kw: ['termo', 'stanley', 'media manija'] },
    { id: 'bombillas', name: 'Bombillas & Acc.', kw: ['bombilla', 'pico de loro', 'despolvillador', 'accesorio'] },
    { id: 'equipos', name: 'Equipos & Materas', kw: ['equipo', 'matera', 'bolso', 'canasta', 'set', 'caja'] },
    { id: 'yerbas', name: 'Yerbas', kw: ['yerba'] },
    { id: 'promos', name: 'Promos & Combos', kw: ['promo', 'combo'] }
  ];

  const counts = {};
  catDefs.forEach(c => { counts[c.id] = 0; });
  let totalHits = 0;

  orders.forEach(o => {
    const txt = (Array.isArray(o.items) ? o.items.map(i => i.name).join(' ') : String(o.items || '')).toLowerCase();
    catDefs.forEach(c => {
      if (c.kw.some(k => txt.includes(k))) {
        counts[c.id] += 1;
        totalHits += 1;
      }
    });
  });

  if (totalHits === 0) {
    container.innerHTML = `<div style="font-size: 0.78rem; color: var(--admin-text-muted); padding: 12px 0;">Todavía no hay ventas confirmadas para calcular distribución por categoría.</div>`;
    return;
  }

  const rows = catDefs
    .map(c => ({ name: c.name, pct: (counts[c.id] / totalHits) * 100 }))
    .sort((a, b) => b.pct - a.pct);

  container.innerHTML = rows.map(cat => `
    <div class="minimal-horiz-bar-row">
      <span class="minimal-bar-label" title="${escapeHtml(cat.name)}">${escapeHtml(cat.name)}</span>
      <div class="minimal-bar-track">
        <div class="minimal-bar-fill" style="width: ${cat.pct.toFixed(1)}%; background: var(--admin-text-main);"></div>
      </div>
      <span class="minimal-bar-pct">${cat.pct.toFixed(1)}%</span>
    </div>
  `).join('');
}

function renderPaymentMethods() {
  const container = document.getElementById('payment-methods-list');
  if (!container) return;

  const orders = getOrders();
  const total = orders.length;
  if (total === 0) {
    container.innerHTML = `<div style="font-size: 0.78rem; color: var(--admin-text-muted); padding: 12px 0;">Sin pedidos registrados aún.</div>`;
    return;
  }

  const transferCount = orders.filter(o => String(o.paymentMethod || '').toLowerCase().includes('transfer')).length;
  const mpCount = orders.filter(o => String(o.paymentMethod || '').toLowerCase().includes('mercado')).length;
  const otherCount = Math.max(0, total - transferCount - mpCount);

  const transferPct = (transferCount / total) * 100;
  const mpPct = (mpCount / total) * 100;
  const otherPct = (otherCount / total) * 100;

  const methods = [
    { name: 'Transferencia (10% OFF)', pct: transferPct, color: 'var(--admin-text-main)' },
    { name: 'Mercado Pago', pct: mpPct, color: '#009ee3' },
    { name: 'Tarjeta / Otros', pct: otherPct, color: 'var(--admin-text-muted)' }
  ];

  container.innerHTML = methods.map(m => `
    <div class="minimal-horiz-bar-row">
      <span class="minimal-bar-label" title="${escapeHtml(m.name)}">${escapeHtml(m.name)}</span>
      <div class="minimal-bar-track">
        <div class="minimal-bar-fill" style="width: ${m.pct > 0 ? m.pct.toFixed(1) : 0}%; background: ${m.color}; opacity: ${m.pct > 0 ? 1 : 0.25};"></div>
      </div>
      <span class="minimal-bar-pct">${m.pct.toFixed(1)}%</span>
    </div>
  `).join('');
}

function renderDashboardRecentOrders() {
  const allOrders = getOrders();
  const statusFilter = document.getElementById('dashboard-orders-status-filter')?.value || 'all';
  const filtered = statusFilter === 'all'
    ? allOrders
    : allOrders.filter(o => (o.status || '').toLowerCase().includes(statusFilter.toLowerCase()));

  const orders = filtered.slice(0, 5);
  const tbody = document.getElementById('dashboard-recent-orders-tbody');
  if (!tbody) return;

  if (orders.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; padding: 20px; color: var(--admin-text-muted);">Sin pedidos registrados para este filtro.</td></tr>`;
    return;
  }

  tbody.innerHTML = orders.map(order => {
    const statusStr = String(order.status || 'En preparación');
    const statusLow = statusStr.toLowerCase();
    const itemsStr = Array.isArray(order.items)
      ? order.items.map(it => `${it.quantity || 1}x ${it.name || it.title || 'Producto'}`).join(', ')
      : String(order.items || '');

    let statusClass = 'status-prep';
    let shortStatus = statusStr.split('-')[0].trim();
    if (statusLow.includes('preparación')) {
      statusClass = 'status-prep';
      shortStatus = 'En preparación';
    } else if (statusLow.includes('enviado')) {
      statusClass = 'status-shipped';
      shortStatus = 'Enviado';
    } else if (statusLow.includes('entregado') || statusLow.includes('pagado')) {
      statusClass = 'status-delivered';
      shortStatus = statusLow.includes('pagado') ? 'Pagado' : 'Entregado';
    } else if (statusLow.includes('cancelado') || statusLow.includes('rechazado')) {
      statusClass = 'status-cancelled';
      shortStatus = 'Cancelado';
    }

    const previewItems = itemsStr.substring(0, 46) + (itemsStr.length > 46 ? '...' : '');
    const safeIdJs = escapeJsAttr(order.id);

    return `
      <tr>
        <td><strong class="minimal-order-id">#${escapeHtml(order.id)}</strong></td>
        <td style="color: var(--admin-text-muted); font-size: 0.76rem;">${escapeHtml(order.date || '-')}</td>
        <td><strong>${escapeHtml(order.customerName || 'Cliente')}</strong></td>
        <td>
          <span style="font-size: 0.78rem;">${escapeHtml(previewItems)}</span>
          ${order.hasCustomEngraving ? `<span class="engraving-tag"><i class="fas fa-wand-magic-sparkles"></i> Grabado</span>` : ''}
        </td>
        <td><strong>${formatARS(order.total || 0)}</strong></td>
        <td><span class="badge-stock ${statusClass}">${escapeHtml(shortStatus)}</span></td>
        <td>
          <button type="button" class="btn-table-action" onclick="openOrderDetailModal('${safeIdJs}')" title="Ver Detalle">
            <i class="far fa-eye"></i>
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

// ==========================================================================
// 7. STATS SECTION (Top products, etc.)
// ==========================================================================
function renderStatsSection() {
  const container = document.getElementById('top-products-list');
  if (!container) return;

  const orders = getOrders().filter(isOrderCountedAsRevenue);
  const salesMap = {};

  orders.forEach(o => {
    if (Array.isArray(o.itemsDetail) && o.itemsDetail.length > 0) {
      o.itemsDetail.forEach(it => {
        const key = String(it.name || it.title || 'Producto').trim();
        salesMap[key] = (salesMap[key] || 0) + Math.max(1, Number(it.quantity) || 1);
      });
    } else if (typeof o.items === 'string' && o.items.trim()) {
      o.items.split(',').forEach(part => {
        const m = part.trim().match(/^(\d+)x\s+(.+)$/i);
        const qty = m ? parseInt(m[1], 10) : 1;
        const name = (m ? m[2] : part).trim();
        if (name) salesMap[name] = (salesMap[name] || 0) + qty;
      });
    }
  });

  const sorted = Object.entries(salesMap)
    .map(([name, units]) => ({ name, units }))
    .sort((a, b) => b.units - a.units)
    .slice(0, 5);

  if (sorted.length === 0) {
    container.innerHTML = `<div style="font-size: 0.82rem; color: var(--admin-text-muted); padding: 18px 0; text-align: center;">Aún no hay ventas confirmadas para generar el ranking de productos más vendidos.</div>`;
  } else {
    const maxUnits = sorted[0].units || 1;
    container.innerHTML = sorted.map((item, idx) => {
      const pct = Math.round((item.units / maxUnits) * 100);
      return `
        <div class="bar-row">
          <div class="bar-labels">
            <span><b>#${idx + 1}</b> ${escapeHtml(item.name)}</span>
            <span style="color: var(--admin-leather); font-weight: 800;">${item.units} vendida(s)</span>
          </div>
          <div class="bar-track">
            <div class="bar-fill" style="width: ${pct}%;"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  // Métricas reales de Virola & Grabado calculadas desde pedidos confirmados
  const engContainer = document.getElementById('engraving-metrics-list');
  if (engContainer) {
    const engravedOrders = orders.filter(o => o.hasCustomEngraving);
    const totalEng = engravedOrders.length;
    if (totalEng === 0) {
      engContainer.innerHTML = `<div style="font-size: 0.82rem; color: var(--admin-text-muted); padding: 18px 0; text-align: center;">Aún no hay pedidos con grabado personalizado registrados.</div>`;
    } else {
      const counts = { laser: 0, cincelado: 0, foto: 0 };
      engravedOrders.forEach(o => {
        const tech = String((o.engravingDetails && o.engravingDetails.technique) || '').toLowerCase();
        if (tech.includes('cincel')) counts.cincelado++;
        else if (tech.includes('foto')) counts.foto++;
        else counts.laser++;
      });
      const rows = [
        { icon: 'fa-bolt', color: 'var(--admin-gold)', name: 'Grabado Láser HD', sub: 'Personalización láser de precisión', pct: Math.round((counts.laser / totalEng) * 100) },
        { icon: 'fa-gem', color: 'var(--admin-leather)', name: 'Cincelado Orfebre', sub: 'Grabado artesanal clásico', pct: Math.round((counts.cincelado / totalEng) * 100) },
        { icon: 'fa-award', color: '#2980b9', name: 'Fotograbado Satinado', sub: 'Retratos y logos especiales', pct: Math.round((counts.foto / totalEng) * 100) }
      ];
      engContainer.innerHTML = rows.map(r => `
        <div class="payment-method-row">
          <div class="payment-method-info">
            <div class="payment-method-icon"><i class="fas ${r.icon}" style="color: ${r.color};"></i></div>
            <div>
              <div class="payment-method-name">${r.name}</div>
              <div class="payment-method-sub">${r.sub}</div>
            </div>
          </div>
          <div class="payment-method-stat">
            <div class="payment-method-pct">${r.pct}%</div>
          </div>
        </div>
      `).join('');
    }
  }
}

// ==========================================================================
// 8. USERS MANAGEMENT
// ==========================================================================
function initUsersDB() {
  let users = JSON.parse(localStorage.getItem('mates_rio_users_db'));

  if (!Array.isArray(users) || users.length === 0) {
    users = [
      {
        name: "Administrador General Mates Río",
        email: "matesrio6@gmail.com",
        phone: "3513830111",
        role: "admin"
      }
    ];
    localStorage.setItem('mates_rio_users_db', JSON.stringify(users));
  } else {
    // Asegurar que no queden cuentas de ejemplo y que exista el admin actual
    const cleaned = users.filter(u => u && String(u.email || '').toLowerCase() !== 'juan@ejemplo.com' && String(u.email || '').toLowerCase() !== 'mates.rio6@gmail.com');
    const hasAdmin = cleaned.some(u => String(u.email || '').toLowerCase() === 'matesrio6@gmail.com');
    if (!hasAdmin) {
      cleaned.unshift({
        name: "Administrador General Mates Río",
        email: "matesrio6@gmail.com",
        phone: "3513830111",
        role: "admin"
      });
    }
    if (cleaned.length !== users.length || !hasAdmin) {
      localStorage.setItem('mates_rio_users_db', JSON.stringify(cleaned));
    }
  }
}

function renderUsersTable() {
  const users = JSON.parse(localStorage.getItem('mates_rio_users_db')) || [];
  const orders = getOrders();
  const tbody = document.getElementById('users-table-tbody');
  if (!tbody) return;

  tbody.innerHTML = users.map(u => {
    const userOrdersCount = orders.filter(o => o.customerEmail === u.email).length;
    const isAdmin = u.role === 'admin' || u.role === 'Super Administrador' || u.role === 'Taller & Depósito';

    return `
      <tr>
        <td>
          <div style="display: flex; align-items: center; gap: 8px;">
            <i class="fas ${isAdmin ? 'fa-user-shield' : 'fa-user'}" style="color: ${isAdmin ? 'var(--admin-gold)' : 'var(--admin-leather)'};"></i>
            <strong>${escapeHtml(u.name || 'Usuario')}</strong>
          </div>
        </td>
        <td><code>${escapeHtml(u.email || '')}</code></td>
        <td>${escapeHtml(u.phone || 'Sin registrar')}</td>
        <td>
          <span class="sidebar-badge ${isAdmin ? 'badge-alert' : 'badge-info'}">
            ${isAdmin ? '👑 Administrador' : '👤 Cliente'}
          </span>
        </td>
        <td>
          <strong>${userOrdersCount}</strong> pedido(s)
        </td>
      </tr>
    `;
  }).join('');
}

// ==========================================================================
// 9. AUDIT LOGGING
// ==========================================================================
function logAuditAction(action, detail) {
  let log = JSON.parse(localStorage.getItem('mates_rio_audit_log')) || [];
  
  const entry = {
    date: new Date().toLocaleDateString('es-AR') + ' ' + new Date().toLocaleTimeString('es-AR'),
    user: currentAdminUser ? `${currentAdminUser.name} (${currentAdminUser.role})` : 'Sistema',
    action: action,
    detail: detail
  };

  log.unshift(entry);
  if (log.length > 100) log = log.slice(0, 100);
  localStorage.setItem('mates_rio_audit_log', JSON.stringify(log));
}

function renderAuditTable() {
  const log = JSON.parse(localStorage.getItem('mates_rio_audit_log')) || [];
  const tbody = document.getElementById('audit-table-tbody');
  if (!tbody) return;

  if (log.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; padding: 24px; color: var(--admin-text-muted);">Sin registros de auditoría recientes.</td></tr>`;
    return;
  }

  tbody.innerHTML = log.map(entry => `
    <tr>
      <td style="font-size: 0.74rem; color: var(--admin-text-muted);">${escapeHtml(entry.date || '')}</td>
      <td><strong>${escapeHtml(entry.user || 'Sistema')}</strong></td>
      <td><span class="badge-stock badge-activity-action">${escapeHtml(entry.action || '')}</span></td>
      <td style="font-size: 0.78rem;">${escapeHtml(entry.detail || '')}</td>
    </tr>
  `).join('');
}

function clearAuditLog() {
  if (confirm('¿Deseás vaciar el registro de auditoría?')) {
    // Guardar array vacío para disparar la sincronización en la nube (removeItem no se propaga)
    localStorage.setItem('mates_rio_audit_log', '[]');
    renderAuditTable();
    showAdminToast('Registro de auditoría vaciado');
  }
}

function escapeCsvCell(val) {
  let s = String(val == null ? '' : val);
  // Prevenir CSV Formula Injection en Excel/Sheets (=, +, -, @, tab, CR)
  if (/^[=+\-@\t\r]/.test(s)) {
    s = "'" + s;
  }
  return `"${s.replace(/"/g, '""')}"`;
}

// ==========================================================================
// 10. EXPORT DATA (CSV)
// ==========================================================================
function exportSalesReportCSV() {
  const orders = getOrders();
  if (orders.length === 0) {
    alert('No hay ventas registradas para exportar.');
    return;
  }

  let csv = "\uFEFF"; // UTF-8 BOM for Excel
  csv += "ID Pedido,Fecha,Cliente,Telefono,Email,Items,Total ARS,Metodo Pago,Estado,Grabado Virola\n";

  orders.forEach(o => {
    const itemsStr = Array.isArray(o.items) ? o.items.map(i => `${i.quantity || 1}x ${i.name}`).join(', ') : (o.items || '');
    const row = [
      escapeCsvCell(o.id),
      escapeCsvCell(o.date),
      escapeCsvCell(o.customerName),
      escapeCsvCell(o.customerPhone),
      escapeCsvCell(o.customerEmail),
      escapeCsvCell(itemsStr),
      Number(o.total) || 0,
      escapeCsvCell(o.paymentMethod),
      escapeCsvCell(o.status),
      o.hasCustomEngraving ? 'SI' : 'NO'
    ];
    csv += row.join(',') + '\n';
  });

  downloadCSV(csv, `Mates_Rio_Reporte_Ventas_${new Date().toISOString().slice(0, 10)}.csv`);
  showAdminToast('Reporte de ventas exportado con éxito', 'fa-file-excel');
  logAuditAction('Exportación de Ventas', 'Se descargó el reporte de ventas en CSV.');
}

function exportInventoryCSV() {
  const inv = getInventory();
  const list = Object.values(inv);
  if (list.length === 0) return;

  let csv = "\uFEFF"; // UTF-8 BOM
  csv += "ID,Producto,Categoria,Precio ARS,Stock Actual,Alerta Minima,Estado\n";

  list.forEach(p => {
    const status = p.stock === 0 ? 'AGOTADO' : (p.stock <= p.minStock ? 'BAJO STOCK' : 'NORMAL');
    const row = [
      escapeCsvCell(p.id),
      escapeCsvCell(p.name),
      escapeCsvCell(p.category),
      Number(p.price) || 0,
      Number(p.stock) || 0,
      Number(p.minStock) || 0,
      status
    ];
    csv += row.join(',') + '\n';
  });

  downloadCSV(csv, `Mates_Rio_Inventario_Stock_${new Date().toISOString().slice(0, 10)}.csv`);
  showAdminToast('Reporte de inventario exportado con éxito', 'fa-file-csv');
  logAuditAction('Exportación de Inventario', 'Se descargó el reporte de stock en CSV.');
}

function downloadCSV(csvContent, fileName) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ==========================================================================
// 11. TOAST NOTIFICATIONS
// ==========================================================================
function showAdminToast(message, icon = 'fa-info-circle') {
  const container = document.getElementById('admin-toast-box');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = 'admin-toast';
  toast.innerHTML = `<i class="fas ${icon}" style="color: var(--admin-gold);"></i> <span>${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(30px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// ==========================================================================
// 12. COMPRAS A PROVEEDORES (COSTOS & TALLER)
// ==========================================================================
let purchasesSearchQuery = '';
let purchasesCategoryFilter = 'all';
let purchasesStatusFilter = 'all';

function handlePurchasesFilterChange() {
  purchasesSearchQuery = (document.getElementById('purchases-search-input')?.value || '').toLowerCase().trim();
  purchasesCategoryFilter = document.getElementById('purchases-category-filter')?.value || 'all';
  purchasesStatusFilter = document.getElementById('purchases-status-filter')?.value || 'all';
  renderPurchasesSection();
}

function resetPurchasesFilters() {
  purchasesSearchQuery = '';
  purchasesCategoryFilter = 'all';
  purchasesStatusFilter = 'all';
  const searchIn = document.getElementById('purchases-search-input');
  if (searchIn) searchIn.value = '';
  const catIn = document.getElementById('purchases-category-filter');
  if (catIn) catIn.value = 'all';
  const statIn = document.getElementById('purchases-status-filter');
  if (statIn) statIn.value = 'all';
  renderPurchasesSection();
}

function togglePurchaseStatus(id) {
  const purchases = typeof getSupplierPurchases === 'function' ? getSupplierPurchases() : [];
  const p = purchases.find(item => item.id === id);
  if (!p) return;

  if (p.status === 'Recibido') {
    p.status = 'Pendiente';
  } else if (p.status === 'Pendiente') {
    p.status = 'En Camino';
  } else {
    p.status = 'Recibido';
  }

  saveSupplierPurchases(purchases);
  renderPurchasesSection();
  showAdminToast(`Estado de compra ${p.id}: ${p.status}`, 'fa-truck-ramp-box');
}

function renderPurchasesSection() {
  const allPurchases = typeof getSupplierPurchases === 'function' ? getSupplierPurchases() : [];
  const tbody = document.getElementById('purchases-table-tbody');
  
  // Calculate KPIs over all purchases
  let totalCost = 0;
  let totalUnits = 0;
  let pendingCount = 0;

  allPurchases.forEach(p => {
    totalCost += Number(p.totalCost || (p.quantity * p.unitCost) || 0);
    totalUnits += Number(p.quantity || 0);
    if (p.status !== 'Recibido') pendingCount++;
  });

  const kpiTotal = document.getElementById('kpi-purchases-total');
  const kpiUnits = document.getElementById('kpi-purchases-units');
  const kpiPending = document.getElementById('kpi-purchases-pending');

  if (kpiTotal) kpiTotal.textContent = formatARS(totalCost);
  if (kpiUnits) kpiUnits.textContent = `${totalUnits} un.`;
  if (kpiPending) kpiPending.textContent = `${pendingCount} lotes`;

  if (!tbody) return;

  // Filter purchases
  const filtered = allPurchases.filter(p => {
    const matchesSearch = !purchasesSearchQuery || 
      (p.supplier || '').toLowerCase().includes(purchasesSearchQuery) ||
      (p.item || '').toLowerCase().includes(purchasesSearchQuery) ||
      (p.id || '').toLowerCase().includes(purchasesSearchQuery) ||
      (p.notes || '').toLowerCase().includes(purchasesSearchQuery);
      
    const matchesCategory = purchasesCategoryFilter === 'all' || p.category === purchasesCategoryFilter;
    const matchesStatus = purchasesStatusFilter === 'all' || p.status === purchasesStatusFilter;
    
    return matchesSearch && matchesCategory && matchesStatus;
  });

  const countEl = document.getElementById('purchases-count-label');
  if (countEl) {
    countEl.textContent = filtered.length === allPurchases.length
      ? `${allPurchases.length} ${allPurchases.length === 1 ? 'compra' : 'compras'}`
      : `${filtered.length} de ${allPurchases.length} compras`;
  }

  if (allPurchases.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="10">
          <div class="pro-empty-state">
            <div class="pro-empty-icon"><i class="fas fa-truck-ramp-box"></i></div>
            <p class="pro-empty-title">Sin compras registradas</p>
            <p class="pro-empty-desc">Registrá tus compras de insumos y lotes para llevar el control de costos del taller.</p>
            <button type="button" class="pro-btn-primary" onclick="openCreatePurchaseModal()" style="margin-top: 6px;">
              <i class="fas fa-plus"></i> Registrar primera compra
            </button>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="10">
          <div class="pro-empty-state">
            <div class="pro-empty-icon"><i class="fas fa-search"></i></div>
            <p class="pro-empty-title">Sin resultados para estos filtros</p>
            <p class="pro-empty-desc">Probá con otro término de búsqueda o restablecé los filtros.</p>
            <button type="button" class="pro-btn-secondary" onclick="resetPurchasesFilters()" style="margin-top: 6px;">
              <i class="fas fa-rotate-left"></i> Restablecer filtros
            </button>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered.map(p => {
    const statusLow = String(p.status || '').toLowerCase();
    const isRecibido = statusLow.includes('recibido');
    const isCamino = statusLow.includes('camino');
    const pillClass = isRecibido ? 'is-received' : (isCamino ? 'is-transit' : 'is-pending');
    const statusIcon = isRecibido ? 'fa-check' : (isCamino ? 'fa-truck' : 'fa-clock');
    const safeIdJs = escapeJsAttr(p.id);

    return `
      <tr>
        <td><span class="pro-code-chip">${escapeHtml(p.id || '')}</span></td>
        <td style="color: #71717a; white-space: nowrap;">${escapeHtml(p.date || '-')}</td>
        <td><span class="pro-cell-primary">${escapeHtml(p.supplier || '-')}</span></td>
        <td>
          <span class="pro-cell-primary">${escapeHtml(p.item || '-')}</span>
          ${p.notes ? `<span class="pro-cell-secondary"><i class="fas fa-file-invoice" style="opacity: 0.65; margin-right: 3px;"></i>${escapeHtml(p.notes)}</span>` : ''}
        </td>
        <td><span class="pro-cat-pill">${escapeHtml(p.category || 'General')}</span></td>
        <td class="is-num" style="font-weight: 600;">${Number(p.quantity) || 0} un.</td>
        <td class="is-num" style="color: #52525b;">${formatARS(p.unitCost || 0)}</td>
        <td class="is-num"><span class="pro-amount-strong">${formatARS(p.totalCost || 0)}</span></td>
        <td>
          <button type="button" class="pro-status-pill ${pillClass}" onclick="togglePurchaseStatus('${safeIdJs}')" title="Clic para cambiar estado (Pendiente → En Camino → Recibido)">
            <i class="fas ${statusIcon}" style="font-size: 0.62rem;"></i>
            <span>${escapeHtml(p.status || 'Pendiente')}</span>
          </button>
        </td>
        <td class="is-center">
          <button type="button" class="pro-icon-btn is-danger" onclick="deletePurchase('${safeIdJs}')" title="Eliminar compra">
            <i class="fas fa-trash-can"></i>
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

function openCreatePurchaseModal() {
  const modal = document.getElementById('new-purchase-modal');
  if (!modal) return;
  const form = document.getElementById('new-purchase-form');
  if (form) form.reset();
  calculatePurchaseTotal();
  modal.classList.add('active');
}

function closeCreatePurchaseModal() {
  const modal = document.getElementById('new-purchase-modal');
  if (!modal) return;
  modal.classList.remove('active');
}

function calculatePurchaseTotal() {
  const qty = parseInt(document.getElementById('purchase-qty')?.value, 10) || 0;
  const cost = parseInt(document.getElementById('purchase-unit-cost')?.value, 10) || 0;
  const totalDisplay = document.getElementById('purchase-total-display');
  if (totalDisplay) {
    totalDisplay.textContent = formatARS(qty * cost);
  }
}

function handleCreatePurchase() {
  const supplier = document.getElementById('purchase-supplier')?.value.trim();
  const item = document.getElementById('purchase-item')?.value.trim();
  const category = document.getElementById('purchase-category')?.value;
  const status = document.getElementById('purchase-status')?.value;
  const qty = parseInt(document.getElementById('purchase-qty')?.value, 10);
  const unitCost = parseInt(document.getElementById('purchase-unit-cost')?.value, 10);
  const notes = document.getElementById('purchase-notes')?.value.trim();

  if (!supplier || !item || isNaN(qty) || qty <= 0 || isNaN(unitCost) || unitCost <= 0) {
    alert('Por favor completá los campos obligatorios de la compra con valores válidos.');
    return;
  }

  const purchases = typeof getSupplierPurchases === 'function' ? getSupplierPurchases() : [];
  const newPurchase = {
    id: `COM-${Date.now().toString().slice(-4)}`,
    date: new Date().toISOString().slice(0, 10),
    supplier,
    item,
    category,
    quantity: qty,
    unitCost,
    totalCost: qty * unitCost,
    status,
    notes: notes || ''
  };

  purchases.unshift(newPurchase);
  if (typeof saveSupplierPurchases === 'function') {
    saveSupplierPurchases(purchases);
  }

  closeCreatePurchaseModal();
  renderPurchasesSection();
  logAuditAction('Registro de Compra', `Compra ${newPurchase.id} a ${supplier}: ${qty} un. de ${item} (${formatARS(newPurchase.totalCost)})`);
  showAdminToast(`¡Compra registrada con éxito!`, 'fa-truck-ramp-box');
}

function deletePurchase(purchaseId) {
  if (!confirm(`¿Deseás eliminar la compra ${purchaseId}?`)) return;
  let purchases = typeof getSupplierPurchases === 'function' ? getSupplierPurchases() : [];
  purchases = purchases.filter(p => p.id !== purchaseId);
  if (typeof saveSupplierPurchases === 'function') {
    saveSupplierPurchases(purchases);
  }
  renderPurchasesSection();
  showAdminToast(`Registro de compra eliminado`, 'fa-trash-alt');
}

// ==========================================================================
// 13. DISEÑO & GESTIÓN DEL INICIO WEB (BANNERS, CATEGORÍAS & ANUNCIOS)
// ==========================================================================
let currentDesignTab = 'slides';

function switchDesignTab(tabName) {
  currentDesignTab = tabName;

  document.querySelectorAll('.home-design-tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.id === `tab-btn-${tabName}`);
  });

  const panels = ['slides', 'categories', 'occasions'];
  panels.forEach(p => {
    const panel = document.getElementById(`design-panel-${p}`);
    if (panel) {
      if (p === tabName) {
        panel.style.display = 'block';
        panel.classList.add('active');
      } else {
        panel.style.display = 'none';
        panel.classList.remove('active');
      }
    }
  });

  if (tabName === 'slides') renderAdminSlidesList();
  if (tabName === 'categories') renderAdminCategoriesGrid();
  populateCategorySelects();
  if (tabName === 'occasions') renderOccasionSettings();
}

function renderHomeDesignSection() {
  switchDesignTab(currentDesignTab || 'slides');
}

// --- 13.1 HERO BANNERS ---
function renderAdminSlidesList() {
  const container = document.getElementById('admin-slides-list');
  if (!container) return;

  const slides = typeof getActiveHomeSlides === 'function' ? getActiveHomeSlides() : [];

  if (slides.length === 0) {
    container.innerHTML = `<p style="grid-column: 1/-1; text-align: center; color: var(--admin-text-muted);">Sin slides configurados. Hacé clic en "Agregar Nuevo Banner".</p>`;
    return;
  }

  container.innerHTML = slides.map((slide, idx) => `
    <div class="admin-slide-card">
      <div class="admin-slide-img-wrap">
        <img src="${slide.image}" alt="${slide.title}" class="admin-slide-img" />
        <span class="admin-slide-order-badge">Banner #${idx + 1}</span>
        ${slide.tag ? `<span class="admin-slide-tag-pill">${slide.tag}</span>` : ''}
      </div>
      <div class="admin-slide-body">
        <div>
          <h4 class="admin-slide-title">${slide.title}</h4>
          <p class="admin-slide-desc">${slide.subtitle || ''}</p>
          <div class="admin-slide-link-pill">
            <i class="fas fa-link"></i> ${slide.btnText || 'Ver Más'} <span>(${slide.btnLink || 'index.html'})</span>
          </div>
        </div>
        <div class="admin-slide-actions">
          <button type="button" class="btn-admin btn-admin-outline" style="padding: 6px 14px; font-size: 0.78rem;" onclick="openEditSlideModal('${slide.id}')">
            <i class="fas fa-edit"></i> Editar
          </button>
          <button type="button" class="btn-admin btn-admin-danger" style="padding: 6px 12px; font-size: 0.78rem;" onclick="deleteSlide('${slide.id}')" title="Eliminar banner">
            <i class="fas fa-trash-alt"></i>
          </button>
        </div>
      </div>
    </div>
  `).join('');
}

function openAddSlideModal() {
  const modal = document.getElementById('slide-modal');
  if (!modal) return;
  const form = document.getElementById('slide-editor-form');
  if (form) form.reset();
  const idEl = document.getElementById('slide-id');
  if (idEl) idEl.value = '';
  const preview = document.getElementById('slide-img-preview');
  if (preview) preview.src = 'assets/images/banner_1.jpg';
  modal.classList.add('active');
}

function openEditSlideModal(slideId) {
  const slides = typeof getActiveHomeSlides === 'function' ? getActiveHomeSlides() : [];
  const slide = slides.find(s => s.id === slideId);
  if (!slide) return;

  const idEl = document.getElementById('slide-id');
  if (idEl) idEl.value = slide.id;

  const titleEl = document.getElementById('slide-title-input');
  if (titleEl) titleEl.value = slide.title || '';

  const subtitleEl = document.getElementById('slide-subtitle-input');
  if (subtitleEl) subtitleEl.value = slide.subtitle || '';

  const tagEl = document.getElementById('slide-tag-input');
  if (tagEl) tagEl.value = slide.tag || '';

  const btnTextEl = document.getElementById('slide-btn-text');
  if (btnTextEl) btnTextEl.value = slide.btnText || '';

  const btnLinkEl = document.getElementById('slide-btn-link');
  if (btnLinkEl) btnLinkEl.value = slide.btnLink || '';

  const imgUrlEl = document.getElementById('slide-img-url');
  if (imgUrlEl) imgUrlEl.value = slide.image || '';

  const preview = document.getElementById('slide-img-preview');
  if (preview) preview.src = slide.image || 'assets/images/banner_1.jpg';

  const modal = document.getElementById('slide-modal');
  if (modal) modal.classList.add('active');
}

function closeSlideModal() {
  const modal = document.getElementById('slide-modal');
  if (!modal) return;
  modal.classList.remove('active');
}

function handleSlideFileSelect(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    const url = e.target.result;
    const preview = document.getElementById('slide-img-preview');
    const input = document.getElementById('slide-img-url');
    if (preview) preview.src = url;
    if (input) input.value = url;
  };
  reader.readAsDataURL(file);
}

function saveSlideForm() {
  const id = document.getElementById('slide-id')?.value;
  const title = document.getElementById('slide-title-input')?.value.trim();
  const subtitle = document.getElementById('slide-subtitle-input')?.value.trim();
  const tag = document.getElementById('slide-tag-input')?.value.trim();
  const btnText = document.getElementById('slide-btn-text')?.value.trim();
  const btnLink = document.getElementById('slide-btn-link')?.value.trim();
  const imgUrl = document.getElementById('slide-img-url')?.value.trim() || document.getElementById('slide-img-preview')?.src;

  if (!title) {
    alert('Por favor completá el título del banner.');
    return;
  }

  let slides = typeof getActiveHomeSlides === 'function' ? getActiveHomeSlides() : [];

  if (id) {
    const s = slides.find(x => x.id === id);
    if (s) {
      s.title = title;
      s.subtitle = subtitle;
      s.tag = tag;
      s.btnText = btnText;
      s.btnLink = btnLink;
      if (imgUrl) s.image = imgUrl;
    }
  } else {
    slides.push({
      id: `slide-${Date.now()}`,
      title,
      subtitle,
      tag: tag || 'Novedad',
      badge: '',
      btnText: btnText || 'Ver Catálogo',
      btnLink: btnLink || 'catalogo.html',
      image: imgUrl || 'assets/images/banner_1.jpg'
    });
  }

  if (typeof saveActiveHomeSlides === 'function') {
    saveActiveHomeSlides(slides);
  }

  closeSlideModal();
  renderAdminSlidesList();
  showAdminToast('¡Banner del carrusel guardado con éxito!', 'fa-images');
  logAuditAction('Diseño Web', `Banner de inicio "${title}" actualizado/creado.`);
}

function deleteSlide(slideId) {
  let slides = typeof getActiveHomeSlides === 'function' ? getActiveHomeSlides() : [];
  if (slides.length <= 1) {
    alert('Debe quedar al menos 1 banner en el carrusel de inicio.');
    return;
  }
  if (!confirm('¿Deseás eliminar este banner del inicio?')) return;
  slides = slides.filter(s => s.id !== slideId);
  if (typeof saveActiveHomeSlides === 'function') {
    saveActiveHomeSlides(slides);
  }
  renderAdminSlidesList();
  showAdminToast('Banner eliminado del carrusel', 'fa-trash-alt');
}

// --- 13.2 CATEGORÍAS & SUBCATEGORÍAS ---
let currentEditingCatId = null;
let currentEditingSubcats = [];

function renderAdminCategoriesGrid() {
  const container = document.getElementById('admin-categories-editor-grid');
  if (!container) return;

  const categories = typeof getActiveCategories === 'function' ? getActiveCategories() : (typeof CATEGORIES_DATA !== 'undefined' ? CATEGORIES_DATA : []);

  container.innerHTML = categories.map(cat => {
    const subcats = Array.isArray(cat.subcategories) ? cat.subcategories : [];
    const isHomeVisible = cat.showOnHome !== false;
    return `
      <div class="admin-category-card">
        <div class="admin-cat-img-wrap">
          <img src="${cat.image || 'assets/images/cat_accesorios.jpg'}" alt="${cat.name}" class="admin-cat-img" onerror="this.src='assets/images/cat_accesorios.jpg'" />
          ${cat.badge ? `<span class="admin-cat-badge-pill">${cat.badge}</span>` : ''}
          <div class="admin-cat-overlay-title">
            ${cat.name}
          </div>
        </div>
        <div class="admin-cat-body">
          <div>
            <div style="margin-bottom: 8px;">
              <span class="badge-stock ${isHomeVisible ? 'stock-good' : 'stock-out'}" style="font-size: 0.68rem; display: inline-flex; align-items: center; gap: 4px; padding: 3px 8px; border-radius: 4px;">
                ${isHomeVisible ? '<i class="fas fa-home"></i> En Inicio y Catálogo' : '<i class="fas fa-filter"></i> Solo en Catálogo y Filtros'}
              </span>
            </div>
            <div class="admin-cat-label-sub">
              <i class="fas fa-layer-group"></i> ${cat.label || cat.subtitle || 'Sin subtítulo'}
            </div>
            <div class="admin-cat-subcats-count">
              Subcategorías activas (${subcats.length}):
            </div>
            <div class="admin-cat-chips-list">
              ${subcats.length > 0 ? subcats.map(sc => `<span class="admin-subcat-chip">${sc}</span>`).join('') : '<span style="font-size: 0.72rem; color: var(--admin-text-muted);">Sin subcategorías</span>'}
            </div>
          </div>
          <button type="button" class="btn-admin btn-admin-gold" style="width: 100%; justify-content: center; font-size: 0.82rem; margin-top: 10px;" onclick="openCategoryModal('${cat.id}')">
            <i class="fas fa-pen-to-square"></i> Editar Categoría & Subcategorías
          </button>
        </div>
      </div>
    `;
  }).join('');
}

function openCreateCategoryModal() {
  currentEditingCatId = '__new__';
  const modalTitle = document.getElementById('cat-modal-title');
  if (modalTitle) modalTitle.innerHTML = '<i class="fas fa-plus" style="color: var(--admin-gold);"></i> Agregar Nueva Categoría';
  
  const idEl = document.getElementById('cat-edit-id');
  if (idEl) idEl.value = '';

  const nameEl = document.getElementById('cat-edit-name');
  if (nameEl) nameEl.value = '';

  const badgeEl = document.getElementById('cat-edit-badge');
  if (badgeEl) badgeEl.value = '';

  const labelEl = document.getElementById('cat-edit-label');
  if (labelEl) labelEl.value = '';

  const imgEl = document.getElementById('cat-edit-image');
  if (imgEl) imgEl.value = 'assets/images/cat_accesorios.jpg';

  const showHomeEl = document.getElementById('cat-edit-show-on-home');
  if (showHomeEl) showHomeEl.checked = false; // Por defecto: no en el inicio, tal como pidió el cliente

  const deleteBtn = document.getElementById('btn-delete-cat');
  if (deleteBtn) deleteBtn.style.display = 'none';

  currentEditingSubcats = [];
  renderCatSubcatsChips();

  const modal = document.getElementById('category-editor-modal');
  if (modal) modal.classList.add('active');
}

function openCategoryModal(catId) {
  currentEditingCatId = catId;
  const categories = typeof getActiveCategories === 'function' ? getActiveCategories() : (typeof CATEGORIES_DATA !== 'undefined' ? CATEGORIES_DATA : []);
  const cat = categories.find(c => c.id === catId);
  if (!cat) return;

  const modalTitle = document.getElementById('cat-modal-title');
  if (modalTitle) modalTitle.innerHTML = `<i class="fas fa-pen-to-square" style="color: var(--admin-gold);"></i> Modificar Categoría: ${cat.name}`;

  const idEl = document.getElementById('cat-edit-id');
  if (idEl) idEl.value = cat.id;

  const nameEl = document.getElementById('cat-edit-name');
  if (nameEl) nameEl.value = cat.name || '';

  const badgeEl = document.getElementById('cat-edit-badge');
  if (badgeEl) badgeEl.value = cat.badge || '';

  const labelEl = document.getElementById('cat-edit-label');
  if (labelEl) labelEl.value = cat.label || cat.subtitle || '';

  const imgEl = document.getElementById('cat-edit-image');
  if (imgEl) imgEl.value = cat.image || 'assets/images/cat_accesorios.jpg';

  const showHomeEl = document.getElementById('cat-edit-show-on-home');
  if (showHomeEl) showHomeEl.checked = cat.showOnHome !== false;

  const deleteBtn = document.getElementById('btn-delete-cat');
  if (deleteBtn) {
    deleteBtn.style.display = categories.length > 1 ? 'inline-flex' : 'none';
  }

  currentEditingSubcats = Array.isArray(cat.subcategories) ? [...cat.subcategories] : [];
  renderCatSubcatsChips();

  const modal = document.getElementById('category-editor-modal');
  if (modal) modal.classList.add('active');
}

function closeCategoryModal() {
  const modal = document.getElementById('category-editor-modal');
  if (!modal) return;
  modal.classList.remove('active');
  currentEditingCatId = null;
}

function renderCatSubcatsChips() {
  const container = document.getElementById('cat-edit-subcats-container');
  if (!container) return;

  if (currentEditingSubcats.length === 0) {
    container.innerHTML = '<span style="font-size: 0.78rem; color: var(--admin-text-muted);">Sin subcategorías cargadas. Agregá una arriba.</span>';
    return;
  }

  container.innerHTML = currentEditingSubcats.map((sc, idx) => `
    <span class="admin-subcat-chip-interactive">
      ${sc}
      <button type="button" onclick="removeSubcatChip(${idx})" aria-label="Eliminar subcategoría">
        <i class="fas fa-times"></i>
      </button>
    </span>
  `).join('');
}

function addNewSubcatChip() {
  const input = document.getElementById('new-subcat-input');
  if (!input) return;
  const val = input.value.trim();
  if (!val) return;
  if (!currentEditingSubcats.includes(val)) {
    currentEditingSubcats.push(val);
    renderCatSubcatsChips();
  }
  input.value = '';
}

function removeSubcatChip(idx) {
  currentEditingSubcats.splice(idx, 1);
  renderCatSubcatsChips();
}

function saveCategoryEdits() {
  const name = document.getElementById('cat-edit-name')?.value.trim();
  const badge = document.getElementById('cat-edit-badge')?.value.trim();
  const label = document.getElementById('cat-edit-label')?.value.trim();
  const image = document.getElementById('cat-edit-image')?.value.trim() || 'assets/images/cat_accesorios.jpg';
  const showOnHome = document.getElementById('cat-edit-show-on-home')?.checked || false;

  if (!name) {
    alert('El nombre de la categoría es obligatorio.');
    return;
  }

  let categories = typeof getActiveCategories === 'function' ? [...getActiveCategories()] : [...CATEGORIES_DATA];

  if (currentEditingCatId === '__new__') {
    let baseId = name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
    if (!baseId) baseId = 'cat_' + Date.now();
    let uniqueId = baseId;
    let counter = 1;
    while (categories.some(c => c.id === uniqueId)) {
      uniqueId = `${baseId}_${counter++}`;
    }

    const newCat = {
      id: uniqueId,
      name: name,
      subtitle: label || '',
      label: label || '',
      badge: badge || '',
      image: image,
      subcategories: [...currentEditingSubcats],
      showOnHome: showOnHome,
      custom: true
    };
    categories.push(newCat);
    logAuditAction('Diseño Web', `Se agregó la nueva categoría "${name}" (ID: ${uniqueId}, En Inicio: ${showOnHome ? 'Sí' : 'No'}).`);
    showAdminToast(`Categoría "${name}" creada con éxito`, 'fa-plus');
  } else {
    const cat = categories.find(c => c.id === currentEditingCatId);
    if (cat) {
      cat.name = name;
      cat.badge = badge;
      cat.label = label;
      cat.subtitle = label;
      cat.image = image;
      cat.subcategories = [...currentEditingSubcats];
      cat.showOnHome = showOnHome;
      logAuditAction('Diseño Web', `Categoría "${name}" y sus subcategorías fueron modificadas.`);
      showAdminToast(`Categoría "${name}" actualizada correctamente`, 'fa-tags');
    }
  }

  if (typeof saveActiveCategories === 'function') {
    saveActiveCategories(categories);
  }

  closeCategoryModal();
  renderAdminCategoriesGrid();
  populateCategorySelects();
}

function deleteCurrentCategory() {
  if (!currentEditingCatId || currentEditingCatId === '__new__') return;
  let categories = typeof getActiveCategories === 'function' ? [...getActiveCategories()] : [...CATEGORIES_DATA];
  const cat = categories.find(c => c.id === currentEditingCatId);
  if (!cat) return;

  if (!confirm(`¿Estás seguro de que deseás eliminar la categoría "${cat.name}"? Los productos asociados deberán ser reclasificados.`)) {
    return;
  }

  categories = categories.filter(c => c.id !== currentEditingCatId);
  if (typeof saveActiveCategories === 'function') {
    saveActiveCategories(categories);
  }

  closeCategoryModal();
  renderAdminCategoriesGrid();
  populateCategorySelects();
  logAuditAction('Diseño Web', `Se eliminó la categoría "${cat.name}".`);
  showAdminToast(`Categoría "${cat.name}" eliminada`, 'fa-trash-can');
}

function populateCategorySelects() {
  const categories = typeof getActiveCategories === 'function' ? getActiveCategories() : (typeof CATEGORIES_DATA !== 'undefined' ? CATEGORIES_DATA : []);
  
  // 1. Selector de nuevo producto
  const newCatSelect = document.getElementById('new-prod-category');
  if (newCatSelect) {
    const currentVal = newCatSelect.value;
    newCatSelect.innerHTML = categories.map(c => `
      <option value="${c.id}">${c.name}${c.label ? ' - ' + c.label : ''}</option>
    `).join('');
    if (currentVal && categories.some(c => c.id === currentVal)) {
      newCatSelect.value = currentVal;
    }
  }

  // 2. Selector de editar producto
  const editCatSelect = document.getElementById('edit-prod-category');
  if (editCatSelect) {
    const currentVal = editCatSelect.value;
    editCatSelect.innerHTML = categories.map(c => `
      <option value="${c.id}">${c.name}${c.label ? ' - ' + c.label : ''}</option>
    `).join('');
    if (currentVal && categories.some(c => c.id === currentVal)) {
      editCatSelect.value = currentVal;
    }
  }

  // 3. Filtro de inventario
  const invCatFilter = document.getElementById('inventory-cat-filter');
  if (invCatFilter) {
    const currentVal = invCatFilter.value;
    invCatFilter.innerHTML = `
      <option value="all">Todas las Categorías</option>
      ${categories.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}
    `;
    if (currentVal) invCatFilter.value = currentVal;
  }
}

// --- 13.3 ANUNCIO DE FECHAS ESPECIALES & UBICACIÓN WEB ---
const OCCASION_PRESETS = {
  mother: {
    theme: 'mother',
    badge: '🌸 DÍA DE LA MADRE',
    title: '¡Especial Día de la Madre! Grabado personalizado de regalo',
    subtitle: 'Hasta 3 cuotas sin interés y 10% OFF extra con transferencia',
    btnText: 'Ver Regalos Materos 👉',
    btnLink: 'promos.html',
    position: 'top-bar'
  },
  father: {
    theme: 'father',
    badge: '🎩 DÍA DEL PADRE',
    title: '¡Homenajeá a Papá con un Mate Imperial de Colección!',
    subtitle: 'Envíos express a todo el país y caja de regalo incluida',
    btnText: 'Elegir su Mate 👉',
    btnLink: 'catalogo.html',
    position: 'top-bar'
  },
  revolucion: {
    theme: 'patria',
    badge: '☀️ 25 DE MAYO • REVOLUCIÓN',
    title: '¡Viva la Patria! Edición Especial con Virolas del Sol de Mayo',
    subtitle: 'Mates artesanales en alpaca maciza con grabado patriótico bonificado',
    btnText: 'Ver Colección Criolla 👉',
    btnLink: 'catalogo.html',
    position: 'after-hero'
  },
  independencia: {
    theme: 'patria',
    badge: '🇦🇷 9 DE JULIO • INDEPENDENCIA',
    title: '¡Celebrá la Independencia Argentina con Mates Río!',
    subtitle: 'Hasta 3 cuotas sin interés y envíos a todo el territorio nacional',
    btnText: 'Ver Mates Patrios 👉',
    btnLink: 'catalogo.html',
    position: 'after-hero'
  },
  diamate: {
    theme: 'mate',
    badge: '🧉 30 DE NOVIEMBRE • DÍA DEL MATE',
    title: '¡Día Nacional del Mate! Homenaje al Ritual más Grande de Argentina',
    subtitle: 'Descuentos exclusivos en Mates Imperiales, Torpedos y Termos de Colección',
    btnText: 'Festejar con Mates Río 👉',
    btnLink: 'promos.html',
    position: 'before-custom'
  },
  tradicion: {
    theme: 'mate',
    badge: '🐎 10 DE NOVIEMBRE • TRADICIÓN',
    title: '¡Día de la Tradición Gauchesca! Platería Criolla & Cuero Vacuno',
    subtitle: 'Piezas únicas cinceladas por maestros artesanos cordobeses',
    btnText: 'Descubrir Tradición 👉',
    btnLink: 'catalogo.html',
    position: 'after-hero'
  },
  campeones: {
    theme: 'seleccion',
    badge: '⭐⭐⭐ CAMPEONES DEL MUNDO',
    title: '¡Pasión Albiceleste! Grabado de las 3 Estrellas y Escudo AFA',
    subtitle: 'Llevá la gloria eterna en la virola de tu mate imperial',
    btnText: 'Personalizar con Estrellas 👉',
    btnLink: 'personaliza-tu-mate.html',
    position: 'before-custom'
  },
  primavera: {
    theme: 'primavera',
    badge: '🌸 21 DE SEPTIEMBRE • PRIMAVERA',
    title: '¡Llegó la Primavera & Día del Estudiante! Salí a la plaza bien equipado',
    subtitle: 'Combos con termo, mate y bolso matero con 20% OFF',
    btnText: 'Ver Combos de Primavera 👉',
    btnLink: 'promos.html',
    position: 'after-hero'
  },
  halloween: {
    theme: 'halloween',
    badge: '🎃 HALLOWEEN MATERO',
    title: '¡Edición Noche Criolla! Descuentos embrujados en Mates Seleccionados',
    subtitle: 'Aprovechá hasta agotar stock de lotes especiales',
    btnText: 'Aprovechar Ofertas 👉',
    btnLink: 'catalogo.html',
    position: 'top-bar'
  },
  christmas: {
    theme: 'christmas',
    badge: '🎄 NAVIDAD & AÑO NUEVO',
    title: '¡Celebrá las Fiestas con Mates Río! 15% OFF en Combos',
    subtitle: 'Regalos únicos hechos a mano en las Sierras Chicas de Córdoba',
    btnText: 'Ver Promociones 👉',
    btnLink: 'promos.html',
    position: 'top-bar'
  },
  cyber: {
    theme: 'cyber',
    badge: '⚡ BLACK FRIDAY MATERO',
    title: '¡Cyber & Black Days! Hasta 30% OFF y 3 cuotas sin interés',
    subtitle: 'La mejor orfebrería criolla con precios irrepetibles',
    btnText: 'Comprar Ahora 👉',
    btnLink: 'catalogo.html',
    position: 'top-bar'
  },
  custom: {
    theme: 'custom',
    badge: '⭐ EDICIÓN ESPECIAL',
    title: '¡Nueva Colección 2026 de Mates Río!',
    subtitle: 'Calabaza gruesa, cuero legítimo y orfebrería de alpaca',
    btnText: 'Descubrir Novedades 👉',
    btnLink: 'catalogo.html',
    position: 'top-bar'
  }
};

const OCCASION_EMOJIS = {
  halloween: ['🎃', '👻', '🦇', '🕷️', '🕸️', '🍬', '🧙', '🕯️', '🔮', '💀', '🌙', '🍂', '🍁', '🧟'],
  christmas: ['🎄', '🎅', '🎁', '⭐', '❄️', '🍾', '🥂', '🔔', '🦌', '✨', '☃️', '🌟', '🎊', '🎉'],
  patria:    ['🇦🇷', '☀️', '🧉', '🐎', '🥩', '🎸', '🏆', '⭐', '🎖️', '🌾', '⛰️', '🦅', '🥇', '📜'],
  mate:      ['🧉', '🌿', '🪵', '🔥', '🫖', '🍃', '☀️', '🤠', '🐴', '🐄', '🏡', '🇦🇷', '💧', '🌾'],
  mother:    ['🌸', '💐', '🌷', '🌹', '🌺', '💖', '👑', '💝', '🌼', '🌻', '🎁', '✨', '❤️', '🎀'],
  father:    ['🎩', '👔', '💼', '👑', '🕶️', '🧔', '🎯', '🛠️', '🏆', '⌚', '👞', '⭐', '☕', '🍺'],
  cyber:     ['⚡', '🔥', '💥', '🏷️', '🛍️', '💰', '🚀', '⏰', '🛒', '💯', '💳', '🎁', '📦', '💸']
};

let currentEmojiCategory = 'halloween';

function renderOccasionEmojiPalette(catKey = 'halloween') {
  currentEmojiCategory = catKey;
  const container = document.getElementById('occasion-emoji-grid');
  if (!container) return;

  const list = OCCASION_EMOJIS[catKey] || OCCASION_EMOJIS.halloween;
  container.innerHTML = list.map(emoji => `
    <button type="button" class="occasion-emoji-item" onclick="insertOccasionEmoji('${emoji}')" title="Insertar ${emoji}">
      ${emoji}
    </button>
  `).join('');

  // Update category buttons active state
  document.querySelectorAll('.occasion-emoji-cat-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('onclick')?.includes(catKey));
  });
}

function switchEmojiCategory(catKey) {
  renderOccasionEmojiPalette(catKey);
}

function insertOccasionEmoji(emoji) {
  const badgeIn = document.getElementById('occasion-badge-input');
  const titleIn = document.getElementById('occasion-title-input');

  if (badgeIn) {
    // If badge already has emoji at beginning, prepend or append
    if (!badgeIn.value.includes(emoji)) {
      badgeIn.value = `${emoji} ${badgeIn.value.trim()}`.trim();
    }
  }

  if (titleIn && !titleIn.value.includes(emoji)) {
    titleIn.value = `${titleIn.value.trim()} ${emoji}`.trim();
  }

  updateOccasionLivePreview();
  if (typeof showAdminToast === 'function') {
    showAdminToast(`Emoji ${emoji} insertado en el anuncio`, 'fa-icons');
  }
}

let occasionAutoSaveTimer = null;

function selectOccasionPosition(posKey, skipAutoSave = false) {
  const validPositions = ['top-bar', 'after-hero', 'before-custom', 'bottom'];
  const pos = validPositions.includes(posKey) ? posKey : 'top-bar';

  const hiddenInput = document.getElementById('occasion-position-input');
  if (hiddenInput) hiddenInput.value = pos;

  document.querySelectorAll('.occasion-position-card').forEach(card => {
    card.classList.toggle('active', card.getAttribute('data-pos') === pos);
  });

  const positionLabels = {
    'top-bar': 'Barra Superior (Arriba de todo)',
    'after-hero': 'Debajo del Hero / Portada',
    'before-custom': 'Antes del Taller de Grabado',
    'bottom': 'Sobre el Footer (Final)'
  };

  const tag = document.getElementById('occasion-preview-position-tag');
  if (tag) {
    tag.textContent = `📍 Sector: ${positionLabels[pos] || pos}`;
  }

  updateOccasionLivePreview(true);
  if (!skipAutoSave) {
    saveOccasionSettings(true);
  }
}

function renderOccasionSettings() {
  const config = typeof getSpecialOccasionConfig === 'function' ? getSpecialOccasionConfig() : null;
  const activeToggle = document.getElementById('occasion-active-toggle');
  const statusLabel = document.getElementById('occasion-status-label');

  const def = config || OCCASION_PRESETS.revolucion;

  if (activeToggle) {
    activeToggle.checked = !!(config && config.active);
    if (statusLabel) {
      statusLabel.textContent = activeToggle.checked ? 'Anuncio Activado en la Web' : 'Anuncio Desactivado';
      statusLabel.style.color = activeToggle.checked ? 'var(--admin-success)' : 'var(--admin-text-muted)';
    }
  }

  const badgeIn = document.getElementById('occasion-badge-input');
  if (badgeIn) badgeIn.value = def.badge || '';

  const themeIn = document.getElementById('occasion-theme-select');
  if (themeIn) themeIn.value = def.theme || 'patria';

  const titleIn = document.getElementById('occasion-title-input');
  if (titleIn) titleIn.value = def.title || '';

  const subIn = document.getElementById('occasion-subtitle-input');
  if (subIn) subIn.value = def.subtitle || '';

  const btnTextIn = document.getElementById('occasion-btn-text');
  if (btnTextIn) btnTextIn.value = def.btnText || '';

  const btnLinkIn = document.getElementById('occasion-btn-link');
  if (btnLinkIn) btnLinkIn.value = def.btnLink || '';

  // Select position without re-triggering auto-save
  selectOccasionPosition(def.position || 'top-bar', true);

  // Render emoji palette
  renderOccasionEmojiPalette('halloween');

  updateOccasionLivePreview(true);
}

function selectOccasionPreset(presetKey) {
  const preset = OCCASION_PRESETS[presetKey];
  if (!preset) return;

  const badgeIn = document.getElementById('occasion-badge-input');
  if (badgeIn) badgeIn.value = preset.badge;

  const themeIn = document.getElementById('occasion-theme-select');
  if (themeIn) themeIn.value = preset.theme;

  const titleIn = document.getElementById('occasion-title-input');
  if (titleIn) titleIn.value = preset.title;

  const subIn = document.getElementById('occasion-subtitle-input');
  if (subIn) subIn.value = preset.subtitle;

  const btnTextIn = document.getElementById('occasion-btn-text');
  if (btnTextIn) btnTextIn.value = preset.btnText;

  const btnLinkIn = document.getElementById('occasion-btn-link');
  if (btnLinkIn) btnLinkIn.value = preset.btnLink;

  if (preset.position) {
    selectOccasionPosition(preset.position, true);
  }

  // Switch emoji category automatically based on preset
  if (['revolucion', 'independencia', 'campeones'].includes(presetKey)) {
    switchEmojiCategory('patria');
  } else if (['diamate', 'tradicion'].includes(presetKey)) {
    switchEmojiCategory('mate');
  } else if (presetKey === 'mother' || presetKey === 'primavera') {
    switchEmojiCategory('mother');
  } else if (presetKey === 'father') {
    switchEmojiCategory('father');
  } else if (presetKey === 'halloween') {
    switchEmojiCategory('halloween');
  } else if (presetKey === 'christmas') {
    switchEmojiCategory('christmas');
  } else if (presetKey === 'cyber') {
    switchEmojiCategory('cyber');
  }

  updateOccasionLivePreview(true);
  saveOccasionSettings(true);
  if (typeof showAdminToast === 'function') {
    showAdminToast(`Plantilla "${preset.badge}" aplicada y sincronizada automáticamente`, 'fa-wand-magic-sparkles');
  }
}

function toggleOccasionActive(checked) {
  const statusLabel = document.getElementById('occasion-status-label');
  if (statusLabel) {
    statusLabel.textContent = checked ? 'Anuncio Activado en la Web' : 'Anuncio Desactivado';
    statusLabel.style.color = checked ? 'var(--admin-success)' : 'var(--admin-text-muted)';
  }
  saveOccasionSettings(false);
}

function updateOccasionLivePreview(skipAutoSave = false) {
  const previewBox = document.getElementById('occasion-preview-container');
  const badgeEl = document.getElementById('preview-occasion-badge');
  const titleEl = document.getElementById('preview-occasion-title');
  const subEl = document.getElementById('preview-occasion-subtitle');
  const btnEl = document.getElementById('preview-occasion-btn');

  const theme = document.getElementById('occasion-theme-select')?.value || 'mother';
  const badge = document.getElementById('occasion-badge-input')?.value || 'ANUNCIO';
  const title = document.getElementById('occasion-title-input')?.value || 'Título del Anuncio';
  const sub = document.getElementById('occasion-subtitle-input')?.value || '';
  const btnText = document.getElementById('occasion-btn-text')?.value || 'Ver Más';

  if (previewBox) {
    previewBox.className = `special-occasion-banner occasion-theme-${theme}`;
  }
  if (badgeEl) badgeEl.textContent = badge;
  if (titleEl) titleEl.textContent = title;
  if (subEl) subEl.textContent = sub;
  if (btnEl) btnEl.textContent = btnText;

  if (!skipAutoSave) {
    clearTimeout(occasionAutoSaveTimer);
    occasionAutoSaveTimer = setTimeout(() => {
      saveOccasionSettings(true);
    }, 250);
  }
}

function saveOccasionSettings(silent = false) {
  const active = !!document.getElementById('occasion-active-toggle')?.checked;
  const theme = document.getElementById('occasion-theme-select')?.value || 'patria';
  const badge = document.getElementById('occasion-badge-input')?.value.trim() || 'ANUNCIO';
  const title = document.getElementById('occasion-title-input')?.value.trim() || '¡Aprovechá la fecha especial!';
  const subtitle = document.getElementById('occasion-subtitle-input')?.value.trim() || '';
  const btnText = document.getElementById('occasion-btn-text')?.value.trim() || 'Ver Promociones';
  const btnLink = document.getElementById('occasion-btn-link')?.value.trim() || 'promos.html';
  const position = document.getElementById('occasion-position-input')?.value || 'top-bar';

  const config = {
    active,
    theme,
    badge,
    title,
    subtitle,
    btnText,
    btnLink,
    position
  };

  if (typeof saveSpecialOccasionConfig === 'function') {
    saveSpecialOccasionConfig(config);
  }

  if (window.MatesRioCloudSync && typeof window.MatesRioCloudSync.pushNow === 'function') {
    window.MatesRioCloudSync.pushNow();
  }

  if (!silent) {
    logAuditAction('Diseño Web', `Anuncio de Fecha Especial (${badge}) [Ubicación: ${position}] ${active ? 'ACTIVADO' : 'desactivado'}.`);
    if (typeof showAdminToast === 'function') {
      showAdminToast(`Configuración aplicada y sincronizada (${active ? 'Activo' : 'Inactivo'}) en sector "${position}"`, 'fa-circle-check');
    }
  }
}

// ==========================================================================
// 14. ADMIN THEME MODE (MODO CLARO EXCLUSIVO)
// ==========================================================================
function initAdminThemeMode() {
  applyAdminThemeMode('light', false);
}

function applyAdminThemeMode(mode = 'light', notify = false) {
  document.body.classList.remove('admin-dark-mode', 'theme-dark');
  document.documentElement.classList.remove('admin-dark-mode', 'theme-dark');
  document.body.classList.add('theme-light');
  document.documentElement.classList.add('theme-light');
  localStorage.setItem('mates_rio_admin_theme', 'light');
  localStorage.setItem('mates_rio_theme_mode', 'light');
  localStorage.setItem('mates_rio_theme_inverted', 'true');

  const btn = document.getElementById('admin-theme-toggle-btn');
  if (btn) btn.style.display = 'none';
}

function toggleAdminThemeMode() {
  applyAdminThemeMode('light', false);
}

// ==========================================================================
// 15. SECCIÓN DISEÑO: ACORDEÓN DESPLEGABLE CON FLECHA
// ==========================================================================
function toggleAdminDesignSection(sectionKey) {
  const body = document.getElementById(`admin-section-${sectionKey}-body`);
  const arrow = document.getElementById(`admin-chevron-${sectionKey}`);
  if (!body) return;

  const isCollapsed = body.classList.contains('collapsed') || body.style.display === 'none';
  if (isCollapsed) {
    body.classList.remove('collapsed');
    body.style.display = 'block';
    if (arrow) arrow.classList.remove('collapsed');
  } else {
    body.classList.add('collapsed');
    body.style.display = 'none';
    if (arrow) arrow.classList.add('collapsed');
  }
}


// ==========================================================================
// CÁLCULO DINÁMICO DE COSTOS, PRECIOS Y MÁRGENES (BIDIRECCIONAL AUTOMÁTICO)
// ==========================================================================
function onCostChange(prefix) {
  const cost = parseFloat(document.getElementById(`${prefix}-prod-cost`)?.value) || 0;
  const retMargin = parseFloat(document.getElementById(`${prefix}-prod-retail-margin`)?.value) || 100;
  const wsMargin = parseFloat(document.getElementById(`${prefix}-prod-wholesale-margin`)?.value) || 40;

  if (cost > 0) {
    const calcRetail = Math.round(cost * (1 + retMargin / 100));
    const calcWs = Math.round(cost * (1 + wsMargin / 100));
    const priceEl = document.getElementById(`${prefix}-prod-price`);
    const wsEl = document.getElementById(`${prefix}-prod-wholesale-price`);
    if (priceEl) priceEl.value = calcRetail;
    if (wsEl) wsEl.value = calcWs;
  }
}

function onRetailMarginChange(prefix) {
  const cost = parseFloat(document.getElementById(`${prefix}-prod-cost`)?.value) || 0;
  const retMargin = parseFloat(document.getElementById(`${prefix}-prod-retail-margin`)?.value) || 0;
  if (cost > 0) {
    const calcRetail = Math.round(cost * (1 + retMargin / 100));
    const priceEl = document.getElementById(`${prefix}-prod-price`);
    if (priceEl) priceEl.value = calcRetail;
  }
}

function onRetailPriceChange(prefix) {
  const cost = parseFloat(document.getElementById(`${prefix}-prod-cost`)?.value) || 0;
  const price = parseFloat(document.getElementById(`${prefix}-prod-price`)?.value) || 0;
  if (cost > 0 && price > 0) {
    const margin = Math.round(((price - cost) / cost) * 100);
    const marginEl = document.getElementById(`${prefix}-prod-retail-margin`);
    if (marginEl) marginEl.value = margin;
  }
}

function onWholesaleMarginChange(prefix) {
  const cost = parseFloat(document.getElementById(`${prefix}-prod-cost`)?.value) || 0;
  const wsMargin = parseFloat(document.getElementById(`${prefix}-prod-wholesale-margin`)?.value) || 0;
  if (cost > 0) {
    const calcWs = Math.round(cost * (1 + wsMargin / 100));
    const wsEl = document.getElementById(`${prefix}-prod-wholesale-price`);
    if (wsEl) wsEl.value = calcWs;
  }
}

function onWholesalePriceChange(prefix) {
  const cost = parseFloat(document.getElementById(`${prefix}-prod-cost`)?.value) || 0;
  const wsPrice = parseFloat(document.getElementById(`${prefix}-prod-wholesale-price`)?.value) || 0;
  if (cost > 0 && wsPrice > 0) {
    const margin = Math.round(((wsPrice - cost) / cost) * 100);
    const marginEl = document.getElementById(`${prefix}-prod-wholesale-margin`);
    if (marginEl) marginEl.value = margin;
  }
}

// ==========================================================================
// GESTIÓN EXCLUSIVA DE VENTAS Y PEDIDOS MAYORISTAS (CANAL B2B)
// ==========================================================================
function initWholesaleOrders() {
  if (localStorage.getItem('mates_rio_wholesale_orders') === null) {
    localStorage.setItem('mates_rio_wholesale_orders', '[]');
  }
}

function getWholesaleOrders() {
  initWholesaleOrders();
  return JSON.parse(localStorage.getItem('mates_rio_wholesale_orders')) || [];
}

function saveWholesaleOrders(orders) {
  localStorage.setItem('mates_rio_wholesale_orders', JSON.stringify(orders));
  updateWholesaleBadge();
  if (typeof window.syncStoreToCloud === 'function') {
    window.syncStoreToCloud({ wholesaleOrders: orders });
  }
}

function updateWholesaleBadge() {
  const orders = getWholesaleOrders();
  const pendingCount = orders.filter(o => {
    const st = String(o.status || '');
    return st.includes('Pendiente') || st.includes('Preparación');
  }).length;
  const badge = document.getElementById('sidebar-wholesale-orders-badge');
  if (badge) {
    badge.textContent = pendingCount;
    badge.style.display = pendingCount > 0 ? 'inline-block' : 'none';
  }
}

function renderWholesaleOrdersTable() {
  const orders = getWholesaleOrders();
  const tbody = document.getElementById('ws-orders-table-tbody');
  if (!tbody) return;

  const search = cleanStr(document.getElementById('ws-orders-search-input')?.value);
  const statusFilter = document.getElementById('ws-orders-status-filter')?.value || 'all';

  let list = [...orders];

  if (search) {
    list = list.filter(o => 
      cleanStr(o.id).includes(search) || 
      cleanStr(o.businessName).includes(search) || 
      cleanStr(o.cuit).includes(search) ||
      cleanStr(o.contactName).includes(search) ||
      cleanStr(o.location).includes(search)
    );
  }

  if (statusFilter === 'pending') {
    list = list.filter(o => o.status.includes('Pendiente'));
  } else if (statusFilter === 'prep') {
    list = list.filter(o => o.status.includes('Preparación'));
  } else if (statusFilter === 'shipped') {
    list = list.filter(o => o.status.includes('Despachado'));
  } else if (statusFilter === 'delivered') {
    list = list.filter(o => o.status.includes('Entregado'));
  } else if (statusFilter === 'cancelled') {
    list = list.filter(o => o.status.includes('Cancelado'));
  }

  const countLabel = document.getElementById('ws-orders-count-label');
  if (countLabel) {
    countLabel.textContent = list.length === orders.length
      ? `${orders.length} ${orders.length === 1 ? 'pedido' : 'pedidos'}`
      : `${list.length} de ${orders.length} pedidos`;
  }

  // Actualizar KPIs de sección mayorista
  const totalRev = orders.reduce((acc, o) => o.status !== 'Cancelado' ? acc + (o.totalWholesale || 0) : acc, 0);
  const totalUnits = orders.reduce((acc, o) => o.status !== 'Cancelado' ? acc + (o.totalUnits || 0) : acc, 0);
  const validCount = orders.filter(o => o.status !== 'Cancelado').length;
  const avgTicket = validCount > 0 ? Math.round(totalRev / validCount) : 0;
  const pendingCount = orders.filter(o => String(o.status || '').includes('Pendiente') || String(o.status || '').includes('Preparación')).length;

  const kpiRev = document.getElementById('kpi-ws-total-revenue');
  const kpiCount = document.getElementById('kpi-ws-orders-count');
  const kpiPending = document.getElementById('kpi-ws-pending-text');
  const kpiAvg = document.getElementById('kpi-ws-avg-ticket');
  const kpiUnits = document.getElementById('kpi-ws-units-count');

  if (kpiRev) kpiRev.textContent = formatARS(totalRev);
  if (kpiCount) kpiCount.textContent = orders.length;
  if (kpiPending) kpiPending.textContent = `${pendingCount} ${pendingCount === 1 ? 'pendiente' : 'pendientes'}`;
  if (kpiAvg) kpiAvg.textContent = formatARS(avgTicket);
  if (kpiUnits) kpiUnits.textContent = `${totalUnits} un.`;

  if (list.length === 0) {
    const emptyTitle = orders.length === 0 ? 'Sin pedidos mayoristas' : 'Sin resultados para estos filtros';
    const emptyDesc = orders.length === 0
      ? 'Cuando ingresen órdenes desde el portal mayorista B2B aparecerán aquí con su detalle y margen.'
      : 'Probá ajustando el buscador o el filtro de estado.';
    tbody.innerHTML = `
      <tr>
        <td colspan="9">
          <div class="pro-empty-state">
            <div class="pro-empty-icon"><i class="fas fa-boxes-packing"></i></div>
            <p class="pro-empty-title">${emptyTitle}</p>
            <p class="pro-empty-desc">${emptyDesc}</p>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = list.map(order => {
    const statusStr = String(order.status || 'Pendiente de Aprobación');
    const grossMargin = (Number(order.totalWholesale || order.total || 0)) - (Number(order.totalCost) || 0);
    const parsedDate = new Date(order.date);
    const dateFormatted = isNaN(parsedDate.getTime()) ? escapeHtml(order.date || '-') : parsedDate.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const safeId = escapeHtml(order.id);
    const safeIdJs = escapeJsAttr(order.id);
    const cleanWaPhone = String(order.phone || '').replace(/\D/g, '');
    const summaryText = order.itemsSummary || (Array.isArray(order.items) ? order.items.map(i => `${i.qty || i.quantity || 1}x ${i.name}`).join(', ') : '');

    return `
      <tr>
        <td><span class="pro-code-chip">#${safeId}</span></td>
        <td style="color: #71717a; white-space: nowrap;">${dateFormatted}</td>
        <td>
          <span class="pro-cell-primary">${escapeHtml(order.businessName || 'Cliente Mayorista')}</span>
          <span class="pro-cell-secondary" style="font-family: monospace;">CUIT ${escapeHtml(order.cuit || '-')}</span>
        </td>
        <td>
          <span class="pro-cell-primary">${escapeHtml(order.contactName || '-')}</span>
          <span class="pro-cell-secondary">${escapeHtml(order.phone || '-')} · ${escapeHtml(order.location || '-')}</span>
        </td>
        <td>
          <span class="pro-cell-primary">${Number(order.totalUnits) || 0} un.</span>
          <span class="pro-cell-secondary pro-cell-ellipsis" title="${escapeHtml(summaryText)}">${escapeHtml(summaryText)}</span>
        </td>
        <td class="is-num"><span class="pro-amount-strong">${formatARS(order.totalWholesale || order.total || 0)}</span></td>
        <td class="is-num"><span class="pro-margin-pill">+${formatARS(grossMargin)}</span></td>
        <td>
          <select class="pro-status-select" onchange="updateWholesaleOrderStatus('${safeIdJs}', this.value)">
            <option value="Pendiente de Aprobación" ${statusStr.includes('Pendiente') ? 'selected' : ''}>Pendiente</option>
            <option value="Pagado (Confirmado por Mercado Pago)" ${statusStr.includes('Pagado') ? 'selected' : ''}>Pagado (MP)</option>
            <option value="En Preparación / Embalaje" ${statusStr.includes('Preparación') ? 'selected' : ''}>En preparación</option>
            <option value="Despachado por Expreso" ${statusStr.includes('Despachado') ? 'selected' : ''}>Despachado</option>
            <option value="Entregado a Comercio" ${statusStr.includes('Entregado') ? 'selected' : ''}>Entregado</option>
            <option value="Cancelado" ${statusStr.includes('Cancelado') || statusStr.includes('Rechazado') ? 'selected' : ''}>Cancelado</option>
          </select>
        </td>
        <td class="is-center">
          <div class="pro-actions-group">
            <button type="button" class="pro-icon-btn" onclick="openWholesaleOrderDetail('${safeIdJs}')" title="Ver detalle / remito">
              <i class="fas fa-file-invoice"></i>
            </button>
            <a href="https://wa.me/${cleanWaPhone}?text=Hola%20${encodeURIComponent(order.contactName || '')}%20de%20${encodeURIComponent(order.businessName || '')},%20te%20escribimos%20de%20Mates%20R%C3%ADo%20por%20tu%20pedido%20mayorista%20#${encodeURIComponent(order.id || '')}." target="_blank" rel="noopener noreferrer" class="pro-icon-btn" title="Contactar por WhatsApp">
              <i class="fab fa-whatsapp" style="color: #16a34a;"></i>
            </a>
            <button type="button" class="pro-icon-btn is-danger" onclick="deleteWholesaleOrder('${safeIdJs}')" title="Eliminar pedido">
              <i class="fas fa-trash-can"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function filterWholesaleOrdersTable() {
  renderWholesaleOrdersTable();
}

function updateWholesaleOrderStatus(id, newStatus) {
  const orders = getWholesaleOrders();
  const order = orders.find(o => o.id === id);
  if (order) {
    order.status = newStatus;
    saveWholesaleOrders(orders);
    renderWholesaleOrdersTable();
    showNotificationToast(`Estado del pedido B2B #${id} actualizado a: ${newStatus}`, 'fa-circle-check');
  }
}

function openWholesaleOrderDetail(id) {
  const orders = getWholesaleOrders();
  const order = orders.find(o => o.id === id);
  if (!order) return;

  const modal = document.getElementById('ws-order-modal');
  const idBadge = document.getElementById('ws-modal-order-id');
  const content = document.getElementById('ws-modal-body-content');
  if (!modal || !content) return;

  if (idBadge) idBadge.textContent = `#${order.id}`;

  const grossMargin = (order.totalWholesale || 0) - (order.totalCost || 0);
  const marginPct = order.totalWholesale > 0 ? Math.round((grossMargin / order.totalWholesale) * 100) : 0;

  content.innerHTML = `
    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 14px; background: #fafafa; padding: 12px 14px; border-radius: 8px; border: 1px solid #e4e4e7;">
      <div>
        <span style="font-size: 0.68rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: #71717a;">Razón Social</span>
        <div style="font-weight: 700; font-size: 0.85rem; color: #09090b; margin-top: 2px;">${escapeHtml(order.businessName || 'Cliente Mayorista')}</div>
        <div style="font-size: 0.74rem; font-family: monospace; color: #3f3f46;">CUIT: ${escapeHtml(order.cuit || '-')}</div>
        <div style="font-size: 0.72rem; color: #71717a;">Rubro: ${escapeHtml(order.businessType || 'Comercial')}</div>
      </div>
      <div>
        <span style="font-size: 0.68rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: #71717a;">Contacto &amp; Despacho</span>
        <div style="font-weight: 700; font-size: 0.84rem; color: #09090b; margin-top: 2px;">${escapeHtml(order.contactName || '-')}</div>
        <div style="font-size: 0.74rem; color: #3f3f46;">${escapeHtml(order.phone || '-')} · ${escapeHtml(order.email || '-')}</div>
        <div style="font-size: 0.72rem; color: #71717a;">${escapeHtml(order.location || '-')}</div>
      </div>
    </div>

    <h4 style="font-family: 'Montserrat', sans-serif; font-size: 0.78rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: #52525b; margin: 0 0 8px 0;">
      <i class="fas fa-boxes-stacked" style="margin-right: 5px;"></i> Detalle de mercadería
    </h4>
    <div class="pro-table-card" style="margin-bottom: 14px;">
      <table class="pro-data-table">
        <thead>
          <tr>
            <th>Producto</th>
            <th class="is-num">Cant.</th>
            <th class="is-num">Unit. B2B</th>
            <th class="is-num">Costo</th>
            <th class="is-num">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          ${(order.items || []).map(it => {
            const q = Number(it.qty || it.quantity || 1);
            const pr = Number(it.price) || 0;
            const co = Number(it.cost) || 0;
            return `
            <tr>
              <td><span class="pro-cell-primary">${escapeHtml(it.name || 'Producto')}</span></td>
              <td class="is-num"><strong>${q} un.</strong></td>
              <td class="is-num">${formatARS(pr)}</td>
              <td class="is-num" style="color: #71717a;">${formatARS(co)}</td>
              <td class="is-num"><span class="pro-amount-strong">${formatARS(pr * q)}</span></td>
            </tr>
          `;
          }).join('')}
        </tbody>
      </table>
    </div>

    <div style="display: flex; justify-content: space-between; align-items: center; background: #fafafa; padding: 12px 15px; border-radius: 8px; border: 1px solid #e4e4e7;">
      <div>
        <span style="font-size: 0.7rem; color: #71717a; display: block;">Margen bruto estimado</span>
        <span class="pro-margin-pill" style="margin-top: 3px;">+${formatARS(grossMargin)} (${marginPct}%)</span>
      </div>
      <div style="text-align: right;">
        <span style="font-size: 0.7rem; color: #71717a; display: block;">Total Mayorista</span>
        <div style="font-size: 1.12rem; font-weight: 800; color: #09090b; font-variant-numeric: tabular-nums;">${formatARS(order.totalWholesale || order.total || 0)}</div>
      </div>
    </div>

    ${order.notes ? `
      <div style="margin-top: 12px; font-size: 0.75rem; background: #fafafa; color: #3f3f46; padding: 9px 12px; border-radius: 7px; border: 1px solid #e4e4e7; border-left: 3px solid #18181b;">
        <strong>Nota de despacho:</strong> ${escapeHtml(order.notes)}
      </div>
    ` : ''}

    <div style="display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px;">
      <button type="button" class="pro-btn-secondary" onclick="closeWholesaleOrderModal()">Cerrar</button>
      <button type="button" class="pro-btn-primary" onclick="window.print()"><i class="fas fa-print"></i> Imprimir Remito</button>
    </div>
  `;

  modal.classList.add('active');
}

function closeWholesaleOrderModal() {
  const modal = document.getElementById('ws-order-modal');
  if (modal) modal.classList.remove('active');
}

function createSampleWholesaleOrder() {
  const orders = getWholesaleOrders();
  const newId = 'B2B-' + (200 + orders.length + 1);
  const sample = {
    id: newId,
    date: new Date().toISOString(),
    businessName: 'Vinoteca & Regionales El Gaucho',
    cuit: '30-71982341-2',
    contactName: 'Facundo Gómez',
    phone: '351-4928172',
    email: 'elgauchovinoteca@gmail.com',
    location: 'Córdoba Capital, Córdoba',
    businessType: 'Vinoteca & Regalería Fina',
    itemsSummary: '12x Mate Imperial Alpaca, 12x Termos 1L',
    items: [
      { name: 'Mate Imperial Cuero Negro Virola Alpaca', qty: 12, price: 32500, cost: 22000 },
      { name: 'Termo 1 Litro Acero Cuero', qty: 12, price: 34000, cost: 24000 }
    ],
    totalUnits: 24,
    totalWholesale: 798000,
    totalCost: 552000,
    status: 'Pendiente de Aprobación',
    notes: 'Pedido generado desde el panel para demostración B2B.'
  };

  orders.unshift(sample);
  saveWholesaleOrders(orders);
  renderWholesaleOrdersTable();
  refreshDashboardData();
  showNotificationToast(`Pedido mayorista #${newId} generado con éxito`, 'fa-circle-check');
}

function exportWholesaleOrdersCSV() {
  const orders = getWholesaleOrders();
  if (orders.length === 0) {
    showNotificationToast('No hay pedidos mayoristas para exportar', 'fa-info-circle');
    return;
  }

  let csv = 'ID,Fecha,Razon Social,CUIT,Contacto,Localidad,Unidades,Total Mayorista,Costo,Margen,Estado\n';
  orders.forEach(o => {
    const margin = (o.totalWholesale || 0) - (o.totalCost || 0);
    csv += `"${o.id}","${o.date}","${o.businessName}","${o.cuit}","${o.contactName}","${o.location}",${o.totalUnits},${o.totalWholesale},${o.totalCost},${margin},"${o.status}"\n`;
  });

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `mates_rio_ventas_mayoristas_${Date.now()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showNotificationToast('Archivo CSV de Ventas Mayoristas descargado', 'fa-file-excel');
}


// ==========================================================================
// 16. CORRECCIÓN DE SUBIDA DE FOTOS (COMPRESIÓN + VISTA PREVIA SIN ZOOM)
//     Y GUARDADO PERSISTENTE DE PRODUCTOS, BANNERS, COMPRAS Y PRECIOS
// ==========================================================================

function compressImageFile(file, maxDim = 850, quality = 0.82) {
  return new Promise((resolve) => {
    if (!file || !file.type.startsWith('image/')) {
      resolve(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const rawDataUrl = e.target.result;
      const img = new Image();
      img.onload = () => {
        try {
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w > maxDim || h > maxDim) {
            if (w >= h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          // Fondo blanco limpio para evitar bordes negros en transparencias JPEG
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          const compressed = canvas.toDataURL('image/jpeg', quality);
          resolve(compressed);
        } catch (err) {
          resolve(rawDataUrl);
        }
      };
      img.onerror = () => resolve(rawDataUrl);
      img.src = rawDataUrl;
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

// Sobrescribir selector de fotos de productos con compresión automática y previsualización proporcional
handleProductFilesSelect = async function(event, mode) {
  const files = event.target && event.target.files ? Array.from(event.target.files) : [];
  if (files.length === 0) return;

  const targetList = mode === 'edit' ? uploadedImagesEdit : uploadedImagesNew;

  for (const file of files) {
    if (!file.type.startsWith('image/')) continue;
    const compressedUrl = await compressImageFile(file, 850, 0.82);
    if (compressedUrl) {
      targetList.push(compressedUrl);
    }
  }

  renderUploadedImagesPreview(mode);
  if (event.target && typeof event.target.value === 'string') {
    event.target.value = '';
  }
  if (typeof showAdminToast === 'function') {
    showAdminToast(`Foto(s) cargada(s) y optimizada(s) correctamente`, 'fa-camera');
  }
};

function setPrimaryUploadedImage(mode, idx) {
  const list = mode === 'edit' ? uploadedImagesEdit : uploadedImagesNew;
  if (idx <= 0 || idx >= list.length) return;
  const [chosen] = list.splice(idx, 1);
  list.unshift(chosen);
  renderUploadedImagesPreview(mode);
}

renderUploadedImagesPreview = function(mode) {
  const container = document.getElementById(mode === 'edit' ? 'edit-prod-preview-grid' : 'new-prod-preview-grid');
  if (!container) return;

  const list = mode === 'edit' ? uploadedImagesEdit : uploadedImagesNew;
  if (list.length === 0) {
    container.innerHTML = '<p style="grid-column: 1/-1; font-size: 0.8rem; color: var(--admin-text-muted); text-align: center; margin: 6px 0;">Sin imágenes cargadas aún.</p>';
    return;
  }

  container.innerHTML = list.map((imgSrc, idx) => `
    <div class="preview-thumb-card ${idx === 0 ? 'is-primary primary' : ''}" title="${idx === 0 ? 'Foto de Portada Principal' : 'Hacé clic en la estrella para usar como portada'}">
      <img src="${imgSrc}" class="preview-thumb-img" alt="Foto ${idx + 1}" style="width: 100%; height: 100%; object-fit: contain;" />
      ${idx === 0
        ? '<span class="thumb-badge-primary">Portada</span>'
        : `<button type="button" onclick="setPrimaryUploadedImage('${mode}', ${idx})" title="Elegir como portada" style="position:absolute;bottom:5px;left:5px;background:rgba(0,0,0,0.75);color:#fff;border:none;border-radius:4px;padding:2px 6px;font-size:0.62rem;font-weight:700;cursor:pointer;z-index:4;">Usar Portada</button>`
      }
      <button type="button" class="btn-remove-thumb" onclick="removeUploadedImage('${mode}', ${idx})" title="Eliminar foto">
        <i class="fas fa-times"></i>
      </button>
    </div>
  `).join('');

  if (mode === 'edit') {
    const previewThumb = document.getElementById('edit-prod-preview-thumb');
    if (previewThumb && list.length > 0) {
      previewThumb.src = list[0];
      previewThumb.style.objectFit = 'contain';
    }
  }
};

// Sobrescribir carga de imagen de banner con compresión para evitar límite de localStorage
handleSlideFileSelect = async function(event) {
  const file = event.target && event.target.files && event.target.files[0];
  if (!file) return;
  const compressed = await compressImageFile(file, 1280, 0.84);
  if (!compressed) return;
  const preview = document.getElementById('slide-img-preview');
  const input = document.getElementById('slide-img-url');
  if (preview) {
    preview.src = compressed;
    preview.style.objectFit = 'contain';
  }
  if (input) input.value = compressed;
  if (typeof showAdminToast === 'function') {
    showAdminToast('Imagen de banner cargada y lista para guardar', 'fa-image');
  }
};

// Guardado seguro de inventario
saveInventory = function(inv) {
  try {
    localStorage.setItem('mates_rio_inventory', JSON.stringify(inv));
  } catch (e) {
    console.warn('Optimizando espacio en localStorage para guardar inventario:', e);
    try {
      // Si se excede la cuota por múltiples fotos secundarias pesadas, conservar la foto principal
      Object.values(inv).forEach(item => {
        if (Array.isArray(item.images) && item.images.length > 2) {
          item.images = item.images.slice(0, 2);
        }
      });
      localStorage.setItem('mates_rio_inventory', JSON.stringify(inv));
    } catch (err2) {
      console.error('Error guardando inventario:', err2);
    }
  }
  updateInventoryBadges();
};

// Mejorar apertura del modal de edición para leer specs tanto Array como Objeto
const _origOpenEditProductModal = openEditProductModal;
openEditProductModal = function(productId) {
  _origOpenEditProductModal(productId);
  const fullProd = (typeof PRODUCTS_DATA !== 'undefined' ? PRODUCTS_DATA.find(p => p.id === productId) : null) || getInventory()[productId];
  if (fullProd && fullProd.specs) {
    const specMatEl = document.getElementById('edit-prod-spec-material');
    const specVirEl = document.getElementById('edit-prod-spec-virola');
    const specExtraEl = document.getElementById('edit-prod-spec-extra');
    if (Array.isArray(fullProd.specs)) {
      if (specMatEl) specMatEl.value = fullProd.specs[0] || '';
      if (specVirEl) specVirEl.value = fullProd.specs[1] || '';
      if (specExtraEl) specExtraEl.value = fullProd.specs[2] || '';
    } else if (typeof fullProd.specs === 'object') {
      if (specMatEl) specMatEl.value = fullProd.specs.material || '';
      if (specVirEl) specVirEl.value = fullProd.specs.virola || '';
      if (specExtraEl) specExtraEl.value = fullProd.specs.garantia || fullProd.specs.extra || '';
    }
  }
};

// Sobrescribir saveProductEdits para garantizar persistencia completa de fotos y datos
saveProductEdits = function() {
  const id = document.getElementById('edit-product-id')?.value;
  if (!id) return;

  const name = document.getElementById('edit-prod-name')?.value.trim();
  const category = document.getElementById('edit-prod-category')?.value || 'mates';
  const subcategory = document.getElementById('edit-prod-subcategory')?.value || '';
  const price = parseInt(document.getElementById('edit-prod-price')?.value, 10);
  const origPriceVal = document.getElementById('edit-prod-orig-price')?.value;
  const origPrice = origPriceVal ? parseInt(origPriceVal, 10) : null;
  const badge = document.getElementById('edit-prod-badge')?.value.trim() || '';
  const badgeType = document.getElementById('edit-prod-badge-type')?.value || 'promo';
  const stockVal = parseInt(document.getElementById('edit-prod-stock')?.value, 10);
  const stock = isNaN(stockVal) ? 10 : Math.max(0, stockVal);
  const minStock = parseInt(document.getElementById('edit-prod-min-stock')?.value, 10) || 5;

  if (!name || isNaN(price) || price <= 0) {
    alert('Por favor completá el Nombre y un Precio válido para el producto.');
    return;
  }

  const mainImage = uploadedImagesEdit.length > 0 ? uploadedImagesEdit[0] : '';
  const allImages = uploadedImagesEdit.length > 0 ? [...uploadedImagesEdit] : [];

  const desc = document.getElementById('edit-prod-desc')?.value.trim() || name;
  const specMaterial = document.getElementById('edit-prod-spec-material')?.value.trim();
  const specVirola = document.getElementById('edit-prod-spec-virola')?.value.trim();
  const specExtra = document.getElementById('edit-prod-spec-extra')?.value.trim();
  const specsList = [specMaterial, specVirola, specExtra].filter(Boolean);

  const catNamesMap = {
    'mates': 'Mates',
    'promos': 'Promos',
    'termos': 'Termos',
    'bombillas': 'Bombillas/Bombillones',
    'accesorios': 'Accesorios',
    'yerbas': 'Yerbas',
    'equipos': 'Materas'
  };
  const categoryName = catNamesMap[category] || category.toUpperCase();

  const inv = getInventory();
  if (!inv[id]) inv[id] = { id };

  Object.assign(inv[id], {
    name,
    category,
    categoryName,
    subcategory,
    price,
    originalPrice: origPrice,
    stock,
    minStock,
    inStock: stock > 0,
    image: mainImage,
    images: allImages,
    badge,
    badgeType,
    description: desc,
    specs: specsList.length > 0 ? specsList : (inv[id].specs || [])
  });

  saveInventory(inv);

  try {
    const edited = JSON.parse(localStorage.getItem('mates_rio_edited_products') || '{}');
    edited[id] = {
      name,
      category,
      categoryName,
      subcategory,
      price,
      originalPrice: origPrice,
      stock,
      minStock,
      inStock: stock > 0,
      image: mainImage,
      images: allImages,
      badge,
      badgeType,
      description: desc,
      specs: specsList.length > 0 ? specsList : ['Calidad artesanal seleccionada']
    };
    localStorage.setItem('mates_rio_edited_products', JSON.stringify(edited));
  } catch (e) {
    console.warn('Error guardando en mates_rio_edited_products:', e);
  }

  try {
    const customProducts = JSON.parse(localStorage.getItem('mates_rio_custom_products') || '[]');
    const cp = customProducts.find(x => x.id === id);
    if (cp) {
      Object.assign(cp, {
        name,
        category,
        categoryName,
        subcategory,
        price,
        originalPrice: origPrice,
        stock,
        minStock,
        inStock: stock > 0,
        image: mainImage,
        images: allImages,
        badge,
        badgeType,
        description: desc,
        specs: specsList.length > 0 ? specsList : (cp.specs || [])
      });
      localStorage.setItem('mates_rio_custom_products', JSON.stringify(customProducts));
    }
  } catch (e) {}

  if (typeof window.syncProductsFromStorage === 'function') {
    window.syncProductsFromStorage();
  }

  closeEditProductModal();
  renderInventoryTable();
  updateKPIs();

  if (typeof renderProducts === 'function') renderProducts();
  if (typeof renderCategoriesGrid === 'function') renderCategoriesGrid();

  logAuditAction('Edición de Producto', `Producto "${name}" guardado (${formatARS(price)}, Stock: ${stock} un.)`);
  showAdminToast(`¡"${name}" guardado correctamente!`, 'fa-circle-check');
};

// Sobrescribir handleCreateProduct para garantizar publicación sin fallos
handleCreateProduct = function() {
  const name = document.getElementById('new-prod-name')?.value.trim();
  const category = document.getElementById('new-prod-category')?.value || 'mates';
  const subcategory = document.getElementById('new-prod-subcategory')?.value || '';
  const price = parseInt(document.getElementById('new-prod-price')?.value, 10);
  const origPriceVal = document.getElementById('new-prod-orig-price')?.value;
  const origPrice = origPriceVal ? parseInt(origPriceVal, 10) : null;
  const badge = document.getElementById('new-prod-badge')?.value.trim() || '';
  const badgeType = document.getElementById('new-prod-badge-type')?.value || 'promo';

  const mainImage = uploadedImagesNew.length > 0 ? uploadedImagesNew[0] : '';
  const allImages = uploadedImagesNew.length > 0 ? [...uploadedImagesNew] : [];

  const desc = document.getElementById('new-prod-desc')?.value.trim() || name;
  const specMaterial = document.getElementById('new-prod-spec-material')?.value.trim();
  const specVirola = document.getElementById('new-prod-spec-virola')?.value.trim();
  const specExtra = document.getElementById('new-prod-spec-extra')?.value.trim();
  const specsList = [specMaterial, specVirola, specExtra].filter(Boolean);

  const stockVal = parseInt(document.getElementById('new-prod-stock')?.value, 10);
  const stock = isNaN(stockVal) ? 10 : Math.max(0, stockVal);
  const minStock = parseInt(document.getElementById('new-prod-min-stock')?.value, 10) || 5;

  if (!name || isNaN(price) || price <= 0) {
    alert('Por favor completá el Nombre y un Precio válido para publicar el producto.');
    return;
  }

  const prodId = `prod-custom-${Date.now()}`;
  const catNamesMap = {
    'mates': 'Mates',
    'promos': 'Promos',
    'termos': 'Termos',
    'bombillas': 'Bombillas/Bombillones',
    'accesorios': 'Accesorios',
    'yerbas': 'Yerbas',
    'equipos': 'Materas'
  };
  const categoryName = catNamesMap[category] || category.toUpperCase();

  const wsPriceVal = parseInt(document.getElementById('new-prod-wholesale-price')?.value, 10);
  const wsPrice = (!isNaN(wsPriceVal) && wsPriceVal > 0) ? wsPriceVal : Math.round(price * 0.70);

  const newProduct = {
    id: prodId,
    name,
    category,
    categoryName,
    subcategory,
    price,
    originalPrice: origPrice && origPrice > price ? origPrice : null,
    badge: badge,
    badgeType,
    image: mainImage,
    images: allImages,
    description: desc,
    specs: specsList.length > 0 ? specsList : ['Elaboración artesanal seleccionada'],
    stock,
    minStock,
    inStock: stock > 0,
    cost: Math.round(price * 0.55),
    wholesalePrice: wsPrice,
    featured: Boolean(document.getElementById('new-prod-featured')?.checked),
    isCustom: true
  };

  try {
    const customProducts = JSON.parse(localStorage.getItem('mates_rio_custom_products') || '[]');
    customProducts.push(newProduct);
    localStorage.setItem('mates_rio_custom_products', JSON.stringify(customProducts));
  } catch (e) {
    console.error('Error guardando nuevo producto:', e);
  }

  if (typeof PRODUCTS_DATA !== 'undefined' && !PRODUCTS_DATA.some(p => p.id === newProduct.id)) {
    PRODUCTS_DATA.push(newProduct);
  }

  const inv = getInventory();
  inv[newProduct.id] = Object.assign({}, newProduct);
  saveInventory(inv);

  closeCreateProductModal();
  renderInventoryTable();
  updateKPIs();

  if (typeof renderProducts === 'function') renderProducts();
  logAuditAction('Alta de Producto', `Nuevo producto publicado: "${name}" (${formatARS(price)})`);
  showAdminToast(`¡Producto "${name}" publicado con éxito!`, 'fa-circle-check');
};

// Asegurar que las compras a proveedores soporten tanto p.item como p.items y persistan siempre
handleCreatePurchase = function() {
  const supplier = document.getElementById('purchase-supplier')?.value.trim();
  const item = document.getElementById('purchase-item')?.value.trim();
  const category = document.getElementById('purchase-category')?.value || 'Mates / Insumos';
  const status = document.getElementById('purchase-status')?.value || 'Recibido';
  const qty = parseInt(document.getElementById('purchase-qty')?.value, 10);
  const unitCost = parseInt(document.getElementById('purchase-unit-cost')?.value, 10);
  const notes = document.getElementById('purchase-notes')?.value.trim() || '';

  if (!supplier || !item || isNaN(qty) || qty <= 0 || isNaN(unitCost) || unitCost <= 0) {
    alert('Por favor completá Proveedor, Artículo, Cantidad y Costo Unitario.');
    return;
  }

  const purchases = typeof getSupplierPurchases === 'function' ? getSupplierPurchases() : [];
  const newPurchase = {
    id: `COM-${Date.now().toString().slice(-4)}`,
    date: new Date().toISOString().slice(0, 10),
    supplier,
    item,
    items: `${qty}x ${item}`,
    category,
    quantity: qty,
    unitCost,
    totalCost: qty * unitCost,
    status,
    notes
  };

  purchases.unshift(newPurchase);
  if (typeof saveSupplierPurchases === 'function') {
    saveSupplierPurchases(purchases);
  } else {
    localStorage.setItem('mates_rio_supplier_purchases', JSON.stringify(purchases));
  }

  closeCreatePurchaseModal();
  renderPurchasesSection();
  logAuditAction('Registro de Compra', `Compra ${newPurchase.id} a ${supplier}: ${qty} un. de ${item} (${formatARS(newPurchase.totalCost)})`);
  showAdminToast(`¡Compra a "${supplier}" guardada con éxito!`, 'fa-truck-ramp-box');
};

// ==========================================================================
// 17. GESTIÓN DINÁMICA DE PRECIOS DEL PERSONALIZADOR Y COSTOS DE GRABADO POR VOLUMEN
// ==========================================================================
function injectCustomizerPricingAdminPanel() {
  const tabsBar = document.querySelector('#sec-home-design .home-design-tabs');
  const secDesign = document.getElementById('sec-home-design');
  if (!tabsBar || !secDesign || document.getElementById('tab-btn-customizer-pricing')) return;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'home-design-tab-btn';
  btn.id = 'tab-btn-customizer-pricing';
  btn.setAttribute('onclick', "switchDesignTab('customizer-pricing')");
  btn.innerHTML = '<i class="fas fa-sliders"></i> Precios Personalizador & Grabado por Volumen';
  tabsBar.appendChild(btn);

  const panel = document.createElement('div');
  panel.id = 'design-panel-customizer-pricing';
  panel.className = 'design-panel';
  panel.style.display = 'none';
  panel.innerHTML = `
    <div class="admin-card" style="padding: 24px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; padding-bottom: 14px; border-bottom: 1px solid var(--admin-border); flex-wrap: wrap; gap: 12px;">
        <div>
          <h3 style="font-size: 1.12rem; font-weight: 800; color: var(--admin-text-main);">
            <i class="fas fa-wand-magic-sparkles" style="margin-right: 6px;"></i> Precios Base de Productos Personalizables y Grabado por Volumen
          </h3>
          <p style="font-size: 0.82rem; color: var(--admin-text-muted);">
            Configurá de forma dinámica los precios de Mate, Termo y Caja de Presentación en el personalizador, y los costos de grabado según el volumen de compra.
          </p>
        </div>
      </div>

      <div class="admin-form-grid-2" style="margin-bottom: 22px;">
        <div class="admin-form-group">
          <label class="admin-form-label" for="cfg-price-mate">Precio Base: Mate ($ ARS)</label>
          <input type="number" id="cfg-price-mate" class="admin-input modal-input" min="1000" step="100" onchange="saveCustomizerPricingFromAdmin(true)" />
        </div>
        <div class="admin-form-group">
          <label class="admin-form-label" for="cfg-price-termo">Precio Base: Termo ($ ARS)</label>
          <input type="number" id="cfg-price-termo" class="admin-input modal-input" min="1000" step="100" onchange="saveCustomizerPricingFromAdmin(true)" />
        </div>
        <div class="admin-form-group">
          <label class="admin-form-label" for="cfg-price-caja">Precio Base: Caja de presentación ($ ARS)</label>
          <input type="number" id="cfg-price-caja" class="admin-input modal-input" min="1000" step="100" onchange="saveCustomizerPricingFromAdmin(true)" />
        </div>
        <div class="admin-form-group">
          <label class="admin-form-label" for="cfg-engraving-retail">Costo de Grabado Minorista ($ ARS • 0 = Bonificado)</label>
          <input type="number" id="cfg-engraving-retail" class="admin-input modal-input" min="0" step="100" onchange="saveCustomizerPricingFromAdmin(true)" />
        </div>
      </div>

      <h4 style="font-size: 0.95rem; font-weight: 800; margin-bottom: 12px; color: var(--admin-text-main);">
        <i class="fas fa-layer-group"></i> Costos de Grabado Láser según Volumen de Compra (Mayorista / Corporativo)
      </h4>
      <div class="admin-form-grid-2" style="margin-bottom: 20px;">
        <div class="admin-form-group">
          <label class="admin-form-label" for="cfg-vol-10-24">10 a 24 unidades (Costo Grabado por unidad $ ARS)</label>
          <input type="number" id="cfg-vol-10-24" class="admin-input modal-input" min="0" step="100" onchange="saveCustomizerPricingFromAdmin(true)" />
        </div>
        <div class="admin-form-group">
          <label class="admin-form-label" for="cfg-vol-25-49">25 a 49 unidades (Costo Grabado por unidad $ ARS)</label>
          <input type="number" id="cfg-vol-25-49" class="admin-input modal-input" min="0" step="100" onchange="saveCustomizerPricingFromAdmin(true)" />
        </div>
        <div class="admin-form-group">
          <label class="admin-form-label" for="cfg-vol-50-plus">+50 unidades (Costo Grabado por unidad $ ARS)</label>
          <input type="number" id="cfg-vol-50-plus" class="admin-input modal-input" min="0" step="100" onchange="saveCustomizerPricingFromAdmin(true)" />
        </div>
      </div>

      <div style="display: flex; justify-content: flex-end; gap: 12px;">
        <button type="button" class="btn-admin btn-admin-primary" onclick="saveCustomizerPricingFromAdmin()" style="padding: 11px 22px;">
          <i class="fas fa-save"></i> Guardar Precios y Tarifas de Grabado
        </button>
      </div>
    </div>
  `;
  secDesign.appendChild(panel);
}

function renderCustomizerPricingAdmin() {
  injectCustomizerPricingAdminPanel();
  const cfg = typeof getCustomizationPricingConfig === 'function' ? getCustomizationPricingConfig() : {};
  const mateEl = document.getElementById('cfg-price-mate');
  const termoEl = document.getElementById('cfg-price-termo');
  const cajaEl = document.getElementById('cfg-price-caja');
  const retEl = document.getElementById('cfg-engraving-retail');
  if (mateEl) mateEl.value = cfg.matePrice || 44500;
  if (termoEl) termoEl.value = cfg.termoPrice || 46900;
  if (cajaEl) cajaEl.value = cfg.cajaPrice || 24900;
  if (retEl) retEl.value = cfg.retailEngravingFee !== undefined ? cfg.retailEngravingFee : 0;

  const tiers = Array.isArray(cfg.volumeTiers) ? cfg.volumeTiers : [];
  const t1 = tiers.find(t => t.minQty === 10) || { engravingCostPerUnit: 2500 };
  const t2 = tiers.find(t => t.minQty === 25) || { engravingCostPerUnit: 1800 };
  const t3 = tiers.find(t => t.minQty === 50) || { engravingCostPerUnit: 1200 };

  const v1El = document.getElementById('cfg-vol-10-24');
  const v2El = document.getElementById('cfg-vol-25-49');
  const v3El = document.getElementById('cfg-vol-50-plus');
  if (v1El) v1El.value = t1.engravingCostPerUnit;
  if (v2El) v2El.value = t2.engravingCostPerUnit;
  if (v3El) v3El.value = t3.engravingCostPerUnit;
}

function saveCustomizerPricingFromAdmin(silent = false) {
  const matePrice = parseInt(document.getElementById('cfg-price-mate')?.value, 10) || 44500;
  const termoPrice = parseInt(document.getElementById('cfg-price-termo')?.value, 10) || 46900;
  const cajaPrice = parseInt(document.getElementById('cfg-price-caja')?.value, 10) || 24900;
  const retailEngravingFee = parseInt(document.getElementById('cfg-engraving-retail')?.value, 10) || 0;
  const vol10 = parseInt(document.getElementById('cfg-vol-10-24')?.value, 10) || 0;
  const vol25 = parseInt(document.getElementById('cfg-vol-25-49')?.value, 10) || 0;
  const vol50 = parseInt(document.getElementById('cfg-vol-50-plus')?.value, 10) || 0;

  const newConfig = {
    matePrice,
    termoPrice,
    cajaPrice,
    retailEngravingFee,
    volumeTiers: [
      { minQty: 1, maxQty: 9, engravingCostPerUnit: retailEngravingFee, discountPercent: 0, label: 'Minorista (1 a 9 u.)' },
      { minQty: 10, maxQty: 24, engravingCostPerUnit: vol10, discountPercent: 25, label: 'Mayorista Inicial (10 a 24 u.)' },
      { minQty: 25, maxQty: 49, engravingCostPerUnit: vol25, discountPercent: 30, label: 'Mayorista Intermedio (25 a 49 u.)' },
      { minQty: 50, maxQty: 9999, engravingCostPerUnit: vol50, discountPercent: 35, label: 'Mayorista Corporativo (+50 u.)' }
    ]
  };

  if (typeof saveCustomizationPricingConfig === 'function') {
    saveCustomizationPricingConfig(newConfig);
  } else {
    localStorage.setItem('mates_rio_customization_pricing', JSON.stringify(newConfig));
  }

  if (window.MatesRioCloudSync && typeof window.MatesRioCloudSync.pushNow === 'function') {
    window.MatesRioCloudSync.pushNow();
  }

  if (!silent) {
    logAuditAction('Precios de Personalización', `Mate: ${formatARS(matePrice)}, Termo: ${formatARS(termoPrice)}, Caja: ${formatARS(cajaPrice)}`);
  }
  showAdminToast('¡Precios del personalizador actualizados y sincronizados!', 'fa-circle-check');
}

const _origSwitchDesignTab = switchDesignTab;
switchDesignTab = function(tabName) {
  injectCustomizerPricingAdminPanel();
  currentDesignTab = tabName;

  document.querySelectorAll('.home-design-tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.id === `tab-btn-${tabName}`);
  });

  const panels = ['slides', 'categories', 'occasions', 'customizer-pricing'];
  panels.forEach(p => {
    const panel = document.getElementById(`design-panel-${p}`);
    if (panel) {
      if (p === tabName) {
        panel.style.display = 'block';
        panel.classList.add('active');
      } else {
        panel.style.display = 'none';
        panel.classList.remove('active');
      }
    }
  });

  if (tabName === 'slides') renderAdminSlidesList();
  if (tabName === 'categories') renderAdminCategoriesGrid();
  if (tabName === 'occasions') renderOccasionSettings();
  if (tabName === 'customizer-pricing') renderCustomizerPricingAdmin();
};

document.addEventListener('DOMContentLoaded', () => {
  injectCustomizerPricingAdminPanel();
  updateAdminTopSyncBadge();
  setInterval(updateAdminTopSyncBadge, 4000);
});

// ==========================================================================
// 10. GESTOR DE SINCRONIZACIÓN MULTI-DISPOSITIVOS & RESPALDOS
// ==========================================================================
function renderSyncSection() {
  if (!window.MatesRioSyncManager) return;
  const stats = window.MatesRioSyncManager.getStats();

  const customEl = document.getElementById('sync-stat-custom');
  const editedEl = document.getElementById('sync-stat-edited');
  const invEl = document.getElementById('sync-stat-inv');
  const slidesEl = document.getElementById('sync-stat-slides');
  const dateEl = document.getElementById('sync-stat-date');
  const apiInput = document.getElementById('sync-custom-api-input');
  const statusBadge = document.getElementById('sync-server-status-badge');

  if (customEl) customEl.textContent = stats.customCount;
  if (editedEl) editedEl.textContent = stats.editedCount;
  if (invEl) invEl.textContent = stats.invCount;
  if (slidesEl) slidesEl.textContent = stats.slidesCount;

  if (dateEl) {
    if (stats.lastUpdatedAt > 0) {
      const d = new Date(stats.lastUpdatedAt);
      dateEl.textContent = d.toLocaleString('es-AR');
    } else {
      dateEl.textContent = 'Sin sincronizaciones previas';
    }
  }

  const storedCustom = localStorage.getItem('mates_rio_custom_api_url') || '';
  if (apiInput && !apiInput.value) {
    apiInput.value = storedCustom;
  }

  if (statusBadge) {
    const isOnline = stats.activeApiUrl && !stats.activeApiUrl.includes('Ephemeral');
    statusBadge.innerHTML = isOnline
      ? `<span class="sync-dot dot-online"></span> Conectado a Servidor (${stats.activeApiUrl})`
      : `<span class="sync-dot dot-local"></span> Almacenamiento Local Activo`;
  }

  updateAdminTopSyncBadge();
}

function updateAdminTopSyncBadge() {
  const pill = document.getElementById('admin-topbar-sync-status');
  if (!pill || !window.MatesRioSyncManager) return;
  const stats = window.MatesRioSyncManager.getStats();

  if (stats.hasAdminCustomizations) {
    pill.classList.remove('status-offline');
    pill.classList.add('status-active');
    pill.innerHTML = `<i class="fas fa-arrows-rotate"></i> <span>${stats.customCount + stats.editedCount} Cambios Activos</span>`;
    pill.title = 'Hacé clic para ver o transferir cambios entre dispositivos';
  } else {
    pill.classList.remove('status-active');
    pill.classList.add('status-offline');
    pill.innerHTML = `<i class="fas fa-circle-check"></i> <span>Catálogo Sincronizado</span>`;
    pill.title = 'Todos los dispositivos están sincronizados';
  }
}

async function copyAdminSyncCode() {
  try {
    if (!window.MatesRioSyncManager) return;
    const token = window.MatesRioSyncManager.exportCompactToken();
    await navigator.clipboard.writeText(token);
    showAdminToast('¡Código de sincronización copiado al portapapeles! Pegalo en el otro dispositivo para aplicar los cambios.', 'fa-copy');
  } catch (err) {
    console.error('Error copiando código:', err);
    // Fallback: mostrar modal con textarea
    openImportSyncModal(true);
  }
}

async function copyAdminSyncLink() {
  try {
    if (!window.MatesRioSyncManager) return;
    const link = window.MatesRioSyncManager.generateShareLink();
    await navigator.clipboard.writeText(link);
    showAdminToast('¡Enlace directo copiado! Abrilo en cualquier teléfono o computadora para sincronizarlo en 1 clic.', 'fa-link');
  } catch (err) {
    console.error('Error copiando enlace:', err);
    showAdminToast('No se pudo copiar el enlace automáticamente al portapapeles.', 'fa-triangle-exclamation');
  }
}

function openImportSyncModal(isExport = false) {
  const modal = document.getElementById('import-sync-modal');
  const textarea = document.getElementById('sync-import-textarea');
  const title = document.getElementById('sync-modal-title');
  const applyBtn = document.getElementById('sync-apply-btn');

  if (modal) modal.style.display = 'flex';
  if (textarea) {
    if (isExport && window.MatesRioSyncManager) {
      textarea.value = window.MatesRioSyncManager.exportCompactToken();
      textarea.select();
      if (title) title.innerHTML = '<i class="fas fa-share-nodes"></i> Código de Sincronización para Compartir';
      if (applyBtn) applyBtn.style.display = 'none';
    } else {
      textarea.value = '';
      textarea.placeholder = 'Pegá aquí el código de sincronización o el enlace directo enviado por el dueño de la web...';
      if (title) title.innerHTML = '<i class="fas fa-file-import"></i> Pegar Cambios de Otro Dispositivo';
      if (applyBtn) applyBtn.style.display = 'inline-flex';
    }
  }
}

function closeImportSyncModal() {
  const modal = document.getElementById('import-sync-modal');
  if (modal) modal.style.display = 'none';
}

function applyAdminImportSync() {
  const textarea = document.getElementById('sync-import-textarea');
  const val = (textarea?.value || '').trim();
  if (!val) {
    showAdminToast('Por favor pegá el código o enlace antes de aplicar.', 'fa-triangle-exclamation');
    return;
  }

  try {
    if (!window.MatesRioSyncManager) throw new Error('Gestor de sincronización no disponible');
    window.MatesRioSyncManager.importData(val);
    closeImportSyncModal();
    renderInventoryTable();
    renderAdminSlidesList();
    renderAdminCategoriesGrid();
    renderSyncSection();
    showAdminToast('¡Cambios importados y aplicados con éxito en todo el catálogo!', 'fa-circle-check');
    logAuditAction('Importación de Sincronización', 'Se aplicaron cambios transferidos desde otro dispositivo');
  } catch (err) {
    console.error('Error importando sincronización:', err);
    showAdminToast('El código ingresado no es válido. Verificá que esté completo.', 'fa-triangle-exclamation');
  }
}

function exportAdminBackupJson() {
  if (window.MatesRioSyncManager) {
    window.MatesRioSyncManager.downloadBackup();
    showAdminToast('¡Descarga de respaldo iniciada!', 'fa-download');
    logAuditAction('Respaldo de Catálogo', 'Se descargó una copia de seguridad en formato JSON');
  }
}

function triggerImportBackupFileInput() {
  const input = document.getElementById('sync-backup-file-input');
  if (input) input.click();
}

function handleBackupFileUpload(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const content = e.target.result;
      if (window.MatesRioSyncManager) {
        window.MatesRioSyncManager.importData(content);
        renderInventoryTable();
        renderAdminSlidesList();
        renderAdminCategoriesGrid();
        renderSyncSection();
        showAdminToast('¡Respaldo JSON restaurado y aplicado exitosamente!', 'fa-circle-check');
        logAuditAction('Restauración de Respaldo', `Se cargó el archivo ${file.name}`);
      }
    } catch (err) {
      console.error('Error leyendo archivo de respaldo:', err);
      showAdminToast('El archivo seleccionado no tiene un formato válido de respaldo.', 'fa-triangle-exclamation');
    }
  };
  reader.readAsText(file);
  event.target.value = '';
}

function saveCustomApiUrl() {
  const input = document.getElementById('sync-custom-api-input');
  const val = (input?.value || '').trim();
  if (val) {
    localStorage.setItem('mates_rio_custom_api_url', val);
    showAdminToast('URL de servidor personalizada guardada.', 'fa-check');
  } else {
    localStorage.removeItem('mates_rio_custom_api_url');
    showAdminToast('URL de servidor restablecida al valor por defecto.', 'fa-check');
  }
  if (window.MatesRioCloudSync && typeof window.MatesRioCloudSync.pull === 'function') {
    window.MatesRioCloudSync.pull();
  }
  renderSyncSection();
}

function resetCustomApiUrl() {
  const input = document.getElementById('sync-custom-api-input');
  if (input) input.value = '';
  localStorage.removeItem('mates_rio_custom_api_url');
  showAdminToast('URL de servidor restablecida a automática.', 'fa-rotate-left');
  if (window.MatesRioCloudSync && typeof window.MatesRioCloudSync.pull === 'function') {
    window.MatesRioCloudSync.pull();
  }
  renderSyncSection();
}

// ==========================================================================
// GESTIÓN INTEGRAL DE ACTIVOS DEL PERSONALIZADOR (ÍCONOS & PLANTILLAS)
// ==========================================================================

const BUILTIN_CUSTOMIZER_ICONS = [
  // Deportes
  { id: 'afa', name: 'AFA 3 Estrellas', category: 'deportes', categoryName: '🏆 Escudos Deportivos', file: 'assets/images/designs/afa.svg' },
  { id: 'boca', name: 'Boca Juniors', category: 'deportes', categoryName: '🏆 Escudos Deportivos', file: 'assets/images/designs/boca.svg' },
  { id: 'river', name: 'River Plate', category: 'deportes', categoryName: '🏆 Escudos Deportivos', file: 'assets/images/designs/river.svg' },
  { id: 'belgrano', name: 'Belgrano de Córdoba', category: 'deportes', categoryName: '🏆 Escudos Deportivos', file: 'assets/images/designs/belgrano.svg' },
  { id: 'talleres', name: 'Talleres de Córdoba', category: 'deportes', categoryName: '🏆 Escudos Deportivos', file: 'assets/images/designs/talleres.svg' },
  { id: 'racing', name: 'Racing Club', category: 'deportes', categoryName: '🏆 Escudos Deportivos', file: 'assets/images/designs/racing.svg' },
  { id: 'independiente', name: 'Independiente', category: 'deportes', categoryName: '🏆 Escudos Deportivos', file: 'assets/images/designs/independiente.svg' },
  { id: 'sanlorenzo', name: 'San Lorenzo', category: 'deportes', categoryName: '🏆 Escudos Deportivos', file: 'assets/images/designs/sanlorenzo.svg' },
  { id: 'central', name: 'Rosario Central', category: 'deportes', categoryName: '🏆 Escudos Deportivos', file: 'assets/images/designs/central.svg' },
  { id: 'newells', name: "Newell's Old Boys", category: 'deportes', categoryName: '🏆 Escudos Deportivos', file: 'assets/images/designs/newells.svg' },
  { id: 'instituto', name: 'Instituto ACC', category: 'deportes', categoryName: '🏆 Escudos Deportivos', file: 'assets/images/designs/instituto.svg' },
  // Criollos
  { id: 'soldemayo', name: 'Sol de Mayo', category: 'criollo', categoryName: '🇦🇷 Motivos Criollos & Tradición', file: 'assets/images/designs/soldemayo.svg' },
  { id: 'escarapela', name: 'Escarapela Argentina', category: 'criollo', categoryName: '🇦🇷 Motivos Criollos & Tradición', file: 'assets/images/designs/escarapela.svg' },
  { id: 'ceibo', name: 'Flor de Ceibo Nacional', category: 'criollo', categoryName: '🇦🇷 Motivos Criollos & Tradición', file: 'assets/images/designs/ceibo.svg' },
  { id: 'mate_icono', name: 'Mate Tradicional Imperial', category: 'criollo', categoryName: '🇦🇷 Motivos Criollos & Tradición', file: 'assets/images/designs/mate.svg' },
  { id: 'cruz', name: 'Cruz Criolla Gauchesca', category: 'criollo', categoryName: '🇦🇷 Motivos Criollos & Tradición', file: 'assets/images/designs/cruz.svg' },
  { id: 'caballo', name: 'Caballo Criollo', category: 'criollo', categoryName: '🇦🇷 Motivos Criollos & Tradición', file: 'assets/images/designs/caballo.svg' },
  { id: 'guardapampa', name: 'Guarda Pampa', category: 'criollo', categoryName: '🇦🇷 Motivos Criollos & Tradición', file: 'assets/images/designs/guardapampa.svg' },
  { id: 'malvinas', name: 'Islas Malvinas', category: 'criollo', categoryName: '🇦🇷 Motivos Criollos & Tradición', file: 'assets/images/designs/malvinas.svg' },
  { id: 'mapa', name: 'Silueta Argentina', category: 'criollo', categoryName: '🇦🇷 Motivos Criollos & Tradición', file: 'assets/images/designs/mapa.svg' },
  // Fauna
  { id: 'condor', name: 'Cóndor Andino', category: 'fauna', categoryName: '🦅 Fauna & Naturaleza', file: 'assets/images/designs/condor.svg' },
  { id: 'hornero', name: 'Hornero Nacional', category: 'fauna', categoryName: '🦅 Fauna & Naturaleza', file: 'assets/images/designs/hornero.svg' },
  { id: 'carpincho', name: 'Carpincho', category: 'fauna', categoryName: '🦅 Fauna & Naturaleza', file: 'assets/images/designs/carpincho.svg' },
  { id: 'guanaco', name: 'Guanaco Criollo', category: 'fauna', categoryName: '🦅 Fauna & Naturaleza', file: 'assets/images/designs/guanaco.svg' },
  { id: 'ciervo', name: 'Ciervo de los Pantanos', category: 'fauna', categoryName: '🦅 Fauna & Naturaleza', file: 'assets/images/designs/ciervo.svg' },
  // Símbolos
  { id: 'corona', name: 'Corona Imperial', category: 'simbolos', categoryName: '✨ Símbolos & Formas', file: 'assets/images/designs/corona.svg' },
  { id: 'laurel', name: 'Corona de Laureles', category: 'simbolos', categoryName: '✨ Símbolos & Formas', file: 'assets/images/designs/laurel.svg' },
  { id: 'estrella_fed', name: 'Estrella Federal', category: 'simbolos', categoryName: '✨ Símbolos & Formas', file: 'assets/images/designs/estrella_fed.svg' },
  { id: 'infinito', name: 'Infinito Eterno', category: 'simbolos', categoryName: '✨ Símbolos & Formas', file: 'assets/images/designs/infinito.svg' },
  { id: 'corazon', name: 'Corazón de Gaucho', category: 'simbolos', categoryName: '✨ Símbolos & Formas', file: 'assets/images/designs/corazon.svg' }
];

const ADMIN_TEMPLATE_CATEGORY_LABELS = {
  futbol_cordoba: 'Fútbol de Córdoba',
  futbol_argentino: 'Fútbol Argentino & Selección',
  pop_urbano: 'Pop & Música Urbana',
  rock_cuarteto: 'Rock Nacional & Cuarteto',
  regalos: 'Regalos & Fechas Especiales',
  signos: 'Signos & Astrología',
  personajes: 'Anime & Personajes',
  criollos: 'Argentina & Tradición',
  automovilismo: 'Fórmula 1 & Automovilismo',
  naturaleza: 'Naturaleza & Mascotas',
  religion: 'Religión & Fe'
};

const BUILTIN_CUSTOMIZER_TEMPLATES = [
  // --- MATES (69: 68 finales + Papa León XIV) ---
  { id: 'tpl_mate_belgrano_gigante', product: 'mate', category: 'futbol_cordoba', name: 'Belgrano — El Gigante de Alberdi', subtitle: 'Escudo, estadio y la única hinchada de Córdoba', file: 'assets/images/templates/mate/mate_belgrano_gigante.png', items: [] },
  { id: 'tpl_mate_belgrano_apertura_2026', product: 'mate', category: 'futbol_cordoba', name: 'Belgrano — Campeón Apertura 2026', subtitle: 'Escudo CAB, 1905, figuras y campeonato 2026', file: 'assets/images/templates/mate/mate_belgrano_apertura_2026.png', items: [] },
  { id: 'tpl_mate_belgrano_popular_2026', product: 'mate', category: 'futbol_cordoba', name: 'Belgrano — El Más Popular 2026', subtitle: 'Collage pirata con estadio, copa y calavera', file: 'assets/images/templates/mate/mate_belgrano_popular_2026.png', items: [] },
  { id: 'tpl_mate_belgrano_piratas_alberdi', product: 'mate', category: 'futbol_cordoba', name: 'Belgrano — Los Piratas de Alberdi', subtitle: 'Campeón Apertura 2026, 1905 y jugadores', file: 'assets/images/templates/mate/mate_belgrano_piratas_alberdi.png', items: [] },
  { id: 'tpl_mate_belgrano_dia_padre', product: 'mate', category: 'futbol_cordoba', name: 'Belgrano — Feliz Día Papá', subtitle: 'Dedicatoria para papá pirata + estadio y escudos', file: 'assets/images/templates/mate/mate_belgrano_dia_padre.png', items: [] },
  { id: 'tpl_mate_belgrano_campeon_copas', product: 'mate', category: 'futbol_cordoba', name: 'Belgrano — Campeón 24/05/2026 (Copas)', subtitle: 'Calavera, estadio, escudo y festejos con la copa', file: 'assets/images/templates/mate/mate_belgrano_campeon_copas.png', items: [] },
  { id: 'tpl_mate_belgrano_campeon_idolos', product: 'mate', category: 'futbol_cordoba', name: 'Belgrano — Campeón 24/05/2026 (Ídolos)', subtitle: 'Letra B, estadio, escudo CAB y figuras piratas', file: 'assets/images/templates/mate/mate_belgrano_campeon_idolos.png', items: [] },
  { id: 'tpl_mate_belgrano_mi_vida', product: 'mate', category: 'futbol_cordoba', name: 'Belgrano — La Vida me Hizo de Belgrano', subtitle: 'Frase icónica, ancla pirata y escudo CAB', file: 'assets/images/templates/mate/mate_belgrano_mi_vida.png', items: [] },
  { id: 'tpl_mate_belgrano_1905_clasico', product: 'mate', category: 'futbol_cordoba', name: 'Belgrano — CAB 1905 Clásico', subtitle: 'Minimalista con escudo, calavera y 1905', file: 'assets/images/templates/mate/mate_belgrano_1905_clasico.png', items: [] },
  { id: 'tpl_mate_talleres_1913_collage', product: 'mate', category: 'futbol_cordoba', name: 'Talleres — Collage 1913 & 1999', subtitle: 'Escudos, historia, estrellas y estadio', file: 'assets/images/templates/mate/mate_talleres_1913_collage.png', items: [] },
  { id: 'tpl_mate_talleres_historia_1913', product: 'mate', category: 'futbol_cordoba', name: 'Talleres — Grande por su Historia 1913', subtitle: 'Diseño sobrio con frase, escudo y año 1913', file: 'assets/images/templates/mate/mate_talleres_historia_1913.png', items: [] },
  { id: 'tpl_mate_talleres_matador', product: 'mate', category: 'futbol_cordoba', name: 'Talleres — Club Atlético Matador', subtitle: 'Copa 1999, escudos, figuras y título Matador', file: 'assets/images/templates/mate/mate_talleres_matador.png', items: [] },
  { id: 'tpl_mate_talleres_idolos', product: 'mate', category: 'futbol_cordoba', name: 'Talleres — Ídolos Albiazules', subtitle: 'Collage con ídolos, escudo CAT y estadio', file: 'assets/images/templates/mate/mate_talleres_idolos.png', items: [] },
  { id: 'tpl_mate_instituto_gloria', product: 'mate', category: 'futbol_cordoba', name: 'Instituto ACC — La Gloria 1918', subtitle: 'El único club de la ciudad, Monumental y escudos', file: 'assets/images/templates/mate/mate_instituto_gloria.png', items: [] },
  { id: 'tpl_mate_instituto_albirrojo', product: 'mate', category: 'futbol_cordoba', name: 'Instituto ACC — Albirrojo 1918', subtitle: 'Ascenso 19/11/22, estadio y frase albirroja', file: 'assets/images/templates/mate/mate_instituto_albirrojo.png', items: [] },
  { id: 'tpl_mate_instituto_minimal', product: 'mate', category: 'futbol_cordoba', name: 'Instituto ACC — Clásico Minimalista', subtitle: 'Diseño sobrio con siglas IACC, 1918 y escudo', file: 'assets/images/templates/mate/mate_instituto_minimal.png', items: [] },
  { id: 'tpl_mate_seleccion_argentina', product: 'mate', category: 'futbol_argentino', name: 'Selección Argentina — Campeones 18-12-22', subtitle: 'Messi, D10S, 3 estrellas, copas y fecha histórica', file: 'assets/images/templates/mate/mate_seleccion_argentina.png', items: [] },
  { id: 'tpl_mate_boca_mitad_mas_uno', product: 'mate', category: 'futbol_argentino', name: 'Boca Juniors — La Mitad Más Uno', subtitle: 'Collage con ídolos, escudo CABJ y copas', file: 'assets/images/templates/mate/mate_boca_mitad_mas_uno.png', items: [] },
  { id: 'tpl_mate_boca_escudos', product: 'mate', category: 'futbol_argentino', name: 'Boca Juniors — Escudos Históricos', subtitle: 'Evolución de escudos de Boca (personalizable)', file: 'assets/images/templates/mate/mate_boca_escudos.png', items: [] },
  { id: 'tpl_mate_river_plate', product: 'mate', category: 'futbol_argentino', name: 'River Plate — CARP 9/12/18', subtitle: 'El Monumental, Libertadores, escudos e ídolos', file: 'assets/images/templates/mate/mate_river_plate.png', items: [] },
  { id: 'tpl_mate_independiente', product: 'mate', category: 'futbol_argentino', name: 'Independiente — Rey de Copas', subtitle: 'Escudo CAI, 7 Libertadores y títulos', file: 'assets/images/templates/mate/mate_independiente.png', items: [] },
  { id: 'tpl_mate_racing_academia', product: 'mate', category: 'futbol_argentino', name: 'Racing Club — La Academia', subtitle: 'El Cilindro de Avellaneda y escudos históricos', file: 'assets/images/templates/mate/mate_racing_academia.png', items: [] },
  { id: 'tpl_mate_san_lorenzo', product: 'mate', category: 'futbol_argentino', name: 'San Lorenzo — Los Cuervos 1908', subtitle: 'Escudos de Boedo, campeones de América y detalles', file: 'assets/images/templates/mate/mate_san_lorenzo.png', items: [] },
  { id: 'tpl_mate_estudiantes_lp', product: 'mate', category: 'futbol_argentino', name: 'Estudiantes de La Plata — El Pincha', subtitle: 'Zubeldía, Verón, Estadio UNO y mística pincha', file: 'assets/images/templates/mate/mate_estudiantes_lp.png', items: [] },
  { id: 'tpl_mate_velez_sarsfield', product: 'mate', category: 'futbol_argentino', name: 'Vélez Sarsfield — El Fortín', subtitle: 'Escudos clásicos del Club Atlético Vélez Sarsfield', file: 'assets/images/templates/mate/mate_velez_sarsfield.png', items: [] },
  { id: 'tpl_mate_boca_1905_clasico', product: 'mate', category: 'futbol_argentino', name: 'Boca Juniors — Club Atlético 1905', subtitle: 'Escudos históricos CABJ, estrellas y año 1905', file: 'assets/images/templates/mate/mate_boca_1905_clasico.png', items: [] },
  { id: 'tpl_mate_river_madrid_2018', product: 'mate', category: 'futbol_argentino', name: 'River Plate — 9/12/2018 & El Monumental', subtitle: '3-1, Pity, Quintero, Enzo, Gallardo, corbata Labruna y escudos', file: 'assets/images/templates/mate/mate_river_madrid_2018.png', items: [] },
  { id: 'tpl_mate_messi_ultimo_tango', product: 'mate', category: 'futbol_argentino', name: 'Messi — El Último Tango (2006–2022)', subtitle: 'Evolución mundialista de Messi: 2006, 2010, 2014, 2018 y Campeón 2022', file: 'assets/images/templates/mate/mate_messi_ultimo_tango.png', items: [] },
  { id: 'tpl_mate_tini_collage', product: 'mate', category: 'pop_urbano', name: 'Tini — Collage & Retratos', subtitle: 'Futttura, retratos e íconos de Tini', file: 'assets/images/templates/mate/mate_tini_collage.png', items: [] },
  { id: 'tpl_mate_tini_futttura', product: 'mate', category: 'pop_urbano', name: 'Tini — Futttura & Canciones', subtitle: 'Frases, mariposas, 22 y símbolos de Futttura', file: 'assets/images/templates/mate/mate_tini_futttura.png', items: [] },
  { id: 'tpl_mate_taylor_swift', product: 'mate', category: 'pop_urbano', name: 'Taylor Swift — 1989 & Red', subtitle: 'Retrato, Shake It Off, 13 y eras icónicas', file: 'assets/images/templates/mate/mate_taylor_swift.png', items: [] },
  { id: 'tpl_mate_lali', product: 'mate', category: 'pop_urbano', name: 'Lali — Disciplina & Soy', subtitle: 'Símbolos, frases y estética pop de Lali', file: 'assets/images/templates/mate/mate_lali.png', items: [] },
  { id: 'tpl_mate_maria_becerra', product: 'mate', category: 'pop_urbano', name: 'María Becerra — La Nena de Argentina', subtitle: 'Retratos, frases y firmas de María Becerra', file: 'assets/images/templates/mate/mate_maria_becerra.png', items: [] },
  { id: 'tpl_mate_karol_g_bichota', product: 'mate', category: 'pop_urbano', name: 'Karol G — La Bichota TQG', subtitle: 'Retratos, flores, corazón y siglas KG', file: 'assets/images/templates/mate/mate_karol_g_bichota.png', items: [] },
  { id: 'tpl_mate_duki', product: 'mate', category: 'pop_urbano', name: 'Duki — Modo Diablo & 24/7', subtitle: 'Ameri, Rockstar, 5202 y tatuajes icónicos', file: 'assets/images/templates/mate/mate_duki.png', items: [] },
  { id: 'tpl_mate_trueno', product: 'mate', category: 'pop_urbano', name: 'Trueno — Real Gangsta Love', subtitle: 'Retratos, Feel Me y estética urbana', file: 'assets/images/templates/mate/mate_trueno.png', items: [] },
  { id: 'tpl_mate_morat', product: 'mate', category: 'pop_urbano', name: 'Morat — Banda & Símbolos', subtitle: 'Integrantes, guitarra, letras y logo Morat', file: 'assets/images/templates/mate/mate_morat.png', items: [] },
  { id: 'tpl_mate_louis_tomlinson', product: 'mate', category: 'pop_urbano', name: 'Louis Tomlinson — LT1 & FITF', subtitle: 'Retratos, 28, Doncaster y Two of Us', file: 'assets/images/templates/mate/mate_louis_tomlinson.png', items: [] },
  { id: 'tpl_mate_milo_j_111', product: 'mate', category: 'pop_urbano', name: 'Milo J — La Vida es Corta (111)', subtitle: 'Logo Milo J, 111 y frases de sus canciones', file: 'assets/images/templates/mate/mate_milo_j_111.png', items: [] },
  { id: 'tpl_mate_tini_cupido', product: 'mate', category: 'pop_urbano', name: 'Tini — I Love Tini & Cupido', subtitle: 'Logo Tini, Futttura, Martina Stoessel, Cupido y corazones', file: 'assets/images/templates/mate/mate_tini_cupido.png', items: [] },
  { id: 'tpl_mate_lali_fanatico', product: 'mate', category: 'pop_urbano', name: 'Lali — Fanático & Obsesión', subtitle: 'Retratos de Lali, Disciplina, ¿Quiénes Son?, 33 y letras', file: 'assets/images/templates/mate/mate_lali_fanatico.png', items: [] },
  { id: 'tpl_mate_airbag_collage', product: 'mate', category: 'rock_cuarteto', name: 'Airbag — The Sardellis Collage', subtitle: 'Collage completo con guitarras, títulos y letras', file: 'assets/images/templates/mate/mate_airbag_collage.png', items: [] },
  { id: 'tpl_mate_airbag_frases', product: 'mate', category: 'rock_cuarteto', name: 'Airbag — Frases & Guitarras', subtitle: 'Retratos, guitarras eléctricas y frases', file: 'assets/images/templates/mate/mate_airbag_frases.png', items: [] },
  { id: 'tpl_mate_airbag_callejeros', product: 'mate', category: 'rock_cuarteto', name: 'Airbag x Callejeros', subtitle: 'Fusión rockera con Airbag y CJS', file: 'assets/images/templates/mate/mate_airbag_callejeros.png', items: [] },
  { id: 'tpl_mate_calamaro', product: 'mate', category: 'rock_cuarteto', name: 'Andrés Calamaro — Rock & Letras', subtitle: 'Retratos y frases inolvidables de El Salmón', file: 'assets/images/templates/mate/mate_calamaro.png', items: [] },
  { id: 'tpl_mate_indio_solari', product: 'mate', category: 'rock_cuarteto', name: 'Indio Solari — Los Redondos', subtitle: 'Retrato del Indio y frases ricoteras', file: 'assets/images/templates/mate/mate_indio_solari.png', items: [] },
  { id: 'tpl_mate_tan_bionica', product: 'mate', category: 'rock_cuarteto', name: 'Tan Biónica — La Melodía de Dios', subtitle: 'Chano, Ciudad Mágica y símbolos de la banda', file: 'assets/images/templates/mate/mate_tan_bionica.png', items: [] },
  { id: 'tpl_mate_ulises_bueno', product: 'mate', category: 'rock_cuarteto', name: 'Ulises Bueno — Puro Cuarteto', subtitle: 'Retratos, firma y escudo cuartetero cordobés', file: 'assets/images/templates/mate/mate_ulises_bueno.png', items: [] },
  { id: 'tpl_mate_la_renga_73', product: 'mate', category: 'rock_cuarteto', name: 'La Renga — Ponerle Alas a mi Destino (73)', subtitle: 'Logo La Renga, 73, estrellas y frases rockeras', file: 'assets/images/templates/mate/mate_la_renga_73.png', items: [] },
  { id: 'tpl_mate_intoxicados', product: 'mate', category: 'rock_cuarteto', name: 'Intoxicados — Frases & Rock', subtitle: 'Logo Intoxicados, "Todo esto va a pasar" y letras clásicas', file: 'assets/images/templates/mate/mate_intoxicados.png', items: [] },
  { id: 'tpl_mate_charly_garcia', product: 'mate', category: 'rock_cuarteto', name: 'Charly García — Say No More', subtitle: 'Retrato de Charly, 1951, Say No More y letras icónicas', file: 'assets/images/templates/mate/mate_charly_garcia.png', items: [] },
  { id: 'tpl_mate_los_piojos_87', product: 'mate', category: 'rock_cuarteto', name: 'Los Piojos — 87 & Ritual Piojoso', subtitle: 'Logo Los Piojos, 87, Civilización, Ciro y letras clásicas', file: 'assets/images/templates/mate/mate_los_piojos_87.png', items: [] },
  { id: 'tpl_mate_indio_vivir_solo', product: 'mate', category: 'rock_cuarteto', name: 'Indio Solari — Vivir Solo Cuesta Vida', subtitle: 'Retratos, PR, "A brillar mi amor" y "El lujo es vulgaridad"', file: 'assets/images/templates/mate/mate_indio_vivir_solo.png', items: [] },
  { id: 'tpl_mate_abel_pintos', product: 'mate', category: 'rock_cuarteto', name: 'Abel Pintos — Letras & Guitarra', subtitle: 'Retrato de Abel Pintos, guitarra y frases de sus canciones', file: 'assets/images/templates/mate/mate_abel_pintos.png', items: [] },
  { id: 'tpl_mate_callejeros_alma', product: 'mate', category: 'rock_cuarteto', name: 'Callejeros — Con Vos mi Alma se Volvió a Iluminar', subtitle: 'Logo Callejeros, CJS y frases clásicas del rock nacional', file: 'assets/images/templates/mate/mate_callejeros_alma.png', items: [] },
  { id: 'tpl_mate_signo_aries_luna', product: 'mate', category: 'signos', name: 'Aries & Fases Lunares', subtitle: 'Signo de Aries, ciclos de la luna, sol y estrellas', file: 'assets/images/templates/mate/mate_signo_aries_luna.png', items: [] },
  { id: 'tpl_mate_signo_capricornio', product: 'mate', category: 'signos', name: 'Signo Capricornio', subtitle: 'Constelación, Saturno y rasgos de Capricornio', file: 'assets/images/templates/mate/mate_signo_capricornio.png', items: [] },
  { id: 'tpl_mate_signo_escorpio', product: 'mate', category: 'signos', name: 'Signo Escorpio', subtitle: 'Constelación, elemento agua, Plutón y escorpión', file: 'assets/images/templates/mate/mate_signo_escorpio.png', items: [] },
  { id: 'tpl_mate_signo_leo', product: 'mate', category: 'signos', name: 'Signo Leo — Corazón de León', subtitle: 'León, constelación, "Corazón de león, alma de fuego" y lealtad', file: 'assets/images/templates/mate/mate_signo_leo.png', items: [] },
  { id: 'tpl_mate_signo_tauro', product: 'mate', category: 'signos', name: 'Signo Tauro — Constante y Leal', subtitle: 'Venus, constelación de Tauro, "Cuando quiero algo, lo construyo"', file: 'assets/images/templates/mate/mate_signo_tauro.png', items: [] },
  { id: 'tpl_mate_11_11_suenos', product: 'mate', category: 'signos', name: '11:11 — Hasta que Sea Como lo Soñamos', subtitle: 'Frase manifestación, 11:11, fases lunares, ojo turco y loto', file: 'assets/images/templates/mate/mate_11_11_suenos.png', items: [] },
  { id: 'tpl_mate_dragon_ball', product: 'mate', category: 'personajes', name: 'Dragon Ball — Shenlong & Gokú', subtitle: 'Dragón Shenlong, esferas del dragón, Gokú y Freezer', file: 'assets/images/templates/mate/mate_dragon_ball.png', items: [] },
  { id: 'tpl_mate_dragon_ball_z_guerreros', product: 'mate', category: 'personajes', name: 'Dragon Ball Z — Guerreros Z & Villanos', subtitle: 'Logo DBZ, Gokú, Vegeta, Gohan, Cell y Freezer', file: 'assets/images/templates/mate/mate_dragon_ball_z_guerreros.png', items: [] },
  { id: 'tpl_mate_stranger_things', product: 'mate', category: 'personajes', name: 'Stranger Things — Hellfire Club', subtitle: "Logo Stranger Things, Demogorgon, bicicletas y Friends Don't Lie", file: 'assets/images/templates/mate/mate_stranger_things.png', items: [] },
  { id: 'tpl_mate_argentina_malvinas', product: 'mate', category: 'criollos', name: 'Argentina — Mi Tierra Querida', subtitle: 'Islas Malvinas 2 de Abril 1982, Sol de Mayo y laureles', file: 'assets/images/templates/mate/mate_argentina_malvinas.png', items: [] },
  { id: 'tpl_mate_argentina_ruta40', product: 'mate', category: 'criollos', name: 'Argentina — Ruta 40 & Patagonia', subtitle: 'Cordillera, faro del Fin del Mundo, Ruta 40, carpincho y yerba', file: 'assets/images/templates/mate/mate_argentina_ruta40.png', items: [] },
  { id: 'tpl_mate_formula_1', product: 'mate', category: 'automovilismo', name: 'Fórmula 1 — Escuderías F1', subtitle: 'Logo F1 con Ferrari, Red Bull, Mercedes, Williams, Audi y Aston Martin', file: 'assets/images/templates/mate/mate_formula_1.png', items: [] },
  { id: 'tpl_mate_hojitas_salchicha', product: 'mate', category: 'naturaleza', name: 'Hojitas Botánicas & Perro Salchicha', subtitle: 'Corona de ramas delicadas con perrito salchicha', file: 'assets/images/templates/mate/mate_hojitas_salchicha.png', items: [] },
  { id: 'tpl_papa_leon_xiv', product: 'mate', category: 'religion', name: 'Papa León XIV', subtitle: 'Virola con arcos, cruz y símbolos 100% editables', file: 'assets/images/designs/papa_leon/thumb_papa_leon.png', items: [] },

  // --- TERMOS (15) ---
  { id: 'tpl_termo_belgrano_campeones', product: 'termo', category: 'futbol_cordoba', name: 'Belgrano — Campeones 2026', subtitle: 'Escudo CAB, calavera pirata y festejos (Vertical)', file: 'assets/images/templates/termo/termo_belgrano_campeones.png', items: [] },
  { id: 'tpl_termo_belgrano_1905', product: 'termo', category: 'futbol_cordoba', name: 'Belgrano — Pirata 1905', subtitle: 'Ídolo, calavera, escudo CAB y año 1905 (Vertical)', file: 'assets/images/templates/termo/termo_belgrano_1905.png', items: [] },
  { id: 'tpl_termo_talleres_cuna', product: 'termo', category: 'futbol_cordoba', name: 'Talleres — Desde la Cuna 1913', subtitle: 'Frase vertical, escudos, copa y figura (Vertical)', file: 'assets/images/templates/termo/termo_talleres_cuna.png', items: [] },
  { id: 'tpl_termo_talleres_1913', product: 'termo', category: 'futbol_cordoba', name: 'Talleres — Escudos 1913 Clásico', subtitle: 'Escudos históricos albiazules y La Boutique (Vertical)', file: 'assets/images/templates/termo/termo_talleres_1913.png', items: [] },
  { id: 'tpl_termo_instituto_acc', product: 'termo', category: 'futbol_cordoba', name: 'Instituto ACC — Escudos Históricos', subtitle: 'Cuatro escudos históricos de La Gloria (Vertical)', file: 'assets/images/templates/termo/termo_instituto_acc.png', items: [] },
  { id: 'tpl_termo_360_argentina', product: 'termo', category: 'futbol_argentino', name: 'Selección Argentina — Grabado 360°', subtitle: 'Envolvente completo: Messi, Diego, 3 estrellas y copas', file: 'assets/images/templates/termo/termo_360_argentina.png', items: [] },
  { id: 'tpl_termo_argentina', product: 'termo', category: 'futbol_argentino', name: 'Selección Argentina — Vertical', subtitle: 'Messi con la Copa, escudo AFA y D10S (Vertical)', file: 'assets/images/templates/termo/termo_argentina.png', items: [] },
  { id: 'tpl_termo_360_river', product: 'termo', category: 'futbol_argentino', name: 'River Plate — Grabado 360°', subtitle: 'Envolvente completo: El Monumental, 9/12/18 y copas', file: 'assets/images/templates/termo/termo_360_river.png', items: [] },
  { id: 'tpl_termo_river_vertical', product: 'termo', category: 'futbol_argentino', name: 'River Plate — CARP 9/12/18', subtitle: 'Escudos, Gallardo, Libertadores y festejos (Vertical)', file: 'assets/images/templates/termo/termo_river_vertical.png', items: [] },
  { id: 'tpl_termo_taylor_swift', product: 'termo', category: 'pop_urbano', name: 'Taylor Swift — 1989 & Shake It Off', subtitle: 'Retrato, lentes, corazón y bola disco (Vertical)', file: 'assets/images/templates/termo/termo_taylor_swift.png', items: [] },
  { id: 'tpl_termo_tini_futttura', product: 'termo', category: 'pop_urbano', name: 'Tini — Futttura Collage', subtitle: 'Frases, símbolos y éxitos de Futttura (Vertical)', file: 'assets/images/templates/termo/termo_tini_futttura.png', items: [] },
  { id: 'tpl_termo_la_renga_73', product: 'termo', category: 'rock_cuarteto', name: 'La Renga — 73 & Ponerle Alas a mi Destino', subtitle: 'Logo La Renga, 73, símbolos y frase (Vertical)', file: 'assets/images/templates/termo/termo_la_renga_73.png', items: [] },
  { id: 'tpl_termo_airbag_calaveras', product: 'termo', category: 'rock_cuarteto', name: 'Airbag — Logo & Calaveras en Llamas', subtitle: 'Logo vertical de Airbag con calaveras flameantes (Vertical)', file: 'assets/images/templates/termo/termo_airbag_calaveras.png', items: [] },
  { id: 'tpl_termo_dragon_ball_z_goku', product: 'termo', category: 'personajes', name: 'Dragon Ball Z — Gokú & Esferas del Dragón', subtitle: 'Logo DBZ, Gokú con esferas y Super Saiyajin (Vertical)', file: 'assets/images/templates/termo/termo_dragon_ball_z_goku.png', items: [] },
  { id: 'tpl_termo_dragon_ball_shenlong', product: 'termo', category: 'personajes', name: 'Dragon Ball — Gokú Niño & Shenlong', subtitle: 'Gokú en la nube voladora, dragón Shenlong y esferas (Vertical)', file: 'assets/images/templates/termo/termo_dragon_ball_shenlong.png', items: [] },

  // --- CAJAS (29) ---
  { id: 'tpl_caja_seleccion_gloria', product: 'caja', category: 'futbol_argentino', name: 'Selección — Coronados de Gloria', subtitle: 'Messi, Diego, Copa del Mundo y equipo campeón', file: 'assets/images/templates/caja/caja_seleccion_gloria.png', items: [] },
  { id: 'tpl_caja_messi_campeon', product: 'caja', category: 'futbol_argentino', name: 'Lionel Messi — Argentina Campeón', subtitle: 'Messi besando la Copa, firma y 3 estrellas', file: 'assets/images/templates/caja/caja_messi_campeon.png', items: [] },
  { id: 'tpl_caja_mates_eternos_afa', product: 'caja', category: 'futbol_argentino', name: 'Que tus Mates sean Eternos — AFA', subtitle: 'Frase matera con escudo AFA, 3 estrellas y trofeos', file: 'assets/images/templates/caja/caja_mates_eternos_afa.png', items: [] },
  { id: 'tpl_caja_boca_mitad_mas_uno', product: 'caja', category: 'futbol_argentino', name: 'Boca Juniors — La Mitad Más Uno', subtitle: 'Escudo CABJ e ídolos históricos xeneizes', file: 'assets/images/templates/caja/caja_boca_mitad_mas_uno.png', items: [] },
  { id: 'tpl_caja_boca_escudo_idolo', product: 'caja', category: 'futbol_argentino', name: 'Boca Juniors — Escudo & Festejo', subtitle: 'Diseño limpio con escudo CABJ y festejo clásico', file: 'assets/images/templates/caja/caja_boca_escudo_idolo.png', items: [] },
  { id: 'tpl_caja_river_monumental', product: 'caja', category: 'futbol_argentino', name: 'River Plate — El Monumental & Copas', subtitle: 'Estadio Monumental, Copa Libertadores e ídolos', file: 'assets/images/templates/caja/caja_river_monumental.png', items: [] },
  { id: 'tpl_caja_river_el_mas_grande', product: 'caja', category: 'futbol_argentino', name: 'River Plate — El Más Grande & Estadio', subtitle: 'Escudo CARP clásico, "El Más Grande" y El Monumental', file: 'assets/images/templates/caja/caja_river_el_mas_grande.png', items: [] },
  { id: 'tpl_caja_messi_festejo', product: 'caja', category: 'futbol_argentino', name: 'Lionel Messi — Festejo Selección', subtitle: 'Retrato de alto contraste de Messi celebrando con la celeste y blanca', file: 'assets/images/templates/caja/caja_messi_festejo.png', items: [] },
  { id: 'tpl_caja_mama_mejor_mundo', product: 'caja', category: 'regalos', name: 'Día de la Madre — La Mejor Mamá del Mundo', subtitle: 'Tipografía clásica elegante con flores silvestres', file: 'assets/images/templates/caja/caja_mama_mejor_mundo.png', items: [] },
  { id: 'tpl_caja_mama_eres_mi_todo', product: 'caja', category: 'regalos', name: 'Día de la Madre — Eres Mi Todo', subtitle: 'Corona, lettering moderno y corazones', file: 'assets/images/templates/caja/caja_mama_eres_mi_todo.png', items: [] },
  { id: 'tpl_caja_mama_te_amo_floral', product: 'caja', category: 'regalos', name: 'Día de la Madre — Te Amo Mamá Floral', subtitle: 'Ilustración floral con mariposas, corazones y regalo', file: 'assets/images/templates/caja/caja_mama_te_amo_floral.png', items: [] },
  { id: 'tpl_caja_mama_fuerte_emprendedora', product: 'caja', category: 'regalos', name: 'Día de la Madre — Mamá Fuerte y Emprendedora', subtitle: 'Diseño ilustrado con flores, corona y mariposas', file: 'assets/images/templates/caja/caja_mama_fuerte_emprendedora.png', items: [] },
  { id: 'tpl_caja_dia_del_padre', product: 'caja', category: 'regalos', name: 'Día del Padre — La Vida es Mejor con un Papá como Vos', subtitle: 'Dedicatoria Feliz Día Papá con lettering y estrellas', file: 'assets/images/templates/caja/caja_dia_del_padre.png', items: [] },
  { id: 'tpl_caja_regalo_incondicional', product: 'caja', category: 'regalos', name: 'Regalo Especial — Gracias por Ser Incondicional', subtitle: 'Dedicatoria emotiva ideal para mamá, papá o seres queridos', file: 'assets/images/templates/caja/caja_regalo_incondicional.png', items: [] },
  { id: 'tpl_caja_belgrano_pirata', product: 'caja', category: 'futbol_cordoba', name: 'Belgrano — El Pirata Cordobés 1905', subtitle: 'Marco ornamental, calavera pirata, barco y escudo CAB', file: 'assets/images/templates/caja/caja_belgrano_pirata.png', items: [] },
  { id: 'tpl_caja_belgrano_campeon', product: 'caja', category: 'futbol_cordoba', name: 'Belgrano — Campeón Apertura 2026', subtitle: 'Collage de festejos, estrella y escudo CAB', file: 'assets/images/templates/caja/caja_belgrano_campeon.png', items: [] },
  { id: 'tpl_caja_belgrano_mona', product: 'caja', category: 'futbol_cordoba', name: 'Belgrano & La Mona Jiménez', subtitle: 'Escudo CAB, La Mona y "¿Quién se ha tomado todo el vino?"', file: 'assets/images/templates/caja/caja_belgrano_mona.png', items: [] },
  { id: 'tpl_caja_instituto_acc', product: 'caja', category: 'futbol_cordoba', name: 'Instituto ACC — Monumental 1918', subtitle: 'Estadio de Alta Córdoba, escudos y 1918', file: 'assets/images/templates/caja/caja_instituto_acc.png', items: [] },
  { id: 'tpl_caja_milo_j', product: 'caja', category: 'pop_urbano', name: 'Milo J — Morocho Color Lodo', subtitle: 'Desde Morón, retrato e inscripción de Milo J', file: 'assets/images/templates/caja/caja_milo_j.png', items: [] },
  { id: 'tpl_caja_tini_futttura', product: 'caja', category: 'pop_urbano', name: 'Tini — Futttura & Letras', subtitle: 'Letras de canciones, firma y símbolos de Tini', file: 'assets/images/templates/caja/caja_tini_futttura.png', items: [] },
  { id: 'tpl_caja_tini_retrato', product: 'caja', category: 'pop_urbano', name: 'Tini — Retrato Artístico', subtitle: 'Retrato de alto contraste con tipografía TINI', file: 'assets/images/templates/caja/caja_tini_retrato.png', items: [] },
  { id: 'tpl_caja_diarios_apotecaria', product: 'caja', category: 'personajes', name: 'Diarios de una Apotecaria', subtitle: 'Ilustración estilo manga de Maomao y Jinshi', file: 'assets/images/templates/caja/caja_diarios_apotecaria.png', items: [] },
  { id: 'tpl_caja_stitch_gorro', product: 'caja', category: 'personajes', name: 'Stitch — Gorro Navideño', subtitle: 'Ilustración de Stitch festejando con gorro de Navidad', file: 'assets/images/templates/caja/caja_stitch_gorro.png', items: [] },
  { id: 'tpl_caja_stitch_luces', product: 'caja', category: 'personajes', name: 'Stitch — Luces Navideñas', subtitle: 'Ilustración divertida de Stitch con guirnalda de luces', file: 'assets/images/templates/caja/caja_stitch_luces.png', items: [] },
  { id: 'tpl_caja_dragon_ball_z_collage', product: 'caja', category: 'personajes', name: 'Dragon Ball Z — Collage Guerreros Z', subtitle: 'Gokú, Vegeta, Gohan, Cell, Freezer y Majin Boo', file: 'assets/images/templates/caja/caja_dragon_ball_z_collage.png', items: [] },
  { id: 'tpl_caja_dragon_ball_z_goku', product: 'caja', category: 'personajes', name: 'Dragon Ball Z — Gokú Super Saiyajin', subtitle: 'Ilustración de Gokú y logo oficial Dragon Ball Z', file: 'assets/images/templates/caja/caja_dragon_ball_z_goku.png', items: [] },
  { id: 'tpl_caja_callejeros_airbag', product: 'caja', category: 'rock_cuarteto', name: 'Callejeros x Airbag', subtitle: 'Collage rockero con CJS y Airbag en vivo', file: 'assets/images/templates/caja/caja_callejeros_airbag.png', items: [] },
  { id: 'tpl_caja_pastillas_del_abuelo', product: 'caja', category: 'rock_cuarteto', name: 'Las Pastillas del Abuelo', subtitle: 'Logo clásico y símbolos musicales de Las Pastillas', file: 'assets/images/templates/caja/caja_pastillas_del_abuelo.png', items: [] },
  { id: 'tpl_caja_airbag_calaveras', product: 'caja', category: 'rock_cuarteto', name: 'Airbag — Calaveras & 96', subtitle: 'Logo Airbag, 96, calaveras en llamas y bandera argentina', file: 'assets/images/templates/caja/caja_airbag_calaveras.png', items: [] }
];

let currentCustAdminTab = 'icons';
let currentCustIconCatFilter = 'all';
let currentCustTplProdFilter = 'all';
let currentTemplateBuilderElements = [];

function getCustomizerIcons() {
  try {
    const raw = localStorage.getItem('mates_rio_customizer_icons');
    return raw ? (JSON.parse(raw) || []) : [];
  } catch (e) {
    return [];
  }
}

function saveCustomizerIcons(icons, silent = false) {
  try {
    localStorage.setItem('mates_rio_customizer_icons', JSON.stringify(icons));
    if (window.MatesRioCloudSync && typeof window.MatesRioCloudSync.pushNow === 'function') {
      window.MatesRioCloudSync.pushNow();
    }
  } catch (e) {
    console.error('Error guardando íconos:', e);
  }
}

function getCustomizerDeletedIcons() {
  try {
    const raw = localStorage.getItem('mates_rio_deleted_customizer_icons');
    return raw ? (JSON.parse(raw) || []) : [];
  } catch (e) {
    return [];
  }
}

function saveCustomizerDeletedIcons(ids) {
  try {
    localStorage.setItem('mates_rio_deleted_customizer_icons', JSON.stringify(ids));
  } catch (e) {}
}

function getCustomizerTemplates() {
  try {
    const raw = localStorage.getItem('mates_rio_customizer_templates');
    return raw ? (JSON.parse(raw) || []) : [];
  } catch (e) {
    return [];
  }
}

function saveCustomizerTemplates(templates, silent = false) {
  try {
    localStorage.setItem('mates_rio_customizer_templates', JSON.stringify(templates));
    if (window.MatesRioCloudSync && typeof window.MatesRioCloudSync.pushNow === 'function') {
      window.MatesRioCloudSync.pushNow();
    }
  } catch (e) {
    console.error('Error guardando plantillas:', e);
  }
}

function getCustomizerDeletedTemplates() {
  try {
    const raw = localStorage.getItem('mates_rio_deleted_customizer_templates');
    return raw ? (JSON.parse(raw) || []) : [];
  } catch (e) {
    return [];
  }
}

function saveCustomizerDeletedTemplates(ids) {
  try {
    localStorage.setItem('mates_rio_deleted_customizer_templates', JSON.stringify(ids));
  } catch (e) {}
}

function getAllCustomizerIconsList() {
  const deleted = getCustomizerDeletedIcons();
  const custom = getCustomizerIcons();
  const builtin = BUILTIN_CUSTOMIZER_ICONS.filter(b => !deleted.includes(b.id));

  // Combinar: los personalizados sobreescriben o se agregan
  const map = new Map();
  builtin.forEach(i => map.set(i.id, { ...i, isBuiltin: true }));
  custom.forEach(i => map.set(i.id, { ...i, isCustom: true }));

  return Array.from(map.values()).filter(i => !deleted.includes(i.id));
}

function getAllCustomizerTemplatesList() {
  const deleted = getCustomizerDeletedTemplates();
  const custom = getCustomizerTemplates();
  const builtin = BUILTIN_CUSTOMIZER_TEMPLATES.filter(b => !deleted.includes(b.id));

  const map = new Map();
  builtin.forEach(t => map.set(t.id, { ...t, isBuiltin: true }));
  custom.forEach(t => map.set(t.id, { ...t, isCustom: true }));

  return Array.from(map.values()).filter(t => !deleted.includes(t.id));
}

function renderCustomizerAdminSection() {
  const iconsList = getAllCustomizerIconsList();
  const templatesList = getAllCustomizerTemplatesList();

  const iconsBadge = document.getElementById('cust-icons-count-badge');
  if (iconsBadge) iconsBadge.textContent = iconsList.length;

  const tplBadge = document.getElementById('cust-templates-count-badge');
  if (tplBadge) tplBadge.textContent = templatesList.length;

  populateCustomizerIconCategoryFilters();
  renderCustomizerIconsGrid();
  renderCustomizerTemplatesGrid();
}

function switchCustomizerAdminTab(tabName) {
  currentCustAdminTab = tabName;
  const btnIcons = document.getElementById('tab-btn-cust-icons');
  const btnTpl = document.getElementById('tab-btn-cust-templates');
  const panelIcons = document.getElementById('cust-panel-icons');
  const panelTpl = document.getElementById('cust-panel-templates');

  if (btnIcons) btnIcons.classList.toggle('active', tabName === 'icons');
  if (btnTpl) btnTpl.classList.toggle('active', tabName === 'templates');
  if (panelIcons) panelIcons.style.display = tabName === 'icons' ? 'block' : 'none';
  if (panelTpl) panelTpl.style.display = tabName === 'templates' ? 'block' : 'none';
}

function populateCustomizerIconCategoryFilters() {
  const container = document.getElementById('cust-icons-cat-filters');
  if (!container) return;

  const icons = getAllCustomizerIconsList();
  const catMap = {
    all: 'Todos los Íconos',
    deportes: '🏆 Deportes',
    criollo: '🇦🇷 Criollos',
    fauna: '🦅 Fauna',
    simbolos: '✨ Símbolos',
    emojis: '😊 Emojis'
  };

  icons.forEach(i => {
    if (i.category && !catMap[i.category]) {
      catMap[i.category] = i.categoryName || `📁 ${i.category.toUpperCase()}`;
    }
  });

  container.innerHTML = Object.keys(catMap).map(k => `
    <button type="button" class="btn-admin btn-admin-outline ${currentCustIconCatFilter === k ? 'active' : ''} btn-cust-cat-filter" onclick="filterCustomizerIconsByCat('${k}', this)" style="font-size: 0.8rem; padding: 6px 12px;">
      ${catMap[k]}
    </button>
  `).join('');
}

function filterCustomizerIconsByCat(catKey, btn) {
  currentCustIconCatFilter = catKey;
  document.querySelectorAll('.btn-cust-cat-filter').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderCustomizerIconsGrid();
}

function filterCustomizerIcons() {
  renderCustomizerIconsGrid();
}

function renderCustomizerIconsGrid() {
  const container = document.getElementById('cust-icons-grid');
  if (!container) return;

  const query = (document.getElementById('cust-icons-search')?.value || '').trim().toLowerCase();
  let list = getAllCustomizerIconsList();

  if (currentCustIconCatFilter !== 'all') {
    list = list.filter(i => (i.category || '').toLowerCase() === currentCustIconCatFilter.toLowerCase());
  }

  if (query) {
    list = list.filter(i => (i.name || '').toLowerCase().includes(query) || (i.category || '').toLowerCase().includes(query));
  }

  if (list.length === 0) {
    container.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 48px 16px; background: var(--admin-bg-darker); border: 1px dashed var(--admin-border); border-radius: 12px; color: var(--admin-text-muted);">
        <i class="fas fa-icons" style="font-size: 2.2rem; margin-bottom: 10px; display: block; opacity: 0.5;"></i>
        <p style="font-weight: 700; margin-bottom: 4px;">No se encontraron íconos</p>
        <small>Probá cambiando el filtro o agregá un nuevo vector haciendo clic en "Nuevo Ícono Vectorial".</small>
      </div>
    `;
    return;
  }

  container.innerHTML = list.map(item => `
    <div style="background: var(--admin-bg-card); border: 1px solid var(--admin-border); border-radius: 12px; padding: 14px; display: flex; flex-direction: column; align-items: center; text-align: center; transition: transform 0.2s ease, border-color 0.2s ease; position: relative;">
      <span style="position: absolute; top: 8px; left: 8px; font-size: 0.65rem; padding: 2px 6px; border-radius: 4px; background: ${item.isCustom ? '#27ae60' : 'var(--admin-border)'}; color: #ffffff; font-weight: 700;">
        ${item.isCustom ? 'Personalizado' : 'Sistema'}
      </span>
      
      <!-- Preview Vector SVG en caja blanca para contraste óptico de grabado láser -->
      <div style="width: 80px; height: 80px; background: #ffffff; border: 1px solid #e4e4e7; border-radius: 8px; display: flex; align-items: center; justify-content: center; padding: 6px; margin: 12px 0 10px; overflow: hidden;">
        <img src="${item.file}" alt="${item.name}" style="max-width: 100%; max-height: 100%; object-fit: contain; filter: grayscale(100%) contrast(120%);" loading="lazy" onerror="this.src='assets/images/designs/mate.svg';" />
      </div>

      <div style="font-weight: 800; font-size: 0.86rem; color: var(--admin-text-main); margin-bottom: 3px; line-height: 1.25; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;">
        ${item.name}
      </div>
      <div style="font-size: 0.72rem; color: var(--admin-gold); text-transform: uppercase; font-weight: 700; margin-bottom: 12px;">
        ${item.category || 'General'}
      </div>

      <div style="display: flex; gap: 6px; width: 100%; margin-top: auto;">
        <button type="button" class="btn-admin btn-admin-outline" onclick="openEditCustomizerIconModal('${item.id}')" style="flex: 1; padding: 5px 8px; font-size: 0.76rem;" title="Editar">
          <i class="fas fa-pen"></i> Editar
        </button>
        <button type="button" class="btn-admin btn-admin-outline" onclick="deleteCustomizerIcon('${item.id}')" style="color: var(--admin-danger); border-color: rgba(239, 68, 68, 0.35); padding: 5px 8px; font-size: 0.76rem;" title="Eliminar">
          <i class="fas fa-trash-can"></i>
        </button>
      </div>
    </div>
  `).join('');
}

// --------------------------------------------------------------------------
// MODAL DE ÍCONO VECTORIAL
// --------------------------------------------------------------------------
let currentCustIconVectorDataUrl = '';
let currentCustIconVectorMode = 'svg_file';

function switchIconVectorMode(mode) {
  currentCustIconVectorMode = mode;
  document.querySelectorAll('.btn-cust-icon-mode').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.icon-vector-pane').forEach(p => p.style.display = 'none');

  const btn = document.getElementById(`btn-mode-${mode.replace('_', '-')}`);
  const pane = document.getElementById(`icon-mode-${mode.replace('_', '-')}`);
  if (btn) btn.classList.add('active');
  if (pane) pane.style.display = 'block';
}

function onCustomizerIconCatChange() {
  const sel = document.getElementById('cust-icon-cat-select');
  const wrap = document.getElementById('cust-icon-new-cat-wrap');
  if (!sel || !wrap) return;
  wrap.style.display = (sel.value === '__new__') ? 'block' : 'none';
}

function openCreateCustomizerIconModal() {
  const modal = document.getElementById('modal-customizer-icon');
  const title = document.getElementById('cust-icon-modal-title');
  const idEl = document.getElementById('cust-icon-edit-id');
  const nameEl = document.getElementById('cust-icon-name');
  const codeEl = document.getElementById('cust-icon-code-input');
  const catSel = document.getElementById('cust-icon-cat-select');
  const newCatWrap = document.getElementById('cust-icon-new-cat-wrap');
  const newCatName = document.getElementById('cust-icon-new-cat-name');

  if (title) title.innerHTML = '<i class="fas fa-icons" style="color: var(--admin-gold);"></i> Cargar Nuevo Ícono Vectorial';
  if (idEl) idEl.value = '';
  if (nameEl) nameEl.value = '';
  if (codeEl) codeEl.value = '';
  if (catSel) catSel.value = 'deportes';
  if (newCatWrap) newCatWrap.style.display = 'none';
  if (newCatName) newCatName.value = '';

  currentCustIconVectorDataUrl = '';
  updateCustIconPreview('');
  switchIconVectorMode('svg_file');

  if (modal) modal.style.display = 'flex';
}

function openEditCustomizerIconModal(iconId) {
  const list = getAllCustomizerIconsList();
  const icon = list.find(i => i.id === iconId);
  if (!icon) return;

  const modal = document.getElementById('modal-customizer-icon');
  const title = document.getElementById('cust-icon-modal-title');
  const idEl = document.getElementById('cust-icon-edit-id');
  const nameEl = document.getElementById('cust-icon-name');
  const codeEl = document.getElementById('cust-icon-code-input');
  const catSel = document.getElementById('cust-icon-cat-select');
  const newCatWrap = document.getElementById('cust-icon-new-cat-wrap');

  if (title) title.innerHTML = `<i class="fas fa-pen" style="color: var(--admin-gold);"></i> Editar Ícono: "${icon.name}"`;
  if (idEl) idEl.value = icon.id;
  if (nameEl) nameEl.value = icon.name;

  if (catSel) {
    let exists = Array.from(catSel.options).some(o => o.value === icon.category);
    if (!exists) {
      const opt = document.createElement('option');
      opt.value = icon.category;
      opt.textContent = icon.categoryName || icon.category;
      catSel.insertBefore(opt, catSel.lastElementChild);
    }
    catSel.value = icon.category;
  }
  if (newCatWrap) newCatWrap.style.display = 'none';

  currentCustIconVectorDataUrl = icon.file;
  if (codeEl) {
    if (icon.file.startsWith('data:image/svg+xml;utf8,')) {
      codeEl.value = decodeURIComponent(icon.file.replace('data:image/svg+xml;utf8,', ''));
    } else {
      codeEl.value = `<image href="${icon.file}" />`;
    }
  }

  updateCustIconPreview(icon.file);
  switchIconVectorMode('svg_code');

  if (modal) modal.style.display = 'flex';
}

function closeCustomizerIconModal() {
  const modal = document.getElementById('modal-customizer-icon');
  if (modal) modal.style.display = 'none';
}

function updateCustIconPreview(content) {
  const box = document.getElementById('cust-icon-preview-box');
  const statusEl = document.getElementById('cust-icon-vector-status');
  if (!box) return;

  if (!content) {
    box.innerHTML = `<span style="color: #71717a; font-size: 0.85rem;">Ningún vector cargado</span>`;
    if (statusEl) { statusEl.textContent = 'Sin Vector'; statusEl.style.color = '#ef4444'; }
    return;
  }

  // Si es un SVG string directo
  if (content.trim().startsWith('<svg') || content.trim().startsWith('<path')) {
    box.innerHTML = content;
    const svgEl = box.querySelector('svg');
    if (svgEl) {
      svgEl.style.width = '100%';
      svgEl.style.height = '100%';
      svgEl.style.maxHeight = '120px';
      svgEl.style.fill = '#111111';
    }
  } else {
    // Es un URL o dataUrl
    box.innerHTML = `<img src="${content}" alt="Vector Preview" style="max-height: 110px; max-width: 100%; object-fit: contain; filter: grayscale(100%) contrast(120%);" />`;
  }

  if (statusEl) {
    statusEl.textContent = '✓ Vector Listo para Láser';
    statusEl.style.color = '#16a34a';
  }
}

function handleCustIconSvgFileUpload(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (evt) => {
    let svgText = (evt.target.result || '').trim();
    if (!svgText.includes('<svg')) {
      alert('El archivo no contiene un formato SVG válido.');
      return;
    }

    if (!svgText.includes('xmlns=')) {
      svgText = svgText.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    }

    currentCustIconVectorDataUrl = 'data:image/svg+xml;utf8,' + encodeURIComponent(svgText);
    const codeEl = document.getElementById('cust-icon-code-input');
    if (codeEl) codeEl.value = svgText;

    updateCustIconPreview(currentCustIconVectorDataUrl);
    showAdminToast('¡Archivo SVG cargado y vectorizado!', 'fa-check');
  };
  reader.readAsText(file);
}

function handleCustIconDrop(e, mode) {
  if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
    const file = e.dataTransfer.files[0];
    if (mode === 'svg' || file.name.endsWith('.svg') || file.type === 'image/svg+xml') {
      const fakeEvt = { target: { files: [file] } };
      handleCustIconSvgFileUpload(fakeEvt);
    } else {
      const fakeEvt = { target: { files: [file] } };
      handleCustIconRasterUpload(fakeEvt);
    }
  }
}
window.handleCustIconDrop = handleCustIconDrop;

function handleCustIconRasterUpload(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (evt) => {
    const img = new Image();
    img.onload = () => {
      const cvs = document.createElement('canvas');
      const ctx = cvs.getContext('2d');
      const maxDim = 320;
      let w = img.width, h = img.height;
      if (w > maxDim || h > maxDim) {
        if (w > h) { h = Math.round((h * maxDim) / w); w = maxDim; }
        else { w = Math.round((w * maxDim) / h); h = maxDim; }
      }
      cvs.width = w;
      cvs.height = h;
      ctx.drawImage(img, 0, 0, w, h);

      const imgData = ctx.getImageData(0, 0, w, h);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        const lum = 0.299 * d[i] + 0.587 * d[i+1] + 0.114 * d[i+2];
        const a = d[i+3];
        if (a < 50 || lum > 165) {
          d[i+3] = 0; // Transparente
        } else {
          d[i] = 17;   // Negro láser puro (#111111)
          d[i+1] = 17;
          d[i+2] = 17;
          d[i+3] = 255;
        }
      }
      ctx.putImageData(imgData, 0, 0);
      const pngData = cvs.toDataURL('image/png');
      const svgEnvelope = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><image href="${pngData}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet" /></svg>`;

      currentCustIconVectorDataUrl = 'data:image/svg+xml;utf8,' + encodeURIComponent(svgEnvelope);
      const codeEl = document.getElementById('cust-icon-code-input');
      if (codeEl) codeEl.value = svgEnvelope;

      updateCustIconPreview(currentCustIconVectorDataUrl);
      showAdminToast('¡Imagen convertida a silueta vectorial monocroma!', 'fa-wand-magic-sparkles');
    };
    img.src = evt.target.result;
  };
  reader.readAsDataURL(file);
}

function onCustIconCodeInput() {
  const code = (document.getElementById('cust-icon-code-input')?.value || '').trim();
  if (!code) {
    updateCustIconPreview('');
    return;
  }

  let finalSvg = code;
  if (!finalSvg.toLowerCase().includes('<svg') && finalSvg.includes('<path')) {
    finalSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${finalSvg}</svg>`;
  }
  if (!finalSvg.includes('xmlns=')) {
    finalSvg = finalSvg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }

  currentCustIconVectorDataUrl = 'data:image/svg+xml;utf8,' + encodeURIComponent(finalSvg);
  updateCustIconPreview(currentCustIconVectorDataUrl);
}

function handleSaveCustomizerIcon(e) {
  e.preventDefault();
  const editId = document.getElementById('cust-icon-edit-id')?.value;
  const name = (document.getElementById('cust-icon-name')?.value || '').trim();
  let cat = document.getElementById('cust-icon-cat-select')?.value;
  const newCatName = (document.getElementById('cust-icon-new-cat-name')?.value || '').trim();

  if (cat === '__new__') {
    if (!newCatName) {
      alert('Por favor escribí el nombre de la nueva categoría.');
      return;
    }
    cat = newCatName.toLowerCase().replace(/[^a-z0-9]/g, '_');
  }

  if (!name) {
    alert('Por favor ingresá un nombre para el ícono.');
    return;
  }

  if (!currentCustIconVectorDataUrl) {
    const code = (document.getElementById('cust-icon-code-input')?.value || '').trim();
    if (code) {
      onCustIconCodeInput();
    } else {
      alert('Por favor subí un archivo SVG o ingresá el vector para este ícono.');
      return;
    }
  }

  const icons = getCustomizerIcons();
  const deleted = getCustomizerDeletedIcons();

  if (editId) {
    // Si editamos uno del sistema, lo removemos de deleted si estaba y lo guardamos como custom override
    const idx = icons.findIndex(i => i.id === editId);
    const updated = {
      id: editId,
      name: name,
      category: cat,
      categoryName: newCatName || cat.toUpperCase(),
      file: currentCustIconVectorDataUrl,
      isCustom: true,
      updatedAt: new Date().toISOString()
    };

    if (idx !== -1) {
      icons[idx] = updated;
    } else {
      icons.push(updated);
    }
    saveCustomizerIcons(icons);
    logAuditAction('Edición de Ícono', `Ícono "${name}" actualizado (${cat})`);
    showAdminToast(`¡Ícono "${name}" actualizado con éxito!`, 'fa-circle-check');
  } else {
    // Nuevo ícono
    const newId = 'icon_custom_' + Date.now();
    const newIcon = {
      id: newId,
      name: name,
      category: cat,
      categoryName: newCatName || cat.toUpperCase(),
      file: currentCustIconVectorDataUrl,
      isCustom: true,
      createdAt: new Date().toISOString()
    };
    icons.push(newIcon);
    saveCustomizerIcons(icons);
    logAuditAction('Alta de Ícono', `Nuevo ícono vectorial "${name}" (${cat})`);
    showAdminToast(`¡Ícono "${name}" publicado en el personalizador!`, 'fa-circle-check');
  }

  closeCustomizerIconModal();
  renderCustomizerAdminSection();
}

function deleteCustomizerIcon(iconId) {
  const list = getAllCustomizerIconsList();
  const icon = list.find(i => i.id === iconId);
  const name = icon ? icon.name : 'Ícono';

  if (!confirm(`¿Estás seguro de eliminar el ícono "${name}" del personalizador?`)) return;

  const customIcons = getCustomizerIcons().filter(i => i.id !== iconId);
  saveCustomizerIcons(customIcons, true);

  const deleted = getCustomizerDeletedIcons();
  if (!deleted.includes(iconId)) {
    deleted.push(iconId);
    saveCustomizerDeletedIcons(deleted);
  }

  logAuditAction('Baja de Ícono', `Ícono "${name}" eliminado del catálogo`);
  showAdminToast(`Ícono "${name}" eliminado`, 'fa-trash-can');
  renderCustomizerAdminSection();
}

// --------------------------------------------------------------------------
// GESTIÓN DE PLANTILLAS PREDISEÑADAS (MATE, TERMO, CAJA)
// --------------------------------------------------------------------------

function filterCustomizerTemplates(prodKey, btn) {
  currentCustTplProdFilter = prodKey;
  document.querySelectorAll('.btn-cust-prod-filter').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderCustomizerTemplatesGrid();
}

function renderCustomizerTemplatesGrid() {
  const container = document.getElementById('cust-templates-grid');
  if (!container) return;

  let list = getAllCustomizerTemplatesList();
  if (currentCustTplProdFilter !== 'all') {
    list = list.filter(t => (t.product || '').toLowerCase() === currentCustTplProdFilter.toLowerCase());
  }

  if (list.length === 0) {
    container.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 48px 16px; background: var(--admin-bg-darker); border: 1px dashed var(--admin-border); border-radius: 12px; color: var(--admin-text-muted);">
        <i class="fas fa-layer-group" style="font-size: 2.2rem; margin-bottom: 10px; display: block; opacity: 0.5;"></i>
        <p style="font-weight: 700; margin-bottom: 4px;">No hay plantillas para este producto</p>
        <small>Hacé clic en "Nueva Plantilla" para crear diseños prediseñados para mates, termos o cajas.</small>
      </div>
    `;
    return;
  }

  const prodNames = {
    mate: 'Virola de Mate',
    termo: 'Termo de Acero',
    caja: 'Caja de Madera'
  };

  container.innerHTML = list.map(item => {
    const itemsCount = Array.isArray(item.items) ? item.items.length : 0;
    const textCount = (item.items || []).filter(i => i.type === 'text').length;
    const iconCount = (item.items || []).filter(i => i.type === 'icon').length;

    return `
      <div style="background: var(--admin-bg-card); border: 1px solid var(--admin-border); border-radius: 12px; padding: 16px; display: flex; flex-direction: column; transition: transform 0.2s ease, border-color 0.2s ease;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
          <span style="font-size: 0.72rem; font-weight: 800; padding: 3px 8px; border-radius: 6px; background: var(--admin-bg-darker); color: var(--admin-gold); text-transform: uppercase;">
            <i class="fas fa-tag"></i> ${prodNames[item.product] || (item.product ? item.product.toUpperCase() : 'MATE')}
          </span>
          <span style="font-size: 0.68rem; padding: 2px 6px; border-radius: 4px; background: ${item.isCustom ? '#27ae60' : 'var(--admin-border)'}; color: #ffffff; font-weight: 700;">
            ${item.isCustom ? 'Personalizada' : 'Prediseñada'}
          </span>
        </div>

        <div style="height: 120px; background: #ffffff; border: 1px solid #e4e4e7; border-radius: 8px; display: flex; align-items: center; justify-content: center; padding: 10px; margin-bottom: 12px; overflow: hidden;">
          <img src="${item.file || 'assets/images/designs/soldemayo.svg'}" alt="${item.name}" style="max-height: 100%; max-width: 100%; object-fit: contain; filter: grayscale(100%) contrast(120%);" loading="lazy" />
        </div>

        <h4 style="font-size: 1rem; font-weight: 900; color: var(--admin-text-main); margin: 0 0 4px; line-height: 1.3;">
          ${item.name}
        </h4>
        <p style="font-size: 0.78rem; color: var(--admin-text-muted); margin: 0 0 10px; min-height: 24px;">
          ${item.subtitle || 'Plantilla de grabado láser'}
        </p>

        <div style="display: flex; gap: 6px; margin-bottom: 14px; flex-wrap: wrap;">
          <span style="font-size: 0.7rem; background: var(--admin-bg-darker); padding: 2px 8px; border-radius: 4px; color: var(--admin-text-muted);">
            <i class="fas fa-folder"></i> ${item.categoryName || ADMIN_TEMPLATE_CATEGORY_LABELS[item.category] || (item.category ? item.category.toUpperCase() : 'General')}
          </span>
          <span style="font-size: 0.7rem; background: var(--admin-bg-darker); padding: 2px 8px; border-radius: 4px; color: var(--admin-text-muted);">
            <i class="fas fa-font"></i> ${textCount} ${textCount === 1 ? 'texto' : 'textos'}
          </span>
          <span style="font-size: 0.7rem; background: var(--admin-bg-darker); padding: 2px 8px; border-radius: 4px; color: var(--admin-text-muted);">
            <i class="fas fa-shield-halved"></i> ${iconCount} ${iconCount === 1 ? 'grabado' : 'grabados'}
          </span>
        </div>

        <div style="display: flex; gap: 8px; margin-top: auto;">
          <button type="button" class="btn-admin btn-admin-outline" onclick="openEditCustomizerTemplateModal('${item.id}')" style="flex: 1; font-size: 0.8rem; padding: 7px 10px;" title="Editar">
            <i class="fas fa-pen"></i> Editar
          </button>
          <button type="button" class="btn-admin btn-admin-outline" onclick="deleteCustomizerTemplate('${item.id}')" style="color: var(--admin-danger); border-color: rgba(239, 68, 68, 0.35); font-size: 0.8rem; padding: 7px 10px;" title="Eliminar">
            <i class="fas fa-trash-can"></i>
          </button>
        </div>
      </div>
    `;
  }).join('');
}

// --------------------------------------------------------------------------
// MODAL DE PLANTILLAS PREDISEÑADAS: CARGA DIRECTA DE DISEÑO (JPG / PNG)
// --------------------------------------------------------------------------

let currentTemplateUploadedImage = null; // { name, file (dataUrl), type, size }

function triggerTemplateFileUpload(mode) {
  const input = document.getElementById('cust-tpl-file-input');
  if (input) {
    input.dataset.uploadMode = mode || 'image';
    input.click();
  }
}

function handleTemplateFileSelect(event) {
  const file = event.target?.files?.[0];
  if (!file) return;

  const validTypes = ['image/jpeg', 'image/png', 'image/jpg'];
  const ext = file.name.split('.').pop().toLowerCase();
  if (!validTypes.includes(file.type) && !['jpg', 'jpeg', 'png'].includes(ext)) {
    showAdminToast('Por favor subí un archivo en formato JPG o PNG.', 'fa-triangle-exclamation');
    return;
  }

  const reader = new FileReader();
  reader.onload = async (e) => {
    let finalUrl = e.target.result;
    if (window.MatesRioCloudSync && typeof window.MatesRioCloudSync.uploadImage === 'function') {
      const up = await window.MatesRioCloudSync.uploadImage(finalUrl, {
        folder: 'templates',
        filename: file.name
      });
      if (up && up.url) finalUrl = up.url;
    }

    currentTemplateUploadedImage = {
      name: file.name,
      type: file.type,
      size: file.size,
      file: finalUrl
    };

    const dataEl = document.getElementById('cust-tpl-uploaded-data');
    if (dataEl) dataEl.value = finalUrl;

    const statusEl = document.getElementById('cust-tpl-file-status');
    const nameEl = document.getElementById('cust-tpl-file-name');
    if (statusEl) statusEl.style.display = 'inline-flex';
    if (nameEl) nameEl.textContent = `${file.name} (${Math.round(file.size / 1024)} KB)`;

    const nameInput = document.getElementById('cust-tpl-name');
    if (nameInput && !nameInput.value.trim()) {
      const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
      nameInput.value = cleanName.charAt(0).toUpperCase() + cleanName.slice(1);
    }

    renderTemplateLivePreview();
    showAdminToast('¡Diseño cargado y subido a la nube! Previsualización actualizada.', 'fa-check');
  };
  reader.readAsDataURL(file);
}

function clearTemplateUploadedFile() {
  currentTemplateUploadedImage = null;
  const input = document.getElementById('cust-tpl-file-input');
  if (input) input.value = '';
  const dataEl = document.getElementById('cust-tpl-uploaded-data');
  if (dataEl) dataEl.value = '';
  const statusEl = document.getElementById('cust-tpl-file-status');
  if (statusEl) statusEl.style.display = 'none';
  renderTemplateLivePreview();
}

function onCustomizerTemplateCatChange() {
  const sel = document.getElementById('cust-tpl-category');
  const wrap = document.getElementById('cust-tpl-new-cat-wrap');
  if (!sel || !wrap) return;
  wrap.style.display = (sel.value === '__new__') ? 'block' : 'none';
}

function openCreateCustomizerTemplateModal() {
  const modal = document.getElementById('modal-customizer-template');
  const title = document.getElementById('cust-template-modal-title');
  const idEl = document.getElementById('cust-template-edit-id');
  const prodSel = document.getElementById('cust-tpl-product');
  const catSel = document.getElementById('cust-tpl-category');
  const newCatWrap = document.getElementById('cust-tpl-new-cat-wrap');
  const newCatName = document.getElementById('cust-tpl-new-cat-name');
  const nameEl = document.getElementById('cust-tpl-name');
  const subEl = document.getElementById('cust-tpl-subtitle');

  if (title) title.innerHTML = '<i class="fas fa-layer-group" style="color: var(--admin-gold);"></i> Cargar Nueva Plantilla Prediseñada';
  if (idEl) idEl.value = '';
  if (prodSel) prodSel.value = 'mate';
  if (catSel) catSel.value = 'criollos';
  if (newCatWrap) newCatWrap.style.display = 'none';
  if (newCatName) newCatName.value = '';
  if (nameEl) nameEl.value = '';
  if (subEl) subEl.value = '';

  clearTemplateUploadedFile();
  renderTemplateLivePreview();

  if (modal) modal.style.display = 'flex';
}

function openEditCustomizerTemplateModal(templateId) {
  const list = getAllCustomizerTemplatesList();
  const tpl = list.find(t => t.id === templateId);
  if (!tpl) return;

  const modal = document.getElementById('modal-customizer-template');
  const title = document.getElementById('cust-template-modal-title');
  const idEl = document.getElementById('cust-template-edit-id');
  const prodSel = document.getElementById('cust-tpl-product');
  const catSel = document.getElementById('cust-tpl-category');
  const newCatWrap = document.getElementById('cust-tpl-new-cat-wrap');
  const newCatName = document.getElementById('cust-tpl-new-cat-name');
  const nameEl = document.getElementById('cust-tpl-name');
  const subEl = document.getElementById('cust-tpl-subtitle');

  if (title) title.innerHTML = `<i class="fas fa-pen" style="color: var(--admin-gold);"></i> Editar Plantilla: "${tpl.name}"`;
  if (idEl) idEl.value = tpl.id;
  if (prodSel) prodSel.value = tpl.product || 'mate';
  if (catSel) {
    const catKey = tpl.category || 'criollos';
    const exists = Array.from(catSel.options).some(o => o.value === catKey);
    if (!exists && catKey !== '__new__') {
      const opt = document.createElement('option');
      opt.value = catKey;
      opt.textContent = tpl.categoryName || catKey;
      catSel.insertBefore(opt, catSel.lastElementChild);
    }
    catSel.value = catKey;
  }
  if (newCatWrap) newCatWrap.style.display = 'none';
  if (newCatName) newCatName.value = '';
  if (nameEl) nameEl.value = tpl.name;
  if (subEl) subEl.value = tpl.subtitle || '';

  if (tpl.file) {
    currentTemplateUploadedImage = {
      name: tpl.name,
      file: tpl.file
    };
    const dataEl = document.getElementById('cust-tpl-uploaded-data');
    if (dataEl) dataEl.value = tpl.file;
    const statusEl = document.getElementById('cust-tpl-file-status');
    const nameElDisplay = document.getElementById('cust-tpl-file-name');
    if (statusEl) statusEl.style.display = 'inline-flex';
    if (nameElDisplay) nameElDisplay.textContent = `${tpl.name} (Cargada)`;
  } else {
    clearTemplateUploadedFile();
  }

  renderTemplateLivePreview();

  if (modal) modal.style.display = 'flex';
}

function closeCustomizerTemplateModal() {
  const modal = document.getElementById('modal-customizer-template');
  if (modal) modal.style.display = 'none';
}

function onCustomizerTemplateProductChange() {
  renderTemplateLivePreview();
}

function renderTemplateLivePreview() {
  const box = document.getElementById('cust-tpl-preview-box');
  if (!box) return;

  const prod = document.getElementById('cust-tpl-product')?.value || 'mate';
  const imgUrl = currentTemplateUploadedImage?.file || document.getElementById('cust-tpl-uploaded-data')?.value || '';

  if (prod === 'mate') {
    // Dibujo circular de virola de mate
    box.innerHTML = `
      <svg viewBox="0 0 240 240" style="width: 100%; height: 100%; max-height: 170px;">
        <!-- Fondo base y virola circular -->
        <circle cx="120" cy="120" r="110" fill="#000000" />
        <circle cx="120" cy="120" r="102" fill="#FAF8F5" stroke="#000000" stroke-width="2" />
        <circle cx="120" cy="120" r="62" fill="#000000" />
        
        <!-- Líneas guía de virola -->
        <circle cx="120" cy="120" r="82" fill="none" stroke="rgba(0,0,0,0.15)" stroke-width="1" stroke-dasharray="3,3" />

        <!-- Diseño de la plantilla grabado -->
        ${imgUrl ? `
          <image href="${imgUrl}" x="55" y="55" width="130" height="130" preserveAspectRatio="xMidYMid meet" style="filter: grayscale(100%) contrast(140%);" />
        ` : `
          <text x="120" y="118" font-family="Cinzel, serif" font-size="10" font-weight="700" fill="#71717a" text-anchor="middle">
            Subí un JPG/PNG
          </text>
          <text x="120" y="132" font-family="Montserrat, sans-serif" font-size="8" fill="#a1a1aa" text-anchor="middle">
            para ver la virola
          </text>
        `}
      </svg>
    `;
  } else if (prod === 'termo') {
    // Dibujo rectangular vertical finito del termo
    box.innerHTML = `
      <svg viewBox="0 0 160 220" style="width: 100%; height: 100%; max-height: 170px;">
        <!-- Rectángulo finito vertical del termo -->
        <rect x="52" y="12" width="56" height="196" rx="6" fill="#FAF8F5" stroke="#111111" stroke-width="2.2" />
        <line x1="58" y1="28" x2="102" y2="28" stroke="rgba(0,0,0,0.12)" stroke-width="1" />
        <line x1="58" y1="194" x2="102" y2="194" stroke="rgba(0,0,0,0.12)" stroke-width="1" />

        ${imgUrl ? `
          <image href="${imgUrl}" x="56" y="45" width="48" height="130" preserveAspectRatio="xMidYMid meet" style="filter: grayscale(100%) contrast(140%);" />
        ` : `
          <text x="80" y="105" font-family="Cinzel, serif" font-size="9" font-weight="700" fill="#71717a" text-anchor="middle">
            Termo
          </text>
          <text x="80" y="120" font-family="Montserrat, sans-serif" font-size="7.5" fill="#a1a1aa" text-anchor="middle">
            Subí diseño
          </text>
        `}
      </svg>
    `;
  } else {
    // Dibujo rectangular vertical de la caja de madera
    box.innerHTML = `
      <svg viewBox="0 0 180 220" style="width: 100%; height: 100%; max-height: 170px;">
        <!-- Caja vertical de presentación -->
        <rect x="42" y="14" width="96" height="192" rx="6" fill="#18181b" stroke="#333333" stroke-width="2.5" />
        <rect x="48" y="20" width="84" height="180" rx="4" fill="none" stroke="rgba(255,255,255,0.15)" stroke-width="1" stroke-dasharray="4,4" />

        ${imgUrl ? `
          <image href="${imgUrl}" x="50" y="35" width="80" height="150" preserveAspectRatio="xMidYMid meet" style="filter: grayscale(100%) invert(1) contrast(140%);" />
        ` : `
          <text x="90" y="105" font-family="Cinzel, serif" font-size="9" font-weight="700" fill="#e4e4e7" text-anchor="middle">
            Caja Madera
          </text>
          <text x="90" y="120" font-family="Montserrat, sans-serif" font-size="7.5" fill="#a1a1aa" text-anchor="middle">
            Grabado blanco
          </text>
        `}
      </svg>
    `;
  }
}

function handleSaveCustomizerTemplate(e) {
  e.preventDefault();
  const editId = document.getElementById('cust-template-edit-id')?.value;
  const prod = document.getElementById('cust-tpl-product')?.value || 'mate';
  let category = document.getElementById('cust-tpl-category')?.value || 'criollos';
  const newCatName = (document.getElementById('cust-tpl-new-cat-name')?.value || '').trim();
  const name = (document.getElementById('cust-tpl-name')?.value || '').trim();
  const subtitle = (document.getElementById('cust-tpl-subtitle')?.value || '').trim();
  const uploadedImg = currentTemplateUploadedImage?.file || document.getElementById('cust-tpl-uploaded-data')?.value || '';

  let categoryName = (typeof ADMIN_TEMPLATE_CATEGORY_LABELS !== 'undefined' && ADMIN_TEMPLATE_CATEGORY_LABELS[category]) || category;
  if (category === '__new__') {
    if (!newCatName) {
      alert('Por favor escribí el nombre de la nueva categoría de plantillas.');
      return;
    }
    category = newCatName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || ('cat_' + Date.now());
    categoryName = newCatName;
  } else {
    const catSel = document.getElementById('cust-tpl-category');
    const selectedOpt = catSel && catSel.options[catSel.selectedIndex];
    if (selectedOpt) categoryName = selectedOpt.textContent.trim();
  }

  if (!name) {
    alert('Por favor completá el nombre de la plantilla.');
    return;
  }

  if (!uploadedImg) {
    alert('Por favor agregá el diseño de la plantilla desde tu dispositivo (formato JPG o PNG).');
    return;
  }

  const templates = getCustomizerTemplates();

  if (editId) {
    const idx = templates.findIndex(t => t.id === editId);
    const updated = {
      id: editId,
      product: prod,
      category,
      categoryName,
      name: name,
      subtitle: subtitle || 'Plantilla de Grabado',
      file: uploadedImg,
      items: [{ type: 'image', file: uploadedImg, name: name }],
      isCustom: true,
      updatedAt: new Date().toISOString()
    };

    if (idx !== -1) {
      templates[idx] = updated;
    } else {
      templates.push(updated);
    }
    saveCustomizerTemplates(templates);
    logAuditAction('Edición de Plantilla', `Plantilla "${name}" (${prod} • ${categoryName}) actualizada`);
    showAdminToast(`¡Plantilla "${name}" actualizada y sincronizada con el servidor!`, 'fa-circle-check');
  } else {
    const newId = 'tpl_custom_' + Date.now();
    const newTpl = {
      id: newId,
      product: prod,
      category,
      categoryName,
      name: name,
      subtitle: subtitle || 'Plantilla de Grabado',
      file: uploadedImg,
      items: [{ type: 'image', file: uploadedImg, name: name }],
      isCustom: true,
      createdAt: new Date().toISOString()
    };
    templates.push(newTpl);
    saveCustomizerTemplates(templates);
    logAuditAction('Alta de Plantilla', `Nueva plantilla "${name}" (${prod} • ${categoryName}) publicada`);
    showAdminToast(`¡Plantilla "${name}" publicada y sincronizada con el servidor!`, 'fa-circle-check');
  }

  // AUTO-SINCRONIZACIÓN AUTOMÁTICA CON EL SERVIDOR Y DISPOSITIVOS
  if (window.MatesRioCloudSync && typeof window.MatesRioCloudSync.pushNow === 'function') {
    window.MatesRioCloudSync.pushNow();
  }
  if (window.MatesRioCloudSync && typeof window.MatesRioCloudSync.push === 'function') {
    window.MatesRioCloudSync.push();
  }

  closeCustomizerTemplateModal();
  renderCustomizerAdminSection();
}

function deleteCustomizerTemplate(templateId) {
  const list = getAllCustomizerTemplatesList();
  const tpl = list.find(t => t.id === templateId);
  const name = tpl ? tpl.name : 'Plantilla';

  if (!confirm(`¿Estás seguro de eliminar la plantilla "${name}"?`)) return;

  const customTpls = getCustomizerTemplates().filter(t => t.id !== templateId);
  saveCustomizerTemplates(customTpls, true);

  const deleted = getCustomizerDeletedTemplates();
  if (!deleted.includes(templateId)) {
    deleted.push(templateId);
    saveCustomizerDeletedTemplates(deleted);
  }

  logAuditAction('Baja de Plantilla', `Plantilla "${name}" eliminada`);
  showAdminToast(`Plantilla "${name}" eliminada`, 'fa-trash-can');
  renderCustomizerAdminSection();
}



// ==========================================================================
// 11. INTEGRACIÓN SUPABASE STORAGE & ESTADO REAL DE SINCRONIZACIÓN EN LA NUBE
// ==========================================================================
(function initSupabaseAdminCloudIntegration() {
  async function uploadOrKeepLocal(dataUrl, folder, filename) {
    if (!dataUrl || typeof dataUrl !== 'string') return { url: dataUrl, uploaded: false };
    if (window.MatesRioCloudSync && typeof window.MatesRioCloudSync.uploadImage === 'function') {
      return await window.MatesRioCloudSync.uploadImage(dataUrl, { folder, filename });
    }
    return { url: dataUrl, uploaded: false };
  }

  // 1. Subida automática de fotos de productos a Supabase Storage (con compresión previa)
  handleProductFilesSelect = async function(event, mode) {
    const files = event.target && event.target.files ? Array.from(event.target.files) : [];
    if (files.length === 0) return;

    const targetList = mode === 'edit' ? uploadedImagesEdit : uploadedImagesNew;
    let cloudUploadedCount = 0;

    for (const file of files) {
      if (!file.type.startsWith('image/')) continue;
      const compressedUrl = await compressImageFile(file, 900, 0.84);
      if (!compressedUrl) continue;
      const res = await uploadOrKeepLocal(compressedUrl, 'products', file.name);
      if (res && res.url) {
        targetList.push(res.url);
        if (res.uploaded) cloudUploadedCount++;
      }
    }

    renderUploadedImagesPreview(mode);
    if (event.target && typeof event.target.value === 'string') {
      event.target.value = '';
    }
    if (typeof showAdminToast === 'function') {
      const msg = cloudUploadedCount > 0
        ? `Foto(s) subida(s) a la nube (Supabase Storage) correctamente`
        : `Foto(s) cargada(s) y optimizada(s) correctamente`;
      showAdminToast(msg, cloudUploadedCount > 0 ? 'fa-cloud-arrow-up' : 'fa-camera');
    }
  };

  // 2. Subida automática de banners / slides a Supabase Storage
  handleSlideFileSelect = async function(event) {
    const file = event.target && event.target.files && event.target.files[0];
    if (!file) return;
    const compressed = await compressImageFile(file, 1400, 0.85);
    if (!compressed) return;
    const res = await uploadOrKeepLocal(compressed, 'slides', file.name);
    const finalUrl = (res && res.url) ? res.url : compressed;

    const preview = document.getElementById('slide-img-preview');
    const input = document.getElementById('slide-img-url');
    if (preview) {
      preview.src = finalUrl;
      preview.style.objectFit = 'contain';
    }
    if (input) input.value = finalUrl;
    if (typeof showAdminToast === 'function') {
      showAdminToast(
        res && res.uploaded
          ? 'Imagen de banner subida a Supabase Storage y lista para guardar'
          : 'Imagen de banner cargada y lista para guardar',
        res && res.uploaded ? 'fa-cloud-arrow-up' : 'fa-image'
      );
    }
  };

  // 3. Indicador REAL de estado de conexión a la nube en la barra superior y sección Sync
  const _origRenderSyncSection = typeof renderSyncSection === 'function' ? renderSyncSection : null;

  updateAdminTopSyncBadge = function() {
    const pill = document.getElementById('admin-topbar-sync-status');
    if (!pill || !window.MatesRioSyncManager) return;
    const stats = window.MatesRioSyncManager.getStats();
    const mode = stats.storageMode || 'unknown';

    if (stats.lastSyncError || mode === 'supabase-error' || mode === 'kv-error') {
      pill.classList.remove('status-active', 'status-offline');
      pill.style.background = 'rgba(239, 68, 68, 0.14)';
      pill.style.color = '#b91c1c';
      pill.style.borderColor = 'rgba(239, 68, 68, 0.4)';
      pill.innerHTML = `<i class="fas fa-triangle-exclamation"></i> <span>Error de Nube</span>`;
      pill.title = stats.lastSyncError || 'Error al sincronizar con la base de datos en la nube';
      return;
    }

    if (mode === 'supabase') {
      pill.classList.remove('status-offline');
      pill.classList.add('status-active');
      pill.style.background = 'rgba(16, 185, 129, 0.14)';
      pill.style.color = '#047857';
      pill.style.borderColor = 'rgba(16, 185, 129, 0.45)';
      pill.innerHTML = `<i class="fas fa-cloud"></i> <span>Supabase En Vivo</span>`;
      pill.title = 'Conectado a Supabase PostgreSQL + Storage. Todos los cambios se reflejan en vivo en toda la web.';
      return;
    }

    if (stats.cloudPersistent) {
      pill.classList.remove('status-offline');
      pill.classList.add('status-active');
      pill.style.background = 'rgba(16, 185, 129, 0.14)';
      pill.style.color = '#047857';
      pill.style.borderColor = 'rgba(16, 185, 129, 0.45)';
      pill.innerHTML = `<i class="fas fa-cloud"></i> <span>Nube Activa</span>`;
      pill.title = `Sincronización persistente activa (${mode}).`;
      return;
    }

    // Modo local / temporal sin base de datos en la nube configurada
    pill.classList.remove('status-active');
    pill.classList.add('status-offline');
    pill.style.background = 'rgba(245, 158, 11, 0.15)';
    pill.style.color = '#b45309';
    pill.style.borderColor = 'rgba(245, 158, 11, 0.45)';
    pill.innerHTML = `<i class="fas fa-circle-exclamation"></i> <span>Solo Local (Sin Nube)</span>`;
    pill.title = 'Los cambios se guardan solo en este navegador hasta conectar SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en Vercel.';
  };

  renderSyncSection = function() {
    if (_origRenderSyncSection) _origRenderSyncSection();
    if (!window.MatesRioSyncManager) return;
    const stats = window.MatesRioSyncManager.getStats();
    const statusBadge = document.getElementById('sync-server-status-badge');
    if (statusBadge) {
      if (stats.lastSyncError) {
        statusBadge.innerHTML = `<span class="sync-dot" style="background:#ef4444;"></span> Error de sincronización: ${stats.lastSyncError}`;
      } else if (stats.storageMode === 'supabase') {
        statusBadge.innerHTML = `<span class="sync-dot dot-online"></span> Conectado a Supabase PostgreSQL + Storage (Sincronización real multi-dispositivo)`;
      } else if (stats.cloudPersistent) {
        statusBadge.innerHTML = `<span class="sync-dot dot-online"></span> Nube persistente activa (${stats.storageMode})`;
      } else {
        statusBadge.innerHTML = `<span class="sync-dot dot-local"></span> Modo Local Temporal — Configurá SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en Vercel para publicar cambios a todos los clientes`;
      }
    }
    updateAdminTopSyncBadge();
  };

  window.addEventListener('cloudSyncStatusChanged', () => {
    updateAdminTopSyncBadge();
    const syncSection = document.getElementById('sec-sync');
    if (syncSection && syncSection.classList.contains('active')) {
      renderSyncSection();
    }
  });
})();

/**
 * MATES RÍO - E-COMMERCE CORE APPLICATION
 * Modern, Interactive, Argentine Mate Venture Web App
 */

// Global State
const state = {
  cart: JSON.parse(localStorage.getItem('mates_rio_cart')) || [],
  activeCategory: 'all',
  activeSubcategory: 'all',
  searchQuery: '',
  priceRange: 'all',
  sortBy: 'featured',
  activeCoupon: JSON.parse(localStorage.getItem('mates_rio_coupon')) || null,
  currentUser: JSON.parse(localStorage.getItem('mates_rio_user')) || null,
  usersDb: JSON.parse(localStorage.getItem('mates_rio_users_db')) || [
    {
      name: "Administrador General Mates Río",
      email: "matesrio6@gmail.com",
      phone: "3513830111",
      role: "admin"
    }
  ],
  orders: JSON.parse(localStorage.getItem('mates_rio_orders')) || []
};

// Constant Config
const CONFIG = {
  siteUrl: "http://localhost:5005",
  freeShippingThreshold: 60000,
  shippingCost: 3800,
  transferDiscountRate: 0.10, // 10% OFF
  whatsappNumber: "5493513830111", // WhatsApp Oficial Mates Río (3513830111)
  whatsappDisplay: "+54 9 351 383-0111",
  email: "mates.rio6@gmail.com",
  instagramUrl: "https://www.instagram.com/mates_rio_/",
  instagramHandle: "@mates_rio_",
  tiktokUrl: "https://www.tiktok.com/@mates_rio?_t=8rMatesRio&_r=1",
  tiktokHandle: "@mates_rio",
  originCity: "Río Ceballos",
  originProvince: "Córdoba",
  locationDisplay: "Río Ceballos, Sierras Chicas, Córdoba, Argentina"
};

// Zonas de Envío desde Río Ceballos, Córdoba
const SHIPPING_ZONES = {
  local: {
    id: "local",
    name: "Río Ceballos & Sierras Chicas (Local)",
    cost: 2500,
    time: "24 hs hábiles / Retiro en Taller",
    match: ["rio ceballos", "río ceballos", "unquillo", "mendiolaza", "salsipuedes", "villa allende"]
  },
  cordoba_capital: {
    id: "cordoba_capital",
    name: "Córdoba Capital & Gran Córdoba",
    cost: 3800,
    time: "24 a 48 hs hábiles",
    match: ["cordoba", "córdoba", "cordoba capital", "córdoba capital", "la calera"]
  },
  cordoba_interior: {
    id: "cordoba_interior",
    name: "Interior de la Provincia de Córdoba",
    cost: 5200,
    time: "2 a 3 días hábiles",
    provinceMatch: ["cordoba", "córdoba"]
  },
  nacional: {
    id: "nacional",
    name: "Resto del País (Envío Nacional)",
    cost: 6900,
    time: "3 a 5 días hábiles a todo el país vía Correo/Andreani"
  }
};

function calculateShippingZone(province = '', city = '') {
  const pNorm = (province || '').toLowerCase().trim();
  const cNorm = (city || '').toLowerCase().trim();

  // 1. Local Sierras Chicas
  if (SHIPPING_ZONES.local.match.some(m => cNorm.includes(m))) {
    return SHIPPING_ZONES.local;
  }
  // 2. Córdoba Capital
  if (SHIPPING_ZONES.cordoba_capital.match.some(m => cNorm.includes(m))) {
    return SHIPPING_ZONES.cordoba_capital;
  }
  // 3. Interior de Córdoba
  if (pNorm.includes('cordoba') || pNorm.includes('córdoba') || cNorm.includes('cba')) {
    return SHIPPING_ZONES.cordoba_interior;
  }
  // 4. Nacional
  return SHIPPING_ZONES.nacional;
}

// Currency Formatter (Argentine Pesos)
function formatARS(amount) {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0
  }).format(amount).replace('ARS', '$');
}

// ==========================================================================
// HTML ESCAPE HELPER (ANTI-XSS) & TOAST NOTIFICATIONS
// ==========================================================================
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

function showToast(message, icon = 'fa-check-circle') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  // Evitar acumulación excesiva de notificaciones en pantalla
  while (container.children.length >= 2) {
    container.firstElementChild.remove();
  }

  const safeIcon = String(icon || 'fa-check-circle').replace(/[^a-z0-9\- ]/gi, '');
  const toast = document.createElement('div');
  toast.className = 'toast';
  const iconEl = document.createElement('i');
  iconEl.className = `fas ${safeIcon}`;
  const spanEl = document.createElement('span');
  spanEl.textContent = String(message || '');
  toast.appendChild(iconEl);
  toast.appendChild(document.createTextNode(' '));
  toast.appendChild(spanEl);
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    toast.style.transition = 'all 0.25s ease';
    setTimeout(() => toast.remove(), 250);
  }, 2600);
}

// ==========================================================================
// COLOR INVERSION / THEME TOGGLE (MODO CLARO EXCLUSIVO)
// ==========================================================================
function getPreferredThemeMode() {
  return 'light'; // Modo claro exclusivo en toda la web
}

function initThemeMode() {
  applyThemeMode('light', false);
}

function applyThemeMode(mode = 'light', showNotification = false) {
  document.documentElement.classList.add('theme-light', 'theme-inverted');
  document.documentElement.classList.remove('theme-dark');
  document.body.classList.add('theme-light', 'theme-inverted');
  document.body.classList.remove('theme-dark');
  localStorage.setItem('mates_rio_theme_mode', 'light');
  localStorage.setItem('mates_rio_admin_theme', 'light');
  localStorage.setItem('mates_rio_theme_inverted', 'true');

  updateThemeToggleIcons(true);
}

function toggleColorTheme() {
  applyThemeMode('light', false);
}

function updateThemeToggleIcons(isLight) {
  document.querySelectorAll('.theme-toggle-btn').forEach(btn => {
    btn.innerHTML = isLight
      ? '<i class="fas fa-moon" style="pointer-events: none;"></i>'
      : '<i class="fas fa-sun" style="pointer-events: none;"></i>';
    btn.setAttribute('title', isLight ? 'Cambiar a Modo Oscuro' : 'Cambiar a Modo Claro');
    btn.setAttribute('aria-label', isLight ? 'Cambiar a Modo Oscuro' : 'Cambiar a Modo Claro');
    if (typeof btn.blur === 'function') {
      btn.blur();
    }
  });

  const mobileIcon = document.getElementById('mobile-theme-icon');
  const mobileLabel = document.getElementById('mobile-theme-label');
  if (mobileIcon) mobileIcon.className = isLight ? 'fas fa-moon' : 'fas fa-sun';
  if (mobileLabel) mobileLabel.textContent = isLight ? 'Cambiar a Modo Oscuro' : 'Cambiar a Modo Claro';
}

// ==========================================================================
// SPECIAL OCCASION ANNOUNCEMENT BANNER
// ==========================================================================
function renderSpecialOccasionBanner() {
  const container = document.getElementById('special-occasion-banner');
  if (!container) return;

  const config = typeof getSpecialOccasionConfig === 'function' ? getSpecialOccasionConfig() : null;
  if (!config || !config.active) {
    container.style.display = 'none';
    container.innerHTML = '';
    return;
  }

  // Ubicación independiente configurada por el Administrador
  const pos = config.position || 'top-bar';
  try {
    if (pos === 'top-bar') {
      const siteHeader = document.getElementById('site-header') || document.querySelector('.site-header');
      if (siteHeader && container.nextElementSibling !== siteHeader) {
        siteHeader.parentNode.insertBefore(container, siteHeader);
      }
    } else if (pos === 'after-hero') {
      const heroSection = document.getElementById('inicio') || document.querySelector('.hero-slider-section');
      if (heroSection && heroSection.nextSibling !== container) {
        heroSection.parentNode.insertBefore(container, heroSection.nextSibling);
      }
    } else if (pos === 'before-custom') {
      const customSection = document.getElementById('banner-personalizado') || document.querySelector('.banner-personalizado-section');
      if (customSection && container.nextElementSibling !== customSection) {
        customSection.parentNode.insertBefore(container, customSection);
      }
    } else if (pos === 'bottom') {
      const footer = document.querySelector('footer.site-footer') || document.getElementById('contacto');
      if (footer && container.nextElementSibling !== footer) {
        footer.parentNode.insertBefore(container, footer);
      }
    }
  } catch (err) {
    console.warn('Error reposicionando banner especial:', err);
  }

  container.className = `special-occasion-banner occasion-theme-${config.theme || 'custom'} occasion-pos-${pos}`;
  container.style.display = 'block';
  container.innerHTML = `
    <div class="container occasion-inner">
      <div class="occasion-content">
        <span class="occasion-badge">${config.badge || 'FECHA ESPECIAL'}</span>
        <div class="occasion-texts">
          <strong class="occasion-title">${config.title || ''}</strong>
          <span class="occasion-subtitle">${config.subtitle || ''}</span>
        </div>
      </div>
      ${config.btnLink ? `
        <a href="${config.btnLink}" class="btn-occasion-cta">
          ${config.btnText || 'Aprovechar Promo'} <i class="fas fa-arrow-right"></i>
        </a>
      ` : ''}
    </div>
  `;
}

// ==========================================================================
// BANNER SLIDER (HERO CAROUSEL)
// ==========================================================================
let currentSlide = 0;
let slideInterval = null;

function applyHeroSlideContrast(imgEl) {
  if (!imgEl) return;
  const slideEl = imgEl.closest('.hero-slide');
  if (!slideEl) return;
  try {
    if (!imgEl.naturalWidth || !imgEl.naturalHeight) return;
    const canvas = document.createElement('canvas');
    const w = 32;
    const h = 18;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(imgEl, 0, 0, w, h);
    // Muestrear la mitad izquierda donde se ubica el texto del hero
    const data = ctx.getImageData(0, 0, Math.floor(w * 0.55), h).data;
    let totalLum = 0;
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      totalLum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      count++;
    }
    const avgLum = count > 0 ? totalLum / count : 255;
    slideEl.classList.toggle('hero-slide--dark-bg', avgLum < 120);
  } catch (e) {
    // Si la imagen remota no permite lectura de píxeles (CORS), mantener fondo claro por defecto
    slideEl.classList.remove('hero-slide--dark-bg');
  }
}

function renderHeroSlides() {
  const slider = document.querySelector('.hero-slider');
  const dotsContainer = document.getElementById('slider-dots');
  if (!slider || typeof getActiveHomeSlides !== 'function') return;

  const slidesData = getActiveHomeSlides();
  if (!slidesData || !slidesData.length) return;

  slider.innerHTML = slidesData.map((s, idx) => `
    <div class="hero-slide ${idx === 0 ? 'active' : ''}" data-slide-index="${idx}">
      <img src="${s.image}" alt="${s.title}" class="hero-slide-bg" />
      <div class="hero-overlay"></div>
      <div class="container">
        <div class="hero-content">
          ${s.tag ? `<span class="hero-tag"><i class="fas fa-sparkles"></i> ${s.tag}</span>` : ''}
          <h2 class="hero-title">${s.title}</h2>
          <p class="hero-description">${s.subtitle || ''}</p>
          <div class="hero-cta-group">
            <a href="${s.btnLink || 'catalogo.html'}" class="btn btn-primary">
              <i class="fas fa-shopping-bag"></i> ${s.btnText || 'Ver Catálogo'}
            </a>
            <a href="https://wa.me/5493513830111?text=Hola%20Mates%20R%C3%ADo!%20Quiero%20consultar%20por%20este%20producto." target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp">
              <i class="fab fa-whatsapp"></i> WhatsApp
            </a>
          </div>
        </div>
      </div>
    </div>
  `).join('');

  slider.querySelectorAll('.hero-slide-bg').forEach(img => {
    if (img.complete && img.naturalWidth > 0) {
      applyHeroSlideContrast(img);
    } else {
      img.addEventListener('load', () => applyHeroSlideContrast(img), { once: true });
    }
  });

  if (dotsContainer) {
    dotsContainer.innerHTML = slidesData.map((_, idx) => `
      <button class="slider-dot ${idx === 0 ? 'active' : ''}" data-slide="${idx}" aria-label="Ir al banner ${idx + 1}"></button>
    `).join('');
  }
}

function initSlider() {
  renderHeroSlides();
  const slides = document.querySelectorAll('.hero-slide');
  const dots = document.querySelectorAll('.slider-dot');
  const prevBtn = document.getElementById('slider-prev-btn');
  const nextBtn = document.getElementById('slider-next-btn');
  const sliderContainer = document.querySelector('.hero-slider-section');

  if (!slides.length) return;

  function showSlide(index) {
    if (index >= slides.length) index = 0;
    if (index < 0) index = slides.length - 1;
    currentSlide = index;

    slides.forEach((slide, i) => {
      slide.classList.toggle('active', i === currentSlide);
    });

    dots.forEach((dot, i) => {
      dot.classList.toggle('active', i === currentSlide);
    });
  }

  function startAutoPlay() {
    clearInterval(slideInterval);
    slideInterval = setInterval(() => {
      showSlide(currentSlide + 1);
    }, 5500);
  }

  function stopAutoPlay() {
    clearInterval(slideInterval);
  }

  if (prevBtn && !prevBtn.dataset.sliderBound) {
    prevBtn.dataset.sliderBound = '1';
    prevBtn.addEventListener('click', () => {
      showSlide(currentSlide - 1);
      startAutoPlay();
    });
  }

  if (nextBtn && !nextBtn.dataset.sliderBound) {
    nextBtn.dataset.sliderBound = '1';
    nextBtn.addEventListener('click', () => {
      showSlide(currentSlide + 1);
      startAutoPlay();
    });
  }

  dots.forEach(dot => {
    if (dot.dataset.sliderBound) return;
    dot.dataset.sliderBound = '1';
    dot.addEventListener('click', () => {
      const idx = parseInt(dot.getAttribute('data-slide'), 10);
      showSlide(idx);
      startAutoPlay();
    });
  });

  if (sliderContainer && !sliderContainer.dataset.sliderBound) {
    sliderContainer.dataset.sliderBound = '1';
    sliderContainer.addEventListener('mouseenter', stopAutoPlay);
    sliderContainer.addEventListener('mouseleave', startAutoPlay);

    // Touch swipe support
    let touchStartX = 0;
    sliderContainer.addEventListener('touchstart', (e) => {
      touchStartX = e.changedTouches[0].screenX;
    }, { passive: true });

    sliderContainer.addEventListener('touchend', (e) => {
      const touchEndX = e.changedTouches[0].screenX;
      if (touchStartX - touchEndX > 50) {
        showSlide(currentSlide + 1);
      } else if (touchEndX - touchStartX > 50) {
        showSlide(currentSlide - 1);
      }
      startAutoPlay();
    }, { passive: true });
  }

  startAutoPlay();
}

// ==========================================================================
// CATEGORIES & CATALOG FILTERING
// ==========================================================================
const CATEGORY_MONO_ICONS = {
  promos: 'https://api.iconify.design/lucide/flame.svg',
  mates: 'https://api.iconify.design/lucide/cup-soda.svg',
  termos: 'https://api.iconify.design/lucide/thermometer.svg',
  bombillas: 'https://api.iconify.design/lucide/sparkles.svg',
  accesorios: 'https://api.iconify.design/lucide/sparkles.svg',
  yerbas: 'https://api.iconify.design/lucide/leaf.svg',
  equipos: 'https://api.iconify.design/lucide/briefcase.svg'
};

function renderCategoriesGrid() {
  const container = document.getElementById('categories-grid');
  if (!container) return;
  const cats = typeof getActiveCategories === 'function' ? getActiveCategories() : (typeof CATEGORIES_DATA !== 'undefined' ? CATEGORIES_DATA : []);
  
  // Excluir categorías configuradas como showOnHome === false (no mostrarlas en los recuadros del inicio)
  const homeCats = cats.filter(c => c.showOnHome !== false);

  container.innerHTML = homeCats.map(cat => {
    let catImg = cat.image || '';
    if (/^assets\/images\/cat_[^?]+\.(jpg|jpeg|png|webp)$/i.test(catImg)) {
      catImg += '?v=20261221';
    }
    return `
    <div class="category-card category-card-name-only" data-category="${cat.id}">
      <img src="${catImg}" alt="${cat.name}" class="category-card-bg" loading="lazy" />
      <div class="category-card-overlay"></div>
      <div class="category-card-content category-card-content-clean">
        <h3 class="category-name">${String(cat.name || '').replace(/\//g, '/<wbr>')}</h3>
      </div>
    </div>
  `;
  }).join('');

  // Click on category card filters catalog if on catalog page, or navigates to dedicated catalog page
  container.querySelectorAll('.category-card').forEach(card => {
    card.addEventListener('click', () => {
      const catId = card.getAttribute('data-category');
      if (catId === 'promos') {
        window.location.href = 'promos.html';
        return;
      }
      const productsGrid = document.getElementById('products-grid');
      if (productsGrid) {
        setCategoryFilter(catId);
        const catalogEl = document.getElementById('catalogo');
        if (catalogEl) {
          catalogEl.scrollIntoView({ behavior: 'smooth' });
        }
      } else {
        window.location.href = 'catalogo.html?categoria=' + encodeURIComponent(catId);
      }
    });
  });
}

function renderSubcategoriesFilterBar(categoryId) {
  const container = document.getElementById('subcategory-filter-bar');
  if (!container) return;

  if (!categoryId || categoryId === 'all') {
    container.style.display = 'none';
    container.innerHTML = '';
    return;
  }

  const allCats = typeof getActiveCategories === 'function' ? getActiveCategories() : (typeof CATEGORIES_DATA !== 'undefined' ? CATEGORIES_DATA : []);
  const currentCat = allCats.find(c => c.id.toLowerCase() === categoryId.toLowerCase());

  if (!currentCat || !currentCat.subcategories || !currentCat.subcategories.length) {
    container.style.display = 'none';
    container.innerHTML = '';
    return;
  }

  container.style.display = 'flex';
  const subcats = currentCat.subcategories;

  container.innerHTML = `
    <span class="subcat-label"><i class="fas fa-filter"></i> Subcategorías:</span>
    <button type="button" class="subcat-chip ${(!state.activeSubcategory || state.activeSubcategory === 'all') ? 'active' : ''}" onclick="setSubcategoryFilter('all')">
      Todas
    </button>
    ${subcats.map(sub => `
      <button type="button" class="subcat-chip ${state.activeSubcategory === sub ? 'active' : ''}" onclick="setSubcategoryFilter('${sub}')">
        ${sub}
      </button>
    `).join('')}
  `;
}

function setSubcategoryFilter(subcat) {
  state.activeSubcategory = subcat;
  renderSubcategoriesFilterBar(state.activeCategory);
  renderProducts();
}


// Renderizado dinámico de píldoras de categorías en el Catálogo desde getActiveCategories()
function renderCatalogCategoryPills() {
  const container = document.querySelector('.category-filter-pills');
  if (!container) return;

  const cats = typeof getActiveCategories === 'function' ? getActiveCategories() : (typeof CATEGORIES_DATA !== 'undefined' ? CATEGORIES_DATA : []);
  
  const defaultIcons = {
    all: 'assets/images/icons-cat/cat_todos.svg',
    promos: 'assets/images/icons-cat/cat_promos.svg',
    mates: 'assets/images/icons-cat/cat_mates.svg',
    termos: 'assets/images/icons-cat/cat_termos.svg',
    bombillas: 'assets/images/icons-cat/cat_bombillas.svg',
    accesorios: 'assets/images/icons-cat/cat_accesorios.svg',
    yerbas: 'assets/images/icons-cat/cat_yerbas.svg',
    equipos: 'assets/images/icons-cat/cat_equipos.svg'
  };

  let html = `
    <button class="filter-pill ${state.activeCategory === 'all' ? 'active' : ''}" data-category="all">
      <img src="assets/images/icons-cat/cat_todos.svg" alt="" class="mono-cat-icon-img" /> Todos los Productos
    </button>
  `;

  cats.forEach(cat => {
    const iconSrc = defaultIcons[cat.id] || 'assets/images/icons-cat/cat_todos.svg';
    const isActive = state.activeCategory === cat.id;
    html += `
      <button class="filter-pill ${isActive ? 'active' : ''}" data-category="${cat.id}">
        <img src="${iconSrc}" alt="" class="mono-cat-icon-img" /> ${cat.name.toUpperCase()}
      </button>
    `;
  });

  container.innerHTML = html;

  container.querySelectorAll('.filter-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      const cat = pill.getAttribute('data-category');
      setCategoryFilter(cat);
    });
  });
}

function setCategoryFilter(categoryId) {
  state.activeCategory = categoryId;
  state.activeSubcategory = 'all';

  const productsGrid = document.getElementById('products-grid');
  if (!productsGrid) {
    if (categoryId === 'promos') {
      window.location.href = 'promos.html';
    } else {
      window.location.href = 'catalogo.html?categoria=' + encodeURIComponent(categoryId);
    }
    return;
  }

  // Update pills UI
  document.querySelectorAll('.filter-pill').forEach(pill => {
    const pillCat = pill.getAttribute('data-category');
    const isActive = pillCat === categoryId;
    pill.classList.toggle('active', isActive);
    if (isActive && typeof pill.scrollIntoView === 'function') {
      pill.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  });

  renderSubcategoriesFilterBar(categoryId);
  renderProducts();
}

// Helper for accent-insensitive search
function cleanStr(s) {
  return (s || '')
    .toString()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

let promoCurrentSubfilter = 'all';



function getAllProducts() {
  if (typeof PRODUCTS_DATA === 'undefined') return [];
  if (typeof window.syncProductsFromStorage === 'function') {
    window.syncProductsFromStorage();
  }
  try {
    const deletedRaw = localStorage.getItem('mates_rio_deleted_products');
    const deletedIds = new Set(deletedRaw ? (JSON.parse(deletedRaw) || []) : []);
    const custom = JSON.parse(localStorage.getItem('mates_rio_custom_products')) || [];

    let list = PRODUCTS_DATA.filter(p => !deletedIds.has(p.id));
    if (custom.length > 0) {
      const existingIds = new Set(list.map(p => p.id));
      const newItems = custom.filter(p => !existingIds.has(p.id) && !deletedIds.has(p.id));
      list = [...newItems, ...list];
    }
    return list;
  } catch (e) {
    console.error("Error cargando productos personalizados:", e);
  }
  return PRODUCTS_DATA;
}

function getFilteredProducts() {
  let list = getAllProducts();
  if (!list.length) return [];

  // 1. Filter by category
  if (state.activeCategory !== 'all') {
    list = list.filter(p => p.category.toLowerCase() === state.activeCategory.toLowerCase());
  }

  // 1.2. Filter by subcategory
  if (state.activeSubcategory && state.activeSubcategory !== 'all') {
    list = list.filter(p => p.subcategory && p.subcategory.toLowerCase() === state.activeSubcategory.toLowerCase());
  }

  // 1.5. Subfilter for Promos (Combos categorization)
  const activePromoFilter = promoCurrentSubfilter !== 'all' ? promoCurrentSubfilter : state.promoSubfilter;
  if ((state.activeCategory === 'promos' || window.location.pathname.includes('promos')) && activePromoFilter && activePromoFilter !== 'all') {
    if (activePromoFilter === 'termo') {
      list = list.filter(p => cleanStr(p.name).includes('termo') || cleanStr(p.description).includes('termo'));
    } else if (activePromoFilter === 'imperial') {
      list = list.filter(p => cleanStr(p.name).includes('imperial') || cleanStr(p.description).includes('imperial'));
    } else if (activePromoFilter === 'canasta') {
      list = list.filter(p => cleanStr(p.name).includes('canasta') || cleanStr(p.description).includes('canasta') || cleanStr(p.name).includes('matera') || cleanStr(p.description).includes('matera') || cleanStr(p.name).includes('bolso') || cleanStr(p.description).includes('bolso'));
    } else if (activePromoFilter === 'under-80k') {
      list = list.filter(p => p.price <= 80000);
    }
  }

  // 2. Filter by search query (Accent-insensitive)
  if (state.searchQuery && state.searchQuery.trim()) {
    const q = cleanStr(state.searchQuery);
    list = list.filter(p =>
      cleanStr(p.name).includes(q) ||
      cleanStr(p.description).includes(q) ||
      cleanStr(p.categoryName).includes(q) ||
      cleanStr(p.subcategory).includes(q) ||
      cleanStr(p.badge).includes(q)
    );
  }

  // 3. Filter by price range
  if (state.priceRange === 'under-40k') {
    list = list.filter(p => p.price < 40000);
  } else if (state.priceRange === '40k-70k') {
    list = list.filter(p => p.price >= 40000 && p.price <= 70000);
  } else if (state.priceRange === 'over-70k') {
    list = list.filter(p => p.price > 70000);
  }

  // 4. Sort
  if (state.sortBy === 'price-low') {
    list.sort((a, b) => a.price - b.price);
  } else if (state.sortBy === 'price-high') {
    list.sort((a, b) => b.price - a.price);
  } else if (state.sortBy === 'name-asc') {
    list.sort((a, b) => a.name.localeCompare(b.name));
  } else if (state.sortBy === 'rating') {
    list.sort((a, b) => b.rating - a.rating);
  }

  return list;
}

function renderProducts() {
  const container = document.getElementById('products-grid');
  const countEl = document.getElementById('results-count');
  const clearLink = document.getElementById('clear-filters-link');
  if (!container) return;

  const products = getFilteredProducts();

  // Update count & clear link visibility
  if (countEl) {
    countEl.innerHTML = `Mostrando <b>${products.length}</b> productos`;
  }

  const isFiltered = state.activeCategory !== 'all' ||
    (state.activeSubcategory && state.activeSubcategory !== 'all') ||
    (state.searchQuery && state.searchQuery.trim().length > 0) ||
    state.priceRange !== 'all';

  if (clearLink) {
    clearLink.classList.toggle('visible', isFiltered);
  }

  if (products.length === 0) {
    container.innerHTML = `
      <div class="empty-catalog-state">
        <i class="fas fa-search empty-icon"></i>
        <h3 style="font-family: var(--font-heading); font-size: 1.4rem; margin-bottom: 8px;">No encontramos productos con esos filtros</h3>
        <p style="color: var(--text-secondary); max-width: 420px; margin: 0 auto;">
          Probá buscando con otras palabras clave o elegí otra categoría de nuestro menú.
        </p>
        <button class="btn btn-primary" style="margin-top: 20px;" onclick="resetFilters()">
          <i class="fas fa-redo"></i> Ver todos los productos
        </button>
      </div>
    `;
    return;
  }

  container.innerHTML = products.map(prod => {
    const installmentPrice = Math.round(prod.price / 3);
    const transferPrice = Math.round(prod.price * (1 - CONFIG.transferDiscountRate));
    const subcatDisplay = prod.subcategory ? ` • <span style="color: var(--accent-gold);">${prod.subcategory}</span>` : '';
    const prodImgSrc = /^assets\/images\/products\/[^?]+$/i.test(prod.image || '') ? `${prod.image}?v=20261222` : prod.image;

    return `
      <div class="product-card" data-id="${prod.id}">
        <div class="product-image-wrap" onclick="openQuickView('${prod.id}')">
          <img src="${prodImgSrc}" alt="${prod.name}" class="product-img" loading="lazy" />
          <div class="product-badges">
            ${prod.badge ? `<span class="badge-tag ${prod.badgeType || 'promo'}">${prod.badge}</span>` : ''}
          </div>
          <button class="quick-view-btn" onclick="event.stopPropagation(); openQuickView('${prod.id}')">
            <i class="far fa-eye"></i> Vista Rápida
          </button>
        </div>

        <div class="product-info">
          <span class="product-category-meta">${prod.categoryName}${subcatDisplay}</span>
          <h4 class="product-title" onclick="openQuickView('${prod.id}')" title="${prod.name}">${prod.name}</h4>

          <div class="product-pricing">
            <div class="product-price-row">
              <span class="product-price">${formatARS(prod.price)}</span>
              ${prod.originalPrice ? `<span class="product-original-price">${formatARS(prod.originalPrice)}</span>` : ''}
            </div>
            <div class="installments-text">
              <i class="far fa-credit-card"></i> 3 cuotas sin interés de ${formatARS(installmentPrice)}
            </div>
            <div class="transfer-discount-text">
              <strong>${formatARS(transferPrice)}</strong> pagando con transferencia (10% OFF)
            </div>
          </div>

          <div class="product-actions">
            <button class="add-to-cart-btn" id="btn-add-${prod.id}" onclick="addToCart('${prod.id}', 1)">
              <i class="fas fa-shopping-bag"></i> Agregar al Carrito
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  if (typeof renderFeaturedProducts === 'function') {
    renderFeaturedProducts();
  }
}

function renderFeaturedProducts() {
  const container = document.getElementById('featured-products-grid');
  if (!container) return;

  const allProds = (typeof PRODUCTS_DATA !== 'undefined' ? PRODUCTS_DATA : []);
  // Filtrar productos destacados marcados en admin
  let featured = allProds.filter(p => p.featured === true || p.isFeatured === true);

  // Si no hay productos marcados, tomar 3 productos representativos como fallback
  if (featured.length === 0) {
    featured = allProds.filter(p => ['mate-imp-liso', 'mate-imp-cincelado', 'termo-media-manija-acero'].includes(p.id));
  }

  // Exactamente 2 o 3 productos destacados como solicitó el usuario
  const displayProds = featured.slice(0, 3);

  container.innerHTML = displayProds.map(prod => {
    const installmentPrice = Math.round(prod.price / 3);
    const transferPrice = prod.transferPrice || Math.round(prod.price * (1 - (CONFIG.transferDiscountRate || 0.10)));
    const transferPct = prod.price > 0 ? Math.round((1 - transferPrice / prod.price) * 100) : 10;
    const subcatDisplay = prod.subcategory ? ` • <span style="color: var(--accent-gold);">${prod.subcategory}</span>` : '';
    const featImgSrc = /^assets\/images\/products\/[^?]+$/i.test(prod.image || '') ? `${prod.image}?v=20261222` : prod.image;

    return `
      <div class="product-card featured-product-card" data-id="${prod.id}">
        <div class="product-image-wrap" onclick="openQuickView('${prod.id}')">
          <img src="${featImgSrc}" alt="${prod.name}" class="product-img" loading="lazy" />
          <div class="product-badges">
            <span class="badge-tag featured" style="background: #10b981; color: #ffffff; font-weight: 800; display: inline-flex; align-items: center; gap: 4px;">
              <i class="fas fa-star" style="font-size: 0.7rem;"></i> DESTACADO
            </span>
            ${prod.badge ? `<span class="badge-tag ${prod.badgeType || 'promo'}">${prod.badge}</span>` : ''}
          </div>
          <button class="quick-view-btn" onclick="event.stopPropagation(); openQuickView('${prod.id}')">
            <i class="far fa-eye"></i> Vista Rápida
          </button>
        </div>

        <div class="product-info featured-product-info">
          <span class="product-category-meta">${prod.categoryName || (prod.category ? prod.category.toUpperCase() : 'GENERAL')}${subcatDisplay}</span>
          <h4 class="product-title" onclick="openQuickView('${prod.id}')" title="${prod.name}">${prod.name}</h4>

          <div class="product-pricing">
            <div class="product-price-row">
              <span class="product-price">${formatARS(prod.price)}</span>
              ${prod.originalPrice ? `<span class="product-original-price">${formatARS(prod.originalPrice)}</span>` : ''}
            </div>
            <div class="installments-text">
              <i class="far fa-credit-card"></i> 3 cuotas sin interés de ${formatARS(installmentPrice)}
            </div>
            <div class="transfer-discount-text">
              <strong>${formatARS(transferPrice)}</strong> con transferencia (${transferPct}% OFF)
            </div>
          </div>

          <div class="product-actions featured-product-actions">
            <button class="add-to-cart-btn featured-add-btn" id="btn-featured-add-${prod.id}" onclick="addToCart('${prod.id}', 1)">
              <i class="fas fa-shopping-bag"></i> Agregar al Carrito
            </button>
            ${(prod.category === 'mates' || prod.category === 'termos') ? `
              <a href="personaliza-tu-mate.html?producto=${prod.category === 'termos' ? 'termo' : 'mate'}" class="btn btn-secondary featured-engrave-btn" title="Personalizar con grabado láser">
                <i class="fas fa-wand-magic-sparkles" style="color: var(--accent-gold);"></i> Grabar
              </a>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  }).join('');
}
window.renderFeaturedProducts = renderFeaturedProducts;

function getStarRatingHtml(rating) {
  let stars = '';
  for (let i = 1; i <= 5; i++) {
    if (i <= rating) {
      stars += '<i class="fas fa-star"></i>';
    } else if (i - 0.5 <= rating) {
      stars += '<i class="fas fa-star-half-alt"></i>';
    } else {
      stars += '<i class="far fa-star"></i>';
    }
  }
  return stars;
}

function resetFilters() {
  state.activeCategory = 'all';
  state.searchQuery = '';
  state.priceRange = 'all';

  const searchInput = document.getElementById('catalog-search-input');
  const clearBtn = document.getElementById('search-clear-btn');
  const priceSelect = document.getElementById('catalog-price-select');

  if (searchInput) searchInput.value = '';
  if (clearBtn) clearBtn.classList.remove('visible');
  if (priceSelect) priceSelect.value = 'all';

  document.querySelectorAll('.filter-pill').forEach(pill => {
    pill.classList.toggle('active', pill.getAttribute('data-category') === 'all');
  });

  renderProducts();
}

// ==========================================================================
// SHOPPING CART ENGINE
// ==========================================================================
// Track recently added product for animation
let lastAddedProductId = null;
let addedBannerTimeout = null;

function addToCart(productId, quantity = 1) {
  if (typeof PRODUCTS_DATA === 'undefined') return;
  const product = PRODUCTS_DATA.find(p => p.id === productId);
  if (!product) return;

  const existingItem = state.cart.find(item => item.id === productId);
  if (existingItem) {
    existingItem.quantity += quantity;
  } else {
    state.cart.push({
      id: product.id,
      name: product.name,
      price: product.price,
      image: product.image,
      categoryName: product.categoryName,
      quantity: quantity
    });
  }

  lastAddedProductId = productId;
  saveCart();
  updateCartUI();
  showToast(`¡"${product.name}" agregado al carrito!`, 'fa-shopping-bag');

  // Visual button feedback on product card
  const btn = document.getElementById(`btn-add-${productId}`);
  if (btn) {
    const originalContent = btn.innerHTML;
    btn.innerHTML = `<i class="fas fa-check"></i> ¡Agregado!`;
    btn.classList.add('added');
    setTimeout(() => {
      btn.innerHTML = originalContent;
      btn.classList.remove('added');
    }, 1400);
  }

  // Header cart badge bump animation
  const openCartBtn = document.getElementById('open-cart-btn');
  if (openCartBtn) {
    openCartBtn.classList.remove('cart-bump');
    void openCartBtn.offsetWidth; // Trigger reflow
    openCartBtn.classList.add('cart-bump');
    setTimeout(() => openCartBtn.classList.remove('cart-bump'), 450);
  }

  // Open cart drawer
  openCartDrawer();

  // Show in-drawer added alert banner
  const banner = document.getElementById('cart-added-banner');
  const bannerText = document.getElementById('cart-added-banner-text');
  if (banner && bannerText) {
    const isMate = product.category === 'mates' || (product.specs && product.specs.virola);
    if (isMate) {
      bannerText.innerHTML = `<span>¡<b>${product.name}</b> agregado!</span> <button type="button" class="btn-banner-personalize" onclick="goToPersonalizarMate('${productId}')"><i class="fas fa-magic"></i> Personalizar virola 👉</button>`;
    } else {
      bannerText.innerHTML = `<span>¡<b>${product.name}</b> agregado al carrito!</span>`;
    }
    banner.classList.add('active');
    clearTimeout(addedBannerTimeout);
    addedBannerTimeout = setTimeout(() => {
      banner.classList.remove('active');
    }, 4500);
  }

  // Scroll to recently added item in cart
  setTimeout(() => {
    const itemEl = document.getElementById(`cart-item-${productId}`);
    if (itemEl) {
      itemEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, 150);

  // Clear highlight after 2.5 seconds
  setTimeout(() => {
    lastAddedProductId = null;
    const itemEl = document.getElementById(`cart-item-${productId}`);
    if (itemEl) itemEl.classList.remove('recently-added');
  }, 2500);
}

function updateCartQuantity(productId, delta) {
  const item = state.cart.find(i => i.id === productId);
  if (!item) return;

  item.quantity += delta;
  if (item.quantity <= 0) {
    removeFromCart(productId);
    return;
  }

  saveCart();
  updateCartUI();
}

function removeFromCart(productId) {
  const item = state.cart.find(i => i.id === productId);
  const name = item ? item.name : 'Producto';
  state.cart = state.cart.filter(i => i.id !== productId);
  saveCart();
  updateCartUI();
  showToast(`"${name}" eliminado del carrito`, 'fa-trash-alt');
}


function clearCart() {
  if (state.cart.length === 0) return;
  state.cart = [];
  checkoutUpsellSeen = false;
  saveCart();
  updateCartUI();
  showToast('Vaciaste el carrito de compras', 'fa-info-circle');
}

function confirmClearCart() {
  if (state.cart.length === 0) return;
  if (confirm("¿Estás seguro de que deseas vaciar el carrito?")) {
    clearCart();
  }
}

function saveCart() {
  localStorage.setItem('mates_rio_cart', JSON.stringify(state.cart));
}

function getBaseProductIdForCart(itemOrId) {
  const raw = typeof itemOrId === 'string'
    ? itemOrId
    : String((itemOrId && (itemOrId.productId || itemOrId.id)) || '');
  return raw.replace(/_custom_\d+$/, '').replace(/__[a-z0-9_-]+$/i, '');
}

function getCatalogProductForCartItem(itemOrId) {
  if (typeof PRODUCTS_DATA === 'undefined' || !Array.isArray(PRODUCTS_DATA)) return null;
  const baseId = getBaseProductIdForCart(itemOrId);
  return PRODUCTS_DATA.find(p => p.id === baseId || (itemOrId && typeof itemOrId === 'object' && p.id === itemOrId.id)) || null;
}

function isProductEngravableForCart(prodOrItem) {
  const prod = (prodOrItem && Array.isArray(prodOrItem.colors)) ? prodOrItem : (getCatalogProductForCartItem(prodOrItem) || prodOrItem);
  if (!prod) return false;
  const id = String(prod.id || '').toLowerCase();
  const cat = String(prod.category || '').toLowerCase();
  const catName = String(prod.categoryName || '').toLowerCase();
  const sub = String(prod.subcategory || '').toLowerCase().trim();
  const name = String(prod.name || '').toLowerCase();

  // Reglas exactas de personaliza-tu-mate.html: mates no grabables
  if (sub === 'especiales' || id.startsWith('mate-esp-')) return false;
  if (sub === 'con base' || id === 'mate-criollo' || id === 'mate-coco' || id === 'mate-galleta') return false;
  if (id === 'mate-ranchero' || name.includes('ranchero')) return false;

  if (cat === 'mates' || catName === 'mates' || id.startsWith('mate-')) return true;
  if (cat === 'termos' || catName === 'termos' || id.startsWith('termo-')) return true;
  if (id.includes('caja') || name.includes('caja')) return true;
  if (prod.specs && prod.specs.virola) return true;
  return false;
}

function formatCartColorBreakdown(breakdown) {
  if (!breakdown || typeof breakdown !== 'object') return '';
  return Object.entries(breakdown)
    .filter(([, q]) => Number(q) > 0)
    .map(([c, q]) => `${c} ×${q}`)
    .join(', ');
}

function getCartItemCustomBatches(item) {
  if (!item) return [];
  if (Array.isArray(item.customizations) && item.customizations.length > 0) {
    return item.customizations;
  }
  if (item.customization && typeof item.customization === 'object') {
    const fallbackColor = item.customization.color || item.selectedColor || 'Estándar';
    return [{
      id: item.customization.id || 'legacy_custom',
      color: fallbackColor,
      quantity: Math.max(1, Number(item.customization.quantity) || Number(item.quantity) || 1),
      ...item.customization
    }];
  }
  return [];
}

function getColorBreakdownForItem(item, catalogProd) {
  const colors = Array.isArray(catalogProd?.colors) ? catalogProd.colors.filter(Boolean) : [];
  if (colors.length === 0) return null;
  const clean = {};
  if (item.colorBreakdown && typeof item.colorBreakdown === 'object') {
    Object.entries(item.colorBreakdown).forEach(([c, q]) => {
      const n = Number(q) || 0;
      if (n > 0) clean[c] = n;
    });
  }
  if (Object.keys(clean).length === 0) {
    const defColor = (item.selectedColor && colors.includes(item.selectedColor))
      ? item.selectedColor
      : (item.selectedColor || colors[0]);
    clean[defColor] = Math.max(1, Number(item.quantity) || 1);
  }
  return clean;
}

function syncItemCustomBatchesLimits(item, catalogProd) {
  const batches = getCartItemCustomBatches(item);
  if (batches.length === 0) {
    item.customizations = [];
    item.customization = null;
    return;
  }
  const breakdown = getColorBreakdownForItem(item, catalogProd);
  const usedByColor = {};
  const synced = [];
  batches.forEach((b, idx) => {
    const colorKey = breakdown
      ? (b.color && breakdown[b.color] ? b.color : Object.keys(breakdown)[0])
      : 'Estándar';
    const maxForColor = breakdown ? (Number(breakdown[colorKey]) || 0) : (Number(item.quantity) || 0);
    const alreadyUsed = usedByColor[colorKey] || 0;
    const avail = Math.max(0, maxForColor - alreadyUsed);
    const keepQty = Math.min(avail, Math.max(1, Number(b.quantity) || 1));
    if (keepQty > 0) {
      usedByColor[colorKey] = alreadyUsed + keepQty;
      synced.push({
        ...b,
        id: b.id || `cust_${Date.now()}_${idx}`,
        color: colorKey,
        quantity: keepQty
      });
    }
  });
  item.customizations = synced;
  item.customization = synced[0] || null;
}

function normalizeRetailCart() {
  if (!Array.isArray(state.cart) || state.cart.length === 0) return;
  const merged = [];
  const byProdId = new Map();

  state.cart.forEach(rawItem => {
    if (!rawItem || (Number(rawItem.quantity) || 0) <= 0) return;
    const baseId = getBaseProductIdForCart(rawItem);
    const prod = getCatalogProductForCartItem(rawItem);
    const colors = Array.isArray(prod?.colors) ? prod.colors.filter(Boolean) : [];
    const cleanName = prod ? prod.name : String(rawItem.name || '').replace(/\s*\([^)]+\)\s*$/, '').trim() || rawItem.name;

    const itemCopy = {
      ...rawItem,
      productId: prod ? prod.id : (rawItem.productId || baseId),
      name: cleanName,
      categoryName: (prod && prod.categoryName) || rawItem.categoryName || 'Colección',
      quantity: Math.max(1, Number(rawItem.quantity) || 1)
    };

    if (colors.length > 0) {
      itemCopy.id = prod.id;
      itemCopy.colorBreakdown = getColorBreakdownForItem(rawItem, prod);
      itemCopy.quantity = Object.values(itemCopy.colorBreakdown).reduce((s, v) => s + (Number(v) || 0), 0);
      const firstActiveColor = Object.keys(itemCopy.colorBreakdown)[0];
      itemCopy.selectedColor = firstActiveColor || colors[0];
      if ((!itemCopy.image || !itemCopy.image.trim()) && typeof window.getProductImageForColor === 'function') {
        const res = window.getProductImageForColor(prod, itemCopy.selectedColor);
        if (res && res.src) itemCopy.image = res.src;
      }
    }

    const incomingBatches = getCartItemCustomBatches(rawItem).map((b, idx) => ({
      ...b,
      id: b.id || `cust_${Date.now()}_${idx}`,
      color: colors.length > 0 ? (b.color || itemCopy.selectedColor || colors[0]) : 'Estándar',
      quantity: Math.max(1, Number(b.quantity) || Number(rawItem.quantity) || 1)
    }));

    const mergeKey = prod ? prod.id : itemCopy.id;
    if (byProdId.has(mergeKey)) {
      const target = byProdId.get(mergeKey);
      if (colors.length > 0) {
        target.colorBreakdown = target.colorBreakdown || {};
        Object.entries(itemCopy.colorBreakdown).forEach(([c, q]) => {
          target.colorBreakdown[c] = (Number(target.colorBreakdown[c]) || 0) + (Number(q) || 0);
        });
        target.quantity = Object.values(target.colorBreakdown).reduce((s, v) => s + (Number(v) || 0), 0);
      } else {
        target.quantity += itemCopy.quantity;
      }
      target.customizations = [...getCartItemCustomBatches(target), ...incomingBatches];
      syncItemCustomBatchesLimits(target, prod);
    } else {
      itemCopy.customizations = incomingBatches;
      syncItemCustomBatchesLimits(itemCopy, prod);
      byProdId.set(mergeKey, itemCopy);
      merged.push(itemCopy);
    }
  });

  state.cart = merged;
}

window.updateCartItemColorQty = function (itemId, colorName, delta) {
  normalizeRetailCart();
  const idx = state.cart.findIndex(i => i.id === itemId || getBaseProductIdForCart(i) === itemId);
  if (idx === -1) return;
  const item = state.cart[idx];
  const prod = getCatalogProductForCartItem(item);
  const breakdown = getColorBreakdownForItem(item, prod) || {};
  const nextQty = (Number(breakdown[colorName]) || 0) + delta;

  if (nextQty <= 0) {
    delete breakdown[colorName];
  } else {
    breakdown[colorName] = nextQty;
  }

  const totalQty = Object.values(breakdown).reduce((s, q) => s + (Number(q) || 0), 0);
  if (totalQty <= 0) {
    state.cart.splice(idx, 1);
  } else {
    item.colorBreakdown = breakdown;
    item.quantity = totalQty;
    if (delta > 0 && prod && typeof window.getProductImageForColor === 'function') {
      const imgRes = window.getProductImageForColor(prod, colorName);
      if (imgRes && imgRes.src) item.image = imgRes.src;
      item.selectedColor = colorName;
    } else if (!breakdown[item.selectedColor]) {
      const firstC = Object.keys(breakdown)[0];
      item.selectedColor = firstC || null;
      if (firstC && prod && typeof window.getProductImageForColor === 'function') {
        const imgRes = window.getProductImageForColor(prod, firstC);
        if (imgRes && imgRes.src) item.image = imgRes.src;
      }
    }
    syncItemCustomBatchesLimits(item, prod);
  }

  saveCart();
  updateCartUI();
};

window.previewCartItemColor = function (itemId, colorName) {
  const item = state.cart.find(i => i.id === itemId || getBaseProductIdForCart(i) === itemId);
  if (!item) return;
  const prod = getCatalogProductForCartItem(item);
  if (prod && typeof window.getProductImageForColor === 'function') {
    const imgRes = window.getProductImageForColor(prod, colorName);
    if (imgRes && imgRes.src) {
      item.image = imgRes.src;
      item.selectedColor = colorName;
      saveCart();
      updateCartUI();
    }
  }
};

window.removeRetailCustomization = function (itemId, customId) {
  const item = state.cart.find(i => i.id === itemId || getBaseProductIdForCart(i) === itemId);
  if (!item) return;
  const batches = getCartItemCustomBatches(item).filter(b => b.id !== customId);
  item.customizations = batches;
  item.customization = batches[0] || null;
  saveCart();
  updateCartUI();
  showToast('Personalización quitada del ítem', 'fa-check');
};

// Estado de la hoja de personalización dentro del carrito minorista
const retailCustomPickerState = {
  itemId: null,
  color: null,
  qty: 1,
  editCustomId: null
};

function getAvailableUnitsForCustom(item, catalogProd, editCustomId) {
  const breakdown = getColorBreakdownForItem(item, catalogProd);
  const batches = getCartItemCustomBatches(item).filter(b => !editCustomId || b.id !== editCustomId);
  const used = {};
  batches.forEach(b => {
    const k = breakdown ? (b.color || Object.keys(breakdown)[0]) : 'Estándar';
    used[k] = (used[k] || 0) + (Number(b.quantity) || 1);
  });

  if (breakdown) {
    return Object.entries(breakdown).map(([color, totalQty]) => {
      const usedQty = used[color] || 0;
      return {
        color,
        total: Number(totalQty) || 0,
        used: usedQty,
        available: Math.max(0, (Number(totalQty) || 0) - usedQty)
      };
    });
  }
  const totalQty = Number(item.quantity) || 1;
  const usedQty = used['Estándar'] || 0;
  return [{
    color: 'Estándar',
    total: totalQty,
    used: usedQty,
    available: Math.max(0, totalQty - usedQty)
  }];
}

function ensureRetailCustomSheet() {
  const drawer = document.getElementById('cart-drawer');
  if (!drawer) return null;
  let sheet = document.getElementById('retail-custom-sheet');
  if (!sheet) {
    sheet = document.createElement('div');
    sheet.id = 'retail-custom-sheet';
    sheet.className = 'mr-custom-sheet';
    sheet.setAttribute('aria-label', 'Configurar personalización');
    drawer.appendChild(sheet);
  }
  return sheet;
}

function renderRetailCustomSheet() {
  const sheet = ensureRetailCustomSheet();
  if (!sheet) return;

  const engravableItems = state.cart.filter(i => isProductEngravableForCart(i));
  if (engravableItems.length === 0) {
    closeRetailCustomPicker();
    return;
  }

  let selectedItem = engravableItems.find(i => i.id === retailCustomPickerState.itemId) || engravableItems[0];
  retailCustomPickerState.itemId = selectedItem.id;

  const prod = getCatalogProductForCartItem(selectedItem);
  const colorSlots = getAvailableUnitsForCustom(selectedItem, prod, retailCustomPickerState.editCustomId);

  let selectedSlot = colorSlots.find(s => s.color === retailCustomPickerState.color && s.available > 0)
    || colorSlots.find(s => s.available > 0)
    || colorSlots[0];
  retailCustomPickerState.color = selectedSlot ? selectedSlot.color : 'Estándar';

  const maxAvail = selectedSlot ? selectedSlot.available : 0;
  if (maxAvail <= 0) {
    retailCustomPickerState.qty = 0;
  } else {
    retailCustomPickerState.qty = Math.max(1, Math.min(maxAvail, Number(retailCustomPickerState.qty) || 1));
  }

  const prodsHtml = engravableItems.map(item => {
    const p = getCatalogProductForCartItem(item);
    const slots = getAvailableUnitsForCustom(item, p, retailCustomPickerState.editCustomId);
    const availSum = slots.reduce((s, x) => s + x.available, 0);
    const isSel = item.id === selectedItem.id;
    return `
      <button type="button" class="mr-sheet-prod-opt ${isSel ? 'is-selected' : ''}" onclick="selectRetailCustomItem('${escapeHtml(item.id)}')">
        ${item.image ? `<img src="${item.image}" alt="${escapeHtml(item.name)}" class="mr-sheet-prod-thumb" />` : `<div class="mr-sheet-prod-thumb" style="display:flex;align-items:center;justify-content:center;color:#a1a1aa;"><i class="far fa-image"></i></div>`}
        <div class="mr-sheet-prod-meta">
          <div class="mr-sheet-prod-name">${escapeHtml(item.name)}</div>
          <div class="mr-sheet-prod-sub">${item.quantity} u. en carrito · ${availSum > 0 ? `${availSum} sin grabar` : 'Todas grabadas'}</div>
        </div>
      </button>
    `;
  }).join('');

  const colorsHtml = colorSlots.map(slot => {
    const isSel = slot.color === retailCustomPickerState.color;
    const isStandard = slot.color === 'Estándar';
    const sw = !isStandard && typeof window.getProductColorSwatch === 'function'
      ? window.getProductColorSwatch(slot.color)
      : { bg: '#71717a', border: '#52525b' };
    return `
      <button type="button" class="mr-sheet-color-opt ${isSel ? 'is-selected' : ''}" ${slot.available <= 0 ? 'disabled' : ''} onclick="selectRetailCustomColor('${escapeHtml(slot.color)}')">
        ${!isStandard ? `<span class="mr-sheet-color-dot" style="background:${sw.bg};border-color:${sw.border};"></span>` : ''}
        <span>${escapeHtml(slot.color)}</span>
        <span class="mr-sheet-color-avail">(${slot.available > 0 ? `${slot.available} disp.` : 'completo'})</span>
      </button>
    `;
  }).join('');

  sheet.innerHTML = `
    <div class="mr-custom-sheet-head">
      <button type="button" class="mr-custom-sheet-back" onclick="closeRetailCustomPicker()" aria-label="Volver al carrito">
        <i class="fas fa-arrow-left"></i>
      </button>
      <div>
        <h4 class="mr-custom-sheet-title">Personalizar producto</h4>
        <div class="mr-custom-sheet-sub">Elegí qué producto, color y cuántas unidades grabar</div>
      </div>
    </div>

    <div class="mr-custom-sheet-body">
      <div class="mr-sheet-step">
        <div class="mr-sheet-step-label"><span class="mr-sheet-step-num">1</span> Elegí el producto</div>
        <div class="mr-sheet-prod-list">${prodsHtml}</div>
      </div>

      <div class="mr-sheet-step">
        <div class="mr-sheet-step-label"><span class="mr-sheet-step-num">2</span> Elegí el color a personalizar</div>
        <div class="mr-sheet-color-grid">${colorsHtml}</div>
      </div>

      <div class="mr-sheet-step">
        <div class="mr-sheet-step-label"><span class="mr-sheet-step-num">3</span> ¿Cuántas unidades querés grabar?</div>
        ${maxAvail > 0 ? `
          <div class="mr-sheet-qty-box">
            <div class="mr-sheet-qty-info">
              Personalizando <strong>${retailCustomPickerState.qty}</strong> de <strong>${maxAvail}</strong> ${maxAvail === 1 ? 'unidad disponible' : 'unidades disponibles'}
              ${retailCustomPickerState.color !== 'Estándar' ? `en <strong>${escapeHtml(retailCustomPickerState.color)}</strong>` : ''}.
            </div>
            <div class="mr-sheet-qty-controls">
              <div class="qty-stepper">
                <button type="button" class="qty-btn" onclick="stepRetailCustomQty(-1)" aria-label="Menos">−</button>
                <span class="qty-value">${retailCustomPickerState.qty}</span>
                <button type="button" class="qty-btn" onclick="stepRetailCustomQty(1)" aria-label="Más">+</button>
              </div>
              ${maxAvail > 1 && retailCustomPickerState.qty < maxAvail ? `<button type="button" class="mr-sheet-all-btn" onclick="setRetailCustomQtyAll(${maxAvail})">Todas (${maxAvail})</button>` : ''}
            </div>
          </div>
        ` : `
          <div class="mr-sheet-qty-info">Todas las unidades de este color ya están personalizadas. Podés editar o quitar un grabado desde el carrito, o sumar más unidades.</div>
        `}
      </div>
    </div>

    <div class="mr-custom-sheet-foot">
      ${maxAvail > 0 ? `
        <div class="mr-sheet-summary-line">
          <strong>${retailCustomPickerState.qty}× ${escapeHtml(selectedItem.name)}</strong>${retailCustomPickerState.color !== 'Estándar' ? ` (${escapeHtml(retailCustomPickerState.color)})` : ''}
        </div>
      ` : ''}
      <button type="button" class="mr-btn-primary" ${maxAvail <= 0 ? 'disabled' : ''} onclick="confirmRetailCustomPicker()">
        <i class="fas fa-pen-nib"></i> Ir al taller y diseñar grabado
      </button>
    </div>
  `;
}

window.openRetailCustomPicker = function (preselectedItemId = null, editCustomId = null) {
  normalizeRetailCart();
  const engravable = state.cart.filter(i => isProductEngravableForCart(i));
  if (engravable.length === 0) {
    showToast('No hay productos personalizables en tu carrito.', 'fa-info-circle');
    return;
  }
  const target = (preselectedItemId && engravable.find(i => i.id === preselectedItemId || getBaseProductIdForCart(i) === preselectedItemId)) || engravable[0];
  retailCustomPickerState.itemId = target.id;
  retailCustomPickerState.editCustomId = editCustomId || null;

  if (editCustomId) {
    const existingBatch = getCartItemCustomBatches(target).find(b => b.id === editCustomId);
    if (existingBatch) {
      retailCustomPickerState.color = existingBatch.color || 'Estándar';
      retailCustomPickerState.qty = Number(existingBatch.quantity) || 1;
    }
  } else {
    const prod = getCatalogProductForCartItem(target);
    const slots = getAvailableUnitsForCustom(target, prod, null);
    const firstAvail = slots.find(s => s.available > 0) || slots[0];
    retailCustomPickerState.color = firstAvail ? firstAvail.color : 'Estándar';
    retailCustomPickerState.qty = firstAvail && firstAvail.available > 0 ? 1 : 0;
  }

  const sheet = ensureRetailCustomSheet();
  renderRetailCustomSheet();
  if (sheet) sheet.classList.add('active');
};

window.closeRetailCustomPicker = function () {
  const sheet = document.getElementById('retail-custom-sheet');
  if (sheet) sheet.classList.remove('active');
  retailCustomPickerState.editCustomId = null;
};

window.selectRetailCustomItem = function (itemId) {
  retailCustomPickerState.itemId = itemId;
  retailCustomPickerState.editCustomId = null;
  retailCustomPickerState.color = null;
  retailCustomPickerState.qty = 1;
  renderRetailCustomSheet();
};

window.selectRetailCustomColor = function (colorName) {
  retailCustomPickerState.color = colorName;
  retailCustomPickerState.qty = 1;
  renderRetailCustomSheet();
};

window.stepRetailCustomQty = function (delta) {
  retailCustomPickerState.qty = (Number(retailCustomPickerState.qty) || 1) + delta;
  renderRetailCustomSheet();
};

window.setRetailCustomQtyAll = function (maxAvail) {
  retailCustomPickerState.qty = maxAvail;
  renderRetailCustomSheet();
};

window.confirmRetailCustomPicker = function () {
  const item = state.cart.find(i => i.id === retailCustomPickerState.itemId);
  if (!item || retailCustomPickerState.qty <= 0) return;
  const baseId = getBaseProductIdForCart(item);
  const payload = {
    mode: 'retail',
    cartItemId: item.id,
    productId: baseId,
    productName: item.name,
    color: retailCustomPickerState.color || 'Estándar',
    quantity: retailCustomPickerState.qty,
    editCustomId: retailCustomPickerState.editCustomId || null,
    returnUrl: window.location.pathname.split('/').pop() || 'catalogo.html',
    ts: Date.now()
  };
  try {
    localStorage.setItem('mates_rio_pending_cart_custom', JSON.stringify(payload));
  } catch (e) { }
  closeRetailCustomPicker();
  closeCartDrawer();
  const params = new URLSearchParams({
    mate: baseId,
    color: payload.color,
    qty: String(payload.quantity),
    mode: 'retail'
  });
  window.location.href = `personaliza-tu-mate.html?${params.toString()}`;
};

function updateCartUI() {
  normalizeRetailCart();
  const badge = document.getElementById('cart-badge');
  const countTitle = document.getElementById('cart-count-title');
  const itemsContainer = document.getElementById('cart-items-container');
  const subtotalEl = document.getElementById('cart-subtotal');
  const shippingEl = document.getElementById('cart-shipping-amount');
  const totalEl = document.getElementById('cart-total');
  const transferEl = document.getElementById('cart-transfer-total');
  const footerEl = document.getElementById('cart-footer');
  const meterStrip = document.getElementById('free-shipping-strip');
  const meterText = document.getElementById('free-shipping-text');
  const meterBar = document.getElementById('free-shipping-bar');

  // Total items count
  const totalCount = state.cart.reduce((sum, item) => sum + item.quantity, 0);
  if (badge) badge.textContent = totalCount;
  const floatingCount = document.getElementById('floating-cart-badge') || document.getElementById('floating-cart-count');
  if (floatingCount) floatingCount.textContent = totalCount;
  if (countTitle) countTitle.textContent = `${totalCount} ${totalCount === 1 ? 'producto' : 'productos'}`;

  // Subtotal & transfer calculation
  const subtotal = state.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const transferTotal = Math.round(subtotal * 0.9);
  if (subtotalEl) subtotalEl.textContent = formatARS(subtotal);
  if (totalEl) totalEl.textContent = formatARS(subtotal);
  if (transferEl) transferEl.textContent = formatARS(transferTotal);

  const hasItems = state.cart.length > 0;
  if (footerEl) footerEl.hidden = !hasItems;
  if (meterStrip) meterStrip.hidden = !hasItems;

  // Free shipping progress strip
  const isFreeShipping = subtotal >= CONFIG.freeShippingThreshold;
  if (meterText && meterBar) {
    if (meterStrip) {
      meterStrip.classList.toggle('is-complete', hasItems && isFreeShipping);
    }
    if (!hasItems) {
      meterText.innerHTML = `<span><i class="fas fa-truck-fast"></i> Envío gratis superando <b>${formatARS(CONFIG.freeShippingThreshold)}</b></span>`;
      meterBar.style.width = '0%';
    } else if (isFreeShipping) {
      meterText.innerHTML = `<span><i class="fas fa-circle-check"></i> ¡Tenés <b>envío gratis</b> a todo el país!</span><span>100%</span>`;
      meterBar.style.width = '100%';
    } else {
      const remaining = CONFIG.freeShippingThreshold - subtotal;
      const pct = Math.min(99, Math.max(8, Math.round((subtotal / CONFIG.freeShippingThreshold) * 100)));
      meterText.innerHTML = `<span><i class="fas fa-truck-fast"></i> Te faltan <b>${formatARS(remaining)}</b> para envío gratis</span><span>${pct}%</span>`;
      meterBar.style.width = `${pct}%`;
    }
  }

  // Shipping preview (if present on legacy views)
  if (shippingEl) {
    if (subtotal === 0) {
      shippingEl.textContent = 'A calcular';
      shippingEl.style.color = 'inherit';
    } else if (isFreeShipping) {
      shippingEl.innerHTML = `<b style="color: #16a34a;"><i class="fas fa-check"></i> Gratis</b>`;
      shippingEl.style.color = '#16a34a';
    } else {
      shippingEl.innerHTML = `<span style="font-size: 0.82rem; color: var(--text-secondary);">Según tu zona</span>`;
      shippingEl.style.color = 'inherit';
    }
  }

  // Render items
  if (!itemsContainer) return;

  if (!hasItems) {
    closeRetailCustomPicker();
    itemsContainer.innerHTML = `
      <div class="cart-empty-message">
        <div class="empty-cart-icon-circle">
          <i class="fas fa-shopping-bag"></i>
        </div>
        <h4 class="empty-cart-title">Tu carrito está vacío</h4>
        <p class="empty-cart-subtitle">Elegí tus mates, termos, bombillas o combos favoritos. 10% OFF abonando por transferencia.</p>
        <button type="button" class="cart-empty-cta" onclick="closeCartDrawer(); if (document.getElementById('catalogo')) { document.getElementById('catalogo').scrollIntoView({behavior: 'smooth'}); } else { window.location.href = 'catalogo.html'; }">
          Explorar catálogo <i class="fas fa-arrow-right"></i>
        </button>
      </div>
    `;
    return;
  }

  // Barra superior rápida si hay productos personalizables sin grabar
  let totalUnengraved = 0;
  let engravableCount = 0;
  state.cart.forEach(item => {
    if (isProductEngravableForCart(item)) {
      engravableCount++;
      const prod = getCatalogProductForCartItem(item);
      const slots = getAvailableUnitsForCustom(item, prod, null);
      totalUnengraved += slots.reduce((s, x) => s + x.available, 0);
    }
  });

  const topPersonalizeBarHtml = (engravableCount > 0 && totalUnengraved > 0) ? `
    <button type="button" class="mr-cart-personalize-bar" onclick="openRetailCustomPicker()">
      <span class="mr-cart-personalize-bar-left">
        <span class="mr-cart-personalize-bar-icon"><i class="fas fa-pen-nib"></i></span>
        <span class="mr-cart-personalize-bar-text">
          <span class="mr-cart-personalize-bar-title">Personalizar productos del carrito</span>
          <span class="mr-cart-personalize-bar-sub">Elegí producto, color y cantidad (${totalUnengraved} ${totalUnengraved === 1 ? 'unidad sin grabar' : 'unidades sin grabar'})</span>
        </span>
      </span>
      <span class="mr-cart-personalize-bar-cta">Elegir</span>
    </button>
  ` : '';

  itemsContainer.innerHTML = topPersonalizeBarHtml + state.cart.map(item => {
    const isRecentlyAdded = lastAddedProductId === item.id;
    const unitPrice = item.price;
    const itemTotal = item.price * item.quantity;
    const safeId = escapeHtml(item.id);
    const safeDisplayName = escapeHtml(item.name || '');

    const baseModelId = getBaseProductIdForCart(item);
    const catalogProd = getCatalogProductForCartItem(item);
    const allColors = Array.isArray(catalogProd?.colors) ? catalogProd.colors.filter(Boolean) : [];
    const breakdown = allColors.length > 0 ? getColorBreakdownForItem(item, catalogProd) : null;

    const categoryLabel = (catalogProd && catalogProd.categoryName)
      || (item.categoryName && item.categoryName !== 'ACCESORIOS' ? item.categoryName : (item.categoryName || 'Colección'));

    const isCustomizable = isProductEngravableForCart(item);
    const batches = getCartItemCustomBatches(item);
    const slots = isCustomizable ? getAvailableUnitsForCustom(item, catalogProd, null) : [];
    const unengravedCount = slots.reduce((s, x) => s + x.available, 0);

    // Bloque interactivo de pelotitas de colores + cantidades
    let colorMatrixHtml = '';
    if (allColors.length > 0 && breakdown) {
      const dotsHtml = allColors.map(colorName => {
        const qty = Number(breakdown[colorName]) || 0;
        const sw = typeof window.getProductColorSwatch === 'function'
          ? window.getProductColorSwatch(colorName)
          : { bg: '#71717a', border: '#52525b' };
        const safeColor = escapeHtml(colorName);
        const onClickAction = qty > 0
          ? `previewCartItemColor('${safeId}', '${safeColor}')`
          : `updateCartItemColorQty('${safeId}', '${safeColor}', 1)`;
        return `
          <button type="button"
            class="mr-color-dot-btn ${qty > 0 ? 'is-active' : 'is-zero'}"
            style="background:${sw.bg};border-color:${sw.border};"
            onclick="${onClickAction}"
            title="${qty > 0 ? `${safeColor}: ${qty} u. (tocá para ver foto)` : `Sumar 1 en color ${safeColor}`}"
            aria-label="${qty > 0 ? `${safeColor}: ${qty} unidades` : `Agregar color ${safeColor}`}">
            ${qty > 0 ? `<span class="mr-color-dot-count">${qty}</span>` : ''}
          </button>
        `;
      }).join('');

      const activeRowsHtml = Object.entries(breakdown)
        .filter(([, q]) => Number(q) > 0)
        .map(([colorName, q]) => {
          const sw = typeof window.getProductColorSwatch === 'function'
            ? window.getProductColorSwatch(colorName)
            : { bg: '#71717a', border: '#52525b' };
          const safeColor = escapeHtml(colorName);
          return `
            <div class="mr-color-qty-row">
              <button type="button" class="mr-color-qty-name" onclick="previewCartItemColor('${safeId}', '${safeColor}')" title="Ver foto en color ${safeColor}">
                <span class="mr-cart-color-dot" style="background:${sw.bg};border-color:${sw.border};"></span>
                <span>${safeColor}</span>
              </button>
              <div class="mr-color-mini-stepper" aria-label="Cantidad en ${safeColor}">
                <button type="button" onclick="updateCartItemColorQty('${safeId}', '${safeColor}', -1)" aria-label="Restar ${safeColor}">−</button>
                <span>${q}</span>
                <button type="button" onclick="updateCartItemColorQty('${safeId}', '${safeColor}', 1)" aria-label="Sumar ${safeColor}">+</button>
              </div>
            </div>
          `;
        }).join('');

      colorMatrixHtml = `
        <div class="mr-color-matrix">
          <div class="mr-color-matrix-head">
            <span class="mr-color-matrix-label">Colores</span>
            <span class="mr-color-matrix-hint">Tocá un color para sumar</span>
          </div>
          <div class="mr-color-dots-bar">${dotsHtml}</div>
          <div class="mr-color-qty-rows">${activeRowsHtml}</div>
        </div>
      `;
    }

    // Lotes personalizados aplicados en este producto
    let customBatchesHtml = '';
    if (batches.length > 0) {
      customBatchesHtml = `
        <div class="mr-custom-batches">
          ${batches.map(b => {
            const safeBatchId = escapeHtml(b.id);
            const showColorDot = b.color && b.color !== 'Estándar';
            const sw = showColorDot && typeof window.getProductColorSwatch === 'function'
              ? window.getProductColorSwatch(b.color)
              : { bg: '#71717a', border: '#52525b' };
            const descText = b.activeTemplateName
              ? `Plantilla: ${b.activeTemplateName}${b.text ? ` · "${b.text}"` : ''}`
              : (b.summary || b.text || 'Diseño personalizado CNC');
            return `
              <div class="mr-custom-batch-card">
                <div class="mr-custom-batch-head">
                  <span class="mr-custom-batch-title">
                    <i class="fas fa-wand-magic-sparkles"></i>
                    <span>${b.quantity} u.</span>
                    ${showColorDot ? `<span class="mr-cart-color-dot" style="background:${sw.bg};border-color:${sw.border};"></span><span>${escapeHtml(b.color)}</span>` : '<span>Personalizado</span>'}
                  </span>
                  <span class="mr-custom-batch-actions">
                    <button type="button" class="mr-custom-batch-btn" onclick="openRetailCustomPicker('${safeId}', '${safeBatchId}')" title="Cambiar color, cantidad o diseño">Editar</button>
                    <button type="button" class="mr-custom-batch-btn is-delete" onclick="removeRetailCustomization('${safeId}', '${safeBatchId}')" title="Quitar grabado">×</button>
                  </span>
                </div>
                <div class="mr-custom-batch-desc">${escapeHtml(descText)}</div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    }

    // Botón de personalizar (si quedan unidades sin grabar)
    let customCtaHtml = '';
    if (isCustomizable && unengravedCount > 0) {
      const btnText = batches.length > 0
        ? `Personalizar más (${unengravedCount} sin grabar)`
        : 'Personalizar grabado';
      customCtaHtml = `
        <div class="cart-item-custom-cta">
          <button type="button" class="btn-cart-customize" onclick="openRetailCustomPicker('${safeId}')" title="Elegí color y cantidad para personalizar">
            <span class="btn-cart-customize-label"><i class="fas fa-pen-nib"></i> ${btnText}</span>
            <span class="badge-mini-gold">Bonificado</span>
          </button>
        </div>
      `;
    }

    return `
      <div class="cart-item ${isRecentlyAdded ? 'recently-added' : ''}" id="cart-item-${safeId}">
        <div class="cart-item-img-wrap" onclick="openQuickView('${escapeHtml(baseModelId)}'); closeCartDrawer();" title="Ver detalle de ${safeDisplayName}">
          ${item.image ? `<img src="${item.image}" alt="${safeDisplayName}" class="cart-item-img" />` : `<div class="cart-item-no-img" title="No tiene imagen"><i class="far fa-image"></i></div>`}
        </div>

        <div class="cart-item-info">
          <div class="cart-item-header-row">
            <span class="cart-item-category">${escapeHtml(categoryLabel)}</span>
            <button type="button" class="cart-item-remove-btn" onclick="removeFromCart('${safeId}')" title="Quitar ${safeDisplayName}" aria-label="Quitar producto">
              <i class="far fa-trash-alt"></i>
            </button>
          </div>

          <h5 class="cart-item-title" onclick="openQuickView('${escapeHtml(baseModelId)}'); closeCartDrawer();" title="${safeDisplayName}">${safeDisplayName}</h5>

          ${colorMatrixHtml}
          ${customBatchesHtml}
          ${customCtaHtml}

          <div class="cart-item-bottom-row">
            <div class="cart-item-price-group">
              <span class="cart-item-total-price">${formatARS(itemTotal)}</span>
              ${item.quantity > 1 ? `<span class="cart-item-unit-price">${item.quantity} u. · ${formatARS(unitPrice)} c/u</span>` : ''}
            </div>

            ${!colorMatrixHtml ? `
              <div class="qty-stepper" aria-label="Cantidad">
                <button type="button" class="qty-btn" onclick="updateCartQuantity('${safeId}', -1)" aria-label="Disminuir" title="Restar">−</button>
                <span class="qty-value">${item.quantity}</span>
                <button type="button" class="qty-btn" onclick="updateCartQuantity('${safeId}', 1)" aria-label="Aumentar" title="Sumar">+</button>
              </div>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// Collapsible Drawer Tools (Cupón & Envío)

function openCartDrawer() {
  document.getElementById('cart-drawer')?.classList.add('active');
  document.getElementById('cart-drawer-overlay')?.classList.add('active');
  document.documentElement.classList.add('cart-drawer-open');
  document.body.classList.add('cart-drawer-open');
}

function closeCartDrawer() {
  closeRetailCustomPicker();
  document.getElementById('cart-drawer')?.classList.remove('active');
  document.getElementById('cart-drawer-overlay')?.classList.remove('active');
  document.documentElement.classList.remove('cart-drawer-open');
  document.body.classList.remove('cart-drawer-open');
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const sheet = document.getElementById('retail-custom-sheet');
    if (sheet && sheet.classList.contains('active')) {
      closeRetailCustomPicker();
      return;
    }
    if (document.getElementById('cart-drawer')?.classList.contains('active')) {
      closeCartDrawer();
    }
  }
});

// Auto-abrir carrito si volvemos del taller de personalización (?openCart=1)
document.addEventListener('DOMContentLoaded', () => {
  try {
    const p = new URLSearchParams(window.location.search);
    if (p.get('openCart') === '1' && document.getElementById('cart-drawer')) {
      setTimeout(() => {
        updateCartUI();
        openCartDrawer();
      }, 280);
    }
  } catch (e) { }
});

// Coupon Handling
function applyCoupon() {
  const input = document.getElementById('cart-coupon-input');
  if (!input) return;

  const code = input.value.trim().toUpperCase();
  if (!code) return;

  if (COUPONS[code]) {
    state.activeCoupon = code;
    localStorage.setItem('mates_rio_coupon', JSON.stringify(code));
    updateCartUI();
    showToast(`¡Cupón "${code}" aplicado: ${COUPONS[code].label}!`, 'fa-tag');
    input.value = '';
  } else {
    showToast('El código de cupón no es válido (Probá MATERIO10 o PROMORIO)', 'fa-times-circle');
  }
}

function removeCoupon() {
  state.activeCoupon = null;
  localStorage.removeItem('mates_rio_coupon');
  updateCartUI();
  showToast('Cupón removido');
}

// Shipping Postal Code Calculator inside Cart
function toggleCartTool(tool) {
  const collapseEl = document.getElementById(`collapse-${tool}`);
  const arrowEl = document.getElementById(`arrow-${tool}`);
  if (!collapseEl) return;
  const isCurrentlyOpen = collapseEl.classList.contains('active') || collapseEl.style.display === 'block';
  if (isCurrentlyOpen) {
    collapseEl.classList.remove('active');
    collapseEl.style.display = 'none';
    if (arrowEl) arrowEl.style.transform = 'rotate(0deg)';
  } else {
    collapseEl.classList.add('active');
    collapseEl.style.display = 'block';
    if (arrowEl) arrowEl.style.transform = 'rotate(180deg)';
  }
}

function calculateShippingCP() {
  const cpInput = document.getElementById('cart-cp-input');
  const resultEl = document.getElementById('cart-cp-result');
  if (!cpInput || !resultEl) return;

  const cp = cpInput.value.trim();
  if (!cp || cp.length < 3) {
    resultEl.innerHTML = `<span style="color: #c0392b; font-size: 0.78rem;">Ingresá un código postal válido (ej: 1425).</span>`;
    return;
  }

  resultEl.innerHTML = `
    <div style="font-size: 0.8rem; margin-top: 8px; display: flex; flex-direction: column; gap: 4px;">
      <div style="display: flex; justify-content: space-between;">
        <span>📍 Retiro en Taller (Río Ceballos, Córdoba):</span>
        <b style="color: #27ae60;">GRATIS</b>
      </div>
      <div style="display: flex; justify-content: space-between;">
        <span>📦 Correo / Logística 24-48 hs (Córdoba):</span>
        <b>${formatARS(2500)}</b>
      </div>
      <div style="display: flex; justify-content: space-between;">
        <span>🚚 Andreani Nacional (Domicilio):</span>
        <b>${formatARS(6900)}</b>
      </div>
    </div>
  `;
}

// ==========================================================================
// MODAL DE RECOMENDACIÓN / UPSELL ESTILO MCDONALD'S ANTES DE FINALIZAR COMPRA
// ==========================================================================
let checkoutUpsellSeen = false;

function triggerCheckoutUpsell(checkoutType, onConfirmCallback) {
  if (!state.cart || state.cart.length === 0) {
    showToast('Tu carrito está vacío. Agregá productos para continuar.', 'fa-exclamation-triangle');
    return;
  }

  // Si ya vio la recomendación en este pedido, continuar directo
  if (checkoutUpsellSeen) {
    if (typeof onConfirmCallback === 'function') onConfirmCallback();
    return;
  }

  const cartBaseIds = new Set(state.cart.map(item => getBaseProductIdForCart(item)));

  const availableCandidates = (typeof PRODUCTS_DATA !== 'undefined' && Array.isArray(PRODUCTS_DATA))
    ? PRODUCTS_DATA.filter(p =>
        p && p.inStock !== false &&
        (p.category === 'accesorios' || p.category === 'yerbas') &&
        !cartBaseIds.has(p.id) &&
        Boolean(p.image)
      ).slice(0, 6)
    : [];

  if (availableCandidates.length === 0) {
    checkoutUpsellSeen = true;
    if (typeof onConfirmCallback === 'function') onConfirmCallback();
    return;
  }

  openUpsellModal(availableCandidates.slice(0, 3), () => {
    checkoutUpsellSeen = true;
    if (typeof onConfirmCallback === 'function') onConfirmCallback();
  });
}

function openUpsellModal(products, onProceedCallback) {
  let modalBackdrop = document.getElementById('checkout-upsell-modal');
  if (!modalBackdrop) {
    modalBackdrop = document.createElement('div');
    modalBackdrop.id = 'checkout-upsell-modal';
    modalBackdrop.className = 'upsell-modal-backdrop';
    document.body.appendChild(modalBackdrop);
  }

  const itemsHtml = products.map(prod => `
    <div class="upsell-item-card" id="upsell-row-${prod.id}">
      <div class="upsell-item-left">
        <img src="${prod.image || 'assets/images/cat_accesorios.jpg'}" alt="${prod.name}" class="upsell-item-img" />
        <div class="upsell-item-info">
          <h4 class="upsell-item-name">${prod.name}</h4>
          <p class="upsell-item-desc">${prod.description || 'Accesorio complementario de alta calidad'}</p>
          <span class="upsell-item-price">${formatARS(prod.price)}</span>
        </div>
      </div>
      <button type="button" class="btn-upsell-add" id="btn-upsell-add-${prod.id}" onclick="handleUpsellQuickAdd('${prod.id}')">
        <i class="fas fa-plus"></i> Sumar al combo
      </button>
    </div>
  `).join('');

  modalBackdrop.innerHTML = `
    <div class="upsell-modal-card" onclick="event.stopPropagation()">
      <div class="upsell-modal-header">
        <span class="upsell-badge-pill"><i class="fas fa-sparkles"></i> RECOMENDACIÓN MATES RÍO</span>
        <h3 class="upsell-modal-title">¿Querés sumar algo más a tu combo matero?</h3>
        <p class="upsell-modal-subtitle">Aprovechá a incluir accesorios complementarios en el mismo envío antes de finalizar.</p>
      </div>

      <div class="upsell-modal-body">
        <div class="upsell-items-grid">
          ${itemsHtml}
        </div>
      </div>

      <div class="upsell-modal-footer">
        <button type="button" class="btn-upsell-continue" id="btn-upsell-continue">
          <i class="fas fa-arrow-right"></i> Continuar con la compra
        </button>
        <button type="button" class="btn-upsell-skip" id="btn-upsell-skip">
          No por ahora, continuar directo al pago
        </button>
      </div>
    </div>
  `;

  // Asignar listeners
  const continueBtn = modalBackdrop.querySelector('#btn-upsell-continue');
  const skipBtn = modalBackdrop.querySelector('#btn-upsell-skip');

  const closeAndProceed = () => {
    modalBackdrop.classList.remove('open');
    if (typeof onProceedCallback === 'function') onProceedCallback();
  };

  if (continueBtn) continueBtn.onclick = closeAndProceed;
  if (skipBtn) skipBtn.onclick = closeAndProceed;
  modalBackdrop.onclick = closeAndProceed;

  // Abrir modal con microretardo para transición CSS
  requestAnimationFrame(() => {
    modalBackdrop.classList.add('open');
  });
}

function handleUpsellQuickAdd(productId) {
  if (typeof addToCart === 'function') {
    addToCart(productId, 1);
  }

  const btn = document.getElementById(`btn-upsell-add-${productId}`);
  if (btn) {
    btn.classList.add('added');
    btn.innerHTML = '<i class="fas fa-check"></i> Agregado';
    btn.disabled = true;
  }
  showToast('¡Accesorio sumado a tu pedido!', 'fa-shopping-bag');
}

// ==========================================================================
// NOTIFICACIÓN DE PEDIDO POR WHATSAPP (COMPLETA CON DATOS, UBICACIÓN Y DISEÑO)
// ==========================================================================
function buildRetailOrderWhatsAppMessage(opts) {
  const {
    orderId = '',
    customerName = '',
    customerPhone = '',
    customerEmail = '',
    customerDni = '',
    address = '',
    shippingLabel = '',
    paymentMethod = 'Transferencia Bancaria (10% OFF)',
    items = [],
    subtotal = 0,
    discountAmount = 0,
    discountLabel = '',
    shippingCost = 0,
    isFreeShipping = false,
    total = 0
  } = opts || {};

  let msg = `🧉 *NUEVO PEDIDO WEB - MATES RÍO*\n`;
  msg += `Hola! Realicé un pedido por la web${orderId ? ` (*#${orderId}*)` : ''} y quiero terminar la gestión:\n\n`;

  msg += `👤 *DATOS DEL CLIENTE:*\n`;
  msg += `• Nombre completo: ${customerName || '-'}\n`;
  msg += `• Teléfono: ${customerPhone || '-'}\n`;
  if (customerEmail) msg += `• Email: ${customerEmail}\n`;
  if (customerDni) msg += `• DNI: ${customerDni}\n`;

  msg += `\n📍 *UBICACIÓN Y ENVÍO:*\n`;
  msg += `• Dirección / Ubicación: ${address || 'A coordinar'}\n`;
  if (shippingLabel) msg += `• Despacho elegido: ${shippingLabel}\n`;

  msg += `\n📦 *DETALLE DEL PEDIDO:*\n`;
  (items || []).forEach((item) => {
    const qty = Math.max(1, Number(item.quantity) || 1);
    const unitPrice = Number(item.price || item.unit_price) || 0;
    const colorDetail = formatCartColorBreakdown(item.colorBreakdown);
    msg += `• ${qty}x ${item.name || item.title}${colorDetail ? ` (${colorDetail})` : ''} — ${formatARS(unitPrice * qty)}${qty > 1 ? ` (${formatARS(unitPrice)} c/u)` : ''}\n`;

    const batches = getCartItemCustomBatches(item);
    batches.forEach((c) => {
      const titleType = c.productType || c.typeName || 'Grabado Personalizado';
      const colorPart = (c.color && c.color !== 'Estándar') ? ` · Color ${c.color}` : '';
      msg += `  ✨ *Personalización (${c.quantity || 1} u.${colorPart} - ${titleType}):*\n`;
      if (c.activeTemplateName) msg += `     - Plantilla: ${c.activeTemplateName}\n`;
      if (c.summary) {
        msg += `     - Detalle: ${c.summary}\n`;
      } else {
        if (c.text) msg += `     - Texto: "${c.text}"${c.fontName ? ` (${c.fontName})` : ''}\n`;
        if (c.graphicName) msg += `     - Motivo: ${c.graphicName}\n`;
      }
      if (c.uploadedFile) msg += `     - Archivo/Logo: ${c.uploadedFile}\n`;
      if (c.locationName || c.location) msg += `     - Ubicación grabado: ${c.locationName || c.location}\n`;
      if (c.notes) msg += `     - Nota: ${c.notes}\n`;
      if (c.designPreviewUrl) msg += `     - 🖼️ Ver diseño personalizado: ${c.designPreviewUrl}\n`;
    });
  });

  msg += `\n💳 *RESUMEN DE PAGO:*\n`;
  msg += `• Subtotal: ${formatARS(subtotal)}\n`;
  if (discountAmount > 0) {
    msg += `• Descuento${discountLabel ? ` (${discountLabel})` : ''}: -${formatARS(discountAmount)}\n`;
  }
  msg += `• Envío: ${isFreeShipping || shippingCost === 0 ? 'GRATIS' : formatARS(shippingCost)}\n`;
  msg += `• Medio de pago: ${paymentMethod}\n`;
  msg += `✅ *TOTAL A ABONAR: ${formatARS(total)}*\n\n`;
  msg += `Quedo atento/a para terminar la gestión, coordinar el pago y el envío. ¡Muchas gracias!`;

  return msg;
}

function buildWhatsAppOrderUrl(msg) {
  return `https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(msg)}`;
}

function ensureQuickWhatsAppModal() {
  let modal = document.getElementById('quick-wa-checkout-modal');
  if (modal) return modal;

  modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.id = 'quick-wa-checkout-modal';
  modal.innerHTML = `
    <div class="modal-box modal-box-padded" style="max-width: 500px; text-align: left;">
      <button type="button" class="modal-close-icon" onclick="closeQuickWhatsAppModal()" aria-label="Cerrar">
        <i class="fas fa-times"></i>
      </button>
      <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 10px;">
        <div style="width: 40px; height: 40px; border-radius: 10px; background: #ecfdf5; color: #16a34a; display: flex; align-items: center; justify-content: center; font-size: 1.25rem; flex-shrink: 0;">
          <i class="fab fa-whatsapp"></i>
        </div>
        <div>
          <h3 style="font-family: var(--font-heading); font-size: 1.18rem; font-weight: 800; margin: 0; color: #111111;">Terminar pedido por WhatsApp</h3>
          <p style="font-size: 0.78rem; color: #71717a; margin: 2px 0 0;">Completá tus datos para que enviemos el pedido listo con tu ubicación.</p>
        </div>
      </div>

      <form id="quick-wa-checkout-form" onsubmit="submitQuickWhatsAppOrder(event)" style="display: flex; flex-direction: column; gap: 11px; margin-top: 12px;">
        <div class="form-group" style="margin: 0;">
          <label class="form-label" style="font-weight: 700; font-size: 0.8rem;">Nombre completo *</label>
          <input type="text" id="qwa-name" required class="form-input" placeholder="Ej: Juan Pérez" />
        </div>
        <div class="form-group" style="margin: 0;">
          <label class="form-label" style="font-weight: 700; font-size: 0.8rem;">Número de teléfono / WhatsApp *</label>
          <input type="tel" id="qwa-phone" required class="form-input" placeholder="Ej: 351 555-1234" />
        </div>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
          <div class="form-group" style="margin: 0;">
            <label class="form-label" style="font-weight: 700; font-size: 0.8rem;">Provincia *</label>
            <select id="qwa-province" required class="form-input">
              <option value="Córdoba">Córdoba</option>
              <option value="Buenos Aires">Buenos Aires</option>
              <option value="CABA">CABA</option>
              <option value="Santa Fe">Santa Fe</option>
              <option value="Mendoza">Mendoza</option>
              <option value="Tucumán">Tucumán</option>
              <option value="Salta">Salta</option>
              <option value="Entre Ríos">Entre Ríos</option>
              <option value="Misiones">Misiones</option>
              <option value="Chaco">Chaco</option>
              <option value="Corrientes">Corrientes</option>
              <option value="San Juan">San Juan</option>
              <option value="San Luis">San Luis</option>
              <option value="Neuquén">Neuquén</option>
              <option value="Río Negro">Río Negro</option>
              <option value="Chubut">Chubut</option>
              <option value="La Pampa">La Pampa</option>
              <option value="Catamarca">Catamarca</option>
              <option value="La Rioja">La Rioja</option>
              <option value="Santiago del Estero">Santiago del Estero</option>
              <option value="Jujuy">Jujuy</option>
              <option value="Formosa">Formosa</option>
              <option value="Santa Cruz">Santa Cruz</option>
              <option value="Tierra del Fuego">Tierra del Fuego</option>
            </select>
          </div>
          <div class="form-group" style="margin: 0;">
            <label class="form-label" style="font-weight: 700; font-size: 0.8rem;">Ciudad / Localidad *</label>
            <input type="text" id="qwa-city" required class="form-input" placeholder="Ej: Río Ceballos" />
          </div>
        </div>
        <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 10px;">
          <div class="form-group" style="margin: 0;">
            <label class="form-label" style="font-weight: 700; font-size: 0.8rem;">Dirección (calle y número) *</label>
            <input type="text" id="qwa-address" required class="form-input" placeholder="Ej: Av. San Martín 1234" />
          </div>
          <div class="form-group" style="margin: 0;">
            <label class="form-label" style="font-weight: 700; font-size: 0.8rem;">C.P. *</label>
            <input type="text" id="qwa-zip" required class="form-input" placeholder="5111" />
          </div>
        </div>
        <div class="form-group" style="margin: 0;">
          <label class="form-label" style="font-weight: 700; font-size: 0.8rem;">Medio de pago preferido</label>
          <select id="qwa-payment" class="form-input">
            <option value="transferencia">Transferencia Bancaria (10% OFF)</option>
            <option value="mercadopago">Mercado Pago / Tarjetas</option>
          </select>
        </div>

        <button type="submit" class="btn" style="width: 100%; height: 46px; border-radius: 10px; background: #16a34a; color: #ffffff; font-weight: 800; font-size: 0.9rem; display: flex; align-items: center; justify-content: center; gap: 8px; margin-top: 4px; border: none; cursor: pointer;">
          <i class="fab fa-whatsapp" style="font-size: 1.1rem;"></i> Enviar pedido por WhatsApp
        </button>
      </form>
    </div>
  `;
  document.body.appendChild(modal);
  return modal;
}

window.closeQuickWhatsAppModal = function () {
  document.getElementById('quick-wa-checkout-modal')?.classList.remove('active');
  document.body.style.overflow = '';
};

window.submitQuickWhatsAppOrder = function (e) {
  if (e) e.preventDefault();
  if (state.cart.length === 0) {
    closeQuickWhatsAppModal();
    return;
  }

  const name = document.getElementById('qwa-name')?.value.trim() || '';
  const phone = document.getElementById('qwa-phone')?.value.trim() || '';
  const province = document.getElementById('qwa-province')?.value || 'Córdoba';
  const city = document.getElementById('qwa-city')?.value.trim() || '';
  const address = document.getElementById('qwa-address')?.value.trim() || '';
  const zip = document.getElementById('qwa-zip')?.value.trim() || '';
  const payChoice = document.getElementById('qwa-payment')?.value || 'transferencia';

  if (!name || !phone || !city || !address) {
    showToast('Completá nombre, teléfono, ciudad y dirección para enviar el pedido.', 'fa-exclamation-triangle');
    return;
  }

  const orderId = 'RIO-' + Math.floor(1000 + Math.random() * 9000);
  const subtotal = state.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const isFreeShipping = subtotal >= CONFIG.freeShippingThreshold;
  const isTransfer = payChoice === 'transferencia';
  const discountAmount = isTransfer ? Math.round(subtotal * CONFIG.transferDiscountRate) : 0;
  const shippingCost = isFreeShipping ? 0 : (province === 'Córdoba' ? 2500 : 6900);
  const shippingLabel = province === 'Córdoba' ? 'Envío Córdoba 24/48 hs' : 'Envío Nacional Andreani';
  const paymentMethodLabel = isTransfer ? 'Transferencia Bancaria (10% OFF)' : 'Mercado Pago / Tarjetas';
  const total = Math.max(0, subtotal - discountAmount + shippingCost);
  const fullAddress = `${address}, ${city}, ${province}${zip ? ` (CP ${zip})` : ''}`;

  const allCustomBatches = state.cart.flatMap(i =>
    getCartItemCustomBatches(i).map(b => ({ ...b, productId: getBaseProductIdForCart(i), productName: i.name }))
  );
  const firstCust = allCustomBatches[0] || null;

  const cartSnapshot = state.cart.map(i => ({
    id: i.id,
    productId: getBaseProductIdForCart(i),
    name: i.name,
    title: i.name,
    quantity: i.quantity,
    price: i.price,
    unit_price: i.price,
    colorBreakdown: i.colorBreakdown || null,
    customizations: getCartItemCustomBatches(i)
  }));

  const newOrder = {
    id: orderId,
    date: new Date().toLocaleDateString('es-AR'),
    customerName: name,
    customerPhone: phone,
    customerEmail: state.currentUser?.email || '',
    items: state.cart.map(i => {
      const cDet = formatCartColorBreakdown(i.colorBreakdown);
      return `${i.quantity}x ${i.name}${cDet ? ` (${cDet})` : ''}`;
    }).join(', '),
    itemsDetail: cartSnapshot,
    total,
    status: 'Pedido iniciado por WhatsApp - Pendiente de gestión',
    address: fullAddress,
    shippingZone: shippingLabel,
    shippingCost,
    paymentMethod: paymentMethodLabel,
    hasCustomEngraving: allCustomBatches.length > 0,
    engravingDetails: firstCust ? {
      summary: allCustomBatches.map(b => `${b.quantity || 1}u ${b.productName || ''}${b.color && b.color !== 'Estándar' ? ` (${b.color})` : ''}: ${b.summary || b.activeTemplateName || b.text || 'Personalizado'}`).join(' | '),
      productType: firstCust.productType || '',
      template: firstCust.activeTemplateName || '',
      text: firstCust.text || '',
      technique: firstCust.typeName || 'Láser CNC HD',
      font: firstCust.fontName || '',
      location: firstCust.locationName || firstCust.location || '',
      uploadedFile: firstCust.uploadedFile || '',
      designPreviewUrl: firstCust.designPreviewUrl || '',
      notes: firstCust.notes || '',
      batches: allCustomBatches
    } : null
  };

  // Guardar orden en estado local y sincronizar automáticamente a Supabase (public.ventas)
  state.orders.unshift(newOrder);
  localStorage.setItem('mates_rio_orders', JSON.stringify(state.orders));

  const msg = buildRetailOrderWhatsAppMessage({
    orderId,
    customerName: name,
    customerPhone: phone,
    customerEmail: state.currentUser?.email || '',
    address: fullAddress,
    shippingLabel,
    paymentMethod: paymentMethodLabel,
    items: state.cart,
    subtotal,
    discountAmount,
    discountLabel: isTransfer ? '10% OFF Transferencia' : '',
    shippingCost,
    isFreeShipping,
    total
  });

  state.cart = [];
  saveCart();
  updateCartUI();
  closeQuickWhatsAppModal();

  window.open(buildWhatsAppOrderUrl(msg), '_blank');
  showToast(`¡Pedido #${orderId} registrado y listo en WhatsApp!`, 'fa-check-circle');
};

function checkoutWhatsApp(bypassUpsell = false) {
  if (state.cart.length === 0) {
    showToast('Tu carrito está vacío. Agregá productos para continuar.', 'fa-exclamation-triangle');
    return;
  }

  if (!bypassUpsell && !checkoutUpsellSeen) {
    triggerCheckoutUpsell('whatsapp', () => checkoutWhatsApp(true));
    return;
  }

  closeCartDrawer();
  const modal = ensureQuickWhatsAppModal();

  // Precargar datos si el cliente ya tiene sesión o dirección guardada
  if (state.currentUser) {
    const nEl = document.getElementById('qwa-name');
    const pEl = document.getElementById('qwa-phone');
    if (nEl && !nEl.value) nEl.value = state.currentUser.name || '';
    if (pEl && !pEl.value) pEl.value = state.currentUser.phone || '';
    if (state.currentUser.address) {
      const pr = document.getElementById('qwa-province');
      const ct = document.getElementById('qwa-city');
      const ad = document.getElementById('qwa-address');
      const zp = document.getElementById('qwa-zip');
      if (pr && state.currentUser.address.province) pr.value = state.currentUser.address.province;
      if (ct && !ct.value) ct.value = state.currentUser.address.city || '';
      if (ad && !ad.value) ad.value = state.currentUser.address.street || '';
      if (zp && !zp.value) zp.value = state.currentUser.address.zip || '';
    }
  }

  modal.classList.add('active');
  document.body.style.overflow = 'hidden';
}

// ==========================================================================
// WEB CHECKOUT MODAL & ORDER CREATION EN 3 PASOS (DATOS, ENVÍO Y PAGO)
// ==========================================================================
let currentCheckoutStep = 1;
let currentAndreaniTrackingCode = '';

function openWebCheckout(bypassUpsell = false) {
  if (state.cart.length === 0) {
    showToast('Tu carrito está vacío.', 'fa-exclamation-triangle');
    return;
  }

  if (!bypassUpsell && !checkoutUpsellSeen) {
    triggerCheckoutUpsell('web', () => openWebCheckout(true));
    return;
  }

  closeCartDrawer();
  const modal = document.getElementById('checkout-modal');
  if (!modal) {
    // En páginas informativas sin modal de checkout (ej: contacto / corporativo), redirigir al checkout en index.html
    window.location.href = 'index.html?openCheckout=1';
    return;
  }

  // Pre-fill user data if logged in
  if (state.currentUser) {
    const nameInput = document.getElementById('checkout-name');
    const emailInput = document.getElementById('checkout-email');
    const phoneInput = document.getElementById('checkout-phone');
    const dniInput = document.getElementById('checkout-dni');
    const provinceSelect = document.getElementById('checkout-province');
    const cityInput = document.getElementById('checkout-city');
    const addressInput = document.getElementById('checkout-address');
    const zipInput = document.getElementById('checkout-zip');

    if (nameInput) nameInput.value = state.currentUser.name || '';
    if (emailInput) emailInput.value = state.currentUser.email || '';
    if (phoneInput) phoneInput.value = state.currentUser.phone || '';
    if (dniInput && state.currentUser.dni) dniInput.value = state.currentUser.dni;

    const addr = state.currentUser.address || state.currentUser.location || {};
    if (provinceSelect && addr.province) provinceSelect.value = addr.province;
    if (cityInput && addr.city) cityInput.value = addr.city;
    if (addressInput && (addr.street || addr.address)) addressInput.value = addr.street || addr.address;
    if (zipInput && addr.zip) zipInput.value = addr.zip;
  }

  // Setup live listeners on location fields for real-time shipping calculation
  const provEl = document.getElementById('checkout-province');
  const cityEl = document.getElementById('checkout-city');
  if (provEl && !provEl.dataset.hasListener) {
    provEl.addEventListener('change', onProvinceChanged);
    provEl.dataset.hasListener = 'true';
  }
  if (cityEl && !cityEl.dataset.hasListener) {
    cityEl.addEventListener('input', updateCheckoutSummary);
    cityEl.dataset.hasListener = 'true';
  }

  // Reset Andreani tracking code for new order
  currentAndreaniTrackingCode = 'ANDREANI-MR-' + Math.floor(100000 + Math.random() * 900000);

  // Inicializar en el Paso 1
  goToCheckoutStep(1);
  onProvinceChanged();

  modal.classList.add('active');
  document.body.style.overflow = 'hidden';
}

function goToCheckoutStep(step) {
  currentCheckoutStep = step;

  // Actualizar paneles
  for (let s = 1; s <= 3; s++) {
    const pane = document.getElementById(`step-pane-${s}`);
    const pill = document.getElementById(`wizard-pill-${s}`);
    const badge = document.getElementById(`step-badge-${s}`);
    if (pane) pane.style.display = s === step ? 'block' : 'none';
    if (pill) {
      pill.classList.toggle('active', s === step);
      pill.style.color = s === step ? '#09090b' : (s < step ? '#16a34a' : '#71717a');
    }
    if (badge) {
      if (s < step) {
        badge.innerHTML = '<i class="fas fa-check"></i>';
        badge.style.background = '#16a34a';
        badge.style.color = '#ffffff';
      } else if (s === step) {
        badge.textContent = s;
        badge.style.background = '#09090b';
        badge.style.color = '#ffffff';
      } else {
        badge.textContent = s;
        badge.style.background = '#f4f4f5';
        badge.style.color = '#71717a';
      }
    }
  }

  if (step === 2) {
    onProvinceChanged();
  }
  if (step === 3) {
    updateCheckoutSummary();
  }
}

function validateAndGoToStep(targetStep) {
  if (targetStep === 2) {
    const name = document.getElementById('checkout-name')?.value.trim();
    const phone = document.getElementById('checkout-phone')?.value.trim();
    const email = document.getElementById('checkout-email')?.value.trim();
    const dni = document.getElementById('checkout-dni')?.value.trim();
    if (!name || !phone || !email || !dni) {
      showToast('Por favor completá Nombre, Teléfono, Email y DNI/CUIT', 'fa-exclamation-triangle');
      return;
    }
    goToCheckoutStep(2);
  } else if (targetStep === 3) {
    const prov = document.getElementById('checkout-province')?.value;
    const city = document.getElementById('checkout-city')?.value.trim();
    const address = document.getElementById('checkout-address')?.value.trim();
    const zip = document.getElementById('checkout-zip')?.value.trim();
    if (!prov || !city || !address || !zip) {
      showToast('Por favor completá los datos de ubicación y dirección', 'fa-exclamation-triangle');
      return;
    }
    const selectedShipping = document.querySelector('input[name="shipping_method"]:checked')?.value;
    if (!selectedShipping) {
      showToast('Por favor seleccioná un método de despacho', 'fa-truck');
      return;
    }
    goToCheckoutStep(3);
  } else {
    goToCheckoutStep(targetStep);
  }
}

function onProvinceChanged() {
  const prov = (document.getElementById('checkout-province')?.value || '').toLowerCase().trim();
  const optionsContainer = document.getElementById('shipping-method-options');
  if (!optionsContainer) return;

  const isCordoba = prov.includes('cordoba') || prov.includes('córdoba');

  if (isCordoba) {
    optionsContainer.innerHTML = `
      <label class="payment-radio-card" style="border: 1.5px solid #d4d4d8; padding: 10px 12px; border-radius: 10px; cursor: pointer; display: flex; gap: 10px; align-items: flex-start; background: #ffffff;">
        <input type="radio" name="shipping_method" value="local_inmediato" checked onchange="updateCheckoutSummary()" style="margin-top: 3px;" />
        <div style="flex: 1;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <b style="color: #09090b; font-size: 0.88rem;"><i class="fas fa-motorcycle" style="color: var(--accent-gold);"></i> Envío Inmediato (Moto Mensajería Express en el día)</b>
            <span style="font-weight: 800; font-size: 0.88rem;">$ 3.800</span>
          </div>
          <p style="font-size: 0.76rem; color: #52525b; margin-top: 2px;">Entrega en el día para Córdoba Capital y Sierras Chicas.</p>
        </div>
      </label>

      <label class="payment-radio-card" style="border: 1.5px solid #d4d4d8; padding: 10px 12px; border-radius: 10px; cursor: pointer; display: flex; gap: 10px; align-items: flex-start; background: #ffffff;">
        <input type="radio" name="shipping_method" value="local_24hs" onchange="updateCheckoutSummary()" style="margin-top: 3px;" />
        <div style="flex: 1;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <b style="color: #09090b; font-size: 0.88rem;"><i class="fas fa-truck-fast"></i> Envío dentro de las 24 / 48 hs hábiles</b>
            <span style="font-weight: 800; font-size: 0.88rem;">$ 2.500</span>
          </div>
          <p style="font-size: 0.76rem; color: #52525b; margin-top: 2px;">Despacho rápido desde Río Ceballos a toda la provincia de Córdoba.</p>
        </div>
      </label>
    `;
  } else {
    if (!currentAndreaniTrackingCode) {
      currentAndreaniTrackingCode = 'ANDREANI-MR-' + Math.floor(100000 + Math.random() * 900000);
    }
    optionsContainer.innerHTML = `
      <label class="payment-radio-card" style="border: 1.5px solid #004b93; padding: 12px 14px; border-radius: 10px; cursor: pointer; display: flex; gap: 10px; align-items: flex-start; background: #f8fafc;">
        <input type="radio" name="shipping_method" value="andreani_nacional" checked onchange="updateCheckoutSummary()" style="margin-top: 3px;" />
        <div style="flex: 1;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <b style="color: #004b93; font-size: 0.9rem;"><i class="fas fa-truck"></i> Envío Nacional Andreani a Domicilio / Sucursal</b>
            <span style="font-weight: 800; font-size: 0.88rem; color: #09090b;">$ 6.900</span>
          </div>
          <p style="font-size: 0.78rem; color: #52525b; margin-top: 2px;">Despacho certificado con seguimiento en tiempo real (3 a 5 días hábiles).</p>
          <div style="margin-top: 6px; background: #e8f0fe; border: 1px dashed #004b93; border-radius: 6px; padding: 4px 8px; font-size: 0.76rem; color: #004b93; display: inline-flex; align-items: center; gap: 6px;">
            <i class="fas fa-barcode"></i> Código de Seguimiento Andreani vinculado: <b>${currentAndreaniTrackingCode}</b>
          </div>
        </div>
      </label>
    `;
  }

  updateCheckoutSummary();
}

function updateCheckoutSummary() {
  const summaryEl = document.getElementById('checkout-order-summary-box');
  if (!summaryEl) return;

  const subtotal = state.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const isFreeShipping = subtotal >= CONFIG.freeShippingThreshold;

  // Calcular costo según el método de envío seleccionado en el Paso 2
  const selectedShipping = document.querySelector('input[name="shipping_method"]:checked')?.value || 'local_24hs';
  let shippingCost = 2500;
  let shippingLabel = 'Envío dentro de las 24 hs';

  if (selectedShipping === 'local_inmediato') {
    shippingCost = isFreeShipping ? 0 : 3800;
    shippingLabel = 'Envío Inmediato (Moto Mensajería Express en el día)';
  } else if (selectedShipping === 'local_24hs') {
    shippingCost = isFreeShipping ? 0 : 2500;
    shippingLabel = 'Envío dentro de las 24 / 48 hs';
  } else if (selectedShipping === 'andreani_nacional') {
    shippingCost = isFreeShipping ? 0 : 6900;
    shippingLabel = `Envío Nacional Andreani (${currentAndreaniTrackingCode || 'Oficial'})`;
  }

  const selectedPayment = document.querySelector('input[name="payment_method"]:checked')?.value || 'transferencia';
  let paymentDiscount = 0;
  if (selectedPayment === 'transferencia') {
    paymentDiscount = Math.round(subtotal * CONFIG.transferDiscountRate);
  }

  const total = Math.max(0, subtotal - paymentDiscount + shippingCost);

  const itemsSummaryHtml = state.cart.map(item => {
    const colorDetail = formatCartColorBreakdown(item.colorBreakdown);
    const batches = getCartItemCustomBatches(item);
    return `
    <div style="padding: 4px 0; border-bottom: 1px dashed var(--border-light);">
      <div style="display: flex; justify-content: space-between; gap: 8px;">
        <span>${Number(item.quantity) || 1}x ${escapeHtml(item.name)}${colorDetail ? ` <small style="color:#52525b;">(${escapeHtml(colorDetail)})</small>` : ''}</span>
        <b>${formatARS((Number(item.price) || 0) * (Number(item.quantity) || 1))}</b>
      </div>
      ${batches.map(b => `
        <div style="font-size: 0.74rem; color: var(--accent-leather); margin-top: 2px;">
          <i class="fas fa-magic"></i> Grabado (${b.quantity} u.${b.color && b.color !== 'Estándar' ? ` · ${escapeHtml(b.color)}` : ''}): ${escapeHtml(b.summary || b.typeName || 'Personalizado')}
        </div>
      `).join('')}
    </div>
  `;
  }).join('');

  summaryEl.innerHTML = `
    <div style="font-size: 0.85rem; color: var(--text-secondary); display: flex; flex-direction: column; gap: 4px;">
      <div style="margin-bottom: 6px; max-height: 120px; overflow-y: auto;">
        ${itemsSummaryHtml}
      </div>
      <div style="display: flex; justify-content: space-between;">
        <span>Subtotal (${state.cart.reduce((s, i) => s + i.quantity, 0)} arts):</span>
        <b>${formatARS(subtotal)}</b>
      </div>
      ${paymentDiscount > 0 ? `
      <div style="display: flex; justify-content: space-between; color: #27ae60;">
        <span>10% OFF Transferencia Bancaria:</span>
        <b>-${formatARS(paymentDiscount)}</b>
      </div>` : ''}
      <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px dashed var(--border-light); padding-top: 4px;">
        <div>
          <span>Despacho:</span>
          <small style="color: var(--accent-leather); display: block; font-size: 0.74rem;">
            ${shippingLabel}
          </small>
        </div>
        <b>${isFreeShipping ? '<span style="color: #27ae60;">¡GRATIS! (Supera los ' + formatARS(CONFIG.freeShippingThreshold) + ')</span>' : formatARS(shippingCost)}</b>
      </div>
      <div style="display: flex; justify-content: space-between; font-size: 1.1rem; color: var(--text-main); font-weight: 800; border-top: 1px solid var(--border-light); margin-top: 6px; padding-top: 6px;">
        <span>Total:</span>
        <b style="color: var(--accent-leather);">${formatARS(total)}</b>
      </div>
    </div>
  `;
}

function closeWebCheckout() {
  document.getElementById('checkout-modal')?.classList.remove('active');
  document.body.style.overflow = '';
}

function processWebCheckout(e) {
  e.preventDefault();

  const name = document.getElementById('checkout-name')?.value.trim();
  const phone = document.getElementById('checkout-phone')?.value.trim();
  const email = document.getElementById('checkout-email')?.value.trim();
  const dni = document.getElementById('checkout-dni')?.value.trim();
  const province = document.getElementById('checkout-province')?.value || 'Córdoba';
  const city = document.getElementById('checkout-city')?.value.trim();
  const address = document.getElementById('checkout-address')?.value.trim();
  const zip = document.getElementById('checkout-zip')?.value.trim();
  const paymentMethod = document.querySelector('input[name="payment_method"]:checked')?.value || 'transferencia';
  const shippingMethod = document.querySelector('input[name="shipping_method"]:checked')?.value || 'local_24hs';

  if (!name || !phone || !email || !dni || !address || !city) {
    showToast('Por favor completá todos los campos requeridos', 'fa-exclamation-triangle');
    return;
  }

  const orderId = 'RIO-' + Math.floor(1000 + Math.random() * 9000);
  const subtotal = state.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const isFreeShipping = subtotal >= CONFIG.freeShippingThreshold;

  let shippingAmount = 2500;
  let shippingName = 'Envío dentro de las 24 hs';
  let trackingCode = null;

  if (shippingMethod === 'local_inmediato') {
    shippingAmount = isFreeShipping ? 0 : 3800;
    shippingName = 'Envío Inmediato (Moto Mensajería en el día)';
  } else if (shippingMethod === 'local_24hs') {
    shippingAmount = isFreeShipping ? 0 : 2500;
    shippingName = 'Envío dentro de las 24 / 48 hs hábiles';
  } else if (shippingMethod === 'andreani_nacional') {
    shippingAmount = isFreeShipping ? 0 : 6900;
    trackingCode = currentAndreaniTrackingCode || ('ANDREANI-MR-' + Math.floor(100000 + Math.random() * 900000));
    shippingName = `Envío Nacional Andreani a Domicilio (Guía: ${trackingCode})`;
  }

  let paymentDiscount = 0;
  if (paymentMethod === 'transferencia') {
    paymentDiscount = Math.round(subtotal * CONFIG.transferDiscountRate);
  }

  const total = Math.max(0, subtotal - paymentDiscount + shippingAmount);
  const allCustomBatches = state.cart.flatMap(i =>
    getCartItemCustomBatches(i).map(b => ({ ...b, productId: getBaseProductIdForCart(i), productName: i.name }))
  );
  const hasCustomization = allCustomBatches.length > 0;
  const firstCust = allCustomBatches[0] || null;

  // Save address into logged in user profile for future purchases
  if (state.currentUser) {
    state.currentUser.dni = dni;
    state.currentUser.address = { province, city, street: address, zip };
    localStorage.setItem('mates_rio_user', JSON.stringify(state.currentUser));
    const uIdx = state.usersDb.findIndex(u => u.email.toLowerCase() === state.currentUser.email.toLowerCase());
    if (uIdx !== -1) {
      state.usersDb[uIdx].dni = dni;
      state.usersDb[uIdx].address = state.currentUser.address;
      localStorage.setItem('mates_rio_users_db', JSON.stringify(state.usersDb));
    }
  }

  const isMercadoPago = paymentMethod === 'mercadopago';
  const cartSnapshot = state.cart.map(i => ({
    id: i.id,
    productId: getBaseProductIdForCart(i),
    name: i.name,
    title: i.name,
    quantity: i.quantity,
    price: i.price,
    unit_price: i.price,
    colorBreakdown: i.colorBreakdown || null,
    customizations: getCartItemCustomBatches(i)
  }));

  const newOrder = {
    id: orderId,
    date: new Date().toLocaleDateString('es-AR'),
    customerName: name,
    customerDni: dni,
    customerPhone: phone || (state.currentUser?.phone || ''),
    customerEmail: email || (state.currentUser?.email || ''),
    items: state.cart.map(i => {
      const cDet = formatCartColorBreakdown(i.colorBreakdown);
      return `${i.quantity}x ${i.name}${cDet ? ` (${cDet})` : ''}`;
    }).join(', '),
    itemsDetail: cartSnapshot,
    total: total,
    status: isMercadoPago ? "Pendiente de pago (Mercado Pago)" : "Confirmado - En preparación artesanal",
    address: `${address}, ${city}, ${province} (CP ${zip})`,
    shippingZone: shippingName,
    shippingMethod: shippingMethod,
    andreaniTrackingCode: trackingCode,
    shippingCost: shippingAmount,
    paymentMethod: isMercadoPago ? 'Mercado Pago (Tarjetas/Dinero)' : 'Transferencia Bancaria (10% OFF)',
    hasCustomEngraving: hasCustomization,
    engravingDetails: firstCust ? {
      summary: allCustomBatches.map(b => `${b.quantity || 1}u ${b.productName || ''}${b.color && b.color !== 'Estándar' ? ` (${b.color})` : ''}: ${b.summary || b.activeTemplateName || b.text || 'Personalizado'}`).join(' | '),
      productType: firstCust.productType || '',
      template: firstCust.activeTemplateName || '',
      text: firstCust.text || '',
      technique: firstCust.typeName || 'Láser CNC HD',
      metalFinish: firstCust.metalFinish || '',
      font: firstCust.fontName || '',
      location: firstCust.locationName || firstCust.location || '',
      uploadedFile: firstCust.uploadedFile || '',
      designPreviewUrl: firstCust.designPreviewUrl || '',
      notes: firstCust.notes || '',
      batches: allCustomBatches
    } : null
  };

  // Armar mensaje completo de notificación por WhatsApp ANTES de vaciar el carrito
  const waOrderMsg = buildRetailOrderWhatsAppMessage({
    orderId,
    customerName: name,
    customerPhone: phone || (state.currentUser?.phone || ''),
    customerEmail: email || (state.currentUser?.email || ''),
    customerDni: dni,
    address: `${address}, ${city}, ${province} (CP ${zip})`,
    shippingLabel: shippingName,
    paymentMethod: newOrder.paymentMethod,
    items: state.cart,
    subtotal,
    discountAmount: paymentDiscount,
    discountLabel: paymentDiscount > 0 ? '10% OFF Transferencia' : '',
    shippingCost: shippingAmount,
    isFreeShipping,
    total
  });
  const waOrderUrl = buildWhatsAppOrderUrl(waOrderMsg);

  state.orders.unshift(newOrder);
  localStorage.setItem('mates_rio_orders', JSON.stringify(state.orders));

  // Decrement local inventory stock (para pagos por transferencia; en MP lo descuenta el webhook oficial)
  if (!isMercadoPago) {
    try {
      const inv = JSON.parse(localStorage.getItem('mates_rio_inventory'));
      if (inv) {
        state.cart.forEach(item => {
          const baseId = String(item.productId || item.id || '').replace(/_custom_\d+$/, '').replace(/__[a-z0-9_-]+$/i, '');
          if (baseId && inv[baseId]) {
            inv[baseId].stock = Math.max(0, inv[baseId].stock - item.quantity);
            inv[baseId].inStock = inv[baseId].stock > 0;
          }
        });
        localStorage.setItem('mates_rio_inventory', JSON.stringify(inv));
      }
    } catch (err) {
      console.error('Error updating inventory stock:', err);
    }

    // Vaciar carrito inmediatamente solo en Transferencia (en Mercado Pago se vacía al obtener initPoint)
    state.cart = [];
    saveCart();
    updateCartUI();
  }

  closeWebCheckout();

  // Show Success Receipt Modal
  const successModal = document.getElementById('order-success-modal');
  const orderIdSpan = document.getElementById('success-order-id');
  const orderTotalSpan = document.getElementById('success-order-total');
  const shippingSpan = document.getElementById('success-order-shipping');
  const andreaniRow = document.getElementById('success-andreani-row');
  const andreaniCodeSpan = document.getElementById('success-andreani-code');

  if (orderIdSpan) orderIdSpan.textContent = orderId;
  if (orderTotalSpan) orderTotalSpan.textContent = formatARS(total);
  if (shippingSpan) shippingSpan.textContent = shippingName;

  if (trackingCode && andreaniRow && andreaniCodeSpan) {
    andreaniRow.style.display = 'flex';
    andreaniCodeSpan.textContent = trackingCode;
  } else if (andreaniRow) {
    andreaniRow.style.display = 'none';
  }

  if (successModal) {
    // Configurar si muestra Transferencia Bancaria o Pasarela Mercado Pago
    let transferSection = document.getElementById('success-bank-info') || document.getElementById('success-transfer-section');
    if (!transferSection) {
      const dashedDividers = successModal.querySelectorAll('[style*="border-top: 1px dashed"]');
      if (dashedDividers && dashedDividers.length > 0) {
        transferSection = dashedDividers[dashedDividers.length - 1];
      }
    }
    let mpSection = document.getElementById('success-mp-section');

    if (isMercadoPago) {
      if (transferSection) transferSection.style.display = 'none';

      if (!mpSection) {
        const boxContainer = successModal.querySelector('.success-order-box') || successModal.querySelector('[style*="border-radius: var(--radius-md)"]') || successModal.querySelector('[style*="border-radius: 8px"]');
        if (boxContainer) {
          mpSection = document.createElement('div');
          mpSection.id = 'success-mp-section';
          mpSection.style.cssText = 'border-top: 1px dashed #d4d4d8; margin-top: 10px; padding-top: 10px; text-align: center;';
          mpSection.innerHTML = `
            <div style="background: #e8f4fd; border: 1.5px solid #009ee3; border-radius: 8px; padding: 12px; margin-bottom: 8px;">
              <p style="color: #0074a8; font-weight: 800; font-size: 0.92rem; margin: 0 0 4px;">
                <i class="fas fa-credit-card"></i> Pasarela Mercado Pago Oficial
              </p>
              <p style="font-size: 0.78rem; color: #52525b; margin: 0 0 10px;">
                Aboná con tarjeta de crédito, débito o dinero en cuenta con acreditación inmediata:
              </p>
              <a id="success-mp-button" href="#" class="btn" style="background: #009ee3; color: #ffffff; font-weight: 800; font-size: 0.9rem; padding: 10px 16px; border-radius: 8px; text-decoration: none; display: inline-flex; align-items: center; justify-content: center; gap: 8px; width: 100%; box-sizing: border-box;">
                <i class="fas fa-external-link-alt"></i> Pagar con Mercado Pago Oficial
              </a>
            </div>
          `;
          boxContainer.appendChild(mpSection);
        }
      } else {
        mpSection.style.display = 'block';
      }

      // Iniciar conexión y redirección con Mercado Pago
      if (window.MatesRioMP && typeof window.MatesRioMP.initiatePayment === 'function') {
        window.MatesRioMP.initiatePayment({
          orderId: orderId,
          items: cartSnapshot,
          shippingCost: shippingAmount,
          customerName: name,
          customerEmail: email,
          customerPhone: phone,
          customerDni: dni,
          address: `${address}, ${city}, ${province}`,
          zip: zip
        }).then(pref => {
          const mpBtn = document.getElementById('success-mp-button');
          if (pref && pref.initPoint) {
            if (mpBtn) mpBtn.href = pref.initPoint;
            // Vaciar el carrito únicamente cuando Mercado Pago generó la orden correctamente
            state.cart = [];
            saveCart();
            updateCartUI();
          }
        }).catch(err => {
          console.warn('Error iniciando Mercado Pago:', err);
        });
      }
    } else {
      if (transferSection) transferSection.style.display = 'block';
      if (mpSection) mpSection.style.display = 'none';
    }

    // Actualizar subtítulo e inyectar/actualizar botón único destacado de WhatsApp para notificar y terminar la gestión
    const modalP = successModal.querySelector('h3 + p');
    if (modalP) {
      modalP.textContent = 'Tu pedido quedó registrado. Enviános el detalle por WhatsApp con un clic para terminar la gestión y coordinar tu envío.';
    }

    // Ocultar cualquier botón estático heredado de WhatsApp para evitar duplicados
    successModal.querySelectorAll('a.btn-whatsapp').forEach((legacyLink) => {
      if (legacyLink.id !== 'success-btn-whatsapp-order') {
        legacyLink.style.display = 'none';
      }
    });

    const existingWaBtn = successModal.querySelector('#success-btn-whatsapp-order');
    if (existingWaBtn) {
      existingWaBtn.href = waOrderUrl;
      existingWaBtn.style.display = 'inline-flex';
    } else {
      let waNotifyBox = document.getElementById('success-wa-notify-box');
      const modalBox = successModal.querySelector('.modal-box, .modal-card');
      if (modalBox) {
        if (!waNotifyBox) {
          waNotifyBox = document.createElement('div');
          waNotifyBox.id = 'success-wa-notify-box';
          waNotifyBox.style.cssText = 'margin: 0 0 12px; text-align: center;';
          const closeBtnRow = modalBox.querySelector('button[onclick="closeOrderSuccess()"]');
          if (closeBtnRow) modalBox.insertBefore(waNotifyBox, closeBtnRow);
          else modalBox.appendChild(waNotifyBox);
        }
        waNotifyBox.innerHTML = `
          <a id="success-btn-whatsapp-order" href="${waOrderUrl}" target="_blank" rel="noopener noreferrer"
            class="btn"
            style="width: 100%; min-height: 48px; height: auto; padding: 11px 16px; border-radius: 10px; background: #16a34a; color: #ffffff; font-weight: 800; font-size: 0.88rem; line-height: 1.25; white-space: normal; text-align: center; display: inline-flex; align-items: center; justify-content: center; gap: 8px; text-decoration: none; box-shadow: 0 6px 18px rgba(22, 163, 74, 0.25);">
            <i class="fab fa-whatsapp" style="font-size: 1.15rem; flex-shrink: 0;"></i> <span>Enviar pedido por WhatsApp</span>
          </a>
        `;
      }
    }

    // En Transferencia Bancaria, abrir WhatsApp automáticamente dentro del gesto del usuario
    if (!isMercadoPago) {
      window.open(waOrderUrl, '_blank');
    }

    successModal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  showToast(`¡Pedido #${orderId} generado con éxito! 🎉`);
}

function closeOrderSuccess() {
  document.getElementById('order-success-modal')?.classList.remove('active');
  document.body.style.overflow = '';
}

function copyCBU(aliasText) {
  navigator.clipboard.writeText(aliasText).then(() => {
    showToast(`¡"${aliasText}" copiado al portapapeles!`);
  }).catch(() => {
    showToast(`Datos: ${aliasText}`);
  });
}

// ==========================================================================
// AUTHENTICATION SYSTEM (LOGIN & REGISTER)
// ==========================================================================
function openAuthModal(initialTab = 'login') {
  const modal = document.getElementById('auth-modal');
  if (!modal) return;

  switchAuthTab(initialTab);
  modal.classList.add('active');
  document.body.style.overflow = 'hidden';
}

function closeAuthModal() {
  document.getElementById('auth-modal')?.classList.remove('active');
  document.body.style.overflow = '';
}

function switchAuthTab(tab) {
  const loginTabBtn = document.getElementById('tab-btn-login');
  const registerTabBtn = document.getElementById('tab-btn-register');
  const loginPanel = document.getElementById('auth-panel-login');
  const registerPanel = document.getElementById('auth-panel-register');

  if (tab === 'login') {
    loginTabBtn?.classList.add('active');
    registerTabBtn?.classList.remove('active');
    loginPanel?.classList.add('active');
    registerPanel?.classList.remove('active');
  } else {
    registerTabBtn?.classList.add('active');
    loginTabBtn?.classList.remove('active');
    registerPanel?.classList.add('active');
    loginPanel?.classList.remove('active');
  }
}

function togglePasswordVisibility(inputId, iconId) {
  const input = document.getElementById(inputId);
  const icon = document.getElementById(iconId);
  if (!input || !icon) return;

  if (input.type === 'password') {
    input.type = 'text';
    icon.classList.remove('fa-eye');
    icon.classList.add('fa-eye-slash');
  } else {
    input.type = 'password';
    icon.classList.remove('fa-eye-slash');
    icon.classList.add('fa-eye');
  }
}

// Helper to determine if a user account has administrative privileges
function isUserAdmin(user) {
  if (!user) return false;
  const role = (user.role || '').toLowerCase();
  const email = (user.email || '').toLowerCase();
  return (
    role.includes('admin') ||
    email === 'matesrio6@gmail.com'
  );
}

function handleLogin(e) {
  e.preventDefault();
  const email = (document.getElementById('login-email')?.value || '').trim();
  const password = (document.getElementById('login-password')?.value || '').trim();

  if (!email || !password) {
    showToast('Ingresá tu correo y contraseña', 'fa-exclamation-triangle');
    return;
  }

  const emailLower = email.toLowerCase();
  let user = null;

  // Intentar validación segura de administrador en servidor (/api/admin-auth)
  if (emailLower === 'matesrio6@gmail.com') {
    fetch('/api/admin-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: emailLower, password })
    })
      .then(r => r.json().then(j => ({ ok: r.ok, j })))
      .then(({ ok, j }) => {
        if (ok && j && j.success && j.token && j.user) {
          try {
            sessionStorage.setItem('mates_rio_admin_token', j.token);
            localStorage.setItem('mates_rio_admin_token', j.token);
            localStorage.setItem('mates_rio_admin_session', JSON.stringify(j.user));
            sessionStorage.setItem('mates_rio_admin_session', JSON.stringify(j.user));
            localStorage.setItem('mates_rio_user', JSON.stringify(j.user));
          } catch (err) {}
          state.currentUser = j.user;
          updateAuthUI();
          closeAuthModal();
          playAuthLoginEffect(j.user, false);
        } else {
          showToast((j && j.message) || 'Contraseña de administrador incorrecta', 'fa-exclamation-triangle');
        }
      })
      .catch(() => {
        showToast('No se pudo validar el acceso de administrador', 'fa-exclamation-triangle');
      });
    return;
  }

  const existingUser = state.usersDb.find(u => u && u.email && u.email.toLowerCase() === emailLower);

  if (existingUser) {
    // Nunca conceder privilegios de administrador desde la base local de clientes
    if (existingUser.password && existingUser.password !== password) {
      showToast('Contraseña incorrecta. Verificá tus datos.', 'fa-exclamation-triangle');
      return;
    }
    const safeSessionUser = {
      name: existingUser.name || email.split('@')[0],
      email: existingUser.email,
      phone: existingUser.phone || '',
      role: 'customer',
      location: existingUser.location || undefined
    };
    state.currentUser = safeSessionUser;
    localStorage.setItem('mates_rio_user', JSON.stringify(safeSessionUser));
    updateAuthUI();
    closeAuthModal();
    playAuthLoginEffect(safeSessionUser, false);
  } else {
    showToast('No encontramos una cuenta con ese correo. Registrate para crear tu cuenta.', 'fa-exclamation-triangle');
  }
}

function handleRegister(e) {
  e.preventDefault();
  const name = document.getElementById('reg-name')?.value.trim();
  const email = document.getElementById('reg-email')?.value.trim();
  const phone = document.getElementById('reg-phone')?.value.trim();
  const password = document.getElementById('reg-password')?.value;
  const passConfirm = document.getElementById('reg-password-confirm')?.value;

  if (!name || !email || !password) {
    showToast('Por favor completá los campos obligatorios', 'fa-exclamation-triangle');
    return;
  }

  if (password !== passConfirm) {
    showToast('Las contraseñas no coinciden', 'fa-times-circle');
    return;
  }

  const emailLower = email.toLowerCase();
  if (emailLower === 'matesrio6@gmail.com') {
    showToast('Este correo está reservado para administración. Iniciá sesión desde Acceso Admin.', 'fa-shield-alt');
    return;
  }

  if (state.usersDb.some(u => u && u.email && u.email.toLowerCase() === emailLower)) {
    showToast('Ya existe una cuenta registrada con ese correo. Iniciá sesión.', 'fa-exclamation-triangle');
    return;
  }

  // Nunca guardar contraseñas en texto plano en usersDb sincronizado ni asignar rol admin en registro público
  const newUser = {
    name,
    email: emailLower,
    phone: phone || '',
    role: 'customer',
    createdAt: new Date().toISOString()
  };
  state.usersDb.push(newUser);
  localStorage.setItem('mates_rio_users_db', JSON.stringify(state.usersDb));

  state.currentUser = newUser;
  localStorage.setItem('mates_rio_user', JSON.stringify(newUser));

  updateAuthUI();
  closeAuthModal();
  playAuthLoginEffect(newUser, true);
}

function logoutUser() {
  const prevName = state.currentUser ? state.currentUser.name : 'Matero';
  state.currentUser = null;
  localStorage.removeItem('mates_rio_user');
  localStorage.removeItem('mates_rio_admin_session');
  sessionStorage.removeItem('mates_rio_admin_session');
  localStorage.removeItem('mates_rio_admin_token');
  sessionStorage.removeItem('mates_rio_admin_token');
  updateAuthUI();
  closeProfileModal();
  closeUserDropdown();
  playAuthLogoutEffect(prevName);
}

function toggleUserDropdown() {
  const menu = document.getElementById('user-dropdown-menu');
  if (menu) menu.classList.toggle('active');
}

function closeUserDropdown() {
  document.getElementById('user-dropdown-menu')?.classList.remove('active');
}

function updateAuthUI() {
  const userBtnText = document.getElementById('user-btn-name');
  const userBtn = document.getElementById('user-account-btn');
  const userDropdown = document.getElementById('user-dropdown-menu');
  const mobileAuthText = document.getElementById('mobile-nav-auth-text');
  const adminDropdownLinks = document.querySelectorAll('#dropdown-admin-link, #user-menu-admin-item, .admin-only-item, .btn-admin-nav-direct');
  const mobileAdminItems = document.querySelectorAll('#mobile-nav-admin-item, .mobile-admin-item');
  const profileAdminCard = document.getElementById('profile-admin-card');
  const profileAdminRoleBadge = document.getElementById('profile-admin-role-badge');

  // Auto-upgrade role if email is an admin
  if (state.currentUser && isUserAdmin(state.currentUser) && !state.currentUser.role) {
    state.currentUser.role = state.currentUser.email === 'taller@matesrio.com' ? 'Taller & Depósito' : 'Super Administrador';
    localStorage.setItem('mates_rio_user', JSON.stringify(state.currentUser));
    localStorage.setItem('mates_rio_admin_session', JSON.stringify(state.currentUser));
  }

  const isAdmin = isUserAdmin(state.currentUser);

  // Show/Hide admin panel links in dropdowns & navbar (estrictamente oculto para clientes)
  adminDropdownLinks.forEach(link => {
    link.style.setProperty('display', isAdmin ? 'flex' : 'none', 'important');
  });

  // Show/Hide admin panel link in mobile menu drawer
  mobileAdminItems.forEach(item => {
    item.style.setProperty('display', isAdmin ? 'block' : 'none', 'important');
  });

  // Show/Hide admin panel banner inside Profile Modal
  if (profileAdminCard) {
    profileAdminCard.style.setProperty('display', isAdmin ? 'block' : 'none', 'important');
    if (profileAdminRoleBadge && state.currentUser) {
      profileAdminRoleBadge.textContent = state.currentUser.role || 'ADMIN';
    }
  }

  // Floating quick add button is disabled (now managed exclusively from the admin panel)
  const floatingAddBtn = document.getElementById('admin-floating-add-btn');
  if (floatingAddBtn) {
    floatingAddBtn.style.display = 'none';
  }

  const mobileAuthItem = document.getElementById('mobile-nav-auth-item');
  const mobileAuthLink = mobileAuthItem ? mobileAuthItem.querySelector('a') : null;
  const mobileAuthArrow = mobileAuthItem ? mobileAuthItem.querySelector('.fa-chevron-right') : null;

  if (state.currentUser) {
    const firstName = state.currentUser.name ? state.currentUser.name.split(' ')[0] : 'Usuario';
    if (userBtnText) userBtnText.textContent = isAdmin ? 'Admin' : firstName;
    if (mobileAuthText) mobileAuthText.textContent = isAdmin ? 'Hola, Administrador' : `Hola, ${firstName}`;
    if (mobileAuthArrow) mobileAuthArrow.style.display = 'none';
    if (mobileAuthItem) mobileAuthItem.classList.add('is-static-greeting');
    if (mobileAuthLink) {
      mobileAuthLink.removeAttribute('onclick');
      mobileAuthLink.style.pointerEvents = 'none';
      mobileAuthLink.style.cursor = 'default';
    }
    if (userBtn) {
      userBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleUserDropdown();
      };
      userBtn.title = `Cuenta de ${state.currentUser.name}${isAdmin ? ' (Administrador)' : ''}`;
      userBtn.setAttribute('aria-label', `Menú de cuenta de ${state.currentUser.name}`);
      userBtn.style.borderColor = '#09090b';
      userBtn.classList.add('is-logged-in');
      if (isAdmin) {
        userBtn.classList.add('admin-active');
      } else {
        userBtn.classList.remove('admin-active');
      }
    }
  } else {
    if (userBtnText) userBtnText.textContent = "Ingresar";
    if (mobileAuthText) mobileAuthText.textContent = "Mi Cuenta / Ingresar";
    if (mobileAuthItem) mobileAuthItem.classList.remove('is-static-greeting');
    if (mobileAuthLink) {
      mobileAuthLink.style.pointerEvents = 'auto';
      mobileAuthLink.style.cursor = 'pointer';
      mobileAuthLink.onclick = () => handleMobileAuthClick();
    }
    if (userBtn) {
      userBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        openAuthModal('login');
      };
      userBtn.title = "Iniciar sesión o Registrarse";
      userBtn.setAttribute('aria-label', "Iniciar sesión o Registrarse");
      userBtn.style.borderColor = 'var(--border-light)';
      userBtn.classList.remove('admin-active', 'is-logged-in');
    }
    if (userDropdown) userDropdown.classList.remove('active');
  }

  ensureMobileDrawerSocialCircles();
}

function ensureMobileDrawerSocialCircles() {
  const footers = document.querySelectorAll('.mobile-nav-footer');
  footers.forEach(footer => {
    let circles = footer.querySelector('.mobile-drawer-social-circles');
    if (!circles) {
      circles = document.createElement('div');
      circles.className = 'mobile-drawer-social-circles';
      footer.insertBefore(circles, footer.firstChild);
    }
    if (!circles.querySelector('.tiktok')) {
      circles.innerHTML = `
        <a href="https://wa.me/5493513830111" target="_blank" rel="noopener noreferrer" class="mobile-social-circle whatsapp" title="WhatsApp Oficial" aria-label="WhatsApp Oficial">
          <i class="fab fa-whatsapp"></i>
        </a>
        <a href="https://www.tiktok.com/@mates_rio?_t=8rMatesRio&_r=1" target="_blank" rel="noopener" class="mobile-social-circle tiktok" title="TikTok @mates_rio" aria-label="TikTok Oficial">
          <i class="fab fa-tiktok"></i>
        </a>
        <a href="https://www.instagram.com/mates_rio_/" target="_blank" rel="noopener noreferrer" class="mobile-social-circle instagram" title="Instagram @mates_rio_" aria-label="Instagram Oficial">
          <i class="fab fa-instagram"></i>
        </a>
      `;
    }
  });

  // Normalizar solo enlaces generales de TikTok (no enlaces a videos específicos)
  document.querySelectorAll('a[href*="tiktok.com"]').forEach(link => {
    const rawHref = link.getAttribute('href') || '';
    if (rawHref.includes('/video/') || link.dataset.videoUrl) {
      return; // Mantener enlace directo al video específico
    }
    link.href = CONFIG.tiktokUrl;
    link.setAttribute('rel', 'noopener');
    if (!link.dataset.tiktokBound) {
      link.dataset.tiktokBound = '1';
      link.addEventListener('click', (e) => {
        const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '') || window.innerWidth <= 992;
        if (isMobile) {
          e.preventDefault();
          window.location.assign(CONFIG.tiktokUrl);
        }
      });
    }
  });
}


// User Profile & Orders Modal with Location and Tabs

function openProfileModal(initialTab = 'profile') {
  closeUserDropdown();
  const modal = document.getElementById('profile-modal');
  if (!modal || !state.currentUser) return;

  switchProfileTab(initialTab);

  // Populate Profile Info
  const nameEl = document.getElementById('profile-name-display');
  const emailEl = document.getElementById('profile-email-display');
  const phoneEl = document.getElementById('profile-phone-display');
  const profileAdminCard = document.getElementById('profile-admin-card');
  const profileAdminRoleBadge = document.getElementById('profile-admin-role-badge');

  if (nameEl) nameEl.textContent = state.currentUser.name;
  if (emailEl) emailEl.textContent = state.currentUser.email;
  if (phoneEl) phoneEl.textContent = state.currentUser.phone || "No especificado";

  // Populate Location Form
  const addr = state.currentUser.address || state.currentUser.location || {};
  const provEl = document.getElementById('profile-input-province');
  const cityEl = document.getElementById('profile-input-city');
  const streetEl = document.getElementById('profile-input-street') || document.getElementById('profile-input-address');
  const zipEl = document.getElementById('profile-input-zip');
  const notesEl = document.getElementById('profile-input-notes');

  if (provEl) provEl.value = addr.province || 'Córdoba';
  if (cityEl) cityEl.value = addr.city || '';
  if (streetEl) streetEl.value = addr.street || addr.address || '';
  if (zipEl) zipEl.value = addr.zip || '';
  if (notesEl) notesEl.value = addr.notes || '';

  // Calculate & show shipping zone hint for this user
  updateProfileLocationZoneHint();

  const isAdmin = isUserAdmin(state.currentUser);
  if (profileAdminCard) {
    profileAdminCard.style.display = isAdmin ? 'block' : 'none';
    if (profileAdminRoleBadge) {
      profileAdminRoleBadge.textContent = state.currentUser.role || 'ADMIN';
    }
  }

  // Populate Orders List for this specific user
  renderProfileOrders();

  modal.classList.add('active');
  document.body.style.overflow = 'hidden';
}

function updateProfileLocationZoneHint() {
  const hintEl = document.getElementById('profile-location-zone-hint');
  if (!hintEl) return;
  const prov = document.getElementById('profile-input-province')?.value || 'Córdoba';
  const city = document.getElementById('profile-input-city')?.value || '';
  const zone = calculateShippingZone(prov, city);
  hintEl.innerHTML = `
    <div style="font-size: 0.8rem; color: var(--accent-leather); display: flex; align-items: center; gap: 6px; margin-top: 6px;">
      <i class="fas fa-truck"></i> <span>Zona asignada: <b>${zone.name}</b> (${formatARS(zone.cost)} / ${zone.time})</span>
    </div>
  `;
}


function renderProfileOrders() {
  const ordersListEl = document.getElementById('profile-orders-list');
  if (!ordersListEl || !state.currentUser) return;

  // Filter retail orders by currentUser email or name (or show all if admin)
  const isAdmin = isUserAdmin(state.currentUser);
  const currentEmail = (state.currentUser.email || '').toLowerCase();
  const currentName = (state.currentUser.name || '').toLowerCase();
  const currentPhone = (state.currentUser.phone || '').replace(/\D/g, '');

  const retailOrders = (state.orders || []).filter(ord => {
    if (isAdmin) return true;
    const oEmail = (ord.customerEmail || '').toLowerCase();
    return Boolean(currentEmail && oEmail && oEmail === currentEmail);
  });

  // Include Wholesale (Mayorista) orders from localStorage
  let wholesaleOrders = [];
  try {
    const rawB2B = JSON.parse(localStorage.getItem('mates_rio_wholesale_orders') || '[]');
    const b2bSession = JSON.parse(
      localStorage.getItem('mates_rio_wholesale_session') ||
      localStorage.getItem('mates_rio_b2b_user_session') ||
      'null'
    );
    const b2bEmail = b2bSession && b2bSession.email ? b2bSession.email.toLowerCase() : '';
    const b2bPhone = b2bSession && b2bSession.phone ? String(b2bSession.phone).replace(/\D/g, '') : '';
    wholesaleOrders = rawB2B.filter(ord => {
      if (isAdmin) return true;
      const oEmail = (ord.email || '').toLowerCase();
      const cPhone = (ord.phone || '').replace(/\D/g, '');
      if (currentEmail && oEmail && oEmail === currentEmail) return true;
      if (b2bEmail && oEmail && oEmail === b2bEmail) return true;
      if (b2bPhone && cPhone && cPhone === b2bPhone) return true;
      if (currentPhone && currentPhone.length >= 8 && cPhone && cPhone === currentPhone) return true;
      return false;
    }).map(ord => ({
      id: ord.id,
      date: ord.date || '-',
      items: Array.isArray(ord.items) ? ord.items.map(i => `${i.qty || i.quantity || 1}x ${i.name}`).join(', ') : (ord.itemsSummary || ord.items || 'Pedido Mayorista'),
      total: ord.totalWholesale || ord.total || 0,
      status: ord.status || 'Pendiente',
      address: ord.location || ord.city || '',
      isWholesale: true
    }));
  } catch (e) {}

  const userOrders = [...wholesaleOrders, ...retailOrders];

  const ordersCountBadge = document.getElementById('profile-orders-tab-count');
  if (ordersCountBadge) {
    ordersCountBadge.textContent = userOrders.length;
  }

  if (userOrders.length === 0) {
    ordersListEl.innerHTML = `
      <div style="text-align: center; padding: 32px 16px;">
        <div style="width: 50px; height: 50px; border-radius: 50%; background: var(--bg-main); display: inline-flex; align-items: center; justify-content: center; color: var(--text-muted); font-size: 1.3rem; margin-bottom: 12px;">
          <i class="fas fa-box-open"></i>
        </div>
        <h5 style="font-family: var(--font-heading); font-size: 1.05rem; margin-bottom: 6px;">Aún no realizaste ningún pedido</h5>
        <p style="color: var(--text-secondary); font-size: 0.84rem; max-width: 320px; margin: 0 auto 16px;">
          Elegí tu mate imperial favorito o armá tu pedido mayorista y viví la experiencia Mates Río.
        </p>
        <button class="btn btn-primary" onclick="closeProfileModal(); window.location.href='catalogo.html';" style="font-size: 0.82rem; padding: 9px 18px;">
          <i class="fas fa-store"></i> Explorar Catálogo
        </button>
      </div>
    `;
    return;
  }

  ordersListEl.innerHTML = userOrders.map(ord => {
    const safeId = escapeHtml(ord.id);
    const safeIdAttr = String(ord.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const itemsDisplay = Array.isArray(ord.items)
      ? ord.items.map(it => `${it.quantity || 1}x ${it.name || it.title || 'Producto'}`).join(', ')
      : String(ord.items || '');
    return `
    <div style="background: var(--bg-main); border: 1px solid var(--border-light); border-radius: var(--radius-md); padding: 14px; margin-bottom: 12px;">
      <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 6px;">
        <div>
          <span style="font-weight: 800; font-size: 0.95rem; color: var(--text-main);">Pedido #${safeId} ${ord.isWholesale ? '<small style="font-size:0.7rem;padding:2px 6px;border-radius:4px;background:rgba(255,255,255,0.12);">MAYORISTA</small>' : ''}</span>
          <div style="font-size: 0.76rem; color: var(--text-muted); margin-top: 2px;">
            <i class="far fa-calendar-alt"></i> ${escapeHtml(ord.date || '')}
          </div>
        </div>
        <span style="color: var(--accent-leather); font-size: 1.05rem; font-weight: 800;">${formatARS(ord.total || 0)}</span>
      </div>

      <p style="font-size: 0.82rem; color: var(--text-secondary); margin: 6px 0; line-height: 1.4;">
        <b>Productos:</b> ${escapeHtml(itemsDisplay)}
      </p>

      ${ord.address ? `
        <div style="font-size: 0.78rem; color: var(--text-secondary); margin-bottom: 6px;">
          <i class="fas fa-map-marker-alt" style="color: var(--accent-gold);"></i> <b>Entrega en:</b> ${escapeHtml(ord.address)}
        </div>
      ` : ''}

      <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.78rem; border-top: 1px dashed var(--border-light); padding-top: 8px; margin-top: 6px;">
        <span style="color: #27ae60; font-weight: 700;">
          <i class="fas fa-truck"></i> ${escapeHtml(ord.status || '')}
        </span>
        <button class="btn btn-outline-dark" onclick="startDirectWhatsAppChat('¡Hola Mates Río! Quisiera consultar sobre el estado de mi pedido #${safeIdAttr}')" style="font-size: 0.72rem; padding: 4px 10px;">
          <i class="fab fa-whatsapp"></i> Consultar
        </button>
      </div>
    </div>
  `;
  }).join('');
}

function closeProfileModal() {
  document.getElementById('profile-modal')?.classList.remove('active');
  document.body.style.overflow = '';
}

function switchProfileTab(tab) {
  const panelInfo = document.getElementById('profile-panel-info');
  const panelOrders = document.getElementById('profile-panel-orders');
  const btnInfo = document.getElementById('profile-tab-btn-info');
  const btnOrders = document.getElementById('profile-tab-btn-orders');

  if (tab === 'profile') {
    if (panelInfo) panelInfo.style.display = 'block';
    if (panelOrders) panelOrders.style.display = 'none';
    if (btnInfo) btnInfo.classList.add('active');
    if (btnOrders) btnOrders.classList.remove('active');
  } else if (tab === 'orders') {
    if (panelInfo) panelInfo.style.display = 'none';
    if (panelOrders) panelOrders.style.display = 'block';
    if (btnInfo) btnInfo.classList.remove('active');
    if (btnOrders) btnOrders.classList.add('active');
  }
}

function saveUserLocation(event) {
  if (event) event.preventDefault();
  if (!state.currentUser) {
    showToast("Debes iniciar sesión para guardar tu dirección", "fa-exclamation-circle");
    return;
  }

  const province = document.getElementById('profile-input-province')?.value || '';
  const city = document.getElementById('profile-input-city')?.value || '';
  const address = document.getElementById('profile-input-address')?.value || '';
  const zip = document.getElementById('profile-input-zip')?.value || '';

  state.currentUser.location = { province, city, address, zip };
  localStorage.setItem('mates_rio_user', JSON.stringify(state.currentUser));

  const cpInput = document.getElementById('cart-cp-input');
  if (cpInput && zip) cpInput.value = zip;

  const hint = document.getElementById('profile-location-zone-hint');
  if (hint) {
    hint.textContent = `✓ Ubicación guardada: ${city}, ${province} (CP ${zip})`;
    hint.style.display = 'block';
  }

  showToast("¡Dirección de entrega guardada correctamente!", "fa-check-circle");
}

// ==========================================================================
// QUICK VIEW MODAL
// ==========================================================================
let currentQuickViewProduct = null;
let currentQuickViewColor = null;
let currentQuickViewGallery = [];
let currentQuickViewImgIndex = 0;

function openQuickView(productId) {
  if (typeof PRODUCTS_DATA === 'undefined') return;
  const product = PRODUCTS_DATA.find(p => p.id === productId);
  if (!product) return;
  currentQuickViewProduct = product;

  const modal = document.getElementById('quick-view-modal');
  if (!modal) return;

  const imgEl = document.getElementById('qv-image');
  const titleEl = document.getElementById('qv-title');
  const catEl = document.getElementById('qv-category');
  const priceEl = document.getElementById('qv-price');
  const origPriceEl = document.getElementById('qv-orig-price');
  const descEl = document.getElementById('qv-description');
  const specsEl = document.getElementById('qv-specs');
  const ratingEl = document.getElementById('qv-rating');
  const badgeEl = document.getElementById('qv-badge');
  const qtyInput = document.getElementById('qv-qty');

  if (imgEl) imgEl.src = product.image;
  if (titleEl) titleEl.textContent = product.name;
  if (catEl) catEl.textContent = product.categoryName;
  if (priceEl) {
    priceEl.textContent = formatARS(product.price);
    priceEl.classList.add('qv-price-current');
    priceEl.style.color = '';
  }
  if (origPriceEl) {
    if (product.originalPrice) {
      origPriceEl.textContent = formatARS(product.originalPrice);
      origPriceEl.style.display = 'inline';
    } else {
      origPriceEl.style.display = 'none';
    }
  }
  if (descEl) descEl.textContent = product.description;
  if (qtyInput) {
    qtyInput.value = 1;
    qtyInput.setAttribute('readonly', 'readonly');
  }

  if (ratingEl) {
    ratingEl.innerHTML = `${getStarRatingHtml(product.rating)} <span style="font-size: 0.78rem; color: #888;">(${product.reviewsCount} opiniones)</span>`;
  }

  if (badgeEl) {
    if (product.badge) {
      badgeEl.textContent = product.badge;
      badgeEl.className = `badge-tag ${product.badgeType || 'promo'}`;
      badgeEl.style.display = 'inline-block';
    } else {
      badgeEl.style.display = 'none';
    }
  }

  // Specs
  if (specsEl && product.specs) {
    specsEl.innerHTML = Object.entries(product.specs).map(([key, val]) => `
      <li><b>${capitalizeFirstLetter(key)}:</b> ${val}</li>
    `).join('');
  }

  const btnPersonalize = document.getElementById('qv-btn-personalize');
  if (btnPersonalize) {
    const isMate = product.category === 'mates' || (product.specs && product.specs.virola);
    btnPersonalize.style.display = isMate ? 'flex' : 'none';
  }

  modal.classList.add('active');
  document.body.style.overflow = 'hidden';
}

function capitalizeFirstLetter(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function closeQuickView() {
  document.getElementById('quick-view-modal')?.classList.remove('active');
  document.body.style.overflow = '';
}

function changeQuickViewQty(delta) {
  const q = document.getElementById('qv-qty');
  if (!q) return;
  const current = parseInt(q.value, 10) || 1;
  const next = current + delta;
  if (next >= 1 && next <= 99) {
    q.value = next;
  }
}
window.changeQuickViewQty = changeQuickViewQty;

window.goToPersonalizarMate = goToPersonalizarMate;

function addQuickViewToCart() {
  if (!currentQuickViewProduct) return;
  const qtyInput = document.getElementById('qv-qty');
  const qty = parseInt(qtyInput?.value || 1, 10);
  const colors = Array.isArray(currentQuickViewProduct.colors) ? currentQuickViewProduct.colors.filter(Boolean) : [];
  if (colors.length > 1 && currentQuickViewColor) {
    const colorSlug = currentQuickViewColor.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-');
    const resolved = typeof window.getProductImageForColor === 'function'
      ? window.getProductImageForColor(currentQuickViewProduct, currentQuickViewColor)
      : { src: currentQuickViewProduct.image };
    window.addToCart({
      id: `${currentQuickViewProduct.id}__${colorSlug}`,
      productId: currentQuickViewProduct.id,
      name: `${currentQuickViewProduct.name} (${currentQuickViewColor})`,
      price: currentQuickViewProduct.price,
      image: resolved.src || currentQuickViewProduct.image,
      categoryName: currentQuickViewProduct.categoryName || '',
      quantity: qty,
      selectedColor: currentQuickViewColor
    });
  } else {
    addToCart(currentQuickViewProduct.id, qty);
  }
  closeQuickView();
}

function consultProductWhatsApp() {
  if (!currentQuickViewProduct) return;
  const colorNote = currentQuickViewColor ? ` en color *${currentQuickViewColor}*` : '';
  const msg = `¡Hola Mates Río! Quisiera consultar sobre el producto: *${currentQuickViewProduct.name}*${colorNote} (${formatARS(currentQuickViewProduct.price)}). ¿Tienen stock disponible y me asesoran? ¡Muchas gracias!`;
  const url = `https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(msg)}`;
  window.open(url, '_blank');
}

// ==========================================================================
// FLOATING WHATSAPP & CHAT POPUP
// ==========================================================================
function toggleWhatsAppChat() {
  const popup = document.getElementById('whatsapp-chat-popup');
  if (popup) {
    popup.classList.toggle('active');
  }
}

function startDirectWhatsAppChat(customMessage = null) {
  const msg = customMessage || `¡Hola Mates Río! Estuve viendo la tienda online y quisiera hacer una consulta sobre mates y termos.`;
  const url = `https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(msg)}`;
  window.open(url, '_blank');
}

// ==========================================================================
// MOBILE DRAWER MENU (CON TOGGLE DE APERTURA Y CIERRE EN LAS 3 RAYITAS)
// ==========================================================================
function openMobileDrawer() {
  const drawer = document.getElementById('mobile-nav-drawer');
  const overlay = document.getElementById('mobile-nav-overlay');
  const btn = document.getElementById('mobile-menu-toggle') || document.getElementById('mobile-menu-open-btn') || document.getElementById('mobile-menu-btn');

  if (drawer && drawer.classList.contains('active')) {
    closeMobileDrawer();
    if (btn && typeof btn.blur === 'function') btn.blur();
    return;
  }

  drawer?.classList.add('active');
  overlay?.classList.add('active');
  document.documentElement.classList.add('mobile-drawer-open');
  document.body.classList.add('mobile-drawer-open');
  document.body.style.overflow = 'hidden';
  if (btn && typeof btn.blur === 'function') btn.blur();
}

function closeMobileDrawer() {
  const drawer = document.getElementById('mobile-nav-drawer');
  const overlay = document.getElementById('mobile-nav-overlay');
  const btn = document.getElementById('mobile-menu-toggle') || document.getElementById('mobile-menu-open-btn') || document.getElementById('mobile-menu-btn');

  drawer?.classList.remove('active');
  overlay?.classList.remove('active');
  document.documentElement.classList.remove('mobile-drawer-open');
  document.body.classList.remove('mobile-drawer-open');
  document.body.style.overflow = '';
  if (btn && typeof btn.blur === 'function') btn.blur();
}

function handleMobileAuthClick() {
  if (state.currentUser) {
    return; // Saludo estático cuando hay sesión iniciada
  }
  closeMobileDrawer();
  openAuthModal('login');
}

// Admin Web Product Creator Modals (Redirects to Admin Panel)



// ==========================================================================
// HOW TO CURE TABS SWITCHER
// ==========================================================================
const CURE_GUIDE_DATA = {
  calabaza: [
    { num: "01", title: "Llenar con Yerba Húmeda", desc: "Colocá yerba mate ya usada (húmeda y tibia) hasta el borde del mate. No uses agua hirviendo ya que puede quebrar la calabaza natural." },
    { num: "02", title: "Reposar 24 Horas", desc: "Dejalo reposar por 24 horas completas. Si notás que la yerba absorbió toda la humedad, agregale un chorrito de agua tibia para mantener el proceso." },
    { num: "03", title: "Raspar Suavemente", desc: "Vaciá el mate y con una cuchara sopera raspá suavemente las paredes internas para retirar el hollejo suelto. Enjuagá y tu mate ya está listo." }
  ],
  algarrobo: [
    { num: "01", title: "Untar con Grasa o Aceite", desc: "Untá todo el interior de la madera de algarrobo con manteca, aceite de coco o grasa vacuna para sellar los poros de la madera." },
    { num: "02", title: "Dejar Reposar 48 Horas", desc: "Dejalo en un lugar seco y templado para que la madera absorba los aceites y no se raje con el choque térmico." },
    { num: "03", title: "Lavado Suave", desc: "Enjuagá con agua tibia y jabón neutro, secá con servilleta de papel y cebá tu primera ronda de mate." }
  ],
  cuidados: [
    { num: "01", title: "Vaciado Inmediato", desc: "Nunca dejes la yerba húmeda de un día para el otro adentro del mate para evitar la formación de hongos y moho." },
    { num: "02", title: "Secado Boca Arriba", desc: "Lavá con agua tibia sin detergente y dejalo secar inclinado o boca arriba con una servilleta adentro que absorba la humedad." },
    { num: "03", title: "Cuidado de la Virola", desc: "Secá la virola y la base de alpaca con un paño seco para conservar su brillo artesanal espejo impecable." }
  ]
};

function switchCureTab(type) {
  document.querySelectorAll('.cure-tab-pill').forEach(pill => {
    pill.classList.toggle('active', pill.getAttribute('data-cure-tab') === type);
  });

  const grid = document.getElementById('cure-steps-grid');
  if (!grid || !CURE_GUIDE_DATA[type]) return;

  grid.innerHTML = CURE_GUIDE_DATA[type].map(step => `
    <div class="cure-step-card">
      <div class="step-number">${step.num}</div>
      <h4>${step.title}</h4>
      <p>${step.desc}</p>
    </div>
  `).join('');
}

// ==========================================================================
// APP INITIALIZATION & EVENT LISTENERS
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
  if (typeof window.syncProductsFromStorage === 'function') {
    window.syncProductsFromStorage();
  }
  // 0. Parse URL query parameters (e.g. catalogo.html?categoria=mates or ?buscar=imperial)
  try {
    const urlParams = new URLSearchParams(window.location.search);
    const catParam = urlParams.get('categoria') || urlParams.get('category');
    const searchParam = urlParams.get('buscar') || urlParams.get('q') || urlParams.get('search');
    const focusParam = urlParams.get('focus');

    if (catParam) {
      state.activeCategory = catParam.toLowerCase();
    }
    if (searchParam) {
      state.searchQuery = searchParam;
    }
  } catch (err) {
    console.warn('URL params parsing error:', err);
  }

  // 0.5. Init Theme Mode & Special Occasion Banner
  initThemeMode();
  renderSpecialOccasionBanner();

  // 1. Init Hero Banner Slider
  initSlider();

  // 2. Render Categories
  renderCategoriesGrid();

  // 2.5. Render Subcategory filter bar if category active
  if (state.activeCategory && state.activeCategory !== 'all') {
    renderSubcategoriesFilterBar(state.activeCategory);
  }

  // 3. Render Catalog & Featured Products
  renderProducts();
  renderFeaturedProducts();

  // Apply search query into search input & highlight active category pill if URL set state
  const searchInputInit = document.getElementById('catalog-search-input');
  const clearBtnInit = document.getElementById('search-clear-btn');
  if (searchInputInit && state.searchQuery) {
    searchInputInit.value = state.searchQuery;
    if (clearBtnInit) clearBtnInit.classList.add('visible');
  }

  if (state.activeCategory) {
    document.querySelectorAll('.filter-pill').forEach(pill => {
      const pillCat = pill.getAttribute('data-category');
      const isActive = pillCat === state.activeCategory;
      pill.classList.toggle('active', isActive);
      if (isActive && typeof pill.scrollIntoView === 'function') {
        pill.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }
    });
  }

  try {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('focus') === 'search' && searchInputInit) {
      setTimeout(() => searchInputInit.focus(), 350);
    }
  } catch (e) { }

  // 4. Update Cart & Auth state
  updateCartUI();
  updateAuthUI();

  // 5. Sticky Header Scroll Effect & Scroll Progress Bar
  const header = document.querySelector('.site-header');
  const progressBar = document.getElementById('scroll-progress-bar');
  const backToTopBtn = document.getElementById('back-to-top-btn');

  window.addEventListener('scroll', () => {
    const scrollY = window.scrollY;

    // Header sticky shadow
    if (scrollY > 40) {
      header?.classList.add('scrolled');
    } else {
      header?.classList.remove('scrolled');
    }

    // Scroll progress calculation
    if (progressBar) {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const progress = docHeight > 0 ? (scrollY / docHeight) * 100 : 0;
      progressBar.style.width = `${progress}%`;
    }

    // Back to top button visibility
    if (backToTopBtn) {
      backToTopBtn.classList.toggle('visible', scrollY > 350);
    }
  });

  if (backToTopBtn) {
    backToTopBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // 6. Live Search Input Debounce
  const searchInput = document.getElementById('catalog-search-input');
  const clearBtn = document.getElementById('search-clear-btn');
  let searchTimer = null;

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      clearTimeout(searchTimer);
      state.searchQuery = e.target.value;
      if (clearBtn) {
        clearBtn.classList.toggle('visible', state.searchQuery.length > 0);
      }
      searchTimer = setTimeout(() => {
        renderProducts();
      }, 250);
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      if (searchInput) searchInput.value = '';
      state.searchQuery = '';
      clearBtn.classList.remove('visible');
      renderProducts();
    });
  }

  // 7. Sort & Price Select Listeners
  const sortSelect = document.getElementById('catalog-sort-select');
  if (sortSelect) {
    sortSelect.addEventListener('change', (e) => {
      state.sortBy = e.target.value;
      renderProducts();
    });
  }

  const priceSelect = document.getElementById('catalog-price-select');
  if (priceSelect) {
    priceSelect.addEventListener('change', (e) => {
      state.priceRange = e.target.value;
      renderProducts();
    });
  }

  renderCatalogCategoryPills();
  // 8. Category Filter Pills (solo pills que declaran data-category; evita interceptar chips de promos.html)
  document.querySelectorAll('.filter-pill[data-category]').forEach(pill => {
    if (pill.dataset.catBound) return;
    pill.dataset.catBound = '1';
    pill.addEventListener('click', () => {
      const cat = pill.getAttribute('data-category');
      if (cat) setCategoryFilter(cat);
    });
  });

  // 9. Payment Method radio change updates checkout summary
  document.querySelectorAll('input[name="payment_method"]').forEach(radio => {
    radio.addEventListener('change', () => {
      updateCheckoutSummary();
    });
  });

  // 10. Close dropdowns and popups on document click + Persistencia del Menú "Productos"
  document.querySelectorAll('.nav-item-dropdown').forEach(dropdownWrap => {
    let closeTimer = null;
    const triggerLink = dropdownWrap.querySelector('.nav-link-dropdown-trigger, .nav-dropdown-trigger');
    const menu = dropdownWrap.querySelector('.nav-dropdown-menu');

    const openDropdown = () => {
      if (closeTimer) {
        clearTimeout(closeTimer);
        closeTimer = null;
      }
      dropdownWrap.classList.add('dropdown-open');
    };

    const scheduleCloseDropdown = () => {
      if (dropdownWrap.dataset.pinned === 'true') return;
      if (closeTimer) clearTimeout(closeTimer);
      closeTimer = setTimeout(() => {
        if (dropdownWrap.dataset.pinned !== 'true') {
          dropdownWrap.classList.remove('dropdown-open');
        }
      }, 380);
    };

    dropdownWrap.addEventListener('mouseenter', openDropdown);
    dropdownWrap.addEventListener('mouseleave', scheduleCloseDropdown);
    if (menu) {
      menu.addEventListener('mouseenter', openDropdown);
      menu.addEventListener('mouseleave', scheduleCloseDropdown);
      menu.querySelectorAll('a.nav-dropdown-item').forEach(item => {
        item.addEventListener('click', () => {
          dropdownWrap.dataset.pinned = 'false';
          dropdownWrap.classList.remove('dropdown-open');
        });
      });
    }

    if (triggerLink) {
      triggerLink.addEventListener('click', (e) => {
        // Si el usuario hace click sobre "Productos", fijamos/desfijamos el menú desplegable para que pueda bajar tranquilo
        const isAlreadyPinned = dropdownWrap.dataset.pinned === 'true';
        if (!isAlreadyPinned) {
          e.preventDefault();
          dropdownWrap.dataset.pinned = 'true';
          openDropdown();
        } else {
          dropdownWrap.dataset.pinned = 'false';
          dropdownWrap.classList.remove('dropdown-open');
        }
      });
    }
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.user-btn-wrap')) {
      closeUserDropdown();
    }
    if (!e.target.closest('.floating-whatsapp-container')) {
      document.getElementById('whatsapp-chat-popup')?.classList.remove('active');
    }
    if (!e.target.closest('.nav-item-dropdown')) {
      document.querySelectorAll('.nav-item-dropdown').forEach(d => {
        d.dataset.pinned = 'false';
        d.classList.remove('dropdown-open');
      });
    }
  });

  // 11. Close Modals on Overlay Click or ESC Key
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        overlay.classList.remove('active');
        document.body.style.overflow = '';
      }
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-overlay.active').forEach(m => m.classList.remove('active'));
      closeCartDrawer();
      closeMobileDrawer();
      document.getElementById('whatsapp-chat-popup')?.classList.remove('active');
      closeUserDropdown();
      document.body.style.overflow = '';
    }
  });

  // 12. Newsletter Form
  const newsletterForm = document.getElementById('newsletter-form');
  if (newsletterForm) {
    newsletterForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = document.getElementById('newsletter-email')?.value;
      if (email) {
        showToast('¡Gracias por unirte! Tu cupón de 10% OFF es: MATERIO10');
        newsletterForm.reset();
      }
    });
  }

  // 13. Auto open cart drawer if returning from customizer
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get('openCart') === 'true') {
    setTimeout(() => {
      openCartDrawer();
      showToast('¡Mate personalizado guardado en tu carrito!', 'fa-check-circle');
    }, 350);
  } else if (urlParams.get('openCheckout') === '1' && state.cart && state.cart.length > 0) {
    setTimeout(() => {
      openWebCheckout(true);
      try {
        const cleanUrl = window.location.pathname;
        window.history.replaceState(null, '', cleanUrl);
      } catch (err) {}
    }, 350);
  }

  // 14. Initialize Customizer if container exists and not already handled by dedicated customizer.js
  if (document.getElementById('customizer-mates-grid') && typeof initStudio !== 'function' && typeof initCustomizer === 'function') {
    initCustomizer();
  }
});

// ==========================================================================
// PERSONALIZÁ TU MATE: VIROLA ENGRAVING STUDIO ENGINE
// ==========================================================================
const customizerState = {
  selectedMateId: 'mate-1',
  technique: 'laser', // 'laser' | 'cincelado' | 'fotograbado'
  designTab: 'texto', // 'texto' | 'escudos' | 'criollo' | 'logo'
  text: 'JUAN & SOFÍA',
  font: 'gauchesca', // 'gauchesca' | 'cursiva' | 'serif' | 'sans'
  location: 'frente', // 'frente' | 'ambos' | 'completa'
  selectedGraphicId: null,
  uploadedFileName: null,
  uploadedFileDataUrl: null,
  notes: ''
};

const TECHNIQUES = {
  laser: {
    id: 'laser',
    name: 'Grabado Láser HD (Oscuro)',
    shortName: 'Láser HD',
    finishDesc: 'Contraste negro nítido milimétrico',
    cost: 0
  },
  cincelado: {
    id: 'cincelado',
    name: 'Cincelado Orfebre (Plateado)',
    shortName: 'Cincelado Orfebre',
    finishDesc: 'Bajo relieve esculpido sobre alpaca con brillo artesanal',
    cost: 0
  },
  fotograbado: {
    id: 'fotograbado',
    name: 'Fotograbado Satinado (Gris)',
    shortName: 'Fotograbado Satinado',
    finishDesc: 'Tono gris mate sedoso y sutil',
    cost: 0
  }
};

const FONTS = {
  gauchesca: { id: 'gauchesca', name: 'Gauchesca / Criolla', cssClass: 'font-gauchesca' },
  cursiva: { id: 'cursiva', name: 'Cursiva Elegante', cssClass: 'font-cursiva' },
  serif: { id: 'serif', name: 'Clásica Romana', cssClass: 'font-serif' },
  sans: { id: 'sans', name: 'Moderna Sans', cssClass: 'font-sans' }
};

const LOCATIONS = {
  frente: { id: 'frente', name: 'Frente centrado' },
  ambos: { id: 'ambos', name: 'Frente y Dorso' },
  completa: { id: 'completa', name: 'Vuelta completa' }
};

const GRAPHICS = {
  'none': {
    id: 'none',
    name: 'Sin escudo (Solo texto)',
    category: 'all',
    svg: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>`
  },
  'afa': {
    id: 'afa',
    name: 'AFA 3 Estrellas',
    category: 'escudos',
    svg: `<img src="assets/images/designs/afa.svg" alt="AFA 3 Estrellas" class="graphic-crest-img" />`
  },
  'boca': {
    id: 'boca',
    name: 'Boca Juniors',
    category: 'escudos',
    svg: `<img src="assets/images/designs/boca.svg" alt="Boca Juniors" class="graphic-crest-img" />`
  },
  'river': {
    id: 'river',
    name: 'River Plate',
    category: 'escudos',
    svg: `<img src="assets/images/designs/river.svg" alt="River Plate" class="graphic-crest-img" />`
  },
  'racing': {
    id: 'racing',
    name: 'Racing Club',
    category: 'escudos',
    svg: `<img src="assets/images/designs/racing.svg" alt="Racing Club" class="graphic-crest-img" />`
  },
  'independiente': {
    id: 'independiente',
    name: 'Independiente',
    category: 'escudos',
    svg: `<img src="assets/images/designs/independiente.svg" alt="Independiente" class="graphic-crest-img" />`
  },
  'sanlorenzo': {
    id: 'sanlorenzo',
    name: 'San Lorenzo',
    category: 'escudos',
    svg: `<img src="assets/images/designs/sanlorenzo.svg" alt="San Lorenzo" class="graphic-crest-img" />`
  },
  'belgrano': {
    id: 'belgrano',
    name: 'Belgrano',
    category: 'escudos',
    svg: `<img src="assets/images/designs/belgrano.svg" alt="Belgrano" class="graphic-crest-img" />`
  },
  'talleres': {
    id: 'talleres',
    name: 'Talleres',
    category: 'escudos',
    svg: `<img src="assets/images/designs/talleres.svg" alt="Talleres" class="graphic-crest-img" />`
  },
  'instituto': {
    id: 'instituto',
    name: 'Instituto',
    category: 'escudos',
    svg: `<img src="assets/images/designs/instituto.svg" alt="Instituto" class="graphic-crest-img" />`
  },
  'racingcordoba': {
    id: 'racingcordoba',
    name: 'Racing de Córdoba',
    category: 'escudos',
    svg: `<img src="assets/images/designs/racingcordoba.svg" alt="Racing de Córdoba" class="graphic-crest-img" />`
  },
  'soldemayo': {
    id: 'soldemayo',
    name: 'Sol de Mayo',
    category: 'criollo',
    svg: `<img src="assets/images/designs/soldemayo.svg" alt="Sol de Mayo" class="graphic-crest-img" />`
  },
  'guardapampa': {
    id: 'guardapampa',
    name: 'Guarda Pampa',
    category: 'criollo',
    svg: `<img src="assets/images/designs/guardapampa.svg" alt="Guarda Pampa" class="graphic-crest-img" />`
  },
  'malvinas': {
    id: 'malvinas',
    name: 'Islas Malvinas',
    category: 'criollo',
    svg: `<img src="assets/images/designs/malvinas.svg" alt="Islas Malvinas" class="graphic-crest-img" />`
  },
  'caballo': {
    id: 'caballo',
    name: 'Caballo Criollo',
    category: 'criollo',
    svg: `<img src="assets/images/designs/caballo.svg" alt="Caballo Criollo" class="graphic-crest-img" />`
  },
  'mapa': {
    id: 'mapa',
    name: 'Silueta Argentina',
    category: 'criollo',
    svg: `<img src="assets/images/designs/mapa.svg" alt="Silueta Argentina" class="graphic-crest-img" />`
  }
};

function initCustomizer() {
  renderCustomizerMates();
  renderCustomizerGraphics();
  updateVirolaSimulator();
}

function renderCustomizerMates() {
  const container = document.getElementById('customizer-mates-grid');
  if (!container || typeof PRODUCTS_DATA === 'undefined') return;

  const mates = PRODUCTS_DATA.filter(p => p.category === 'mates');
  if (mates.length === 0) return;

  container.innerHTML = mates.map(mate => {
    const isSelected = customizerState.selectedMateId === mate.id;
    return `
      <div class="custom-mate-card ${isSelected ? 'active' : ''}" id="custom-mate-card-${mate.id}" onclick="selectEngraveMate('${mate.id}')">
        <img src="${mate.image}" alt="${mate.name}" class="custom-mate-thumb" />
        <div class="custom-mate-meta">
          <strong class="custom-mate-name">${mate.name}</strong>
          <span class="custom-mate-virola">${mate.specs?.virola || 'Virola de Alpaca'}</span>
          <span class="custom-mate-price">${formatARS(mate.price)}</span>
        </div>
        <div class="custom-mate-radio"><i class="fas fa-check"></i></div>
      </div>
    `;
  }).join('');
}

function renderCustomizerGraphics() {
  const escudosContainer = document.getElementById('escudos-selector-grid');
  const criollosContainer = document.getElementById('criollos-selector-grid');

  if (escudosContainer) {
    const escudos = Object.values(GRAPHICS).filter(g => g.category === 'escudos' || g.id === 'none');
    escudosContainer.innerHTML = escudos.map(g => {
      const isSelected = customizerState.selectedGraphicId === g.id;
      return `
        <button type="button" class="graphic-btn ${isSelected ? 'active' : ''}" data-graphic-id="${g.id}" onclick="selectGraphic('${g.id}')" title="${g.name}">
          <div class="graphic-svg-wrap">${g.svg}</div>
          <span class="graphic-btn-name">${g.name}</span>
        </button>
      `;
    }).join('');
  }

  if (criollosContainer) {
    const criollos = Object.values(GRAPHICS).filter(g => g.category === 'criollo' || g.id === 'none');
    criollosContainer.innerHTML = criollos.map(g => {
      const isSelected = customizerState.selectedGraphicId === g.id;
      return `
        <button type="button" class="graphic-btn ${isSelected ? 'active' : ''}" data-graphic-id="${g.id}" onclick="selectGraphic('${g.id}')" title="${g.name}">
          <div class="graphic-svg-wrap">${g.svg}</div>
          <span class="graphic-btn-name">${g.name}</span>
        </button>
      `;
    }).join('');
  }
}

function selectEngraveMate(mateId) {
  customizerState.selectedMateId = mateId;
  document.querySelectorAll('.custom-mate-card').forEach(c => {
    c.classList.toggle('active', c.id === `custom-mate-card-${mateId}`);
  });
  updateVirolaSimulator();
}

function selectEngraveTechnique(techId) {
  if (!TECHNIQUES[techId]) return;
  customizerState.technique = techId;
  document.querySelectorAll('.technique-card').forEach(c => {
    c.classList.toggle('active', c.getAttribute('data-technique') === techId);
  });
  updateVirolaSimulator();
}

function switchDesignTab(tabId) {
  customizerState.designTab = tabId;
  document.querySelectorAll('.design-tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-design-tab') === tabId);
  });
  document.querySelectorAll('.design-panel').forEach(panel => {
    panel.classList.toggle('active', panel.id === `design-panel-${tabId}`);
  });
  updateVirolaSimulator();
}

function onCustomTextChange(val) {
  customizerState.text = val.slice(0, 30);
  const countEl = document.getElementById('text-char-count');
  if (countEl) countEl.textContent = `${customizerState.text.length} / 30`;
  updateVirolaSimulator();
}

function clearCustomText() {
  const input = document.getElementById('custom-text-input');
  if (input) input.value = '';
  onCustomTextChange('');
  input?.focus();
}

function selectEngraveFont(fontId) {
  if (!FONTS[fontId]) return;
  customizerState.font = fontId;
  document.querySelectorAll('.font-card').forEach(c => {
    c.classList.toggle('active', c.getAttribute('data-font') === fontId);
  });
  updateVirolaSimulator();
}

function selectLocation(locId) {
  if (!LOCATIONS[locId]) return;
  customizerState.location = locId;
  document.querySelectorAll('.location-pill').forEach(p => {
    p.classList.toggle('active', p.getAttribute('data-loc') === locId);
  });
  updateVirolaSimulator();
}

function selectGraphic(graphicId) {
  if (graphicId === 'none' || customizerState.selectedGraphicId === graphicId) {
    customizerState.selectedGraphicId = null;
  } else {
    customizerState.selectedGraphicId = graphicId;
  }

  document.querySelectorAll('.graphic-btn').forEach(btn => {
    const id = btn.getAttribute('data-graphic-id');
    btn.classList.toggle('active', id === (customizerState.selectedGraphicId || 'none'));
  });

  updateVirolaSimulator();
}

function handleLogoUpload(e) {
  const file = e.target.files?.[0];
  if (!file) return;

  customizerState.uploadedFileName = file.name;

  const reader = new FileReader();
  reader.onload = (event) => {
    customizerState.uploadedFileDataUrl = event.target?.result;
    const previewImg = document.getElementById('engraving-uploaded-preview');
    if (previewImg) previewImg.src = customizerState.uploadedFileDataUrl;

    const chip = document.getElementById('uploaded-logo-chip');
    const chipName = document.getElementById('uploaded-logo-name');
    if (chip && chipName) {
      chipName.textContent = file.name;
      chip.style.display = 'inline-flex';
    }

    updateVirolaSimulator();
    showToast(`Logo "${file.name}" cargado para grabado en virola`, 'fa-check');
  };
  reader.readAsDataURL(file);
}

function removeUploadedLogo() {
  customizerState.uploadedFileName = null;
  customizerState.uploadedFileDataUrl = null;

  const fileInput = document.getElementById('custom-logo-file');
  if (fileInput) fileInput.value = '';

  const chip = document.getElementById('uploaded-logo-chip');
  if (chip) chip.style.display = 'none';

  updateVirolaSimulator();
}

function resetCustomizerForm() {
  customizerState.selectedMateId = 'mate-1';
  customizerState.technique = 'laser';
  customizerState.designTab = 'texto';
  customizerState.text = 'JUAN & SOFÍA';
  customizerState.font = 'gauchesca';
  customizerState.location = 'frente';
  customizerState.selectedGraphicId = null;
  customizerState.uploadedFileName = null;
  customizerState.uploadedFileDataUrl = null;

  const textInput = document.getElementById('custom-text-input');
  if (textInput) textInput.value = 'JUAN & SOFÍA';
  const notesInput = document.getElementById('custom-notes-input');
  if (notesInput) notesInput.value = '';

  removeUploadedLogo();
  renderCustomizerMates();
  renderCustomizerGraphics();
  selectEngraveTechnique('laser');
  selectEngraveFont('gauchesca');
  selectLocation('frente');
  switchDesignTab('texto');
  updateVirolaSimulator();
  showToast('Personalizador restablecido', 'fa-undo');
}

function updateVirolaSimulator() {
  if (typeof PRODUCTS_DATA === 'undefined') return;

  const mate = PRODUCTS_DATA.find(p => p.id === customizerState.selectedMateId) || PRODUCTS_DATA[3];
  if (!mate) return;

  // Mate image & labels
  const simImg = document.getElementById('sim-mate-img');
  const simModelName = document.getElementById('sim-model-name');
  const simMetalType = document.getElementById('sim-metal-type');
  const summaryMateName = document.getElementById('summary-mate-name');
  const summaryTechName = document.getElementById('summary-tech-name');
  const summaryFinalPrice = document.getElementById('summary-final-price');

  if (simImg) simImg.src = mate.image;
  if (simModelName) simModelName.textContent = mate.name;
  if (simMetalType) simMetalType.textContent = mate.specs?.virola || 'Alpaca Maciza Pulida';
  if (summaryMateName) summaryMateName.textContent = mate.name;

  const tech = TECHNIQUES[customizerState.technique] || TECHNIQUES.laser;
  if (summaryTechName) summaryTechName.textContent = tech.name;
  if (summaryFinalPrice) summaryFinalPrice.textContent = formatARS(mate.price);

  // Technique and Location on Mockup Footer
  const simTechLabel = document.getElementById('sim-technique-label');
  const simLocLabel = document.getElementById('sim-location-label');
  if (simTechLabel) simTechLabel.innerHTML = `<i class="fas fa-bolt"></i> Técnica: <b>${tech.name}</b>`;
  if (simLocLabel) simLocLabel.innerHTML = `<i class="fas fa-crosshairs"></i> Ubicación: <b>${LOCATIONS[customizerState.location]?.name || 'Frente'}</b>`;

  // Ring Technique Styling
  const ring = document.getElementById('virola-metallic-ring');
  if (ring) {
    ring.classList.remove('technique-laser', 'technique-cincelado', 'technique-fotograbado');
    ring.classList.add(`technique-${customizerState.technique}`);
  }

  // Text slot
  const textSlot = document.getElementById('engraving-text-slot');
  if (textSlot) {
    textSlot.className = `engraving-text-slot font-${customizerState.font}`;
    textSlot.textContent = customizerState.text || 'TU TEXTO AQUÍ';
  }

  // Graphic slot
  const graphicSlot = document.getElementById('engraving-graphic-slot');
  if (graphicSlot) {
    if (customizerState.selectedGraphicId && GRAPHICS[customizerState.selectedGraphicId]?.svg && customizerState.selectedGraphicId !== 'none') {
      graphicSlot.innerHTML = GRAPHICS[customizerState.selectedGraphicId].svg;
      graphicSlot.style.display = 'block';
    } else {
      graphicSlot.innerHTML = '';
      graphicSlot.style.display = 'none';
    }
  }

  // Uploaded logo slot
  const uploadSlot = document.getElementById('engraving-upload-slot');
  if (uploadSlot) {
    if (customizerState.uploadedFileDataUrl) {
      uploadSlot.style.display = 'block';
    } else {
      uploadSlot.style.display = 'none';
    }
  }
}

// Redirect customer to Personalizá tu Mate dedicated studio page
function goToPersonalizarMate(productId) {
  closeCartDrawer();
  closeQuickView();
  const url = productId ? `personaliza-tu-mate.html?mate=${encodeURIComponent(productId)}` : 'personaliza-tu-mate.html';
  window.location.href = url;
}

// Save customization and add/update in cart
function saveCustomizedMateToCart() {
  if (typeof PRODUCTS_DATA === 'undefined') return;

  const product = PRODUCTS_DATA.find(p => p.id === customizerState.selectedMateId);
  if (!product) return;

  const notesInput = document.getElementById('custom-notes-input');
  const customization = {
    type: customizerState.technique,
    typeName: TECHNIQUES[customizerState.technique]?.name || 'Grabado Láser HD',
    text: (customizerState.text || '').trim(),
    font: customizerState.font,
    fontName: FONTS[customizerState.font]?.name || 'Gauchesca',
    location: customizerState.location,
    locationName: LOCATIONS[customizerState.location]?.name || 'Frente centrado',
    graphicId: customizerState.selectedGraphicId,
    graphicName: GRAPHICS[customizerState.selectedGraphicId]?.name || null,
    uploadedFile: customizerState.uploadedFileName,
    notes: notesInput?.value.trim() || ''
  };

  const existingItem = state.cart.find(item => item.id === product.id);
  if (existingItem) {
    existingItem.customization = customization;
  } else {
    state.cart.push({
      id: product.id,
      name: product.name,
      price: product.price,
      image: product.image,
      categoryName: product.categoryName,
      quantity: 1,
      customization: customization
    });
  }

  saveCart();
  updateCartUI();
  openCartDrawer();

  // Button visual feedback
  const saveBtn = document.getElementById('btn-save-custom-mate');
  if (saveBtn) {
    const originalText = saveBtn.innerHTML;
    saveBtn.innerHTML = `<i class="fas fa-check"></i> ¡Grabado Guardado con Éxito!`;
    saveBtn.style.backgroundColor = '#27ae60';
    setTimeout(() => {
      saveBtn.innerHTML = originalText;
      saveBtn.style.backgroundColor = '';
    }, 2000);
  }

  showToast(`¡Grabado en virola guardado para "${product.name}"!`, 'fa-check-circle');
}

// Secret shortcut trigger: double click on logo or copyright redirects to admin
function handleSecretAdminTrigger() {
  window.location.href = 'admin.html';
}

// ==========================================================================
// AUTH VISUAL EFFECTS: CELEBRATION LOGIN & GENTLE LOGOUT
// ==========================================================================
function playAuthLoginEffect(user, isNew = false) {
  const firstName = user && user.name ? user.name.split(' ')[0] : 'Matero';
  let overlay = document.getElementById('auth-effect-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'auth-effect-overlay';
    overlay.className = 'auth-effect-overlay';
    document.body.appendChild(overlay);
  }

  overlay.innerHTML = `
    <div class="auth-login-card">
      <div class="auth-login-sparkle">
        <i class="fas fa-crown"></i>
      </div>
      <h3 style="font-family: var(--font-heading); font-size: 1.55rem; font-weight: 800; margin-bottom: 8px; color: var(--accent-gold);">
        ${isNew ? '¡Cuenta Creada con Éxito!' : '¡Bienvenido/a a Mates Río!'}
      </h3>
      <p style="font-size: 1.05rem; margin-bottom: 16px; color: #f5f5f7;">
        Hola <b>${firstName}</b>, qué lindo tenerte con nosotros.
      </p>
      <div style="font-size: 0.85rem; color: #a8a8b0; border-top: 1px solid rgba(255,255,255,0.12); padding-top: 12px;">
        <i class="fas fa-shield-alt" style="color: #27ae60;"></i> Tu sesión quedó guardada. Cuando vuelvas a entrar, seguirás conectado/a.
      </div>
    </div>
  `;

  overlay.classList.add('active');

  // Add gold aura animation to user button
  const userBtn = document.getElementById('user-account-btn');
  if (userBtn) {
    userBtn.classList.add('pulse-gold-aura');
    setTimeout(() => userBtn.classList.remove('pulse-gold-aura'), 4000);
  }

  setTimeout(() => {
    overlay.classList.remove('active');
  }, 2200);
}

function playAuthLogoutEffect(name = 'Matero') {
  const firstName = name ? name.split(' ')[0] : 'Matero';
  let overlay = document.getElementById('auth-effect-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'auth-effect-overlay';
    overlay.className = 'auth-effect-overlay';
    document.body.appendChild(overlay);
  }

  overlay.innerHTML = `
    <div class="auth-logout-card">
      <div class="auth-wave-icon">👋</div>
      <h3 style="font-family: var(--font-heading); font-size: 1.45rem; font-weight: 800; margin-bottom: 8px;">
        ¡Hasta pronto, ${firstName}!
      </h3>
      <p style="font-size: 0.95rem; color: #a8a8b0; margin-bottom: 8px;">
        Has cerrado sesión correctamente.
      </p>
      <small style="color: var(--accent-gold); font-size: 0.8rem; font-weight: 600;">
        ¡Te esperamos en tu próxima mateada!
      </small>
    </div>
  `;

  overlay.classList.add('active');

  setTimeout(() => {
    overlay.classList.remove('active');
  }, 2000);
}

// Session Persistence Helper
function saveSessionProgress() {
  try {
    const sessionData = {
      page: window.location.pathname + window.location.search,
      userEmail: state.currentUser ? state.currentUser.email : null,
      savedAt: Date.now()
    };
    localStorage.setItem('mates_rio_last_session', JSON.stringify(sessionData));
  } catch (err) {
    // Ignore storage quota errors
  }
}
window.addEventListener('beforeunload', saveSessionProgress);

// ==========================================================================
// ADMIN DIRECT WEB PRODUCT CREATOR (COMPU Y CELU)
// ==========================================================================
function openAdminAddProductModal() {
  if (!isUserAdmin(state.currentUser)) {
    showToast('Acceso exclusivo para administradores de Mates Río', 'fa-lock');
    return;
  }
  const modal = document.getElementById('admin-add-product-modal');
  if (modal) {
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }
}

function closeAdminAddProductModal() {
  document.getElementById('admin-add-product-modal')?.classList.remove('active');
  document.body.style.overflow = '';
}

function handleAdminCreateProductWeb(e) {
  if (e) e.preventDefault();
  if (!isUserAdmin(state.currentUser)) return;

  const name = document.getElementById('admin-web-name')?.value.trim();
  const category = document.getElementById('admin-web-category')?.value;
  const price = parseInt(document.getElementById('admin-web-price')?.value, 10);
  const origPriceVal = document.getElementById('admin-web-orig-price')?.value;
  const origPrice = origPriceVal ? parseInt(origPriceVal, 10) : null;
  const badge = document.getElementById('admin-web-badge')?.value.trim();
  const badgeType = document.getElementById('admin-web-badge-type')?.value || 'new';
  const imgSelect = document.getElementById('admin-web-img-select')?.value;
  const imgCustom = document.getElementById('admin-web-img-custom')?.value.trim();
  const image = (imgSelect === 'custom' && imgCustom) ? imgCustom : (imgSelect || 'assets/images/prod_mate_imperial.jpg');
  const desc = document.getElementById('admin-web-desc')?.value.trim();
  const stock = parseInt(document.getElementById('admin-web-stock')?.value, 10) || 10;

  if (!name || !category || isNaN(price) || price <= 0 || !desc) {
    showToast('Por favor completá los campos obligatorios', 'fa-exclamation-triangle');
    return;
  }

  const catNamesMap = {
    'mates': 'MATES',
    'promos': 'PROMOS',
    'termos': 'TERMOS',
    'bombillas': 'BOMBILLAS',
    'accesorios': 'ACCESORIOS',
    'yerbas': 'YERBAS',
    'equipos': 'EQUIPOS DE MATE'
  };

  const newProd = {
    id: `prod-custom-${Date.now()}`,
    name: name,
    category: category,
    categoryName: catNamesMap[category] || category.toUpperCase(),
    price: price,
    originalPrice: origPrice && origPrice > price ? origPrice : null,
    badge: badge || (origPrice && origPrice > price ? 'OFERTA' : 'NUEVO'),
    badgeType: badgeType,
    rating: 5.0,
    reviewsCount: 1,
    image: image,
    description: desc,
    specs: {
      material: "Selección artesanal de taller",
      origen: "Río Ceballos, Córdoba, Argentina",
      garantia: "Garantía artesanal Mates Río"
    },
    inStock: stock > 0,
    stock: stock,
    isCustom: true
  };

  // Add to PRODUCTS_DATA
  if (typeof PRODUCTS_DATA !== 'undefined') {
    PRODUCTS_DATA.unshift(newProd);
  }

  // Save to localStorage
  try {
    let customList = JSON.parse(localStorage.getItem('mates_rio_custom_products') || '[]');
    customList.unshift(newProd);
    localStorage.setItem('mates_rio_custom_products', JSON.stringify(customList));

    // Update inventory storage as well
    let inv = JSON.parse(localStorage.getItem('mates_rio_inventory') || '{}');
    inv[newProd.id] = { price: newProd.price, stock: stock, inStock: stock > 0 };
    localStorage.setItem('mates_rio_inventory', JSON.stringify(inv));
  } catch (err) {
    console.error('Error saving custom product:', err);
  }

  // Re-render products if on catalog or promos or index
  if (typeof renderProducts === 'function') {
    renderProducts();
  }

  closeAdminAddProductModal();
  showToast(`¡"${newProd.name}" cargado al catálogo con éxito! 🎉`, 'fa-check-circle');

  // Reset form
  document.getElementById('admin-web-product-form')?.reset();
}

// ==========================================================================
// PROMOS FILTERING ENHANCEMENT
// ==========================================================================
function setPromoSubfilter(subFilter, btnEl) {
  state.promoSubfilter = subFilter;
  document.querySelectorAll('.promos-filter-chips .filter-pill').forEach(btn => {
    btn.classList.remove('active');
  });
  if (btnEl) btnEl.classList.add('active');
  if (typeof renderProducts === 'function') {
    renderProducts();
  }
}

function filterPromosLive() {
  const input = document.getElementById('promos-search-input');
  if (!input) return;
  state.searchQuery = input.value.trim();
  if (typeof renderProducts === 'function') {
    renderProducts();
  }
}



// ==========================================================================
// CATÁLOGO DE PRODUCTOS: COLORES INTERACTIVOS, CARRUSEL AUTOMÁTICO,
// ESTADO "NO TIENE IMAGEN" Y CARGA RÁPIDA
// ==========================================================================
(function () {
  const IMG_CACHE_VER = '20261223';
  window._cardSelectedColors = window._cardSelectedColors || {};

  function withImgVersion(src) {
    if (!src || typeof src !== 'string') return '';
    if (/^assets\/images\/products\/[^?]+$/i.test(src)) {
      return `${src}?v=${IMG_CACHE_VER}`;
    }
    return src;
  }

  function isPromoOrBonifiedBadge(prod) {
    if (!prod || !prod.badge) return false;
    const b = String(prod.badge).toUpperCase();
    return (
      prod.category === 'promos' ||
      b.includes('OFF') ||
      b.includes('%') ||
      b.includes('PROMO') ||
      b.includes('BONIFICADO') ||
      b.includes('AHORR')
    );
  }

  function getDefaultColorForProduct(prod) {
    const colors = Array.isArray(prod && prod.colors) ? prod.colors.filter(Boolean) : [];
    if (colors.length === 0) return null;
    const saved = window._cardSelectedColors[prod.id];
    if (saved && colors.includes(saved)) return saved;
    if (typeof window.getProductImagesForColor === 'function') {
      const firstWithPhoto = colors.find(c => window.getProductImagesForColor(prod, c).hasExact);
      if (firstWithPhoto) return firstWithPhoto;
    }
    return colors[0];
  }

  function resolveCardImages(prod, selectedColor) {
    if (!prod) return [];
    const baseImgs = Array.isArray(prod.images) && prod.images.length > 0
      ? prod.images.filter(Boolean)
      : (prod.image ? [prod.image] : []);
    if (prod.hasRealPhoto === false && baseImgs.length === 0) return [];
    if (selectedColor && typeof window.getProductImagesForColor === 'function') {
      const res = window.getProductImagesForColor(prod, selectedColor);
      if (res.hasExact && res.images.length > 0) {
        return res.images.map(withImgVersion);
      }
    }
    return baseImgs.map(withImgVersion);
  }

  function buildColorSwatchesHtml(prod, activeColor) {
    const colors = Array.isArray(prod.colors) ? prod.colors.filter(Boolean) : [];
    if (colors.length === 0) return '';
    const dotsHtml = colors.map(color => {
      const sw = typeof window.getProductColorSwatch === 'function'
        ? window.getProductColorSwatch(color)
        : { bg: '#111111', border: '#111111' };
      const isAct = color === activeColor;
      const safeColor = escapeHtml(color);
      const safeId = escapeHtml(prod.id);
      return `
        <button
          type="button"
          class="card-color-dot ${isAct ? 'active' : ''}"
          data-color="${safeColor}"
          title="${safeColor}"
          aria-label="Color ${safeColor}"
          aria-pressed="${isAct ? 'true' : 'false'}"
          onclick="event.stopPropagation(); selectCardColor('${safeId}', this.getAttribute('data-color'), this)"
          style="background: ${sw.bg}; border-color: ${sw.border};"
        ></button>
      `;
    }).join('');

    return `
      <div class="card-color-swatches" onclick="event.stopPropagation()" aria-label="Colores disponibles">
        <div class="card-color-dots-list">${dotsHtml}</div>
        <span class="card-color-active-name">${escapeHtml(activeColor || colors[0])}</span>
      </div>
    `;
  }

  function buildCarouselDotsHtml(count, activeIdx = 0) {
    if (count <= 1) return '';
    const maxDots = Math.min(count, 8);
    let html = '';
    for (let i = 0; i < maxDots; i++) {
      html += `<span class="card-carousel-dot ${i === (activeIdx % maxDots) ? 'active' : ''}"></span>`;
    }
    return `<div class="card-carousel-dots" aria-hidden="true">${html}</div>`;
  }

  // Motor liviano de carrusel automático: 1 solo intervalo global + IntersectionObserver
  const visibleCarouselCards = new Set();
  let carouselObserver = null;
  let carouselTickInterval = null;

  function ensureCarouselEngine() {
    if (!carouselObserver && typeof IntersectionObserver !== 'undefined') {
      carouselObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          const card = entry.target;
          if (entry.isIntersecting) {
            visibleCarouselCards.add(card);
            preloadNextCarouselFrame(card);
          } else {
            visibleCarouselCards.delete(card);
          }
        });
      }, { rootMargin: '80px 0px', threshold: 0.15 });
    }

    if (!carouselTickInterval) {
      carouselTickInterval = setInterval(() => {
        if (document.hidden) return;
        visibleCarouselCards.forEach(card => {
          if (!card.isConnected) {
            visibleCarouselCards.delete(card);
            return;
          }
          if (card.dataset.carouselPaused === '1') return;
          const imgs = card._carouselImages;
          if (!Array.isArray(imgs) || imgs.length <= 1) return;
          const nextIdx = ((card._carouselIdx || 0) + 1) % imgs.length;
          setCardCarouselIndex(card, nextIdx);
        });
      }, 3000);
    }
  }

  function preloadNextCarouselFrame(card) {
    const imgs = card && card._carouselImages;
    if (!Array.isArray(imgs) || imgs.length <= 1) return;
    const nextIdx = ((card._carouselIdx || 0) + 1) % imgs.length;
    const nextSrc = imgs[nextIdx];
    if (nextSrc) {
      const pre = new Image();
      pre.src = nextSrc;
    }
  }

  function setCardCarouselIndex(card, newIdx, instant = false) {
    const imgs = card && card._carouselImages;
    if (!Array.isArray(imgs) || imgs.length === 0) return;
    const safeIdx = ((newIdx % imgs.length) + imgs.length) % imgs.length;
    card._carouselIdx = safeIdx;

    const imgEl = card.querySelector('.product-img');
    const nextSrc = imgs[safeIdx];
    if (imgEl && nextSrc && imgEl.getAttribute('src') !== nextSrc) {
      if (instant) {
        imgEl.classList.remove('is-swapping');
        imgEl.src = nextSrc;
      } else {
        imgEl.classList.add('is-swapping');
        setTimeout(() => {
          if (!imgEl.isConnected) return;
          imgEl.src = nextSrc;
          imgEl.classList.remove('is-swapping');
        }, 120);
      }
    }

    const dotsWrap = card.querySelector('.card-carousel-dots');
    if (dotsWrap) {
      const dots = dotsWrap.querySelectorAll('.card-carousel-dot');
      const dotIdx = safeIdx % Math.max(1, dots.length);
      dots.forEach((d, i) => d.classList.toggle('active', i === dotIdx));
    }

    preloadNextCarouselFrame(card);
  }

  function attachCardCarousels(containerEl) {
    if (!containerEl) return;
    ensureCarouselEngine();

    containerEl.querySelectorAll('.product-card').forEach(card => {
      const prodId = card.getAttribute('data-id');
      const prod = (typeof PRODUCTS_DATA !== 'undefined' ? PRODUCTS_DATA : []).find(p => p.id === prodId);
      if (!prod) return;

      const activeColor = window._cardSelectedColors[prodId] || getDefaultColorForProduct(prod);
      const imgs = resolveCardImages(prod, activeColor);
      card._carouselImages = imgs;
      card._carouselIdx = 0;

      if (imgs.length > 1) {
        card.setAttribute('data-carousel', '1');
        if (!card._carouselHoverBound) {
          card._carouselHoverBound = true;
          card.addEventListener('mouseenter', () => { card.dataset.carouselPaused = '1'; });
          card.addEventListener('mouseleave', () => { card.dataset.carouselPaused = '0'; });
        }
        if (carouselObserver) {
          carouselObserver.observe(card);
        } else {
          visibleCarouselCards.add(card);
        }
      }
    });
  }

  window.stepCardCarousel = function (productId, delta, btnEl) {
    const card = btnEl ? btnEl.closest('.product-card') : document.querySelector(`.product-card[data-id="${productId}"]`);
    if (!card || !Array.isArray(card._carouselImages) || card._carouselImages.length <= 1) return;
    setCardCarouselIndex(card, (card._carouselIdx || 0) + delta, false);
  };

  window.selectCardColor = function (productId, colorName, btnEl) {
    if (!productId || !colorName) return;
    window._cardSelectedColors[productId] = colorName;

    const card = btnEl ? btnEl.closest('.product-card') : document.querySelector(`.product-card[data-id="${productId}"]`);
    if (!card) return;

    // Actualizar circulitos activos y etiqueta del color elegido
    card.querySelectorAll('.card-color-dot').forEach(dot => {
      const match = dot.getAttribute('data-color') === colorName;
      dot.classList.toggle('active', match);
      dot.setAttribute('aria-pressed', match ? 'true' : 'false');
    });
    const labelEl = card.querySelector('.card-color-active-name');
    if (labelEl) labelEl.textContent = colorName;

    const prod = (typeof PRODUCTS_DATA !== 'undefined' ? PRODUCTS_DATA : []).find(p => p.id === productId);
    if (!prod) return;

    const newImgs = resolveCardImages(prod, colorName);
    if (newImgs.length > 0) {
      card._carouselImages = newImgs;
      card._carouselIdx = 0;
      const dotsWrap = card.querySelector('.card-carousel-dots');
      if (dotsWrap) {
        dotsWrap.outerHTML = buildCarouselDotsHtml(newImgs.length, 0);
      }
      setCardCarouselIndex(card, 0, true);
      if (newImgs.length > 1) {
        card.setAttribute('data-carousel', '1');
        ensureCarouselEngine();
        if (carouselObserver) carouselObserver.observe(card);
        else visibleCarouselCards.add(card);
      }
    }
  };

  window.addCardProductToCart = function (productId) {
    if (typeof PRODUCTS_DATA === 'undefined') return;
    const prod = PRODUCTS_DATA.find(p => p.id === productId);
    if (!prod) return;
    const colors = Array.isArray(prod.colors) ? prod.colors.filter(Boolean) : [];
    const chosenColor = window._cardSelectedColors[productId] || getDefaultColorForProduct(prod);
    if (colors.length > 0 && chosenColor) {
      const colorSlug = chosenColor.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-');
      const imgs = resolveCardImages(prod, chosenColor);
      window.addToCart({
        id: `${prod.id}__${colorSlug}`,
        productId: prod.id,
        name: `${prod.name} (${chosenColor})`,
        price: prod.price,
        image: imgs[0] || '',
        categoryName: prod.categoryName || '',
        quantity: 1,
        selectedColor: chosenColor
      });
    } else {
      window.addToCart(prod.id, 1);
    }
  };

  function buildProductMediaHtml(prod, imgs, isEager) {
    const showPromoBadge = isPromoOrBonifiedBadge(prod);
    const safeId = escapeHtml(prod.id);
    const safeName = escapeHtml(prod.name);
    const hasPhotos = imgs.length > 0;
    const hasCarousel = imgs.length > 1;

    return `
      <div class="product-image-wrap ${hasPhotos ? '' : 'product-image-wrap--empty'}" onclick="openQuickView('${safeId}')">
        ${hasPhotos ? `
          <img
            src="${imgs[0]}"
            alt="${safeName}"
            class="product-img"
            loading="${isEager ? 'eager' : 'lazy'}"
            decoding="async"
            ${isEager ? 'fetchpriority="high"' : ''}
          />
          ${hasCarousel ? `
            <button type="button" class="card-carousel-arrow card-carousel-prev" onclick="event.stopPropagation(); stepCardCarousel('${safeId}', -1, this)" aria-label="Foto anterior">
              <i class="fas fa-chevron-left"></i>
            </button>
            <button type="button" class="card-carousel-arrow card-carousel-next" onclick="event.stopPropagation(); stepCardCarousel('${safeId}', 1, this)" aria-label="Foto siguiente">
              <i class="fas fa-chevron-right"></i>
            </button>
            ${buildCarouselDotsHtml(imgs.length, 0)}
          ` : ''}
        ` : `
          <div class="product-no-image-box" aria-label="Producto sin imagen cargada">
            <i class="far fa-image"></i>
            <span>No tiene imagen</span>
          </div>
        `}
        ${showPromoBadge ? `
          <div class="product-badges">
            <span class="badge-tag promo">${escapeHtml(prod.badge)}</span>
          </div>
        ` : ''}
        <button type="button" class="quick-view-btn" onclick="event.stopPropagation(); openQuickView('${safeId}')">
          <i class="far fa-eye"></i> Ver Ficha
        </button>
      </div>
    `;
  }

  window.renderProducts = function () {
    if (typeof window.syncProductsFromStorage === 'function') {
      window.syncProductsFromStorage();
    }
    const container = document.getElementById('products-grid');
    if (!container || typeof PRODUCTS_DATA === 'undefined') return;

    let products = [...PRODUCTS_DATA];

    // 1. Category Filter
    if (state.activeCategory && state.activeCategory !== 'all') {
      if (state.activeCategory === 'promos') {
        const directPromos = products.filter(p => p.category === 'promos' || isPromoOrBonifiedBadge(p) || (p.originalPrice && p.originalPrice > p.price));
        products = directPromos.length > 0 ? directPromos : products.filter(p => p.featured || p.category === 'equipos' || p.category === 'mates');
      } else {
        products = products.filter(p => p.category === state.activeCategory);
      }
    }

    // 1.2 Subcategory Filter
    if (state.activeSubcategory && state.activeSubcategory !== 'all') {
      products = products.filter(p => cleanStr(p.subcategory) === cleanStr(state.activeSubcategory));
    }

    // 1.5 Promo subfilter
    if (state.promoSubfilter && state.promoSubfilter !== 'all') {
      const sub = cleanStr(state.promoSubfilter);
      if (sub === 'under-80k') {
        products = products.filter(p => Number(p.price || 0) <= 80000);
      } else {
        products = products.filter(p =>
          cleanStr(p.name).includes(sub) ||
          cleanStr(p.description).includes(sub) ||
          cleanStr(p.badge).includes(sub) ||
          cleanStr(p.categoryName).includes(sub)
        );
      }
    }

    // 2. Search Query Filter (insensible a tildes y mayúsculas)
    if (state.searchQuery && state.searchQuery.trim() !== '') {
      const q = cleanStr(state.searchQuery);
      products = products.filter(p =>
        cleanStr(p.name).includes(q) ||
        cleanStr(p.description).includes(q) ||
        cleanStr(p.categoryName).includes(q) ||
        cleanStr(p.subcategory).includes(q)
      );
    }

    // 3. Price Range Filter (soporta rangos actuales y legados)
    if (state.priceRange === 'under-40k') {
      products = products.filter(p => p.price < 40000);
    } else if (state.priceRange === '40k-70k') {
      products = products.filter(p => p.price >= 40000 && p.price <= 70000);
    } else if (state.priceRange === 'over-70k') {
      products = products.filter(p => p.price > 70000);
    } else if (state.priceRange === 'under-25k') {
      products = products.filter(p => p.price <= 25000);
    } else if (state.priceRange === '25k-45k') {
      products = products.filter(p => p.price > 25000 && p.price <= 45000);
    } else if (state.priceRange === 'over-45k') {
      products = products.filter(p => p.price > 45000);
    }

    // 4. Sort
    if (state.sortBy === 'price-asc' || state.sortBy === 'price-low') {
      products.sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0));
    } else if (state.sortBy === 'price-desc' || state.sortBy === 'price-high') {
      products.sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0));
    } else if (state.sortBy === 'name-asc') {
      products.sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'es'));
    } else if (state.sortBy === 'rating') {
      products.sort((a, b) => (Number(b.rating) || 4.8) - (Number(a.rating) || 4.8));
    }

    // Actualizar ambos posibles contadores (fix definitivo de "Cargando productos...")
    const countLabel = `Mostrando <b>${products.length}</b> ${products.length === 1 ? 'producto' : 'productos'}`;
    const countElA = document.getElementById('results-count');
    const countElB = document.getElementById('catalog-results-count');
    if (countElA) countElA.innerHTML = countLabel;
    if (countElB) countElB.innerHTML = countLabel;

    const clearLink = document.getElementById('clear-filters-link');
    const isFiltered = state.activeCategory !== 'all' ||
      (state.activeSubcategory && state.activeSubcategory !== 'all') ||
      (state.searchQuery && state.searchQuery.trim().length > 0) ||
      state.priceRange !== 'all';
    if (clearLink) clearLink.classList.toggle('visible', isFiltered);

    if (products.length === 0) {
      container.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 60px 20px;">
          <i class="fas fa-search" style="font-size: 2.5rem; color: var(--text-muted); margin-bottom: 16px;"></i>
          <h3 style="font-family: var(--font-heading); font-size: 1.3rem; margin-bottom: 8px;">No encontramos productos</h3>
          <p style="color: var(--text-secondary); max-width: 400px; margin: 0 auto;">
            Probá buscando con otros términos o restableciendo los filtros del catálogo.
          </p>
          <button class="btn btn-primary" style="margin-top: 20px;" onclick="resetFilters()">
            <i class="fas fa-redo"></i> Ver todos los productos
          </button>
        </div>
      `;
      return;
    }

    container.innerHTML = products.map((prod, idx) => {
      const activeColor = getDefaultColorForProduct(prod);
      if (activeColor) window._cardSelectedColors[prod.id] = activeColor;
      const imgs = resolveCardImages(prod, activeColor);
      const swatchesHtml = buildColorSwatchesHtml(prod, activeColor);
      const safeId = escapeHtml(prod.id);
      const safeName = escapeHtml(prod.name);

      return `
        <div class="product-card" data-id="${safeId}">
          ${buildProductMediaHtml(prod, imgs, idx < 8)}

          <div class="product-info">
            <h4 class="product-title" onclick="openQuickView('${safeId}')" title="${safeName}">${safeName}</h4>
            ${swatchesHtml}

            <div class="product-pricing">
              <div class="product-price-row">
                <span class="product-price">${formatARS(prod.price)}</span>
                ${prod.originalPrice && prod.originalPrice > prod.price ? `<span class="product-original-price">${formatARS(prod.originalPrice)}</span>` : ''}
              </div>
              ${prod.transferPrice && prod.transferPrice < prod.price ? `
                <div class="transfer-discount-text" style="font-size: 0.76rem; color: #16a34a; font-weight: 700; margin-top: 3px;">
                  ${formatARS(prod.transferPrice)} por transferencia
                </div>
              ` : ''}
            </div>

            <div class="product-actions">
              <button class="add-to-cart-btn" id="btn-add-${safeId}" onclick="addCardProductToCart('${safeId}')">
                <i class="fas fa-shopping-bag"></i> Agregar al Carrito
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    attachCardCarousels(container);
  };

  // Enriquecer también Productos Destacados del Inicio con circulitos de colores y carrusel automático
  const _baseRenderFeatured = window.renderFeaturedProducts;
  window.renderFeaturedProducts = function () {
    const container = document.getElementById('featured-products-grid');
    if (!container || typeof PRODUCTS_DATA === 'undefined') {
      if (typeof _baseRenderFeatured === 'function') _baseRenderFeatured();
      return;
    }
    if (typeof window.syncProductsFromStorage === 'function') {
      window.syncProductsFromStorage();
    }

    let featured = PRODUCTS_DATA.filter(p => p.featured === true || p.isFeatured === true);
    if (featured.length === 0) {
      featured = PRODUCTS_DATA.filter(p => ['mate-imp-liso', 'mate-imp-cincelado', 'termo-media-manija-acero'].includes(p.id));
    }
    const displayProds = featured.slice(0, 3);

    container.innerHTML = displayProds.map(prod => {
      const activeColor = getDefaultColorForProduct(prod);
      if (activeColor) window._cardSelectedColors[prod.id] = activeColor;
      const imgs = resolveCardImages(prod, activeColor);
      const swatchesHtml = buildColorSwatchesHtml(prod, activeColor);
      const installmentPrice = Math.round(prod.price / 3);
      const transferPrice = prod.transferPrice || Math.round(prod.price * (1 - (CONFIG.transferDiscountRate || 0.10)));
      const transferPct = prod.price > 0 ? Math.round((1 - transferPrice / prod.price) * 100) : 10;
      const subcatDisplay = prod.subcategory ? ` • <span style="color: var(--accent-gold);">${escapeHtml(prod.subcategory)}</span>` : '';
      const safeId = escapeHtml(prod.id);
      const safeName = escapeHtml(prod.name);
      const hasPhotos = imgs.length > 0;
      const hasCarousel = imgs.length > 1;

      return `
        <div class="product-card featured-product-card" data-id="${safeId}">
          <div class="product-image-wrap ${hasPhotos ? '' : 'product-image-wrap--empty'}" onclick="openQuickView('${safeId}')">
            ${hasPhotos ? `
              <img src="${imgs[0]}" alt="${safeName}" class="product-img" loading="eager" decoding="async" />
              ${hasCarousel ? `
                <button type="button" class="card-carousel-arrow card-carousel-prev" onclick="event.stopPropagation(); stepCardCarousel('${safeId}', -1, this)" aria-label="Foto anterior">
                  <i class="fas fa-chevron-left"></i>
                </button>
                <button type="button" class="card-carousel-arrow card-carousel-next" onclick="event.stopPropagation(); stepCardCarousel('${safeId}', 1, this)" aria-label="Foto siguiente">
                  <i class="fas fa-chevron-right"></i>
                </button>
                ${buildCarouselDotsHtml(imgs.length, 0)}
              ` : ''}
            ` : `
              <div class="product-no-image-box">
                <i class="far fa-image"></i>
                <span>No tiene imagen</span>
              </div>
            `}
            <div class="product-badges">
              <span class="badge-tag featured" style="background: #10b981; color: #ffffff; font-weight: 800; display: inline-flex; align-items: center; gap: 4px;">
                <i class="fas fa-star" style="font-size: 0.7rem;"></i> DESTACADO
              </span>
              ${prod.badge ? `<span class="badge-tag ${prod.badgeType || 'promo'}">${escapeHtml(prod.badge)}</span>` : ''}
            </div>
            <button type="button" class="quick-view-btn" onclick="event.stopPropagation(); openQuickView('${safeId}')">
              <i class="far fa-eye"></i> Vista Rápida
            </button>
          </div>

          <div class="product-info featured-product-info">
            <span class="product-category-meta">${escapeHtml(prod.categoryName || (prod.category ? prod.category.toUpperCase() : 'GENERAL'))}${subcatDisplay}</span>
            <h4 class="product-title" onclick="openQuickView('${safeId}')" title="${safeName}">${safeName}</h4>
            ${swatchesHtml}

            <div class="product-pricing">
              <div class="product-price-row">
                <span class="product-price">${formatARS(prod.price)}</span>
                ${prod.originalPrice ? `<span class="product-original-price">${formatARS(prod.originalPrice)}</span>` : ''}
              </div>
              <div class="installments-text">
                <i class="far fa-credit-card"></i> 3 cuotas sin interés de ${formatARS(installmentPrice)}
              </div>
              <div class="transfer-discount-text">
                <strong>${formatARS(transferPrice)}</strong> con transferencia (${transferPct}% OFF)
              </div>
            </div>

            <div class="product-actions featured-product-actions">
              <button class="add-to-cart-btn featured-add-btn" id="btn-featured-add-${safeId}" onclick="addCardProductToCart('${safeId}')">
                <i class="fas fa-shopping-bag"></i> Agregar al Carrito
              </button>
              ${(prod.category === 'mates' || prod.category === 'termos') ? `
                <a href="personaliza-tu-mate.html?producto=${prod.category === 'termos' ? 'termo' : 'mate'}" class="btn btn-secondary featured-engrave-btn" title="Personalizar con grabado láser">
                  <i class="fas fa-wand-magic-sparkles" style="color: var(--accent-gold);"></i> Grabar
                </a>
              ` : ''}
            </div>
          </div>
        </div>
      `;
    }).join('');

    attachCardCarousels(container);
  };

  // Vista Rápida mejorada: Galería sincronizada por color (en orden de Drive) + estado "No tiene imagen"
  window.openQuickView = function (productId) {
    if (typeof window.syncProductsFromStorage === 'function') {
      window.syncProductsFromStorage();
    }
    if (typeof PRODUCTS_DATA === 'undefined') return;
    const baseProductId = String(productId || '').split('__')[0];
    const product = PRODUCTS_DATA.find(p => p.id === productId || p.id === baseProductId);
    if (!product) return;
    currentQuickViewProduct = product;

    const colors = Array.isArray(product.colors) ? product.colors.filter(Boolean) : [];
    currentQuickViewColor = getDefaultColorForProduct(product);

    const modal = document.getElementById('quick-view-modal');
    if (!modal) return;

    const imgEl = document.getElementById('qv-image');
    const titleEl = document.getElementById('qv-title');
    const catEl = document.getElementById('qv-category');
    const priceEl = document.getElementById('qv-price');
    const origPriceEl = document.getElementById('qv-orig-price');
    const descEl = document.getElementById('qv-description');
    const specsEl = document.getElementById('qv-specs');
    const ratingEl = document.getElementById('qv-rating');
    const badgeEl = document.getElementById('qv-badge');
    const qtyInput = document.getElementById('qv-qty');

    let syncColorButtonsUI = () => {};
    let renderGalleryState = () => {};
    let rebuildGalleryForColor = () => {};

    if (imgEl) {
      imgEl.style.objectFit = 'contain';
      const mediaCol = imgEl.closest('.qv-media-col') || imgEl.parentElement;
      if (mediaCol) {
        mediaCol.classList.add('qv-media-col');

        const oldThumbs = mediaCol.querySelector('.qv-thumbs-bar');
        if (oldThumbs) oldThumbs.remove();

        let stage = mediaCol.querySelector('.qv-stage');
        if (!stage) {
          stage = document.createElement('div');
          stage.className = 'qv-stage';
          mediaCol.insertBefore(stage, imgEl);
          stage.appendChild(imgEl);

          const noImgBox = document.createElement('div');
          noImgBox.className = 'qv-no-image-box';
          noImgBox.innerHTML = '<i class="far fa-image"></i><span>No tiene imagen</span>';
          noImgBox.style.display = 'none';
          stage.appendChild(noImgBox);

          const prevBtn = document.createElement('button');
          prevBtn.type = 'button';
          prevBtn.className = 'qv-nav-btn qv-nav-prev';
          prevBtn.setAttribute('aria-label', 'Foto anterior');
          prevBtn.innerHTML = '<i class="fas fa-chevron-left"></i>';
          stage.appendChild(prevBtn);

          const nextBtn = document.createElement('button');
          nextBtn.type = 'button';
          nextBtn.className = 'qv-nav-btn qv-nav-next';
          nextBtn.setAttribute('aria-label', 'Foto siguiente');
          nextBtn.innerHTML = '<i class="fas fa-chevron-right"></i>';
          stage.appendChild(nextBtn);

          const counterBadge = document.createElement('span');
          counterBadge.className = 'qv-counter-badge';
          stage.appendChild(counterBadge);

          let touchStartX = 0;
          stage.addEventListener('touchstart', (ev) => {
            if (ev.touches && ev.touches.length === 1) touchStartX = ev.touches[0].clientX;
          }, { passive: true });
          stage.addEventListener('touchend', (ev) => {
            if (!ev.changedTouches || currentQuickViewGallery.length <= 1) return;
            const dx = ev.changedTouches[0].clientX - touchStartX;
            if (Math.abs(dx) > 36 && typeof stage._stepGallery === 'function') {
              stage._stepGallery(dx < 0 ? 1 : -1);
            }
          }, { passive: true });
        }

        let noImgBox = stage.querySelector('.qv-no-image-box');
        if (!noImgBox) {
          noImgBox = document.createElement('div');
          noImgBox.className = 'qv-no-image-box';
          noImgBox.innerHTML = '<i class="far fa-image"></i><span>No tiene imagen</span>';
          noImgBox.style.display = 'none';
          stage.appendChild(noImgBox);
        }

        let angleStrip = mediaCol.querySelector('.qv-angle-strip');
        if (!angleStrip) {
          angleStrip = document.createElement('div');
          angleStrip.className = 'qv-angle-strip';
          mediaCol.appendChild(angleStrip);
        }

        const prevBtn = stage.querySelector('.qv-nav-prev');
        const nextBtn = stage.querySelector('.qv-nav-next');
        const counterBadge = stage.querySelector('.qv-counter-badge');

        renderGalleryState = () => {
          const hasPhotos = currentQuickViewGallery.length > 0;
          const hasMultiplePhotos = currentQuickViewGallery.length > 1;

          if (!hasPhotos) {
            imgEl.style.display = 'none';
            imgEl.removeAttribute('src');
            noImgBox.style.display = 'flex';
            if (counterBadge) counterBadge.style.display = 'none';
            if (prevBtn) prevBtn.style.display = 'none';
            if (nextBtn) nextBtn.style.display = 'none';
            angleStrip.style.display = 'none';
            angleStrip.innerHTML = '';
            return;
          }

          noImgBox.style.display = 'none';
          imgEl.style.display = 'block';
          const src = currentQuickViewGallery[currentQuickViewImgIndex] || currentQuickViewGallery[0];
          if (src) {
            imgEl.classList.add('qv-img-swapping');
            setTimeout(() => {
              imgEl.src = src;
              imgEl.classList.remove('qv-img-swapping');
            }, 50);
          }
          if (counterBadge) {
            counterBadge.style.display = hasMultiplePhotos ? 'inline-flex' : 'none';
            counterBadge.textContent = `${currentQuickViewImgIndex + 1} / ${currentQuickViewGallery.length}`;
          }
          if (prevBtn) prevBtn.style.display = hasMultiplePhotos ? 'flex' : 'none';
          if (nextBtn) nextBtn.style.display = hasMultiplePhotos ? 'flex' : 'none';

          angleStrip.querySelectorAll('.qv-angle-thumb').forEach((b, idx) => {
            b.classList.toggle('active', idx === currentQuickViewImgIndex);
          });
        };

        rebuildGalleryForColor = (colorName) => {
          const imgs = resolveCardImages(product, colorName);
          currentQuickViewGallery = Array.from(new Set(imgs));
          currentQuickViewImgIndex = 0;

          const hasMultiplePhotos = currentQuickViewGallery.length > 1;
          if (hasMultiplePhotos) {
            angleStrip.style.display = 'flex';
            angleStrip.innerHTML = currentQuickViewGallery.map((src, i) => `
              <button type="button" class="qv-angle-thumb ${i === 0 ? 'active' : ''}" data-idx="${i}" aria-label="Ver foto ${i + 1}">
                <img src="${src}" alt="${escapeHtml(product.name)} foto ${i + 1}" />
                <span class="qv-angle-num">${i + 1}</span>
              </button>
            `).join('');
            angleStrip.querySelectorAll('.qv-angle-thumb').forEach(btn => {
              btn.addEventListener('click', () => {
                currentQuickViewImgIndex = parseInt(btn.getAttribute('data-idx'), 10) || 0;
                renderGalleryState();
              });
            });
          } else {
            angleStrip.style.display = 'none';
            angleStrip.innerHTML = '';
          }

          if (currentQuickViewGallery.length > 0) {
            noImgBox.style.display = 'none';
            imgEl.style.display = 'block';
            imgEl.src = currentQuickViewGallery[0];
          }
          renderGalleryState();
        };

        const stepGallery = (delta) => {
          if (currentQuickViewGallery.length <= 1) return;
          currentQuickViewImgIndex = (currentQuickViewImgIndex + delta + currentQuickViewGallery.length) % currentQuickViewGallery.length;
          renderGalleryState();
        };
        stage._stepGallery = stepGallery;

        if (prevBtn) prevBtn.onclick = () => stepGallery(-1);
        if (nextBtn) nextBtn.onclick = () => stepGallery(1);

        rebuildGalleryForColor(currentQuickViewColor);
      }
    }

    if (titleEl) titleEl.textContent = product.name;
    if (catEl) catEl.textContent = product.categoryName || '';
    if (priceEl) priceEl.textContent = formatARS(product.price);
    if (origPriceEl) {
      if (product.originalPrice && product.originalPrice > product.price) {
        origPriceEl.textContent = formatARS(product.originalPrice);
        origPriceEl.style.display = 'inline';
      } else {
        origPriceEl.style.display = 'none';
      }
    }
    if (descEl) descEl.textContent = product.description || '';
    if (qtyInput) qtyInput.value = 1;

    if (ratingEl) {
      ratingEl.innerHTML = '';
      ratingEl.style.display = 'none';
    }

    if (badgeEl) {
      if (isPromoOrBonifiedBadge(product)) {
        badgeEl.textContent = product.badge;
        badgeEl.className = 'badge-tag promo';
        badgeEl.style.display = 'inline-block';
      } else {
        badgeEl.style.display = 'none';
      }
    }

    if (specsEl) {
      if (product.specs && typeof product.specs === 'object') {
        const entries = Object.entries(product.specs)
          .filter(([key]) => {
            if (colors.length > 0 && key.toLowerCase().includes('color')) return false;
            return true;
          })
          .slice(0, 3);
        specsEl.innerHTML = entries.map(([key, val]) => `
          <li><b>${capitalizeFirstLetter(key)}:</b> ${val}</li>
        `).join('');
        specsEl.style.display = entries.length > 0 ? 'flex' : 'none';
      } else {
        specsEl.innerHTML = '';
        specsEl.style.display = 'none';
      }

      let colorBlock = specsEl.parentElement?.querySelector('.qv-color-picker-block');
      if (!colorBlock && specsEl.parentElement) {
        colorBlock = document.createElement('div');
        colorBlock.className = 'qv-color-picker-block';
        specsEl.insertAdjacentElement('afterend', colorBlock);
      }

      if (colorBlock) {
        if (colors.length > 0) {
          colorBlock.style.display = 'block';
          colorBlock.innerHTML = `
            <div class="qv-color-picker-head">
              <span class="qv-color-picker-label">Color seleccionado:</span>
              <strong id="qv-selected-color-label">${escapeHtml(currentQuickViewColor || colors[0])}</strong>
            </div>
            <div class="qv-color-options-grid">
              ${colors.map(color => {
                const sw = typeof window.getProductColorSwatch === 'function'
                  ? window.getProductColorSwatch(color)
                  : { bg: '#111111', border: '#111111' };
                const resolved = typeof window.getProductImageForColor === 'function'
                  ? window.getProductImageForColor(product, color)
                  : { src: '', hasExact: false };
                const isAct = color === currentQuickViewColor;
                const safeColor = escapeHtml(color);
                if (resolved.hasExact && resolved.src) {
                  return `
                    <button type="button" class="qv-color-option-btn has-thumb ${isAct ? 'active' : ''}" data-color="${safeColor}" title="${safeColor}">
                      <span class="qv-color-thumb-wrap">
                        <img src="${withImgVersion(resolved.src)}" alt="${escapeHtml(product.name)} ${safeColor}" />
                      </span>
                      <span class="qv-color-opt-meta">
                        <span class="qv-color-opt-dot" style="background: ${sw.bg}; border-color: ${sw.border};"></span>
                        <span class="qv-color-opt-name">${safeColor}</span>
                      </span>
                    </button>
                  `;
                }
                return `
                  <button type="button" class="qv-color-option-btn is-pill ${isAct ? 'active' : ''}" data-color="${safeColor}" title="${safeColor}">
                    <span class="qv-color-opt-dot" style="background: ${sw.bg}; border-color: ${sw.border};"></span>
                    <span class="qv-color-opt-name">${safeColor}</span>
                  </button>
                `;
              }).join('')}
            </div>
          `;

          syncColorButtonsUI = () => {
            const lbl = colorBlock.querySelector('#qv-selected-color-label');
            if (lbl) lbl.textContent = currentQuickViewColor || '';
            colorBlock.querySelectorAll('.qv-color-option-btn').forEach(b => {
              b.classList.toggle('active', b.getAttribute('data-color') === currentQuickViewColor);
            });
          };

          colorBlock.querySelectorAll('.qv-color-option-btn').forEach(btn => {
            btn.addEventListener('click', () => {
              const chosenColor = btn.getAttribute('data-color');
              if (!chosenColor) return;
              currentQuickViewColor = chosenColor;
              window._cardSelectedColors[product.id] = chosenColor;
              syncColorButtonsUI();
              rebuildGalleryForColor(chosenColor);
            });
          });
        } else {
          colorBlock.style.display = 'none';
          colorBlock.innerHTML = '';
        }
      }
    }

    const btnPersonalize = document.getElementById('qv-btn-personalize');
    if (btnPersonalize) {
      const isCustomizable = product.category === 'mates' || product.category === 'termos' || product.id.includes('caja') || (product.specs && product.specs.virola);
      btnPersonalize.style.display = isCustomizable ? 'flex' : 'none';
    }

    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  };

  // Soporte en addToCart tanto para ID de producto como para objeto personalizado / variante de color
  const _origAddToCart = window.addToCart;
  window.addToCart = function (productOrId, quantity = 1) {
    if (productOrId && typeof productOrId === 'object') {
      normalizeRetailCart();
      const customItem = productOrId;
      const baseId = getBaseProductIdForCart(customItem);
      const prod = getCatalogProductForCartItem(customItem);
      const colors = Array.isArray(prod?.colors) ? prod.colors.filter(Boolean) : [];
      const addQty = Math.max(1, Number(customItem.quantity) || 1);
      const chosenColor = customItem.selectedColor || (colors.length > 0 ? colors[0] : null);
      const itemId = prod ? prod.id : (customItem.id || ('custom_' + Date.now()));

      const existing = state.cart.find(i => (prod && (i.id === prod.id || getBaseProductIdForCart(i) === prod.id)) || i.id === itemId);
      if (existing) {
        if (colors.length > 0 && chosenColor) {
          existing.colorBreakdown = getColorBreakdownForItem(existing, prod) || {};
          existing.colorBreakdown[chosenColor] = (Number(existing.colorBreakdown[chosenColor]) || 0) + addQty;
          existing.quantity = Object.values(existing.colorBreakdown).reduce((s, q) => s + (Number(q) || 0), 0);
          existing.selectedColor = chosenColor;
          if (customItem.image) existing.image = customItem.image;
        } else {
          existing.quantity += addQty;
        }
        if (customItem.customization) {
          const batches = getCartItemCustomBatches(existing);
          batches.push({
            ...customItem.customization,
            id: customItem.customization.id || ('cust_' + Date.now()),
            color: chosenColor || 'Estándar',
            quantity: addQty
          });
          existing.customizations = batches;
          existing.customization = batches[0] || null;
          syncItemCustomBatchesLimits(existing, prod);
        }
      } else {
        const cleanName = prod ? prod.name : (customItem.name || 'Producto Personalizado');
        const newEntry = {
          id: itemId,
          productId: prod ? prod.id : (customItem.productId || baseId),
          name: cleanName,
          price: Number(customItem.price) || (prod ? prod.price : 46500),
          image: customItem.image || (prod ? prod.image : ''),
          categoryName: (prod && prod.categoryName) || customItem.categoryName || 'PERSONALIZADO',
          quantity: addQty,
          selectedColor: chosenColor,
          colorBreakdown: (colors.length > 0 && chosenColor) ? { [chosenColor]: addQty } : null,
          customizations: customItem.customization ? [{
            ...customItem.customization,
            id: customItem.customization.id || ('cust_' + Date.now()),
            color: chosenColor || 'Estándar',
            quantity: addQty
          }] : [],
          customization: customItem.customization || null
        };
        state.cart.push(newEntry);
      }
      lastAddedProductId = itemId;
      saveCart();
      updateCartUI();
      showToast(`¡"${prod ? prod.name : customItem.name}" agregado al carrito!`, 'fa-shopping-bag');
      openCartDrawer();
      return;
    }
    return _origAddToCart(productOrId, quantity);
  };
})();

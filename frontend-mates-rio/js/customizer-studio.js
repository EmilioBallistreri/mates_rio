// ==========================================================================
// MATES RÍO: ESTUDIO DE PERSONALIZACIÓN PROFESIONAL 360°
// Motor CAD estilo Ribbon (Word / Paint) con visualización 2D CNC y 3D 360°
// Soporte para Mates Imperiales, Termos de Acero y Cajas Materas Premium.
// Libertad absoluta de textos, tipografías, íconos y logos sin restricciones.
// ==========================================================================

const STUDIO_CONFIG = {
  cx: 250,
  cy: 250,
  rInner: 162,   // Boca interior calabaza real
  rRing: 197,    // Centro exacto del metal (radio medio virola)
  rOuter: 232,   // Corona de alpaca maciza (ancho 70px real)
  minScale: 0.15,
  maxScale: 12.0 // Libertad total de escala: puede abarcar toda la superficie
};

// Catálogo de Productos Personalizables
const PRODUCTS_CATALOG = {
  mate: {
    id: 'mate',
    name: 'Mate Imperial',
    defaultModel: 'mate-imp-liso',
    surfaceName: 'Corona de Alpaca Maciza (Ancho 70mm)',
    models: [
      { id: 'mate-imp-liso', name: 'Mate Imperial Liso', price: 69200, image: 'assets/images/products/imp_liso/1.jpg' },
      { id: 'mate-camionero-liso', name: 'Mate Camionero Liso', price: 64800, image: 'assets/images/products/mate_camioneros_liso/1.jpg' },
      { id: 'mate-torp-liso-uruguayo', name: 'Mate Torpedo Liso Uruguayo', price: 98200, image: 'assets/images/products/torp_torpedo_liso_uruguayo/1.jpg' }
    ]
  },
  termo: {
    id: 'termo',
    name: 'Termo de Acero Inoxidable',
    defaultModel: 'termo-media-manija-acero',
    surfaceName: 'Cuerpo Cilíndrico Acero Inox 1L (Grabado 360°)',
    models: [
      { id: 'termo-media-manija-acero', name: 'Termo Media Manija Acero', price: 41100, image: 'assets/images/products/termo_media_manija_acero/1.jpg' },
      { id: 'termo-media-manija-negro', name: 'Termo Media Manija Negro', price: 49600, image: 'assets/images/products/termo_media_manija_negro/1.jpg' }
    ]
  },
  caja: {
    id: 'caja',
    name: 'Caja de presentación',
    defaultModel: 'eq-acc-caja-presentacion',
    surfaceName: 'Frente de Caja de Presentación Vertical (Grabado Blanco)',
    models: [
      { id: 'eq-acc-caja-presentacion', name: 'Caja de Presentación Personalizable', price: 16400, image: '', images: [], hasRealPhoto: false }
    ]
  }
};

// Estado central del estudio
const studio = {
  activeProduct: 'mate', // 'mate' | 'termo' | 'caja'
  activeRibbonTab: 'text', // 'product' | 'text' | 'icons' | 'upload' | 'lines' | 'finish'
  viewMode: '2d', // '2d' | '360'
  flowStep: 'product', // 'product' | 'model' | 'editor'
  editorSection: 'custom', // 'custom' | 'templates'
  templateSubView: 'categories', // 'categories' | 'gallery'
  flowMode: 'custom',
  flowOrder: 'product-first',
  pendingTemplate: null, // { prodKey, tplId, name, file, subtitle, is360, isImageTemplate }
  activeModelSubcat: 'all',
  selectedTemplateCategory: null,
  activeTemplateId: null,
  activeTemplateName: null,
  templateFixedRings: null, // { rOuter, rInner } cuando una plantilla de mate fija sus 2 círculos
  rotation360: 0,
  isAutoRotating: false,
  autoRotateTimer: null,
  
  selectedMateId: 'mate-1',
  metalFinish: 'alpaca', // 'alpaca' | 'acero'
  purchaseType: 'web', // 'web' | 'local'
  circularLines: 'doble', // 'no' | 'simple' | 'doble'
  
  // Opciones de asistencia CAD
  snappingEnabled: false,
  clipToMetal: false,
  activeGuides: { v: false, h: false, ring: false, angle: null },

  // Capas de personalización (textos, escudos, logos e imágenes)
  activeItemId: null,
  items: [],

  // Preferencias
  selectedFont: 'Cinzel',
  activeCategory: 'deportes',
  notes: '',

  // Transformación interactiva en 2D
  dragMode: null, // 'move' | 'scale' | 'rotate'
  dragItemId: null,
  dragStart: { x: 0, y: 0, itemX: 0, itemY: 0, itemAngle: 0, itemRadius: 197, itemScale: 1, itemRotation: 0, pointerAngle: 0 },

  // Interacción orbital 360°
  is360Dragging: false,
  pitch360: 20,
  drag360StartX: 0,
  drag360StartY: 0,
  drag360StartAngle: 0,
  drag360StartPitch: 20,
  drag360Mode: null, // 'camera' | 'item'
  drag360ItemId: null,
  drag360ItemStartX: 0,
  drag360ItemStartY: 0,
  drag360ItemStartAngle: 0,
  drag360ItemStartPos: { x: 250, y: 250 },
  projected360Items: []
};

// Helper para generar emojis estilo WhatsApp en formato SVG vectorial limpio
function makeEmojiSvgDataUrl(emojiChar) {
  const svgStr = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text x="50" y="54" font-size="68" text-anchor="middle" dominant-baseline="central" font-family="'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif">${emojiChar}</text></svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svgStr);
}

// Biblioteca de Diseños Vectoriales
const VECTOR_CATEGORIES = {
  deportes: {
    name: '🏆 Escudos Deportivos',
    items: [
      { id: 'afa', name: 'AFA 3 Estrellas', file: 'assets/images/designs/afa.svg' },
      { id: 'boca', name: 'Boca Juniors', file: 'assets/images/designs/boca.svg' },
      { id: 'river', name: 'River Plate', file: 'assets/images/designs/river.svg' },
      { id: 'central', name: 'Rosario Central', file: 'assets/images/designs/central.svg' },
      { id: 'newells', name: "Newell's Old Boys", file: 'assets/images/designs/newells.svg' },
      { id: 'racing', name: 'Racing Club', file: 'assets/images/designs/racing.svg' },
      { id: 'independiente', name: 'Independiente', file: 'assets/images/designs/independiente.svg' },
      { id: 'sanlorenzo', name: 'San Lorenzo', file: 'assets/images/designs/sanlorenzo.svg' },
      { id: 'belgrano', name: 'Belgrano de Córdoba', file: 'assets/images/designs/belgrano.svg' },
      { id: 'talleres', name: 'Talleres de Córdoba', file: 'assets/images/designs/talleres.svg' },
      { id: 'instituto', name: 'Instituto ACC', file: 'assets/images/designs/instituto.svg' },
      { id: 'racingcordoba', name: 'Racing de Córdoba', file: 'assets/images/designs/racingcordoba.svg' }
    ]
  },
  criollo: {
    name: '🇦🇷 Motivos Criollos & Tradición',
    items: [
      { id: 'soldemayo', name: 'Sol de Mayo', file: 'assets/images/designs/soldemayo.svg' },
      { id: 'escarapela', name: 'Escarapela Argentina', file: 'assets/images/designs/escarapela.svg' },
      { id: 'ceibo', name: 'Flor de Ceibo Nacional', file: 'assets/images/designs/ceibo.svg' },
      { id: 'mate_icono', name: 'Mate Tradicional Imperial', file: 'assets/images/designs/mate.svg' },
      { id: 'cruz', name: 'Cruz Criolla Gauchesca', file: 'assets/images/designs/cruz.svg' },
      { id: 'caballo', name: 'Caballo Criollo', file: 'assets/images/designs/caballo.svg' },
      { id: 'guardapampa', name: 'Guarda Pampa', file: 'assets/images/designs/guardapampa.svg' },
      { id: 'malvinas', name: 'Islas Malvinas', file: 'assets/images/designs/malvinas.svg' },
      { id: 'mapa', name: 'Silueta Argentina', file: 'assets/images/designs/mapa.svg' }
    ]
  },
  fauna: {
    name: '🦅 Fauna & Naturaleza',
    items: [
      { id: 'condor', name: 'Cóndor Andino', file: 'assets/images/designs/condor.svg' },
      { id: 'hornero', name: 'Hornero Nacional', file: 'assets/images/designs/hornero.svg' },
      { id: 'carpincho', name: 'Carpincho', file: 'assets/images/designs/carpincho.svg' },
      { id: 'guanaco', name: 'Guanaco Criollo', file: 'assets/images/designs/guanaco.svg' },
      { id: 'ciervo', name: 'Ciervo de los Pantanos', file: 'assets/images/designs/ciervo.svg' }
    ]
  },
  emojis: {
    name: '😊 Emojis WhatsApp',
    items: [
      { id: 'emoji_mate', name: 'Mate 🧉', file: makeEmojiSvgDataUrl('🧉') },
      { id: 'emoji_corazon', name: 'Corazón ❤️', file: makeEmojiSvgDataUrl('❤️') },
      { id: 'emoji_fuego', name: 'Fuego 🔥', file: makeEmojiSvgDataUrl('🔥') },
      { id: 'emoji_estrella', name: 'Estrella ⭐', file: makeEmojiSvgDataUrl('⭐') },
      { id: 'emoji_corona', name: 'Corona 👑', file: makeEmojiSvgDataUrl('👑') },
      { id: 'emoji_trofeo', name: 'Trofeo 🏆', file: makeEmojiSvgDataUrl('🏆') },
      { id: 'emoji_futbol', name: 'Fútbol ⚽', file: makeEmojiSvgDataUrl('⚽') },
      { id: 'emoji_sol', name: 'Sol ☀️', file: makeEmojiSvgDataUrl('☀️') },
      { id: 'emoji_luna', name: 'Luna 🌙', file: makeEmojiSvgDataUrl('🌙') },
      { id: 'emoji_destellos', name: 'Destellos ✨', file: makeEmojiSvgDataUrl('✨') },
      { id: 'emoji_manos', name: 'Manos 🙌', file: makeEmojiSvgDataUrl('🙌') },
      { id: 'emoji_aplausos', name: 'Aplausos 👏', file: makeEmojiSvgDataUrl('👏') },
      { id: 'emoji_apreton', name: 'Amistad 🤝', file: makeEmojiSvgDataUrl('🤝') },
      { id: 'emoji_fuerza', name: 'Fuerza 💪', file: makeEmojiSvgDataUrl('💪') },
      { id: 'emoji_brindis', name: 'Brindis 🥂', file: makeEmojiSvgDataUrl('🥂') },
      { id: 'emoji_fiesta', name: 'Fiesta 🎉', file: makeEmojiSvgDataUrl('🎉') },
      { id: 'emoji_trebol', name: 'Trébol 🍀', file: makeEmojiSvgDataUrl('🍀') },
      { id: 'emoji_infinito', name: 'Infinito ♾️', file: makeEmojiSvgDataUrl('♾️') },
      { id: 'emoji_musica', name: 'Música 🎵', file: makeEmojiSvgDataUrl('🎵') },
      { id: 'emoji_huella', name: 'Huellas 🐾', file: makeEmojiSvgDataUrl('🐾') },
      { id: 'emoji_perro', name: 'Perro 🐶', file: makeEmojiSvgDataUrl('🐶') },
      { id: 'emoji_gato', name: 'Gato 🐱', file: makeEmojiSvgDataUrl('🐱') },
      { id: 'emoji_mundo', name: 'Mundo 🌎', file: makeEmojiSvgDataUrl('🌎') },
      { id: 'emoji_avion', name: 'Viajes ✈️', file: makeEmojiSvgDataUrl('✈️') },
      { id: 'emoji_ancla', name: 'Ancla ⚓', file: makeEmojiSvgDataUrl('⚓') },
      { id: 'emoji_rayo', name: 'Rayo ⚡', file: makeEmojiSvgDataUrl('⚡') },
      { id: 'emoji_diamante', name: 'Diamante 💎', file: makeEmojiSvgDataUrl('💎') },
      { id: 'emoji_sonrisa', name: 'Sonrisa 😊', file: makeEmojiSvgDataUrl('😊') },
      { id: 'emoji_enamorado', name: 'Enamorado 😍', file: makeEmojiSvgDataUrl('😍') },
      { id: 'emoji_festejo', name: 'Festejo 🥳', file: makeEmojiSvgDataUrl('🥳') }
    ]
  },
  plantillas: {
    name: '📐 Plantillas',
    items: [
      {
        id: 'tpl_papa_leon_xiv',
        isTemplate: true,
        templateId: 'tpl_papa_leon_xiv',
        name: 'Papa León XIV',
        subtitle: 'Plantilla Completa Editable',
        file: 'assets/images/designs/papa_leon/thumb_papa_leon.png'
      }
    ]
  },
  simbolos: {
    name: '✨ Símbolos & Formas',
    items: [
      { id: 'corona', name: 'Corona Imperial', file: 'assets/images/designs/corona.svg' },
      { id: 'laurel', name: 'Corona de Laureles', file: 'assets/images/designs/laurel.svg' },
      { id: 'estrella_fed', name: 'Estrella Federal', file: 'assets/images/designs/estrella_fed.svg' },
      { id: 'infinito', name: 'Infinito Eterno', file: 'assets/images/designs/infinito.svg' },
      { id: 'corazon', name: 'Corazón de Gaucho', file: 'assets/images/designs/corazon.svg' }
    ]
  }
};

// 50 Tipografías Orfebres Diferentes
const GOOGLE_FONTS = [
  { id: 'Cinzel', name: 'Cinzel' },
  { id: 'Cinzel Decorative', name: 'Cinzel Decorative' },
  { id: 'Playfair Display', name: 'Playfair Display' },
  { id: 'Cormorant Garamond', name: 'Cormorant Garamond' },
  { id: 'Lora', name: 'Lora' },
  { id: 'Montserrat', name: 'Montserrat' },
  { id: 'Lato', name: 'Lato' },
  { id: 'Dancing Script', name: 'Dancing Script' },
  { id: 'Great Vibes', name: 'Great Vibes' },
  { id: 'Alex Brush', name: 'Alex Brush' },
  { id: 'Parisienne', name: 'Parisienne' },
  { id: 'Pinyon Script', name: 'Pinyon Script' },
  { id: 'Sacramento', name: 'Sacramento' },
  { id: 'Satisfy', name: 'Satisfy' },
  { id: 'Italianno', name: 'Italianno' },
  { id: 'Rochester', name: 'Rochester' },
  { id: 'Marck Script', name: 'Marck Script' },
  { id: 'Abril Fatface', name: 'Abril Fatface' },
  { id: 'Bebas Neue', name: 'Bebas Neue' },
  { id: 'Outfit', name: 'Outfit' },
  { id: 'Poppins', name: 'Poppins' },
  { id: 'Oswald', name: 'Oswald' },
  { id: 'Rye', name: 'Rye' },
  { id: 'Pirata One', name: 'Pirata One' },
  { id: 'UnifrakturMaguntia', name: 'UnifrakturMaguntia' },
  { id: 'Merriweather', name: 'Merriweather' },
  { id: 'EB Garamond', name: 'EB Garamond' },
  { id: 'Libre Baskerville', name: 'Libre Baskerville' },
  { id: 'Bodoni Moda', name: 'Bodoni Moda' },
  { id: 'Prata', name: 'Prata' },
  { id: 'DM Serif Display', name: 'DM Serif Display' },
  { id: 'Rozha One', name: 'Rozha One' },
  { id: 'Yeseva One', name: 'Yeseva One' },
  { id: 'Ultra', name: 'Ultra' },
  { id: 'Alfa Slab One', name: 'Alfa Slab One' },
  { id: 'Righteous', name: 'Righteous' },
  { id: 'Fredoka', name: 'Fredoka' },
  { id: 'Pacifico', name: 'Pacifico' },
  { id: 'Lobster', name: 'Lobster' },
  { id: 'Caveat', name: 'Caveat' },
  { id: 'Kaushan Script', name: 'Kaushan Script' },
  { id: 'Courgette', name: 'Courgette' },
  { id: 'Allura', name: 'Allura' },
  { id: 'Tangerine', name: 'Tangerine' },
  { id: 'Yellowtail', name: 'Yellowtail' },
  { id: 'Cookie', name: 'Cookie' },
  { id: 'Amatic SC', name: 'Amatic SC' },
  { id: 'Permanent Marker', name: 'Permanent Marker' },
  { id: 'Shadows Into Light', name: 'Shadows Into Light' },
  { id: 'Indie Flower', name: 'Indie Flower' }
];

// ==========================================================================
// 1. INICIALIZACIÓN DEL ESTUDIO
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
  initStudioEngine();
});

function initStudioEngine() {
  // 1. Sincronizar modelos reales (Mates y Termos) desde el catálogo de la tienda
  syncCatalogModelsIntoStudio();

  // 1.2 Detectar producto y/o modelo de URL si existe (?producto=termo, ?product=termo o ?mate=mate-imp-liso)
  const urlParams = new URLSearchParams(window.location.search);
  const prodFromUrl = (urlParams.get('producto') || urlParams.get('product') || urlParams.get('categoria') || urlParams.get('tipo') || '').toLowerCase();
  const rawMateFromUrl = urlParams.get('mate') || urlParams.get('id') || '';
  const mateFromUrl = rawMateFromUrl.replace(/_custom_\d+$/, '').replace(/__[a-z0-9_-]+$/i, '');
  if (prodFromUrl && PRODUCTS_CATALOG[prodFromUrl]) {
    studio.activeProduct = prodFromUrl;
  }
  if (mateFromUrl) {
    // Detectar automáticamente si el ID corresponde a un Termo, Caja o Mate del catálogo
    if (PRODUCTS_CATALOG.termo.models.some(m => m.id === mateFromUrl)) {
      studio.activeProduct = 'termo';
    } else if (PRODUCTS_CATALOG.caja.models.some(m => m.id === mateFromUrl)) {
      studio.activeProduct = 'caja';
    } else if (PRODUCTS_CATALOG.mate.models.some(m => m.id === mateFromUrl)) {
      studio.activeProduct = 'mate';
    }
    studio.selectedMateId = mateFromUrl;
  } else {
    const activeModels = PRODUCTS_CATALOG[studio.activeProduct]?.models || [];
    if (activeModels.length > 0 && !activeModels.some(m => m.id === studio.selectedMateId)) {
      studio.selectedMateId = activeModels[0].id;
    }
  }

  // 2. Renderizar componentes del Ribbon
  loadDynamicCustomizerAssets();
  renderProductSelectorCardsUI();
  renderModelsDropdown();
  renderRibbonFontDropdown();
  renderRibbonQuickDesigns('deportes');
  renderModalCatalogGrid('all');

  // 3. Cargar plantilla inicial por defecto si está vacío
  if (studio.items.length === 0) {
    applyDefaultProductTemplate();
  }

  // 4. Iniciar eventos del lienzo y carrusel de diseños
  initCanvasInteraction();
  initCanvasDragDrop();
  if (typeof initRibbonCarouselEvents === 'function') initRibbonCarouselEvents();
  init360CanvasEvents();

  // 5. Renderizado inicial
  renderVirolaCanvas();
  renderTextLayersUI();
  updateStageBadge();
  updatePriceDisplay();

  // 6. Inicializar flujo simplificado de 2 pasos (Paso 1: Tipo -> Paso 2: Producto -> Personalización [Propia | Plantillas])
  const modeFromUrl = urlParams.get('mode') || urlParams.get('modo');
  const colorFromUrl = urlParams.get('color') || '';
  const qtyFromUrl = parseInt(urlParams.get('qty') || '0', 10) || 0;

  // Detectar si viene desde el selector de personalización de un carrito (Minorista o Mayorista B2B)
  studio.pendingCartCustom = null;
  try {
    const rawPending = localStorage.getItem('mates_rio_pending_cart_custom');
    if (rawPending) {
      const parsed = JSON.parse(rawPending);
      const isFresh = parsed && (!parsed.ts || (Date.now() - parsed.ts) < 2 * 60 * 60 * 1000);
      const matchesUrl = parsed && (modeFromUrl === 'retail' || modeFromUrl === 'b2b') && (!mateFromUrl || parsed.productId === mateFromUrl);
      if (isFresh && matchesUrl) {
        studio.pendingCartCustom = {
          ...parsed,
          color: colorFromUrl || parsed.color || 'Estándar',
          quantity: qtyFromUrl > 0 ? qtyFromUrl : (Number(parsed.quantity) || 1)
        };
        if (studio.pendingCartCustom.mode === 'b2b') {
          studio.purchaseType = 'wholesale';
        }
        renderStudioCartContextBanner();
      } else if (!isFresh) {
        localStorage.removeItem('mates_rio_pending_cart_custom');
      }
    }
  } catch (e) { }

  if (modeFromUrl === 'templates' || modeFromUrl === 'plantillas') {
    studio.editorSection = 'templates';
    studio.templateSubView = 'categories';
    studio.selectedTemplateCategory = null;
    goToStudioFlowStep('editor', { skipScroll: true });
  } else if (modeFromUrl === 'editor' || modeFromUrl === 'custom' || modeFromUrl === 'retail' || modeFromUrl === 'b2b' || mateFromUrl) {
    studio.editorSection = 'custom';
    goToStudioFlowStep('editor', { skipScroll: true });
  } else if (prodFromUrl) {
    studio.editorSection = 'custom';
    goToStudioFlowStep('model', { skipScroll: true });
  } else {
    studio.editorSection = 'custom';
    goToStudioFlowStep('product', { skipScroll: true });
  }
}

function renderStudioCartContextBanner() {
  const existing = document.getElementById('mr-studio-cart-context-bar');
  if (existing) existing.remove();
  const pending = studio.pendingCartCustom;
  if (!pending) return;

  const isB2B = pending.mode === 'b2b';
  const colorTxt = (pending.color && pending.color !== 'Estándar') ? ` · Color ${pending.color}` : '';
  const bar = document.createElement('div');
  bar.id = 'mr-studio-cart-context-bar';
  bar.className = 'mr-studio-cart-context-bar';
  bar.innerHTML = `
    <div class="mr-studio-cart-context-left">
      <span class="mr-studio-cart-context-pill">${isB2B ? 'Carrito Mayorista B2B' : 'Mi Carrito'}</span>
      <span>Personalizando <strong>${pending.quantity} ${pending.quantity === 1 ? 'unidad' : 'unidades'}</strong> de <strong>${pending.productName || studio.selectedMateId}</strong>${colorTxt}</span>
    </div>
    <button type="button" class="mr-studio-cart-context-cancel" onclick="cancelStudioCartContext()">Cancelar y volver</button>
  `;
  const mainEl = document.querySelector('main') || document.body;
  mainEl.insertBefore(bar, mainEl.firstChild);
}

window.cancelStudioCartContext = function () {
  const pending = studio.pendingCartCustom;
  try { localStorage.removeItem('mates_rio_pending_cart_custom'); } catch (e) { }
  studio.pendingCartCustom = null;
  if (pending && pending.mode === 'b2b') {
    window.location.href = 'mayorista.html?openCart=1';
  } else if (pending && pending.returnUrl && pending.returnUrl !== 'personaliza-tu-mate.html') {
    window.location.href = `${pending.returnUrl}?openCart=1`;
  } else {
    document.getElementById('mr-studio-cart-context-bar')?.remove();
  }
};

// ==========================================================================
// 2. NAVEGACIÓN Y TABS DEL RIBBON (WORD / PAINT CAD)
// ==========================================================================
function switchRibbonTab(tabKey) {
  if (typeof closeRibbonCategoryDropdown === 'function') closeRibbonCategoryDropdown();
  studio.activeRibbonTab = tabKey;
  
  // Actualizar botones de pestaña
  document.querySelectorAll('.ribbon-tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-tab') === tabKey);
  });

  // Mostrar panel correspondiente
  document.querySelectorAll('.ribbon-tab-panel').forEach(panel => {
    panel.classList.toggle('active', panel.getAttribute('data-panel') === tabKey);
  });

  if (tabKey === 'templates') {
    renderRibbonTemplatesForActiveProduct();
  }

  // Cerrar dropdown de fuentes si estuviera abierto
  if (typeof closeRibbonFontDropdown === 'function') closeRibbonFontDropdown();
}

function openTemplatesRibbonTab() {
  if (typeof switchEditorSection === 'function') {
    switchEditorSection('templates');
  }
}

// Compatibilidad con llamadas legacy
function switchStudioTab(tabKey) {
  switchRibbonTab(tabKey);
}

function positionRibbonFontDropdown() {
  const fontDropdown = document.getElementById('ribbon-font-dropdown');
  const btn = document.getElementById('ribbon-font-select-btn');
  if (!fontDropdown || !btn || !fontDropdown.classList.contains('open')) return;

  const rect = btn.getBoundingClientRect();
  const dropW = Math.min(290, Math.max(220, window.innerWidth - 20));
  const left = Math.max(10, Math.min(rect.left, window.innerWidth - dropW - 10));
  const bottomReserve = window.innerWidth <= 768 ? 80 : 16;
  const spaceBelow = window.innerHeight - rect.bottom - bottomReserve;
  const maxH = Math.max(180, Math.min(360, spaceBelow));

  fontDropdown.style.width = `${dropW}px`;
  fontDropdown.style.left = `${left}px`;
  fontDropdown.style.top = `${rect.bottom + 8}px`;
  fontDropdown.style.maxHeight = `${maxH}px`;
}

function closeRibbonFontDropdown() {
  const fontDropdown = document.getElementById('ribbon-font-dropdown');
  if (fontDropdown) {
    fontDropdown.classList.remove('open');
    fontDropdown.style.display = 'none';
  }
}

// Alternar dropdown de fuentes (PORTAL EN BODY + POSICIÓN FIJA RESPONSIVA)
function toggleRibbonFontDropdown() {
  const fontDropdown = document.getElementById('ribbon-font-dropdown');
  const btn = document.getElementById('ribbon-font-select-btn');
  if (!fontDropdown || !btn) return;

  const isOpen = fontDropdown.classList.contains('open');
  if (isOpen) {
    closeRibbonFontDropdown();
  } else {
    if (typeof closeRibbonCategoryDropdown === 'function') closeRibbonCategoryDropdown();
    if (fontDropdown.parentNode !== document.body) {
      document.body.appendChild(fontDropdown);
    }
    renderRibbonFontDropdown();
    fontDropdown.style.display = 'block';
    fontDropdown.classList.add('open');
    positionRibbonFontDropdown();

    if (!window._ribbonFontDropdownListenersBound) {
      window._ribbonFontDropdownListenersBound = true;
      window.addEventListener('resize', positionRibbonFontDropdown, { passive: true });
      window.addEventListener('scroll', closeRibbonFontDropdown, { passive: true });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeRibbonFontDropdown();
      });
    }
  }
}
window.closeRibbonFontDropdown = closeRibbonFontDropdown;

function renderRibbonFontDropdown() {
  const container = document.getElementById('ribbon-font-dropdown');
  if (!container) return;

  container.innerHTML = `
    <div style="padding: 6px 10px 10px; border-bottom: 1px solid #e4e4e7; margin-bottom: 6px; display: flex; align-items: center; justify-content: space-between;">
      <span style="font-size: 0.76rem; font-weight: 800; color: var(--accent-gold); text-transform: uppercase; letter-spacing: 0.8px;">
        <i class="fas fa-font" style="margin-right: 6px;"></i>Tipografías Orfebres
      </span>
      <span style="font-size: 0.68rem; color: var(--text-muted);">${GOOGLE_FONTS.length} estilos</span>
    </div>
    ${GOOGLE_FONTS.map(f => {
      const isSel = studio.selectedFont === f.id;
      return `
        <div class="ribbon-font-item ${isSel ? 'selected' : ''}" 
             onclick="selectStudioFont('${f.id}')" 
             style="font-family: '${f.id}', serif;">
          <div style="display: flex; flex-direction: column;">
            <span style="font-size: 0.95rem; font-weight: 700;">${f.name}</span>
            <span style="font-size: 0.72rem; opacity: 0.65; letter-spacing: 0.5px;">Mates Río 1810</span>
          </div>
          ${isSel ? '<i class="fas fa-check" style="color: #ffffff; font-size: 0.85rem;"></i>' : ''}
        </div>
      `;
    }).join('')}
  `;
}

function selectStudioFont(fontId) {
  studio.selectedFont = fontId;
  const activeText = studio.items.find(i => i.id === studio.activeItemId && i.type === 'text');
  if (activeText) {
    activeText.font = fontId;
  }

  // Actualizar badge visible en el botón del Ribbon
  const badge = document.getElementById('active-text-font-badge');
  if (badge) {
    badge.textContent = fontId;
    badge.style.fontFamily = `'${fontId}', serif`;
  }

  // Cerrar dropdown
  const fontDropdown = document.getElementById('ribbon-font-dropdown');
  if (fontDropdown) {
    fontDropdown.classList.remove('open');
    fontDropdown.style.display = 'none';
  }

  renderRibbonFontDropdown();
  renderVirolaCanvas();
  renderTextLayersUI();
  if (studio.viewMode === '360') render360Canvas();
  showNotificationToast(`Tipografía aplicada: ${fontId}`, 'fa-font');
}

// ==========================================================================
// 3. ELECCIÓN DE PRODUCTO: MATE, TERMO O CAJA (ITEM 6)
// ==========================================================================
function switchActiveProduct(prodKey) {
  if (!PRODUCTS_CATALOG[prodKey]) return;
  studio.activeProduct = prodKey;
  studio.templateFixedRings = null;
  const prodDef = PRODUCTS_CATALOG[prodKey];
  studio.selectedMateId = prodDef.defaultModel;

  // Actualizar Cards interactivas
  renderProductSelectorCardsUI();

  // Actualizar botones de producto en el Ribbon
  document.querySelectorAll('[data-prod-btn]').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-prod-btn') === prodKey);
  });

  // Actualizar Dropdown de modelos
  renderModelsDropdown();
  updateStageBadge();
  updatePriceDisplay();
  renderRibbonTemplatesForActiveProduct();

  // Adaptar o rebalancear elementos
  autoCenterAndBalanceVirola();
  renderVirolaCanvas();
  if (studio.viewMode === '360') render360Canvas();

  showNotificationToast(`Personalizando: ${prodDef.name}`, 'fa-cube');
}

function renderProductSelectorCardsUI() {
  document.querySelectorAll('.prod-select-card').forEach(card => {
    const p = card.getAttribute('data-product');
    card.classList.toggle('active', p === studio.activeProduct);
  });
  document.querySelectorAll('.editor-prod-pill').forEach(pill => {
    const p = pill.getAttribute('data-editor-prod');
    pill.classList.toggle('active', p === studio.activeProduct);
  });
  if (typeof updateEditorContextBar === 'function') {
    updateEditorContextBar();
  }
}

function renderModelsDropdown() {
  const select = document.getElementById('mate-model-select');
  if (!select) return;

  const currentProd = PRODUCTS_CATALOG[studio.activeProduct];
  if (!currentProd) return;

  select.innerHTML = currentProd.models.map(m => `
    <option value="${m.id}" ${m.id === studio.selectedMateId ? 'selected' : ''}>
      ${m.name} - $ ${m.price.toLocaleString('es-AR')}
    </option>
  `).join('');
}

function onMateModelChange(modelId) {
  studio.selectedMateId = modelId;
  updatePriceDisplay();
  if (studio.viewMode === '360') render360Canvas();
}

function updateStageBadge() {
  const badgeText = document.getElementById('stage-status-text');
  if (!badgeText) return;

  const prod = PRODUCTS_CATALOG[studio.activeProduct];
  if (studio.viewMode === '360') {
    badgeText.textContent = `VISTA INTERACTIVA 360° • ${prod.name.toUpperCase()} (ARRASTRÁ PARA GIRAR)`;
  } else {
    badgeText.textContent = `${prod.surfaceName.toUpperCase()} • ESCALA 1:1 CNC`;
  }
}

function updatePriceDisplay() {
  const prod = PRODUCTS_CATALOG[studio.activeProduct];
  if (!prod) return;
  const currentModel = prod.models.find(m => m.id === studio.selectedMateId) || prod.models[0];
  const engravingFee = studio.items.length > 0 ? Math.max(0, Number(studio.retailEngravingFee) || 0) : 0;
  const totalUnitPrice = (Number(currentModel.price) || 0) + engravingFee;
  const priceStr = `$ ${totalUnitPrice.toLocaleString('es-AR')}`;

  const priceEl = document.getElementById('confirm-mate-price');
  if (priceEl) priceEl.textContent = priceStr;
  const mobilePriceEl = document.getElementById('mobile-bar-price');
  if (mobilePriceEl) mobilePriceEl.textContent = priceStr;
  const countEl = document.getElementById('confirm-items-count');
  if (countEl) countEl.textContent = `${studio.items.length} elemento(s)`;
}

// ==========================================================================
// 4. ALTERNANCIA ENTRE VISTA 2D CNC Y VISTA 360° INTERACTIVA (ITEM 6)
// ==========================================================================
function setStudioViewMode(mode) {
  studio.viewMode = mode;

  // Botones en el lienzo
  const btn2d = document.getElementById('stage-btn-2d');
  const btn360 = document.getElementById('stage-btn-360');
  if (btn2d) btn2d.classList.toggle('active', mode === '2d');
  if (btn360) btn360.classList.toggle('active', mode === '360');

  // Botones en el Ribbon
  const ribbon2d = document.getElementById('ribbon-view-2d-btn');
  const ribbon360 = document.getElementById('ribbon-view-360-btn');
  if (ribbon2d) ribbon2d.classList.toggle('active', mode === '2d');
  if (ribbon360) ribbon360.classList.toggle('active', mode === '360');

  // Viewports
  const vp2d = document.getElementById('studio-2d-viewport');
  const vp360 = document.getElementById('studio-360-viewport');
  if (vp2d) vp2d.style.display = mode === '2d' ? 'flex' : 'none';
  if (vp360) vp360.style.display = mode === '360' ? 'flex' : 'none';

  updateStageBadge();

  if (mode === '360') {
    render360Canvas();
    showNotificationToast('Modo 360° interactivo activado. Arrastrá para girar.', 'fa-rotate');
  } else {
    stopAutoRotate();
    renderVirolaCanvas();
  }
}

// ==========================================================================
// 5. MOTOR DE CAPAS DE TEXTO LIBRES (SIN LÍMITES DE LONGITUD NI CANTIDAD, ITEM 5)
// ==========================================================================
function addNewTextBlock(initialText = '', preferredPos = null) {
  const { cx, cy, rRing } = STUDIO_CONFIG;
  const textItems = studio.items.filter(i => i.type === 'text');
  const count = textItems.length + 1;
  const defaultText = initialText || (count === 1 ? 'MATES RÍO' : (count === 2 ? 'TRADICIÓN & PASIÓN' : `TEXTO ${count}`));
  
  let pos = preferredPos || (count === 1 ? 'top' : (count === 2 ? 'bottom' : 'straight'));
  let angle = 270;
  let radius = rRing;

  if (pos === 'bottom') {
    angle = 90;
  } else if (pos === 'straight') {
    angle = count % 2 === 0 ? 90 : 270;
    radius = rRing - (count > 2 ? (count - 2) * 12 : 0);
  }

  const rad = (angle * Math.PI) / 180;
  const newItem = {
    id: 'text_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
    type: 'text',
    text: defaultText,
    font: studio.selectedFont || 'Cinzel',
    fontSize: 22,
    arcPosition: pos,
    angle: angle,
    radius: radius,
    rotation: 0,
    scale: 1.0,
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad)
  };

  studio.items.push(newItem);
  studio.activeItemId = newItem.id;

  renderVirolaCanvas();
  renderTextLayersUI();
  updateActiveTextControls(newItem);
  updatePriceDisplay();
  if (studio.viewMode === '360') render360Canvas();
  showNotificationToast(`Texto "${newItem.text}" agregado con éxito`, 'fa-font');
}

function renderTextLayersUI() {
  const container = document.getElementById('text-layers-container');
  const textItems = studio.items.filter(i => i.type === 'text');

  if (textItems.length === 0) {
    if (container) {
      container.innerHTML = `
        <span style="font-size: 0.74rem; color: var(--text-muted);">Sin capas de texto</span>
      `;
    }
    updateActiveTextControls(null);
    return;
  }

  let activeText = textItems.find(i => i.id === studio.activeItemId);
  if (!activeText && textItems.length > 0 && !studio.activeItemId) {
    activeText = textItems[0];
  }

  if (container) {
    container.innerHTML = textItems.map(item => {
      const isActive = item.id === studio.activeItemId;
      return `
        <button type="button" class="ribbon-btn ${isActive ? 'active' : ''}" 
                onclick="selectVirolaItem('${item.id}')" 
                title="Seleccionar capa: ${escapeHtml(item.text)}">
          <i class="fas fa-font" style="font-size: 0.7rem;"></i>
          <span>${escapeHtml(item.text.substring(0, 12)) || 'Texto'}</span>
        </button>
      `;
    }).join('');
  }

  updateActiveTextControls(activeText || null);
}

function updateActiveTextControls(activeText) {
  const input = document.getElementById('active-text-input');
  const sizeInput = document.getElementById('active-text-size-input');
  const sizeSlider = document.getElementById('active-text-size-slider');
  const fontBadge = document.getElementById('active-text-font-badge');

  if (!activeText) {
    if (input) input.value = '';
    return;
  }

  if (input) input.value = activeText.text || '';
  if (sizeInput) sizeInput.value = activeText.fontSize || 22;
  if (sizeSlider) sizeSlider.value = activeText.fontSize || 22;
  if (fontBadge) {
    fontBadge.textContent = activeText.font || 'Cinzel';
    fontBadge.style.fontFamily = `'${activeText.font || 'Cinzel'}', serif`;
  }

  // Actualizar botones de curvatura
  document.querySelectorAll('.active-text-curve-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-pos') === activeText.arcPosition);
  });
}

// Redacción libre sin límites de longitud (Item 5)
function onActiveTextInput(val) {
  let activeText = studio.items.find(i => i.id === studio.activeItemId && i.type === 'text');
  if (!activeText) {
    addNewTextBlock(val || 'NUEVO TEXTO', 'top');
    return;
  }

  activeText.text = val;
  renderVirolaCanvas();
  renderTextLayersUI();
  updateActiveItemFloatingBar();
  if (studio.viewMode === '360') render360Canvas();
}

function clearActiveText() {
  const activeText = studio.items.find(i => i.id === studio.activeItemId && i.type === 'text');
  if (!activeText) return;
  activeText.text = '';
  const input = document.getElementById('active-text-input');
  if (input) input.value = '';
  renderVirolaCanvas();
  renderTextLayersUI();
  if (studio.viewMode === '360') render360Canvas();
}

function setActiveTextCurvature(pos) {
  const activeText = studio.items.find(i => i.id === studio.activeItemId && i.type === 'text');
  if (!activeText) return;

  activeText.arcPosition = pos;
  if (pos === 'top' && (activeText.angle > 45 && activeText.angle < 135)) {
    activeText.angle = 270;
  } else if (pos === 'bottom' && (activeText.angle > 225 && activeText.angle < 315)) {
    activeText.angle = 90;
  }

  renderVirolaCanvas();
  renderTextLayersUI();
  updateActiveTextControls(activeText);
  if (studio.viewMode === '360') render360Canvas();
  showNotificationToast(`Curvatura: ${pos === 'top' ? 'Curva Arriba' : (pos === 'bottom' ? 'Curva Abajo' : 'Recto')}`, 'fa-arrows-rotate');
}

// Ajuste libre de tamaño de letra de 8px a 160px+ (Item 5)
function stepTextFontSize(delta) {
  const activeText = studio.items.find(i => i.id === studio.activeItemId && i.type === 'text');
  if (!activeText) return;

  const current = activeText.fontSize || 22;
  const newSize = Math.max(8, Math.min(160, current + delta));
  activeText.fontSize = newSize;

  updateActiveTextControls(activeText);
  renderVirolaCanvas();
  if (studio.viewMode === '360') render360Canvas();
}

function onActiveTextSizeChange(val) {
  const activeText = studio.items.find(i => i.id === studio.activeItemId && i.type === 'text');
  if (!activeText) return;

  const size = Math.max(8, Math.min(160, parseInt(val, 10) || 22));
  activeText.fontSize = size;

  updateActiveTextControls(activeText);
  renderVirolaCanvas();
  if (studio.viewMode === '360') render360Canvas();
}

// ==========================================================================
// 6. CATÁLOGO DE DISEÑOS, ESCUDOS Y LOGOS (ITEMS 2 & 5)
// ==========================================================================
function filterRibbonDesigns(catKey) {
  studio.activeCategory = catKey;

  const labelEl = document.getElementById('active-category-folder-label');
  if (labelEl && VECTOR_CATEGORIES[catKey]) {
    labelEl.textContent = VECTOR_CATEGORIES[catKey].name;
  }

  document.querySelectorAll('[data-cat-filter]').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-cat-filter') === catKey);
  });

  renderRibbonCategoryDropdown();
  renderRibbonQuickDesigns(catKey);
}

function positionRibbonCategoryDropdown() {
  const dropdown = document.getElementById('ribbon-category-dropdown');
  const btn = document.getElementById('ribbon-category-folder-btn');
  if (!dropdown || !btn || dropdown.style.display === 'none') return;

  const rect = btn.getBoundingClientRect();
  const dropW = Math.min(248, Math.max(210, window.innerWidth - 24));
  const left = Math.max(12, Math.min(rect.left, window.innerWidth - dropW - 12));
  const spaceBelow = window.innerHeight - rect.bottom - 14;
  const maxH = Math.max(180, Math.min(360, spaceBelow));

  dropdown.style.width = `${dropW}px`;
  dropdown.style.left = `${left}px`;
  dropdown.style.top = `${rect.bottom + 8}px`;
  dropdown.style.maxHeight = `${maxH}px`;
}

function closeRibbonCategoryDropdown() {
  const dropdown = document.getElementById('ribbon-category-dropdown');
  const btn = document.getElementById('ribbon-category-folder-btn');
  if (dropdown) {
    dropdown.style.display = 'none';
    dropdown.classList.remove('open');
  }
  if (btn) btn.classList.remove('open');
}

function toggleRibbonCategoryDropdown() {
  const dropdown = document.getElementById('ribbon-category-dropdown');
  const btn = document.getElementById('ribbon-category-folder-btn');
  if (!dropdown) return;

  const isHidden = dropdown.style.display === 'none' || !dropdown.style.display;
  if (!isHidden) {
    closeRibbonCategoryDropdown();
    return;
  }

  // Montar en document.body para evitar cualquier recorte por overflow o z-index del Ribbon
  if (dropdown.parentNode !== document.body) {
    document.body.appendChild(dropdown);
  }

  renderRibbonCategoryDropdown();
  dropdown.style.display = 'block';
  dropdown.classList.add('open');
  if (btn) btn.classList.add('open');
  positionRibbonCategoryDropdown();

  if (!window._ribbonCatDropdownListenersBound) {
    window._ribbonCatDropdownListenersBound = true;
    window.addEventListener('resize', positionRibbonCategoryDropdown, { passive: true });
    window.addEventListener('scroll', closeRibbonCategoryDropdown, { passive: true });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeRibbonCategoryDropdown();
    });
  }
}
window.toggleRibbonCategoryDropdown = toggleRibbonCategoryDropdown;
window.closeRibbonCategoryDropdown = closeRibbonCategoryDropdown;

function selectRibbonCategory(catKey) {
  filterRibbonDesigns(catKey);
  closeRibbonCategoryDropdown();
}
window.selectRibbonCategory = selectRibbonCategory;

function renderRibbonCategoryDropdown() {
  const dropdown = document.getElementById('ribbon-category-dropdown');
  const labelEl = document.getElementById('active-category-folder-label');
  if (!dropdown) return;

  const currentCat = studio.activeCategory || 'deportes';
  const currentCatObj = VECTOR_CATEGORIES[currentCat];
  const cleanCatLabel = (str) => String(str || '').replace(/^[^\p{L}\p{N}]+/u, '').trim() || String(str || '');
  if (labelEl) {
    labelEl.textContent = currentCatObj ? cleanCatLabel(currentCatObj.name) : 'Categorías';
  }

  const categoryKeys = Object.keys(VECTOR_CATEGORIES).filter(k => k !== 'plantillas');
  dropdown.innerHTML = `
    <div class="ribbon-cat-dropdown-header">Categorías de diseños</div>
    <div class="ribbon-cat-dropdown-list">
      ${categoryKeys.map(catKey => {
        const cat = VECTOR_CATEGORIES[catKey];
        const iconClass = catKey === 'deportes' ? 'fa-futbol' :
                          catKey === 'criollo' ? 'fa-sun' :
                          catKey === 'fauna' ? 'fa-feather' :
                          catKey === 'simbolos' ? 'fa-star' :
                          catKey === 'emojis' ? 'fa-face-smile' : 'fa-shapes';
        const isActive = catKey === currentCat;
        const itemCount = Array.isArray(cat?.items) ? cat.items.length : 0;
        const displayName = cleanCatLabel(cat?.name || catKey);
        return `
          <button type="button" class="ribbon-cat-dropdown-item ${isActive ? 'active' : ''}" onclick="selectRibbonCategory('${catKey}')">
            <span class="ribbon-cat-item-icon"><i class="fas ${iconClass}"></i></span>
            <span class="ribbon-cat-item-name">${displayName}</span>
            ${itemCount > 0 ? `<span class="ribbon-cat-item-count">${itemCount}</span>` : ''}
            ${isActive ? '<i class="fas fa-check ribbon-cat-item-check"></i>' : ''}
          </button>
        `;
      }).join('')}
    </div>
  `;
}
window.renderRibbonCategoryDropdown = renderRibbonCategoryDropdown;


// ==========================================================================
// CARRUSEL Y SCROLL HORIZONTAL DE DISEÑOS RÁPIDOS
// ==========================================================================
function scrollRibbonDesigns(delta) {
  const container = document.getElementById('ribbon-quick-designs');
  if (!container) return;
  container.scrollBy({ left: delta, behavior: 'smooth' });
}

function initRibbonCarouselEvents() {
  const container = document.getElementById('ribbon-quick-designs');
  if (!container) return;

  // 1. Scroll horizontal con la rueda del mouse
  container.addEventListener('wheel', (e) => {
    if (e.deltaY !== 0) {
      e.preventDefault();
      container.scrollLeft += (e.deltaY * 1.2);
    }
  }, { passive: false });

  // 2. Drag & Scroll horizontal con el cursor
  let isDown = false;
  let startX = 0;
  let scrollLeft = 0;
  let hasMoved = false;

  container.addEventListener('mousedown', (e) => {
    isDown = true;
    hasMoved = false;
    startX = e.pageX - container.offsetLeft;
    scrollLeft = container.scrollLeft;
    container.classList.add('is-dragging');
  });

  window.addEventListener('mouseup', () => {
    if (isDown) {
      isDown = false;
      container.classList.remove('is-dragging');
    }
  });

  window.addEventListener('mousemove', (e) => {
    if (!isDown) return;
    const x = e.pageX - container.offsetLeft;
    const walk = (x - startX);
    if (Math.abs(walk) > 5) {
      hasMoved = true;
      e.preventDefault();
      container.scrollLeft = scrollLeft - walk;
    }
  });

  // Prevenir click accidental en un ícono si el usuario estaba desplazándose
  container.addEventListener('click', (e) => {
    if (hasMoved) {
      e.stopPropagation();
      e.preventDefault();
      hasMoved = false;
    }
  }, true);
}

function renderRibbonQuickDesigns(catKey) {
  const container = document.getElementById('ribbon-quick-designs');
  if (!container || !VECTOR_CATEGORIES[catKey]) return;

  container.scrollLeft = 0;
  const items = VECTOR_CATEGORIES[catKey].items || [];

  if (items.length === 0) {
    container.innerHTML = `
      <span style="font-size: 0.78rem; color: var(--text-muted); padding: 0 14px; font-weight: 600; white-space: nowrap;">
        <i class="fas fa-layer-group" style="margin-right: 6px;"></i>Próximamente: Plantillas prediseñadas disponibles en este apartado
      </span>
    `;
    return;
  }

  if (catKey === 'plantillas') {
    container.innerHTML = items.map(item => `
      <button type="button" class="ribbon-template-card-btn" onclick="applyVirolaPresetTemplate('${item.templateId || item.id}')" title="Aplicar plantilla completa: ${item.name}">
        <span class="ribbon-template-thumb">
          <img src="${item.file}" alt="${item.name}" loading="lazy" />
        </span>
        <span class="ribbon-template-info">
          <strong class="ribbon-template-title">${item.name}</strong>
          <small class="ribbon-template-sub">${item.subtitle || 'Plantilla Editable'}</small>
        </span>
      </button>
    `).join('');
    return;
  }

  // ITEM 2: ÚNICAMENTE ÍCONOS, SIN NINGÚN NOMBRE O TEXTO (Arrastrables al lienzo)
  container.innerHTML = items.map(item => `
    <button type="button" class="ribbon-icon-quick-btn" 
      draggable="true" 
      ondragstart="handleRibbonDesignDragStart(event, '${item.id}', '${catKey}')"
      onclick="addVectorToVirola('${item.id}', '${catKey}')" 
      title="${item.name} • Hacé clic o arrastralo directamente a la superficie">
      <img src="${item.file}" alt="${item.name}" loading="lazy" draggable="false" />
    </button>
  `).join('');
}

// ==========================================================================
// CATEGORÍAS DE PLANTILLAS & SISTEMA DE PLANTILLAS EDITABLES POR PRODUCTO
// ==========================================================================
const DEFAULT_TEMPLATE_CATEGORIES = {
  futbol_cordoba: {
    id: 'futbol_cordoba',
    name: 'Fútbol de Córdoba',
    icon: 'fa-futbol',
    description: 'Belgrano, Talleres e Instituto: escudos, títulos, estadios y pasión cordobesa.'
  },
  futbol_argentino: {
    id: 'futbol_argentino',
    name: 'Fútbol Argentino & Selección',
    icon: 'fa-trophy',
    description: 'Selección Argentina, Messi, Boca, River, Independiente, Racing, San Lorenzo, Estudiantes y Vélez.'
  },
  pop_urbano: {
    id: 'pop_urbano',
    name: 'Pop & Música Urbana',
    icon: 'fa-music',
    description: 'Tini, Taylor Swift, Lali, María Becerra, Karol G, Duki, Trueno, Milo J, Morat y Louis Tomlinson.'
  },
  rock_cuarteto: {
    id: 'rock_cuarteto',
    name: 'Rock Nacional & Cuarteto',
    icon: 'fa-guitar',
    description: 'Airbag, Callejeros, Indio Solari, La Renga, Los Piojos, Charly García, Intoxicados, Las Pastillas, Abel Pintos y más.'
  },
  regalos: {
    id: 'regalos',
    name: 'Regalos & Fechas Especiales',
    icon: 'fa-gift',
    description: 'Día de la Madre, Día del Padre y dedicatorias emotivas para regalar.'
  },
  signos: {
    id: 'signos',
    name: 'Signos & Astrología',
    icon: 'fa-moon',
    description: 'Signos del zodíaco (Aries, Tauro, Leo, Escorpio, Capricornio), 11:11, fases lunares y energía astral.'
  },
  personajes: {
    id: 'personajes',
    name: 'Anime & Personajes',
    icon: 'fa-wand-magic-sparkles',
    description: 'Dragon Ball Z, Stranger Things, Stitch, Diarios de una Apotecaria y diseños ilustrados.'
  },
  criollos: {
    id: 'criollos',
    name: 'Argentina & Tradición',
    icon: 'fa-sun',
    description: 'Islas Malvinas, Ruta 40, Patagonia, Sol de Mayo y emblemas argentinos.'
  },
  automovilismo: {
    id: 'automovilismo',
    name: 'Fórmula 1 & Automovilismo',
    icon: 'fa-flag-checkered',
    description: 'Escuderías de Fórmula 1, autos y pasión por la velocidad.'
  },
  naturaleza: {
    id: 'naturaleza',
    name: 'Naturaleza & Mascotas',
    icon: 'fa-leaf',
    description: 'Hojitas botánicas, laureles delicados y diseños con mascotas.'
  },
  religion: {
    id: 'religion',
    name: 'Religión & Fe',
    icon: 'fa-cross',
    description: 'Diseños devocionales y plantilla completa editable Papa León XIV.'
  }
};

const TEMPLATE_CATEGORIES = JSON.parse(JSON.stringify(DEFAULT_TEMPLATE_CATEGORIES));

function buildEditableTemplateItems(prodKey, specs) {
  const { cx, cy, rRing } = STUDIO_CONFIG;
  const ts = Date.now();
  return (specs || []).map((spec, idx) => {
    const id = `tpl_${spec.type}_${ts}_${idx}_${Math.floor(Math.random() * 1000)}`;
    if (spec.type === 'text') {
      if (prodKey === 'mate') {
        const arcPos = spec.arcPosition || (spec.location === 'bottom' ? 'bottom' : 'top');
        const angle = spec.angle !== undefined ? spec.angle : (arcPos === 'bottom' ? 90 : 270);
        const radius = spec.radius || rRing;
        const rad = (angle * Math.PI) / 180;
        return {
          id,
          type: 'text',
          text: spec.text || 'MATES RÍO',
          font: spec.font || 'Cinzel',
          fontSize: spec.fontSize || 20,
          arcPosition: arcPos,
          angle,
          radius,
          rotation: spec.rotation || 0,
          scale: spec.scale || 1.0,
          x: cx + radius * Math.cos(rad),
          y: cy + radius * Math.sin(rad)
        };
      }
      return {
        id,
        type: 'text',
        text: spec.text || 'MATES RÍO',
        font: spec.font || 'Cinzel',
        fontSize: spec.fontSize || 20,
        arcPosition: 'straight',
        angle: 0,
        radius: rRing,
        rotation: spec.rotation || 0,
        scale: spec.scale || 1.0,
        x: spec.x !== undefined ? spec.x : cx,
        y: spec.y !== undefined ? spec.y : (165 + idx * 46)
      };
    } else {
      // Icon / graphic
      const file = spec.file || 'assets/images/designs/soldemayo.svg';
      if (prodKey === 'mate') {
        const angle = spec.angle !== undefined ? spec.angle : 90;
        const radius = spec.radius !== undefined ? spec.radius : rRing;
        const rad = (angle * Math.PI) / 180;
        return {
          id,
          type: 'icon',
          graphicId: spec.graphicId || 'icon_tpl',
          name: spec.name || 'Grabado',
          file,
          fileBlack: spec.fileBlack || file,
          fileWhite: spec.fileWhite || file,
          angle,
          radius,
          rotation: spec.rotation || 0,
          scale: spec.scale || 1.1,
          x: spec.x !== undefined ? spec.x : (cx + radius * Math.cos(rad)),
          y: spec.y !== undefined ? spec.y : (cy + radius * Math.sin(rad))
        };
      }
      return {
        id,
        type: 'icon',
        graphicId: spec.graphicId || 'icon_tpl',
        name: spec.name || 'Grabado',
        file,
        fileBlack: spec.fileBlack || file,
        fileWhite: spec.fileWhite || file,
        angle: 0,
        radius: rRing,
        rotation: spec.rotation || 0,
        scale: spec.scale || 1.25,
        x: spec.x !== undefined ? spec.x : cx,
        y: spec.y !== undefined ? spec.y : 250
      };
    }
  });
}

function applyStructuredTemplate(prodKey, tpl) {
  if (!tpl) return;
  const targetProduct = prodKey || tpl.product || 'mate';
  if (studio.activeProduct !== targetProduct) {
    studio.activeProduct = targetProduct;
    const prodDef = PRODUCTS_CATALOG[targetProduct];
    if (prodDef) studio.selectedMateId = prodDef.defaultModel;
    renderProductSelectorCardsUI();
    renderModelsDropdown();
    updateStageBadge();
    updatePriceDisplay();
    if (typeof syncCurvatureControlsVisibility === 'function') syncCurvatureControlsVisibility();
  }

  if (typeof saveStudioHistoryState === 'function') {
    saveStudioHistoryState();
  }

  if (targetProduct === 'mate') {
    studio.circularLines = tpl.circularLines || 'no';
    document.querySelectorAll('.lines-pill-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-lines') === studio.circularLines);
    });
  }

  studio.items = buildEditableTemplateItems(targetProduct, tpl.items || []);
  studio.activeItemId = studio.items.length > 0 ? studio.items[0].id : null;
  studio.activeTemplateId = tpl.id;
  studio.activeTemplateName = tpl.name;
  studio.templateFixedRings = null;

  renderVirolaCanvas();
  if (typeof renderTextLayersUI === 'function') renderTextLayersUI();
  if (typeof updateActiveItemFloatingBar === 'function') updateActiveItemFloatingBar();
  if (typeof updatePriceDisplay === 'function') updatePriceDisplay();
  if (typeof updateEditorContextBar === 'function') updateEditorContextBar();
  if (studio.viewMode === '360' && typeof render360Canvas === 'function') render360Canvas();

  showNotificationToast(`Plantilla "${tpl.name}" cargada. Podés editar textos, íconos y posiciones libremente.`, 'fa-check');
}

// Caché en memoria de plantillas ya segmentadas en capas editables individuales
const _extractedTemplateCache = {};

function extractEditableTemplateFromImage(tpl, targetProduct) {
  const cacheKey = `${targetProduct}:${tpl.id}:${tpl.file}:${tpl.is360 ? '360' : 'std'}`;
  if (_extractedTemplateCache[cacheKey]) {
    const cached = _extractedTemplateCache[cacheKey];
    const ts = Date.now();
    return Promise.resolve({
      fixedRings: cached.fixedRings ? { ...cached.fixedRings } : null,
      items: cached.items.map((it, idx) => ({ ...it, id: `tpl_el_${ts}_${idx}` }))
    });
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const natW = img.naturalWidth || img.width || 600;
        const natH = img.naturalHeight || img.height || 600;
        const maxDim = 640;
        const sc = Math.min(1, maxDim / Math.max(natW, natH));
        const w = Math.max(1, Math.round(natW * sc));
        const h = Math.max(1, Math.round(natH * sc));

        const workCanvas = document.createElement('canvas');
        workCanvas.width = w;
        workCanvas.height = h;
        const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const imgData = ctx.getImageData(0, 0, w, h);
        const buf = imgData.data;

        // Máscara de píxeles oscuros (soporta PNG con fondo transparente o blanco)
        const total = w * h;
        const ink = new Uint8Array(total);
        let oMinX = w, oMaxX = 0, oMinY = h, oMaxY = 0;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const p = y * w + x;
            const i4 = p * 4;
            const a = buf[i4 + 3];
            const lum = (buf[i4] + buf[i4 + 1] + buf[i4 + 2]) / 3;
            if (a > 60 && lum < 200) {
              ink[p] = 1;
              if (x < oMinX) oMinX = x;
              if (x > oMaxX) oMaxX = x;
              if (y < oMinY) oMinY = y;
              if (y > oMaxY) oMaxY = y;
            }
          }
        }

        if (oMaxX <= oMinX || oMaxY <= oMinY) {
          resolve(null);
          return;
        }

        const isMate = targetProduct === 'mate';
        let hasRings = false;
        let ocx = (oMinX + oMaxX) / 2;
        let ocy = (oMinY + oMaxY) / 2;
        let orx = (oMaxX - oMinX) / 2;
        let ory = (oMaxY - oMinY) / 2;
        let icx = ocx, icy = ocy, irx = 0, iry = 0;

        // 1. En plantillas de Mate: detectar los 2 círculos exactos (agujero central + borde externo) y separarlos
        const ringMask = new Uint8Array(total);
        if (isMate) {
          const centerHole = new Uint8Array(total);
          const q = new Int32Array(total);
          const startP = ((h >> 1) * w) + (w >> 1);
          if (!ink[startP]) {
            let qh = 0, qt = 0;
            centerHole[startP] = 1;
            q[qt++] = startP;
            let hMinX = w, hMaxX = 0, hMinY = h, hMaxY = 0;
            let touchesEdge = false;
            while (qh < qt) {
              const cur = q[qh++];
              const cx0 = cur % w;
              const cy0 = (cur - cx0) / w;
              if (cx0 === 0 || cx0 === w - 1 || cy0 === 0 || cy0 === h - 1) touchesEdge = true;
              if (cx0 < hMinX) hMinX = cx0;
              if (cx0 > hMaxX) hMaxX = cx0;
              if (cy0 < hMinY) hMinY = cy0;
              if (cy0 > hMaxY) hMaxY = cy0;
              if (cx0 > 0) { const np = cur - 1; if (!centerHole[np] && !ink[np]) { centerHole[np] = 1; q[qt++] = np; } }
              if (cx0 + 1 < w) { const np = cur + 1; if (!centerHole[np] && !ink[np]) { centerHole[np] = 1; q[qt++] = np; } }
              if (cy0 > 0) { const np = cur - w; if (!centerHole[np] && !ink[np]) { centerHole[np] = 1; q[qt++] = np; } }
              if (cy0 + 1 < h) { const np = cur + w; if (!centerHole[np] && !ink[np]) { centerHole[np] = 1; q[qt++] = np; } }
            }
            if (!touchesEdge && (hMaxX - hMinX) > w * 0.42 && (hMaxY - hMinY) > h * 0.42) {
              icx = (hMinX + hMaxX) / 2;
              icy = (hMinY + hMaxY) / 2;
              irx = (hMaxX - hMinX) / 2;
              iry = (hMaxY - hMinY) / 2;
              hasRings = true;
            }
          }

          if (hasRings && orx > 20 && ory > 20 && irx > 20 && iry > 20) {
            const avgOut = (orx + ory) * 0.5;
            const avgIn = (irx + iry) * 0.5;
            for (let y = 0; y < h; y++) {
              for (let x = 0; x < w; x++) {
                const p = y * w + x;
                if (!ink[p]) continue;
                const eIn = Math.hypot((x - icx) / irx, (y - icy) / iry);
                const dInPx = Math.abs(eIn - 1) * avgIn;
                const eOut = Math.hypot((x - ocx) / orx, (y - ocy) / ory);
                const dOutPx = Math.abs(eOut - 1) * avgOut;
                if (dInPx <= 3.6 || dOutPx <= 3.8 || eOut > 1.01) {
                  ink[p] = 0;
                  ringMask[p] = 1;
                }
              }
            }
          }
        }

        // 2. Componentes conexas (8 vecinos) sobre la tinta restante (sin los círculos)
        const labels = new Int32Array(total);
        const comps = [];
        const bfsQ = new Int32Array(total);
        const dx8 = [-1, 0, 1, -1, 1, -1, 0, 1];
        const dy8 = [-1, -1, -1, 0, 0, 1, 1, 1];

        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const p = y * w + x;
            if (!ink[p] || labels[p] !== 0) continue;
            const cid = comps.length + 1;
            let cMinX = x, cMaxX = x, cMinY = y, cMaxY = y, cnt = 0;
            let qh = 0, qt = 0;
            labels[p] = cid;
            bfsQ[qt++] = p;
            while (qh < qt) {
              const cur = bfsQ[qh++];
              const cx0 = cur % w;
              const cy0 = (cur - cx0) / w;
              cnt++;
              if (cx0 < cMinX) cMinX = cx0;
              if (cx0 > cMaxX) cMaxX = cx0;
              if (cy0 < cMinY) cMinY = cy0;
              if (cy0 > cMaxY) cMaxY = cy0;
              for (let d = 0; d < 8; d++) {
                const nx = cx0 + dx8[d];
                const ny = cy0 + dy8[d];
                if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                const np = ny * w + nx;
                if (ink[np] && labels[np] === 0) {
                  labels[np] = cid;
                  bfsQ[qt++] = np;
                }
              }
            }
            if (cnt >= 5) {
              comps.push({
                cid,
                minX: cMinX, maxX: cMaxX, minY: cMinY, maxY: cMaxY,
                w: cMaxX - cMinX + 1, h: cMaxY - cMinY + 1,
                count: cnt
              });
            }
          }
        }

        if (comps.length === 0) {
          resolve(null);
          return;
        }

        // 3. Agrupación inteligente (Union-Find con límites para no unir íconos vecinos distintos)
        const n = comps.length;
        const parent = new Int32Array(n);
        const gMinX = new Int32Array(n);
        const gMaxX = new Int32Array(n);
        const gMinY = new Int32Array(n);
        const gMaxY = new Int32Array(n);
        for (let i = 0; i < n; i++) {
          parent[i] = i;
          gMinX[i] = comps[i].minX;
          gMaxX[i] = comps[i].maxX;
          gMinY[i] = comps[i].minY;
          gMaxY[i] = comps[i].maxY;
        }

        const find = (i) => {
          while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; }
          return i;
        };
        const union = (a, b) => {
          const ra = find(a), rb = find(b);
          if (ra === rb) return;
          parent[rb] = ra;
          if (gMinX[rb] < gMinX[ra]) gMinX[ra] = gMinX[rb];
          if (gMaxX[rb] > gMaxX[ra]) gMaxX[ra] = gMaxX[rb];
          if (gMinY[rb] < gMinY[ra]) gMinY[ra] = gMinY[rb];
          if (gMaxY[rb] > gMaxY[ra]) gMaxY[ra] = gMaxY[rb];
        };

        const overlapFracSmaller = (a, b) => {
          const ix = Math.max(0, Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX) + 1);
          const iy = Math.max(0, Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY) + 1);
          const inter = ix * iy;
          const smaller = Math.min(a.w * a.h, b.w * b.h);
          return smaller > 0 ? inter / smaller : 0;
        };

        const baseDim = Math.max(w, h);
        const touchThresh = isMate ? 2.1 : 1.3;

        // Pasada 1: Contención interna (letras dentro de un escudo/foto) o contacto directo
        for (let i = 0; i < n; i++) {
          const a = comps[i];
          for (let j = i + 1; j < n; j++) {
            const b = comps[j];
            const gapX = Math.max(0, Math.max(a.minX - b.maxX, b.minX - a.maxX));
            const gapY = Math.max(0, Math.max(a.minY - b.maxY, b.minY - a.maxY));
            const gap = Math.hypot(gapX, gapY);
            if (overlapFracSmaller(a, b) >= 0.45 || gap <= touchThresh) {
              union(i, j);
            }
          }
        }

        // Pasada 2: Agrupar letras/números en palabras y frases sin encadenar íconos grandes
        const letterMax = baseDim * 0.056; // ~36px sobre 640px
        const letterGap = baseDim * 0.0125; // ~8px sobre 640px
        const maxWordGroupDim = baseDim * (isMate ? 0.30 : 0.48);
        for (let i = 0; i < n; i++) {
          const a = comps[i];
          if (Math.max(a.w, a.h) > letterMax) continue;
          for (let j = i + 1; j < n; j++) {
            const b = comps[j];
            if (Math.max(b.w, b.h) > letterMax) continue;
            const gapX = Math.max(0, Math.max(a.minX - b.maxX, b.minX - a.maxX));
            const gapY = Math.max(0, Math.max(a.minY - b.maxY, b.minY - a.maxY));
            const gap = Math.hypot(gapX, gapY);
            if (gap > letterGap) continue;
            const ra = find(i), rb = find(j);
            if (ra === rb) continue;
            const mergedW = Math.max(gMaxX[ra], gMaxX[rb]) - Math.min(gMinX[ra], gMinX[rb]) + 1;
            const mergedH = Math.max(gMaxY[ra], gMaxY[rb]) - Math.min(gMinY[ra], gMinY[rb]) + 1;
            if (Math.max(mergedW, mergedH) <= maxWordGroupDim) {
              union(ra, rb);
            }
          }
        }

        // Mapear cada cid -> root group
        const cidToRoot = new Int32Array(comps.length + 1);
        const groupMap = new Map();
        for (let i = 0; i < n; i++) {
          const r = find(i);
          cidToRoot[comps[i].cid] = r + 1;
          if (!groupMap.has(r)) {
            groupMap.set(r, {
              root: r + 1,
              minX: comps[i].minX, maxX: comps[i].maxX,
              minY: comps[i].minY, maxY: comps[i].maxY,
              count: comps[i].count
            });
          } else {
            const g = groupMap.get(r);
            if (comps[i].minX < g.minX) g.minX = comps[i].minX;
            if (comps[i].maxX > g.maxX) g.maxX = comps[i].maxX;
            if (comps[i].minY < g.minY) g.minY = comps[i].minY;
            if (comps[i].maxY > g.maxY) g.maxY = comps[i].maxY;
            g.count += comps[i].count;
          }
        }

        // 4. Transformación de coordenadas de la imagen al lienzo 500x500 del estudio
        const { cx, cy } = STUDIO_CONFIG;
        let mapScaleX = 1, mapScaleY = 1, srcOriginX = 0, srcOriginY = 0, dstOriginX = cx, dstOriginY = cy;
        let fixedRings = null;

        if (isMate) {
          const srcOuterR = hasRings ? ((orx + ory) * 0.5) : (Math.max(oMaxX - oMinX, oMaxY - oMinY) * 0.5);
          const targetOuterR = 234;
          const s = targetOuterR / Math.max(10, srcOuterR);
          mapScaleX = s;
          mapScaleY = s;
          srcOriginX = ocx;
          srcOriginY = ocy;
          dstOriginX = cx;
          dstOriginY = cy;
          if (hasRings) {
            const srcInnerR = (irx + iry) * 0.5;
            const targetInnerR = Math.max(118, Math.min(188, srcInnerR * s));
            fixedRings = {
              rOuter: targetOuterR,
              rInner: Number(targetInnerR.toFixed(1))
            };
          } else {
            fixedRings = { rOuter: 232, rInner: 162 };
          }
        } else if (targetProduct === 'termo') {
          const contentW = Math.max(10, oMaxX - oMinX + 1);
          const contentH = Math.max(10, oMaxY - oMinY + 1);
          const boxW = tpl.is360 ? 446 : 162;
          const boxH = tpl.is360 ? 276 : 418;
          const s = Math.min(boxW / contentW, boxH / contentH);
          mapScaleX = s;
          mapScaleY = s;
          srcOriginX = (oMinX + oMaxX) / 2;
          srcOriginY = (oMinY + oMaxY) / 2;
          dstOriginX = cx;
          dstOriginY = cy;
        } else {
          // Caja vertical (270 x 410 en 500x500)
          const contentW = Math.max(10, oMaxX - oMinX + 1);
          const contentH = Math.max(10, oMaxY - oMinY + 1);
          const s = Math.min(244 / contentW, 382 / contentH);
          mapScaleX = s;
          mapScaleY = s;
          srcOriginX = (oMinX + oMaxX) / 2;
          srcOriginY = (oMinY + oMaxY) / 2;
          dstOriginX = cx;
          dstOriginY = cy;
        }

        // 5. Recortar cada grupo como PNG transparente independiente y convertirlo en capa editable
        const baseSize = targetProduct === 'caja' ? 48 : 44;
        const ts = Date.now();
        const items = [];
        const groupsList = Array.from(groupMap.values())
          .filter(g => g.count >= 16)
          .sort((a, b) => (a.minY - b.minY) || (a.minX - b.minX));

        const pad = 2;
        groupsList.forEach((g, idx) => {
          const x0 = Math.max(0, g.minX - pad);
          const y0 = Math.max(0, g.minY - pad);
          const x1 = Math.min(w - 1, g.maxX + pad);
          const y1 = Math.min(h - 1, g.maxY + pad);
          const bw = x1 - x0 + 1;
          const bh = y1 - y0 + 1;
          if (bw < 3 || bh < 3) return;

          const cropCanvas = document.createElement('canvas');
          cropCanvas.width = bw;
          cropCanvas.height = bh;
          const cctx = cropCanvas.getContext('2d');
          const outImg = cctx.createImageData(bw, bh);
          const outBuf = outImg.data;

          for (let yy = 0; yy < bh; yy++) {
            const sy = y0 + yy;
            for (let xx = 0; xx < bw; xx++) {
              const sx = x0 + xx;
              const sp = sy * w + sx;
              const lbl = labels[sp];
              if (lbl > 0 && cidToRoot[lbl] === g.root) {
                const si4 = sp * 4;
                const di4 = (yy * bw + xx) * 4;
                const lum = (buf[si4] + buf[si4 + 1] + buf[si4 + 2]) / 3;
                const srcAlpha = buf[si4 + 3];
                const darkness = Math.max(0, Math.min(255, Math.round((255 - lum) * 1.15)));
                const finalAlpha = Math.round((darkness * srcAlpha) / 255);
                outBuf[di4] = 15;
                outBuf[di4 + 1] = 15;
                outBuf[di4 + 2] = 15;
                outBuf[di4 + 3] = Math.min(255, Math.max(finalAlpha, 190));
              }
            }
          }
          cctx.putImageData(outImg, 0, 0);
          const dataUrl = cropCanvas.toDataURL('image/png');

          const centerSrcX = (x0 + x1) / 2;
          const centerSrcY = (y0 + y1) / 2;
          const svgX = dstOriginX + (centerSrcX - srcOriginX) * mapScaleX;
          const svgY = dstOriginY + (centerSrcY - srcOriginY) * mapScaleY;
          const svgW = Math.max(10, bw * mapScaleX);
          const svgH = Math.max(10, bh * mapScaleY);
          const maxSide = Math.max(svgW, svgH);
          const itemScale = Number((maxSide / baseSize).toFixed(3));
          const wRatio = Number((svgW / (baseSize * itemScale)).toFixed(3));
          const hRatio = Number((svgH / (baseSize * itemScale)).toFixed(3));

          items.push({
            id: `tpl_el_${ts}_${idx}`,
            type: 'icon',
            graphicId: `${tpl.id}_el_${idx + 1}`,
            name: `Elemento ${idx + 1} (${tpl.name.split('—')[0].trim()})`,
            file: dataUrl,
            fileBlack: dataUrl,
            fileWhite: dataUrl,
            isTemplateArtwork: true,
            isTemplateElement: true,
            angle: 0,
            radius: 0,
            rotation: 0,
            scale: itemScale,
            wRatio,
            hRatio,
            x: Number(svgX.toFixed(2)),
            y: Number(svgY.toFixed(2))
          });
        });

        if (items.length === 0) {
          resolve(null);
          return;
        }

        _extractedTemplateCache[cacheKey] = {
          fixedRings,
          items: items.map(it => ({ ...it }))
        };

        resolve({ fixedRings, items });
      } catch (err) {
        console.warn('Error segmentando plantilla editable:', err);
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = tpl.file;
  });
}

function replaceActiveItemWithText() {
  if (!studio.activeItemId) return;
  const idx = studio.items.findIndex(i => i.id === studio.activeItemId);
  if (idx === -1) return;
  const old = studio.items[idx];
  const { cx, cy, rRing } = STUDIO_CONFIG;
  const targetX = old.x !== undefined ? old.x : cx;
  const targetY = old.y !== undefined ? old.y : cy;

  if (typeof saveStudioHistoryState === 'function') {
    saveStudioHistoryState();
  }

  studio.items.splice(idx, 1);

  const newId = `text_${Date.now()}`;
  const angleRad = Math.atan2(targetY - cy, targetX - cx);
  const angleDeg = (angleRad * 180) / Math.PI;
  const newText = {
    id: newId,
    type: 'text',
    text: 'TU TEXTO',
    font: studio.selectedFont || 'Cinzel',
    fontSize: 20,
    arcPosition: 'straight',
    angle: isNaN(angleDeg) ? 270 : angleDeg,
    radius: rRing,
    rotation: old.rotation || 0,
    scale: 1.0,
    x: targetX,
    y: targetY
  };

  studio.items.push(newText);
  studio.activeItemId = newId;
  renderVirolaCanvas();
  if (typeof renderTextLayersUI === 'function') renderTextLayersUI();
  if (typeof updateActiveItemFloatingBar === 'function') updateActiveItemFloatingBar();
  if (typeof switchRibbonTab === 'function') switchRibbonTab('text');

  const input = document.getElementById('active-text-input');
  if (input) {
    input.value = newText.text;
    input.focus();
    input.select();
  }
  showNotificationToast('Elemento reemplazado por texto editable. Escribí tu nueva frase o número.', 'fa-font');
}

function replaceActiveItemWithDesign() {
  if (!studio.activeItemId) return;
  const idx = studio.items.findIndex(i => i.id === studio.activeItemId);
  if (idx === -1) return;
  const old = studio.items[idx];
  window._pendingReplaceCoords = { x: old.x, y: old.y, rotation: old.rotation || 0 };

  if (typeof saveStudioHistoryState === 'function') {
    saveStudioHistoryState();
  }

  studio.items.splice(idx, 1);
  studio.activeItemId = null;
  renderVirolaCanvas();
  if (typeof renderTextLayersUI === 'function') renderTextLayersUI();
  if (typeof updateActiveItemFloatingBar === 'function') updateActiveItemFloatingBar();
  if (typeof openDesignCatalogModal === 'function') {
    openDesignCatalogModal();
  } else if (typeof switchRibbonTab === 'function') {
    switchRibbonTab('icons');
  }
  showNotificationToast('Elemento eliminado. Elegí el nuevo escudo o ícono para colocar en su lugar.', 'fa-shield-halved');
}

function applyImageTemplate(prodKey, tpl) {
  if (!tpl) return;
  const targetProduct = prodKey || tpl.product || 'mate';
  if (studio.activeProduct !== targetProduct) {
    studio.activeProduct = targetProduct;
    const prodDef = PRODUCTS_CATALOG[targetProduct];
    if (prodDef) studio.selectedMateId = prodDef.defaultModel;
    renderProductSelectorCardsUI();
    renderModelsDropdown();
    updateStageBadge();
    updatePriceDisplay();
    if (typeof syncCurvatureControlsVisibility === 'function') syncCurvatureControlsVisibility();
  }

  if (typeof saveStudioHistoryState === 'function') {
    saveStudioHistoryState();
  }

  if (targetProduct === 'mate') {
    studio.circularLines = 'no';
    document.querySelectorAll('.lines-pill-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-lines') === 'no');
    });
  }

  // Sincronizar vista 360° vs Vertical automáticamente en Termo
  if (targetProduct === 'termo') {
    studio.termo360Active = !!tpl.is360;
    const btn = document.getElementById('btn-termo-360-toggle');
    const txt = document.getElementById('termo-360-btn-text');
    if (btn && txt) {
      if (studio.termo360Active) {
        btn.classList.add('active');
        btn.style.background = '#000000';
        btn.style.color = '#ffffff';
        txt.textContent = 'Vertical';
      } else {
        btn.classList.remove('active');
        btn.style.background = '#ffffff';
        btn.style.color = '#000000';
        txt.textContent = '360°';
      }
    }
  }

  studio.activeTemplateId = tpl.id;
  studio.activeTemplateName = tpl.name;

  // Extraer automáticamente cada ícono, escudo, foto, número y frase como capa independiente editable
  extractEditableTemplateFromImage(tpl, targetProduct).then((extracted) => {
    // Verificar que el usuario no haya cambiado de plantilla mientras cargaba
    if (studio.activeTemplateId !== tpl.id) return;

    if (extracted && Array.isArray(extracted.items) && extracted.items.length > 0) {
      studio.templateFixedRings = targetProduct === 'mate' ? (extracted.fixedRings || { rOuter: 234, rInner: 162 }) : null;
      studio.items = extracted.items;
      studio.activeItemId = null;

      renderVirolaCanvas();
      if (typeof renderTextLayersUI === 'function') renderTextLayersUI();
      if (typeof updateActiveItemFloatingBar === 'function') updateActiveItemFloatingBar();
      if (typeof updatePriceDisplay === 'function') updatePriceDisplay();
      if (typeof updateEditorContextBar === 'function') updateEditorContextBar();
      if (studio.viewMode === '360' && typeof render360Canvas === 'function') render360Canvas();

      showNotificationToast(`Plantilla "${tpl.name}" cargada con ${extracted.items.length} elementos editables. Hacé clic en cualquiera para moverlo, eliminarlo o reemplazarlo.`, 'fa-check');
      return;
    }

    // Fallback seguro si no se pudo descomponer la imagen
    const { cx, cy } = STUDIO_CONFIG;
    const ts = Date.now();
    studio.templateFixedRings = targetProduct === 'mate' ? { rOuter: 234, rInner: 162 } : null;
    studio.items = [{
      id: `tpl_art_${ts}`,
      type: 'icon',
      graphicId: tpl.id,
      name: tpl.name,
      file: tpl.file,
      fileBlack: tpl.file,
      fileWhite: tpl.file,
      isTemplateArtwork: true,
      isFullVirolaTemplate: targetProduct === 'mate',
      angle: 0,
      radius: 0,
      rotation: 0,
      scale: targetProduct === 'mate' ? 10.55 : (targetProduct === 'termo' ? (tpl.is360 ? 6.3 : 9.0) : 7.4),
      wRatio: targetProduct === 'mate' ? 1.0 : (targetProduct === 'termo' ? (tpl.is360 ? 1.28 : 0.36) : 0.74),
      hRatio: 1.0,
      x: cx,
      y: cy
    }];
    studio.activeItemId = null;
    renderVirolaCanvas();
    if (typeof renderTextLayersUI === 'function') renderTextLayersUI();
    if (typeof updateActiveItemFloatingBar === 'function') updateActiveItemFloatingBar();
    if (typeof updatePriceDisplay === 'function') updatePriceDisplay();
    if (typeof updateEditorContextBar === 'function') updateEditorContextBar();
  });
}

const PRODUCT_TEMPLATES = {
  mate: [
    // --- FÚTBOL DE CÓRDOBA (16) ---
    {
      id: 'tpl_mate_belgrano_gigante',
      category: 'futbol_cordoba',
      name: 'Belgrano — El Gigante de Alberdi',
      subtitle: 'Escudo, estadio y la única hinchada de Córdoba',
      file: 'assets/images/templates/mate/mate_belgrano_gigante.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_belgrano_apertura_2026',
      category: 'futbol_cordoba',
      name: 'Belgrano — Campeón Apertura 2026',
      subtitle: 'Escudo CAB, 1905, figuras y campeonato 2026',
      file: 'assets/images/templates/mate/mate_belgrano_apertura_2026.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_belgrano_popular_2026',
      category: 'futbol_cordoba',
      name: 'Belgrano — El Más Popular 2026',
      subtitle: 'Collage pirata con estadio, copa y calavera',
      file: 'assets/images/templates/mate/mate_belgrano_popular_2026.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_belgrano_piratas_alberdi',
      category: 'futbol_cordoba',
      name: 'Belgrano — Los Piratas de Alberdi',
      subtitle: 'Campeón Apertura 2026, 1905 y jugadores',
      file: 'assets/images/templates/mate/mate_belgrano_piratas_alberdi.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_belgrano_dia_padre',
      category: 'futbol_cordoba',
      name: 'Belgrano — Feliz Día Papá',
      subtitle: 'Dedicatoria para papá pirata + estadio y escudos',
      file: 'assets/images/templates/mate/mate_belgrano_dia_padre.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Ideal regalo • Sumá tu texto'
    },
    {
      id: 'tpl_mate_belgrano_campeon_copas',
      category: 'futbol_cordoba',
      name: 'Belgrano — Campeón 24/05/2026 (Copas)',
      subtitle: 'Calavera, estadio, escudo y festejos con la copa',
      file: 'assets/images/templates/mate/mate_belgrano_campeon_copas.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_belgrano_campeon_idolos',
      category: 'futbol_cordoba',
      name: 'Belgrano — Campeón 24/05/2026 (Ídolos)',
      subtitle: 'Letra B, estadio, escudo CAB y figuras piratas',
      file: 'assets/images/templates/mate/mate_belgrano_campeon_idolos.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_belgrano_mi_vida',
      category: 'futbol_cordoba',
      name: 'Belgrano — La Vida me Hizo de Belgrano',
      subtitle: 'Frase icónica, ancla pirata y escudo CAB',
      file: 'assets/images/templates/mate/mate_belgrano_mi_vida.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Estilo limpio • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_belgrano_1905_clasico',
      category: 'futbol_cordoba',
      name: 'Belgrano — CAB 1905 Clásico',
      subtitle: 'Minimalista con escudo, calavera y 1905',
      file: 'assets/images/templates/mate/mate_belgrano_1905_clasico.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Estilo clásico • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_talleres_1913_collage',
      category: 'futbol_cordoba',
      name: 'Talleres — Collage 1913 & 1999',
      subtitle: 'Escudos, historia, estrellas y estadio',
      file: 'assets/images/templates/mate/mate_talleres_1913_collage.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_talleres_historia_1913',
      category: 'futbol_cordoba',
      name: 'Talleres — Grande por su Historia 1913',
      subtitle: 'Diseño sobrio con frase, escudo y año 1913',
      file: 'assets/images/templates/mate/mate_talleres_historia_1913.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Estilo clásico • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_talleres_matador',
      category: 'futbol_cordoba',
      name: 'Talleres — Club Atlético Matador',
      subtitle: 'Copa 1999, escudos, figuras y título Matador',
      file: 'assets/images/templates/mate/mate_talleres_matador.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_talleres_idolos',
      category: 'futbol_cordoba',
      name: 'Talleres — Ídolos Albiazules',
      subtitle: 'Collage con ídolos, escudo CAT y estadio',
      file: 'assets/images/templates/mate/mate_talleres_idolos.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_instituto_gloria',
      category: 'futbol_cordoba',
      name: 'Instituto ACC — La Gloria 1918',
      subtitle: 'El único club de la ciudad, Monumental y escudos',
      file: 'assets/images/templates/mate/mate_instituto_gloria.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_instituto_albirrojo',
      category: 'futbol_cordoba',
      name: 'Instituto ACC — Albirrojo 1918',
      subtitle: 'Ascenso 19/11/22, estadio y frase albirroja',
      file: 'assets/images/templates/mate/mate_instituto_albirrojo.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_instituto_minimal',
      category: 'futbol_cordoba',
      name: 'Instituto ACC — Clásico Minimalista',
      subtitle: 'Diseño sobrio con siglas IACC, 1918 y escudo',
      file: 'assets/images/templates/mate/mate_instituto_minimal.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Estilo clásico • Sumá tu nombre'
    },

    // --- FÚTBOL ARGENTINO & SELECCIÓN (12) ---
    {
      id: 'tpl_mate_seleccion_argentina',
      category: 'futbol_argentino',
      name: 'Selección Argentina — Campeones 18-12-22',
      subtitle: 'Messi, D10S, 3 estrellas, copas y fecha histórica',
      file: 'assets/images/templates/mate/mate_seleccion_argentina.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_boca_mitad_mas_uno',
      category: 'futbol_argentino',
      name: 'Boca Juniors — La Mitad Más Uno',
      subtitle: 'Collage con ídolos, escudo CABJ y copas',
      file: 'assets/images/templates/mate/mate_boca_mitad_mas_uno.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_boca_escudos',
      category: 'futbol_argentino',
      name: 'Boca Juniors — Escudos Históricos',
      subtitle: 'Evolución de escudos de Boca (personalizable)',
      file: 'assets/images/templates/mate/mate_boca_escudos.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Estilo clásico • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_river_plate',
      category: 'futbol_argentino',
      name: 'River Plate — CARP 9/12/18',
      subtitle: 'El Monumental, Libertadores, escudos e ídolos',
      file: 'assets/images/templates/mate/mate_river_plate.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_independiente',
      category: 'futbol_argentino',
      name: 'Independiente — Rey de Copas',
      subtitle: 'Escudo CAI, 7 Libertadores y títulos',
      file: 'assets/images/templates/mate/mate_independiente.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_racing_academia',
      category: 'futbol_argentino',
      name: 'Racing Club — La Academia',
      subtitle: 'El Cilindro de Avellaneda y escudos históricos',
      file: 'assets/images/templates/mate/mate_racing_academia.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_san_lorenzo',
      category: 'futbol_argentino',
      name: 'San Lorenzo — Los Cuervos 1908',
      subtitle: 'Escudos de Boedo, campeones de América y detalles',
      file: 'assets/images/templates/mate/mate_san_lorenzo.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_estudiantes_lp',
      category: 'futbol_argentino',
      name: 'Estudiantes de La Plata — El Pincha',
      subtitle: 'Zubeldía, Verón, Estadio UNO y mística pincha',
      file: 'assets/images/templates/mate/mate_estudiantes_lp.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_velez_sarsfield',
      category: 'futbol_argentino',
      name: 'Vélez Sarsfield — El Fortín',
      subtitle: 'Escudos clásicos del Club Atlético Vélez Sarsfield',
      file: 'assets/images/templates/mate/mate_velez_sarsfield.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Estilo clásico • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_boca_1905_clasico',
      category: 'futbol_argentino',
      name: 'Boca Juniors — Club Atlético 1905',
      subtitle: 'Escudos históricos CABJ, estrellas y año 1905',
      file: 'assets/images/templates/mate/mate_boca_1905_clasico.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Estilo clásico • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_river_madrid_2018',
      category: 'futbol_argentino',
      name: 'River Plate — 9/12/2018 & El Monumental',
      subtitle: '3-1, Pity, Quintero, Enzo, Gallardo, corbata Labruna y escudos',
      file: 'assets/images/templates/mate/mate_river_madrid_2018.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_messi_ultimo_tango',
      category: 'futbol_argentino',
      name: 'Messi — El Último Tango (2006–2022)',
      subtitle: 'Evolución mundialista de Messi: 2006, 2010, 2014, 2018 y Campeón 2022',
      file: 'assets/images/templates/mate/mate_messi_ultimo_tango.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },

    // --- POP & MÚSICA URBANA (13) ---
    {
      id: 'tpl_mate_tini_collage',
      category: 'pop_urbano',
      name: 'Tini — Collage & Retratos',
      subtitle: 'Futttura, retratos e íconos de Tini',
      file: 'assets/images/templates/mate/mate_tini_collage.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_tini_futttura',
      category: 'pop_urbano',
      name: 'Tini — Futttura & Canciones',
      subtitle: 'Frases, mariposas, 22 y símbolos de Futttura',
      file: 'assets/images/templates/mate/mate_tini_futttura.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_taylor_swift',
      category: 'pop_urbano',
      name: 'Taylor Swift — 1989 & Red',
      subtitle: 'Retrato, Shake It Off, 13 y eras icónicas',
      file: 'assets/images/templates/mate/mate_taylor_swift.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_lali',
      category: 'pop_urbano',
      name: 'Lali — Disciplina & Soy',
      subtitle: 'Símbolos, frases y estética pop de Lali',
      file: 'assets/images/templates/mate/mate_lali.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_maria_becerra',
      category: 'pop_urbano',
      name: 'María Becerra — La Nena de Argentina',
      subtitle: 'Retratos, frases y firmas de María Becerra',
      file: 'assets/images/templates/mate/mate_maria_becerra.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_karol_g_bichota',
      category: 'pop_urbano',
      name: 'Karol G — La Bichota TQG',
      subtitle: 'Retratos, flores, corazón y siglas KG',
      file: 'assets/images/templates/mate/mate_karol_g_bichota.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_duki',
      category: 'pop_urbano',
      name: 'Duki — Modo Diablo & 24/7',
      subtitle: 'Ameri, Rockstar, 5202 y tatuajes icónicos',
      file: 'assets/images/templates/mate/mate_duki.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_trueno',
      category: 'pop_urbano',
      name: 'Trueno — Real Gangsta Love',
      subtitle: 'Retratos, Feel Me y estética urbana',
      file: 'assets/images/templates/mate/mate_trueno.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_morat',
      category: 'pop_urbano',
      name: 'Morat — Banda & Símbolos',
      subtitle: 'Integrantes, guitarra, letras y logo Morat',
      file: 'assets/images/templates/mate/mate_morat.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_louis_tomlinson',
      category: 'pop_urbano',
      name: 'Louis Tomlinson — LT1 & FITF',
      subtitle: 'Retratos, 28, Doncaster y Two of Us',
      file: 'assets/images/templates/mate/mate_louis_tomlinson.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_milo_j_111',
      category: 'pop_urbano',
      name: 'Milo J — La Vida es Corta (111)',
      subtitle: 'Logo Milo J, 111 y frases de sus canciones',
      file: 'assets/images/templates/mate/mate_milo_j_111.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_tini_cupido',
      category: 'pop_urbano',
      name: 'Tini — I Love Tini & Cupido',
      subtitle: 'Logo Tini, Futttura, Martina Stoessel, Cupido y corazones',
      file: 'assets/images/templates/mate/mate_tini_cupido.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_lali_fanatico',
      category: 'pop_urbano',
      name: 'Lali — Fanático & Obsesión',
      subtitle: 'Retratos de Lali, Disciplina, ¿Quiénes Son?, 33 y letras',
      file: 'assets/images/templates/mate/mate_lali_fanatico.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },

    // --- ROCK NACIONAL & CUARTETO (14) ---
    {
      id: 'tpl_mate_airbag_collage',
      category: 'rock_cuarteto',
      name: 'Airbag — The Sardellis Collage',
      subtitle: 'Collage completo con guitarras, títulos y letras',
      file: 'assets/images/templates/mate/mate_airbag_collage.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_airbag_frases',
      category: 'rock_cuarteto',
      name: 'Airbag — Frases & Guitarras',
      subtitle: 'Retratos, guitarras eléctricas y frases',
      file: 'assets/images/templates/mate/mate_airbag_frases.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_airbag_callejeros',
      category: 'rock_cuarteto',
      name: 'Airbag x Callejeros',
      subtitle: 'Fusión rockera con Airbag y CJS',
      file: 'assets/images/templates/mate/mate_airbag_callejeros.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_calamaro',
      category: 'rock_cuarteto',
      name: 'Andrés Calamaro — Rock & Letras',
      subtitle: 'Retratos y frases inolvidables de El Salmón',
      file: 'assets/images/templates/mate/mate_calamaro.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_indio_solari',
      category: 'rock_cuarteto',
      name: 'Indio Solari — Los Redondos',
      subtitle: 'Retrato del Indio y frases ricoteras',
      file: 'assets/images/templates/mate/mate_indio_solari.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_tan_bionica',
      category: 'rock_cuarteto',
      name: 'Tan Biónica — La Melodía de Dios',
      subtitle: 'Chano, Ciudad Mágica y símbolos de la banda',
      file: 'assets/images/templates/mate/mate_tan_bionica.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_ulises_bueno',
      category: 'rock_cuarteto',
      name: 'Ulises Bueno — Puro Cuarteto',
      subtitle: 'Retratos, firma y escudo cuartetero cordobés',
      file: 'assets/images/templates/mate/mate_ulises_bueno.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_la_renga_73',
      category: 'rock_cuarteto',
      name: 'La Renga — Ponerle Alas a mi Destino (73)',
      subtitle: 'Logo La Renga, 73, estrellas y frases rockeras',
      file: 'assets/images/templates/mate/mate_la_renga_73.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_intoxicados',
      category: 'rock_cuarteto',
      name: 'Intoxicados — Frases & Rock',
      subtitle: 'Logo Intoxicados, "Todo esto va a pasar" y letras clásicas',
      file: 'assets/images/templates/mate/mate_intoxicados.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_charly_garcia',
      category: 'rock_cuarteto',
      name: 'Charly García — Say No More',
      subtitle: 'Retrato de Charly, 1951, Say No More y letras icónicas',
      file: 'assets/images/templates/mate/mate_charly_garcia.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_los_piojos_87',
      category: 'rock_cuarteto',
      name: 'Los Piojos — 87 & Ritual Piojoso',
      subtitle: 'Logo Los Piojos, 87, Civilización, Ciro y letras clásicas',
      file: 'assets/images/templates/mate/mate_los_piojos_87.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_indio_vivir_solo',
      category: 'rock_cuarteto',
      name: 'Indio Solari — Vivir Solo Cuesta Vida',
      subtitle: 'Retratos, PR, "A brillar mi amor" y "El lujo es vulgaridad"',
      file: 'assets/images/templates/mate/mate_indio_vivir_solo.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_abel_pintos',
      category: 'rock_cuarteto',
      name: 'Abel Pintos — Letras & Guitarra',
      subtitle: 'Retrato de Abel Pintos, guitarra y frases de sus canciones',
      file: 'assets/images/templates/mate/mate_abel_pintos.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_callejeros_alma',
      category: 'rock_cuarteto',
      name: 'Callejeros — Con Vos mi Alma se Volvió a Iluminar',
      subtitle: 'Logo Callejeros, CJS y frases clásicas del rock nacional',
      file: 'assets/images/templates/mate/mate_callejeros_alma.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },

    // --- SIGNOS & ASTROLOGÍA (6) ---
    {
      id: 'tpl_mate_signo_aries_luna',
      category: 'signos',
      name: 'Aries & Fases Lunares',
      subtitle: 'Signo de Aries, ciclos de la luna, sol y estrellas',
      file: 'assets/images/templates/mate/mate_signo_aries_luna.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño astral • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_signo_capricornio',
      category: 'signos',
      name: 'Signo Capricornio',
      subtitle: 'Constelación, Saturno y rasgos de Capricornio',
      file: 'assets/images/templates/mate/mate_signo_capricornio.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño astral • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_signo_escorpio',
      category: 'signos',
      name: 'Signo Escorpio',
      subtitle: 'Constelación, elemento agua, Plutón y escorpión',
      file: 'assets/images/templates/mate/mate_signo_escorpio.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño astral • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_signo_leo',
      category: 'signos',
      name: 'Signo Leo — Corazón de León',
      subtitle: 'León, constelación, "Corazón de león, alma de fuego" y lealtad',
      file: 'assets/images/templates/mate/mate_signo_leo.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño astral • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_signo_tauro',
      category: 'signos',
      name: 'Signo Tauro — Constante y Leal',
      subtitle: 'Venus, constelación de Tauro, "Cuando quiero algo, lo construyo"',
      file: 'assets/images/templates/mate/mate_signo_tauro.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño astral • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_11_11_suenos',
      category: 'signos',
      name: '11:11 — Hasta que Sea Como lo Soñamos',
      subtitle: 'Frase manifestación, 11:11, fases lunares, ojo turco y loto',
      file: 'assets/images/templates/mate/mate_11_11_suenos.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño astral • Sumá tu nombre'
    },

    // --- ANIME & PERSONAJES (3) ---
    {
      id: 'tpl_mate_dragon_ball',
      category: 'personajes',
      name: 'Dragon Ball — Shenlong & Gokú',
      subtitle: 'Dragón Shenlong, esferas del dragón, Gokú y Freezer',
      file: 'assets/images/templates/mate/mate_dragon_ball.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_dragon_ball_z_guerreros',
      category: 'personajes',
      name: 'Dragon Ball Z — Guerreros Z & Villanos',
      subtitle: 'Logo DBZ, Gokú, Vegeta, Gohan, Cell y Freezer',
      file: 'assets/images/templates/mate/mate_dragon_ball_z_guerreros.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_stranger_things',
      category: 'personajes',
      name: 'Stranger Things — Hellfire Club',
      subtitle: "Logo Stranger Things, Demogorgon, bicicletas y Friends Don't Lie",
      file: 'assets/images/templates/mate/mate_stranger_things.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },

    // --- ARGENTINA & TRADICIÓN (2) ---
    {
      id: 'tpl_mate_argentina_malvinas',
      category: 'criollos',
      name: 'Argentina — Mi Tierra Querida',
      subtitle: 'Islas Malvinas 2 de Abril 1982, Sol de Mayo y laureles',
      file: 'assets/images/templates/mate/mate_argentina_malvinas.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño patrio • Sumá tu nombre'
    },
    {
      id: 'tpl_mate_argentina_ruta40',
      category: 'criollos',
      name: 'Argentina — Ruta 40 & Patagonia',
      subtitle: 'Cordillera, faro del Fin del Mundo, Ruta 40, carpincho y yerba',
      file: 'assets/images/templates/mate/mate_argentina_ruta40.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño patrio • Sumá tu nombre'
    },

    // --- FÓRMULA 1 & AUTOMOVILISMO (1) ---
    {
      id: 'tpl_mate_formula_1',
      category: 'automovilismo',
      name: 'Fórmula 1 — Escuderías F1',
      subtitle: 'Logo F1 con Ferrari, Red Bull, Mercedes, Williams, Audi y Aston Martin',
      file: 'assets/images/templates/mate/mate_formula_1.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño completo • Sumá tu nombre'
    },

    // --- NATURALEZA & MASCOTAS (1) ---
    {
      id: 'tpl_mate_hojitas_salchicha',
      category: 'naturaleza',
      name: 'Hojitas Botánicas & Perro Salchicha',
      subtitle: 'Corona de ramas delicadas con perrito salchicha',
      file: 'assets/images/templates/mate/mate_hojitas_salchicha.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Diseño delicado • Sumá tu nombre'
    },

    // --- RELIGIÓN & FE (1) ---
    {
      id: 'tpl_papa_leon_xiv',
      templateId: 'tpl_papa_leon_xiv',
      category: 'religion',
      name: 'Papa León XIV',
      subtitle: 'Virola con arcos, cruz y símbolos 100% editables',
      file: 'assets/images/designs/papa_leon/thumb_papa_leon.png',
      useImagePreview: true,
      itemsCountHint: 'Diseño completo editable',
      apply: () => applyVirolaPresetTemplate('tpl_papa_leon_xiv')
    }
  ],

  termo: [
    // --- FÚTBOL DE CÓRDOBA (5) ---
    {
      id: 'tpl_termo_belgrano_campeones',
      category: 'futbol_cordoba',
      name: 'Belgrano — Campeones 2026',
      subtitle: 'Escudo CAB, calavera pirata y festejos (Vertical)',
      file: 'assets/images/templates/termo/termo_belgrano_campeones.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado vertical • Sumá tu nombre'
    },
    {
      id: 'tpl_termo_belgrano_1905',
      category: 'futbol_cordoba',
      name: 'Belgrano — Pirata 1905',
      subtitle: 'Ídolo, calavera, escudo CAB y año 1905 (Vertical)',
      file: 'assets/images/templates/termo/termo_belgrano_1905.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado vertical • Sumá tu nombre'
    },
    {
      id: 'tpl_termo_talleres_cuna',
      category: 'futbol_cordoba',
      name: 'Talleres — Desde la Cuna 1913',
      subtitle: 'Frase vertical, escudos, copa y figura (Vertical)',
      file: 'assets/images/templates/termo/termo_talleres_cuna.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado vertical • Sumá tu nombre'
    },
    {
      id: 'tpl_termo_talleres_1913',
      category: 'futbol_cordoba',
      name: 'Talleres — Escudos 1913 Clásico',
      subtitle: 'Escudos históricos albiazules y La Boutique (Vertical)',
      file: 'assets/images/templates/termo/termo_talleres_1913.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado vertical • Sumá tu nombre'
    },
    {
      id: 'tpl_termo_instituto_acc',
      category: 'futbol_cordoba',
      name: 'Instituto ACC — Escudos Históricos',
      subtitle: 'Cuatro escudos históricos de La Gloria (Vertical)',
      file: 'assets/images/templates/termo/termo_instituto_acc.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado vertical • Sumá tu nombre'
    },

    // --- FÚTBOL ARGENTINO & SELECCIÓN (4) ---
    {
      id: 'tpl_termo_360_argentina',
      category: 'futbol_argentino',
      name: 'Selección Argentina — Grabado 360°',
      subtitle: 'Envolvente completo: Messi, Diego, 3 estrellas y copas',
      file: 'assets/images/templates/termo/termo_360_argentina.png',
      useImagePreview: true,
      isImageTemplate: true,
      is360: true,
      itemsCountHint: 'Grabado 360° envolvente'
    },
    {
      id: 'tpl_termo_argentina',
      category: 'futbol_argentino',
      name: 'Selección Argentina — Vertical',
      subtitle: 'Messi con la Copa, escudo AFA y D10S (Vertical)',
      file: 'assets/images/templates/termo/termo_argentina.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado vertical • Sumá tu nombre'
    },
    {
      id: 'tpl_termo_360_river',
      category: 'futbol_argentino',
      name: 'River Plate — Grabado 360°',
      subtitle: 'Envolvente completo: El Monumental, 9/12/18 y copas',
      file: 'assets/images/templates/termo/termo_360_river.png',
      useImagePreview: true,
      isImageTemplate: true,
      is360: true,
      itemsCountHint: 'Grabado 360° envolvente'
    },
    {
      id: 'tpl_termo_river_vertical',
      category: 'futbol_argentino',
      name: 'River Plate — CARP 9/12/18',
      subtitle: 'Escudos, Gallardo, Libertadores y festejos (Vertical)',
      file: 'assets/images/templates/termo/termo_river_vertical.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado vertical • Sumá tu nombre'
    },

    // --- POP & MÚSICA URBANA (2) ---
    {
      id: 'tpl_termo_taylor_swift',
      category: 'pop_urbano',
      name: 'Taylor Swift — 1989 & Shake It Off',
      subtitle: 'Retrato, lentes, corazón y bola disco (Vertical)',
      file: 'assets/images/templates/termo/termo_taylor_swift.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado vertical • Sumá tu nombre'
    },
    {
      id: 'tpl_termo_tini_futttura',
      category: 'pop_urbano',
      name: 'Tini — Futttura Collage',
      subtitle: 'Frases, símbolos y éxitos de Futttura (Vertical)',
      file: 'assets/images/templates/termo/termo_tini_futttura.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado vertical • Sumá tu nombre'
    },

    // --- ROCK NACIONAL & CUARTETO (2) ---
    {
      id: 'tpl_termo_la_renga_73',
      category: 'rock_cuarteto',
      name: 'La Renga — 73 & Ponerle Alas a mi Destino',
      subtitle: 'Logo La Renga, 73, símbolos y frase (Vertical)',
      file: 'assets/images/templates/termo/termo_la_renga_73.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado vertical • Sumá tu nombre'
    },
    {
      id: 'tpl_termo_airbag_calaveras',
      category: 'rock_cuarteto',
      name: 'Airbag — Logo & Calaveras en Llamas',
      subtitle: 'Logo vertical de Airbag con calaveras flameantes (Vertical)',
      file: 'assets/images/templates/termo/termo_airbag_calaveras.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado vertical • Sumá tu nombre'
    },

    // --- ANIME & PERSONAJES (2) ---
    {
      id: 'tpl_termo_dragon_ball_z_goku',
      category: 'personajes',
      name: 'Dragon Ball Z — Gokú & Esferas del Dragón',
      subtitle: 'Logo DBZ, Gokú con esferas y Super Saiyajin (Vertical)',
      file: 'assets/images/templates/termo/termo_dragon_ball_z_goku.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado vertical • Sumá tu nombre'
    },
    {
      id: 'tpl_termo_dragon_ball_shenlong',
      category: 'personajes',
      name: 'Dragon Ball — Gokú Niño & Shenlong',
      subtitle: 'Gokú en la nube voladora, dragón Shenlong y esferas (Vertical)',
      file: 'assets/images/templates/termo/termo_dragon_ball_shenlong.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado vertical • Sumá tu nombre'
    }
  ],

  caja: [
    // --- FÚTBOL ARGENTINO & SELECCIÓN (8) ---
    {
      id: 'tpl_caja_seleccion_gloria',
      category: 'futbol_argentino',
      name: 'Selección — Coronados de Gloria',
      subtitle: 'Messi, Diego, Copa del Mundo y equipo campeón',
      file: 'assets/images/templates/caja/caja_seleccion_gloria.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado en tapa • Sumá tu texto'
    },
    {
      id: 'tpl_caja_messi_campeon',
      category: 'futbol_argentino',
      name: 'Lionel Messi — Argentina Campeón',
      subtitle: 'Messi besando la Copa, firma y 3 estrellas',
      file: 'assets/images/templates/caja/caja_messi_campeon.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado en tapa • Sumá tu texto'
    },
    {
      id: 'tpl_caja_mates_eternos_afa',
      category: 'futbol_argentino',
      name: 'Que tus Mates sean Eternos — AFA',
      subtitle: 'Frase matera con escudo AFA, 3 estrellas y trofeos',
      file: 'assets/images/templates/caja/caja_mates_eternos_afa.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado en tapa • Sumá tu texto'
    },
    {
      id: 'tpl_caja_boca_mitad_mas_uno',
      category: 'futbol_argentino',
      name: 'Boca Juniors — La Mitad Más Uno',
      subtitle: 'Escudo CABJ e ídolos históricos xeneizes',
      file: 'assets/images/templates/caja/caja_boca_mitad_mas_uno.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado en tapa • Sumá tu texto'
    },
    {
      id: 'tpl_caja_boca_escudo_idolo',
      category: 'futbol_argentino',
      name: 'Boca Juniors — Escudo & Festejo',
      subtitle: 'Diseño limpio con escudo CABJ y festejo clásico',
      file: 'assets/images/templates/caja/caja_boca_escudo_idolo.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado en tapa • Sumá tu texto'
    },
    {
      id: 'tpl_caja_river_monumental',
      category: 'futbol_argentino',
      name: 'River Plate — El Monumental & Copas',
      subtitle: 'Estadio Monumental, Copa Libertadores e ídolos',
      file: 'assets/images/templates/caja/caja_river_monumental.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado en tapa • Sumá tu texto'
    },
    {
      id: 'tpl_caja_river_el_mas_grande',
      category: 'futbol_argentino',
      name: 'River Plate — El Más Grande & Estadio',
      subtitle: 'Escudo CARP clásico, "El Más Grande" y El Monumental',
      file: 'assets/images/templates/caja/caja_river_el_mas_grande.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado en tapa • Sumá tu texto'
    },
    {
      id: 'tpl_caja_messi_festejo',
      category: 'futbol_argentino',
      name: 'Lionel Messi — Festejo Selección',
      subtitle: 'Retrato de alto contraste de Messi celebrando con la celeste y blanca',
      file: 'assets/images/templates/caja/caja_messi_festejo.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado en tapa • Sumá tu texto'
    },

    // --- REGALOS & FECHAS ESPECIALES (6) ---
    {
      id: 'tpl_caja_mama_mejor_mundo',
      category: 'regalos',
      name: 'Día de la Madre — La Mejor Mamá del Mundo',
      subtitle: 'Tipografía clásica elegante con flores silvestres',
      file: 'assets/images/templates/caja/caja_mama_mejor_mundo.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Ideal regalo • Sumá dedicatoria'
    },
    {
      id: 'tpl_caja_mama_eres_mi_todo',
      category: 'regalos',
      name: 'Día de la Madre — Eres Mi Todo',
      subtitle: 'Corona, lettering moderno y corazones',
      file: 'assets/images/templates/caja/caja_mama_eres_mi_todo.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Ideal regalo • Sumá dedicatoria'
    },
    {
      id: 'tpl_caja_mama_te_amo_floral',
      category: 'regalos',
      name: 'Día de la Madre — Te Amo Mamá Floral',
      subtitle: 'Ilustración floral con mariposas, corazones y regalo',
      file: 'assets/images/templates/caja/caja_mama_te_amo_floral.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Ideal regalo • Sumá dedicatoria'
    },
    {
      id: 'tpl_caja_mama_fuerte_emprendedora',
      category: 'regalos',
      name: 'Día de la Madre — Mamá Fuerte y Emprendedora',
      subtitle: 'Diseño ilustrado con flores, corona y mariposas',
      file: 'assets/images/templates/caja/caja_mama_fuerte_emprendedora.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Ideal regalo • Sumá dedicatoria'
    },
    {
      id: 'tpl_caja_dia_del_padre',
      category: 'regalos',
      name: 'Día del Padre — La Vida es Mejor con un Papá como Vos',
      subtitle: 'Dedicatoria Feliz Día Papá con lettering y estrellas',
      file: 'assets/images/templates/caja/caja_dia_del_padre.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Ideal regalo • Sumá dedicatoria'
    },
    {
      id: 'tpl_caja_regalo_incondicional',
      category: 'regalos',
      name: 'Regalo Especial — Gracias por Ser Incondicional',
      subtitle: 'Dedicatoria emotiva ideal para mamá, papá o seres queridos',
      file: 'assets/images/templates/caja/caja_regalo_incondicional.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Ideal regalo • Sumá dedicatoria'
    },

    // --- FÚTBOL DE CÓRDOBA (4) ---
    {
      id: 'tpl_caja_belgrano_pirata',
      category: 'futbol_cordoba',
      name: 'Belgrano — El Pirata Cordobés 1905',
      subtitle: 'Marco ornamental, calavera pirata, barco y escudo CAB',
      file: 'assets/images/templates/caja/caja_belgrano_pirata.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado en tapa • Sumá tu texto'
    },
    {
      id: 'tpl_caja_belgrano_campeon',
      category: 'futbol_cordoba',
      name: 'Belgrano — Campeón Apertura 2026',
      subtitle: 'Collage de festejos, estrella y escudo CAB',
      file: 'assets/images/templates/caja/caja_belgrano_campeon.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado en tapa • Sumá tu texto'
    },
    {
      id: 'tpl_caja_belgrano_mona',
      category: 'futbol_cordoba',
      name: 'Belgrano & La Mona Jiménez',
      subtitle: 'Escudo CAB, La Mona y "¿Quién se ha tomado todo el vino?"',
      file: 'assets/images/templates/caja/caja_belgrano_mona.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado en tapa • Sumá tu texto'
    },
    {
      id: 'tpl_caja_instituto_acc',
      category: 'futbol_cordoba',
      name: 'Instituto ACC — Monumental 1918',
      subtitle: 'Estadio de Alta Córdoba, escudos y 1918',
      file: 'assets/images/templates/caja/caja_instituto_acc.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado en tapa • Sumá tu texto'
    },

    // --- POP & MÚSICA URBANA (3) ---
    {
      id: 'tpl_caja_milo_j',
      category: 'pop_urbano',
      name: 'Milo J — Morocho Color Lodo',
      subtitle: 'Desde Morón, retrato e inscripción de Milo J',
      file: 'assets/images/templates/caja/caja_milo_j.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado en tapa • Sumá tu texto'
    },
    {
      id: 'tpl_caja_tini_futttura',
      category: 'pop_urbano',
      name: 'Tini — Futttura & Letras',
      subtitle: 'Letras de canciones, firma y símbolos de Tini',
      file: 'assets/images/templates/caja/caja_tini_futttura.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado en tapa • Sumá tu texto'
    },
    {
      id: 'tpl_caja_tini_retrato',
      category: 'pop_urbano',
      name: 'Tini — Retrato Artístico',
      subtitle: 'Retrato de alto contraste con tipografía TINI',
      file: 'assets/images/templates/caja/caja_tini_retrato.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado en tapa • Sumá tu texto'
    },

    // --- ANIME & PERSONAJES (5) ---
    {
      id: 'tpl_caja_diarios_apotecaria',
      category: 'personajes',
      name: 'Diarios de una Apotecaria',
      subtitle: 'Ilustración estilo manga de Maomao y Jinshi',
      file: 'assets/images/templates/caja/caja_diarios_apotecaria.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado en tapa • Sumá tu texto'
    },
    {
      id: 'tpl_caja_stitch_gorro',
      category: 'personajes',
      name: 'Stitch — Gorro Navideño',
      subtitle: 'Ilustración de Stitch festejando con gorro de Navidad',
      file: 'assets/images/templates/caja/caja_stitch_gorro.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado en tapa • Sumá tu texto'
    },
    {
      id: 'tpl_caja_stitch_luces',
      category: 'personajes',
      name: 'Stitch — Luces Navideñas',
      subtitle: 'Ilustración divertida de Stitch con guirnalda de luces',
      file: 'assets/images/templates/caja/caja_stitch_luces.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado en tapa • Sumá tu texto'
    },
    {
      id: 'tpl_caja_dragon_ball_z_collage',
      category: 'personajes',
      name: 'Dragon Ball Z — Collage Guerreros Z',
      subtitle: 'Gokú, Vegeta, Gohan, Cell, Freezer y Majin Boo',
      file: 'assets/images/templates/caja/caja_dragon_ball_z_collage.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado en tapa • Sumá tu texto'
    },
    {
      id: 'tpl_caja_dragon_ball_z_goku',
      category: 'personajes',
      name: 'Dragon Ball Z — Gokú Super Saiyajin',
      subtitle: 'Ilustración de Gokú y logo oficial Dragon Ball Z',
      file: 'assets/images/templates/caja/caja_dragon_ball_z_goku.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado en tapa • Sumá tu texto'
    },

    // --- ROCK NACIONAL & CUARTETO (3) ---
    {
      id: 'tpl_caja_callejeros_airbag',
      category: 'rock_cuarteto',
      name: 'Callejeros x Airbag',
      subtitle: 'Collage rockero con CJS y Airbag en vivo',
      file: 'assets/images/templates/caja/caja_callejeros_airbag.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado en tapa • Sumá tu texto'
    },
    {
      id: 'tpl_caja_pastillas_del_abuelo',
      category: 'rock_cuarteto',
      name: 'Las Pastillas del Abuelo',
      subtitle: 'Logo clásico y símbolos musicales de Las Pastillas',
      file: 'assets/images/templates/caja/caja_pastillas_del_abuelo.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado en tapa • Sumá tu texto'
    },
    {
      id: 'tpl_caja_airbag_calaveras',
      category: 'rock_cuarteto',
      name: 'Airbag — Calaveras & 96',
      subtitle: 'Logo Airbag, 96, calaveras en llamas y bandera argentina',
      file: 'assets/images/templates/caja/caja_airbag_calaveras.png',
      useImagePreview: true,
      isImageTemplate: true,
      itemsCountHint: 'Grabado en tapa • Sumá tu texto'
    }
  ]
};

// Vincular automáticamente el método apply() a cada plantilla
['mate', 'termo', 'caja'].forEach(prodKey => {
  PRODUCT_TEMPLATES[prodKey].forEach(tpl => {
    tpl.product = prodKey;
    if (typeof tpl.apply !== 'function') {
      tpl.apply = tpl.isImageTemplate
        ? () => applyImageTemplate(prodKey, tpl)
        : () => applyStructuredTemplate(prodKey, tpl);
    }
  });
});

// ==========================================================================
// INTEGRACIÓN DINÁMICA DE ÍCONOS Y PLANTILLAS DEL PANEL DE ADMINISTRACIÓN
// ==========================================================================
const INITIAL_STATIC_VECTOR_CATEGORIES = JSON.parse(JSON.stringify(VECTOR_CATEGORIES));
const INITIAL_STATIC_PRODUCT_TEMPLATES = {
  mate: [...PRODUCT_TEMPLATES.mate],
  termo: [...PRODUCT_TEMPLATES.termo],
  caja: [...PRODUCT_TEMPLATES.caja]
};

function applyGenericCustomTemplate(tpl) {
  if (!tpl) return;
  const targetProduct = tpl.product || 'mate';
  if (studio.activeProduct !== targetProduct) {
    studio.activeProduct = targetProduct;
    const prodDef = PRODUCTS_CATALOG[targetProduct];
    if (prodDef) studio.selectedMateId = prodDef.defaultModel;
    renderProductSelectorCardsUI();
    renderModelsDropdown();
    updateStageBadge();
    updatePriceDisplay();
    if (typeof syncCurvatureControlsVisibility === 'function') syncCurvatureControlsVisibility();
  }

  if (typeof saveStudioHistoryState === 'function') {
    saveStudioHistoryState();
  }

  const { cx, cy, rRing } = STUDIO_CONFIG;
  const ts = Date.now();

  const newItems = (tpl.items || []).map((elem, idx) => {
    const itemId = `tpl_${elem.type || 'item'}_${ts}_${idx}_${Math.floor(Math.random() * 1000)}`;
    const loc = elem.location || (idx === 0 ? 'top' : (idx === 1 ? 'bottom' : 'center'));

    if (elem.type === 'text') {
      const isTop = loc === 'top';
      const angle = isTop ? 270 : (loc === 'bottom' ? 90 : (elem.angle || 270));
      const rad = (angle * Math.PI) / 180;
      return {
        id: itemId,
        type: 'text',
        text: elem.text || 'TEXTO',
        font: elem.font || 'Cinzel',
        fontSize: elem.fontSize || 20,
        scale: elem.scale || 1.0,
        rotation: elem.rotation || 0,
        location: loc,
        arcPosition: targetProduct === 'mate' ? (isTop ? 'top' : 'bottom') : 'straight',
        angle: targetProduct === 'mate' ? angle : 0,
        radius: elem.radius || rRing,
        x: targetProduct === 'mate' ? (cx + rRing * Math.cos(rad)) : (elem.x || cx),
        y: targetProduct === 'mate' ? (cy + rRing * Math.sin(rad)) : (elem.y || (isTop ? 150 : (loc === 'bottom' ? 350 : 250)))
      };
    } else {
      // Icon / Image uploaded from Admin
      const isTop = loc === 'top';
      const isBottom = loc === 'bottom';
      const angle = isTop ? 270 : (isBottom ? 90 : (elem.angle !== undefined ? elem.angle : 90));
      const iconRadius = (elem.type === 'image' && targetProduct === 'mate') ? 0 : ((loc === 'center') ? 0 : (elem.radius || rRing));

      let calcX = cx;
      let calcY = cy;
      if (targetProduct === 'mate') {
        const rad = (angle * Math.PI) / 180;
        calcX = cx + iconRadius * Math.cos(rad);
        calcY = cy + iconRadius * Math.sin(rad);
      } else {
        calcX = elem.x || cx;
        calcY = elem.y || (isTop ? 180 : (isBottom ? 320 : 250));
      }

      const isMateFullImage = elem.type === 'image' && targetProduct === 'mate';
      const defaultScale = elem.type === 'image' ? (targetProduct === 'mate' ? 10.2 : 3.2) : 1.15;
      return {
        id: itemId,
        type: 'icon',
        graphicId: elem.graphicId || elem.id || 'custom_icon',
        name: elem.name || tpl.name || 'Grabado',
        file: elem.file,
        fileBlack: elem.fileBlack || elem.file,
        fileWhite: elem.fileWhite || elem.file,
        scale: elem.scale || defaultScale,
        angle: targetProduct === 'mate' ? angle : 0,
        radius: iconRadius,
        rotation: elem.rotation || 0,
        x: calcX,
        y: calcY,
        isFullVirolaTemplate: isMateFullImage,
        isTemplateArtwork: elem.type === 'image'
      };
    }
  });

  studio.items = newItems;
  studio.activeItemId = studio.items.length > 0 ? studio.items[0].id : null;
  studio.activeTemplateId = tpl.id;
  studio.activeTemplateName = tpl.name;

  renderVirolaCanvas();
  if (typeof renderTextLayersUI === 'function') renderTextLayersUI();
  if (typeof updateActiveItemFloatingBar === 'function') updateActiveItemFloatingBar();
  if (typeof updatePriceDisplay === 'function') updatePriceDisplay();
  if (typeof updateFloatingBarValues === 'function') updateFloatingBarValues();
  if (typeof renderRibbonHistoryControls === 'function') renderRibbonHistoryControls();
  if (typeof updateEditorContextBar === 'function') updateEditorContextBar();
  if (studio.viewMode === '360' && typeof render360Canvas === 'function') render360Canvas();

  showNotificationToast(`Plantilla "${tpl.name}" aplicada. Podés editarla a tu gusto.`, 'fa-check');
}

function renderDynamicRibbonCategoryButtons() {
  renderRibbonCategoryDropdown();
}

function loadDynamicCustomizerAssets() {
  // 1. Cargar íconos guardados y eliminados
  const deletedIcons = (() => {
    try {
      const raw = localStorage.getItem('mates_rio_deleted_customizer_icons');
      return raw ? (JSON.parse(raw) || []) : [];
    } catch (e) { return []; }
  })();

  const customIcons = (() => {
    try {
      const raw = localStorage.getItem('mates_rio_customizer_icons');
      return raw ? (JSON.parse(raw) || []) : [];
    } catch (e) { return []; }
  })();

  // Restaurar categorías base eliminando IDs borrados
  for (const k of Object.keys(VECTOR_CATEGORIES)) {
    delete VECTOR_CATEGORIES[k];
  }
  for (const k of Object.keys(INITIAL_STATIC_VECTOR_CATEGORIES)) {
    VECTOR_CATEGORIES[k] = {
      name: INITIAL_STATIC_VECTOR_CATEGORIES[k].name,
      items: INITIAL_STATIC_VECTOR_CATEGORIES[k].items.filter(i => !deletedIcons.includes(i.id))
    };
  }

  // Incorporar íconos personalizados de admin
  customIcons.forEach(icon => {
    if (deletedIcons.includes(icon.id)) return;
    const cat = icon.category || 'simbolos';
    if (!VECTOR_CATEGORIES[cat]) {
      const catDisplayName = cat.charAt(0).toUpperCase() + cat.slice(1);
      VECTOR_CATEGORIES[cat] = {
        name: icon.categoryName || catDisplayName,
        items: []
      };
    }
    const existingIdx = VECTOR_CATEGORIES[cat].items.findIndex(i => i.id === icon.id);
    const itemData = {
      id: icon.id,
      name: icon.name,
      file: icon.file,
      fileBlack: icon.fileBlack || icon.file,
      fileWhite: icon.fileWhite || icon.file,
      isCustom: true
    };
    if (existingIdx !== -1) {
      VECTOR_CATEGORIES[cat].items[existingIdx] = itemData;
    } else {
      VECTOR_CATEGORIES[cat].items.push(itemData);
    }
  });

  // 2. Restaurar categorías de plantillas base + cargar plantillas guardadas y eliminadas
  for (const k of Object.keys(TEMPLATE_CATEGORIES)) {
    delete TEMPLATE_CATEGORIES[k];
  }
  for (const k of Object.keys(DEFAULT_TEMPLATE_CATEGORIES)) {
    TEMPLATE_CATEGORIES[k] = { ...DEFAULT_TEMPLATE_CATEGORIES[k] };
  }

  const deletedTemplates = (() => {
    try {
      const raw = localStorage.getItem('mates_rio_deleted_customizer_templates');
      return raw ? (JSON.parse(raw) || []) : [];
    } catch (e) { return []; }
  })();

  const customTemplates = (() => {
    try {
      const raw = localStorage.getItem('mates_rio_customizer_templates');
      return raw ? (JSON.parse(raw) || []) : [];
    } catch (e) { return []; }
  })();

  ['mate', 'termo', 'caja'].forEach(prod => {
    PRODUCT_TEMPLATES[prod] = (INITIAL_STATIC_PRODUCT_TEMPLATES[prod] || []).filter(t => !deletedTemplates.includes(t.id));
  });

  customTemplates.forEach(tpl => {
    if (deletedTemplates.includes(tpl.id)) return;
    const prod = tpl.product || 'mate';
    if (!PRODUCT_TEMPLATES[prod]) PRODUCT_TEMPLATES[prod] = [];

    const catKey = (tpl.category || 'destacadas').toLowerCase().trim();
    if (!TEMPLATE_CATEGORIES[catKey]) {
      const displayName = tpl.categoryName || (catKey === 'destacadas' ? 'Diseños Destacados' : (catKey.charAt(0).toUpperCase() + catKey.slice(1).replace(/_/g, ' ')));
      TEMPLATE_CATEGORIES[catKey] = {
        id: catKey,
        name: displayName,
        icon: 'fa-sparkles',
        description: 'Plantillas exclusivas agregadas desde el taller de Mates Río.'
      };
    }

    const existingIdx = PRODUCT_TEMPLATES[prod].findIndex(t => t.id === tpl.id);
    const existingBuiltin = existingIdx !== -1 ? PRODUCT_TEMPLATES[prod][existingIdx] : null;
    const keepBuiltinApply = Boolean(
      existingBuiltin &&
      typeof existingBuiltin.apply === 'function' &&
      (!tpl.items || tpl.items.length === 0 || (tpl.file && tpl.file === existingBuiltin.file))
    );
    const tplObj = {
      ...(existingBuiltin || {}),
      id: tpl.id,
      name: tpl.name || (existingBuiltin && existingBuiltin.name) || 'Plantilla',
      subtitle: tpl.subtitle || (existingBuiltin && existingBuiltin.subtitle) || 'Plantilla de Grabado',
      category: catKey,
      categoryName: TEMPLATE_CATEGORIES[catKey].name,
      file: tpl.file || (existingBuiltin && existingBuiltin.file) || 'assets/images/designs/soldemayo.svg',
      useImagePreview: true,
      product: prod,
      items: tpl.items || (existingBuiltin && existingBuiltin.items) || [],
      isCustom: !keepBuiltinApply,
      apply: keepBuiltinApply ? existingBuiltin.apply : () => applyGenericCustomTemplate(tpl)
    };
    if (existingIdx !== -1) {
      PRODUCT_TEMPLATES[prod][existingIdx] = tplObj;
    } else {
      PRODUCT_TEMPLATES[prod].push(tplObj);
    }
  });

  // 3. Renderizar botones de categorías si se crearon nuevas
  renderDynamicRibbonCategoryButtons();

  // 4. Actualizar carruseles de ribbon, catálogo modal y vistas del flujo guiado
  if (typeof renderRibbonQuickDesigns === 'function') {
    renderRibbonQuickDesigns(studio.activeCategory || 'deportes');
  }
  if (typeof renderRibbonTemplatesForActiveProduct === 'function') {
    renderRibbonTemplatesForActiveProduct();
  }
  if (typeof renderModalCatalogGrid === 'function') {
    renderModalCatalogGrid('all');
  }
  if (typeof renderTemplateCategoriesGrid === 'function') {
    renderTemplateCategoriesGrid();
  }
  if (typeof renderTemplateCategoryGallery === 'function' && studio.selectedTemplateCategory) {
    renderTemplateCategoryGallery(studio.selectedTemplateCategory);
  }
}

window.loadDynamicCustomizerAssets = loadDynamicCustomizerAssets;
window.applyGenericCustomTemplate = applyGenericCustomTemplate;

window.addEventListener('storage', (e) => {
  if (e.key === 'mates_rio_customizer_icons' || 
      e.key === 'mates_rio_customizer_templates' ||
      e.key === 'mates_rio_deleted_customizer_icons' ||
      e.key === 'mates_rio_deleted_customizer_templates') {
    loadDynamicCustomizerAssets();
  }
  if (e.key === 'mates_rio_custom_products' ||
      e.key === 'mates_rio_edited_products' ||
      e.key === 'mates_rio_deleted_products' ||
      e.key === 'mates_rio_inventory' ||
      e.key === 'mates_rio_customization_pricing') {
    if (typeof syncStudioPricingFromAdmin === 'function') syncStudioPricingFromAdmin();
    else if (typeof syncCatalogModelsIntoStudio === 'function') syncCatalogModelsIntoStudio();
    if (typeof updatePriceDisplay === 'function') updatePriceDisplay();
  }
});

window.addEventListener('storeStateUpdated', () => {
  loadDynamicCustomizerAssets();
  if (typeof syncStudioPricingFromAdmin === 'function') syncStudioPricingFromAdmin();
  else if (typeof syncCatalogModelsIntoStudio === 'function') syncCatalogModelsIntoStudio();
  if (typeof updatePriceDisplay === 'function') updatePriceDisplay();
});

function renderRibbonTemplatesForActiveProduct() {
  const container = document.getElementById('ribbon-quick-templates');
  const labelEl = document.getElementById('templates-product-label');
  const instrEl = document.getElementById('ribbon-templates-instruction');
  if (!container) return;

  const prodKey = studio.activeProduct || 'mate';
  const prodNames = { mate: 'Virola de Mate', termo: 'Termo de Acero', caja: 'Caja de Presentación' };
  if (labelEl) labelEl.textContent = prodNames[prodKey] || 'Plantillas';
  if (instrEl) instrEl.textContent = `Plantillas prediseñadas para ${prodNames[prodKey] || 'este producto'}`;

  const list = PRODUCT_TEMPLATES[prodKey] || [];
  if (list.length === 0) {
    container.innerHTML = `<span style="font-size: 0.8rem; color: #71717a; padding: 10px;">Próximamente plantillas para este producto</span>`;
    return;
  }

  container.innerHTML = list.map(item => `
    <button type="button" class="ribbon-template-card-btn" onclick="applyProductTemplate('${prodKey}', '${item.id}')" title="Aplicar plantilla: ${item.name}">
      <span class="ribbon-template-thumb">
        <img src="${item.file}" alt="${item.name}" loading="lazy" />
      </span>
      <span class="ribbon-template-info">
        <strong class="ribbon-template-title">${item.name}</strong>
        <small class="ribbon-template-sub">${item.subtitle || 'Plantilla Editable'}</small>
      </span>
    </button>
  `).join('');
}

function applyProductTemplate(prodKey, tplId) {
  const list = PRODUCT_TEMPLATES[prodKey] || [];
  const tpl = list.find(t => t.id === tplId);
  if (tpl && typeof tpl.apply === 'function') {
    tpl.apply();
    studio.activeTemplateId = tpl.id;
    studio.activeTemplateName = tpl.name;
    if (typeof updateEditorContextBar === 'function') updateEditorContextBar();
  }
}

function scrollRibbonTemplates(delta) {
  const track = document.getElementById('ribbon-quick-templates');
  if (track) track.scrollBy({ left: delta, behavior: 'smooth' });
}

// ==========================================================================
// MOTOR DEL FLUJO GUIADO: PRODUCTO -> MODALIDAD -> CATEGORÍAS -> PLANTILLAS -> ESTUDIO
// ==========================================================================
function getShortProductName(prodKey) {
  if (prodKey === 'termo') return 'Termo';
  if (prodKey === 'caja') return 'Caja de presentación';
  return 'Mate';
}

function getProductDisplayPrice(prodKey) {
  const cardEl = document.getElementById(`card-price-${prodKey}`);
  if (cardEl && cardEl.textContent.trim()) return cardEl.textContent.trim();
  const prod = PRODUCTS_CATALOG[prodKey];
  if (prod && prod.models && prod.models[0]) {
    return `$ ${prod.models[0].price.toLocaleString('es-AR')}`;
  }
  return '';
}

function getTemplateCategoriesForProduct(prodKey) {
  const list = PRODUCT_TEMPLATES[prodKey] || [];
  const catIds = [];
  list.forEach(tpl => {
    const cid = tpl.category || 'criollos';
    if (!catIds.includes(cid)) catIds.push(cid);
  });

  // Respetar el orden curado de DEFAULT_TEMPLATE_CATEGORIES primero, luego nuevas categorías personalizadas
  const orderedIds = [
    ...Object.keys(DEFAULT_TEMPLATE_CATEGORIES).filter(id => catIds.includes(id)),
    ...catIds.filter(id => !DEFAULT_TEMPLATE_CATEGORIES[id])
  ];

  return orderedIds.map(catId => {
    const meta = TEMPLATE_CATEGORIES[catId] || {
      id: catId,
      name: catId.charAt(0).toUpperCase() + catId.slice(1),
      icon: 'fa-layer-group',
      description: 'Plantillas prediseñadas 100% editables.'
    };
    const templates = list.filter(t => (t.category || 'criollos') === catId);
    return {
      ...meta,
      count: templates.length,
      templates
    };
  });
}

function renderTemplateMiniPreviewSvg(tpl, prodKey) {
  // Miniaturas de imagen dedicada (plantillas finales PNG + Papa León XIV + subidas desde Admin)
  if (tpl.useImagePreview && tpl.file) {
    if (prodKey === 'mate') {
      if (tpl.isImageTemplate) {
        return `
          <svg viewBox="0 0 220 220" class="tpl-mini-svg tpl-mini-svg-mate-art" aria-hidden="true">
            <circle cx="110" cy="110" r="102" fill="#ffffff" stroke="#e4e4e7" stroke-width="1.5" />
            <image href="${tpl.file}" x="8" y="8" width="204" height="204" preserveAspectRatio="xMidYMid meet" />
          </svg>
        `;
      }
      return `
        <svg viewBox="0 0 220 220" class="tpl-mini-svg" aria-hidden="true">
          <circle cx="110" cy="110" r="98" fill="#18181b" />
          <circle cx="110" cy="110" r="92" fill="#faf8f5" stroke="#09090b" stroke-width="2" />
          <circle cx="110" cy="110" r="56" fill="#18181b" />
          <image href="${tpl.file}" x="24" y="24" width="172" height="172" preserveAspectRatio="xMidYMid meet" />
        </svg>
      `;
    }
    if (prodKey === 'termo') {
      if (tpl.is360) {
        return `
          <svg viewBox="0 0 260 200" class="tpl-mini-svg tpl-mini-svg-termo360" aria-hidden="true">
            <rect x="8" y="14" width="244" height="172" rx="10" fill="#ffffff" stroke="#09090b" stroke-width="2" />
            <image href="${tpl.file}" x="16" y="22" width="228" height="156" preserveAspectRatio="xMidYMid meet" />
          </svg>
        `;
      }
      return `
        <svg viewBox="0 0 180 220" class="tpl-mini-svg" aria-hidden="true">
          <rect x="66" y="8" width="48" height="13" rx="4" fill="#18181b" />
          <rect x="52" y="21" width="76" height="190" rx="10" fill="#ffffff" stroke="#09090b" stroke-width="2" />
          <image href="${tpl.file}" x="56" y="28" width="68" height="176" preserveAspectRatio="xMidYMid meet" />
        </svg>
      `;
    }
    return `
      <svg viewBox="0 0 180 220" class="tpl-mini-svg" aria-hidden="true">
        <rect x="28" y="10" width="124" height="200" rx="10" fill="#141416" stroke="#27272a" stroke-width="2" />
        <image href="${tpl.file}" x="36" y="18" width="108" height="184" preserveAspectRatio="xMidYMid meet" style="filter: grayscale(100%) invert(1) contrast(130%);" />
      </svg>
    `;
  }

  const items = tpl.items || [];
  const texts = items.filter(i => i.type === 'text');
  const icons = items.filter(i => i.type === 'icon');
  const topText = texts[0] ? escapeHtml(texts[0].text.substring(0, 22)) : '';
  const botText = texts[1] ? escapeHtml(texts[1].text.substring(0, 22)) : '';
  const mainIcon = icons[0]?.file || tpl.file || 'assets/images/designs/soldemayo.svg';
  const uid = `mini_${tpl.id.replace(/[^a-zA-Z0-9]/g, '')}_${prodKey}`;

  if (prodKey === 'mate') {
    const r = 74;
    return `
      <svg viewBox="0 0 220 220" class="tpl-mini-svg" aria-hidden="true">
        <defs>
          <path id="${uid}_top" d="M ${110 - r} 110 A ${r} ${r} 0 1 1 ${110 + r} 110" fill="none" />
          <path id="${uid}_bot" d="M ${110 + r} 110 A ${r} ${r} 0 1 1 ${110 - r} 110" fill="none" />
        </defs>
        <circle cx="110" cy="110" r="98" fill="#18181b" />
        <circle cx="110" cy="110" r="92" fill="#faf8f5" stroke="#09090b" stroke-width="1.8" />
        ${tpl.circularLines === 'doble' ? '<circle cx="110" cy="110" r="88" fill="none" stroke="#18181b" stroke-width="0.9" /><circle cx="110" cy="110" r="61" fill="none" stroke="#18181b" stroke-width="0.9" />' : ''}
        ${tpl.circularLines === 'simple' ? '<circle cx="110" cy="110" r="88" fill="none" stroke="#18181b" stroke-width="0.9" />' : ''}
        <circle cx="110" cy="110" r="56" fill="#18181b" />
        ${topText ? `
          <text font-family="'${texts[0]?.font || 'Cinzel'}', serif" font-size="10.5" font-weight="800" fill="#111111" letter-spacing="0.8">
            <textPath href="#${uid}_top" startOffset="50%" text-anchor="middle">${topText}</textPath>
          </text>
        ` : ''}
        ${botText ? `
          <text font-family="'${texts[1]?.font || 'Montserrat'}', sans-serif" font-size="9" font-weight="700" fill="#111111" letter-spacing="0.5">
            <textPath href="#${uid}_bot" startOffset="50%" text-anchor="middle">${botText}</textPath>
          </text>
          <image href="${mainIcon}" x="168" y="96" width="26" height="26" preserveAspectRatio="xMidYMid meet" style="filter: grayscale(100%) contrast(125%);" />
          <image href="${icons[1]?.file || mainIcon}" x="26" y="96" width="26" height="26" preserveAspectRatio="xMidYMid meet" style="filter: grayscale(100%) contrast(125%);" />
        ` : `
          <image href="${mainIcon}" x="92" y="164" width="36" height="36" preserveAspectRatio="xMidYMid meet" style="filter: grayscale(100%) contrast(125%);" />
        `}
      </svg>
    `;
  }

  if (prodKey === 'termo') {
    return `
      <svg viewBox="0 0 180 220" class="tpl-mini-svg" aria-hidden="true">
        <rect x="64" y="10" width="52" height="14" rx="4" fill="#18181b" />
        <rect x="52" y="24" width="76" height="186" rx="10" fill="#faf8f5" stroke="#09090b" stroke-width="2" />
        <line x1="60" y1="42" x2="120" y2="42" stroke="rgba(0,0,0,0.12)" stroke-width="1" />
        <line x1="60" y1="194" x2="120" y2="194" stroke="rgba(0,0,0,0.12)" stroke-width="1" />
        <image href="${mainIcon}" x="66" y="66" width="48" height="48" preserveAspectRatio="xMidYMid meet" style="filter: grayscale(100%) contrast(125%);" />
        ${topText ? `<text x="90" y="136" font-family="'${texts[0]?.font || 'Cinzel'}', serif" font-size="8.2" font-weight="800" fill="#111111" text-anchor="middle">${topText.substring(0, 14)}</text>` : ''}
        ${botText ? `<text x="90" y="152" font-family="'${texts[1]?.font || 'Montserrat'}', sans-serif" font-size="7" font-weight="700" fill="#3f3f46" text-anchor="middle">${botText.substring(0, 14)}</text>` : ''}
      </svg>
    `;
  }

  // Caja de presentación (madera negra con grabado blanco)
  return `
    <svg viewBox="0 0 180 220" class="tpl-mini-svg" aria-hidden="true">
      <rect x="38" y="14" width="104" height="192" rx="8" fill="#141416" stroke="#27272a" stroke-width="2" />
      <rect x="46" y="22" width="88" height="176" rx="5" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="1" stroke-dasharray="3,3" />
      ${topText ? `<text x="90" y="62" font-family="'${texts[0]?.font || 'Cinzel'}', serif" font-size="8.5" font-weight="800" fill="#ffffff" text-anchor="middle">${topText.substring(0, 16)}</text>` : ''}
      <image href="${mainIcon}" x="63" y="80" width="54" height="54" preserveAspectRatio="xMidYMid meet" style="filter: grayscale(100%) invert(1) contrast(130%);" />
      ${botText ? `<text x="90" y="160" font-family="'${texts[1]?.font || 'Montserrat'}', sans-serif" font-size="7.2" font-weight="700" fill="#e4e4e7" text-anchor="middle">${botText.substring(0, 18)}</text>` : ''}
    </svg>
  `;
}

// ==========================================================================
// SINCRONIZACIÓN EN VIVO CON EL CATÁLOGO REAL (MATES Y TERMOS DISPONIBLES)
// ==========================================================================
function productHasModelStep(prodKey) {
  return prodKey === 'mate' || prodKey === 'termo' || prodKey === 'caja';
}

function isNonEngravableMate(p) {
  if (!p) return true;
  const id = String(p.id || '').toLowerCase().trim();
  const sub = String(p.subcategory || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  const name = String(p.name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

  // 1. Los 4 Mates Especiales no se graban
  if (sub === 'especiales' || id.startsWith('mate-esp-')) return true;
  // 2. Los Mates con Base (subcategoría Con Base: Criollo, Coco, Galleta) no se graban
  if (sub === 'con base' || id === 'mate-criollo' || id === 'mate-coco' || id === 'mate-galleta') return true;
  // 3. Mate Ranchero de Algarrobo no se graba
  if (id === 'mate-ranchero' || name.includes('ranchero')) return true;

  return false;
}

function getAvailableCatalogModels(prodKey) {
  if (!productHasModelStep(prodKey)) {
    return PRODUCTS_CATALOG[prodKey]?.models || [];
  }

  if (typeof window.syncProductsFromStorage === 'function') {
    try { window.syncProductsFromStorage(); } catch (e) {}
  }

  let sourceList = [];
  if (typeof getAllProducts === 'function') {
    sourceList = getAllProducts() || [];
  } else if (typeof PRODUCTS_DATA !== 'undefined' && Array.isArray(PRODUCTS_DATA)) {
    sourceList = PRODUCTS_DATA;
  }

  const filtered = sourceList.filter(p => {
    if (!p || !p.id) return false;
    if (p.inStock === false) return false;
    if (typeof p.stock === 'number' && p.stock <= 0) return false;
    const cat = String(p.category || '').toLowerCase().trim();
    if (prodKey === 'mate') {
      if (cat !== 'mates') return false;
      if (isNonEngravableMate(p)) return false;
      return true;
    }
    if (prodKey === 'termo') return cat === 'termos';
    if (prodKey === 'caja') {
      const nameL = String(p.name || '').toLowerCase();
      return p.id === 'eq-acc-caja-presentacion' || (cat === 'equipos' && nameL.includes('caja'));
    }
    return false;
  });

  if (filtered.length > 0) {
    return filtered.map(p => {
      const realImages = Array.isArray(p.images) ? p.images.filter(Boolean) : (p.image ? [p.image] : []);
      const mainImg = (p.image && String(p.image).trim()) ? p.image : (realImages[0] || '');
      const hasReal = Boolean(mainImg || realImages.length > 0);
      return {
        id: p.id,
        name: p.name,
        price: Number(p.price) || 0,
        originalPrice: p.originalPrice ? Number(p.originalPrice) : null,
        image: mainImg,
        images: realImages,
        hasRealPhoto: hasReal,
        colors: Array.isArray(p.colors) ? [...p.colors] : [],
        colorImages: (p.colorImages && typeof p.colorImages === 'object') ? p.colorImages : {},
        subcategory: p.subcategory || '',
        description: p.description || '',
        specs: Array.isArray(p.specs) ? p.specs : [],
        stock: typeof p.stock === 'number' ? p.stock : null,
        inStock: p.inStock !== false,
        fromCatalog: true
      };
    });
  }

  return PRODUCTS_CATALOG[prodKey]?.models || [];
}

function getSelectedModelForProduct(prodKey) {
  const key = prodKey || studio.activeProduct || 'mate';
  const prod = PRODUCTS_CATALOG[key];
  if (!prod || !Array.isArray(prod.models) || prod.models.length === 0) return null;
  if (key === studio.activeProduct) {
    const found = prod.models.find(m => m.id === studio.selectedMateId);
    if (found) return found;
  }
  return prod.models[0];
}

function syncCatalogModelsIntoStudio() {
  ['mate', 'termo', 'caja'].forEach(prodKey => {
    const liveModels = getAvailableCatalogModels(prodKey);
    if (liveModels.length > 0) {
      PRODUCTS_CATALOG[prodKey].models = liveModels;
      PRODUCTS_CATALOG[prodKey].defaultModel = liveModels[0].id;
    }

    // Mostrar precio real "Desde $ ..." en la tarjeta del Paso 1
    const priceEl = document.getElementById(`card-price-${prodKey}`);
    if (priceEl && PRODUCTS_CATALOG[prodKey].models.length > 0) {
      const prices = PRODUCTS_CATALOG[prodKey].models.map(m => Number(m.price) || 0).filter(v => v > 0);
      const minPrice = prices.length ? Math.min(...prices) : PRODUCTS_CATALOG[prodKey].models[0].price;
      const prefix = PRODUCTS_CATALOG[prodKey].models.length > 1 ? 'Desde ' : '';
      priceEl.textContent = `${prefix}$ ${Number(minPrice).toLocaleString('es-AR')}`;
    }
  });

  // Garantizar que el modelo seleccionado actualmente siga existiendo
  const activeModels = PRODUCTS_CATALOG[studio.activeProduct]?.models || [];
  if (activeModels.length > 0 && !activeModels.some(m => m.id === studio.selectedMateId)) {
    studio.selectedMateId = activeModels[0].id;
  }

  renderModelsDropdown();
  updatePriceDisplay();
  if (studio.flowStep === 'model') {
    renderCatalogModelsStep();
  } else if (studio.flowStep === 'mode') {
    updateModeStepCopy();
  } else if (studio.flowStep === 'editor') {
    updateEditorContextBar();
  }
}

function filterCatalogModelsBySubcat(subcat) {
  studio.activeModelSubcat = subcat || 'all';
  renderCatalogModelsStep();
}

function renderCatalogModelsStep() {
  const grid = document.getElementById('flow-catalog-models-grid');
  const pillsBar = document.getElementById('flow-model-subcat-pills');
  const headingEl = document.getElementById('model-step-heading');
  const descEl = document.getElementById('model-step-desc');
  const countPillEl = document.getElementById('model-step-count-pill');
  if (!grid) return;

  const prodKey = studio.activeProduct || 'mate';
  if (!productHasModelStep(prodKey)) return;

  const isMate = prodKey === 'mate';
  const isTermo = prodKey === 'termo';
  const singular = isMate ? 'Mate' : (isTermo ? 'Termo' : 'Caja de presentación');
  const plural = isMate ? 'mates' : (isTermo ? 'termos' : 'cajas');
  const models = getAvailableCatalogModels(prodKey);
  if (models.length > 0) {
    PRODUCTS_CATALOG[prodKey].models = models;
    PRODUCTS_CATALOG[prodKey].defaultModel = models[0].id;
  }

  const backBtnTextEl = document.getElementById('model-back-btn-text');
  if (backBtnTextEl) {
    backBtnTextEl.textContent = 'Cambiar tipo de producto';
  }

  if (headingEl) {
    headingEl.textContent = `Paso 2: Elegí qué ${singular} querés personalizar`;
  }
  if (descEl) {
    descEl.textContent = `Elegí el producto disponible de nuestro catálogo para pasar directamente a la personalización.`;
  }
  if (countPillEl) {
    countPillEl.textContent = `${models.length} ${models.length === 1 ? singular.toLowerCase() + ' disponible' : plural + ' disponibles'}`;
  }

  // Generar filtros de subcategoría si existen múltiples subcategorías
  const subcats = [...new Set(models.map(m => (m.subcategory || '').trim()).filter(Boolean))];
  if (pillsBar) {
    if (subcats.length > 1) {
      pillsBar.style.display = 'flex';
      if (studio.activeModelSubcat !== 'all' && !subcats.includes(studio.activeModelSubcat)) {
        studio.activeModelSubcat = 'all';
      }
      pillsBar.innerHTML = [
        `<button type="button" class="flow-cat-filter-pill ${studio.activeModelSubcat === 'all' ? 'active' : ''}" onclick="filterCatalogModelsBySubcat('all')">
          <span>Todos</span><small>${models.length}</small>
        </button>`,
        ...subcats.map(sub => {
          const cnt = models.filter(m => (m.subcategory || '').trim() === sub).length;
          return `
            <button type="button" class="flow-cat-filter-pill ${studio.activeModelSubcat === sub ? 'active' : ''}" onclick="filterCatalogModelsBySubcat('${escapeHtml(sub).replace(/'/g, "\\'")}')">
              <span>${escapeHtml(sub)}</span><small>${cnt}</small>
            </button>
          `;
        })
      ].join('');
    } else {
      pillsBar.style.display = 'none';
      studio.activeModelSubcat = 'all';
    }
  }

  const visibleModels = studio.activeModelSubcat === 'all'
    ? models
    : models.filter(m => (m.subcategory || '').trim() === studio.activeModelSubcat);

  if (visibleModels.length === 0) {
    grid.innerHTML = `
      <div class="flow-empty-state">
        <i class="fas fa-store-slash"></i>
        <h3>No hay ${plural} disponibles en esta categoría por el momento</h3>
        <p>Probá ver todos los modelos disponibles o consultanos por WhatsApp.</p>
        <button type="button" class="btn btn-primary" onclick="filterCatalogModelsBySubcat('all')">
          Ver todos los ${plural}
        </button>
      </div>
    `;
    return;
  }

  // Limpiar cualquier intervalo previo del carrusel de tarjetas del Paso 2
  if (window._custModelCarouselTimers && Array.isArray(window._custModelCarouselTimers)) {
    window._custModelCarouselTimers.forEach(t => clearInterval(t));
  }
  window._custModelCarouselTimers = [];
  window._custModelCardState = {};

  grid.innerHTML = visibleModels.map(m => {
    const isSelected = m.id === studio.selectedMateId;
    const priceStr = `$ ${Number(m.price || 0).toLocaleString('es-AR')}`;
    const origPriceHtml = m.originalPrice && m.originalPrice > m.price
      ? `<span class="catalog-model-old-price">$ ${Number(m.originalPrice).toLocaleString('es-AR')}</span>`
      : '';
    const subBadgeHtml = m.subcategory
      ? `<span class="catalog-model-subcat-badge">${escapeHtml(m.subcategory)}</span>`
      : '';
    const shortDesc = (m.description || '').trim();
    const colorsArr = Array.isArray(m.colors) ? m.colors.filter(Boolean) : [];
    const defaultColor = colorsArr.length > 0 ? colorsArr[0] : null;

    let cardImages = Array.isArray(m.images) ? m.images.filter(Boolean) : (m.image ? [m.image] : []);
    if (defaultColor && typeof window.getProductImagesForColor === 'function') {
      const colRes = window.getProductImagesForColor(m, defaultColor);
      if (colRes && Array.isArray(colRes.images) && colRes.images.length > 0) {
        cardImages = colRes.images;
      }
    }

    const hasRealImg = cardImages.length > 0;
    window._custModelCardState[m.id] = {
      model: m,
      images: cardImages,
      index: 0,
      color: defaultColor
    };

    const safeId = escapeHtml(m.id);
    const safeIdJs = String(m.id).replace(/\\/g, '\\\\').replace(/'/g, "\\'");

    const mediaHtml = hasRealImg
      ? `
        <img id="cust-model-img-${safeId}" src="${escapeHtml(cardImages[0])}" alt="${escapeHtml(m.name)}" loading="lazy" />
        ${cardImages.length > 1 ? `
          <button type="button" class="card-carousel-arrow prev" onclick="stepCustomizerModelImg('${safeIdJs}', -1, event)" aria-label="Foto anterior"><i class="fas fa-chevron-left"></i></button>
          <button type="button" class="card-carousel-arrow next" onclick="stepCustomizerModelImg('${safeIdJs}', 1, event)" aria-label="Foto siguiente"><i class="fas fa-chevron-right"></i></button>
        ` : ''}
      `
      : `
        <div class="product-no-image-placeholder">
          <i class="far fa-image"></i>
          <span>No tiene imagen</span>
        </div>
      `;

    const colorsHtml = colorsArr.length > 0
      ? `
        <div class="catalog-model-colors-bar" onclick="event.stopPropagation()">
          ${colorsArr.map((col, idx) => {
            const sw = typeof window.getProductColorSwatch === 'function'
              ? window.getProductColorSwatch(col)
              : { bg: '#71717a', border: '#52525b' };
            const safeColJs = String(col).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
            return `<button type="button" class="card-color-dot ${idx === 0 ? 'active' : ''}" data-color="${escapeHtml(col)}" onclick="selectCustomizerModelColor('${safeIdJs}', '${safeColJs}', event)" title="${escapeHtml(col)}" aria-label="${escapeHtml(col)}" style="background: ${sw.bg}; border-color: ${sw.border};"></button>`;
          }).join('')}
        </div>
      `
      : '';

    return `
      <article class="catalog-model-card ${isSelected ? 'selected' : ''}" data-model-id="${safeId}" onclick="selectCatalogModelInFlow('${safeIdJs}')">
        <div class="catalog-model-img-wrap ${hasRealImg ? '' : 'no-image-state'}">
          ${mediaHtml}
          ${subBadgeHtml}
          ${isSelected ? '<span class="catalog-model-selected-check" title="Seleccionado"><i class="fas fa-check"></i></span>' : ''}
        </div>
        <div class="catalog-model-body">
          <h3 class="catalog-model-title">${escapeHtml(m.name)}</h3>
          ${colorsHtml}
          ${shortDesc ? `<p class="catalog-model-desc">${escapeHtml(shortDesc)}</p>` : ''}
          <div class="catalog-model-footer">
            <div class="catalog-model-price-box">
              ${origPriceHtml}
              <span class="catalog-model-price">${priceStr}</span>
            </div>
            <button type="button" class="catalog-model-cta-btn" onclick="event.stopPropagation(); selectCatalogModelInFlow('${safeIdJs}')">
              Personalizar <i class="fas fa-arrow-right"></i>
            </button>
          </div>
        </div>
      </article>
    `;
  }).join('');

  // Iniciar carrusel automático cada 3 segundos en orden exacto para modelos con múltiples fotos
  startCustomizerModelCarousels();
}

function stepCustomizerModelImg(modelId, delta, e) {
  if (e) e.stopPropagation();
  const st = window._custModelCardState && window._custModelCardState[modelId];
  if (!st || !Array.isArray(st.images) || st.images.length <= 1) return;
  st.index = (st.index + delta + st.images.length) % st.images.length;
  const imgEl = document.getElementById(`cust-model-img-${modelId}`);
  if (imgEl) {
    imgEl.classList.add('is-swapping');
    setTimeout(() => {
      imgEl.src = st.images[st.index];
      imgEl.classList.remove('is-swapping');
    }, 110);
  }
}

function selectCustomizerModelColor(modelId, colorName, e) {
  if (e) e.stopPropagation();
  const st = window._custModelCardState && window._custModelCardState[modelId];
  if (!st || !st.model) return;
  st.color = colorName;
  st.index = 0;

  if (typeof window.getProductImagesForColor === 'function') {
    const res = window.getProductImagesForColor(st.model, colorName);
    if (res && Array.isArray(res.images) && res.images.length > 0) {
      st.images = res.images;
    }
  }

  const card = document.querySelector(`.catalog-model-card[data-model-id="${CSS.escape(modelId)}"]`);
  if (card) {
    card.querySelectorAll('.card-color-dot').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-color') === colorName);
    });
  }

  const imgEl = document.getElementById(`cust-model-img-${modelId}`);
  if (imgEl && st.images.length > 0) {
    imgEl.classList.add('is-swapping');
    setTimeout(() => {
      imgEl.src = st.images[0];
      imgEl.classList.remove('is-swapping');
    }, 110);
  }
}

function startCustomizerModelCarousels() {
  if (!window._custModelCardState) return;
  Object.keys(window._custModelCardState).forEach((modelId, idx) => {
    const st = window._custModelCardState[modelId];
    if (!st || !Array.isArray(st.images) || st.images.length <= 1) return;
    const timer = setInterval(() => {
      if (studio.flowStep !== 'model') return;
      const cur = window._custModelCardState && window._custModelCardState[modelId];
      if (!cur || cur.images.length <= 1) return;
      cur.index = (cur.index + 1) % cur.images.length;
      const imgEl = document.getElementById(`cust-model-img-${modelId}`);
      if (imgEl) {
        imgEl.src = cur.images[cur.index];
      }
    }, 3000 + (idx % 5) * 180);
    window._custModelCarouselTimers.push(timer);
  });
}

function selectCatalogModelInFlow(modelId) {
  const prodKey = studio.activeProduct || 'mate';
  const prod = PRODUCTS_CATALOG[prodKey];
  if (!prod) return;
  const found = (prod.models || []).find(m => m.id === modelId);
  if (!found) return;

  studio.selectedMateId = found.id;
  studio.editorSection = 'custom';
  studio.templateSubView = 'categories';
  studio.selectedTemplateCategory = null;
  if (!studio.activeTemplateId && studio.items.length === 0) {
    applyDefaultProductTemplate();
  }
  renderModelsDropdown();
  updatePriceDisplay();
  updateEditorContextBar();
  goToStudioFlowStep('editor');
}

function goBackFromModelStep() {
  goToStudioFlowStep('product');
}

function goBackFromTemplateCategories() {
  switchEditorSection('custom');
}

function backToTemplateCategoriesInEditor() {
  studio.selectedTemplateCategory = null;
  studio.templateSubView = 'categories';
  const catSearchInput = document.getElementById('tpl-cat-search-input');
  if (catSearchInput) catSearchInput.value = '';
  const galSearchInput = document.getElementById('tpl-gallery-search-input');
  if (galSearchInput) galSearchInput.value = '';
  if (typeof _gallerySearchQuery !== 'undefined') _gallerySearchQuery = '';
  switchEditorSection('templates', { skipScroll: true });
}

function startTemplateFirstFlow(prodKey = 'mate') {
  syncCatalogModelsIntoStudio();
  if (PRODUCTS_CATALOG[prodKey]) {
    studio.activeProduct = prodKey;
    const prodDef = PRODUCTS_CATALOG[prodKey];
    if (prodDef && (!prodDef.models.some(m => m.id === studio.selectedMateId))) {
      studio.selectedMateId = prodDef.defaultModel;
    }
  }
  studio.selectedTemplateCategory = null;
  studio.editorSection = 'templates';
  studio.templateSubView = 'categories';
  goToStudioFlowStep('editor');
}

function switchTemplateBrowseProduct(prodKey) {
  if (!PRODUCTS_CATALOG[prodKey]) return;
  switchActiveProduct(prodKey);
}

function goBackFromMode() {
  goToStudioFlowStep('model');
}

// Paso 1: Clic en la tarjeta solo selecciona visualmente (no avanza al Paso 2)
function highlightProductInFlow(prodKey) {
  if (!PRODUCTS_CATALOG[prodKey]) return;
  syncCatalogModelsIntoStudio();
  studio.activeProduct = prodKey;
  const prodDef = PRODUCTS_CATALOG[prodKey];
  studio.selectedMateId = prodDef.defaultModel;
  studio.activeModelSubcat = 'all';
  renderProductSelectorCardsUI();
  renderModelsDropdown();
  updateStageBadge();
  updatePriceDisplay();
}

// Paso 1 -> Paso 2: Solo avanza al hacer clic en el botón "Elegir"
function confirmProductInFlow(prodKey) {
  if (!PRODUCTS_CATALOG[prodKey]) return;
  syncCatalogModelsIntoStudio();
  studio.flowOrder = 'product-first';
  studio.pendingTemplate = null;
  studio.activeProduct = prodKey;
  const prodDef = PRODUCTS_CATALOG[prodKey];
  studio.selectedMateId = prodDef.defaultModel;
  studio.activeModelSubcat = 'all';
  studio.activeTemplateId = null;
  studio.activeTemplateName = null;
  studio.templateFixedRings = null;
  studio.selectedTemplateCategory = null;
  studio.editorSection = 'custom';
  studio.templateSubView = 'categories';
  const catSearchInput = document.getElementById('tpl-cat-search-input');
  if (catSearchInput) catSearchInput.value = '';
  const galSearchInput = document.getElementById('tpl-gallery-search-input');
  if (galSearchInput) galSearchInput.value = '';
  if (typeof _gallerySearchQuery !== 'undefined') _gallerySearchQuery = '';

  renderProductSelectorCardsUI();
  renderModelsDropdown();
  updateStageBadge();
  updatePriceDisplay();
  renderRibbonTemplatesForActiveProduct();
  if (typeof syncCurvatureControlsVisibility === 'function') syncCurvatureControlsVisibility();

  // Paso 1 -> Paso 2: elegir producto específico de este tipo (Mate, Termo o Caja)
  goToStudioFlowStep('model');
}

function selectProductInFlow(prodKey) {
  confirmProductInFlow(prodKey);
}

function switchEditorSection(section, opts = {}) {
  if (typeof closeRibbonCategoryDropdown === 'function') closeRibbonCategoryDropdown();
  if (typeof closeRibbonFontDropdown === 'function') closeRibbonFontDropdown();
  const target = section === 'templates' ? 'templates' : 'custom';
  studio.editorSection = target;
  if (target === 'templates' && !opts.keepGallery) {
    studio.templateSubView = 'categories';
    studio.selectedTemplateCategory = null;
  }

  const customPanel = document.getElementById('studio-panel-custom');
  const templatesPanel = document.getElementById('studio-panel-templates');
  const catSec = document.getElementById('flow-step-template-categories');
  const galSec = document.getElementById('flow-step-template-gallery');

  if (customPanel) customPanel.style.display = target === 'custom' ? 'block' : 'none';
  if (templatesPanel) templatesPanel.style.display = target === 'templates' ? 'block' : 'none';

  document.querySelectorAll('.studio-section-tab').forEach(btn => {
    const isAct = btn.getAttribute('data-editor-section') === target;
    btn.classList.toggle('active', isAct);
    btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
  });

  if (target === 'templates') {
    const showGallery = studio.templateSubView === 'gallery' && !!studio.selectedTemplateCategory;
    if (catSec) catSec.style.display = showGallery ? 'none' : 'block';
    if (galSec) galSec.style.display = showGallery ? 'block' : 'none';
    if (showGallery) {
      renderTemplateCategoryGallery(studio.selectedTemplateCategory);
    } else {
      renderTemplateCategoriesGrid();
    }
  } else {
    renderVirolaCanvas();
    renderTextLayersUI();
    updateStageBadge();
    updatePriceDisplay();
  }

  updateEditorContextBar();
  document.body.classList.toggle('studio-in-editor', studio.flowStep === 'editor' && target === 'custom');

  if (!opts.skipScroll) {
    const anchor = document.getElementById('studio-two-sections-bar') || document.getElementById('flow-step-editor');
    if (anchor) {
      const top = anchor.getBoundingClientRect().top + window.scrollY - 96;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
  }
}

function selectCustomizationMode(mode) {
  studio.flowMode = mode;
  if (mode === 'templates') {
    goToStudioFlowStep('editor');
    switchEditorSection('templates');
  } else {
    studio.activeTemplateId = null;
    studio.activeTemplateName = null;
    applyDefaultProductTemplate();
    goToStudioFlowStep('editor');
    switchEditorSection('custom');
  }
}

function selectTemplateCategory(catId) {
  studio.selectedTemplateCategory = catId;
  studio.templateSubView = 'gallery';
  studio.flowMode = 'templates';
  switchEditorSection('templates', { keepGallery: true });
}

function selectTemplateAndOpenEditor(prodKey, tplId) {
  studio.flowMode = 'templates';
  applyProductTemplate(prodKey, tplId);
  studio.templateSubView = 'categories';
  studio.selectedTemplateCategory = null;
  if (studio.flowStep !== 'editor') {
    studio.editorSection = 'custom';
    goToStudioFlowStep('editor');
  } else {
    switchEditorSection('custom');
  }
}

function goBackFromEditor() {
  goToStudioFlowStep('model');
}

let _previewModalTarget = null;
let _gallerySearchQuery = '';

function normalizeSearchStr(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function renderTemplateGalleryCardHtml(tpl, prodKey, showCategoryTag = false) {
  const textCount = (tpl.items || []).filter(i => i.type === 'text').length;
  const iconCount = (tpl.items || []).filter(i => i.type === 'icon' || i.type === 'image').length;
  const hintText = tpl.itemsCountHint || (
    textCount || iconCount
      ? `${textCount > 0 ? `${textCount} ${textCount === 1 ? 'texto' : 'textos'}` : ''}${textCount > 0 && iconCount > 0 ? ' • ' : ''}${iconCount > 0 ? `${iconCount} ${iconCount === 1 ? 'grabado' : 'grabados'}` : ''}`
      : '100% Editable'
  );
  const catMeta = TEMPLATE_CATEGORIES[tpl.category];
  const badgeHtml = tpl.is360
    ? '<span class="tpl-gallery-editable-pill tpl-pill-360"><i class="fas fa-arrows-rotate"></i> 360°</span>'
    : (showCategoryTag && catMeta
      ? `<span class="tpl-gallery-editable-pill">${escapeHtml(catMeta.name)}</span>`
      : '<span class="tpl-gallery-editable-pill"><i class="fas fa-sliders"></i> Editable</span>');

  return `
    <article class="template-gallery-card ${prodKey === 'caja' ? 'tpl-card-dark-preview' : ''}" onclick="selectTemplateAndOpenEditor('${prodKey}', '${tpl.id}')">
      <div class="tpl-gallery-preview">
        ${renderTemplateMiniPreviewSvg(tpl, prodKey)}
        ${badgeHtml}
        <button type="button" class="tpl-gallery-zoom-btn"
          onclick="event.stopPropagation(); openTemplatePreviewModal('${prodKey}', '${tpl.id}')"
          title="Ver diseño en grande" aria-label="Ver ${escapeHtml(tpl.name)} en grande">
          <i class="fas fa-magnifying-glass-plus"></i>
        </button>
      </div>
      <div class="tpl-gallery-body">
        <h3 class="tpl-gallery-title">${escapeHtml(tpl.name)}</h3>
        <p class="tpl-gallery-sub">${escapeHtml(tpl.subtitle || 'Plantilla prediseñada')}</p>
        <div class="tpl-gallery-meta">
          <span><i class="fas fa-pen"></i> ${escapeHtml(hintText)}</span>
        </div>
        <button type="button" class="tpl-gallery-use-btn" onclick="event.stopPropagation(); selectTemplateAndOpenEditor('${prodKey}', '${tpl.id}')">
          ${(studio.flowOrder === 'template-first' && productHasModelStep(prodKey)) ? `Elegir diseño` : 'Usar plantilla'} <i class="fas fa-arrow-right"></i>
        </button>
      </div>
    </article>
  `;
}

function openTemplatePreviewModal(prodKey, tplId) {
  const list = PRODUCT_TEMPLATES[prodKey] || [];
  const tpl = list.find(t => t.id === tplId);
  if (!tpl) return;

  _previewModalTarget = { prodKey, tplId };
  const modal = document.getElementById('template-preview-modal');
  const stage = document.getElementById('tpl-preview-modal-stage');
  const catEl = document.getElementById('tpl-preview-modal-cat');
  const titleEl = document.getElementById('tpl-preview-modal-title');
  const subEl = document.getElementById('tpl-preview-modal-sub');

  if (stage) {
    stage.classList.toggle('is-dark-box', prodKey === 'caja');
    stage.innerHTML = renderTemplateMiniPreviewSvg(tpl, prodKey);
  }
  const catMeta = TEMPLATE_CATEGORIES[tpl.category];
  if (catEl) {
    catEl.textContent = `${getShortProductName(prodKey)} • ${catMeta ? catMeta.name : 'Plantilla'}${tpl.is360 ? ' • Grabado 360°' : ''}`;
  }
  if (titleEl) titleEl.textContent = tpl.name;
  if (subEl) subEl.textContent = tpl.subtitle || 'Podés usar esta plantilla y sumar tu nombre, frases o íconos en el estudio.';
  const useBtnEl = document.getElementById('tpl-preview-modal-use-btn');
  if (useBtnEl) {
    const isInversePick = studio.flowOrder === 'template-first' && productHasModelStep(prodKey);
    useBtnEl.innerHTML = isInversePick
      ? `<i class="fas fa-check"></i> Elegir diseño y luego ${getShortProductName(prodKey)}`
      : '<i class="fas fa-check"></i> Usar esta plantilla';
  }

  if (modal) {
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }
}
window.openTemplatePreviewModal = openTemplatePreviewModal;

function closeTemplatePreviewModal(e) {
  if (e && e.target && e.target !== e.currentTarget) return;
  const modal = document.getElementById('template-preview-modal');
  if (modal) {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }
}
window.closeTemplatePreviewModal = closeTemplatePreviewModal;

function usePreviewedTemplate() {
  if (!_previewModalTarget) return;
  const { prodKey, tplId } = _previewModalTarget;
  closeTemplatePreviewModal();
  selectTemplateAndOpenEditor(prodKey, tplId);
}
window.usePreviewedTemplate = usePreviewedTemplate;

function filterTemplatesFromCategories(rawQuery) {
  const query = normalizeSearchStr(rawQuery);
  const clearBtn = document.getElementById('tpl-cat-search-clear');
  const statusEl = document.getElementById('tpl-cat-search-status');
  const resultsEl = document.getElementById('flow-template-search-results');
  const catsGrid = document.getElementById('flow-template-categories-grid');

  if (clearBtn) clearBtn.style.display = query ? 'inline-flex' : 'none';

  if (!query) {
    if (resultsEl) { resultsEl.style.display = 'none'; resultsEl.innerHTML = ''; }
    if (statusEl) { statusEl.style.display = 'none'; statusEl.textContent = ''; }
    if (catsGrid) catsGrid.style.display = '';
    return;
  }

  const prodKey = studio.activeProduct || 'mate';
  const allTemplates = PRODUCT_TEMPLATES[prodKey] || [];
  const matches = allTemplates.filter(tpl => {
    const catName = TEMPLATE_CATEGORIES[tpl.category]?.name || '';
    const hay = normalizeSearchStr(`${tpl.name} ${tpl.subtitle || ''} ${catName} ${tpl.is360 ? '360' : ''}`);
    return hay.includes(query);
  });

  if (catsGrid) catsGrid.style.display = 'none';
  if (statusEl) {
    statusEl.style.display = 'block';
    statusEl.textContent = matches.length === 1
      ? '1 plantilla encontrada'
      : `${matches.length} plantillas encontradas`;
  }
  if (resultsEl) {
    resultsEl.style.display = 'grid';
    if (matches.length === 0) {
      resultsEl.innerHTML = `
        <div class="flow-empty-state">
          <i class="fas fa-search"></i>
          <h3>No encontramos plantillas para "${escapeHtml(rawQuery)}"</h3>
          <p>Probá con otro término o explorá las categorías disponibles.</p>
          <button type="button" class="btn btn-primary" onclick="clearTemplateCategorySearch()">
            Ver todas las categorías
          </button>
        </div>
      `;
    } else {
      resultsEl.innerHTML = matches.map(tpl => renderTemplateGalleryCardHtml(tpl, prodKey, true)).join('');
    }
  }
}
window.filterTemplatesFromCategories = filterTemplatesFromCategories;

function clearTemplateCategorySearch() {
  const input = document.getElementById('tpl-cat-search-input');
  if (input) input.value = '';
  filterTemplatesFromCategories('');
}
window.clearTemplateCategorySearch = clearTemplateCategorySearch;

function filterTemplatesInGallery(rawQuery) {
  _gallerySearchQuery = rawQuery || '';
  const clearBtn = document.getElementById('tpl-gallery-search-clear');
  if (clearBtn) clearBtn.style.display = _gallerySearchQuery.trim() ? 'inline-flex' : 'none';
  renderTemplateCategoryGallery(studio.selectedTemplateCategory, true);
}
window.filterTemplatesInGallery = filterTemplatesInGallery;

function clearTemplateGallerySearch() {
  _gallerySearchQuery = '';
  const input = document.getElementById('tpl-gallery-search-input');
  if (input) input.value = '';
  const clearBtn = document.getElementById('tpl-gallery-search-clear');
  if (clearBtn) clearBtn.style.display = 'none';
  renderTemplateCategoryGallery(studio.selectedTemplateCategory, true);
}
window.clearTemplateGallerySearch = clearTemplateGallerySearch;

function renderTemplateCategoriesGrid() {
  const grid = document.getElementById('flow-template-categories-grid');
  if (!grid) return;

  // Limpiar búsqueda previa al volver a categorías o cambiar producto
  const searchInput = document.getElementById('tpl-cat-search-input');
  const resultsEl = document.getElementById('flow-template-search-results');
  const statusEl = document.getElementById('tpl-cat-search-status');
  const clearBtn = document.getElementById('tpl-cat-search-clear');
  if (searchInput && !searchInput.value.trim()) {
    if (resultsEl) resultsEl.style.display = 'none';
    if (statusEl) statusEl.style.display = 'none';
    if (clearBtn) clearBtn.style.display = 'none';
    grid.style.display = '';
  }

  const prodKey = studio.activeProduct || 'mate';
  const prodName = getShortProductName(prodKey);
  const categories = getTemplateCategoriesForProduct(prodKey);

  // Actualizar botón volver y selector rápido de pieza (Mates / Termos / Cajas)
  const backTextEl = document.getElementById('tpl-cats-back-btn-text');
  if (backTextEl) {
    backTextEl.textContent = studio.flowOrder === 'template-first' ? 'Volver a Personalización' : 'Volver a modalidades';
  }
  const switcherEl = document.getElementById('tpl-cats-product-switcher');
  if (switcherEl) {
    switcherEl.style.display = studio.flowOrder === 'template-first' ? 'flex' : 'none';
    switcherEl.querySelectorAll('.tpl-piece-pill').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-tpl-piece') === prodKey);
    });
    ['mate', 'termo', 'caja'].forEach(pk => {
      const cntEl = document.getElementById(`tpl-piece-count-${pk}`);
      if (cntEl) cntEl.textContent = String((PRODUCT_TEMPLATES[pk] || []).length);
    });
  }

  const prodNameEl = document.getElementById('tpl-cats-product-name');
  const headingEl = document.getElementById('tpl-cats-heading');
  if (prodNameEl) prodNameEl.textContent = prodName;
  if (headingEl) {
    headingEl.textContent = studio.flowOrder === 'template-first'
      ? `Elegí tu Diseño para ${prodName}`
      : `Categorías de Plantillas para ${prodName}`;
  }

  if (categories.length === 0) {
    grid.innerHTML = `
      <div class="flow-empty-state">
        <i class="fas fa-layer-group"></i>
        <h3>Todavía no hay plantillas para ${prodName}</h3>
        <p>Podés iniciar tu propia personalización libre desde cero.</p>
        <button type="button" class="btn btn-primary" onclick="selectCustomizationMode('custom')">
          <i class="fas fa-pen-nib"></i> Iniciar Personalización Propia
        </button>
      </div>
    `;
    return;
  }

  const isDarkThumbs = prodKey === 'caja';

  grid.innerHTML = categories.map(cat => {
    const countLabel = `${cat.count} ${cat.count === 1 ? 'plantilla' : 'plantillas'}`;
    const previewThumbs = cat.templates.slice(0, 3).map(t => `
      <span class="tpl-cat-mini-thumb ${isDarkThumbs ? 'is-dark' : ''}">
        <img src="${t.file}" alt="${escapeHtml(t.name)}" loading="lazy" />
      </span>
    `).join('');
    const extraCount = cat.count > 3 ? `<span class="tpl-cat-mini-more">+${cat.count - 3}</span>` : '';

    return `
      <button type="button" class="template-category-card" onclick="selectTemplateCategory('${cat.id}')">
        <div class="tpl-cat-card-top">
          <div class="tpl-cat-icon-box">
            <i class="fas ${cat.icon || 'fa-layer-group'}"></i>
          </div>
          <span class="tpl-cat-count-badge">${countLabel}</span>
        </div>
        <div class="tpl-cat-card-body">
          <h3 class="tpl-cat-title">${escapeHtml(cat.name)}</h3>
          <p class="tpl-cat-desc">${escapeHtml(cat.description || '')}</p>
        </div>
        <div class="tpl-cat-thumbs-strip" aria-hidden="true">
          ${previewThumbs}${extraCount}
        </div>
        <div class="tpl-cat-card-footer">
          <span class="tpl-cat-sample-names">
            ${cat.templates.slice(0, 2).map(t => escapeHtml(t.name.split('—')[0].trim())).join(' • ')}${cat.count > 2 ? '…' : ''}
          </span>
          <span class="tpl-cat-cta">Ver diseños <i class="fas fa-arrow-right"></i></span>
        </div>
      </button>
    `;
  }).join('');
}

function renderTemplateCategoryGallery(catId, preserveSearch = false) {
  const grid = document.getElementById('flow-template-gallery-grid');
  const pillsBar = document.getElementById('flow-template-category-pills');
  const searchWrap = document.getElementById('tpl-gallery-search-wrap');
  const searchInput = document.getElementById('tpl-gallery-search-input');
  const clearBtn = document.getElementById('tpl-gallery-search-clear');
  if (!grid) return;

  const prodKey = studio.activeProduct || 'mate';
  const prodName = getShortProductName(prodKey);
  const categories = getTemplateCategoriesForProduct(prodKey);
  const activeCat = categories.find(c => c.id === catId) || categories[0];

  if (!activeCat) {
    goToStudioFlowStep('template-categories');
    return;
  }

  if (!preserveSearch) {
    _gallerySearchQuery = '';
    if (searchInput) searchInput.value = '';
    if (clearBtn) clearBtn.style.display = 'none';
  }

  studio.selectedTemplateCategory = activeCat.id;

  const ctxLabel = document.getElementById('tpl-gallery-context-label');
  const headingEl = document.getElementById('tpl-gallery-heading');
  const descEl = document.getElementById('tpl-gallery-desc');
  if (ctxLabel) ctxLabel.textContent = `${prodName} • ${activeCat.name}`;
  if (headingEl) headingEl.textContent = `${activeCat.name} (${activeCat.count})`;
  if (descEl) {
    descEl.textContent = `Elegí una plantilla para tu ${prodName.toLowerCase()}. Tocá la tarjeta para editarla en el estudio o la lupa para ampliarla.`;
  }

  // Mostrar filtro interno en categorías numerosas (> 6 plantillas)
  if (searchWrap) {
    searchWrap.style.display = activeCat.count > 6 ? 'flex' : 'none';
    if (searchInput) {
      searchInput.placeholder = `Filtrar en ${activeCat.name} (ej: Belgrano, Talleres, Tini...)`;
    }
  }

  if (pillsBar) {
    pillsBar.innerHTML = categories.map(cat => `
      <button type="button"
        class="flow-cat-filter-pill ${cat.id === activeCat.id ? 'active' : ''}"
        onclick="selectTemplateCategory('${cat.id}')">
        <i class="fas ${cat.icon || 'fa-layer-group'}"></i>
        <span>${escapeHtml(cat.name)}</span>
        <small>${cat.count}</small>
      </button>
    `).join('');

    // Centrar suavemente la pill activa en mobile
    const activePill = pillsBar.querySelector('.flow-cat-filter-pill.active');
    if (activePill && typeof activePill.scrollIntoView === 'function') {
      requestAnimationFrame(() => {
        try {
          activePill.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        } catch (e) {}
      });
    }
  }

  const q = normalizeSearchStr(_gallerySearchQuery);
  const filteredTemplates = q
    ? activeCat.templates.filter(tpl =>
        normalizeSearchStr(`${tpl.name} ${tpl.subtitle || ''} ${tpl.is360 ? '360' : ''}`).includes(q)
      )
    : activeCat.templates;

  if (filteredTemplates.length === 0) {
    grid.innerHTML = `
      <div class="flow-empty-state">
        <i class="fas fa-filter"></i>
        <h3>Sin coincidencias en ${escapeHtml(activeCat.name)}</h3>
        <p>No hay plantillas que coincidan con "${escapeHtml(_gallerySearchQuery)}".</p>
        <button type="button" class="btn btn-primary" onclick="clearTemplateGallerySearch()">
          Mostrar todas (${activeCat.count})
        </button>
      </div>
    `;
    return;
  }

  grid.innerHTML = filteredTemplates.map(tpl => renderTemplateGalleryCardHtml(tpl, prodKey, false)).join('');
}

function updateEditorContextBar() {
  const prodKey = studio.activeProduct || 'mate';
  document.querySelectorAll('.editor-prod-pill').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-editor-prod') === prodKey);
  });

  const modelBtn = document.getElementById('editor-active-model-btn');
  const modelThumb = document.getElementById('editor-active-model-thumb');
  const modelNameEl = document.getElementById('editor-active-model-name');
  if (modelBtn && modelNameEl) {
    const selectedModel = getSelectedModelForProduct(prodKey);
    if (productHasModelStep(prodKey) && selectedModel) {
      modelBtn.style.display = 'inline-flex';
      modelNameEl.textContent = selectedModel.name;
      if (modelThumb) {
        modelThumb.src = selectedModel.image || '';
        modelThumb.alt = selectedModel.name;
        modelThumb.style.display = selectedModel.image ? 'block' : 'none';
      }
    } else {
      modelBtn.style.display = 'none';
    }
  }

  const tplBadge = document.getElementById('editor-active-template-badge');
  const tplName = document.getElementById('editor-active-template-name');
  if (tplBadge && tplName) {
    if (studio.activeTemplateName) {
      tplBadge.style.display = 'inline-flex';
      tplName.textContent = `Plantilla: ${studio.activeTemplateName}`;
    } else {
      tplBadge.style.display = 'none';
    }
  }

  const backText = document.getElementById('editor-back-btn-text');
  if (backText) {
    backText.textContent = 'Cambiar producto';
  }

  const tplCountBadge = document.getElementById('studio-tab-templates-count');
  if (tplCountBadge) {
    const count = (PRODUCT_TEMPLATES[prodKey] || []).length;
    tplCountBadge.textContent = String(count);
  }
}

function updateModeStepCopy() {
  const prodKey = studio.activeProduct || 'mate';
  const prodName = getShortProductName(prodKey);
  const selectedModel = getSelectedModelForProduct(prodKey);
  const hasModelStep = productHasModelStep(prodKey);
  const priceStr = selectedModel
    ? `$ ${Number(selectedModel.price || 0).toLocaleString('es-AR')}`
    : getProductDisplayPrice(prodKey);
  const categories = getTemplateCategoriesForProduct(prodKey);
  const totalTpls = (PRODUCT_TEMPLATES[prodKey] || []).length;

  const backBtnText = document.getElementById('mode-back-btn-text');
  const thumbEl = document.getElementById('mode-selected-model-thumb');
  const iconEl = document.getElementById('mode-selected-icon');
  const nameEl = document.getElementById('mode-selected-product-name');
  const priceEl = document.getElementById('mode-selected-product-price');
  const headingEl = document.getElementById('mode-step-heading');
  const customTitleEl = document.getElementById('mode-custom-title');
  const countBadgeEl = document.getElementById('mode-templates-count-badge');
  const tplDescEl = document.getElementById('mode-templates-desc');

  if (backBtnText) {
    backBtnText.textContent = hasModelStep ? `Cambiar ${prodName}` : 'Cambiar producto';
  }
  if (thumbEl && iconEl) {
    if (hasModelStep && selectedModel && selectedModel.image) {
      thumbEl.src = selectedModel.image;
      thumbEl.alt = selectedModel.name;
      thumbEl.style.display = 'block';
      iconEl.style.display = 'none';
    } else {
      thumbEl.style.display = 'none';
      iconEl.style.display = '';
    }
  }
  if (nameEl) {
    nameEl.textContent = (hasModelStep && selectedModel) ? selectedModel.name : prodName;
  }
  if (priceEl) priceEl.textContent = priceStr;
  if (headingEl) {
    const stepNum = hasModelStep ? 3 : 2;
    headingEl.textContent = `Paso ${stepNum}: ¿Cómo querés personalizar tu ${prodName}?`;
  }
  if (customTitleEl) {
    customTitleEl.textContent = prodKey === 'mate'
      ? 'Personalizar mi propio Mate'
      : (prodKey === 'termo' ? 'Personalizar mi propio Termo' : 'Personalizar mi propia Caja');
  }
  if (countBadgeEl) {
    countBadgeEl.textContent = `${categories.length} categorías • ${totalTpls} plantillas`;
  }
  if (tplDescEl) {
    tplDescEl.textContent = `Explorá ${categories.length} categorías de plantillas diseñadas para ${prodName.toLowerCase()}, elegí una y editala a tu gusto en el estudio.`;
  }
}

function updateStudioFlowUI() {
  const step = studio.flowStep || 'product';
  const sections = {
    product: document.getElementById('flow-step-product'),
    model: document.getElementById('flow-step-model'),
    editor: document.getElementById('flow-step-editor')
  };

  Object.keys(sections).forEach(key => {
    const el = sections[key];
    if (!el) return;
    const isActive = key === step;
    el.style.display = isActive ? 'block' : 'none';
    el.classList.toggle('active', isActive);
  });

  // Controlar barra inferior fija en mobile (solo dentro del editor propio)
  document.body.classList.toggle('studio-in-editor', step === 'editor' && studio.editorSection !== 'templates');

  // Actualizar subtítulo principal según el paso
  const subtitleEl = document.getElementById('studio-flow-subtitle');
  if (subtitleEl) {
    const prodName = getShortProductName(studio.activeProduct || 'mate').toLowerCase();
    if (step === 'product') {
      subtitleEl.textContent = 'Elegí el tipo de producto y el modelo que querés personalizar para pasar directo al estudio.';
    } else if (step === 'model') {
      subtitleEl.textContent = `Seleccioná el ${prodName} disponible de nuestro catálogo para pasar directamente a la personalización.`;
    } else if (studio.editorSection === 'templates') {
      subtitleEl.textContent = `Elegí una categoría y seleccioná la plantilla para tu ${prodName}: luego podrás editarla libremente en el personalizador.`;
    } else {
      subtitleEl.textContent = 'Creá tu personalización propia o explorá la sección de Plantillas para partir de un diseño listo y editarlo.';
    }
  }

  if (step === 'model') {
    renderCatalogModelsStep();
  } else if (step === 'editor') {
    updateEditorContextBar();
    renderRibbonTemplatesForActiveProduct();
    switchEditorSection(studio.editorSection || 'custom', {
      skipScroll: true,
      keepGallery: studio.templateSubView === 'gallery'
    });
  }
}

function goToStudioFlowStep(step, opts = {}) {
  if (step === 'template-categories') {
    studio.editorSection = 'templates';
    studio.templateSubView = 'categories';
    step = 'editor';
  } else if (step === 'template-gallery') {
    studio.editorSection = 'templates';
    studio.templateSubView = 'gallery';
    step = 'editor';
  } else if (step === 'mode') {
    step = 'editor';
  }

  const validSteps = ['product', 'model', 'editor'];
  if (!validSteps.includes(step)) return;

  studio.flowStep = step;
  updateStudioFlowUI();

  if (!opts.skipScroll) {
    const hero = document.querySelector('.customizer-hero-head') || document.querySelector('.customizer-main-container');
    if (hero) {
      const top = hero.getBoundingClientRect().top + window.scrollY - 88;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
  }
}

window.selectProductInFlow = selectProductInFlow;
window.selectCatalogModelInFlow = selectCatalogModelInFlow;
window.filterCatalogModelsBySubcat = filterCatalogModelsBySubcat;
window.goBackFromMode = goBackFromMode;
window.goBackFromModelStep = goBackFromModelStep;
window.goBackFromTemplateCategories = goBackFromTemplateCategories;
window.backToTemplateCategoriesInEditor = backToTemplateCategoriesInEditor;
window.switchEditorSection = switchEditorSection;
window.startTemplateFirstFlow = startTemplateFirstFlow;
window.switchTemplateBrowseProduct = switchTemplateBrowseProduct;
window.syncCatalogModelsIntoStudio = syncCatalogModelsIntoStudio;
window.selectCustomizationMode = selectCustomizationMode;
window.selectTemplateCategory = selectTemplateCategory;
window.selectTemplateAndOpenEditor = selectTemplateAndOpenEditor;
window.goToStudioFlowStep = goToStudioFlowStep;
window.goBackFromEditor = goBackFromEditor;
window.applyProductTemplate = applyProductTemplate;
window.scrollRibbonTemplates = scrollRibbonTemplates;

// ==========================================================================
// SISTEMA DE PLANTILLAS PREDISEÑADAS COMPLETAS Y 100% EDITABLES
// ==========================================================================
function getPapaLeonTemplateItems() {
  const ts = Date.now();
  return [
    // 1. Arcos dobles superiores que enmarcan "PAPA LEÓN XIV"
    {
      id: `tpl_arco_sup_${ts}_1`,
      type: 'icon',
      graphicId: 'papa_arco_sup',
      name: 'Arco Doble Superior',
      file: 'assets/images/designs/papa_leon/papa_arco_sup.png',
      fileBlack: 'assets/images/designs/papa_leon/papa_arco_sup.png',
      fileWhite: 'assets/images/designs/papa_leon/papa_arco_sup_white.png',
      svgArc: { gap: 2.2, spanDeg: 92 },
      angle: 270,
      radius: 221.2,
      rotation: 0,
      scale: 1.0,
      x: 250,
      y: 28.8
    },
    {
      id: `tpl_arco_inf_${ts}_2`,
      type: 'icon',
      graphicId: 'papa_arco_inf',
      name: 'Arco Doble Interior',
      file: 'assets/images/designs/papa_leon/papa_arco_inf.png',
      fileBlack: 'assets/images/designs/papa_leon/papa_arco_inf.png',
      fileWhite: 'assets/images/designs/papa_leon/papa_arco_inf_white.png',
      svgArc: { gap: 2.2, spanDeg: 86 },
      angle: 270,
      radius: 169.1,
      rotation: 0,
      scale: 1.0,
      x: 250,
      y: 80.9
    },
    // 2. Íconos superiores izquierdos (Biblia, Cruz, Sol)
    {
      id: `tpl_biblia_${ts}_3`,
      type: 'icon',
      graphicId: 'papa_biblia',
      name: 'Santa Biblia',
      file: 'assets/images/designs/papa_leon/papa_biblia.png',
      fileBlack: 'assets/images/designs/papa_leon/papa_biblia.png',
      fileWhite: 'assets/images/designs/papa_leon/papa_biblia_white.png',
      wRatio: 0.9,
      hRatio: 1.0,
      angle: 217,
      radius: 205.2,
      rotation: 0,
      scale: 0.98,
      x: 86.15,
      y: 126.44
    },
    {
      id: `tpl_cruz_${ts}_4`,
      type: 'icon',
      graphicId: 'papa_cruz',
      name: 'Cruz Cristiana',
      file: 'assets/images/designs/papa_leon/papa_cruz.png',
      fileBlack: 'assets/images/designs/papa_leon/papa_cruz.png',
      fileWhite: 'assets/images/designs/papa_leon/papa_cruz_white.png',
      wRatio: 0.857,
      hRatio: 1.0,
      angle: 205,
      radius: 213.2,
      rotation: 0,
      scale: 0.86,
      x: 56.07,
      y: 161.36
    },
    {
      id: `tpl_sol_${ts}_5`,
      type: 'icon',
      graphicId: 'papa_sol',
      name: 'Sol Radiante',
      file: 'assets/images/designs/papa_leon/papa_sol.png',
      fileBlack: 'assets/images/designs/papa_leon/papa_sol.png',
      fileWhite: 'assets/images/designs/papa_leon/papa_sol_white.png',
      wRatio: 1.0,
      hRatio: 0.955,
      angle: 208,
      radius: 179.3,
      rotation: 0,
      scale: 1.07,
      x: 91.53,
      y: 166.2
    },
    // 3. Íconos superiores derechos (Paloma, Sagrado Corazón, Cáliz)
    {
      id: `tpl_paloma_${ts}_6`,
      type: 'icon',
      graphicId: 'papa_paloma',
      name: 'Paloma de la Paz',
      file: 'assets/images/designs/papa_leon/papa_paloma.png',
      fileBlack: 'assets/images/designs/papa_leon/papa_paloma.png',
      fileWhite: 'assets/images/designs/papa_leon/papa_paloma_white.png',
      wRatio: 0.727,
      hRatio: 1.0,
      angle: 322,
      radius: 208.7,
      rotation: 0,
      scale: 1.07,
      x: 414.92,
      y: 122.15
    },
    {
      id: `tpl_corazon_${ts}_7`,
      type: 'icon',
      graphicId: 'papa_corazon',
      name: 'Sagrado Corazón',
      file: 'assets/images/designs/papa_leon/papa_corazon.png',
      fileBlack: 'assets/images/designs/papa_leon/papa_corazon.png',
      fileWhite: 'assets/images/designs/papa_leon/papa_corazon_white.png',
      wRatio: 0.959,
      hRatio: 1.0,
      angle: 327,
      radius: 180.0,
      rotation: 0,
      scale: 1.20,
      x: 401.49,
      y: 152.77
    },
    {
      id: `tpl_caliz_${ts}_8`,
      type: 'icon',
      graphicId: 'papa_caliz',
      name: 'Cáliz Sagrado',
      file: 'assets/images/designs/papa_leon/papa_caliz.png',
      fileBlack: 'assets/images/designs/papa_leon/papa_caliz.png',
      fileWhite: 'assets/images/designs/papa_leon/papa_caliz_white.png',
      wRatio: 0.667,
      hRatio: 1.0,
      angle: 334,
      radius: 212.9,
      rotation: 0,
      scale: 0.74,
      x: 440.71,
      y: 155.45
    },
    // 4. Retratos laterales del Papa León XIV
    {
      id: `tpl_papa_izq_${ts}_9`,
      type: 'icon',
      graphicId: 'papa_izq',
      name: 'Papa León XIV (Ornamentos)',
      file: 'assets/images/designs/papa_leon/papa_izq.png',
      fileBlack: 'assets/images/designs/papa_leon/papa_izq.png',
      fileWhite: 'assets/images/designs/papa_leon/papa_izq_white.png',
      wRatio: 0.5425,
      hRatio: 1.0,
      angle: 179,
      radius: 187.0,
      rotation: 0,
      scale: 3.74,
      x: 63.05,
      y: 252.69
    },
    {
      id: `tpl_papa_der_${ts}_10`,
      type: 'icon',
      graphicId: 'papa_der',
      name: 'Papa León XIV (Retrato)',
      file: 'assets/images/designs/papa_leon/papa_der.png',
      fileBlack: 'assets/images/designs/papa_leon/papa_der.png',
      fileWhite: 'assets/images/designs/papa_leon/papa_der_white.png',
      wRatio: 0.4902,
      hRatio: 1.0,
      angle: 0,
      radius: 191.2,
      rotation: 0,
      scale: 3.74,
      x: 441.24,
      y: 249.46
    },
    // 5. Firuletes barrocos inferiores
    {
      id: `tpl_fir_izq_${ts}_11`,
      type: 'icon',
      graphicId: 'papa_firulete_izq',
      name: 'Firulete Izquierdo',
      file: 'assets/images/designs/papa_leon/papa_firulete_izq.png',
      fileBlack: 'assets/images/designs/papa_leon/papa_firulete_izq.png',
      fileWhite: 'assets/images/designs/papa_leon/papa_firulete_izq_white.png',
      wRatio: 0.9535,
      hRatio: 1.0,
      angle: 139,
      radius: 206.8,
      rotation: 0,
      scale: 2.10,
      x: 93.67,
      y: 385.37
    },
    {
      id: `tpl_fir_der_${ts}_12`,
      type: 'icon',
      graphicId: 'papa_firulete_der',
      name: 'Firulete Derecho',
      file: 'assets/images/designs/papa_leon/papa_firulete_der.png',
      fileBlack: 'assets/images/designs/papa_leon/papa_firulete_der.png',
      fileWhite: 'assets/images/designs/papa_leon/papa_firulete_der_white.png',
      wRatio: 0.7558,
      hRatio: 1.0,
      angle: 39,
      radius: 210.9,
      rotation: 0,
      scale: 2.10,
      x: 414.38,
      y: 382.15
    },
    // 6. Capas de texto editables (Superior e Inferiores)
    {
      id: `tpl_text_top_${ts}_13`,
      type: 'text',
      text: 'PAPA LEÓN XIV',
      font: 'Libre Baskerville',
      fontSize: 33,
      fontWeight: 700,
      letterSpacing: '1.2px',
      arcPosition: 'top',
      angle: 270,
      radius: 180,
      rotation: 0,
      scale: 1.0,
      x: 250,
      y: 70
    },
    {
      id: `tpl_text_bot1_${ts}_14`,
      type: 'text',
      text: '“No hay corazón demasiado roto',
      font: 'Libre Baskerville',
      fontSize: 18,
      fontWeight: 700,
      letterSpacing: '0.2px',
      arcPosition: 'bottom',
      angle: 90,
      radius: 190,
      rotation: 0,
      scale: 1.0,
      x: 250,
      y: 440
    },
    {
      id: `tpl_text_bot2_${ts}_15`,
      type: 'text',
      text: 'para la misericordia”',
      font: 'Libre Baskerville',
      fontSize: 18.5,
      fontWeight: 700,
      letterSpacing: '0.3px',
      arcPosition: 'bottom',
      angle: 90,
      radius: 215,
      rotation: 0,
      scale: 1.0,
      x: 250,
      y: 465
    }
  ];
}

function applyVirolaPresetTemplate(templateId) {
  if (typeof saveStudioHistoryState === 'function') {
    saveStudioHistoryState();
  }

  // Asegurar que estamos en el Mate (virola circular) para que se ajuste directamente a la virola
  if (studio.activeProduct !== 'mate') {
    studio.activeProduct = 'mate';
    studio.selectedMateId = PRODUCTS_CATALOG.mate.defaultModel;
    renderProductSelectorCardsUI();
    renderModelsDropdown();
    updateStageBadge();
  }

  // Desactivar líneas genéricas porque la plantilla tiene sus propios arcos dobles
  studio.circularLines = 'no';
  document.querySelectorAll('.lines-pill-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-lines') === 'no');
  });

  if (templateId === 'tpl_papa_leon_xiv' || templateId === 'papa_leon_xiv') {
    studio.items = getPapaLeonTemplateItems();
    const topTextItem = studio.items.find(i => i.type === 'text');
    studio.activeItemId = topTextItem ? topTextItem.id : null;
    studio.selectedFont = 'Libre Baskerville';
    studio.activeTemplateId = 'tpl_papa_leon_xiv';
    studio.activeTemplateName = 'Papa León XIV';
  }

  renderVirolaCanvas();
  renderTextLayersUI();
  updateActiveItemFloatingBar();
  updatePriceDisplay();
  if (typeof updateEditorContextBar === 'function') updateEditorContextBar();
  if (studio.viewMode === '360') render360Canvas();

  showNotificationToast('¡Plantilla "Papa León XIV" aplicada! Podés mover, editar o eliminar cualquier parte.', 'fa-wand-magic-sparkles');
}
window.applyVirolaPresetTemplate = applyVirolaPresetTemplate;

function applyPhraseById(phraseId) {
  const cat = VECTOR_CATEGORIES.frases;
  if (!cat) return;
  const item = cat.items.find(f => f.id === phraseId);
  if (item) {
    applyPhraseToVirola(item.text);
  }
}

function applyPhraseToVirola(phraseText) {
  let activeText = studio.items.find(i => i.id === studio.activeItemId && i.type === 'text');
  if (!activeText) {
    activeText = studio.items.find(i => i.type === 'text');
  }

  if (activeText) {
    activeText.text = phraseText;
    studio.activeItemId = activeText.id;
  } else {
    addNewTextBlock(phraseText, 'bottom');
    activeText = studio.items.find(i => i.id === studio.activeItemId);
  }

  // Mantener al usuario en la pestaña de Diseños para que pueda seguir agregando íconos y explorando

  const textInput = document.getElementById('active-text-input');
  if (textInput) {
    textInput.value = phraseText;
    if (studio.activeRibbonTab === 'text') textInput.focus();
  }

  renderVirolaCanvas();
  renderTextLayersUI();
  updateActiveItemFloatingBar();
  if (studio.viewMode === '360') render360Canvas();
  showNotificationToast(`Frase aplicada: "${phraseText}"`, 'fa-quote-left');
}

function addVectorToVirola(itemId, catKey) {
  const cat = VECTOR_CATEGORIES[catKey || studio.activeCategory];
  if (!cat) return;
  const itemDef = cat.items.find(i => i.id === itemId);
  if (!itemDef) return;

  if (itemDef.isTemplate) {
    applyVirolaPresetTemplate(itemDef.templateId || itemDef.id);
    return;
  }

  const { cx, cy, rRing } = STUDIO_CONFIG;
  const existingCount = studio.items.filter(i => i.type === 'icon').length;
  const suggestedAngles = [0, 180, 90, 45, 135, 225, 315];
  const angle = suggestedAngles[existingCount % suggestedAngles.length];
  const rad = (angle * Math.PI) / 180;

  const pendingCoords = window._pendingReplaceCoords || null;
  window._pendingReplaceCoords = null;

  const newItem = {
    id: 'icon_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
    type: 'icon',
    graphicId: itemDef.id,
    name: itemDef.name,
    file: itemDef.file,
    angle: angle,
    radius: rRing,
    rotation: pendingCoords && typeof pendingCoords.rotation === 'number' ? pendingCoords.rotation : 0,
    scale: 1.0,
    x: pendingCoords && typeof pendingCoords.x === 'number' ? pendingCoords.x : (cx + rRing * Math.cos(rad)),
    y: pendingCoords && typeof pendingCoords.y === 'number' ? pendingCoords.y : (cy + rRing * Math.sin(rad))
  };

  studio.items.push(newItem);
  studio.activeItemId = newItem.id;

  renderVirolaCanvas();
  updateActiveItemFloatingBar();
  updatePriceDisplay();
  if (studio.viewMode === '360') render360Canvas();
  showNotificationToast(`Diseño "${itemDef.name}" agregado a la pieza`, 'fa-shield-halved');
}

// Modal de Catálogo Completo
function openDesignCatalogModal() {
  const modal = document.getElementById('design-catalog-modal');
  if (modal) {
    modal.classList.add('open');
    renderModalCatalogGrid('all');
  }
}

function closeDesignCatalogModal(e) {
  if (e && e.target && e.target !== e.currentTarget && !e.target.closest('.ribbon-btn-icon-only')) return;
  const modal = document.getElementById('design-catalog-modal');
  if (modal) modal.classList.remove('open');
}

function filterModalCatalog(catKey) {
  document.querySelectorAll('.modal-cat-tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-modal-cat') === catKey);
  });
  renderModalCatalogGrid(catKey);
}

function renderModalCatalogGrid(catKey) {
  const grid = document.getElementById('modal-designs-grid');
  if (!grid) return;

  let itemsToRender = [];
  if (catKey === 'all') {
    Object.keys(VECTOR_CATEGORIES).forEach(k => {
      if (VECTOR_CATEGORIES[k].items) itemsToRender.push(...VECTOR_CATEGORIES[k].items);
    });
  } else if (VECTOR_CATEGORIES[catKey]) {
    itemsToRender = VECTOR_CATEGORIES[catKey].items || [];
  }

  if (itemsToRender.length === 0) {
    grid.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 36px 20px; color: var(--text-muted); font-size: 0.9rem; font-weight: 600;">
        <i class="fas fa-layer-group" style="font-size: 1.8rem; margin-bottom: 10px; display: block; opacity: 0.65;"></i>
        Próximamente: Plantillas prediseñadas disponibles en este apartado.
      </div>
    `;
    return;
  }

  // ITEM 1: Cuadrícula ultra profesional con miniaturas acotadas y elegantes (Arrastrables)
  grid.innerHTML = itemsToRender.map(item => {
    const clickAction = item.isTemplate
      ? `applyVirolaPresetTemplate('${item.templateId || item.id}'); closeDesignCatalogModal();`
      : `addVectorToVirola('${item.id}'); closeDesignCatalogModal();`;
    const dragAttr = !item.isTemplate
      ? `draggable="true" ondragstart="handleRibbonDesignDragStart(event, '${item.id}', 'all'); closeDesignCatalogModal();"`
      : '';
    return `
      <div class="vector-icon-card ${item.isTemplate ? 'is-template-card' : ''}" ${dragAttr} onclick="${clickAction}" title="${item.name} • Hacé clic o arrastralo al producto">
        <div class="vector-thumb-wrap">
          <img src="${item.file}" alt="${item.name}" loading="lazy" draggable="false" />
        </div>
        <span class="vector-name">${item.name}</span>
        ${item.isTemplate ? '<small style="font-size:0.68rem;opacity:0.75;display:block;margin-top:2px;">Plantilla Completa</small>' : ''}
      </div>
    `;
  }).join('');
}

// ==========================================================================
// 7. SUBIDA DE LOGO PROPIO CON ESCALA LIBRE (ITEM 5)
// ==========================================================================
function handleCustomImageUpload(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (loadEvent) => {
    const rawDataUrl = loadEvent.target.result;
    const img = new Image();
    img.onload = () => {
      let processedDataUrl = rawDataUrl;

      if (file.type !== 'image/svg+xml') {
        const cvs = document.createElement('canvas');
        const ctx = cvs.getContext('2d');
        const maxDim = 800;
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

        // ITEM 8: DETECCIÓN AVANZADA DE COLOR DE FONDO Y VECTORIZACIÓN LÁSER
        // Muestrear píxeles del perímetro exterior (las 4 esquinas y puntos medios)
        let rSum = 0, gSum = 0, bSum = 0, sampleCount = 0;
        const sampleCoords = [
          [0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1],
          [Math.floor(w / 2), 0], [Math.floor(w / 2), h - 1],
          [0, Math.floor(h / 2)], [w - 1, Math.floor(h / 2)],
          [2, 2], [w - 3, 2], [2, h - 3], [w - 3, h - 3]
        ];

        sampleCoords.forEach(([sx, sy]) => {
          const idx = (sy * w + sx) * 4;
          rSum += d[idx];
          gSum += d[idx + 1];
          bSum += d[idx + 2];
          sampleCount++;
        });

        const bgR = Math.round(rSum / sampleCount);
        const bgG = Math.round(gSum / sampleCount);
        const bgB = Math.round(bSum / sampleCount);
        const bgLum = 0.299 * bgR + 0.587 * bgG + 0.114 * bgB;
        const isLightBg = bgLum >= 120;
        const colorTolerance = 45;

        for (let i = 0; i < d.length; i += 4) {
          const r = d[i], g = d[i + 1], b = d[i + 2], a = d[i + 3];
          if (a < 35) {
            d[i + 3] = 0;
            continue;
          }

          // Distancia de color Euclidiana respecto al fondo muestreado
          const colorDist = Math.sqrt((r - bgR) ** 2 + (g - bgG) ** 2 + (b - bgB) ** 2);
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;

          let isBg = false;
          if (colorDist < colorTolerance) {
            isBg = true;
          } else if (isLightBg && lum > 215) {
            isBg = true;
          } else if (!isLightBg && lum < 40) {
            isBg = true;
          }

          if (isBg) {
            d[i + 3] = 0; // Fondo eliminado por completo
          } else {
            // Vectorizar en grabado orfebre oscuro con anti-aliasing fino
            d[i] = 18;
            d[i + 1] = 14;
            d[i + 2] = 10;
            const edgeFalloff = Math.min(1, colorDist / (colorTolerance * 1.5));
            d[i + 3] = Math.round(255 * edgeFalloff);
          }
        }

        ctx.putImageData(imgData, 0, 0);
        processedDataUrl = cvs.toDataURL('image/png');
      }

      const { cx, cy, rRing } = STUDIO_CONFIG;
      const angle = 90;
      const rad = (angle * Math.PI) / 180;

      const newItem = {
        id: 'custom_img_' + Date.now(),
        type: 'icon',
        graphicId: 'custom_upload',
        name: file.name.substring(0, 20),
        file: processedDataUrl,
        angle: angle,
        radius: rRing,
        rotation: 0,
        scale: 1.2,
        x: cx + rRing * Math.cos(rad),
        y: cy + rRing * Math.sin(rad)
      };

      studio.items.push(newItem);
      studio.activeItemId = newItem.id;

      renderVirolaCanvas();
      updateActiveItemFloatingBar();
      updatePriceDisplay();
      if (studio.viewMode === '360') render360Canvas();
      showNotificationToast('¡Imagen vectorizada y sin fondo lista para grabar!', 'fa-circle-check');
    };
    img.src = rawDataUrl;
  };
  reader.readAsDataURL(file);
}

// Agrandar libremente sin límites (puede abarcar toda la virola o superficie)
function setItemFullSurfaceScale() {
  const item = studio.items.find(i => i.id === studio.activeItemId);
  if (!item) return;

  item.scale = 3.5; // Escala gigante para abarcar toda la virola/superficie
  renderVirolaCanvas();
  updateActiveItemFloatingBar();
  if (studio.viewMode === '360') render360Canvas();
  showNotificationToast('Escala expandida para cubrir toda la superficie', 'fa-expand');
}

function resetItemTransform() {
  const item = studio.items.find(i => i.id === studio.activeItemId);
  if (!item) return;
  item.rotation = 0;
  item.scale = 1.0;
  renderVirolaCanvas();
  updateActiveItemFloatingBar();
  if (studio.viewMode === '360') render360Canvas();
}

// ==========================================================================
// 8. RENDERIZADOR 2D DEL LIENZO SVG (CORONA VIROLA, CUERPO TERMO O CAJA)
// Eliminación del círculo que aparece al rededor de los íconos (Item 2)
// ==========================================================================
function describeSvgArc(cx, cy, r, startAngleDeg, endAngleDeg) {
  const startRad = (startAngleDeg * Math.PI) / 180;
  const endRad = (endAngleDeg * Math.PI) / 180;
  const x1 = cx + r * Math.cos(startRad);
  const y1 = cy + r * Math.sin(startRad);
  const x2 = cx + r * Math.cos(endRad);
  const y2 = cy + r * Math.sin(endRad);
  let diff = (endAngleDeg - startAngleDeg) % 360;
  if (diff < 0) diff += 360;
  const largeArcFlag = diff > 180 ? 1 : 0;
  return 'M ' + x1.toFixed(2) + ' ' + y1.toFixed(2) + ' A ' + r.toFixed(2) + ' ' + r.toFixed(2) + ' 0 ' + largeArcFlag + ' 1 ' + x2.toFixed(2) + ' ' + y2.toFixed(2);
}

function renderVirolaCanvas() {
  const svg = document.getElementById('virola-studio-svg');
  if (!svg) return;

  const { cx, cy, rInner, rRing, rOuter } = STUDIO_CONFIG;

  // 1. MÁSCARA AUTOMÁTICA DE CORTE PARA LÍNEAS CINCELADAS
  let grooveCutoutsHtml = '';
  studio.items.forEach(item => {
    const scale = item.scale || 1.0;
    const rad = (item.angle * Math.PI) / 180;
    const x = item.x !== undefined ? item.x : cx + (item.radius || rRing) * Math.cos(rad);
    const y = item.y !== undefined ? item.y : cy + (item.radius || rRing) * Math.sin(rad);

    if (item.type === 'icon') {
      const halfSize = (44 * scale) / 2 + 12;
      grooveCutoutsHtml += '<circle cx="' + x.toFixed(2) + '" cy="' + y.toFixed(2) + '" r="' + halfSize.toFixed(2) + '" fill="black" />';
    } else if (item.type === 'text') {
      const fontSize = item.fontSize || 22;
      const textLen = (item.text || '').length;

      if (item.arcPosition === 'straight') {
        const estWidth = textLen * fontSize * 0.65 + 24;
        const estHeight = fontSize + 20;
        grooveCutoutsHtml += '<g transform="translate(' + x.toFixed(2) + ', ' + y.toFixed(2) + ') rotate(' + (item.rotation || 0) + ')"><rect x="' + (-estWidth / 2).toFixed(2) + '" y="' + (-estHeight / 2).toFixed(2) + '" width="' + estWidth.toFixed(2) + '" height="' + estHeight.toFixed(2) + '" rx="8" fill="black" /></g>';
      } else {
        const maskRad = item.radius || rRing;
        const textArcLen = textLen * fontSize * 0.62 + 28;
        const halfDeg = ((textArcLen / 2) / maskRad) * (180 / Math.PI);
        const angle = item.angle !== undefined ? item.angle : (item.arcPosition === 'bottom' ? 90 : 270);
        const startDeg = angle - halfDeg;
        const endDeg = angle + halfDeg;
        const arcPath = describeSvgArc(cx, cy, maskRad, startDeg, endDeg);
        grooveCutoutsHtml += '<path d="' + arcPath + '" fill="none" stroke="black" stroke-width="' + (fontSize + 24).toFixed(2) + '" stroke-linecap="round" />';
      }
    }
  });

  // 2. LÍNEAS CIRCULARES CINCELADAS CONCÉNTRICAS
  let circularLinesHtml = '';
  if (studio.circularLines === 'simple') {
    circularLinesHtml = `
      <g mask="url(#virola-groove-mask)">
        <circle cx="${cx}" cy="${cy}" r="${rRing}" fill="none" stroke="rgba(30, 20, 15, 0.65)" stroke-width="1.8" />
        <circle cx="${cx}" cy="${cy}" r="${rRing}" fill="none" stroke="rgba(255, 255, 255, 0.3)" stroke-width="0.8" />
      </g>
    `;
  } else if (studio.circularLines === 'doble') {
    circularLinesHtml = `
      <g mask="url(#virola-groove-mask)">
        <circle cx="${cx}" cy="${cy}" r="${rRing - 10}" fill="none" stroke="rgba(30, 20, 15, 0.65)" stroke-width="1.6" />
        <circle cx="${cx}" cy="${cy}" r="${rRing + 10}" fill="none" stroke="rgba(30, 20, 15, 0.65)" stroke-width="1.6" />
        <circle cx="${cx}" cy="${cy}" r="${rRing - 10}" fill="none" stroke="rgba(255, 255, 255, 0.25)" stroke-width="0.8" />
        <circle cx="${cx}" cy="${cy}" r="${rRing + 10}" fill="none" stroke="rgba(255, 255, 255, 0.25)" stroke-width="0.8" />
      </g>
    `;
  }

  // 2.5 HELPER UNIFICADO DE BOTONES MANEJADORES (ELIMINAR, ROTAR, ESCALAR)
  function createSvgHandle(type, x, y, itemId) {
    let icon = '⤡';
    let cursor = 'nwse-resize';
    let bgFill = '#18181b';
    let title = 'Escalar';

    if (type === 'delete') {
      icon = '✕';
      cursor = 'pointer';
      bgFill = '#111111';
      title = 'Eliminar';
    } else if (type === 'rotate') {
      icon = '↻';
      cursor = 'grab';
      bgFill = '#18181b';
      title = 'Rotar';
    }

    return `
      <g class="virola-handle handle-${type}" 
         data-handle="${type}" 
         data-item-id="${itemId}"
         transform="translate(${x.toFixed(2)}, ${y.toFixed(2)})"
         onmousedown="startHandleTransform(event, '${type}', '${itemId}')"
         ontouchstart="startHandleTransform(event, '${type}', '${itemId}')"
         style="cursor: ${cursor}; touch-action: none !important;">
        <title>${title}</title>
        <!-- Botón táctil nítido de radio 16 (diámetro 32px), toque directo sin zonas intermedias -->
        <circle r="16" fill="${bgFill}" stroke="#ffffff" stroke-width="2.2" pointer-events="all" style="cursor: ${cursor}; pointer-events: all !important;" />
        <text x="0" y="4.5" text-anchor="middle" fill="#ffffff" font-size="12" font-weight="900" pointer-events="none" style="pointer-events: none !important; user-select: none;">${icon}</text>
      </g>
    `;
  }
  window.createSvgHandle = createSvgHandle;

  // 3. CAPAS DE TEXTO
  let textsHtml = '';
  let defsTextPathsHtml = '';
  let activeHandlesHtml = '';
  const textItems = studio.items.filter(i => i.type === 'text');

  textItems.forEach(t => {
    const isStraight = t.arcPosition === 'straight';
    const isBottom = t.arcPosition === 'bottom';
    const isActive = t.id === studio.activeItemId;
    const r = t.radius || rRing;
    const angle = t.angle !== undefined ? t.angle : (isBottom ? 90 : 270);
    const rad = (angle * Math.PI) / 180;
    const x = t.x !== undefined ? t.x : cx + r * Math.cos(rad);
    const y = t.y !== undefined ? t.y : cy + r * Math.sin(rad);
    const fWeight = t.fontWeight || 800;
    const lSpacing = t.letterSpacing !== undefined ? t.letterSpacing : '2px';

    if (isStraight) {
      const rot = t.rotation !== undefined ? t.rotation : 0;
      const fSize = t.fontSize || 22;
      const textLen = (t.text || '').length;
      const estWidth = Math.max(50, textLen * fSize * 0.65 + 24);
      const estHeight = Math.max(34, fSize + 22);
      const halfW = estWidth / 2;
      const halfH = estHeight / 2;

      textsHtml += `
        <g class="virola-text-group ${isActive ? 'active-text-item' : ''}" 
           data-item-id="${t.id}"
           transform="translate(${x.toFixed(2)}, ${y.toFixed(2)}) rotate(${rot})"
           onmousedown="startFreeItemDrag('${t.id}', event)"
           ontouchstart="startFreeItemDrag('${t.id}', event)"
           style="cursor: grab;">
          <!-- Hit area invisible generosa para que el toque en celular nunca falle -->
          <rect x="${(-halfW).toFixed(2)}" y="${(-halfH).toFixed(2)}" width="${estWidth.toFixed(2)}" height="${estHeight.toFixed(2)}" fill="transparent" pointer-events="all" />
          <text font-family="'${t.font || 'Cinzel'}', serif" 
                font-size="${fSize}" 
                font-weight="${fWeight}" 
                letter-spacing="${lSpacing}" 
                fill="#120e0a" 
                text-anchor="middle" 
                dominant-baseline="central" 
                style="cursor: grab; pointer-events: none;" 
                class="virola-curved-text ${isActive ? 'active-text-element' : ''}" 
                data-item-id="${t.id}">
            ${escapeHtml(t.text)}
          </text>
        </g>
      `;

      if (isActive) {
        const delX = halfW + 10;
        const delY = -halfH - 10;
        const rotX = -halfW - 10;
        const rotY = -halfH - 10;
        const scX = halfW + 10;
        const scY = halfH + 10;

        activeHandlesHtml += `
          <g class="virola-text-handles-group active-text-handles" data-item-id="${t.id}"
             transform="translate(${x.toFixed(2)}, ${y.toFixed(2)}) rotate(${rot})">
            <rect x="${(-halfW).toFixed(2)}" y="${(-halfH).toFixed(2)}" 
                  width="${estWidth.toFixed(2)}" height="${estHeight.toFixed(2)}" 
                  fill="none" stroke="#111111" stroke-width="1.8" stroke-dasharray="4,4" 
                  rx="6" ry="6" opacity="0.9" pointer-events="none" />
            ${createSvgHandle('delete', delX, delY, t.id)}
            ${createSvgHandle('rotate', rotX, rotY, t.id)}
            ${createSvgHandle('scale', scX, scY, t.id)}
          </g>
        `;
      }
    } else {
      const pathId = `text-path-${t.id}`;
      let pathD = '';

      if (isBottom) {
        const startDeg = angle + 150;
        const endDeg = angle - 150;
        const startRad = (startDeg * Math.PI) / 180;
        const endRad = (endDeg * Math.PI) / 180;
        const x1 = cx + r * Math.cos(startRad);
        const y1 = cy + r * Math.sin(startRad);
        const x2 = cx + r * Math.cos(endRad);
        const y2 = cy + r * Math.sin(endRad);
        pathD = `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
      } else {
        const startDeg = angle - 150;
        const endDeg = angle + 150;
        const startRad = (startDeg * Math.PI) / 180;
        const endRad = (endDeg * Math.PI) / 180;
        const x1 = cx + r * Math.cos(startRad);
        const y1 = cy + r * Math.sin(startRad);
        const x2 = cx + r * Math.cos(endRad);
        const y2 = cy + r * Math.sin(endRad);
        pathD = `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 1 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
      }

      defsTextPathsHtml += `<path id="${pathId}" d="${pathD}" fill="none" />`;

      const fSize = t.fontSize || 22;
      const textLen = (t.text || '').length;
      const estWidth = Math.max(64, textLen * fSize * 0.65 + 24);
      const estHeight = Math.max(36, fSize + 22);
      const halfW = estWidth / 2;
      const halfH = estHeight / 2;

      textsHtml += `
        <g class="virola-text-group ${isActive ? 'active-text-item' : ''}" 
           data-item-id="${t.id}" 
           onmousedown="startFreeItemDrag('${t.id}', event)" 
           ontouchstart="startFreeItemDrag('${t.id}', event)"
           style="cursor: grab;">
          <!-- Trazo amplio transparente para hit táctil instantáneo en celular -->
          <path d="${pathD}" fill="none" stroke="transparent" stroke-width="${(fSize + 24).toFixed(2)}" pointer-events="stroke" style="cursor: grab;" />
          <text font-family="'${t.font || 'Cinzel'}', serif" 
                font-size="${fSize}" 
                font-weight="${fWeight}" 
                letter-spacing="${lSpacing}" 
                fill="#120e0a" 
                style="cursor: grab;" 
                class="virola-curved-text ${isActive ? 'active-text-element' : ''}" 
                data-item-id="${t.id}">
            <textPath href="#${pathId}" xlink:href="#${pathId}" startOffset="50%" text-anchor="middle">
              ${escapeHtml(t.text)}
            </textPath>
          </text>
        </g>
      `;

      if (isActive) {
        const delX = halfW + 10;
        const delY = -halfH - 10;
        const rotX = -halfW - 10;
        const rotY = -halfH - 10;
        const scX = halfW + 10;
        const scY = halfH + 10;

        activeHandlesHtml += `
          <g class="virola-text-handles-group active-text-handles" data-item-id="${t.id}"
             transform="translate(${x.toFixed(2)}, ${y.toFixed(2)})">
            <rect x="${(-halfW).toFixed(2)}" y="${(-halfH).toFixed(2)}" 
                  width="${estWidth.toFixed(2)}" height="${estHeight.toFixed(2)}" 
                  fill="none" stroke="#111111" stroke-width="1.8" stroke-dasharray="4,4" 
                  rx="8" ry="8" opacity="0.9" pointer-events="none" />
            ${createSvgHandle('delete', delX, delY, t.id)}
            ${createSvgHandle('rotate', rotX, rotY, t.id)}
            ${createSvgHandle('scale', scX, scY, t.id)}
          </g>
        `;
      }
    }
  });

  // 4. ÍCONOS, DISEÑOS Y LOGOS CARGADOS
  let iconsHtml = '';
  const iconItems = studio.items.filter(i => i.type === 'icon');
  iconItems.forEach(item => {
    const scale = item.scale || 1.0;
    const rot = item.rotation || 0;
    const isActive = item.id === studio.activeItemId;

    const rad = (item.angle * Math.PI) / 180;
    const x = item.x !== undefined ? item.x : cx + (item.radius || rRing) * Math.cos(rad);
    const y = item.y !== undefined ? item.y : cy + (item.radius || rRing) * Math.sin(rad);

    if (item.svgArc && studio.activeProduct === 'mate') {
      const rMid = item.radius || rRing;
      const halfGap = (item.svgArc.gap || 2.2) / 2;
      const halfSpan = Math.min(165, ((item.svgArc.spanDeg || 90) * scale) / 2);
      const centerAng = (item.angle !== undefined ? item.angle : 270) + rot;
      const arc1 = describeSvgArc(cx, cy, rMid - halfGap, centerAng - halfSpan, centerAng + halfSpan);
      const arc2 = describeSvgArc(cx, cy, rMid + halfGap, centerAng - halfSpan, centerAng + halfSpan);
      const anchorRad = (centerAng * Math.PI) / 180;
      const anchorX = cx + rMid * Math.cos(anchorRad);
      const anchorY = cy + rMid * Math.sin(anchorRad);

      iconsHtml += `
        <g class="virola-sticker-group ${isActive ? 'active-sticker' : ''}"
           data-item-id="${item.id}"
           onmousedown="startFreeItemDrag('${item.id}', event)"
           ontouchstart="startFreeItemDrag('${item.id}', event)"
           style="cursor: grab;">
          <path d="${arc1}" fill="none" stroke="transparent" stroke-width="10" pointer-events="stroke" />
          <path d="${arc1}" fill="none" stroke="#120e0a" stroke-width="1.6" stroke-linecap="round" pointer-events="none" />
          <path d="${arc2}" fill="none" stroke="#120e0a" stroke-width="1.4" stroke-linecap="round" pointer-events="none" />
        </g>
      `;

      if (isActive) {
        activeHandlesHtml += `
          <g class="virola-active-handle-group active-sticker-handles" data-item-id="${item.id}"
             transform="translate(${anchorX.toFixed(2)}, ${anchorY.toFixed(2)})">
            ${createSvgHandle('delete', 22, -12, item.id)}
            ${createSvgHandle('scale', -22, -12, item.id)}
          </g>
        `;
      }
      return;
    }

    const baseSize = 44;
    const wRatio = item.wRatio || 1.0;
    const hRatio = item.hRatio || 1.0;
    const itemW = baseSize * scale * wRatio;
    const itemH = baseSize * scale * hRatio;
    const halfW = itemW / 2;
    const halfH = itemH / 2;

    const contentHtml = `<image href="${item.file}" x="${(-halfW).toFixed(2)}" y="${(-halfH).toFixed(2)}" width="${itemW.toFixed(2)}" height="${itemH.toFixed(2)}" preserveAspectRatio="xMidYMid meet" style="filter: grayscale(100%) contrast(115%) drop-shadow(0 0.8px 1px rgba(0,0,0,0.35));" />`;

    iconsHtml += `
      <g class="virola-sticker-group ${isActive ? 'active-sticker' : ''}" 
         data-item-id="${item.id}" 
         transform="translate(${x.toFixed(2)}, ${y.toFixed(2)}) rotate(${rot})"
         onmousedown="startFreeItemDrag('${item.id}', event)"
         ontouchstart="startFreeItemDrag('${item.id}', event)"
         style="cursor: grab;">
        ${contentHtml}
      </g>
    `;

    if (isActive) {
      const delX = halfW + 10;
      const delY = -halfH - 10;
      const rotX = -halfW - 10;
      const rotY = -halfH - 10;
      const scX = halfW + 10;
      const scY = halfH + 10;
      activeHandlesHtml += `
        <g class="virola-active-handle-group active-sticker-handles" data-item-id="${item.id}"
           transform="translate(${x.toFixed(2)}, ${y.toFixed(2)}) rotate(${rot})">
          <rect x="${(-halfW - 5).toFixed(2)}" y="${(-halfH - 5).toFixed(2)}" 
                width="${(itemW + 10).toFixed(2)}" height="${(itemH + 10).toFixed(2)}" 
                fill="none" stroke="#111111" stroke-width="1.8" stroke-dasharray="4,4" 
                rx="6" ry="6" opacity="0.9" pointer-events="none" />
          ${createSvgHandle('delete', delX, delY, item.id)}
          ${createSvgHandle('rotate', rotX, rotY, item.id)}
          ${createSvgHandle('scale', scX, scY, item.id)}
        </g>
      `;
    }
  });

  // 5. GUÍAS MAGNÉTICAS DE SNAPPING
  let snappingGuidesHtml = '';
  if (studio.snappingEnabled && studio.dragMode) {
    if (studio.activeGuides.v) {
      snappingGuidesHtml += `<line x1="${cx}" y1="10" x2="${cx}" y2="490" stroke="#111111" stroke-width="1.5" stroke-dasharray="4,4" />`;
    }
    if (studio.activeGuides.h) {
      snappingGuidesHtml += `<line x1="10" y1="${cy}" x2="490" y2="${cy}" stroke="#111111" stroke-width="1.5" stroke-dasharray="4,4" />`;
    }
    if (studio.activeGuides.ring) {
      snappingGuidesHtml += `<circle cx="${cx}" cy="${cy}" r="${rRing}" fill="none" stroke="#111111" stroke-width="1.5" stroke-dasharray="5,5" />`;
    }
  }

  // Color de metal según acabado
  const metalFillGrad = studio.metalFinish === 'acero' ? '#e2e8f0' : 'url(#metal-sheen-grad)';

  // RENDER SEGÚN PRODUCTO: MATE, TERMO O CAJA
  if (studio.activeProduct === 'mate') {
    const fixedRings = studio.templateFixedRings;
    const hasFullVirolaTpl = Boolean(fixedRings) || studio.items.some(i => i.isFullVirolaTemplate);
    const activeOuterR = fixedRings ? fixedRings.rOuter : rOuter;
    const activeInnerR = fixedRings ? fixedRings.rInner : rInner;
    // VIROLA CIRCULAR DE ALPACA MACIZA (MATE - 100% BITONO B&W)
    svg.innerHTML = `
      <defs>
        <radialGradient id="metal-sheen-grad" cx="45%" cy="38%" r="62%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.98" />
          <stop offset="25%" stop-color="#f2f2f2" />
          <stop offset="55%" stop-color="#dddddd" />
          <stop offset="80%" stop-color="#b5b5b5" />
          <stop offset="100%" stop-color="#888888" />
        </radialGradient>

        <linearGradient id="metal-reflection" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.65" />
          <stop offset="28%" stop-color="#cccccc" stop-opacity="0.15" />
          <stop offset="72%" stop-color="#ffffff" stop-opacity="0.5" />
          <stop offset="100%" stop-color="#666666" stop-opacity="0.8" />
        </linearGradient>

        <radialGradient id="calabaza-interior" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#ffffff" />
          <stop offset="65%" stop-color="#fafafa" />
          <stop offset="90%" stop-color="#f4f4f5" />
          <stop offset="100%" stop-color="#e4e4e7" />
        </radialGradient>

        <mask id="virola-groove-mask">
          <rect x="0" y="0" width="500" height="500" fill="white" />
          ${grooveCutoutsHtml}
        </mask>

        <clipPath id="metal-ring-clip">
          <path d="M ${cx} ${cy - activeOuterR} 
                   A ${activeOuterR} ${activeOuterR} 0 1 0 ${cx} ${cy + activeOuterR} 
                   A ${activeOuterR} ${activeOuterR} 0 1 0 ${cx} ${cy - activeOuterR} Z
                   M ${cx} ${cy - activeInnerR} 
                   A ${activeInnerR} ${activeInnerR} 0 1 1 ${cx} ${cy + activeInnerR} 
                   A ${activeInnerR} ${activeInnerR} 0 1 1 ${cx} ${cy - activeInnerR} Z"
                fill-rule="evenodd" />
        </clipPath>

        ${defsTextPathsHtml}
      </defs>

      <!-- Fondo completamente blanco sin sombras ni gradientes -->
      <rect width="500" height="500" fill="#ffffff" />

      <!-- Corona de la Virola:
           Si hay plantilla seleccionada con sus propios 2 círculos (fixedRings), se elimina la virola anterior
           y quedan fijos únicamente los dos círculos exactos de la plantilla -->
      ${fixedRings
        ? `<circle cx="${cx}" cy="${cy}" r="${activeOuterR}" fill="#ffffff" stroke="#000000" stroke-width="2.2" pointer-events="none" />
           <circle cx="${cx}" cy="${cy}" r="${activeInnerR}" fill="#ffffff" stroke="#000000" stroke-width="2.2" pointer-events="none" />`
        : (hasFullVirolaTpl
          ? `<circle cx="${cx}" cy="${cy}" r="${rOuter + 4}" fill="#ffffff" stroke="rgba(0,0,0,0.08)" stroke-width="1.2" pointer-events="none" />`
          : `<circle cx="${cx}" cy="${cy}" r="${rOuter}" fill="#ffffff" stroke="#000000" stroke-width="2.5" pointer-events="none" />
             <circle cx="${cx}" cy="${cy}" r="${rInner}" fill="#ffffff" stroke="#000000" stroke-width="2.5" pointer-events="none" />`
        )
      }

      <!-- Ranuras concéntricas opcionales (solo cuando no hay plantilla con círculos propios) -->
      ${fixedRings ? '' : circularLinesHtml}

      <!-- Grabados Láser (editables individualmente; sin recorte brusco cuando hay plantilla activa) -->
      <g class="virola-engravings-container" ${hasFullVirolaTpl ? '' : 'clip-path="url(#metal-ring-clip)"'}>
        <g class="virola-icons-layer">${iconsHtml}</g>
        <g class="virola-texts-layer">${textsHtml}</g>
      </g>

      <!-- Controles del elemento activo (sin recorte de virola para que nunca se corten los botones ✕ ↻ ⤡) -->
      <g class="virola-active-handles-layer">${activeHandlesHtml}</g>

      <!-- Guías magnéticas de imán -->
      <g class="virola-snapping-guides-layer">${snappingGuidesHtml}</g>
    `;
  } else if (studio.activeProduct === 'termo') {
    // CUERPO CILÍNDRICO DE ACERO (TERMO 1L)
    svg.innerHTML = `
      <defs>
        <linearGradient id="termo-metal-sheen" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#1e1e1e" />
          <stop offset="22%" stop-color="#4a4a4a" />
          <stop offset="50%" stop-color="#ffffff" stop-opacity="0.9" />
          <stop offset="78%" stop-color="#3a3a3a" />
          <stop offset="100%" stop-color="#141414" />
        </linearGradient>
        <linearGradient id="termo-gold-accent" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#ffffff" />
          <stop offset="100%" stop-color="#888888" />
        </linearGradient>
        ${defsTextPathsHtml}
      </defs>

      <!-- Cuerpo del Termo Cilíndrico de Acero Inoxidable -->
      <rect x="80" y="30" width="340" height="440" rx="20" fill="url(#termo-metal-sheen)" stroke="#2b2b2b" stroke-width="3" />
      
      <!-- Tapón y pico cebador superior -->
      <rect x="180" y="10" width="140" height="24" rx="6" fill="#111111" stroke="#333333" stroke-width="2" />
      <rect x="220" y="2" width="60" height="10" rx="3" fill="#ffffff" />

      <!-- Zona delimitada para grabado láser 360° -->
      <rect x="100" y="70" width="300" height="360" rx="10" fill="none" stroke="rgba(255, 255, 255, 0.28)" stroke-width="1.5" stroke-dasharray="4,4" />
      <text x="250" y="60" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="800" letter-spacing="1">ÁREA DE GRABADO LÁSER CNC 360°</text>

      <!-- Base inferior reforzada -->
      <rect x="86" y="450" width="328" height="20" rx="8" fill="#111111" />

      <!-- Grabados Láser en el Termo -->
      <g class="virola-texts-layer">${textsHtml}</g>
      <g class="virola-icons-layer">${iconsHtml}</g>
      <g class="virola-snapping-guides-layer">${snappingGuidesHtml}</g>
    `;
  } else if (studio.activeProduct === 'caja') {
    // TAPA DE MADERA MACIZA PARA REGALO (CAJA MATERA)
    svg.innerHTML = `
      <defs>
        <linearGradient id="wood-grain-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#5c381e" />
          <stop offset="25%" stop-color="#462813" />
          <stop offset="50%" stop-color="#694022" />
          <stop offset="75%" stop-color="#3d220f" />
          <stop offset="100%" stop-color="#5a351b" />
        </linearGradient>
        ${defsTextPathsHtml}
      </defs>

      <!-- Tapa de Madera de Nogal Noble -->
      <rect x="50" y="40" width="400" height="420" rx="12" fill="url(#wood-grain-grad)" stroke="#261408" stroke-width="4" />
      
      <!-- Vetas de madera decorativas -->
      <line x1="60" y1="120" x2="440" y2="120" stroke="rgba(0,0,0,0.18)" stroke-width="3" />
      <line x1="60" y1="260" x2="440" y2="260" stroke="rgba(0,0,0,0.18)" stroke-width="2" />
      <line x1="60" y1="380" x2="440" y2="380" stroke="rgba(0,0,0,0.18)" stroke-width="3" />

      <!-- Esquineros metálicos de orfebrería -->
      <path d="M 50 70 L 70 70 L 70 50 L 50 40 Z" fill="#ffffff" />
      <path d="M 450 70 L 430 70 L 430 50 L 450 40 Z" fill="#ffffff" />
      <path d="M 50 430 L 70 430 L 70 450 L 50 460 Z" fill="#ffffff" />
      <path d="M 450 430 L 430 430 L 430 450 L 450 460 Z" fill="#ffffff" />

      <!-- Marco central de pirograbado -->
      <rect x="80" y="70" width="340" height="360" rx="8" fill="none" stroke="rgba(255, 255, 255, 0.28)" stroke-width="1.8" />
      <rect x="85" y="75" width="330" height="350" rx="6" fill="none" stroke="rgba(255, 255, 255, 0.15)" stroke-width="1" />

      <!-- Grabados en la Caja -->
      <g class="virola-texts-layer">${textsHtml}</g>
      <g class="virola-icons-layer">${iconsHtml}</g>
      <g class="virola-snapping-guides-layer">${snappingGuidesHtml}</g>
    `;
  }
}

// ==========================================================================
// 9. MOTOR 3D 360° INTERACTIVO ORBITAL (ITEM 6)
// Rotación con mouse / touch y proyección real de grabados
// ==========================================================================
function init360CanvasEvents() {
  const vp = document.getElementById('studio-360-viewport');
  if (!vp) return;

  vp.addEventListener('mousedown', start360RotationDrag);
  window.addEventListener('mousemove', on360RotationMove);
  window.addEventListener('mouseup', end360RotationDrag);

  vp.addEventListener('touchstart', start360RotationDrag, { passive: false });
  window.addEventListener('touchmove', on360RotationMove, { passive: false });
  window.addEventListener('touchend', end360RotationDrag);
}

function get360PointerCanvasCoords(e) {
  const canvas = document.getElementById('studio-360-canvas');
  if (!canvas) return { x: 0, y: 0, rawClientX: 0, rawClientY: 0 };
  const rect = canvas.getBoundingClientRect();
  const touch = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]);
  const clientX = touch ? touch.clientX : e.clientX;
  const clientY = touch ? touch.clientY : e.clientY;
  const scaleX = canvas.width / Math.max(1, rect.width);
  const scaleY = canvas.height / Math.max(1, rect.height);
  return {
    x: (clientX - rect.left) * scaleX,
    y: (clientY - rect.top) * scaleY,
    rawClientX: clientX,
    rawClientY: clientY
  };
}

function start360RotationDrag(e) {
  const pointer = get360PointerCanvasCoords(e);
  stopAutoRotate();

  // ITEM 6: Detectar si el usuario tocó sobre un elemento agregado para moverlo en 360°
  let hitItem = null;
  if (studio.projected360Items && studio.projected360Items.length > 0) {
    hitItem = studio.projected360Items.find(p => {
      const dist = Math.hypot(pointer.x - p.projX, pointer.y - p.projY);
      return dist <= Math.max(34, p.radius || 26);
    });
  }

  if (hitItem) {
    studio.drag360Mode = 'item';
    studio.drag360ItemId = hitItem.id;
    studio.activeItemId = hitItem.id;
    studio.drag360ItemStartX = pointer.x;
    studio.drag360ItemStartY = pointer.y;

    const it = studio.items.find(i => i.id === hitItem.id);
    if (it) {
      studio.drag360ItemStartAngle = it.angle || 0;
      studio.drag360ItemStartPos = { x: it.x || 250, y: it.y || 250 };
    }

    renderVirolaCanvas();
    updateActiveItemFloatingBar();
    render360Canvas();
    return;
  }

  // Si no tocó un elemento, rotar la cámara 3D orbital
  studio.drag360Mode = 'camera';
  studio.is360Dragging = true;
  studio.drag360StartX = pointer.rawClientX;
  studio.drag360StartY = pointer.rawClientY;
  studio.drag360StartAngle = studio.rotation360;
  studio.drag360StartPitch = studio.pitch360 !== undefined ? studio.pitch360 : 20;
}

function on360RotationMove(e) {
  if (!studio.drag360Mode) return;
  const pointer = get360PointerCanvasCoords(e);

  // ITEM 6: Arrastrar el elemento sobre la superficie en 360°
  if (studio.drag360Mode === 'item' && studio.drag360ItemId) {
    const it = studio.items.find(i => i.id === studio.drag360ItemId);
    if (!it) return;

    if (studio.activeProduct === 'mate') {
      const deltaAngle = (pointer.x - studio.drag360ItemStartX) * 0.75;
      let newAngle = (studio.drag360ItemStartAngle + deltaAngle) % 360;
      if (newAngle < 0) newAngle += 360;
      it.angle = Math.round(newAngle);

      const rad = (it.angle * Math.PI) / 180;
      it.x = STUDIO_CONFIG.cx + (it.radius || STUDIO_CONFIG.rRing) * Math.cos(rad);
      it.y = STUDIO_CONFIG.cy + (it.radius || STUDIO_CONFIG.rRing) * Math.sin(rad);
    } else if (studio.activeProduct === 'termo') {
      const deltaAngle = (pointer.x - studio.drag360ItemStartX) * 0.75;
      let newAngle = (studio.drag360ItemStartAngle + deltaAngle) % 360;
      if (newAngle < 0) newAngle += 360;
      it.angle = Math.round(newAngle);

      const deltaY = (pointer.y - studio.drag360ItemStartY) * 0.9;
      it.y = Math.max(100, Math.min(390, studio.drag360ItemStartPos.y + deltaY));
    } else if (studio.activeProduct === 'caja') {
      const deltaX = (pointer.x - studio.drag360ItemStartX) * 1.5;
      const deltaY = (pointer.y - studio.drag360ItemStartY) * 1.5;
      it.x = Math.max(80, Math.min(420, studio.drag360ItemStartPos.x + deltaX));
      it.y = Math.max(80, Math.min(420, studio.drag360ItemStartPos.y + deltaY));
    }

    renderVirolaCanvas();
    render360Canvas();
    return;
  }

  // ITEM 7: Rotación orbital de la cámara (Yaw horizontal y Pitch vertical arriba/abajo)
  if (studio.drag360Mode === 'camera' && studio.is360Dragging) {
    const deltaX = pointer.rawClientX - studio.drag360StartX;
    const deltaY = pointer.rawClientY - studio.drag360StartY;

    // Horizontal (Yaw)
    let newYaw = (studio.drag360StartAngle + deltaX * 0.8) % 360;
    if (newYaw < 0) newYaw += 360;
    studio.rotation360 = Math.round(newYaw);

    // Vertical (Pitch: ver arriba y abajo)
    let newPitch = studio.drag360StartPitch - deltaY * 0.55;
    studio.pitch360 = Math.max(-65, Math.min(65, Math.round(newPitch)));

    const degValEl = document.getElementById('rotation-degree-val');
    if (degValEl) degValEl.textContent = `${studio.rotation360}°`;

    render360Canvas();
  }
}

function end360RotationDrag() {
  studio.is360Dragging = false;
  studio.drag360Mode = null;
  studio.drag360ItemId = null;
}

function toggleAutoRotate360(e) {
  if (e) e.stopPropagation();
  if (studio.isAutoRotating) {
    stopAutoRotate();
  } else {
    startAutoRotate();
  }
}

function startAutoRotate() {
  studio.isAutoRotating = true;
  const icon = document.getElementById('autorotate-icon');
  if (icon) {
    icon.classList.remove('fa-play');
    icon.classList.add('fa-pause');
  }

  studio.autoRotateTimer = setInterval(() => {
    studio.rotation360 = (studio.rotation360 + 1) % 360;
    const degValEl = document.getElementById('rotation-degree-val');
    if (degValEl) degValEl.textContent = `${studio.rotation360}°`;
    render360Canvas();
  }, 35);
}

function stopAutoRotate() {
  studio.isAutoRotating = false;
  const icon = document.getElementById('autorotate-icon');
  if (icon) {
    icon.classList.remove('fa-pause');
    icon.classList.add('fa-play');
  }
  if (studio.autoRotateTimer) {
    clearInterval(studio.autoRotateTimer);
    studio.autoRotateTimer = null;
  }
}

// Renderizador del Canvas 360° en perspectiva orbital interactiva
function render360Canvas() {
  const canvas = document.getElementById('studio-360-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const rotRad = (studio.rotation360 * Math.PI) / 180;
  const pitchDeg = studio.pitch360 !== undefined ? studio.pitch360 : 20;
  const pitchRad = (pitchDeg * Math.PI) / 180;

  ctx.clearRect(0, 0, w, h);
  studio.projected360Items = [];

  if (studio.activeProduct === 'mate') {
    // 1. MATE IMPERIAL 3D PERSPECTIVA ORBITAL
    const centerX = w / 2;
    const centerY = h / 2 - 20;

    // Sombra del Mate en la mesa
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(centerX, centerY + 220, 160, 36, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.filter = 'blur(10px)';
    ctx.fill();
    ctx.restore();

    // Base esculpida de Alpaca
    ctx.save();
    const baseGrad = ctx.createLinearGradient(centerX - 90, centerY + 180, centerX + 90, centerY + 180);
    baseGrad.addColorStop(0, '#5a4e40');
    baseGrad.addColorStop(0.5, '#e5ded4');
    baseGrad.addColorStop(1, '#3a3026');
    ctx.beginPath();
    ctx.ellipse(centerX, centerY + 180, 85, 26, 0, 0, Math.PI * 2);
    ctx.fillStyle = baseGrad;
    ctx.fill();
    ctx.restore();

    // Cuerpo de cuero vacuno seleccionado
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(centerX - 165, centerY + 20);
    ctx.bezierCurveTo(centerX - 180, centerY + 110, centerX - 120, centerY + 175, centerX - 80, centerY + 180);
    ctx.lineTo(centerX + 80, centerY + 180);
    ctx.bezierCurveTo(centerX + 120, centerY + 175, centerX + 180, centerY + 110, centerX + 165, centerY + 20);
    ctx.closePath();

    const leatherGrad = ctx.createRadialGradient(centerX - 40, centerY + 80, 20, centerX, centerY + 100, 170);
    leatherGrad.addColorStop(0, '#2e1c12');
    leatherGrad.addColorStop(0.6, '#1a100a');
    leatherGrad.addColorStop(1, '#0e0906');
    ctx.fillStyle = leatherGrad;
    ctx.fill();

    // Costura uruguaya vertical que gira en 360°
    const seamOffset = Math.sin(rotRad) * 110;
    const seamCos = Math.cos(rotRad);
    if (seamCos > -0.2) {
      ctx.beginPath();
      ctx.moveTo(centerX + seamOffset, centerY + 25);
      ctx.quadraticCurveTo(centerX + seamOffset * 1.15, centerY + 100, centerX + seamOffset * 0.8, centerY + 178);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([4, 4]);
      ctx.globalAlpha = Math.max(0.2, seamCos);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1.0;
    }
    ctx.restore();

    // Corona elíptica de Alpaca Maciza (Virola en perspectiva 3D)
    ctx.save();
    const rxOuter = 168;
    const ryOuter = 46;
    const rxInner = 118;
    const ryInner = 32;

    // Anillo exterior de la virola
    ctx.beginPath();
    ctx.ellipse(centerX, centerY + 20, rxOuter, ryOuter, 0, 0, Math.PI * 2);
    const metalGrad = ctx.createLinearGradient(centerX - rxOuter, centerY, centerX + rxOuter, centerY);
    const specOffset = (Math.sin(rotRad) + 1) / 2;
    metalGrad.addColorStop(0, '#5a4d3f');
    metalGrad.addColorStop(Math.max(0.05, Math.min(0.95, specOffset * 0.8)), '#fdfcf9');
    metalGrad.addColorStop(Math.max(0.1, Math.min(0.98, specOffset * 0.8 + 0.15)), '#d1c7b8');
    metalGrad.addColorStop(1, '#42372c');
    ctx.fillStyle = metalGrad;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#2b2219';
    ctx.stroke();

    // Boca interior
    ctx.beginPath();
    ctx.ellipse(centerX, centerY + 20, rxInner, ryInner, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#0a0705';
    ctx.fill();

    // Montañita de yerba mate
    ctx.beginPath();
    ctx.ellipse(centerX, centerY + 22, rxInner - 12, ryInner - 8, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#1e2c18';
    ctx.fill();

    // PROYECCIÓN DE GRABADOS (TEXTOS Y ESCUDOS) EN LA VIROLA 360°
    studio.items.forEach(item => {
      const itemAngle = (item.angle || 0) + studio.rotation360;
      const angleRad = (itemAngle * Math.PI) / 180;
      const facing = Math.sin(angleRad);

      if (facing > -0.2) {
        const projX = centerX + Math.cos(angleRad) * (rxOuter + rxInner) / 2;
        const projY = centerY + 20 + Math.sin(angleRad) * (ryOuter + ryInner) / 2;
        const alpha = Math.max(0.18, facing);

        // ITEM 6: Registrar para drag interactivo en 360°
        studio.projected360Items.push({
          id: item.id,
          projX: projX,
          projY: projY,
          radius: item.type === 'text' ? 36 : 28,
          facing: facing
        });

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(projX, projY);

        if (item.type === 'text') {
          ctx.font = `800 ${Math.round((item.fontSize || 22) * 0.85)}px '${item.font || 'Cinzel'}', serif`;
          ctx.fillStyle = '#120e0a';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(item.text, 0, 0);
        } else if (item.type === 'icon') {
          const imgEl = new Image();
          imgEl.src = item.file;
          const s = (item.scale || 1) * 32;
          ctx.drawImage(imgEl, -s / 2, -s / 2, s, s);
        }
        ctx.restore();
      }
    });

    ctx.restore();

  } else if (studio.activeProduct === 'termo') {
    // 2. TERMO DE ACERO CILÍNDRICO 3D 360°
    const centerX = w / 2;
    const centerY = h / 2 - 10;
    const tWidth = 140;
    const tHeight = 360;

    // Sombra
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(centerX, centerY + tHeight / 2 + 10, 80, 20, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.filter = 'blur(8px)';
    ctx.fill();
    ctx.restore();

    // Cuerpo cilíndrico de acero inoxidable
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(centerX - tWidth / 2, centerY - tHeight / 2, tWidth, tHeight, 14);
    const termoGrad = ctx.createLinearGradient(centerX - tWidth / 2, 0, centerX + tWidth / 2, 0);
    termoGrad.addColorStop(0, '#1c1b1a');
    termoGrad.addColorStop(0.25, '#403d39');
    termoGrad.addColorStop(0.5, '#ffffff');
    termoGrad.addColorStop(0.75, '#353330');
    termoGrad.addColorStop(1, '#151413');
    ctx.fillStyle = termoGrad;
    ctx.fill();
    ctx.strokeStyle = '#2b2a28';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Tapón superior
    ctx.beginPath();
    ctx.roundRect(centerX - 35, centerY - tHeight / 2 - 24, 70, 26, 6);
    ctx.fillStyle = '#181512';
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(centerX - 18, centerY - tHeight / 2 - 32, 36, 10, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // PROYECCIÓN DE GRABADOS A LO LARGO DEL CILINDRO 360°
    studio.items.forEach(item => {
      const itemAngle = (item.angle || 0) + studio.rotation360;
      const angleRad = (itemAngle * Math.PI) / 180;
      const facing = Math.cos(angleRad);

      if (facing > -0.2) {
        const projX = centerX + Math.sin(angleRad) * (tWidth / 2 - 12);
        const projY = centerY - 60 + ((item.y || 250) - 250) * 0.7;
        const scaleComp = Math.max(0.2, facing);

        studio.projected360Items.push({
          id: item.id,
          projX: projX,
          projY: projY,
          radius: 30,
          facing: facing
        });

        ctx.save();
        ctx.globalAlpha = Math.max(0.18, facing);
        ctx.translate(projX, projY);
        ctx.scale(scaleComp, 1);

        if (item.type === 'text') {
          ctx.font = `800 ${item.fontSize || 22}px '${item.font || 'Cinzel'}', serif`;
          ctx.fillStyle = '#111111';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(item.text, 0, 0);
        } else if (item.type === 'icon') {
          const imgEl = new Image();
          imgEl.src = item.file;
          const s = (item.scale || 1) * 40;
          ctx.drawImage(imgEl, -s / 2, -s / 2, s, s);
        }
        ctx.restore();
      }
    });

    ctx.restore();

  } else if (studio.activeProduct === 'caja') {
    // 3. CAJA MATERA DE MADERA 3D (ITEM 7: VISIÓN ARRIBA, ABAJO Y TODOS LOS LADOS)
    const centerX = w / 2;
    const centerY = h / 2;
    const boxW = 120;
    const boxH = 55;
    const boxD = 120;

    // Proyección orbital 3D con Yaw y Pitch
    function project3D(x, y, z) {
      const x1 = x * Math.cos(rotRad) + z * Math.sin(rotRad);
      const y1 = y;
      const z1 = -x * Math.sin(rotRad) + z * Math.cos(rotRad);

      const x2 = x1;
      const y2 = y1 * Math.cos(pitchRad) - z1 * Math.sin(pitchRad);
      const z2 = y1 * Math.sin(pitchRad) + z1 * Math.cos(pitchRad);

      const fov = 480;
      const scale = fov / (fov + z2 + 180);
      return {
        x: centerX + x2 * scale,
        y: centerY + y2 * scale,
        z: z2
      };
    }

    // 6 caras de la Caja en el espacio 3D
    const faces = [
      // TAPA SUPERIOR (Arriba)
      {
        name: 'top',
        pts: [
          project3D(-boxW, -boxH, -boxD),
          project3D(boxW, -boxH, -boxD),
          project3D(boxW, -boxH, boxD),
          project3D(-boxW, -boxH, boxD)
        ],
        fill: '#5c381e',
        stroke: '#2a1608',
        hasDesign: true
      },
      // BASE INFERIOR (Abajo)
      {
        name: 'bottom',
        pts: [
          project3D(-boxW, boxH, -boxD),
          project3D(boxW, boxH, -boxD),
          project3D(boxW, boxH, boxD),
          project3D(-boxW, boxH, boxD)
        ],
        fill: '#382212',
        stroke: '#1f1107'
      },
      // FRENTE CON BROCHE DORADO
      {
        name: 'front',
        pts: [
          project3D(-boxW, -boxH, boxD),
          project3D(boxW, -boxH, boxD),
          project3D(boxW, boxH, boxD),
          project3D(-boxW, boxH, boxD)
        ],
        fill: '#4a2c16',
        stroke: '#221206',
        isFront: true
      },
      // CONTRAFRENTE TRASERO
      {
        name: 'back',
        pts: [
          project3D(-boxW, -boxH, -boxD),
          project3D(boxW, -boxH, -boxD),
          project3D(boxW, boxH, -boxD),
          project3D(-boxW, boxH, -boxD)
        ],
        fill: '#3a210f',
        stroke: '#1a0d05'
      },
      // LATERAL DERECHO
      {
        name: 'right',
        pts: [
          project3D(boxW, -boxH, -boxD),
          project3D(boxW, -boxH, boxD),
          project3D(boxW, boxH, boxD),
          project3D(boxW, boxH, -boxD)
        ],
        fill: '#432612',
        stroke: '#211106'
      },
      // LATERAL IZQUIERDO
      {
        name: 'left',
        pts: [
          project3D(-boxW, -boxH, -boxD),
          project3D(-boxW, -boxH, boxD),
          project3D(-boxW, boxH, boxD),
          project3D(-boxW, boxH, -boxD)
        ],
        fill: '#4f2e18',
        stroke: '#251307'
      }
    ];

    // Ordenar por Z para el algoritmo del pintor
    faces.forEach(f => {
      f.avgZ = (f.pts[0].z + f.pts[1].z + f.pts[2].z + f.pts[3].z) / 4;
    });
    faces.sort((a, b) => b.avgZ - a.avgZ);

    // Sombra en el plano de apoyo
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(centerX, centerY + 130, 160, 42, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.filter = 'blur(12px)';
    ctx.fill();
    ctx.restore();

    // Dibujar cada cara 3D
    faces.forEach(f => {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(f.pts[0].x, f.pts[0].y);
      for (let i = 1; i < f.pts.length; i++) {
        ctx.lineTo(f.pts[i].x, f.pts[i].y);
      }
      ctx.closePath();
      ctx.fillStyle = f.fill;
      ctx.fill();
      ctx.strokeStyle = f.stroke;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Herraje frontal dorado
      if (f.isFront) {
        const midX = (f.pts[0].x + f.pts[1].x) / 2;
        const midY = (f.pts[0].y + f.pts[2].y) / 2 - 4;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(midX - 7, midY - 6, 14, 16);
        ctx.strokeStyle = '#333333';
        ctx.lineWidth = 1;
        ctx.strokeRect(midX - 7, midY - 6, 14, 16);
      }

      // Proyección interactiva de diseños en la tapa
      if (f.hasDesign && f.pts[0].y < centerY + 60) {
        const topMidX = (f.pts[0].x + f.pts[1].x + f.pts[2].x + f.pts[3].x) / 4;
        const topMidY = (f.pts[0].y + f.pts[1].y + f.pts[2].y + f.pts[3].y) / 4;

        studio.items.forEach(item => {
          const offX = ((item.x || 250) - 250) * 0.45;
          const offY = ((item.y || 250) - 250) * 0.45;
          const itemScreenX = topMidX + offX;
          const itemScreenY = topMidY + offY;

          // ITEM 6: Registrar para drag interactivo en 360°
          studio.projected360Items.push({
            id: item.id,
            projX: itemScreenX,
            projY: itemScreenY,
            radius: 28,
            facing: 1.0
          });

          ctx.save();
          ctx.translate(itemScreenX, itemScreenY);
          ctx.rotate(rotRad * 0.4);

          if (item.type === 'text') {
            ctx.font = `800 ${Math.round((item.fontSize || 22) * 0.75)}px '${item.font || 'Cinzel'}', serif`;
            ctx.fillStyle = '#1c1008';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(item.text, 0, 0);
          } else if (item.type === 'icon') {
            const imgEl = new Image();
            imgEl.src = item.file;
            const s = (item.scale || 1) * 32;
            ctx.drawImage(imgEl, -s / 2, -s / 2, s, s);
          }
          ctx.restore();
        });
      }

      ctx.restore();
    });
  }
}

// ==========================================================================
// 10. INTERACCIÓN Y MANIPULACIÓN LIBRE (CANVAS / CAD ENGINE)
// ==========================================================================
function selectVirolaItem(itemId, e) {
  if (e) e.stopPropagation();
  studio.activeItemId = itemId;
  renderVirolaCanvas();
  updateActiveItemFloatingBar();

  const item = studio.items.find(i => i.id === itemId);
  if (item && item.type === 'text') {
    // switchRibbonTab('text');
    updateActiveTextControls(item);
  } else if (item && item.type === 'icon') {
    // Mantener la pestaña activa actual sin forzar cambio
  }
}

function deleteVirolaItem(itemId, e) {
  if (e) e.stopPropagation();
  studio.items = studio.items.filter(i => i.id !== itemId);
  if (studio.activeItemId === itemId) {
    studio.activeItemId = null;
  }
  renderVirolaCanvas();
  renderTextLayersUI();
  updateActiveItemFloatingBar();
  updatePriceDisplay();
  if (studio.viewMode === '360') render360Canvas();
  showNotificationToast('Elemento eliminado de la pieza', 'fa-trash');
}

function deleteActiveVirolaItem() {
  if (!studio.activeItemId) return;
  deleteVirolaItem(studio.activeItemId);
}

function duplicateActiveItem() {
  if (!studio.activeItemId) return;
  const item = studio.items.find(i => i.id === studio.activeItemId);
  if (!item) return;

  const newItem = {
    ...item,
    id: (item.type === 'text' ? 'text_' : 'icon_') + Date.now(),
    angle: (item.angle + 25) % 360,
    x: (item.x || STUDIO_CONFIG.cx) + 14,
    y: (item.y || STUDIO_CONFIG.cy) + 14
  };
  studio.items.push(newItem);
  studio.activeItemId = newItem.id;

  renderVirolaCanvas();
  if (newItem.type === 'text') renderTextLayersUI();
  updateActiveItemFloatingBar();
  updatePriceDisplay();
  if (studio.viewMode === '360') render360Canvas();
  showNotificationToast('Capa duplicada', 'fa-clone');
}

function updateLiveSvgItemTransform(item) {
  const svg = document.getElementById('virola-studio-svg');
  if (!svg || !item) return false;
  const { cx, cy, rRing } = STUDIO_CONFIG;
  const groupEl = svg.querySelector(`[data-item-id="${item.id}"]`);
  if (!groupEl) return false;

  const isMateCurvedText = studio.activeProduct === 'mate' && item.type === 'text' && item.arcPosition !== 'straight';
  if (isMateCurvedText) {
    const pathEl = document.getElementById(`text-path-${item.id}`);
    if (!pathEl) return false;
    const isBottom = item.arcPosition === 'bottom';
    const angle = item.angle !== undefined ? item.angle : (isBottom ? 90 : 270);
    const r = item.radius !== undefined ? item.radius : rRing;
    let pathD = '';
    if (isBottom) {
      const startRad = ((angle + 150) * Math.PI) / 180;
      const endRad = ((angle - 150) * Math.PI) / 180;
      const x1 = cx + r * Math.cos(startRad);
      const y1 = cy + r * Math.sin(startRad);
      const x2 = cx + r * Math.cos(endRad);
      const y2 = cy + r * Math.sin(endRad);
      pathD = `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
    } else {
      const startRad = ((angle - 150) * Math.PI) / 180;
      const endRad = ((angle + 150) * Math.PI) / 180;
      const x1 = cx + r * Math.cos(startRad);
      const y1 = cy + r * Math.sin(startRad);
      const x2 = cx + r * Math.cos(endRad);
      const y2 = cy + r * Math.sin(endRad);
      pathD = `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 1 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
    }
    pathEl.setAttribute('d', pathD);
    return true;
  }

  const rad = ((item.angle || 0) * Math.PI) / 180;
  const x = item.x !== undefined ? item.x : cx + (item.radius || rRing) * Math.cos(rad);
  const y = item.y !== undefined ? item.y : cy + (item.radius || rRing) * Math.sin(rad);
  const rot = item.rotation || 0;
  groupEl.setAttribute('transform', `translate(${x.toFixed(2)}, ${y.toFixed(2)}) rotate(${rot})`);

  if (item.type === 'icon') {
    const imgEl = groupEl.querySelector('image');
    if (imgEl) {
      const baseSize = studio.activeProduct === 'caja' ? 48 : 44;
      const s = baseSize * (item.scale || 1.0);
      const half = s / 2;
      imgEl.setAttribute('x', (-half).toFixed(2));
      imgEl.setAttribute('y', (-half).toFixed(2));
      imgEl.setAttribute('width', s.toFixed(2));
      imgEl.setAttribute('height', s.toFixed(2));
    }
  }
  return true;
}

function startHandleTransform(e, type, itemId) {
  if (e && e.cancelable) e.preventDefault();
  if (e) e.stopPropagation();

  if (type === 'delete') {
    deleteVirolaItem(itemId, e);
    return;
  }

  const item = studio.items.find(i => i.id === itemId);
  if (!item) return;

  studio.activeItemId = itemId;
  studio.dragItemId = itemId;
  studio.dragMode = type; // 'scale' | 'rotate'
  studio.dragMoved = false;

  const coords = getPointerCoords(e);
  const { cx, cy, rRing } = STUDIO_CONFIG;

  const defAngle = item.type === 'text' ? (item.arcPosition === 'bottom' ? 90 : 270) : 270;
  const currentAngle = item.angle !== undefined ? item.angle : defAngle;
  const currentRad = (currentAngle * Math.PI) / 180;
  const curX = item.x !== undefined ? item.x : cx + (item.radius || rRing) * Math.cos(currentRad);
  const curY = item.y !== undefined ? item.y : cy + (item.radius || rRing) * Math.sin(currentRad);

  studio.dragStart = {
    x: coords.x,
    y: coords.y,
    itemX: curX,
    itemY: curY,
    itemAngle: currentAngle,
    itemRadius: item.radius || rRing,
    itemRotation: item.rotation || 0,
    itemScale: item.scale || 1.0,
    itemFontSize: item.fontSize || 22,
    initialDist: Math.max(16, Math.hypot(coords.x - curX, coords.y - curY)),
    initialAngle: (Math.atan2(coords.y - curY, coords.x - curX) * 180) / Math.PI,
    pointerAngle: (Math.atan2(coords.y - cy, coords.x - cx) * 180) / Math.PI
  };

  if (item.type === 'text') {
    renderTextLayersUI();
    updateActiveTextControls(item);
  }
}
window.startHandleTransform = startHandleTransform;

function startFreeItemDrag(itemId, e) {
  if (e && e.cancelable) e.preventDefault();
  if (e) e.stopPropagation();

  const targetHandle = e && e.target && e.target.closest ? e.target.closest('.virola-handle') : null;
  if (targetHandle) {
    const handleType = targetHandle.getAttribute('data-handle');
    if (handleType) {
      startHandleTransform(e, handleType, itemId);
      return;
    }
  }

  const item = studio.items.find(i => i.id === itemId);
  if (!item) return;

  studio.activeItemId = itemId;
  studio.dragItemId = itemId;
  studio.dragMode = 'move';
  studio.dragMoved = false;

  const coords = getPointerCoords(e);
  const { cx, cy, rRing } = STUDIO_CONFIG;

  const defAngle = item.type === 'text' ? (item.arcPosition === 'bottom' ? 90 : 270) : 270;
  const currentAngle = item.angle !== undefined ? item.angle : defAngle;
  const currentRad = (currentAngle * Math.PI) / 180;
  const curX = item.x !== undefined ? item.x : cx + (item.radius || rRing) * Math.cos(currentRad);
  const curY = item.y !== undefined ? item.y : cy + (item.radius || rRing) * Math.sin(currentRad);

  studio.dragStart = {
    x: coords.x,
    y: coords.y,
    itemX: curX,
    itemY: curY,
    itemAngle: currentAngle,
    itemRadius: item.radius || rRing,
    itemRotation: item.rotation || 0,
    itemScale: item.scale || 1.0,
    itemFontSize: item.fontSize || 22,
    initialDist: Math.max(16, Math.hypot(coords.x - curX, coords.y - curY)),
    initialAngle: (Math.atan2(coords.y - curY, coords.x - curX) * 180) / Math.PI,
    pointerAngle: (Math.atan2(coords.y - cy, coords.x - cx) * 180) / Math.PI
  };

  if (item.type === 'text') {
    renderTextLayersUI();
    updateActiveTextControls(item);
  }

  renderVirolaCanvas();
  updateActiveItemFloatingBar();
}
window.startFreeItemDrag = startFreeItemDrag;

function initCanvasInteraction() {
  const svg = document.getElementById('virola-studio-svg');
  if (!svg) return;

  // Soporte táctil directo en el lienzo SVG para celulares (permite agarrar o ubicar elementos con total fluidez)
  svg.addEventListener('touchstart', (e) => {
    // 1. Detección directa de botón handle (eliminar, rotar, escalar)
    const handleTarget = e.target && e.target.closest ? e.target.closest('.virola-handle') : null;
    if (handleTarget) {
      const handleType = handleTarget.getAttribute('data-handle');
      const targetId = handleTarget.getAttribute('data-item-id') || 
                       handleTarget.closest('[data-item-id]')?.getAttribute('data-item-id') || 
                       studio.activeItemId;
      if (targetId && handleType) {
        startHandleTransform(e, handleType, targetId);
        return;
      }
    }

    // 2. Detección directa de elemento (texto o ícono)
    const groupTarget = e.target && e.target.closest
      ? e.target.closest('.virola-sticker-group, .virola-text-group, .virola-active-handle-group, .virola-text-handles-group')
      : null;
    if (groupTarget) {
      const targetId = groupTarget.getAttribute('data-item-id');
      if (targetId) {
        startFreeItemDrag(targetId, e);
        return;
      }
    }

    // 3. Si ya hay un item activo, cualquier toque en el lienzo (dentro de la virola, centro o bordes) lo mueve libremente
    if (studio.activeItemId) {
      startFreeItemDrag(studio.activeItemId, e);
      return;
    }

    // Si pointerdown acaba de deseleccionar en este mismo toque móvil, no volver a seleccionar
    if (studio._lastDeselectTs && (Date.now() - studio._lastDeselectTs) < 350) {
      return;
    }

    // 4. Si no hay item activo, seleccionar y mover el elemento más cercano en un radio controlado
    const coords = getPointerCoords(e);
    const { cx, cy, rRing } = STUDIO_CONFIG;
    let closestItem = null;
    let minDistance = 68;

    studio.items.forEach(it => {
      let ix, iy;
      if (studio.activeProduct === 'mate') {
        const defAngle = it.type === 'text' ? (it.arcPosition === 'bottom' ? 90 : 270) : 270;
        const effAngle = it.angle !== undefined ? it.angle : defAngle;
        const rad = (effAngle * Math.PI) / 180;
        ix = it.x !== undefined ? it.x : cx + (it.radius || rRing) * Math.cos(rad);
        iy = it.y !== undefined ? it.y : cy + (it.radius || rRing) * Math.sin(rad);
      } else {
        ix = it.x !== undefined ? it.x : cx;
        iy = it.y !== undefined ? it.y : 230;
      }
      const d = Math.hypot(coords.x - ix, coords.y - iy);
      if (d < minDistance) {
        minDistance = d;
        closestItem = it;
      }
    });

    if (closestItem) {
      startFreeItemDrag(closestItem.id, e);
    }
  }, { passive: false });

  // Deseleccionar el elemento activo al hacer clic o tocar en cualquier otra parte de la web (computadora y celular)
  document.addEventListener('pointerdown', (e) => {
    // Cerrar dropdowns abiertos (categorías y tipografías) si se toca fuera
    const catDropdown = document.getElementById('ribbon-category-dropdown');
    if (catDropdown && catDropdown.style.display !== 'none' && !e.target.closest('#ribbon-category-dropdown') && !e.target.closest('#ribbon-category-folder-btn')) {
      closeRibbonCategoryDropdown();
    }
    const fontDropdown = document.getElementById('ribbon-font-dropdown');
    if (fontDropdown && fontDropdown.classList.contains('open') && !e.target.closest('#ribbon-font-dropdown') && !e.target.closest('#ribbon-font-select-btn')) {
      closeRibbonFontDropdown();
    }

    if (!studio.activeItemId || studio.dragMode) return;

    // Si el toque/clic es sobre el elemento activo o sus manejadores de control
    if (e.target.closest && (
        e.target.closest('.virola-handle') ||
        e.target.closest('.virola-sticker-group') ||
        e.target.closest('.virola-text-group') ||
        e.target.closest('.virola-active-handle-group') ||
        e.target.closest('.virola-text-handles-group')
    )) {
      return;
    }

    // Si se interactúa con controles del ribbon de edición, inputs, dropdowns o modales
    if (e.target.closest && (
        e.target.closest('#ribbon-panel-text') ||
        e.target.closest('#ribbon-font-dropdown') ||
        e.target.closest('#ribbon-category-dropdown') ||
        e.target.closest('#ribbon-category-folder-btn') ||
        e.target.closest('#virola-active-item-controls') ||
        e.target.closest('.active-item-floating-bar') ||
        e.target.closest('.modal') ||
        e.target.closest('.design-catalog-modal')
    )) {
      return;
    }

    // Clic en cualquier otra parte de la web o fondo: deseleccionar inmediatamente
    studio._lastDeselectTs = Date.now();
    studio.activeItemId = null;
    studio.dragMode = null;
    studio.dragItemId = null;
    renderVirolaCanvas();
    renderTextLayersUI();
    updateActiveItemFloatingBar();
    if (studio.viewMode === '360') render360Canvas();
  });

  window.addEventListener('mousemove', onCanvasPointerMove);
  window.addEventListener('touchmove', onCanvasPointerMove, { passive: false });
  window.addEventListener('mouseup', onCanvasPointerEnd);
  window.addEventListener('touchend', onCanvasPointerEnd);
  window.addEventListener('touchcancel', onCanvasPointerEnd);
}

function onCanvasPointerMove(e) {
  if (!studio.dragMode || !studio.dragItemId) return;
  if (e && e.cancelable) e.preventDefault();

  const item = studio.items.find(i => i.id === studio.dragItemId);
  if (!item) return;

  const coords = getPointerCoords(e);
  const { cx, cy, rRing } = STUDIO_CONFIG;
  const moveDist = Math.hypot(coords.x - studio.dragStart.x, coords.y - studio.dragStart.y);
  if (moveDist > 3) {
    studio.dragMoved = true;
  }

  if (studio.dragMode === 'move') {
    const deltaX = coords.x - studio.dragStart.x;
    const deltaY = coords.y - studio.dragStart.y;
    let targetX = studio.dragStart.itemX + deltaX;
    let targetY = studio.dragStart.itemY + deltaY;

    studio.activeGuides = { v: false, h: false, ring: false, angle: null };

    // Libre movimiento fluido en 2D sin topes ni saltos magnéticos bruscos
    if (studio.snappingEnabled) {
      if (Math.abs(targetX - cx) < 6) studio.activeGuides.v = true;
      if (Math.abs(targetY - cy) < 6) studio.activeGuides.h = true;
      const distFromCenter = Math.hypot(targetX - cx, targetY - cy);
      if (Math.abs(distFromCenter - rRing) < 6) studio.activeGuides.ring = true;
    }

    item.x = parseFloat(targetX.toFixed(2));
    item.y = parseFloat(targetY.toFixed(2));

    const dx = targetX - cx;
    const dy = targetY - cy;
    let polarAngle = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (polarAngle < 0) polarAngle += 360;
    item.angle = Math.round(polarAngle);
    item.radius = Math.round(Math.hypot(dx, dy));

    renderVirolaCanvas();
  } else if (studio.dragMode === 'rotate') {
    const itemX = studio.dragStart.itemX !== undefined ? studio.dragStart.itemX : (item.x !== undefined ? item.x : cx);
    const itemY = studio.dragStart.itemY !== undefined ? studio.dragStart.itemY : (item.y !== undefined ? item.y : cy);
    const curAngle = (Math.atan2(coords.y - itemY, coords.x - itemX) * 180) / Math.PI;
    const deltaAngle = curAngle - (studio.dragStart.initialAngle || 0);
    let newRot = (studio.dragStart.itemRotation || 0) + deltaAngle;

    if (studio.snappingEnabled && Math.abs(newRot % 45) < 3) {
      newRot = Math.round(newRot / 45) * 45;
    }

    item.rotation = Math.round(newRot);
    renderVirolaCanvas();
  } else if (studio.dragMode === 'scale') {
    const itemX = studio.dragStart.itemX !== undefined ? studio.dragStart.itemX : (item.x !== undefined ? item.x : cx);
    const itemY = studio.dragStart.itemY !== undefined ? studio.dragStart.itemY : (item.y !== undefined ? item.y : cy);
    const currentDist = Math.hypot(coords.x - itemX, coords.y - itemY);
    const startDist = studio.dragStart.initialDist || 28;
    const ratio = Math.max(0.15, currentDist / Math.max(12, startDist));
    if (item.type === 'text') {
      // En textos escalar únicamente fontSize (manteniendo scale = 1) para evitar escalado cuadrático en Termo/Caja
      const baseFs = studio.dragStart.itemFontSize || item.fontSize || 22;
      item.fontSize = Math.max(10, Math.min(140, Math.round(baseFs * ratio)));
      item.scale = 1.0;
      if (typeof updateActiveTextControls === 'function') {
        updateActiveTextControls(item);
      }
    } else {
      let newScale = (studio.dragStart.itemScale || 1.0) * ratio;
      newScale = Math.max(STUDIO_CONFIG.minScale || 0.25, Math.min(STUDIO_CONFIG.maxScale || 12.0, newScale));
      item.scale = parseFloat(newScale.toFixed(2));
    }
    renderVirolaCanvas();
  }
}

function onCanvasPointerEnd() {
  if (studio.dragMode) {
    studio.dragMode = null;
    studio.dragItemId = null;
    studio.activeGuides = { v: false, h: false, ring: false, angle: null };
    renderVirolaCanvas();
    updateActiveItemFloatingBar();
    if (studio.viewMode === '360') render360Canvas();
  }
}

function getPointerCoords(e) {
  const svg = document.getElementById('virola-studio-svg');
  if (!svg) return { x: 0, y: 0 };

  const rect = svg.getBoundingClientRect();
  const touch = (e && e.touches && e.touches[0]) || (e && e.changedTouches && e.changedTouches[0]);
  const clientX = touch ? touch.clientX : (e ? e.clientX : 0);
  const clientY = touch ? touch.clientY : (e ? e.clientY : 0);

  const viewBox = (svg.viewBox && svg.viewBox.baseVal && svg.viewBox.baseVal.width)
    ? svg.viewBox.baseVal
    : { width: 500, height: 500 };
  const scaleX = viewBox.width / Math.max(1, rect.width);
  const scaleY = viewBox.height / Math.max(1, rect.height);

  return {
    x: (clientX - rect.left) * scaleX,
    y: (clientY - rect.top) * scaleY
  };
}

// Barra flotante de acciones rápidas
function updateActiveItemFloatingBar() {
  const bar = document.getElementById('virola-active-item-controls');
  if (!bar) return;

  const nameBadge = document.getElementById('active-item-name-badge');
  const actionsGroup = document.getElementById('active-item-actions');
  const scaleDisplay = document.getElementById('active-item-scale-display');

  if (!studio.activeItemId) {
    bar.classList.remove('has-active-item');
    if (nameBadge) {
      nameBadge.innerHTML = `<i class="fas fa-hand-pointer" style="margin-right: 6px;"></i> Hacé clic en cualquier texto o grabado para editarlo`;
    }
    if (actionsGroup) {
      actionsGroup.classList.add('disabled');
    }
    if (scaleDisplay) {
      scaleDisplay.textContent = '--';
    }
    return;
  }

  const item = studio.items.find(i => i.id === studio.activeItemId);
  if (!item) {
    bar.classList.remove('has-active-item');
    if (nameBadge) {
      nameBadge.innerHTML = `<i class="fas fa-hand-pointer" style="margin-right: 6px;"></i> Hacé clic en cualquier texto o grabado para editarlo`;
    }
    if (actionsGroup) {
      actionsGroup.classList.add('disabled');
    }
    if (scaleDisplay) {
      scaleDisplay.textContent = '--';
    }
    return;
  }

  bar.classList.add('has-active-item');
  if (actionsGroup) {
    actionsGroup.classList.remove('disabled');
  }

  if (nameBadge) {
    const isText = item.type === 'text';
    const typeTag = isText ? 'Texto' : 'Grabado';
    const itemName = isText ? `"${item.text}"` : (item.name || 'Diseño');
    nameBadge.innerHTML = `<span class="active-item-type-tag">${typeTag}</span> <strong>${escapeHtml(itemName)}</strong>`;
  }

  if (scaleDisplay) {
    if (item.type === 'text') {
      scaleDisplay.textContent = `${item.fontSize || 22}px`;
    } else {
      scaleDisplay.textContent = `${Math.round((item.scale || 1.0) * 100)}%`;
    }
  }

  const scaleValEl = document.getElementById('ribbon-image-scale-val');
  if (scaleValEl && item.scale) {
    scaleValEl.textContent = `${Math.round(item.scale * 100)}%`;
  }
}

function centerActiveItem() {
  const item = studio.items.find(i => i.id === studio.activeItemId);
  if (!item) return;

  const { cx, cy, rRing } = STUDIO_CONFIG;
  if (item.type === 'text') {
    item.angle = item.arcPosition === 'bottom' ? 90 : 270;
  } else {
    item.radius = rRing;
    const rad = ((item.angle !== undefined ? item.angle : 270) * Math.PI) / 180;
    item.x = cx + rRing * Math.cos(rad);
    item.y = cy + rRing * Math.sin(rad);
  }

  renderVirolaCanvas();
  updateActiveItemFloatingBar();
  if (studio.viewMode === '360') render360Canvas();
  showNotificationToast('Elemento alineado al centro', 'fa-crosshairs');
}

function stepItemScale(delta) {
  const item = studio.items.find(i => i.id === studio.activeItemId);
  if (!item) return;

  if (item.type === 'text') {
    const curSize = item.fontSize || 22;
    const stepPx = Math.abs(delta) < 0.08 ? (delta > 0 ? 1.5 : -1.5) : (delta > 0 ? 3 : -3);
    const newSize = Math.max(8, Math.min(160, Math.round(curSize + stepPx)));
    item.fontSize = newSize;
    const sizeInput = document.getElementById('active-text-size-input');
    const sizeSlider = document.getElementById('active-text-size-slider');
    if (sizeInput) sizeInput.value = newSize;
    if (sizeSlider) sizeSlider.value = newSize;
  } else {
    const cur = item.scale || 1.0;
    const n = Math.max(STUDIO_CONFIG.minScale, Math.min(STUDIO_CONFIG.maxScale, cur + delta));
    item.scale = parseFloat(n.toFixed(2));
    const scaleSlider = document.getElementById('logo-scale-slider');
    const scaleLabel = document.getElementById('logo-scale-val-label');
    if (scaleSlider) scaleSlider.value = Math.round(item.scale * 100);
    if (scaleLabel) scaleLabel.textContent = `${Math.round(item.scale * 100)}%`;
  }

  renderVirolaCanvas();
  updateActiveItemFloatingBar();
  if (studio.viewMode === '360') render360Canvas();
}

function stepItemRotation(degDelta) {
  const item = studio.items.find(i => i.id === studio.activeItemId);
  if (!item) return;

  if (item.type === 'text') {
    if (item.arcPosition === 'straight') {
      item.rotation = ((item.rotation || 0) + degDelta) % 360;
    } else {
      item.angle = ((item.angle !== undefined ? item.angle : (item.arcPosition === 'bottom' ? 90 : 270)) + degDelta) % 360;
      if (item.angle < 0) item.angle += 360;
    }
  } else {
    item.rotation = ((item.rotation || 0) + degDelta) % 360;
  }

  renderVirolaCanvas();
  updateActiveItemFloatingBar();
  if (studio.viewMode === '360') render360Canvas();
}

// Centrado y balance concéntrico
function autoCenterAndBalanceVirola() {
  const { cx, cy, rRing } = STUDIO_CONFIG;

  const textTop = studio.items.find(i => i.type === 'text' && i.arcPosition === 'top');
  if (textTop) {
    textTop.angle = 270;
    textTop.radius = rRing;
    textTop.x = cx;
    textTop.y = cy - rRing;
  }

  const textBottom = studio.items.find(i => i.type === 'text' && i.arcPosition === 'bottom');
  if (textBottom) {
    textBottom.angle = 90;
    textBottom.radius = rRing;
    textBottom.x = cx;
    textBottom.y = cy + rRing;
  }

  const icons = studio.items.filter(i => i.type === 'icon');
  if (icons.length === 1) {
    icons[0].angle = 90;
    icons[0].radius = rRing;
    icons[0].x = cx;
    icons[0].y = cy + rRing;
  } else if (icons.length === 2) {
    icons[0].angle = 180;
    icons[0].radius = rRing;
    icons[0].x = cx - rRing;
    icons[0].y = cy;
    icons[1].angle = 0;
    icons[1].radius = rRing;
    icons[1].x = cx + rRing;
    icons[1].y = cy;
  }

  renderVirolaCanvas();
  if (studio.viewMode === '360') render360Canvas();
  showNotificationToast('Grabados alineados y balanceados concéntricamente', 'fa-crosshairs');
}

function resetVirolaStudio() {
  studio.items = [];
  studio.activeItemId = null;
  studio.activeTemplateId = null;
  studio.activeTemplateName = null;
  studio.templateFixedRings = null;
  renderVirolaCanvas();
  renderTextLayersUI();
  updateActiveItemFloatingBar();
  updatePriceDisplay();
  if (typeof updateEditorContextBar === 'function') updateEditorContextBar();
  if (studio.viewMode === '360') render360Canvas();
  showNotificationToast('Lienzo limpio. Podés comenzar tu diseño de cero.', 'fa-trash-can');
}

// Plantilla inicial (adaptada al producto activo)
function applyDefaultProductTemplate() {
  const { cx, cy, rRing } = STUDIO_CONFIG;
  if (studio.activeProduct === 'termo') {
    studio.items = [
      {
        id: 'text_default_1',
        type: 'text',
        text: 'MATES RÍO',
        font: 'Cinzel',
        fontSize: 19,
        arcPosition: 'straight',
        angle: 0,
        radius: rRing,
        rotation: 0,
        scale: 1.0,
        x: cx,
        y: 180
      },
      {
        id: 'icon_default_1',
        type: 'icon',
        graphicId: 'soldemayo',
        name: 'Sol de Mayo',
        file: 'assets/images/designs/soldemayo.svg',
        fileBlack: 'assets/images/designs/soldemayo.svg',
        fileWhite: 'assets/images/designs/soldemayo.svg',
        angle: 0,
        radius: rRing,
        rotation: 0,
        scale: 1.2,
        x: cx,
        y: 270
      }
    ];
  } else if (studio.activeProduct === 'caja') {
    studio.items = [
      {
        id: 'text_default_1',
        type: 'text',
        text: 'MATES RÍO',
        font: 'Cinzel',
        fontSize: 24,
        arcPosition: 'straight',
        angle: 0,
        radius: rRing,
        rotation: 0,
        scale: 1.0,
        x: cx,
        y: 165
      },
      {
        id: 'icon_default_1',
        type: 'icon',
        graphicId: 'soldemayo',
        name: 'Sol de Mayo',
        file: 'assets/images/designs/soldemayo.svg',
        fileBlack: 'assets/images/designs/soldemayo.svg',
        fileWhite: 'assets/images/designs/soldemayo.svg',
        angle: 0,
        radius: rRing,
        rotation: 0,
        scale: 1.35,
        x: cx,
        y: 275
      }
    ];
  } else {
    studio.items = [
      {
        id: 'text_default_1',
        type: 'text',
        text: 'MATES RÍO',
        font: 'Cinzel',
        fontSize: 22,
        arcPosition: 'top',
        angle: 270,
        radius: rRing,
        rotation: 0,
        scale: 1.0,
        x: cx,
        y: cy - rRing
      },
      {
        id: 'icon_default_1',
        type: 'icon',
        graphicId: 'soldemayo',
        name: 'Sol de Mayo',
        file: 'assets/images/designs/soldemayo.svg',
        fileBlack: 'assets/images/designs/soldemayo.svg',
        fileWhite: 'assets/images/designs/soldemayo.svg',
        angle: 90,
        radius: rRing,
        rotation: 0,
        scale: 1.15,
        x: cx,
        y: cy + rRing
      }
    ];
  }
  studio.activeItemId = 'text_default_1';
}

// Ranuras cinceladas
function selectCircularLines(mode) {
  studio.circularLines = mode;
  document.querySelectorAll('.lines-pill-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-lines') === mode);
  });
  renderVirolaCanvas();
}

function setMetalFinish(metal) {
  studio.metalFinish = metal;
  const alpacaBtn = document.getElementById('metal-alpaca-btn');
  const aceroBtn = document.getElementById('metal-acero-btn');
  if (alpacaBtn) alpacaBtn.classList.toggle('active', metal === 'alpaca');
  if (aceroBtn) aceroBtn.classList.toggle('active', metal === 'acero');
  renderVirolaCanvas();
  if (studio.viewMode === '360') render360Canvas();
}

function toggleSnappingGuides() {
  studio.snappingEnabled = !studio.snappingEnabled;
  const btn = document.getElementById('toggle-snapping-btn');
  const canvasBtn = document.getElementById('canvas-snap-btn');
  if (btn) btn.classList.toggle('active', studio.snappingEnabled);
  if (canvasBtn) canvasBtn.classList.toggle('active', studio.snappingEnabled);
  showNotificationToast(
    studio.snappingEnabled ? 'Guías magnéticas de imán activadas' : 'Snapping libre desactivado',
    studio.snappingEnabled ? 'fa-magnet' : 'fa-hand'
  );
  renderVirolaCanvas();
}

function toggleClipToMetal() {
  studio.clipToMetal = !studio.clipToMetal;
  const btn = document.getElementById('toggle-clipping-btn');
  if (btn) btn.classList.toggle('active', studio.clipToMetal);
  showNotificationToast(
    studio.clipToMetal ? 'Recorte visual al metal activo' : 'Recorte visual libre activo',
    'fa-crop-simple'
  );
  renderVirolaCanvas();
}

function setPurchaseType(type) {
  studio.purchaseType = type;
  const webBtn = document.getElementById('purchase-type-web-btn');
  const localBtn = document.getElementById('purchase-type-local-btn');
  if (webBtn) webBtn.classList.toggle('active', type === 'web');
  if (localBtn) localBtn.classList.toggle('active', type === 'local');
}

// Finalizar y agregar al carrito
// Capturar vista previa PNG nítida del lienzo actual y subirla a Supabase Storage
// para poder compartir el link de la imagen del diseño por WhatsApp y en el Panel Admin.
async function captureAndUploadStudioPreviewPng(modelId) {
  try {
    const svg = document.getElementById('virola-studio-svg');
    if (!svg) return '';

    const clone = svg.cloneNode(true);
    clone.querySelectorAll('.virola-handle, .virola-snapping-guides-layer, .virola-sel-box, [data-ui-only="true"]').forEach(el => el.remove());
    if (!clone.getAttribute('xmlns')) clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', '800');
    clone.setAttribute('height', '800');

    // Inlinear imágenes locales (<image href="...">) a DataURL para que el canvas no se bloquee
    const svgImages = [...clone.querySelectorAll('image')];
    for (const imgEl of svgImages) {
      const href = imgEl.getAttribute('href') || imgEl.getAttributeNS('http://www.w3.org/1999/xlink', 'href') || '';
      if (href && !href.startsWith('data:')) {
        try {
          const resp = await fetch(href);
          if (resp.ok) {
            const blob = await resp.blob();
            const dUrl = await new Promise((resolve) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve(reader.result || '');
              reader.onerror = () => resolve('');
              reader.readAsDataURL(blob);
            });
            if (dUrl) {
              imgEl.setAttribute('href', dUrl);
              imgEl.removeAttributeNS('http://www.w3.org/1999/xlink', 'href');
            }
          }
        } catch (e) { }
      }
    }

    const svgStr = new XMLSerializer().serializeToString(clone);
    const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const blobUrl = URL.createObjectURL(svgBlob);

    const pngDataUrl = await new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = 800;
          canvas.height = 800;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, 800, 800);
          ctx.drawImage(img, 0, 0, 800, 800);
          URL.revokeObjectURL(blobUrl);
          resolve(canvas.toDataURL('image/png'));
        } catch (err) {
          URL.revokeObjectURL(blobUrl);
          resolve('');
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(blobUrl);
        resolve('');
      };
      img.src = blobUrl;
    });

    if (!pngDataUrl) return '';

    // Subir al endpoint público restringido (timeout 4.5s para no demorar la UX si no hay red)
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 4500) : null;
    try {
      const endpoint = (typeof window !== 'undefined' && window.location && window.location.protocol.startsWith('http'))
        ? `${window.location.origin}/api/upload-custom-design`
        : '/api/upload-custom-design';
      const uploadRes = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl: pngDataUrl, productId: modelId || studio.activeProduct }),
        signal: controller ? controller.signal : undefined
      });
      if (timer) clearTimeout(timer);
      if (uploadRes.ok) {
        const json = await uploadRes.json();
        if (json && json.success && json.url) {
          return json.url;
        }
      }
    } catch (e) {
      if (timer) clearTimeout(timer);
    }
    return '';
  } catch (e) {
    return '';
  }
}

async function finalizeAndAddToCart() {
  const prod = PRODUCTS_CATALOG[studio.activeProduct];
  const model = prod.models.find(m => m.id === studio.selectedMateId) || prod.models[0];

  const textItems = studio.items.filter(i => i.type === 'text' && (i.text || '').trim());
  const iconItems = studio.items.filter(i => i.type === 'icon' || i.type === 'image');
  const uploadedItem = iconItems.find(i => i.graphicId === 'custom_upload');

  const summaryParts = [];
  if (studio.activeTemplateName) summaryParts.push(`Plantilla: ${studio.activeTemplateName}`);
  studio.items.forEach(i => {
    if (i.type === 'text' && (i.text || '').trim()) {
      summaryParts.push(`Texto: "${i.text}" (${i.font || 'Cinzel'})`);
    } else if (i.type === 'icon' || i.type === 'image') {
      summaryParts.push(`Diseño: ${i.name || 'Grabado'}`);
    }
  });
  const customSummary = summaryParts.join(' | ') || 'Diseño personalizado CNC';

  showNotificationToast('Guardando vista previa de tu diseño...', 'fa-wand-magic-sparkles');
  const designPreviewUrl = await captureAndUploadStudioPreviewPng(model.id);

  const engravingFee = studio.items.length > 0 ? Math.max(0, Number(studio.retailEngravingFee) || 0) : 0;
  const finalPrice = (Number(model.price) || 0) + engravingFee;
  const locationLabel = studio.activeProduct === 'mate'
    ? 'Virola 360°'
    : (studio.activeProduct === 'termo' ? (studio.termo360Active ? 'Termo 360°' : 'Cuerpo de Termo') : 'Tapa de Caja');

  const cartItem = {
    id: `${model.id}_custom_${Date.now()}`,
    productId: model.id,
    name: `${model.name} (Personalizado en Vivo)`,
    price: finalPrice,
    quantity: 1,
    image: model.image,
    categoryName: studio.activeProduct === 'mate' ? 'MATES' : (studio.activeProduct === 'termo' ? 'TERMOS' : 'CAJAS'),
    customization: {
      productType: prod.name,
      typeName: `Láser CNC HD (${prod.name})`,
      modelName: model.name,
      metalFinish: studio.metalFinish,
      circularLines: studio.circularLines,
      activeTemplateId: studio.activeTemplateId || null,
      activeTemplateName: studio.activeTemplateName || null,
      summary: customSummary,
      text: textItems.map(t => t.text).join(' / '),
      fontName: textItems[0] ? (textItems[0].font || 'Cinzel') : '',
      graphicName: iconItems.map(ic => ic.name).filter(Boolean).join(', '),
      uploadedFile: uploadedItem ? (uploadedItem.name || 'Imagen personalizada') : '',
      designPreviewUrl: designPreviewUrl || '',
      location: locationLabel,
      locationName: locationLabel,
      itemsCount: studio.items.length,
      purchaseType: studio.purchaseType,
      engravingFee: engravingFee
    }
  };

  // Si venimos del selector de personalización de un carrito (Minorista o Mayorista B2B),
  // asociar el grabado al producto/color/cantidad exactos sin duplicar unidades.
  if (studio.pendingCartCustom) {
    const pending = studio.pendingCartCustom;
    const batchObj = {
      ...cartItem.customization,
      id: pending.editCustomId || ('cust_' + Date.now()),
      color: pending.color || 'Estándar',
      quantity: Math.max(1, Number(pending.quantity) || 1)
    };

    if (pending.mode === 'b2b') {
      let b2bList = [];
      try {
        b2bList = JSON.parse(localStorage.getItem('mates_rio_b2b_cart') || '[]') || [];
      } catch (e) { b2bList = []; }
      const target = b2bList.find(i => i.id === pending.cartItemId || i.id === pending.productId || i.productId === pending.productId);
      if (target) {
        const list = Array.isArray(target.customizations) ? [...target.customizations] : [];
        const exIdx = pending.editCustomId ? list.findIndex(b => b.id === pending.editCustomId) : -1;
        if (exIdx >= 0) list[exIdx] = batchObj;
        else list.push(batchObj);
        target.customizations = list;
        localStorage.setItem('mates_rio_b2b_cart', JSON.stringify(b2bList));
      }
      try { localStorage.removeItem('mates_rio_pending_cart_custom'); } catch (e) { }
      studio.pendingCartCustom = null;
      showNotificationToast(`¡Grabado guardado para ${batchObj.quantity} u. en tu Carrito Mayorista!`, 'fa-check-circle');
      setTimeout(() => { window.location.href = 'mayorista.html?openCart=1'; }, 500);
      return;
    }

    if (pending.mode === 'retail') {
      let rCart = [];
      try {
        rCart = JSON.parse(localStorage.getItem('mates_rio_cart') || '[]') || [];
      } catch (e) { rCart = []; }
      const target = rCart.find(i =>
        i.id === pending.cartItemId ||
        i.id === pending.productId ||
        i.productId === pending.productId
      );
      if (target) {
        const list = Array.isArray(target.customizations)
          ? [...target.customizations]
          : (target.customization ? [{ ...target.customization, id: target.customization.id || 'legacy_custom', color: target.customization.color || target.selectedColor || 'Estándar', quantity: Number(target.customization.quantity) || 1 }] : []);
        const exIdx = pending.editCustomId ? list.findIndex(b => b.id === pending.editCustomId) : -1;
        if (exIdx >= 0) list[exIdx] = batchObj;
        else list.push(batchObj);
        target.customizations = list;
        target.customization = list[0] || null;
        localStorage.setItem('mates_rio_cart', JSON.stringify(rCart));
        if (typeof state !== 'undefined' && Array.isArray(state.cart)) {
          state.cart = rCart;
        }
      }
      try { localStorage.removeItem('mates_rio_pending_cart_custom'); } catch (e) { }
      studio.pendingCartCustom = null;
      showNotificationToast(`¡Grabado guardado para ${batchObj.quantity} u. en tu carrito!`, 'fa-check-circle');
      const retUrl = pending.returnUrl || 'catalogo.html';
      if (retUrl === 'personaliza-tu-mate.html') {
        document.getElementById('mr-studio-cart-context-bar')?.remove();
        if (typeof updateCartUI === 'function') updateCartUI();
        if (typeof openCartDrawer === 'function') setTimeout(openCartDrawer, 350);
      } else {
        setTimeout(() => { window.location.href = `${retUrl}?openCart=1`; }, 500);
      }
      return;
    }
  }

  // Agregar al carrito global si existe la función en app.js (ya muestra toast y abre el carrito)
  if (typeof addToCart === 'function') {
    addToCart(cartItem);
  } else {
    let cart = [];
    try {
      cart = JSON.parse(localStorage.getItem('mates_rio_cart')) || [];
    } catch (e) { cart = []; }
    cart.push(cartItem);
    localStorage.setItem('mates_rio_cart', JSON.stringify(cart));
    if (typeof updateCartBadge === 'function') updateCartBadge();
    showNotificationToast(`¡${model.name} personalizado agregado al carrito!`, 'fa-shopping-bag');
    if (typeof openCartDrawer === 'function') {
      setTimeout(openCartDrawer, 400);
    }
  }
}

// Descargar archivo SVG vectorial para máquina CNC láser
function downloadVectorLaserFile() {
  const svg = document.getElementById('virola-studio-svg');
  if (!svg) return;

  const clone = svg.cloneNode(true);
  clone.querySelectorAll('.virola-handle').forEach(h => h.remove());
  clone.querySelectorAll('.virola-snapping-guides-layer').forEach(g => g.remove());

  const serializer = new XMLSerializer();
  const svgBlob = new Blob([serializer.serializeToString(clone)], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `grabado_cnc_${studio.activeProduct}_${Date.now()}.svg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showNotificationToast('Vector SVG CNC generado y descargado', 'fa-file-arrow-down');
}

// Notificación Toast de diseño
function showNotificationToast(msg, icon = 'fa-check') {
  let toast = document.getElementById('studio-toast-notification');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'studio-toast-notification';
    toast.style.cssText = `
      position: fixed;
      bottom: 24px;
      right: 24px;
      z-index: 99999;
      background: #18181b;
      border: 1.5px solid rgba(255, 255, 255, 0.28);
      color: #f5f2ec;
      padding: 12px 20px;
      border-radius: 40px;
      box-shadow: 0 12px 36px rgba(0,0,0,0.6);
      font-size: 0.82rem;
      font-weight: 800;
      display: flex;
      align-items: center;
      gap: 10px;
      backdrop-filter: blur(8px);
      transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
      transform: translateY(60px);
      opacity: 0;
    `;
    document.body.appendChild(toast);
  }

  toast.innerHTML = `<i class="fas ${icon}" style="color: #ffffff; font-size: 1rem;"></i> <span>${escapeHtml(msg)}</span>`;
  toast.style.transform = 'translateY(0)';
  toast.style.opacity = '1';

  if (window._studioToastTimer) clearTimeout(window._studioToastTimer);
  window._studioToastTimer = setTimeout(() => {
    toast.style.transform = 'translateY(60px)';
    toast.style.opacity = '0';
  }, 2600);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}


// ==========================================================================
// 11. ACTUALIZACIÓN INTEGRAL DEL ESTUDIO (MEETING FIXES: CAJA FRONTAL BLANCO,
//     DESHACER/REHACER, NO SUPERPOSICIÓN, SIN CINCELADO Y PRECIOS DINÁMICOS)
// ==========================================================================
(function() {
  // 1. Inicializar pilas de historial Deshacer / Rehacer y caché de imágenes 360
  studio.historyStack = [];
  studio.redoStack = [];
  studio.circularLines = 'no';
  studio.snappingEnabled = false;
  studio._imgCache360 = {};

  function cloneItemsState(items) {
    return JSON.parse(JSON.stringify(items || []));
  }

  window.saveStudioHistoryState = function() {
    studio.historyStack.push({
      activeProduct: studio.activeProduct,
      items: cloneItemsState(studio.items),
      activeItemId: studio.activeItemId
    });
    if (studio.historyStack.length > 50) {
      studio.historyStack.shift();
    }
    studio.redoStack = [];
    updateHistoryButtonsUI();
  };

  window.undoStudioAction = function() {
    if (!studio.historyStack || studio.historyStack.length === 0) {
      showNotificationToast('No hay más acciones para deshacer', 'fa-rotate-left');
      return;
    }
    studio.redoStack.push({
      activeProduct: studio.activeProduct,
      items: cloneItemsState(studio.items),
      activeItemId: studio.activeItemId
    });
    const prevState = studio.historyStack.pop();
    if (prevState.activeProduct && prevState.activeProduct !== studio.activeProduct) {
      studio.activeProduct = prevState.activeProduct;
      if (typeof syncCurvatureControlsVisibility === 'function') syncCurvatureControlsVisibility();
      if (typeof renderModelsDropdown === 'function') renderModelsDropdown();
      if (typeof updateStageBadge === 'function') updateStageBadge();
    }
    studio.items = cloneItemsState(prevState.items);
    studio.activeItemId = prevState.activeItemId;

    renderVirolaCanvas();
    renderTextLayersUI();
    updateActiveItemFloatingBar();
    updatePriceDisplay();
    updateHistoryButtonsUI();
    if (studio.viewMode === '360') render360Canvas();
    showNotificationToast('Acción deshecha (Ctrl+Z)', 'fa-rotate-left');
  };

  window.redoStudioAction = function() {
    if (!studio.redoStack || studio.redoStack.length === 0) {
      showNotificationToast('No hay acciones para rehacer', 'fa-rotate-right');
      return;
    }
    studio.historyStack.push({
      activeProduct: studio.activeProduct,
      items: cloneItemsState(studio.items),
      activeItemId: studio.activeItemId
    });
    const nextState = studio.redoStack.pop();
    if (nextState.activeProduct && nextState.activeProduct !== studio.activeProduct) {
      studio.activeProduct = nextState.activeProduct;
      if (typeof syncCurvatureControlsVisibility === 'function') syncCurvatureControlsVisibility();
      if (typeof renderModelsDropdown === 'function') renderModelsDropdown();
      if (typeof updateStageBadge === 'function') updateStageBadge();
    }
    studio.items = cloneItemsState(nextState.items);
    studio.activeItemId = nextState.activeItemId;

    renderVirolaCanvas();
    renderTextLayersUI();
    updateActiveItemFloatingBar();
    updatePriceDisplay();
    updateHistoryButtonsUI();
    if (studio.viewMode === '360') render360Canvas();
    showNotificationToast('Acción rehecha (Ctrl+Y)', 'fa-rotate-right');
  };

  function updateHistoryButtonsUI() {
    const canUndo = studio.historyStack && studio.historyStack.length > 0;
    const canRedo = studio.redoStack && studio.redoStack.length > 0;
    document.querySelectorAll('#btn-studio-undo, .btn-studio-undo-quick').forEach(btn => {
      btn.disabled = !canUndo;
      btn.style.opacity = canUndo ? '1' : '0.4';
    });
    document.querySelectorAll('#btn-studio-redo, .btn-studio-redo-quick').forEach(btn => {
      btn.disabled = !canRedo;
      btn.style.opacity = canRedo ? '1' : '0.4';
    });
  }

  // Atajos de teclado globales: Ctrl+Z (Deshacer) y Ctrl+Y / Ctrl+Shift+Z (Rehacer) solo dentro del editor
  document.addEventListener('keydown', (e) => {
    if (studio.flowStep && studio.flowStep !== 'editor') return;
    const activeTag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
    if (activeTag === 'input' || activeTag === 'textarea' || activeTag === 'select') return;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) {
        window.redoStudioAction();
      } else {
        window.undoStudioAction();
      }
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      window.redoStudioAction();
    }
  });

  // 2. Sincronizar modelos reales del catálogo y precios configurados desde el Panel Admin
  window.syncStudioPricingFromAdmin = function() {
    PRODUCTS_CATALOG.mate.name = 'Mate';
    PRODUCTS_CATALOG.termo.name = 'Termo';
    PRODUCTS_CATALOG.caja.name = 'Caja de presentación';
    PRODUCTS_CATALOG.caja.surfaceName = 'Frente de Caja de Presentación Vertical (Grabado Blanco)';

    // Primero sincronizar Mates y Termos en vivo desde el catálogo de la tienda
    if (typeof window.syncCatalogModelsIntoStudio === 'function') {
      window.syncCatalogModelsIntoStudio();
    }

    if (typeof getCustomizationPricingConfig === 'function') {
      const cfg = getCustomizationPricingConfig();
      if (cfg) {
        studio.retailEngravingFee = Math.max(0, Number(cfg.retailEngravingFee) || 0);

        const cfgCajaPrice = Number((cfg.baseProducts && cfg.baseProducts.caja && cfg.baseProducts.caja.price) || cfg.cajaPrice || 0);
        if (cfgCajaPrice > 0 && PRODUCTS_CATALOG.caja.models[0]) {
          PRODUCTS_CATALOG.caja.models[0].price = cfgCajaPrice;
          PRODUCTS_CATALOG.caja.models[0].name = 'Caja de Presentación Personalizable';
        }

        const cfgMatePrice = Number((cfg.baseProducts && cfg.baseProducts.mate && cfg.baseProducts.mate.price) || cfg.matePrice || 0);
        if (cfgMatePrice > 0 && PRODUCTS_CATALOG.mate.models[0] && !PRODUCTS_CATALOG.mate.models[0].fromCatalog) {
          PRODUCTS_CATALOG.mate.models[0].price = cfgMatePrice;
        }

        const cfgTermoPrice = Number((cfg.baseProducts && cfg.baseProducts.termo && cfg.baseProducts.termo.price) || cfg.termoPrice || 0);
        if (cfgTermoPrice > 0 && PRODUCTS_CATALOG.termo.models[0] && !PRODUCTS_CATALOG.termo.models[0].fromCatalog) {
          PRODUCTS_CATALOG.termo.models[0].price = cfgTermoPrice;
        }
      }
    }

    const cajaPriceEl = document.getElementById('card-price-caja');
    if (cajaPriceEl && PRODUCTS_CATALOG.caja.models[0]) {
      cajaPriceEl.textContent = `$ ${PRODUCTS_CATALOG.caja.models[0].price.toLocaleString('es-AR')}`;
    }
    if (typeof updatePriceDisplay === 'function') {
      updatePriceDisplay();
    }
  };

  // 3. Algoritmo anti-superposición para íconos, escudos y textos
  window.findNonOverlappingPosition = function(itemType = 'icon', preferredPos = null) {
    const { cx, cy, rRing } = STUDIO_CONFIG;
    const minDistance = 54;

    function isOccupied(tx, ty) {
      return studio.items.some(existing => {
        const ex = existing.x !== undefined ? existing.x : cx;
        const ey = existing.y !== undefined ? existing.y : cy;
        return Math.hypot(tx - ex, ty - ey) < minDistance;
      });
    }

    // Caso 1: Caja de presentación VERTICAL (x entre 145..355, y entre 105..395)
    if (studio.activeProduct === 'caja') {
      const boxSlots = itemType === 'text'
        ? [
            { x: 250, y: 155, angle: 270 },
            { x: 250, y: 245, angle: 0 },
            { x: 250, y: 335, angle: 90 },
            { x: 250, y: 115, angle: 270 },
            { x: 250, y: 380, angle: 90 }
          ]
        : [
            { x: 250, y: 255, angle: 90 },
            { x: 250, y: 185, angle: 270 },
            { x: 250, y: 325, angle: 90 },
            { x: 190, y: 220, angle: 180 },
            { x: 310, y: 220, angle: 0 },
            { x: 190, y: 300, angle: 135 },
            { x: 310, y: 300, angle: 45 },
            { x: 250, y: 125, angle: 270 },
            { x: 250, y: 380, angle: 90 }
          ];

      for (const slot of boxSlots) {
        if (!isOccupied(slot.x, slot.y)) {
          return { x: slot.x, y: slot.y, angle: slot.angle, radius: rRing };
        }
      }
      const n = studio.items.length;
      const col = n % 3;
      const row = Math.floor(n / 3) % 4;
      return {
        x: 175 + col * 75,
        y: 130 + row * 72,
        angle: 90,
        radius: rRing
      };
    }

    // Caso 2: Termo cilíndrico (Cuerpo vertical o vista 360° horizontal)
    if (studio.activeProduct === 'termo') {
      if (studio.termo360Active) {
        const termo360Slots = [
          { x: 250, y: 250, angle: 0 },
          { x: 170, y: 250, angle: 0 },
          { x: 330, y: 250, angle: 0 },
          { x: 95, y: 250, angle: 0 },
          { x: 405, y: 250, angle: 0 },
          { x: 250, y: 170, angle: 0 },
          { x: 250, y: 330, angle: 0 },
          { x: 170, y: 170, angle: 0 },
          { x: 330, y: 170, angle: 0 }
        ];
        for (const slot of termo360Slots) {
          if (!isOccupied(slot.x, slot.y)) {
            return { x: slot.x, y: slot.y, angle: slot.angle, radius: rRing };
          }
        }
      }
      const termoSlots = [
        { x: 250, y: 180, angle: 270 },
        { x: 250, y: 260, angle: 90 },
        { x: 250, y: 340, angle: 90 },
        { x: 190, y: 220, angle: 180 },
        { x: 310, y: 220, angle: 0 },
        { x: 190, y: 300, angle: 135 },
        { x: 310, y: 300, angle: 45 },
        { x: 250, y: 125, angle: 270 }
      ];
      for (const slot of termoSlots) {
        if (!isOccupied(slot.x, slot.y)) {
          return { x: slot.x, y: slot.y, angle: slot.angle, radius: rRing };
        }
      }
    }

    // Caso 3: Mate (Anillo de virola circular rRing = 197)
    const candidateAngles = itemType === 'text'
      ? (preferredPos === 'bottom' ? [90, 270, 180, 0, 135, 45, 225, 315] : [270, 90, 180, 0, 315, 225, 45, 135])
      : [90, 180, 0, 270, 135, 45, 225, 315, 112, 68, 158, 22, 202, 338, 248, 292];

    for (const ang of candidateAngles) {
      const rad = (ang * Math.PI) / 180;
      const tx = cx + rRing * Math.cos(rad);
      const ty = cy + rRing * Math.sin(rad);
      if (!isOccupied(tx, ty)) {
        return {
          x: parseFloat(tx.toFixed(2)),
          y: parseFloat(ty.toFixed(2)),
          angle: ang,
          radius: rRing
        };
      }
    }

    // Si todos los ángulos principales están ocupados, buscar el siguiente hueco angular libre
    for (let step = 0; step < 360; step += 18) {
      const ang = (90 + step) % 360;
      const rad = (ang * Math.PI) / 180;
      const tx = cx + rRing * Math.cos(rad);
      const ty = cy + rRing * Math.sin(rad);
      if (!isOccupied(tx, ty)) {
        return {
          x: parseFloat(tx.toFixed(2)),
          y: parseFloat(ty.toFixed(2)),
          angle: ang,
          radius: rRing
        };
      }
    }

    const fallbackAngle = (studio.items.length * 35) % 360;
    const fallbackRad = (fallbackAngle * Math.PI) / 180;
    return {
      x: parseFloat((cx + rRing * Math.cos(fallbackRad)).toFixed(2)),
      y: parseFloat((cy + rRing * Math.sin(fallbackRad)).toFixed(2)),
      angle: fallbackAngle,
      radius: rRing
    };
  };

  // 4. Sobrescribir switchActiveProduct: visualización estándar 2D única para todos los productos (sin vista 360°)
  window.switchActiveProduct = function(prodKey) {
    if (!PRODUCTS_CATALOG[prodKey]) return;
    studio.activeProduct = prodKey;
    const prodDef = PRODUCTS_CATALOG[prodKey];
    studio.selectedMateId = prodDef.defaultModel;
    studio.viewMode = '2d';

    renderProductSelectorCardsUI();

    document.querySelectorAll('[data-prod-btn]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-prod-btn') === prodKey);
    });

    renderModelsDropdown();
    updateStageBadge();
    updatePriceDisplay();

    autoCenterAndBalanceVirola();
    renderVirolaCanvas();
    renderRibbonTemplatesForActiveProduct();

    showNotificationToast(`Personalizando: ${prodDef.name}`, 'fa-cube');
  };

  // Eliminar opción 360°: mantener siempre visualización estándar 2D
  const _origSetStudioViewMode = window.setStudioViewMode;
  window.setStudioViewMode = function() {
    return _origSetStudioViewMode('2d');
  };

  // 5. Sobrescribir agregado, duplicado y eliminación con Historial y No-Superposición
  window.addNewTextBlock = function(initialText = '', preferredPos = null) {
    saveStudioHistoryState();
    const textItems = studio.items.filter(i => i.type === 'text');
    const count = textItems.length + 1;
    const defaultText = initialText || (count === 1 ? 'MATES RÍO' : (count === 2 ? 'TRADICIÓN & PASIÓN' : `TEXTO ${count}`));

    let pos = preferredPos || (studio.activeProduct === 'mate' ? (count === 1 ? 'top' : (count === 2 ? 'bottom' : 'straight')) : 'straight');

    const placement = findNonOverlappingPosition('text', pos);

    const newItem = {
      id: 'text_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      type: 'text',
      text: defaultText,
      font: studio.selectedFont || 'Cinzel',
      fontSize: 22,
      arcPosition: pos,
      angle: placement.angle,
      radius: placement.radius,
      rotation: 0,
      scale: 1.0,
      x: placement.x,
      y: placement.y
    };

    studio.items.push(newItem);
    studio.activeItemId = newItem.id;

    renderVirolaCanvas();
    renderTextLayersUI();
    updateActiveTextControls(newItem);
    updatePriceDisplay();
    if (studio.viewMode === '360') render360Canvas();
    showNotificationToast(`Texto "${newItem.text}" agregado`, 'fa-font');
  };

  window.addVectorToVirola = function(itemId, catKey) {
    let itemDef = null;
    if (catKey && VECTOR_CATEGORIES[catKey]) {
      itemDef = VECTOR_CATEGORIES[catKey].items.find(i => i.id === itemId);
    }
    if (!itemDef) {
      for (const k of Object.keys(VECTOR_CATEGORIES)) {
        const found = VECTOR_CATEGORIES[k].items.find(i => i.id === itemId);
        if (found) {
          itemDef = found;
          break;
        }
      }
    }
    if (!itemDef) return;

    if (itemDef.isTemplate) {
      applyVirolaPresetTemplate(itemDef.templateId || itemDef.id);
      return;
    }

    saveStudioHistoryState();
    const placement = findNonOverlappingPosition('icon');

    const newItem = {
      id: 'icon_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      type: 'icon',
      graphicId: itemDef.id,
      name: itemDef.name,
      file: itemDef.file,
      angle: placement.angle,
      radius: placement.radius,
      rotation: 0,
      scale: 1.0,
      x: placement.x,
      y: placement.y
    };

    studio.items.push(newItem);
    studio.activeItemId = newItem.id;

    renderVirolaCanvas();
    updateActiveItemFloatingBar();
    updatePriceDisplay();
    if (studio.viewMode === '360') render360Canvas();
    showNotificationToast(`Diseño "${itemDef.name}" ubicado sin superposición`, 'fa-shield-halved');
  };

  window.duplicateActiveItem = function() {
    if (!studio.activeItemId) return;
    const item = studio.items.find(i => i.id === studio.activeItemId);
    if (!item) return;

    saveStudioHistoryState();
    const placement = findNonOverlappingPosition(item.type, item.arcPosition);

    const newItem = {
      ...item,
      id: (item.type === 'text' ? 'text_' : 'icon_') + Date.now() + '_' + Math.floor(Math.random() * 1000),
      angle: placement.angle,
      radius: placement.radius,
      x: placement.x,
      y: placement.y
    };
    studio.items.push(newItem);
    studio.activeItemId = newItem.id;

    renderVirolaCanvas();
    if (newItem.type === 'text') renderTextLayersUI();
    updateActiveItemFloatingBar();
    updatePriceDisplay();
    if (studio.viewMode === '360') render360Canvas();
    showNotificationToast('Elemento duplicado en posición libre', 'fa-clone');
  };

  const _origDeleteVirolaItem = window.deleteVirolaItem;
  window.deleteVirolaItem = function(itemId, e) {
    saveStudioHistoryState();
    return _origDeleteVirolaItem(itemId, e);
  };

  const _origResetVirolaStudio = window.resetVirolaStudio;
  window.resetVirolaStudio = function() {
    if (studio.items.length > 0) saveStudioHistoryState();
    return _origResetVirolaStudio();
  };

  const _origStartFreeItemDrag = window.startFreeItemDrag;
  window.startFreeItemDrag = function(itemId, e) {
    saveStudioHistoryState();
    return _origStartFreeItemDrag(itemId, e);
  };

  const _origStartHandleTransform = window.startHandleTransform;
  window.startHandleTransform = function(e, type, itemId) {
    saveStudioHistoryState();
    return _origStartHandleTransform(e, type, itemId);
  };

  // 6. Subida y arrastre de imagen personalizada: eliminación de bordes blancos, auto-vectorización monocrómica y colocación directa
  function handleRibbonDesignDragStart(e, itemId, catKey) {
    if (!e || !e.dataTransfer) return;
    try {
      e.dataTransfer.setData('application/json', JSON.stringify({ type: 'icon', itemId, catKey }));
      e.dataTransfer.setData('text/plain', itemId);
      e.dataTransfer.effectAllowed = 'copy';
    } catch (err) {}
  }
  window.handleRibbonDesignDragStart = handleRibbonDesignDragStart;

  function processAndAddCustomImageFile(file, dropCoords = null) {
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      const rawDataUrl = loadEvent.target.result;
      const img = new Image();
      img.onload = () => {
        let processedBlackDataUrl = rawDataUrl;
        let processedWhiteDataUrl = rawDataUrl;

        if (file.type !== 'image/svg+xml') {
          const cvs = document.createElement('canvas');
          const ctx = cvs.getContext('2d');
          const maxDim = 600;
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
          const totalPixels = w * h;

          // 1. Detección Inteligente y Remoción de Fondo Contiguo (Flood-Fill BFS desde Bordes)
          const isBg = new Uint8Array(totalPixels);
          const queue = new Int32Array(totalPixels);
          let qHead = 0, qTail = 0;

          // Muestreo perimetral para identificar color base del fondo
          let bgR = 255, bgG = 255, bgB = 255;
          let sampleCount = 0, rSum = 0, gSum = 0, bSum = 0;
          const cornerIndices = [0, (w - 1) * 4, ((h - 1) * w) * 4, ((h - 1) * w + w - 1) * 4];
          cornerIndices.forEach(idx => {
            if (d[idx + 3] > 30) {
              rSum += d[idx]; gSum += d[idx + 1]; bSum += d[idx + 2];
              sampleCount++;
            }
          });
          if (sampleCount > 0) {
            bgR = Math.round(rSum / sampleCount);
            bgG = Math.round(gSum / sampleCount);
            bgB = Math.round(bSum / sampleCount);
          }

          // Encolar todos los píxeles perimetrales exteriores que sean fondo (transparentes, claros o similares al color de esquina)
          function isBgSeed(px, py) {
            const idx = (py * w + px) * 4;
            const a = d[idx + 3];
            if (a < 50) return true;
            const r = d[idx], g = d[idx + 1], b = d[idx + 2];
            const lum = 0.299 * r + 0.587 * g + 0.114 * b;
            const dist = Math.hypot(r - bgR, g - bgG, b - bgB);
            return lum > 195 || dist < 55;
          }

          for (let x = 0; x < w; x++) {
            if (isBgSeed(x, 0)) { const p = x; isBg[p] = 1; queue[qTail++] = p; }
            if (isBgSeed(x, h - 1)) { const p = (h - 1) * w + x; isBg[p] = 1; queue[qTail++] = p; }
          }
          for (let y = 1; y < h - 1; y++) {
            if (isBgSeed(0, y)) { const p = y * w; isBg[p] = 1; queue[qTail++] = p; }
            if (isBgSeed(w - 1, y)) { const p = y * w + (w - 1); isBg[p] = 1; queue[qTail++] = p; }
          }

          // Propagar flood-fill desde los bordes para eliminar el fondo exterior sin tocar el contenido interior
          while (qHead < qTail) {
            const curr = queue[qHead++];
            const cx = curr % w;
            const cy = Math.floor(curr / w);

            const neighbors = [
              cx > 0 ? curr - 1 : -1,
              cx < w - 1 ? curr + 1 : -1,
              cy > 0 ? curr - w : -1,
              cy < h - 1 ? curr + w : -1
            ];

            for (let k = 0; k < 4; k++) {
              const nIdx = neighbors[k];
              if (nIdx !== -1 && isBg[nIdx] === 0) {
                const p4 = nIdx * 4;
                const na = d[p4 + 3];
                if (na < 50) {
                  isBg[nIdx] = 1;
                  queue[qTail++] = nIdx;
                } else {
                  const nr = d[p4], ng = d[p4 + 1], nb = d[p4 + 2];
                  const nLum = 0.299 * nr + 0.587 * ng + 0.114 * nb;
                  const nDist = Math.hypot(nr - bgR, ng - bgG, nb - bgB);
                  // Soportar tanto fondos claros como fondos oscuros uniformes contiguos al borde
                  if (nLum > 205 || nDist < 42) {
                    isBg[nIdx] = 1;
                    queue[qTail++] = nIdx;
                  }
                }
              }
            }
          }

          // 2. Vectorización y Grabado Láser CNC de Alta Definición
          const lumArray = new Float32Array(totalPixels);
          let minLum = 255, maxLum = 0;

          for (let i = 0; i < totalPixels; i++) {
            if (isBg[i]) continue;
            const p4 = i * 4;
            const r = d[p4], g = d[p4 + 1], b = d[p4 + 2];
            const l = 0.299 * r + 0.587 * g + 0.114 * b;
            lumArray[i] = l;
            if (l < minLum) minLum = l;
            if (l > maxLum) maxLum = l;
          }

          const lumRange = Math.max(1, maxLum - minLum);

          // Crear lienzos separados para Negro (Mate/Termo) y Blanco (Caja)
          const blackImgData = ctx.createImageData(w, h);
          const bd = blackImgData.data;
          const whiteImgData = ctx.createImageData(w, h);
          const wd = whiteImgData.data;

          // Detección de bordes Sobel para reforzar nitidez de rasgos, siluetas y tipografías
          for (let py = 0; py < h; py++) {
            for (let px = 0; px < w; px++) {
              const i = py * w + px;
              const p4 = i * 4;

              // Si es fondo exterior o margen de 2px, dejar transparente
              if (isBg[i] || px < 2 || px >= w - 2 || py < 2 || py >= h - 2) {
                bd[p4 + 3] = 0;
                wd[p4 + 3] = 0;
                continue;
              }

              // Normalizar luminancia dentro del rango del motivo
              const rawLum = lumArray[i];
              const normLum = ((rawLum - minLum) / lumRange) * 255;

              // Sobel 3x3 local para preservar nitidez de líneas finas
              let gx = 0, gy = 0;
              if (px > 0 && px < w - 1 && py > 0 && py < h - 1) {
                const l_left = lumArray[i - 1];
                const l_right = lumArray[i + 1];
                const l_top = lumArray[i - w];
                const l_bottom = lumArray[i + w];
                gx = l_right - l_left;
                gy = l_bottom - l_top;
              }
              const edgeMag = Math.hypot(gx, gy);

              // Quemado láser de grabado: contraste profundo con realce de bordes
              let burnIntensity;
              if (normLum < 128 || edgeMag > 28) {
                burnIntensity = Math.min(255, Math.round(255 * (1 - (normLum / 180)) + (edgeMag * 1.2)));
              } else {
                burnIntensity = Math.round(Math.max(0, (200 - normLum) * 0.7));
              }

              if (burnIntensity > 25) {
                const finalAlpha = Math.min(255, Math.max(80, burnIntensity));
                // Grabado Láser Negro Sólido CNC (Mate y Termo)
                bd[p4] = 17;
                bd[p4 + 1] = 17;
                bd[p4 + 2] = 17;
                bd[p4 + 3] = finalAlpha;

                // Pirograbado Blanco Puro CNC (Caja de Madera/Negra)
                wd[p4] = 255;
                wd[p4 + 1] = 255;
                wd[p4 + 2] = 255;
                wd[p4 + 3] = finalAlpha;
              } else {
                bd[p4 + 3] = 0;
                wd[p4 + 3] = 0;
              }
            }
          }

          ctx.putImageData(blackImgData, 0, 0);
          processedBlackDataUrl = cvs.toDataURL('image/png');

          ctx.putImageData(whiteImgData, 0, 0);
          processedWhiteDataUrl = cvs.toDataURL('image/png');
        }

        saveStudioHistoryState();
        const isBox = studio.activeProduct === 'caja';
        const { cx, cy, rRing } = STUDIO_CONFIG;

        let itemAngle = 0;
        let itemRadius = rRing;
        let itemX = 250;
        let itemY = 265;

        if (dropCoords && typeof dropCoords.x === 'number' && typeof dropCoords.y === 'number') {
          if (studio.activeProduct === 'mate') {
            const dx = dropCoords.x - cx;
            const dy = dropCoords.y - cy;
            let deg = (Math.atan2(dy, dx) * 180 / Math.PI);
            deg = (deg + 360) % 360;
            itemAngle = deg;
            itemRadius = Math.max(140, Math.min(240, Math.hypot(dx, dy)));
            const rad = (itemAngle * Math.PI) / 180;
            itemX = cx + itemRadius * Math.cos(rad);
            itemY = cy + itemRadius * Math.sin(rad);
          } else {
            itemX = Math.max(60, Math.min(440, dropCoords.x));
            itemY = Math.max(60, Math.min(440, dropCoords.y));
            itemAngle = 0;
            itemRadius = 0;
          }
        } else {
          const placement = findNonOverlappingPosition('icon');
          itemAngle = studio.activeProduct === 'termo' ? 0 : placement.angle;
          itemRadius = placement.radius;
          itemX = placement.x !== undefined ? placement.x : 250;
          itemY = placement.y !== undefined ? placement.y : 265;
        }

        const newItem = {
          id: 'custom_img_' + Date.now(),
          type: 'icon',
          graphicId: 'custom_upload',
          name: (file.name || 'Logo personalizado').substring(0, 20),
          file: isBox ? processedWhiteDataUrl : processedBlackDataUrl,
          fileBlack: processedBlackDataUrl,
          fileWhite: processedWhiteDataUrl,
          angle: itemAngle,
          radius: itemRadius,
          rotation: 0,
          scale: 1.15,
          x: itemX,
          y: itemY
        };

        studio.items.push(newItem);
        studio.activeItemId = newItem.id;

        renderVirolaCanvas();
        updateActiveItemFloatingBar();
        updatePriceDisplay();
        if (studio.viewMode === '360') render360Canvas();
        showNotificationToast(
          isBox
            ? 'Imagen colocada y vectorizada en blanco para Caja'
            : '¡Imagen colocada y vectorizada lista para grabar!',
          'fa-circle-check'
        );
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  }
  window.processAndAddCustomImageFile = processAndAddCustomImageFile;

  window.handleCustomImageUpload = function(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    processAndAddCustomImageFile(file, null);
    if (e.target) e.target.value = '';
  };

  function addVectorToVirolaAtCoords(itemId, catKey, dropCoords) {
    let itemDef = null;
    if (catKey && VECTOR_CATEGORIES[catKey]) {
      itemDef = VECTOR_CATEGORIES[catKey].items.find(i => i.id === itemId);
    }
    if (!itemDef) {
      for (const k of Object.keys(VECTOR_CATEGORIES)) {
        const found = VECTOR_CATEGORIES[k].items.find(i => i.id === itemId);
        if (found) {
          itemDef = found;
          break;
        }
      }
    }
    if (!itemDef) return;

    if (itemDef.isTemplate) {
      applyVirolaPresetTemplate(itemDef.templateId || itemDef.id);
      return;
    }

    saveStudioHistoryState();
    const { cx, cy, rRing } = STUDIO_CONFIG;

    let itemAngle = 0;
    let itemRadius = rRing;
    let itemX = 250;
    let itemY = 250;

    if (dropCoords && typeof dropCoords.x === 'number' && typeof dropCoords.y === 'number') {
      if (studio.activeProduct === 'mate') {
        const dx = dropCoords.x - cx;
        const dy = dropCoords.y - cy;
        let deg = (Math.atan2(dy, dx) * 180 / Math.PI);
        deg = (deg + 360) % 360;
        itemAngle = deg;
        itemRadius = Math.max(140, Math.min(240, Math.hypot(dx, dy)));
        const rad = (itemAngle * Math.PI) / 180;
        itemX = cx + itemRadius * Math.cos(rad);
        itemY = cy + itemRadius * Math.sin(rad);
      } else {
        itemX = Math.max(60, Math.min(440, dropCoords.x));
        itemY = Math.max(60, Math.min(440, dropCoords.y));
        itemAngle = 0;
        itemRadius = 0;
      }
    } else {
      const placement = findNonOverlappingPosition('icon');
      itemAngle = placement.angle;
      itemRadius = placement.radius;
      itemX = placement.x;
      itemY = placement.y;
    }

    const newItem = {
      id: 'icon_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      type: 'icon',
      graphicId: itemDef.id,
      name: itemDef.name,
      file: itemDef.file,
      fileBlack: itemDef.fileBlack || itemDef.file,
      fileWhite: itemDef.fileWhite || itemDef.file,
      angle: itemAngle,
      radius: itemRadius,
      rotation: 0,
      scale: 1.0,
      x: itemX,
      y: itemY
    };

    studio.items.push(newItem);
    studio.activeItemId = newItem.id;

    renderVirolaCanvas();
    updateActiveItemFloatingBar();
    updatePriceDisplay();
    if (studio.viewMode === '360') render360Canvas();
    showNotificationToast(`Diseño "${newItem.name}" colocado en la superficie`, 'fa-palette');
  }
  window.addVectorToVirolaAtCoords = addVectorToVirolaAtCoords;

  function initCanvasDragDrop() {
    const canvasWrap = document.getElementById('studio-canvas-wrap');
    const overlay = document.getElementById('studio-canvas-drop-overlay');
    if (!canvasWrap) return;

    let dragCounter = 0;

    function showOverlay(msg) {
      if (overlay) {
        overlay.style.display = 'flex';
        const textEl = overlay.querySelector('h3');
        if (textEl && msg) textEl.textContent = msg;
      }
    }

    function hideOverlay() {
      if (overlay) overlay.style.display = 'none';
    }

    // Prevenir apertura automática del archivo de imagen en el navegador al arrastrar
    window.addEventListener('dragover', (e) => {
      if (e.target && e.target.closest && (e.target.closest('.customizer-stage') || e.target.closest('#studio-canvas-wrap') || e.target.closest('.studio-stage-panel'))) {
        e.preventDefault();
      }
    }, false);

    window.addEventListener('drop', (e) => {
      if (e.target && e.target.closest && (e.target.closest('.customizer-stage') || e.target.closest('#studio-canvas-wrap') || e.target.closest('.studio-stage-panel'))) {
        e.preventDefault();
      }
    }, false);

    canvasWrap.addEventListener('dragenter', (e) => {
      e.preventDefault();
      dragCounter++;
      const isFile = e.dataTransfer && e.dataTransfer.types && Array.from(e.dataTransfer.types).includes('Files');
      showOverlay(isFile ? 'Soltá tu imagen aquí para colocarla en el producto' : 'Soltá el diseño para colocarlo aquí');
    });

    canvasWrap.addEventListener('dragover', (e) => {
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    });

    canvasWrap.addEventListener('dragleave', (e) => {
      dragCounter--;
      if (dragCounter <= 0) {
        dragCounter = 0;
        hideOverlay();
      }
    });

    canvasWrap.addEventListener('drop', (e) => {
      e.preventDefault();
      dragCounter = 0;
      hideOverlay();

      const coords = getPointerCoords(e);

      // 1. Archivo arrastrado desde la PC / Explorador
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        const file = e.dataTransfer.files[0];
        if (file.type.startsWith('image/') || /\.(png|jpe?g|svg|webp|bmp)$/i.test(file.name)) {
          processAndAddCustomImageFile(file, coords);
          return;
        }
      }

      // 2. Ícono interno arrastrado desde el Ribbon o Modal
      try {
        const rawData = e.dataTransfer.getData('application/json');
        if (rawData) {
          const payload = JSON.parse(rawData);
          if (payload && payload.type === 'icon' && payload.itemId) {
            addVectorToVirolaAtCoords(payload.itemId, payload.catKey, coords);
            return;
          }
        }
        const plainId = e.dataTransfer.getData('text/plain');
        if (plainId) {
          addVectorToVirolaAtCoords(plainId, null, coords);
          return;
        }
      } catch (err) {}
    });

    // Dropzone del Ribbon (pestaña Subir)
    const ribbonDropzone = document.getElementById('ribbon-custom-dropzone');
    if (ribbonDropzone) {
      ribbonDropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        ribbonDropzone.classList.add('dropzone-hover');
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
      });
      ribbonDropzone.addEventListener('dragleave', () => {
        ribbonDropzone.classList.remove('dropzone-hover');
      });
      ribbonDropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        ribbonDropzone.classList.remove('dropzone-hover');
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          const file = e.dataTransfer.files[0];
          if (file.type.startsWith('image/') || /\.(png|jpe?g|svg|webp|bmp)$/i.test(file.name)) {
            processAndAddCustomImageFile(file, null);
          }
        }
      });
    }
  }
  window.initCanvasDragDrop = initCanvasDragDrop;

  function syncTermo360ButtonVisibility() {
    const btn360 = document.getElementById('btn-termo-360-toggle');
    if (btn360) {
      if (studio.activeProduct === 'termo') {
        btn360.style.setProperty('display', 'inline-flex', 'important');
      } else {
        btn360.style.setProperty('display', 'none', 'important');
        studio.termo360Active = false;
        const txt = document.getElementById('termo-360-btn-text');
        if (txt) txt.textContent = '360°';
        btn360.classList.remove('active');
      }
    }
  }
  window.syncTermo360ButtonVisibility = syncTermo360ButtonVisibility;

  function syncCurvatureControlsVisibility() {
    document.body.setAttribute('data-active-product', studio.activeProduct || 'mate');
    syncTermo360ButtonVisibility();
    const curveBtn = document.querySelector('.active-text-curve-btn');
    const curveGroup = curveBtn ? curveBtn.closest('.ribbon-group') : null;
    if (curveGroup) {
      curveGroup.style.display = '';
    }
    const virolaLinesGroup = document.getElementById('virola-lines-ribbon-group');
    if (virolaLinesGroup) {
      virolaLinesGroup.style.display = studio.activeProduct === 'mate' ? '' : 'none';
    }
  }
  window.syncCurvatureControlsVisibility = syncCurvatureControlsVisibility;

  // Sincronización automática al cambiar de producto (Mate / Termo en negro, Caja vertical en blanco; coordenadas centradas)
  const _origSwitchActiveProduct = window.switchActiveProduct;
  window.switchActiveProduct = function(prodType) {
    const prevProduct = studio.activeProduct;
    _origSwitchActiveProduct(prodType);
    syncCurvatureControlsVisibility();
    renderRibbonTemplatesForActiveProduct();

    const svg = document.getElementById('virola-studio-svg');
    if (svg) svg.setAttribute('data-product', studio.activeProduct);

    const textItems = studio.items.filter(i => i.type === 'text');
    const iconItems = studio.items.filter(i => i.type === 'icon');

    // Actualizar automáticamente el archivo de imágenes cargadas según el color de grabado del producto
    iconItems.forEach(item => {
      if (studio.activeProduct === 'caja') {
        if (item.fileWhite) item.file = item.fileWhite;
      } else {
        if (item.fileBlack) item.file = item.fileBlack;
      }
    });

    // Ajustar coordenadas al pasar entre virola circular (mate) y superficies frontales (termo / caja vertical)
    if (studio.activeProduct === 'termo') {
      textItems.forEach((t, idx) => {
        if (prevProduct === 'mate' || t.x === undefined || t.x < 185 || t.x > 315 || t.y < 95 || t.y > 415) {
          t.x = 250;
          t.y = 175 + idx * 42;
        }
        t.angle = 0;
        t.rotation = 0;
      });
      iconItems.forEach((ic, idx) => {
        if (prevProduct === 'mate' || ic.x === undefined || ic.x < 185 || ic.x > 315 || ic.y < 95 || ic.y > 415) {
          ic.x = 250;
          ic.y = 285 + idx * 58;
        }
        ic.angle = 0;
      });
    } else if (studio.activeProduct === 'caja') {
      textItems.forEach((t, idx) => {
        if (prevProduct === 'mate' || t.x === undefined || t.x < 145 || t.x > 355 || t.y < 90 || t.y > 410) {
          t.x = 250;
          t.y = 165 + idx * 45;
        }
        t.rotation = 0;
      });
      iconItems.forEach((ic, idx) => {
        if (prevProduct === 'mate' || ic.x === undefined || ic.x < 145 || ic.x > 355 || ic.y < 90 || ic.y > 410) {
          ic.x = 250;
          ic.y = 275 + idx * 58;
        }
      });
    } else if (studio.activeProduct === 'mate' && prevProduct !== 'mate') {
      const { cx, cy, rRing } = STUDIO_CONFIG;
      textItems.forEach((t, idx) => {
        const ang = idx % 2 === 0 ? 270 : 90;
        const rad = (ang * Math.PI) / 180;
        t.angle = ang;
        t.radius = rRing;
        t.arcPosition = idx % 2 === 0 ? 'top' : 'bottom';
        t.x = cx + rRing * Math.cos(rad);
        t.y = cy + rRing * Math.sin(rad);
      });
      iconItems.forEach((ic, idx) => {
        const ang = idx === 0 ? 90 : (idx * 90) % 360;
        const rad = (ang * Math.PI) / 180;
        ic.angle = ang;
        ic.radius = rRing;
        ic.x = cx + rRing * Math.cos(rad);
        ic.y = cy + rRing * Math.sin(rad);
      });
    }

    renderVirolaCanvas();
    updateEditorContextBar();
    if (studio.flowStep === 'editor' && studio.editorSection === 'templates') {
      studio.selectedTemplateCategory = null;
      studio.templateSubView = 'categories';
      const catSearchInput = document.getElementById('tpl-cat-search-input');
      if (catSearchInput) catSearchInput.value = '';
      switchEditorSection('templates', { skipScroll: true });
    }
  };

  // Helper para renderizar controles interactivos (escalar, rotar, eliminar) en Termo y Caja 2D
  function build2DItemHandlesHtml(item, halfW, halfH, isWhiteTheme) {
    if (!item || item.id !== studio.activeItemId) return '';
    const strokeCol = isWhiteTheme ? '#ffffff' : '#111111';
    const scaleX = halfW + 10;
    const scaleY = halfH + 10;
    const rotX = -halfW - 10;
    const rotY = -halfH - 10;
    const delX = halfW + 10;
    const delY = -halfH - 10;

    return `
      <rect x="${(-halfW - 6).toFixed(2)}" y="${(-halfH - 6).toFixed(2)}"
            width="${(halfW * 2 + 12).toFixed(2)}" height="${(halfH * 2 + 12).toFixed(2)}"
            fill="none" stroke="${strokeCol}" stroke-width="1.8" stroke-dasharray="4,4"
            rx="6" ry="6" opacity="0.9" pointer-events="none" />
      ${createSvgHandle('delete', delX, delY, item.id)}
      ${createSvgHandle('rotate', rotX, rotY, item.id)}
      ${createSvgHandle('scale', scaleX, scaleY, item.id)}
    `;
  }

  function buildBoxHandlesHtml(item, halfW, halfH) {
    if (!item || item.id !== studio.activeItemId) return '';
    const x = item.x !== undefined ? item.x : STUDIO_CONFIG.cx;
    const y = item.y !== undefined ? item.y : 250;
    const rot = item.rotation || 0;
    return `
      <g class="virola-active-handle-group" data-item-id="${item.id}" transform="translate(${x.toFixed(2)}, ${y.toFixed(2)}) rotate(${rot})">
        ${build2DItemHandlesHtml(item, halfW, halfH, true)}
      </g>
    `;
  }

  function buildTermoHandlesHtml(item, halfW, halfH) {
    if (!item || item.id !== studio.activeItemId) return '';
    const x = item.x !== undefined ? item.x : STUDIO_CONFIG.cx;
    const y = item.y !== undefined ? item.y : 250;
    const rot = item.rotation || 0;
    return `
      <g class="virola-active-handle-group" data-item-id="${item.id}" transform="translate(${x.toFixed(2)}, ${y.toFixed(2)}) rotate(${rot})">
        ${build2DItemHandlesHtml(item, halfW, halfH, false)}
      </g>
    `;
  }

  // Helper para renderizar texto plano o con curvatura en Termo (2D y 360°) y Caja (2D)
  function buildPlanarTextSvg(t, options = {}) {
    const isWhite = options.isWhite || false;
    const textColor = isWhite ? '#ffffff' : '#111111';
    const isActive = t.id === studio.activeItemId;
    const fSize = Math.round((t.fontSize || 22) * (t.scale || 1));
    const rot = t.rotation || 0;
    const x = t.x;
    const y = t.y;
    const textStr = t.text || '';
    const textLen = textStr.length;
    const isCurved = t.arcPosition === 'top' || t.arcPosition === 'bottom';
    const isBottom = t.arcPosition === 'bottom';
    const pathId = `planar-arc-${t.id}-${options.suffix || '2d'}`;

    let innerHtml = '';
    let defPathHtml = '';
    let approxHalfW = Math.max(36, textLen * fSize * 0.34);
    let approxHalfH = Math.max(14, fSize * 0.65);

    if (isCurved) {
      const hw = Math.max(40, textLen * fSize * 0.35 + 20);
      const R = Math.max(hw * 1.35, 120);
      const dip = R - Math.sqrt(Math.max(1, R * R - hw * hw));
      let pathD = '';
      if (isBottom) {
        // Curva Abajo: arco cóncavo (sonrisa)
        pathD = `M ${(-hw).toFixed(2)} ${(-dip).toFixed(2)} A ${R.toFixed(2)} ${R.toFixed(2)} 0 0 0 ${(hw).toFixed(2)} ${(-dip).toFixed(2)}`;
      } else {
        // Curva Arriba: arco convexo (arco superior)
        pathD = `M ${(-hw).toFixed(2)} ${dip.toFixed(2)} A ${R.toFixed(2)} ${R.toFixed(2)} 0 0 1 ${(hw).toFixed(2)} ${dip.toFixed(2)}`;
      }
      defPathHtml = `<path id="${pathId}" d="${pathD}" fill="none" />`;

      approxHalfW = hw + 10;
      approxHalfH = Math.max(18, fSize * 0.7 + dip / 2);

      innerHtml = `
        <path d="${pathD}" fill="none" stroke="transparent" stroke-width="${fSize + 22}" pointer-events="stroke" style="cursor: grab;" />
        <text font-family="'${t.font || 'Cinzel'}', serif" 
              font-size="${fSize}" 
              font-weight="800" 
              letter-spacing="1.5px" 
              fill="${textColor}" 
              style="cursor: grab; fill: ${textColor} !important;" 
              class="virola-curved-text ${isWhite ? 'box-white-text' : ''} ${isActive ? 'active-text-element' : ''}" 
              data-item-id="${t.id}">
          <textPath href="#${pathId}" xlink:href="#${pathId}" startOffset="50%" text-anchor="middle">
            ${escapeHtml(textStr)}
          </textPath>
        </text>
      `;
    } else {
      // Texto Recto tradicional
      innerHtml = `
        <text font-family="'${t.font || 'Cinzel'}', serif" 
              font-size="${fSize}" 
              font-weight="800" 
              letter-spacing="1.5px" 
              fill="${textColor}" 
              text-anchor="middle" 
              dominant-baseline="central" 
              style="cursor: grab; fill: ${textColor} !important;" 
              class="virola-curved-text ${isWhite ? 'box-white-text' : ''} ${isActive ? 'active-text-element' : ''}" 
              data-item-id="${t.id}">
          ${escapeHtml(textStr)}
        </text>
      `;
    }

    const textGroupHtml = `
      <g class="virola-text-group ${isWhite ? 'box-white-text' : ''} ${isActive ? 'active-text-item' : ''}" 
         data-item-id="${t.id}"
         transform="translate(${x.toFixed(2)}, ${y.toFixed(2)}) rotate(${rot})"
         onmousedown="startFreeItemDrag('${t.id}', event)"
         ontouchstart="startFreeItemDrag('${t.id}', event)">
        ${innerHtml}
      </g>
    `;

    return {
      defPathHtml,
      textGroupHtml,
      approxHalfW,
      approxHalfH
    };
  }

  // 7. Sobrescribir renderVirolaCanvas:
  //    - Mate: fondo blanco puro, círculo exterior negro y círculo interior negro (sin sombras ni degradados)
  //    - Termo: rectángulo vertical proporcionado (más grande de ancho y alto, blanco con trazo negro), botón 360° funcional
  //    - Caja: formato VERTICAL negro con textos e íconos en BLANCO (sin líneas de puntos ni sombreados grises)
  const _origRenderVirolaCanvas = window.renderVirolaCanvas;
  window.renderVirolaCanvas = function() {
    const svg = document.getElementById('virola-studio-svg');
    if (!svg) return;
    svg.setAttribute('data-product', studio.activeProduct);

    if (studio.activeProduct === 'mate') {
      studio.items.forEach(it => {
        if (it.type === 'icon' && it.fileBlack) it.file = it.fileBlack;
      });
      return _origRenderVirolaCanvas();
    }

    const { cx } = STUDIO_CONFIG;

    // -------------------------------------------------------------------------
    // VISTA 2D DEL TERMO (RECTÁNGULO VERTICAL AGRANDADO / VISTA 360° HORIZONTAL)
    // -------------------------------------------------------------------------
    if (studio.activeProduct === 'termo') {
      if (studio.termo360Active) {
        // Vista Horizontal 360°: Rectángulo extendido más grande y más largo
        const rectW = 470;
        const rectH = 300;
        const rectX = cx - rectW / 2; // 15
        const rectY = 100;

        let textsHtml = '';
        let defsPathsHtml = '';
        let handlesHtml = '';
        const textItems = studio.items.filter(i => i.type === 'text');
        textItems.forEach((t, idx) => {
          const isActive = t.id === studio.activeItemId;
          if (t.x === undefined || t.y < rectY - 30 || t.y > rectY + rectH + 30) {
            t.x = cx;
            t.y = rectY + 60 + idx * 45;
          }
          // Permitir movimiento libre hasta los bordes y esquinas para grabado CNC
          const x = Math.max(rectX - 15, Math.min(rectX + rectW + 15, t.x));
          const y = Math.max(rectY - 15, Math.min(rectY + rectH + 15, t.y));
          t.x = x;
          t.y = y;

          const rendered = buildPlanarTextSvg(t, { isWhite: false, suffix: 'termo360' });
          textsHtml += rendered.textGroupHtml;
          if (rendered.defPathHtml) defsPathsHtml += rendered.defPathHtml;
          if (isActive) {
            handlesHtml = buildTermoHandlesHtml(t, rendered.approxHalfW, rendered.approxHalfH);
          }
        });

        let iconsHtml = '';
        const iconItems = studio.items.filter(i => i.type === 'icon' || i.type === 'image');
        iconItems.forEach((item, idx) => {
          if (item.fileBlack) item.file = item.fileBlack;
          const scale = item.scale || 1.0;
          const rot = item.rotation || 0;
          const isActive = item.id === studio.activeItemId;
          if (item.x === undefined || item.y < rectY - 30 || item.y > rectY + rectH + 30) {
            item.x = cx;
            item.y = rectY + 110 + idx * 45;
          }
          // Permitir movimiento libre hasta los bordes y esquinas para grabado CNC
          const x = Math.max(rectX - 15, Math.min(rectX + rectW + 15, item.x));
          const y = Math.max(rectY - 15, Math.min(rectY + rectH + 15, item.y));
          item.x = x;
          item.y = y;
          const baseSize = 44;
          const wRatio = item.wRatio || 1.0;
          const hRatio = item.hRatio || 1.0;
          const itemW = baseSize * scale * wRatio;
          const itemH = baseSize * scale * hRatio;
          const halfW = itemW / 2;
          const halfH = itemH / 2;

          const contentHtml = `<image href="${item.file}" x="${-halfW}" y="${-halfH}" width="${itemW}" height="${itemH}" preserveAspectRatio="xMidYMid meet" style="filter: grayscale(100%) contrast(115%);" />`;

          iconsHtml += `
            <g class="virola-sticker-group ${isActive ? 'active-sticker' : ''}" 
               data-item-id="${item.id}" 
               transform="translate(${x.toFixed(2)}, ${y.toFixed(2)}) rotate(${rot})"
               onmousedown="startFreeItemDrag('${item.id}', event)"
               ontouchstart="startFreeItemDrag('${item.id}', event)"
               style="cursor: grab;">
              ${contentHtml}
            </g>
          `;
          if (isActive) {
            handlesHtml = buildTermoHandlesHtml(item, halfW, halfH);
          }
        });

        svg.innerHTML = `
          <defs>
            <clipPath id="termo-360-clip">
              <rect x="${rectX}" y="${rectY}" width="${rectW}" height="${rectH}" rx="8" />
            </clipPath>
            ${defsPathsHtml}
          </defs>

          <!-- Fondo blanco puro -->
          <rect width="500" height="500" fill="#ffffff" />

          <!-- Rectángulo Grande Horizontal 360° (Desarrollo cilíndrico completo del Termo, blanco puro con borde negro) -->
          <rect x="${rectX}" y="${rectY}" width="${rectW}" height="${rectH}" rx="8" fill="#ffffff" stroke="#111111" stroke-width="2.5" />
          <line x1="${rectX + rectW / 3}" y1="${rectY}" x2="${rectX + rectW / 3}" y2="${rectY + rectH}" stroke="rgba(0,0,0,0.12)" stroke-width="1" stroke-dasharray="4,4" />
          <line x1="${rectX + (rectW / 3) * 2}" y1="${rectY}" x2="${rectX + (rectW / 3) * 2}" y2="${rectY + rectH}" stroke="rgba(0,0,0,0.12)" stroke-width="1" stroke-dasharray="4,4" />

          <!-- Grabados en color negro sobre el lienzo 360° (recortados estrictamente en los bordes y esquinas redondeadas del termo) -->
          <g class="virola-engravings-container" clip-path="url(#termo-360-clip)">
            <g class="virola-texts-layer">${textsHtml}</g>
            <g class="virola-icons-layer">${iconsHtml}</g>
          </g>

          <!-- Controles interactivos fuera del clipPath para garantizar accesibilidad total de los manejadores -->
          <g class="virola-active-handles-layer">${handlesHtml}</g>
        `;
        return;
      }

      // Vista Estándar del Termo: Rectángulo vertical más grande y largo (ancho 180, alto 455, blanco puro)
      const tWidth = 180;
      const tHeight = 455;
      const tX = cx - tWidth / 2; // 160
      const tY = 22;

      let textsHtml = '';
      let defsPathsHtml = '';
      let handlesHtml = '';
      const textItems = studio.items.filter(i => i.type === 'text');
      textItems.forEach((t, idx) => {
        const isActive = t.id === studio.activeItemId;
        if (t.x === undefined || t.y < tY || t.y > tY + tHeight) {
          t.x = cx;
          t.y = 135 + idx * 42;
        }
        const x = Math.max(tX + 16, Math.min(tX + tWidth - 16, t.x));
        const y = Math.max(tY + 24, Math.min(tY + tHeight - 24, t.y));
        t.x = x;
        t.y = y;

        const rendered = buildPlanarTextSvg(t, { isWhite: false, suffix: 'termo2d' });
        textsHtml += rendered.textGroupHtml;
        if (rendered.defPathHtml) defsPathsHtml += rendered.defPathHtml;
        if (isActive) {
          handlesHtml = buildTermoHandlesHtml(t, rendered.approxHalfW, rendered.approxHalfH);
        }
      });

      let iconsHtml = '';
      const iconItems = studio.items.filter(i => i.type === 'icon' || i.type === 'image');
      iconItems.forEach((item, idx) => {
        if (item.fileBlack) item.file = item.fileBlack;
        const scale = item.scale || 1.0;
        const rot = item.rotation || 0;
        const isActive = item.id === studio.activeItemId;
        if (item.x === undefined || item.y < tY || item.y > tY + tHeight) {
          item.x = cx;
          item.y = 230 + idx * 50;
        }
        const x = Math.max(tX + 18, Math.min(tX + tWidth - 18, item.x));
        const y = Math.max(tY + 24, Math.min(tY + tHeight - 24, item.y));
        item.x = x;
        item.y = y;
        const baseSize = 44;
        const wRatio = item.wRatio || 1.0;
        const hRatio = item.hRatio || 1.0;
        const itemW = baseSize * scale * wRatio;
        const itemH = baseSize * scale * hRatio;
        const halfW = itemW / 2;
        const halfH = itemH / 2;

        const contentHtml = `<image href="${item.file}" x="${-halfW}" y="${-halfH}" width="${itemW}" height="${itemH}" preserveAspectRatio="xMidYMid meet" style="filter: grayscale(100%) contrast(115%);" />`;

        iconsHtml += `
          <g class="virola-sticker-group ${isActive ? 'active-sticker' : ''}" 
             data-item-id="${item.id}" 
             transform="translate(${x.toFixed(2)}, ${y.toFixed(2)}) rotate(${rot})"
             onmousedown="startFreeItemDrag('${item.id}', event)"
             ontouchstart="startFreeItemDrag('${item.id}', event)"
             style="cursor: grab;">
            ${contentHtml}
          </g>
        `;
        if (isActive) {
          handlesHtml = buildTermoHandlesHtml(item, halfW, halfH);
        }
      });

      svg.innerHTML = `
        <defs>
          <clipPath id="termo-face-clip">
            <rect x="${tX}" y="${tY}" width="${tWidth}" height="${tHeight}" rx="12" />
          </clipPath>
          ${defsPathsHtml}
        </defs>

        <!-- Fondo blanco puro -->
        <rect width="500" height="500" fill="#ffffff" />

        <!-- Tapón y pico cebador superior del termo -->
        <rect x="${cx - 36}" y="${tY - 14}" width="72" height="14" rx="4" fill="#ffffff" stroke="#111111" stroke-width="2" />
        <rect x="${cx - 16}" y="${tY - 20}" width="32" height="6" rx="2" fill="#ffffff" stroke="#111111" stroke-width="1.5" />

        <!-- Cuerpo del Termo Cilíndrico: fondo blanco puro, trazo negro nítido -->
        <rect x="${tX}" y="${tY}" width="${tWidth}" height="${tHeight}" rx="12" fill="#ffffff" stroke="#111111" stroke-width="2.5" />
        <line x1="${tX + 10}" y1="${tY + 24}" x2="${tX + tWidth - 10}" y2="${tY + 24}" stroke="rgba(0,0,0,0.18)" stroke-width="1.2" />
        <line x1="${tX + 10}" y1="${tY + tHeight - 24}" x2="${tX + tWidth - 10}" y2="${tY + tHeight - 24}" stroke="rgba(0,0,0,0.18)" stroke-width="1.2" />

        <!-- Grabados en color negro sobre el termo (recortados suavemente en los bordes) -->
        <g class="virola-engravings-container" clip-path="url(#termo-face-clip)">
          <g class="virola-texts-layer">${textsHtml}</g>
          <g class="virola-icons-layer">${iconsHtml}</g>
        </g>

        <!-- Controles interactivos fuera de recorte para total accesibilidad -->
        <g class="virola-active-handles-layer">${handlesHtml}</g>
      `;
      return;
    }

    // -------------------------------------------------------------------------
    // VISTA 2D DE LA CAJA DE PRESENTACIÓN VERTICAL (Grabado en BLANCO, sin líneas de puntos ni sombreados)
    // -------------------------------------------------------------------------
    const boxW = 270;
    const boxH = 410;
    const boxX = cx - boxW / 2; // 115..385
    const boxY = 45;            // 45..455

    let textsHtml = '';
    let defsPathsHtml = '';
    let handlesHtml = '';
    const textItems = studio.items.filter(i => i.type === 'text');
    textItems.forEach((t, idx) => {
      const isActive = t.id === studio.activeItemId;
      if (t.x === undefined) {
        t.x = cx;
        t.y = 165 + idx * 45;
      }
      const x = t.x;
      const y = t.y;

      const rendered = buildPlanarTextSvg(t, { isWhite: true, suffix: 'caja' });
      textsHtml += rendered.textGroupHtml;
      if (rendered.defPathHtml) defsPathsHtml += rendered.defPathHtml;
      if (isActive) {
        handlesHtml = buildBoxHandlesHtml(t, rendered.approxHalfW, rendered.approxHalfH);
      }
    });

    let iconsHtml = '';
    const iconItems = studio.items.filter(i => i.type === 'icon' || i.type === 'image');
    iconItems.forEach((item, idx) => {
      const scale = item.scale || 1.0;
      const rot = item.rotation || 0;
      const isActive = item.id === studio.activeItemId;
      if (item.x === undefined) {
        item.x = cx;
        item.y = 265 + idx * 55;
      }
      const x = item.x;
      const y = item.y;
      const baseSize = 48;
      const wRatio = item.wRatio || 1.0;
      const hRatio = item.hRatio || 1.0;
      const itemW = baseSize * scale * wRatio;
      const itemH = baseSize * scale * hRatio;
      const halfW = itemW / 2;
      const halfH = itemH / 2;

      const identStr = `${item.graphicId || ''} ${item.id || ''}`;
      const isAlreadyWhiteAsset = Boolean(
        (item.fileWhite && item.file === item.fileWhite && item.fileWhite !== item.fileBlack) ||
        /_white\.(png|svg|webp)$/i.test(item.file || '')
      );
      const isFootballShield = !item.isTemplateArtwork && (item.category === 'deportes' || /boca|river|racing|independiente|velez|sanlorenzo|talleres|belgrano|afa|estrellas/i.test(identStr));
      const filterStyle = (isAlreadyWhiteAsset || isFootballShield)
        ? 'none'
        : 'grayscale(100%) invert(1) contrast(125%)';

      const contentHtml = `<image href="${item.file}" x="${-halfW}" y="${-halfH}" width="${itemW}" height="${itemH}" preserveAspectRatio="xMidYMid meet" style="filter: ${filterStyle};" />`;

      iconsHtml += `
        <g class="virola-sticker-group box-white-icon ${isActive ? 'active-sticker' : ''}" 
           data-item-id="${item.id}" 
           transform="translate(${x.toFixed(2)}, ${y.toFixed(2)}) rotate(${rot})"
           onmousedown="startFreeItemDrag('${item.id}', event)"
           ontouchstart="startFreeItemDrag('${item.id}', event)"
           style="cursor: grab;">
          ${contentHtml}
        </g>
      `;
      if (isActive) {
        handlesHtml = buildBoxHandlesHtml(item, halfW, halfH);
      }
    });

    svg.innerHTML = `
      <defs>
        <clipPath id="box-face-clip">
          <rect x="${boxX}" y="${boxY}" width="${boxW}" height="${boxH}" rx="10" />
        </clipPath>
        ${defsPathsHtml}
      </defs>

      <!-- Fondo blanco puro del lienzo -->
      <rect width="500" height="500" fill="#ffffff" />

      <!-- Cuerpo Rectangular VERTICAL de la Caja de Presentación (Negra sólida, sin líneas de puntos ni sombras) -->
      <rect x="${boxX}" y="${boxY}" width="${boxW}" height="${boxH}" rx="10" fill="#18181b" stroke="#333333" stroke-width="2.5" />

      <!-- Grabados invertidos en color blanco recortados limpiamente con los bordes de la caja -->
      <g class="virola-engravings-container" clip-path="url(#box-face-clip)">
        <g class="virola-texts-layer">${textsHtml}</g>
        <g class="virola-icons-layer">${iconsHtml}</g>
      </g>

      <!-- Controles del elemento activo (fuera de clipPath para que nunca se corten) -->
      <g class="virola-active-handles-layer">${handlesHtml}</g>
    `;
  };

  // -------------------------------------------------------------------------
  // CONTROLADOR DE VISTA 360° PARA TERMO (OPUESTO A FINALIZAR PEDIDO)
  // -------------------------------------------------------------------------
  studio.termo360Active = false;

  window.toggleTermo360View = function() {
    studio.termo360Active = !studio.termo360Active;
    const btn = document.getElementById('btn-termo-360-toggle');
    const txt = document.getElementById('termo-360-btn-text');
    if (btn && txt) {
      if (studio.termo360Active) {
        btn.classList.add('active');
        btn.style.background = '#000000';
        btn.style.color = '#ffffff';
        txt.textContent = 'Vertical';
        if (typeof showNotificationToast === 'function') {
          showNotificationToast('Vista 360° extendida horizontal activada', 'fa-arrows-rotate');
        }
      } else {
        btn.classList.remove('active');
        btn.style.background = '#ffffff';
        btn.style.color = '#000000';
        txt.textContent = '360°';
        if (typeof showNotificationToast === 'function') {
          showNotificationToast('Vista vertical estándar del termo', 'fa-arrows-rotate');
        }
      }
    }
    renderVirolaCanvas();
    updateEditorContextBar();
    if (studio.flowStep === 'editor' && studio.editorSection === 'templates') {
      studio.selectedTemplateCategory = null;
      studio.templateSubView = 'categories';
      const catSearchInput = document.getElementById('tpl-cat-search-input');
      if (catSearchInput) catSearchInput.value = '';
      switchEditorSection('templates', { skipScroll: true });
    }
  };

  const _origUpdateStageBadge = window.updateStageBadge;
  window.updateStageBadge = function() {
    if (typeof _origUpdateStageBadge === 'function') _origUpdateStageBadge();
    if (typeof syncTermo360ButtonVisibility === 'function') {
      syncTermo360ButtonVisibility();
    }
  };

  window.render360Canvas = function() {
    const canvas = document.getElementById('studio-360-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const rotRad = (studio.rotation360 * Math.PI) / 180;

    ctx.clearRect(0, 0, w, h);
    studio.projected360Items = [];

    function getCachedImage(src) {
      if (!src) return null;
      if (!studio._imgCache360[src]) {
        const im = new Image();
        im.onload = () => {
          if (studio.viewMode === '360') window.render360Canvas();
        };
        im.src = src;
        studio._imgCache360[src] = im;
      }
      return studio._imgCache360[src];
    }

    if (studio.activeProduct === 'mate') {
      const centerX = w / 2;
      const centerY = h / 2 - 20;

      // Sombra
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(centerX, centerY + 220, 160, 36, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fill();
      ctx.restore();

      // Base de Alpaca
      ctx.save();
      const baseGrad = ctx.createLinearGradient(centerX - 90, centerY + 180, centerX + 90, centerY + 180);
      baseGrad.addColorStop(0, '#555555');
      baseGrad.addColorStop(0.5, '#e5e5e5');
      baseGrad.addColorStop(1, '#333333');
      ctx.beginPath();
      ctx.ellipse(centerX, centerY + 180, 85, 26, 0, 0, Math.PI * 2);
      ctx.fillStyle = baseGrad;
      ctx.fill();
      ctx.restore();

      // Cuerpo de cuero negro bitono
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(centerX - 165, centerY + 20);
      ctx.bezierCurveTo(centerX - 180, centerY + 110, centerX - 120, centerY + 175, centerX - 80, centerY + 180);
      ctx.lineTo(centerX + 80, centerY + 180);
      ctx.bezierCurveTo(centerX + 120, centerY + 175, centerX + 180, centerY + 110, centerX + 165, centerY + 20);
      ctx.closePath();

      const leatherGrad = ctx.createRadialGradient(centerX - 40, centerY + 80, 20, centerX, centerY + 100, 170);
      leatherGrad.addColorStop(0, '#262626');
      leatherGrad.addColorStop(0.6, '#141414');
      leatherGrad.addColorStop(1, '#0a0a0a');
      ctx.fillStyle = leatherGrad;
      ctx.fill();
      ctx.restore();

      // Corona elíptica de Alpaca
      ctx.save();
      const rxOuter = 168;
      const ryOuter = 46;
      const rxInner = 118;
      const ryInner = 32;

      ctx.beginPath();
      ctx.ellipse(centerX, centerY + 20, rxOuter, ryOuter, 0, 0, Math.PI * 2);
      const metalGrad = ctx.createLinearGradient(centerX - rxOuter, centerY, centerX + rxOuter, centerY);
      const specOffset = (Math.sin(rotRad) + 1) / 2;
      metalGrad.addColorStop(0, '#666666');
      metalGrad.addColorStop(Math.max(0.05, Math.min(0.95, specOffset * 0.8)), '#ffffff');
      metalGrad.addColorStop(Math.max(0.1, Math.min(0.98, specOffset * 0.8 + 0.15)), '#d4d4d4');
      metalGrad.addColorStop(1, '#444444');
      ctx.fillStyle = metalGrad;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#222222';
      ctx.stroke();

      // Boca interior
      ctx.beginPath();
      ctx.ellipse(centerX, centerY + 20, rxInner, ryInner, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#0a0a0a';
      ctx.fill();

      // Proyección limpia de textos e íconos (sin contornos rotos al girar)
      studio.items.forEach(item => {
        const itemAngle = (item.angle || 0) + studio.rotation360;
        const angleRad = (itemAngle * Math.PI) / 180;
        const facing = Math.sin(angleRad);

        if (facing > -0.15) {
          const projX = centerX + Math.cos(angleRad) * (rxOuter + rxInner) / 2;
          const projY = centerY + 20 + Math.sin(angleRad) * (ryOuter + ryInner) / 2;
          const alpha = Math.max(0.22, Math.min(1, facing + 0.2));
          const horizPerspective = Math.max(0.35, Math.abs(facing));

          studio.projected360Items.push({
            id: item.id,
            projX: projX,
            projY: projY,
            radius: item.type === 'text' ? 36 : 28,
            facing: facing
          });

          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(projX, projY);
          ctx.scale(horizPerspective, 1);

          if (item.type === 'text') {
            ctx.font = `800 ${Math.round((item.fontSize || 22) * 0.78)}px '${item.font || 'Cinzel'}', serif`;
            ctx.fillStyle = '#111111';
            ctx.strokeStyle = 'transparent';
            ctx.lineWidth = 0;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(item.text || '', 0, 0);
          } else if (item.type === 'icon') {
            const imgEl = getCachedImage(item.fileBlack || item.file);
            if (imgEl && imgEl.complete) {
              const s = (item.scale || 1) * 30;
              ctx.drawImage(imgEl, -s / 2, -s / 2, s, s);
            }
          }
          ctx.restore();
        }
      });

      ctx.restore();
    } else if (studio.activeProduct === 'termo') {
      // Mismo tamaño exacto que en la vista 2D (tWidth = 170, tHeight = 390)
      const centerX = w / 2;
      const centerY = h / 2 + 6;
      const tWidth = 170;
      const tHeight = 390;
      const tTop = centerY - tHeight / 2;

      ctx.save();
      // Sombra inferior
      ctx.beginPath();
      ctx.ellipse(centerX, tTop + tHeight + 12, 84, 16, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fill();

      // Pico vertedor y tapón superior
      ctx.beginPath();
      ctx.roundRect(centerX - 21, tTop - 36, 42, 12, 3);
      ctx.fillStyle = '#262626';
      ctx.fill();

      ctx.beginPath();
      ctx.roundRect(centerX - 40, tTop - 26, 80, 28, 6);
      ctx.fillStyle = '#111111';
      ctx.fill();

      // Cuerpo cilíndrico
      ctx.beginPath();
      ctx.roundRect(centerX - tWidth / 2, tTop, tWidth, tHeight, 16);
      const termoGrad = ctx.createLinearGradient(centerX - tWidth / 2, 0, centerX + tWidth / 2, 0);
      termoGrad.addColorStop(0, '#1f1f1f');
      termoGrad.addColorStop(0.22, '#525252');
      termoGrad.addColorStop(0.5, '#f8f8f8');
      termoGrad.addColorStop(0.78, '#404040');
      termoGrad.addColorStop(1, '#141414');
      ctx.fillStyle = termoGrad;
      ctx.fill();
      ctx.strokeStyle = '#2b2b2b';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Base inferior reforzada
      ctx.beginPath();
      ctx.roundRect(centerX - tWidth / 2 + 3, tTop + tHeight - 18, tWidth - 6, 18, 8);
      ctx.fillStyle = '#141414';
      ctx.fill();

      studio.items.forEach(item => {
        const horizOffsetAngle = (((item.x !== undefined ? item.x : 250) - 250) / (tWidth / 2)) * 60;
        const itemAngle = horizOffsetAngle + studio.rotation360;
        const angleRad = (itemAngle * Math.PI) / 180;
        const facing = Math.cos(angleRad);

        if (facing > -0.15) {
          const projX = centerX + Math.sin(angleRad) * (tWidth / 2 - 14);
          const projY = tTop + ((item.y !== undefined ? item.y : 250) - 66);
          const scaleComp = Math.max(0.28, facing);

          studio.projected360Items.push({
            id: item.id,
            projX: projX,
            projY: projY,
            radius: 30,
            facing: facing
          });

          ctx.save();
          ctx.globalAlpha = Math.max(0.22, facing);
          ctx.translate(projX, projY);
          ctx.scale(scaleComp, 1);
          if (item.rotation) ctx.rotate((item.rotation * Math.PI) / 180);

          if (item.type === 'text') {
            const fSize = Math.round((item.fontSize || 22) * (item.scale || 1));
            ctx.font = `800 ${fSize}px '${item.font || 'Cinzel'}', serif`;
            ctx.fillStyle = '#120e0a';
            ctx.strokeStyle = 'transparent';
            ctx.lineWidth = 0;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const str = item.text || '';
            if (item.arcPosition === 'top' || item.arcPosition === 'bottom') {
              const isTop = item.arcPosition === 'top';
              const R = Math.max(str.length * fSize * 0.45, 95);
              const angleSpan = (str.length * fSize * 0.58) / R;
              const startAng = (isTop ? -Math.PI / 2 : Math.PI / 2) - angleSpan / 2;
              for (let ci = 0; ci < str.length; ci++) {
                const char = str[ci];
                const charAng = startAng + ((ci + 0.5) / str.length) * angleSpan;
                ctx.save();
                if (isTop) {
                  ctx.translate(Math.cos(charAng) * R, Math.sin(charAng) * R + R);
                  ctx.rotate(charAng + Math.PI / 2);
                } else {
                  ctx.translate(Math.cos(charAng) * R, Math.sin(charAng) * R - R);
                  ctx.rotate(charAng - Math.PI / 2);
                }
                ctx.fillText(char, 0, 0);
                ctx.restore();
              }
            } else {
              ctx.fillText(str, 0, 0);
            }
          } else if (item.type === 'icon') {
            const imgEl = getCachedImage(item.fileBlack || item.file);
            if (imgEl && imgEl.complete) {
              const s = (item.scale || 1) * 44;
              ctx.drawImage(imgEl, -s / 2, -s / 2, s, s);
            }
          }
          ctx.restore();
        }
      });

      ctx.restore();
    }
  };

  const _origCenterActiveItem = window.centerActiveItem;
  window.centerActiveItem = function() {
    if (studio.activeProduct === 'mate') {
      return _origCenterActiveItem();
    }
    const item = studio.items.find(i => i.id === studio.activeItemId);
    if (!item) return;
    saveStudioHistoryState();
    item.x = STUDIO_CONFIG.cx;
    item.rotation = 0;
    renderVirolaCanvas();
    updateActiveItemFloatingBar();
    if (studio.viewMode === '360') render360Canvas();
    showNotificationToast('Elemento alineado al centro', 'fa-crosshairs');
  };

  const _origStepItemRotation = window.stepItemRotation;
  window.stepItemRotation = function(degDelta) {
    if (studio.activeProduct === 'mate') {
      return _origStepItemRotation(degDelta);
    }
    const item = studio.items.find(i => i.id === studio.activeItemId);
    if (!item) return;
    saveStudioHistoryState();
    item.rotation = ((item.rotation || 0) + degDelta) % 360;
    renderVirolaCanvas();
    updateActiveItemFloatingBar();
    if (studio.viewMode === '360') render360Canvas();
  };

  const _origAutoCenter = window.autoCenterAndBalanceVirola;
  window.autoCenterAndBalanceVirola = function() {
    if (studio.activeProduct === 'mate') {
      return _origAutoCenter();
    }
    saveStudioHistoryState();
    const { cx } = STUDIO_CONFIG;
    const texts = studio.items.filter(i => i.type === 'text');
    const icons = studio.items.filter(i => i.type === 'icon');
    texts.forEach((t, idx) => {
      t.x = cx;
      t.y = (studio.activeProduct === 'termo' ? 175 : 195) + idx * 42;
      t.rotation = 0;
    });
    icons.forEach((ic, idx) => {
      ic.x = cx;
      ic.y = 285 + idx * 56;
      ic.rotation = 0;
    });
    renderVirolaCanvas();
    if (studio.viewMode === '360') render360Canvas();
    showNotificationToast('Elementos centrados y equilibrados', 'fa-crosshairs');
  };

  // 9. Inyectar controles rápidos de Deshacer/Rehacer también en la barra del elemento activo (móvil/desktop)
  function injectQuickUndoRedoButtons() {
    const activeBar = document.getElementById('virola-active-item-controls');
    if (activeBar && !document.getElementById('quick-history-controls-wrap')) {
      const wrap = document.createElement('div');
      wrap.id = 'quick-history-controls-wrap';
      wrap.style.cssText = 'display: inline-flex; align-items: center; gap: 6px; margin-right: 8px;';
      wrap.innerHTML = `
        <button type="button" class="item-quick-btn btn-studio-undo-quick" onclick="undoStudioAction()" title="Deshacer (Ctrl+Z)">
          <i class="fas fa-rotate-left"></i>
        </button>
        <button type="button" class="item-quick-btn btn-studio-redo-quick" onclick="redoStudioAction()" title="Rehacer (Ctrl+Y)">
          <i class="fas fa-rotate-right"></i>
        </button>
      `;
      activeBar.insertBefore(wrap, activeBar.firstChild);
    }
    updateHistoryButtonsUI();
  }

  window.openCompletionModal = function() {
    if (typeof window.finalizeAndAddToCart === 'function') {
      window.finalizeAndAddToCart();
    }
  };

  const _origUpdatePriceDisplay = window.updatePriceDisplay;
  if (typeof _origUpdatePriceDisplay === 'function') {
    window.updatePriceDisplay = function() {
      _origUpdatePriceDisplay();
      const confirmPriceEl = document.getElementById('confirm-mate-price');
      const mobileBarPriceEl = document.getElementById('mobile-bar-price');
      if (confirmPriceEl && mobileBarPriceEl) {
        mobileBarPriceEl.textContent = confirmPriceEl.textContent;
      }
    };
  }

  // 10. Mantener apretado (Press-and-Hold) en botones de + / - tamaño y rotación para agrandar o achicar
  //     de forma continua sin tener que hacer múltiples clics que activen el zoom del celular.
  function setupContinuousHoldButtons() {
    const buttons = document.querySelectorAll(
      'button[onclick*="stepItemScale"], button[onclick*="stepTextFontSize"], button[onclick*="stepItemRotation"]'
    );

    buttons.forEach(btn => {
      if (btn.dataset.holdConfigured === '1') return;
      const rawOnclick = btn.getAttribute('onclick') || '';
      const match = rawOnclick.match(/(stepItemScale|stepTextFontSize|stepItemRotation)\s*\(\s*([-+]?\d*\.?\d+)\s*\)/);
      if (!match) return;

      const fnName = match[1];
      const baseVal = parseFloat(match[2]);
      if (isNaN(baseVal)) return;

      btn.dataset.holdConfigured = '1';
      btn.removeAttribute('onclick');

      let holdTimeout = null;
      let holdInterval = null;
      let isHolding = false;

      const executeStep = (continuous) => {
        const sign = baseVal >= 0 ? 1 : -1;
        if (fnName === 'stepItemScale') {
          const delta = continuous ? (sign * 0.05) : baseVal;
          window.stepItemScale(delta);
        } else if (fnName === 'stepTextFontSize') {
          const delta = continuous ? (sign * 2) : baseVal;
          window.stepTextFontSize(delta);
        } else if (fnName === 'stepItemRotation') {
          const delta = continuous ? (sign * 5) : baseVal;
          window.stepItemRotation(delta);
        }
      };

      const stopHold = () => {
        if (holdTimeout) {
          clearTimeout(holdTimeout);
          holdTimeout = null;
        }
        if (holdInterval) {
          clearInterval(holdInterval);
          holdInterval = null;
        }
        isHolding = false;
      };

      const startHold = (e) => {
        if (e.type === 'pointerdown' && e.button !== undefined && e.button !== 0) return;
        if (e.cancelable) e.preventDefault();
        stopHold();
        isHolding = true;

        if (typeof saveStudioHistoryState === 'function') {
          saveStudioHistoryState();
        }

        executeStep(false);

        holdTimeout = setTimeout(() => {
          if (!isHolding) return;
          holdInterval = setInterval(() => {
            if (!isHolding) {
              stopHold();
              return;
            }
            executeStep(true);
          }, 55);
        }, 210);
      };

      btn.addEventListener('pointerdown', startHold, { passive: false });
      btn.addEventListener('pointerup', stopHold);
      btn.addEventListener('pointercancel', stopHold);
      btn.addEventListener('pointerleave', stopHold);
      btn.addEventListener('touchend', stopHold);
      btn.addEventListener('touchcancel', stopHold);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
      btn.addEventListener('dblclick', (e) => e.preventDefault());

      // Soporte por teclado (Accesibilidad Enter / Espacio)
      btn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          executeStep(false);
        }
      });
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    studio.circularLines = 'no';
    studio.snappingEnabled = false;
    window.syncStudioPricingFromAdmin();
    injectQuickUndoRedoButtons();
    setupContinuousHoldButtons();
    syncCurvatureControlsVisibility();
    renderModelsDropdown();
    updatePriceDisplay();
    renderRibbonTemplatesForActiveProduct();
    if (typeof updateModeStepCopy === 'function') updateModeStepCopy();
    renderVirolaCanvas();
  });
})();

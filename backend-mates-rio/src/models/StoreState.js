const fs = require('fs');
const path = require('path');

const stateFilePath = path.join(__dirname, '../data/storeState.json');
const frontendMirrorFilePath = path.join(__dirname, '../../../frontend-mates-rio/assets/store-state.json');

const DEFAULT_STORE_STATE = {
  customProducts: null,
  editedProducts: null,
  deletedProducts: null,
  inventory: null,
  categories: null,
  homeSlides: null,
  specialOccasion: null,
  customizationPricing: null,
  customizerIcons: null,
  deletedCustomizerIcons: null,
  customizerTemplates: null,
  deletedCustomizerTemplates: null,
  themeMode: 'light',
  supplierPurchases: null,
  orders: null,
  wholesaleOrders: null,
  wholesaleClients: null,
  wholesaleAccounts: null,
  usersDb: null,
  auditLog: null,
  version: 1,
  updatedAt: 0
};

function readStateFromDisk() {
  try {
    if (fs.existsSync(stateFilePath)) {
      const raw = fs.readFileSync(stateFilePath, 'utf8');
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_STORE_STATE, ...parsed };
    }
    const initial = { ...DEFAULT_STORE_STATE, updatedAt: Date.now() };
    writeStateToDisk(initial);
    return initial;
  } catch (err) {
    console.error('Error leyendo storeState.json:', err.message);
  }
  return { ...DEFAULT_STORE_STATE };
}

function writeMirrorToFrontend(publicStateObj) {
  try {
    const mirrorDir = path.dirname(frontendMirrorFilePath);
    if (!fs.existsSync(mirrorDir)) {
      fs.mkdirSync(mirrorDir, { recursive: true });
    }
    fs.writeFileSync(
      frontendMirrorFilePath,
      JSON.stringify({ success: true, data: publicStateObj }, null, 2),
      'utf8'
    );
  } catch (err) {
    console.warn('No se pudo actualizar espejo frontend assets/store-state.json:', err.message);
  }
}

function writeStateToDisk(stateObj, publicMirrorObj = null) {
  try {
    const dir = path.dirname(stateFilePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(stateFilePath, JSON.stringify(stateObj, null, 2), 'utf8');
    if (publicMirrorObj) {
      writeMirrorToFrontend(publicMirrorObj);
    }
    return true;
  } catch (err) {
    console.error('Error guardando storeState.json:', err.message);
    return false;
  }
}

let currentState = readStateFromDisk();

const StoreState = {
  getState: () => {
    currentState = readStateFromDisk();
    return currentState;
  },

  saveFullState: (nextState, publicMirrorObj = null) => {
    currentState = { ...DEFAULT_STORE_STATE, ...nextState };
    writeStateToDisk(currentState, publicMirrorObj);
    return currentState;
  },

  updateState: (patch = {}, publicSanitizer = null) => {
    currentState = readStateFromDisk();
    const allowedKeys = Object.keys(DEFAULT_STORE_STATE).filter((k) => k !== 'version' && k !== 'updatedAt');

    let changed = false;
    allowedKeys.forEach((key) => {
      if (patch[key] !== undefined) {
        currentState[key] = patch[key];
        changed = true;
      }
    });

    if (changed || patch.forceTimestamp) {
      currentState.version = (Number(currentState.version) || 0) + 1;
      currentState.updatedAt = Date.now();
      const publicCopy = typeof publicSanitizer === 'function' ? publicSanitizer(currentState) : null;
      writeStateToDisk(currentState, publicCopy);
    }

    return currentState;
  }
};

module.exports = StoreState;

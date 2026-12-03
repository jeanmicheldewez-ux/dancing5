let audioContext = new (window.AudioContext || window.webkitAudioContext)();
let source;
let analyzerNode;

let audioSessionId = 0;
let renderLoopActive = false;


let thisrun = 0;
let lastrun = 0;
 
let isPlaying = 0;



let trainingData = [];

const captureX10 = document.getElementById('capture-x10');
const mirroredJoints = [0, 2, 1, 4, 3, 6, 5, 8, 7, 10, 9, 12, 11];
const captureYawAngles = [0, -8, -4, 4, 8];

function recordCapturePose(input, pose, multiply) {
  function add(points, mirrored, yawDegrees) {
    const output = points.flatMap(({ x, y, z }) => [(x + 1) / 2, y / 3, (z + 5) / 10]);
    trainingData.push({
      input: input.slice(), output,
      augmentation: { kind: mirrored || yawDegrees ? 'transformed' : 'original', mirrored, yawDegrees }
    });
  }

  add(pose, false, 0);
  if (multiply) {
    const hipX = (pose[7].x + pose[8].x) / 2;
    const hipZ = (pose[7].z + pose[8].z) / 2;
    for (const mirrored of [false, true]) {
      for (const degrees of captureYawAngles) {
        if (!mirrored && degrees === 0) continue;
        const radians = degrees * Math.PI / 180;
        const cos = Math.cos(radians), sin = Math.sin(radians);
        const points = pose.map((_, i) => {
          const p = pose[mirrored ? mirroredJoints[i] : i];
          const dx = (p.x - hipX) * (mirrored ? -1 : 1);
          const dz = p.z - hipZ;
          return { x: hipX + dx * cos + dz * sin, y: p.y, z: hipZ - dx * sin + dz * cos };
        });
        add(points, mirrored, degrees);
      }
    }
  }
  document.getElementById('moncount').textContent = String(trainingData.length);
}



let network = null;

let flagLearned = 1;
let allPos;
let capturePose = null;
let newDt;

const canvasElement = document.getElementsByClassName('output_canvas')[0];
const canvasCtx = canvasElement.getContext('2d');

 

// Global variables

let currentModelName = null;
let trainingSettings = {};

let flagPannel = true;

// DOM elements
 
 
const createModelBtn = document.getElementById('create-model-btn');
const deleteModelBtn = document.getElementById('delete-model-btn');
const trainModelBtn = document.getElementById('train-model-btn');
const saveModelBtn = document.getElementById('save-model-btn');
const saveDataBtn = document.getElementById('save-data-btn');
const downloadModelBtn = document.getElementById('download-model-btn');
const exportModelJsonBtn = document.getElementById('export-model-json-btn');
const importModelJsonBtn = document.getElementById('import-model-json-btn');
const importModelJsonInput = document.getElementById('import-model-json-input');
const exportDatasetJsonBtn = document.getElementById('export-dataset-json-btn');
const importDatasetJsonBtn = document.getElementById('import-dataset-json-btn');
const importDatasetJsonInput = document.getElementById('import-dataset-json-input');
const loadDemoModelBtn = document.getElementById('load-demo-model-btn');
const modelJsonStatus = document.getElementById('model-json-status');
const avatarStyleSelect = document.getElementById('avatar-style-select');
const avatarHeadPictureControls = document.getElementById('avatar-head-picture-controls');
const avatarHeadPictureSelect = document.getElementById('avatar-head-picture-select');
const avatarHeadPictureUploadBtn = document.getElementById('avatar-head-picture-upload-btn');
const avatarHeadPictureDeleteBtn = document.getElementById('avatar-head-picture-delete-btn');
const avatarHeadPictureStatus = document.getElementById('avatar-head-picture-status');
const avatarHeadPictureInput = document.getElementById('avatar-head-picture-input');
const faceImageProcessingOverlay = document.getElementById('face-image-processing-overlay');
const faceImagePreviewModal = document.getElementById('face-image-preview-modal');
const faceImageOriginalPreview = document.getElementById('face-image-original-preview');
const faceImageCutoutPreview = document.getElementById('face-image-cutout-preview');
const faceImageNameInput = document.getElementById('face-image-name-input');
const faceImagePreviewStatus = document.getElementById('face-image-preview-status');
const faceImageSaveBtn = document.getElementById('face-image-save-btn');
const faceImageDownloadBtn = document.getElementById('face-image-download-btn');
const faceImageCancelBtn = document.getElementById('face-image-cancel-btn');
const avatarColorInput = document.getElementById('avatar-color-input');
const avatarThicknessSlider = document.getElementById('avatar-thickness-slider');
const avatarHeadScaleSlider = document.getElementById('avatar-head-scale-slider');
const musicReactivitySlider = document.getElementById('music-reactivity-slider');
const motionAmountSlider = document.getElementById('motion-amount-slider');
const audioInputGainSlider = document.getElementById('audio-input-gain-slider');
const audioInputGainValue = document.getElementById('audio-input-gain-value');
const backgroundModeSelect = document.getElementById('background-mode-select');
const backgroundColorInput = document.getElementById('background-color-input');
const cameraBackgroundVideo = document.getElementById('cameraBackgroundVideo');
const cameraBackgroundStatus = document.getElementById('camera-background-status');
const avatarVisualToggle = document.getElementById('avatar-visual-toggle');
const avatarVisualPanel = document.getElementById('avatar-visual-panel');
const modelManager = document.getElementById('model-manager');
const modelManagerToggle = document.getElementById('model-manager-toggle');
const mainControls = document.getElementById('controls');
const mainControlsToggle = document.getElementById('main-controls-toggle');
const trainingLog = document.getElementById('training-log');

const MODEL_EXPORT_FORMAT_VERSION = 1;
const DATASET_EXPORT_FORMAT_VERSION = 1;
const DEFAULT_DEMO_MODEL_NAME = 'capture-breaks.json';
const DEFAULT_DEMO_MODEL_PATH = 'examples/' + DEFAULT_DEMO_MODEL_NAME;
const EXAMPLE_MODEL_MANIFEST_PATH = 'examples/models.json';
const EXAMPLE_MODEL_FILES = [
  DEFAULT_DEMO_MODEL_NAME,
  'capture-breaks-ii.json',
  'capture-breaks-iii.json',
  'demo-breaker.json',
  'demo-disco.json'
];
const LAST_MODEL_STORAGE_KEY = 'Dancing5.lastModelName';
const SETTINGS_STORE_NAME = 'settings';
const AVATAR_IMAGES_STORE_NAME = 'avatarImages';
const LAST_SESSION_SETTINGS_NAME = '__last-session__';
const HEAD_PICTURES_STORAGE_KEY = 'Dancing5.headPictures';
const AVATAR_IMAGES_FALLBACK_STORAGE_KEY = 'Dancing5.avatarImages';
const SELECTED_HEAD_PICTURE_STORAGE_KEY = 'Dancing5.selectedHeadPicture';
const HEAD_PICTURE_MANIFEST_PATH = 'pictures/pictures.json';
const FACE_IMAGE_EXTRACTION_TIMEOUT_MS = 30000;
const DEFAULT_HEAD_PICTURE = {
  name: 'jmx',
  src: 'pictures/jmx.png',
  builtIn: true
};
let builtInHeadPictures = [DEFAULT_HEAD_PICTURE];
const DEFAULT_VISUAL_SETTINGS = {
  avatarStyle: 'robot',
  avatarColor: '#3a5fad',
  avatarThickness: 1,
  avatarHeadScale: 1,
  musicReactivity: 50,
  motionAmount: 50,
  backgroundMode: 'none',
  backgroundColor: '#000000'
};
let visualSettings = Object.assign({}, DEFAULT_VISUAL_SETTINGS);
const CAMERA_BACKGROUND_MODE = 'camera';
const CAMERA_BACKGROUND_MODES = ['none', 'solid', 'gradient', 'magic', CAMERA_BACKGROUND_MODE];
let cameraBackgroundStream = null;
let cameraBackgroundRequestId = 0;
let cameraBackgroundToastTimer = null;
let cameraBackgroundFrameId = null;
const CUSTOM_HEAD_IMAGE = new Image();
let selectedHeadPictureName = DEFAULT_HEAD_PICTURE.name;
let avatarImageCache = [];
let pendingFaceImageResult = null;
let faceImageExtractionInProgress = false;

function hideLoadingSplash() {
  const splash = document.getElementById('loading-splash');
  if (!splash) return;
  splash.style.opacity = '0';
  splash.style.transition = 'opacity 220ms ease';
  setTimeout(() => {
    splash.style.display = 'none';
  }, 240);
}

function setMainControlsVisible(visible) {
  if (mainControls) mainControls.style.display = visible ? '' : 'none';
  if (visible) {
    if (avatarVisualPanel) avatarVisualPanel.style.display = 'none';
    if (modelManager) modelManager.style.display = 'none';
    if (avatarVisualToggle) avatarVisualToggle.setAttribute('aria-expanded', 'false');
    if (modelManagerToggle) modelManagerToggle.setAttribute('aria-expanded', 'false');
  }
  if (mainControlsToggle) mainControlsToggle.setAttribute('aria-expanded', visible ? 'true' : 'false');
}

function setModelManagerVisible(visible) {
  if (modelManager) modelManager.style.display = visible ? '' : 'none';
  if (visible) {
    if (avatarVisualPanel) avatarVisualPanel.style.display = 'none';
    if (mainControls) mainControls.style.display = 'none';
    if (avatarVisualToggle) avatarVisualToggle.setAttribute('aria-expanded', 'false');
    if (mainControlsToggle) mainControlsToggle.setAttribute('aria-expanded', 'false');
  }
  if (modelManagerToggle) modelManagerToggle.setAttribute('aria-expanded', visible ? 'true' : 'false');
}

function setAvatarVisualPanelVisible(visible) {
  if (avatarVisualPanel) avatarVisualPanel.style.display = visible ? 'flex' : 'none';
  if (visible) {
    if (modelManager) modelManager.style.display = 'none';
    if (mainControls) mainControls.style.display = 'none';
    if (modelManagerToggle) modelManagerToggle.setAttribute('aria-expanded', 'false');
    if (mainControlsToggle) mainControlsToggle.setAttribute('aria-expanded', 'false');
  }
  if (avatarVisualToggle) avatarVisualToggle.setAttribute('aria-expanded', visible ? 'true' : 'false');
  if (visible) flagPannel = false;
}

setModelManagerVisible(false);
setAvatarVisualPanelVisible(false);
setMainControlsVisible(true);

 
const learningRateInput = document.getElementById('learning-rate');
const learningRateValue = document.getElementById('learning-rate-value');

let validation = "sigmoid"; 
let startupDemoLoadStarted = false;
let lastSessionSaveTimer = null;
let sessionAutosaveEnabled = false;

function scheduleLastSessionSave() {
  if (!sessionAutosaveEnabled) return;
  if (lastSessionSaveTimer) clearTimeout(lastSessionSaveTimer);
  lastSessionSaveTimer = setTimeout(async () => {
    try {
      if (currentModelName) await saveModelSettings(currentModelName);
      await saveLastSession();
      updateShareUrlHash();
    } catch (error) {
      console.warn('Could not autosave settings:', error);
    }
  }, 250);
}

function getModelDisplayName(modelName) {
  return String(modelName || '').replace(/\.json$/i, '');
}

function getPromptName(message, defaultValue = '') {
  const value = prompt(message, defaultValue || '');
  if (value === null) return null;
  const trimmed = value.trim();
  return trimmed || null;
}

function getPictureDisplayName(fileName) {
  return String(fileName || '').replace(/\.(png|jpe?g|webp)$/i, '');
}

function setHeadPictureStatus(message, isError) {
  if (!avatarHeadPictureStatus) return;
  avatarHeadPictureStatus.textContent = message || '';
  avatarHeadPictureStatus.style.color = isError ? '#ff4400' : '#00cc66';
}

function setFaceImagePreviewStatus(message, isError) {
  if (!faceImagePreviewStatus) return;
  faceImagePreviewStatus.textContent = message || '';
  faceImagePreviewStatus.style.color = isError ? '#ff4400' : '#00cc66';
}

function setFaceImageProcessingVisible(visible) {
  if (!faceImageProcessingOverlay) return;
  faceImageProcessingOverlay.classList.toggle('is-visible', !!visible);
  faceImageProcessingOverlay.setAttribute('aria-hidden', visible ? 'false' : 'true');
}

function normalizeAvatarImageRecord(record) {
  if (!record || !record.dataUrl) return null;
  const id = record.id || `avatar-head-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return {
    id,
    name: String(record.name || id).trim() || id,
    dataUrl: record.dataUrl,
    width: parseInt(record.width, 10) || 0,
    height: parseInt(record.height, 10) || 0,
    createdAt: record.createdAt || new Date().toISOString(),
    source: record.source || 'face-hair-cutout-js',
    metadata: record.metadata || {}
  };
}

function readStoredHeadPictures() {
  try {
    const saved = JSON.parse(localStorage.getItem(HEAD_PICTURES_STORAGE_KEY) || '[]');
    return Array.isArray(saved)
      ? saved.filter(item => item && item.name && item.src)
      : [];
  } catch (error) {
    console.warn('Could not read saved head pictures:', error);
    return [];
  }
}

function writeStoredHeadPictures(pictures) {
  try {
    localStorage.setItem(HEAD_PICTURES_STORAGE_KEY, JSON.stringify(pictures));
  } catch (error) {
    console.warn('Could not save head picture. The image may be too large for localStorage:', error);
    alert('This picture is too large to save locally. Try a smaller PNG or JPG.');
  }
}

function readFallbackAvatarImages() {
  try {
    const saved = JSON.parse(localStorage.getItem(AVATAR_IMAGES_FALLBACK_STORAGE_KEY) || '[]');
    return Array.isArray(saved)
      ? saved.map(normalizeAvatarImageRecord).filter(Boolean)
      : [];
  } catch (error) {
    console.warn('Could not read fallback avatar images:', error);
    return [];
  }
}

function writeFallbackAvatarImages(records) {
  localStorage.setItem(AVATAR_IMAGES_FALLBACK_STORAGE_KEY, JSON.stringify(records));
}

async function readAllAvatarImageRecords() {
  const readyDb = await waitForDbReady().catch(() => null);
  if (!readyDb || !readyDb.objectStoreNames.contains(AVATAR_IMAGES_STORE_NAME)) {
    return readFallbackAvatarImages();
  }

  return new Promise(resolve => {
    const transaction = readyDb.transaction([AVATAR_IMAGES_STORE_NAME], 'readonly');
    const objectStore = transaction.objectStore(AVATAR_IMAGES_STORE_NAME);
    const request = objectStore.getAll();
    request.onsuccess = event => resolve((event.target.result || []).map(normalizeAvatarImageRecord).filter(Boolean));
    request.onerror = event => {
      console.warn('Could not read avatar images from IndexedDB:', event.target.error);
      resolve(readFallbackAvatarImages());
    };
  });
}

async function writeAvatarImageRecord(record) {
  const normalized = normalizeAvatarImageRecord(record);
  if (!normalized) throw new Error('The avatar image record is invalid.');

  const readyDb = await waitForDbReady().catch(() => null);
  if (!readyDb || !readyDb.objectStoreNames.contains(AVATAR_IMAGES_STORE_NAME)) {
    const records = readFallbackAvatarImages().filter(item => item.id !== normalized.id);
    records.push(normalized);
    writeFallbackAvatarImages(records);
    return normalized;
  }

  return new Promise((resolve, reject) => {
    const transaction = readyDb.transaction([AVATAR_IMAGES_STORE_NAME], 'readwrite');
    const objectStore = transaction.objectStore(AVATAR_IMAGES_STORE_NAME);
    const request = objectStore.put(normalized);
    request.onsuccess = () => resolve(normalized);
    request.onerror = event => reject(event.target.error);
  });
}

async function readAvatarImageRecord(id) {
  if (!id) return null;
  const readyDb = await waitForDbReady().catch(() => null);
  if (!readyDb || !readyDb.objectStoreNames.contains(AVATAR_IMAGES_STORE_NAME)) {
    return readFallbackAvatarImages().find(item => item.id === id) || null;
  }

  return new Promise(resolve => {
    const transaction = readyDb.transaction([AVATAR_IMAGES_STORE_NAME], 'readonly');
    const objectStore = transaction.objectStore(AVATAR_IMAGES_STORE_NAME);
    const request = objectStore.get(id);
    request.onsuccess = event => resolve(normalizeAvatarImageRecord(event.target.result) || null);
    request.onerror = event => {
      console.warn('Could not read avatar image from IndexedDB:', event.target.error);
      resolve(readFallbackAvatarImages().find(item => item.id === id) || null);
    };
  });
}

async function deleteAvatarImageRecord(id) {
  if (!id) return false;
  const readyDb = await waitForDbReady().catch(() => null);
  if (!readyDb || !readyDb.objectStoreNames.contains(AVATAR_IMAGES_STORE_NAME)) {
    const records = readFallbackAvatarImages();
    const nextRecords = records.filter(item => item.id !== id);
    if (nextRecords.length === records.length) return false;
    writeFallbackAvatarImages(nextRecords);
    return true;
  }

  return new Promise((resolve, reject) => {
    const transaction = readyDb.transaction([AVATAR_IMAGES_STORE_NAME], 'readwrite');
    const objectStore = transaction.objectStore(AVATAR_IMAGES_STORE_NAME);
    const request = objectStore.delete(id);
    request.onsuccess = () => resolve(true);
    request.onerror = event => reject(event.target.error);
  });
}

async function readSelectedAvatarImageForExport() {
  const selectedRecord = avatarImageCache.find(item => item.id === selectedHeadPictureName) ||
    await readAvatarImageRecord(selectedHeadPictureName);
  return selectedRecord || null;
}

async function refreshAvatarImageCache() {
  avatarImageCache = await readAllAvatarImageRecords();
  populateHeadPictureSelect();
  return avatarImageCache;
}

function getHeadPictures() {
  const stored = readStoredHeadPictures();
  const byName = new Map();
  builtInHeadPictures.forEach(item => byName.set(item.name, item));
  stored.forEach(item => byName.set(item.name, item));
  avatarImageCache.forEach(item => {
    byName.set(item.id, {
      name: item.name,
      value: item.id,
      src: item.dataUrl,
      dataUrl: item.dataUrl,
      width: item.width,
      height: item.height,
      createdAt: item.createdAt,
      source: item.source,
      metadata: item.metadata,
      storedAvatarImage: true
    });
  });
  return Array.from(byName.values());
}

async function loadBuiltInHeadPictures() {
  try {
    const response = await fetch(HEAD_PICTURE_MANIFEST_PATH, { cache: 'no-store' });
    if (!response.ok) throw new Error(`${HEAD_PICTURE_MANIFEST_PATH} was not found.`);

    const files = await response.json();
    if (!Array.isArray(files)) throw new Error(`${HEAD_PICTURE_MANIFEST_PATH} must be a JSON array.`);

    builtInHeadPictures = files
      .map(fileName => String(fileName || '').trim())
      .filter(fileName => /\.(png|jpe?g)$/i.test(fileName))
      .map(fileName => ({
        name: getPictureDisplayName(fileName),
        src: `pictures/${fileName}`,
        builtIn: true
      }));

    if (!builtInHeadPictures.some(item => item.name === DEFAULT_HEAD_PICTURE.name)) {
      builtInHeadPictures.unshift(DEFAULT_HEAD_PICTURE);
    }
  } catch (error) {
    console.warn('Dancing5 picture manifest unavailable; using fallback picture list.', error);
    builtInHeadPictures = [DEFAULT_HEAD_PICTURE];
  }
}

function rememberSelectedHeadPicture(name) {
  try {
    localStorage.setItem(SELECTED_HEAD_PICTURE_STORAGE_KEY, name);
  } catch (error) {
    console.warn('Could not save selected head picture:', error);
  }
}

function setCustomHeadPicture(name) {
  const pictures = getHeadPictures();
  const picture = pictures.find(item => item.value === name || item.id === name || item.name === name) || DEFAULT_HEAD_PICTURE;
  selectedHeadPictureName = picture.value || picture.id || picture.name;
  CUSTOM_HEAD_IMAGE.src = picture.dataUrl || picture.src;
  rememberSelectedHeadPicture(selectedHeadPictureName);
  if (avatarHeadPictureSelect) avatarHeadPictureSelect.value = selectedHeadPictureName;
}

function populateHeadPictureSelect() {
  if (!avatarHeadPictureSelect) return;

  const previousValue = selectedHeadPictureName || DEFAULT_HEAD_PICTURE.name;
  avatarHeadPictureSelect.innerHTML = '';

  getHeadPictures().forEach(picture => {
    const option = document.createElement('option');
    option.value = picture.value || picture.id || picture.name;
    option.textContent = picture.name;
    avatarHeadPictureSelect.appendChild(option);
  });

  const hasPrevious = Array.from(avatarHeadPictureSelect.options).some(option => option.value === previousValue);
  avatarHeadPictureSelect.value = hasPrevious ? previousValue : DEFAULT_HEAD_PICTURE.name;
}

function initializeHeadPictureSelect() {
  populateHeadPictureSelect();
  let savedName = DEFAULT_HEAD_PICTURE.name;
  try {
    savedName = localStorage.getItem(SELECTED_HEAD_PICTURE_STORAGE_KEY) || DEFAULT_HEAD_PICTURE.name;
  } catch (error) {
    console.warn('Could not read selected head picture:', error);
  }
  setCustomHeadPicture(savedName);
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('The picture could not be loaded.'));
    reader.readAsDataURL(file);
  });
}

function withTimeout(promise, timeoutMs, message) {
  let timeoutId = null;
  const timeoutPromise = new Promise((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error(message)), timeoutMs);
  });

  return Promise.race([promise, timeoutPromise])
    .finally(() => {
      if (timeoutId) clearTimeout(timeoutId);
    });
}

function openFaceImagePreview(file, result, originalDataUrl) {
  pendingFaceImageResult = {
    file,
    result,
    originalDataUrl
  };
  if (faceImageOriginalPreview) faceImageOriginalPreview.src = originalDataUrl || '';
  if (faceImageCutoutPreview) faceImageCutoutPreview.src = result.dataUrl;
  if (faceImageNameInput) {
    faceImageNameInput.value = getPictureDisplayName(file && file.name ? file.name : '') || 'avatar-head';
    setTimeout(() => faceImageNameInput.focus(), 0);
  }
  setFaceImagePreviewStatus(`${result.width || '?'} x ${result.height || '?'} transparent PNG ready.`, false);
  if (faceImagePreviewModal) {
    faceImagePreviewModal.classList.add('is-visible');
    faceImagePreviewModal.setAttribute('aria-hidden', 'false');
  }
}

function closeFaceImagePreview() {
  pendingFaceImageResult = null;
  if (faceImagePreviewModal) {
    faceImagePreviewModal.classList.remove('is-visible');
    faceImagePreviewModal.setAttribute('aria-hidden', 'true');
  }
  if (faceImageOriginalPreview) faceImageOriginalPreview.removeAttribute('src');
  if (faceImageCutoutPreview) faceImageCutoutPreview.removeAttribute('src');
  setFaceImagePreviewStatus('', false);
}

async function savePendingFaceImage() {
  if (!pendingFaceImageResult || !pendingFaceImageResult.result) return;

  const cleanName = String(faceImageNameInput && faceImageNameInput.value ? faceImageNameInput.value : '')
    .trim()
    .replace(/\s+/g, ' ');
  if (!cleanName) {
    setFaceImagePreviewStatus('Enter a name before saving.', true);
    return;
  }

  const result = pendingFaceImageResult.result;
  const record = {
    id: `avatar-head-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: cleanName,
    dataUrl: result.dataUrl,
    width: result.width,
    height: result.height,
    createdAt: new Date().toISOString(),
    source: 'face-hair-cutout-js',
    metadata: Object.assign({}, result.metadata || {}, {
      originalFileName: pendingFaceImageResult.file ? pendingFaceImageResult.file.name : null,
      originalFileType: pendingFaceImageResult.file ? pendingFaceImageResult.file.type : null
    })
  };

  try {
    setFaceImagePreviewStatus('Saving...', false);
    const saved = await writeAvatarImageRecord(record);
    await refreshAvatarImageCache();
    setCustomHeadPicture(saved.id);
    if (avatarStyleSelect) {
      avatarStyleSelect.value = 'myHead';
      readVisualSettingsFromControls();
    }
    scheduleLastSessionSave();
    setHeadPictureStatus(`Saved "${saved.name}".`, false);
    closeFaceImagePreview();
  } catch (error) {
    console.error('Could not save avatar head image:', error);
    setFaceImagePreviewStatus(`Save failed: ${error.message || error}`, true);
  }
}

function downloadPendingFaceImage() {
  if (!pendingFaceImageResult || !pendingFaceImageResult.result) return;
  const name = safeFilePart(faceImageNameInput && faceImageNameInput.value ? faceImageNameInput.value : 'avatar-head');
  const link = document.createElement('a');
  link.href = pendingFaceImageResult.result.dataUrl;
  link.download = `${name}.png`;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

async function deleteSelectedAvatarHeadImage() {
  if (!avatarHeadPictureSelect) return;
  const selectedId = avatarHeadPictureSelect.value || selectedHeadPictureName;
  const picture = getHeadPictures().find(item => item.value === selectedId || item.id === selectedId || item.name === selectedId);

  if (!picture || !picture.storedAvatarImage) {
    setHeadPictureStatus('Only added avatar heads can be deleted.', true);
    return;
  }

  if (!confirm(`Delete avatar head "${picture.name}"?`)) return;

  try {
    if (avatarHeadPictureDeleteBtn) avatarHeadPictureDeleteBtn.disabled = true;
    await deleteAvatarImageRecord(selectedId);
    selectedHeadPictureName = DEFAULT_HEAD_PICTURE.name;
    rememberSelectedHeadPicture(selectedHeadPictureName);
    await refreshAvatarImageCache();
    setCustomHeadPicture(DEFAULT_HEAD_PICTURE.name);
    scheduleLastSessionSave();
    setHeadPictureStatus(`Deleted "${picture.name}".`, false);
  } catch (error) {
    console.error('Could not delete avatar head image:', error);
    setHeadPictureStatus(`Delete failed: ${error.message || error}`, true);
  } finally {
    if (avatarHeadPictureDeleteBtn) avatarHeadPictureDeleteBtn.disabled = false;
  }
}

async function saveUploadedHeadPicture(file) {
  if (!file) return;
  if (faceImageExtractionInProgress) {
    setHeadPictureStatus('Image treatment is already running.', false);
    return;
  }
  if (!/^image\/(png|jpeg|webp)$/.test(file.type || '')) {
    setHeadPictureStatus('Invalid file. Choose a PNG, JPG, or WebP image.', true);
    return;
  }

  const adapter = window.FaceHairCutoutAdapter;
  if (!adapter || typeof adapter.processUploadedFaceImage !== 'function') {
    setHeadPictureStatus('The face-hair-cutout-js adapter is not loaded.', true);
    return;
  }

  try {
    faceImageExtractionInProgress = true;
    if (avatarHeadPictureUploadBtn) avatarHeadPictureUploadBtn.disabled = true;
    if (avatarHeadPictureSelect) avatarHeadPictureSelect.disabled = true;
    setFaceImageProcessingVisible(true);
    setHeadPictureStatus('Extracting face and hair...', false);
    const originalDataUrl = await readFileAsDataUrl(file);
    const result = await withTimeout(
      adapter.processUploadedFaceImage(file),
      FACE_IMAGE_EXTRACTION_TIMEOUT_MS,
      'Impossible to detour this picture. Try a smaller or clearer portrait image.'
    );
    if (!result || !result.dataUrl) {
      setHeadPictureStatus('Extraction failed: no cutout was returned.', true);
      return;
    }
    setHeadPictureStatus('Review the extracted head before saving.', false);
    openFaceImagePreview(file, result, originalDataUrl);
  } catch (error) {
    console.error('Face image extraction failed:', error);
    setHeadPictureStatus(error.message || 'Extraction failed.', true);
  } finally {
    faceImageExtractionInProgress = false;
    if (avatarHeadPictureUploadBtn) avatarHeadPictureUploadBtn.disabled = false;
    if (avatarHeadPictureSelect) avatarHeadPictureSelect.disabled = false;
    setFaceImageProcessingVisible(false);
  }
}

function readUrlShareState() {
  const rawHash = window.location.hash ? window.location.hash.slice(1) : '';
  if (!rawHash) return null;

  const params = new URLSearchParams(rawHash);
  if (![...params.keys()].length) return null;

  const numberValue = key => {
    const value = parseFloat(params.get(key));
    return Number.isFinite(value) ? value : null;
  };

  const state = {
    modelName: params.get('model') || null,
    headPictureName: params.get('head') || null,
    visual: {},
    camera: {}
  };

  if (params.get('style')) state.visual.avatarStyle = params.get('style');
  if (params.get('color')) state.visual.avatarColor = params.get('color');
  if (params.get('thick')) state.visual.avatarThickness = numberValue('thick');
  if (params.get('headScale')) state.visual.avatarHeadScale = numberValue('headScale');
  if (params.get('react')) state.visual.musicReactivity = numberValue('react');
  if (params.get('motion')) state.visual.motionAmount = numberValue('motion');
  if (params.get('bg')) state.visual.backgroundMode = params.get('bg');
  if (params.get('bgc')) state.visual.backgroundColor = params.get('bgc');
  if (params.get('zoom')) state.camera.zoom = numberValue('zoom');

  return state;
}

function applyUrlShareState(state) {
  if (!state) return;

  if (state.headPictureName) setCustomHeadPicture(state.headPictureName);
  if (state.visual && Object.keys(state.visual).length) applyVisualSettings(state.visual);
  if (state.headPictureName) setCustomHeadPicture(state.headPictureName);
  if (typeof state.camera.zoom === 'number') {
    updateZoom(state.camera.zoom);
    const slider = document.getElementById('zoom-slider');
    if (slider) slider.value = state.camera.zoom;
  }
}

function updateShareUrlHash() {
  const params = new URLSearchParams();
  if (currentModelName) params.set('model', currentModelName);
  params.set('style', visualSettings.avatarStyle);
  params.set('head', selectedHeadPictureName);
  params.set('color', visualSettings.avatarColor);
  params.set('thick', visualSettings.avatarThickness);
  params.set('headScale', visualSettings.avatarHeadScale);
  params.set('react', visualSettings.musicReactivity);
  params.set('motion', visualSettings.motionAmount);
  params.set('bg', visualSettings.backgroundMode);
  params.set('bgc', visualSettings.backgroundColor);
  params.set('zoom', zoom);
  history.replaceState(null, '', `${window.location.pathname}${window.location.search}#${params.toString()}`);
}
 
// learningRateInput.addEventListener('input', updateLearningRateDisplay);

// function updateLearningRateDisplay() {
 
  // learningRateValue.textContent = parseFloat(learningRateInput.value).toFixed(4);
// }

/////////////////////////////


// À mettre une fois à l'init du canvas, avant tout drawRobotBoy
const dpr = window.devicePixelRatio || 1;
let currentAvatarCanvasLayout = null;

function resizeAvatarCanvasForDisplay() {
  const targetWidth = Math.max(1, Math.round(canvasElement.clientWidth * dpr));
  const targetHeight = Math.max(1, Math.round(canvasElement.clientHeight * dpr));
  if (canvasElement.width !== targetWidth || canvasElement.height !== targetHeight) {
    canvasElement.width = targetWidth;
    canvasElement.height = targetHeight;
  }
  canvasCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function setAvatarCanvasLayout(layoutName) {
  const targetLayout = 'fullscreen';
  if (currentAvatarCanvasLayout !== targetLayout) {
    canvasElement.style.width = '100%';
    canvasElement.style.height = '100%';
    canvasElement.style.top = '0';
    canvasElement.style.right = '0';
    currentAvatarCanvasLayout = targetLayout;
  }
  resizeAvatarCanvasForDisplay();
}

setAvatarCanvasLayout('normal');

function clearAvatarCanvas() {
  canvasCtx.save();
  canvasCtx.setTransform(1, 0, 0, 1, 0, 0);
  canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);
  canvasCtx.restore();
}

function showCameraBackgroundStatus(message) {
  if (!cameraBackgroundStatus) return;
  cameraBackgroundStatus.textContent = message || '';
  cameraBackgroundStatus.classList.toggle('is-visible', Boolean(message));
  if (cameraBackgroundToastTimer) clearTimeout(cameraBackgroundToastTimer);
  if (message) {
    cameraBackgroundToastTimer = setTimeout(() => {
      cameraBackgroundStatus.textContent = '';
      cameraBackgroundStatus.classList.remove('is-visible');
    }, 4200);
  }
}

function getCameraBackgroundConstraints() {
  const userAgent = navigator.userAgent || '';
  const coarseSmallScreen = window.matchMedia &&
    window.matchMedia('(pointer: coarse) and (max-width: 900px)').matches;
  const isLikelyMobile = Boolean(
    (navigator.userAgentData && navigator.userAgentData.mobile) ||
    /Android|iPhone|iPad|iPod|Mobile/i.test(userAgent) ||
    coarseSmallScreen
  );
  return {
    audio: false,
    video: isLikelyMobile
      ? { facingMode: { ideal: 'environment' } }
      : true
  };
}

function stopCameraBackground() {
  cameraBackgroundRequestId++;
  if (cameraBackgroundFrameId) {
    cancelAnimationFrame(cameraBackgroundFrameId);
    cameraBackgroundFrameId = null;
  }
  if (cameraBackgroundStream) {
    cameraBackgroundStream.getTracks().forEach(track => track.stop());
    cameraBackgroundStream = null;
  }
  if (cameraBackgroundVideo) {
    cameraBackgroundVideo.pause();
    cameraBackgroundVideo.removeAttribute('src');
    cameraBackgroundVideo.srcObject = null;
  }
}

function drawCameraBackground() {
  if (!cameraBackgroundVideo || !cameraBackgroundStream || cameraBackgroundVideo.readyState < 2) {
    clearAvatarCanvas();
    return;
  }

  clearAvatarCanvas();

  const canvasWidth = canvasElement.clientWidth;
  const canvasHeight = canvasElement.clientHeight;
  const videoWidth = cameraBackgroundVideo.videoWidth || canvasWidth;
  const videoHeight = cameraBackgroundVideo.videoHeight || canvasHeight;
  const scale = Math.max(canvasWidth / videoWidth, canvasHeight / videoHeight);
  const drawWidth = videoWidth * scale;
  const drawHeight = videoHeight * scale;
  const drawX = (canvasWidth - drawWidth) / 2;
  const drawY = (canvasHeight - drawHeight) / 2;

  canvasCtx.drawImage(cameraBackgroundVideo, drawX, drawY, drawWidth, drawHeight);
}

function tickCameraBackground() {
  if (visualSettings.backgroundMode !== CAMERA_BACKGROUND_MODE || !cameraBackgroundStream) {
    cameraBackgroundFrameId = null;
    return;
  }
  requestAvatarRedraw();
  cameraBackgroundFrameId = requestAnimationFrame(tickCameraBackground);
}

async function startCameraBackground(fallbackMode) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !cameraBackgroundVideo) {
    showCameraBackgroundStatus('Camera unavailable. Reverted background.');
    applyVisualSettings(Object.assign({}, visualSettings, { backgroundMode: fallbackMode || DEFAULT_VISUAL_SETTINGS.backgroundMode }));
    requestAvatarRedraw();
    return;
  }

  const requestId = ++cameraBackgroundRequestId;
  try {
    stopCameraBackground();
    cameraBackgroundRequestId = requestId;
    const stream = await navigator.mediaDevices.getUserMedia(getCameraBackgroundConstraints());
    if (requestId !== cameraBackgroundRequestId || visualSettings.backgroundMode !== CAMERA_BACKGROUND_MODE) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    cameraBackgroundStream = stream;
    cameraBackgroundVideo.srcObject = stream;
    await cameraBackgroundVideo.play();
    showCameraBackgroundStatus('');
    if (!cameraBackgroundFrameId) cameraBackgroundFrameId = requestAnimationFrame(tickCameraBackground);
    requestAvatarRedraw();
  } catch (error) {
    console.warn('Camera background unavailable:', error);
    stopCameraBackground();
    showCameraBackgroundStatus('Camera permission unavailable. Reverted background.');
    applyVisualSettings(Object.assign({}, visualSettings, { backgroundMode: fallbackMode || DEFAULT_VISUAL_SETTINGS.backgroundMode }));
    requestAvatarRedraw();
    scheduleLastSessionSave();
  }
}

// Get the DOM elements
const learnTimeInput = document.getElementById('learn-time');
const learnTimeValue = document.getElementById('learn-time-value');
  let timeLearn = 7;
 
// Update learning time display
 learnTimeInput.addEventListener('input', updateLearnTimeDisplay);

function updateLearnTimeDisplay() {
  // Get the input value in minutes
  const learnTimeMinutes = parseFloat(learnTimeInput.value);
  let timeString = '';
   timeLearn = 0; // Result in seconds

  // Handle the different ranges based on thirds
  const maxMinutes = 1440;
  const firstThird = maxMinutes / 3; // 480 minutes
  const secondThird = 2 * maxMinutes / 3; // 960 minutes

  if (learnTimeMinutes <= firstThird) {
    // First third: map value to seconds (1-59 seconds)
    const mappedValue = mapValue(learnTimeMinutes, 0, firstThird, 1, 59);
    timeString = `${mappedValue}s`;
    timeLearn = mappedValue;
  } else if (learnTimeMinutes <= secondThird) {
    // Second third: map value to minutes (1-59 minutes)
    const mappedValue = mapValue(learnTimeMinutes, firstThird, secondThird, 1, 59);
    timeString = `${mappedValue}m`;
    timeLearn = mappedValue * 60;
  } else {
    // Last third: map value to hours (1-24 hours)
    const mappedValue = mapValue(learnTimeMinutes, secondThird, maxMinutes, 1, 24);
    timeString = `${mappedValue}h`;
    timeLearn = mappedValue * 3600;
  }

  // Update the displayed value
  learnTimeValue.textContent = timeString;
  scheduleLastSessionSave();
  //console.log('Result Value in Seconds:', timeLearn); // Log result value in seconds for debugging
}

// Utility function to map a value from one range to another
function mapValue(value, inMin, inMax, outMin, outMax) {
  return Math.floor(((value - inMin) * (outMax - outMin)) / (inMax - inMin) + outMin);
}

// Set initial display value
updateLearnTimeDisplay();



////////////////////////////////

const validationSelect = document.getElementById('validation-select');
  const validations = ['sigmoid', 'tanh', 'relu', 'leaky-relu', 'softmax'];

// Populate validation select options
function populateValidationOptions() {

  validations.forEach(validation => {
    const option = document.createElement('option');
    option.value = validation;
    option.textContent = validation;
    validationSelect.appendChild(option);
  });
}

// Call the function to populate the select element
populateValidationOptions();

// Handle validation select change
validationSelect.addEventListener('change', updateValidationSelection);

function updateValidationSelection(event) {
  validation = event.target.value;
  scheduleLastSessionSave();
}
//////////////////////////////////

 

var trainSelect = document.getElementById('train-select');
trainSelect.addEventListener('change', updateDataSelection);

const bundledDatasets = new Map([
  ['builtin:capture-breaks-ii', { name: 'Capture Breaks II', count: 10000, file: 'capture-breaks-ii.dataset.json' }],
  ['builtin:capture-breaks-iii', { name: 'Capture Breaks III', count: 18280, file: 'capture-breaks-iii.dataset.json' }]
]);

let pendingDatasetRequest = null;
async function updateDataSelection() {
  const selected = trainSelect.value;
  pendingDatasetRequest?.abort();
  pendingDatasetRequest = null;
  trainModelBtn.disabled = false;
  const entry = bundledDatasets.get(selected);
  if (!entry) {
    if (!selected.startsWith('new:')) loadTrainData(selected);
    return;
  }
  const request = new AbortController();
  pendingDatasetRequest = request;
  trainModelBtn.disabled = true;
  setDatasetJsonStatus('Loading ' + entry.name + '…', false);
  try {
    const response = await fetch('datasets/' + entry.file, { signal: request.signal });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const exported = await response.json();
    if (trainSelect.value !== selected || request.signal.aborted) return;
    validateDatasetExport(exported);
    trainingData = exported.dataset.data;
    dataName = exported.dataset.name;
    document.getElementById('moncount').textContent = String(trainingData.length);
    setDatasetJsonStatus('Loaded ' + entry.name + ' · ' + trainingData.length.toLocaleString() + ' examples', false);
  } catch (error) {
    if (trainSelect.value !== selected || request.signal.aborted) return;
    trainSelect.selectedIndex = -1;
    setDatasetJsonStatus('Could not load ' + entry.name + ': ' + error.message, true);
  } finally {
    if (pendingDatasetRequest === request) {
      pendingDatasetRequest = null;
      trainModelBtn.disabled = false;
    }
  }
}

function loadTrainData(tID) {
	const trainId = parseInt(tID, 10);
	if (!Number.isFinite(trainId)) return;
    const transaction = db.transaction(['datas'], 'readonly');
    const objectStore = transaction.objectStore('datas');
    const request = objectStore.get(trainId);

    request.onsuccess = function(event) {
        const data = event.target.result;
        if (data && trainSelect.value === String(trainId)) {
            trainingData = data.data;
			dataName = data.name;
			
          console.log('Training data loaded:', trainingData);			
			document.getElementById('moncount').textContent = trainingData.length;

        } else {
            console.error('Training data not found.');
        }
    };

    request.onerror = function(event) {
        console.error('Error loading training data:', event.target.errorCode);
    };
}

function selectDatasetInUi(datasetId, datasetName) {
	const datasetSelect = document.getElementById('train-select');
	if (!datasetSelect || !datasetName) return;

	const optionValue = datasetId == null ? `new:${datasetName}` : String(datasetId);
	let option = Array.from(datasetSelect.options).find(item => item.value === optionValue);
	if (!option) {
		option = document.createElement('option');
		option.value = optionValue;
		option.textContent = datasetName;
		datasetSelect.appendChild(option);
	}

	option.textContent = datasetName;
	datasetSelect.value = optionValue;
}
 
 
////////////

const hiddenLayersContainer = document.getElementById('hidden-layers-container');


function populateHiddenLayerOptions() {
  hiddenLayersContainer.style.display = 'flex';
  hiddenLayersContainer.style.gap = '10px';

  for (let i = 1; i <= 4; i++) {
    const hiddenLayerDiv = document.createElement('div');
    hiddenLayerDiv.className = `hidden-layer hidden-layer-${i}`;

 

    const select = document.createElement('select');
    select.id = `hidden-layer-${i}`;
    for (let j = 0; j <= 128; j++) {
      const option = document.createElement('option');
      option.value = j;
      option.textContent = j;
      select.appendChild(option);
    }

 
    hiddenLayerDiv.appendChild(select);
    hiddenLayersContainer.appendChild(hiddenLayerDiv);
  }
}

// Call the function to populate hidden layer options
populateHiddenLayerOptions();


 let hiddenLayers = []; 
    // Update hidden layer configuration on change
    document.getElementById('hidden-layers-container').addEventListener('change', updateHiddenLayers);

function updateHiddenLayers() {
      const hiddenLayerSelects = document.querySelectorAll('#hidden-layers-container select');
        hiddenLayers = [];
      hiddenLayerSelects.forEach(select => {
        const value = parseInt(select.value, 10);
        if (value > 0) {
          hiddenLayers.push(value);
        }
      });
      console.log('Updated Hidden Layers:', hiddenLayers); // For debugging
      // Assuming a global `network` object to set hidden layers
      if (typeof network !== 'undefined' && network !== null) {
      // network.hiddenLayers = hiddenLayers;
      }
      scheduleLastSessionSave();
} 


// Event listeners
  createModelBtn.addEventListener('click', createNewModel);
  if (deleteModelBtn) deleteModelBtn.addEventListener('click', deleteSelectedModel);
  saveModelBtn.addEventListener('click', saveModel);  
  if (exportModelJsonBtn) exportModelJsonBtn.addEventListener('click', exportCurrentModelJson);
  if (importModelJsonBtn && importModelJsonInput) {
    importModelJsonBtn.addEventListener('click', () => importModelJsonInput.click());
    importModelJsonInput.addEventListener('change', importModelJsonFile);
  }
  if (exportDatasetJsonBtn) exportDatasetJsonBtn.addEventListener('click', exportCurrentDatasetJson);
  if (importDatasetJsonBtn && importDatasetJsonInput) {
    importDatasetJsonBtn.addEventListener('click', () => importDatasetJsonInput.click());
    importDatasetJsonInput.addEventListener('change', importDatasetJsonFile);
  }
  if (loadDemoModelBtn) loadDemoModelBtn.addEventListener('click', loadDemoModelJson);
  if (avatarHeadPictureDeleteBtn) avatarHeadPictureDeleteBtn.addEventListener('click', deleteSelectedAvatarHeadImage);
  if (avatarVisualToggle && avatarVisualPanel) {
    avatarVisualToggle.addEventListener('click', () => {
      setAvatarVisualPanelVisible(avatarVisualPanel.style.display === 'none');
    });
  }
  if (modelManagerToggle && modelManager) {
    modelManagerToggle.addEventListener('click', () => {
      setModelManagerVisible(modelManager.style.display === 'none');
    });
  }
  if (mainControlsToggle && mainControls) {
    mainControlsToggle.addEventListener('click', () => {
      setMainControlsVisible(mainControls.style.display === 'none');
    });
  }
  
   saveDataBtn.addEventListener('click', saveData); 
  
//  .addEventListener('click', saveDataModel);
// trainModelBtn.addEventListener('click', trainModel);

 
// downloadModelBtn.addEventListener('click', downloadModel);
// modelSelect.addEventListener('change', selectModel);
 
// function init() {
  // loadModels();
  // updateModelSelect();
// }

// init();

function hasUprightHead(landmarks, leftShoulder, rightShoulder) {
  const noseY = landmarks?.[0]?.y;
  const leftY = landmarks?.[leftShoulder]?.y;
  const rightY = landmarks?.[rightShoulder]?.y;
  return Number.isFinite(noseY) && Number.isFinite(leftY) && Number.isFinite(rightY)
    && noseY < Math.min(leftY, rightY);
}

function onResults(results) {
    capturePose = null;
    if (!results.poseLandmarks) {
       // console.log('No pose landmarks detected');
        return;
    }
	 
    const sourceLandmarks = getPoseLandmarksForCurrentInput(results.poseLandmarks);
	
    let okpos = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];  
    let len = okpos.length;
    allPos = [];
    let flagNan = false;
	
	let tete = 0;
	let pied =0;
	
    for (let i = 0; i < len; i++) {
        let landmark = sourceLandmarks[okpos[i]];

        // Check if landmark.x or landmark.y is NaN
        if (!landmark || isNaN(landmark.x) || isNaN(landmark.y) || isNaN(landmark.z )) {
            //console.log(`NaN detected at landmark ${okpos[i]}:`, landmark);
            flagNan = true;
            break; // Optionally break if you want to stop processing further landmarks
        }
		
		if( i ==0 )tete = landmark.y;
		else if( i == 12 ) pied = landmark.y;
		
		
		//if( pied == 0 && tete == 0)


        allPos.push({
          x: landmark.x,
          y: landmark.y,
          z: landmark.z,
          visibility: landmark.visibility
        });
    }
	
	
    if (flagNan) {
        const quality = poseQualityGate.reject('invalid landmark values');
        allPos = quality.previewPose || [];
        return; // Exit the function if NaN is detected
    }

	if(tete <= 0 || pied >= 1 || pied <= 0 || tete >= 1){
        const quality = poseQualityGate.reject('body outside video bounds');
        allPos = quality.previewPose || [];
        return;
    }

    const quality = poseQualityGate.assess(allPos);
    if (!quality.ok) {
        allPos = quality.previewPose || [];
        return;
    }

    const upright = hasUprightHead(sourceLandmarks, 11, 12)
        && hasUprightHead(results.poseWorldLandmarks, 11, 12);
    allPos = poseCaptureNormalizer.normalize(allPos);
    if (upright && hasUprightHead(allPos, 1, 2)) capturePose = allPos;
    poseQualityGate.acceptPreviewPose(allPos);
	
    thisrun++;
}


const pose = new Pose({
  locateFile: (file) =>
    `https://cdn.jsdelivr.net/npm/@mediapipe/pose@0.5.1675469404/${file}`
});


pose.setOptions({
    modelComplexity: 1,
    smoothLandmarks: true,
    enableSegmentation: true,
    smoothSegmentation: true,
    minDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5,
    num_poses: 2
});

pose.onResults(onResults);

async function processVideoFrame() {  
    if(isVideo)
	{
		if (!videoPlayer.paused && !videoPlayer.ended) {
		  if(flagLearned == 0 && isVideo == true)  await pose.send({ image: videoPlayer });
		//    console.log("vizvideau");
			visualize(); // Call visualize function for drawing xoxo
			requestAnimationFrame(processVideoFrame);
		}  		
	}
	else
	{
		  if (!audioPlayer.paused && !audioPlayer.ended) {
 

		}  		
			visualize(); // Call visualize function for drawing xoxo
			requestAnimationFrame(processVideoFrame);		 

		
	}


}

// Check if AudioContext is running and resume it if needed
document.body.addEventListener('click', () => {
    if (audioContext && audioContext.state === 'suspended') {
        audioContext.resume().then(() => {
            console.log(`AudioContext resumed after user gesture. State: ${audioContext.state}`);
        });
    }
});


let dataArray;
	

function mapval(value, fromMin, fromMax, toMin, toMax) {
    let percentage = (value - fromMin) / (fromMax - fromMin);
    return Number(toMin + percentage * (toMax - toMin));
}
 
 
let isMicrophoneActive = false;
let microphoneStream = null; 

let analyzer = null;
let gainNode = null;
let micAnalysisGainNode = null;
let analysisGainNode = null;
let audioInputGain = 1;
let lastAudioLevelLogAt = 0;
let soundMeterBars = [];
 
 
// Track if analysis loop is running
let analysisLoopActive = false;
 
 
// Initialize or reset audio context
function initAudioContext() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audioContext;
}

function normalizeAudioInputGain(value) {
  const numberValue = parseFloat(value);
  return Number.isFinite(numberValue) ? clamp(numberValue, 0, 3) : 1;
}

function updateAudioInputGain(value) {
  audioInputGain = normalizeAudioInputGain(value);
  if (audioInputGainSlider) audioInputGainSlider.value = audioInputGain;
  if (audioInputGainValue) audioInputGainValue.textContent = audioInputGain.toFixed(2);
  if (analysisGainNode) analysisGainNode.gain.value = audioInputGain;
}

function resumeAudioContext(context, label) {
  if (!context) return Promise.resolve();

  console.log(`${label || 'AudioContext'} state: ${context.state}`);

  if (context.state === 'suspended') {
    return context.resume().then(() => {
      console.log(`${label || 'AudioContext'} resumed. State: ${context.state}`);
    });
  }

  return Promise.resolve();
}

function initSoundMeter() {
  const meter = document.getElementById("monsound");
  if (!meter) return;

  meter.innerHTML = '';
  soundMeterBars = [];

  for (let i = 0; i < 64; i++) {
    const bar = document.createElement('span');
    bar.style.display = 'block';
    bar.style.width = '2px';
    bar.style.height = '1px';
    bar.style.backgroundColor = '#00ff66';
    bar.style.opacity = '0.7';
    meter.appendChild(bar);
    soundMeterBars.push(bar);
  }
}

function updateSoundMeter(frequencyData) {
  if (!soundMeterBars.length) initSoundMeter();
  if (!soundMeterBars.length || !frequencyData) return;

  for (let i = 0; i < 64; i++) {
    const value = frequencyData[i] || 0;
    const height = Math.max(1, Math.round((value / 255) * 20));
    const hot = value > 170;
    soundMeterBars[i].style.height = `${height}px`;
    soundMeterBars[i].style.backgroundColor = hot ? '#ff2200' : '#00ff66';
  }
}

function setHumanSelectorControlsVisible(visible) {
  const controls = document.getElementById('human-selector-controls');
  if (controls) controls.style.display = visible ? '' : 'none';

  if (!visible) {
    resetHumanSelectionState();
    clearHumanOverlay();
    if (humanOverlayCanvas) humanOverlayCanvas.style.display = 'none';
  }
}

function setMicCheckboxChecked(checked) {
  const micCheckbox = document.getElementById("mic");
  if (micCheckbox) micCheckbox.checked = checked;
}
// Keep track of all media elements that have been connected
let connectedMediaElements = new Map();
let currentMediaElement = null;

// Initialize media element source
function initVideoAudio(mediaPlayer) {
  if (!mediaPlayer) {
    console.error("No media element provided");
    return;
  }

  // Initialize audio context if needed
  const context = initAudioContext();
  
  // Ensure context is running
  resumeAudioContext(context, 'Media AudioContext');

  // Check if this media element is already connected
  if (connectedMediaElements.has(mediaPlayer)) {
    console.log("Using existing connection for media element");
    const existingSource = connectedMediaElements.get(mediaPlayer);
    
    // Clean up previous connections but keep the source
    if (analyzer) {
      analyzer.disconnect();
    }
    if (analysisGainNode) {
      analysisGainNode.disconnect();
    }
    if (gainNode) {
      gainNode.disconnect();
    }
    
    // Set current media element and source
    currentMediaElement = mediaPlayer;
    source = existingSource;
    
    // Initialize analyzer with the existing source
    initAnalyzer(source);
    return;
  }

  // Clean up any previous audio connections
  cleanupAudio();
  
  // Create new connection
  try {
    source = context.createMediaElementSource(mediaPlayer);
    // Store this connection for future reference
    connectedMediaElements.set(mediaPlayer, source);
    currentMediaElement = mediaPlayer;
   //  console.log("Created new MediaElementSource:", source);
    
    // Initialize analyzer with the new source
    initAnalyzer(source);
  } catch (error) {
    console.error("Error creating media source:", error);
    cleanupAudio();
  }
}

function cleanupAudio() {
  audioSessionId++;
  analysisLoopActive = false;
  renderLoopActive = false;

  if (analyzer) {
    try { analyzer.disconnect(); } catch(e) {}
    analyzer = null;
  }

  if (gainNode) {
    try { gainNode.disconnect(); } catch(e) {}
    gainNode = null;
  }

  if (analysisGainNode) {
    try { analysisGainNode.disconnect(); } catch(e) {}
    analysisGainNode = null;
  }

  if (micAnalysisGainNode) {
    try { micAnalysisGainNode.disconnect(); } catch(e) {}
    micAnalysisGainNode = null;
  }

  // Important: do not disconnect MediaElementSource here.
  // It can break reuse of <audio>/<video>.
  source = null;

  if (microphoneStream) {
    microphoneStream.getTracks().forEach(track => track.stop());
    microphoneStream = null;
  }

  currentMediaElement = null;
}


// When you want to completely clean resources (like when your app is closing)
function destroyAudioContext() {
  cleanupAudio();
  connectedMediaElements.clear();
  if (audioContext) {
    audioContext.close().then(() => {
    //  console.log("Audio context closed");
      audioContext = null;
    });
  }
}

// Modified initAnalyzer function
function initAnalyzer(source) {
  if (!source) {
    console.error("Cannot initialize analyzer: No source provided");
    return;
  }
  
  // Stop previous analysis loop
  analysisLoopActive = false;
  
  // Short delay to ensure previous loop is stopped
  setTimeout(() => {
    try { source.disconnect(); } catch(e) {}
    if (analyzer) analyzer.disconnect();
    if (analysisGainNode) analysisGainNode.disconnect();
    if (gainNode) gainNode.disconnect();
    if (micAnalysisGainNode) micAnalysisGainNode.disconnect();
    micAnalysisGainNode = null;
    analysisGainNode = null;
    
    console.log(`AudioContext state before analyser setup: ${audioContext.state}`);

    analyzer = audioContext.createAnalyser();
    analyzer.fftSize = 512;
    analyzer.smoothingTimeConstant = 0.785;

    analysisGainNode = audioContext.createGain();
    analysisGainNode.gain.value = audioInputGain;

    gainNode = audioContext.createGain();
    gainNode.gain.value = 1;

    source.connect(analysisGainNode);
    analysisGainNode.connect(analyzer);

    if (isMicrophoneActive) {
      console.log(`Mic analysis path connected with input gain ${audioInputGain.toFixed(2)}`);
    } else {
      source.connect(gainNode);
      gainNode.connect(audioContext.destination);
      console.log(`MP3 analysis path connected with input gain ${audioInputGain.toFixed(2)}`);
      console.log("MP3 playback path connected unchanged");
    }
    
    // Start the analysis loop
    analysisLoopActive = true;
    console.log("Meyda/analyser loop started");
    analyzeAudio();
  }, 100);
}




let lastBeatTime2 = 0;
let lastBeatTime = 0;

let lastBeat = 0;

let beatFlag = 0;

function analyzeAudio() {
  // Only continue if the loop is active and analyzer exists
  if (!analysisLoopActive || !analyzer) {
    console.log("Analysis loop stopped or analyzer not available");
    return; // Exit the loop
  }

  try {
    let dataArray = new Uint8Array(analyzer.frequencyBinCount);
    analyzer.getByteFrequencyData(dataArray);

    // Debug info - show what we're getting from the analyzer
    const sum = dataArray[0] + dataArray[10] + dataArray[20] + dataArray[30] + dataArray[40]+"";
	
	
	 let lowEnergy = 0;
            for (let i = 2; i < 5; i++) {
              lowEnergy += dataArray[i];
            }
            lowEnergy /= 3;

            const now = performance.now();
            const threshold = (isMicrophoneActive ? 14 : 160) / getMusicReactivityFactor();

            if (lowEnergy > threshold && now - lastBeatTime > 220) {
             //console.log("BEAT!", lowEnergy);
			  lastBeat = now - lastBeatTime; 
			  if(lastBeat > 1000)lastBeat = 1000;
              lastBeatTime = now;
			  beatFlag = 1;
            }

			
		let highEnergy = 0;
		
			
		for (let i = 6; i <= 15; i++) {
		  highEnergy += dataArray[i];
		}
		highEnergy /= 8;

	 
		const threshold2 = (isMicrophoneActive ? 12 : 140) / getMusicReactivityFactor();

		if (highEnergy > threshold2 && now - lastBeatTime2 > 270) {
		 // console.log("HIGH BEAT!", highEnergy);
		 
		  lastBeat = now - lastBeatTime; 
		  if(lastBeat > 1000)lastBeat = 1000;
		 
		  lastBeatTime2 = now;
		  
		  beatFlag = 1;
		  
		  
		}	
	
	
    updateSoundMeter(dataArray);
    if (isMicrophoneActive && now - lastAudioLevelLogAt > 1500) {
      lastAudioLevelLogAt = now;
     // console.log(`Microphone audio level low=${lowEnergy.toFixed(2)} high=${highEnergy.toFixed(2)} ctx=${audioContext ? audioContext.state : 'none'}`);
    }
    //console.log("Audio data sum:", sum); // Debug the audio data

  
    if (isPlaying === 1 || isMicrophoneActive) {
      newDt = [];
      for (let i = 0; i < 64; i++) {
        newDt.push(dataArray[i] / 255); // Normalize values to [0, 1]
      }
	  
	//  console.log(isMicrophoneActive , isVideo );

      // For microphone or audio file, we still want to use the frequency data
      if (isMicrophoneActive || !isVideo) {
        // Process audio data here as needed
     //   console.log("Processing audio data from microphone or audio file");
      }

      if (flagLearned === 0 && isVideo && beatFlag === 1) {
        beatFlag = 0;
        if (capturePose && lastrun !== thisrun) {
          lastrun = thisrun;
          recordCapturePose(newDt, capturePose, captureX10.checked);
        }
      }
    }

    // Continue the loop if still active
    if (analysisLoopActive) {
      requestAnimationFrame(analyzeAudio);
    }
  } catch (error) {
    console.error("Error in audio analysis:", error);
    console.error("Analyzer state:", analyzer ? "exists" : "null");
    analysisLoopActive = false; // Stop the loop on error
  }
}

const mediaFileInput = document.getElementById('mediaFileInput');
const videoPlayer = document.getElementById('inputVideo');
const audioPlayer = document.getElementById('inputAudio');
const humanOverlayCanvas = document.getElementById('humanOverlay');
const humanOverlayCtx = humanOverlayCanvas ? humanOverlayCanvas.getContext('2d') : null;
const humanSelectorEnabledInput = document.getElementById('enable-human-selector');
const autoSelectHumanInput = document.getElementById('auto-select-human');
const selectedHumanLabel = document.getElementById('selected-human-label');

let isVideo = null;

const PERSON_CATEGORY_NAMES = new Set(['person']);
const HUMAN_DETECTION_INTERVAL_MS = 350;
const HUMAN_CROP_MARGIN_RATIO = 0.16;
const HUMAN_SELECTION_LOST_TIMEOUT_MS = 1800;
const HUMAN_SELECTION_MAX_JUMP_RATIO = 0.45;

let humanSelectorEnabled = humanSelectorEnabledInput ? humanSelectorEnabledInput.checked : true;
let autoSelectHuman = autoSelectHumanInput ? autoSelectHumanInput.checked : true;
let lastDetectedHumans = [];
let selectedHumanId = null;
let selectedHumanBox = null;
let selectedHumanLockedByUser = false;
let lastHumanDetectionAt = 0;
let lastPoseCropSourceBox = null;
let objectDetectorWarned = false;
let nextHumanTrackId = 0;
let selectedHumanLastConfirmedAt = 0;

const selectedHumanCropCanvas = document.createElement('canvas');
const selectedHumanCropCtx = selectedHumanCropCanvas.getContext('2d');

function updateSelectedHumanLabel() {
  if (!selectedHumanLabel) return;

  if (!humanSelectorEnabled) {
    selectedHumanLabel.textContent = 'disabled';
    return;
  }

  if (!selectedHumanBox) {
    selectedHumanLabel.textContent = 'none';
    return;
  }

  const percent = Math.round((selectedHumanBox.score || 0) * 100);
  selectedHumanLabel.textContent = `${selectedHumanBox.id} ${percent}%`;
}

function clearHumanOverlay() {
  if (!humanOverlayCanvas || !humanOverlayCtx) return;
  humanOverlayCtx.clearRect(0, 0, humanOverlayCanvas.width, humanOverlayCanvas.height);
}

function clearHumanSelection() {
  selectedHumanId = null;
  selectedHumanBox = null;
  selectedHumanLockedByUser = false;
  selectedHumanLastConfirmedAt = 0;
  lastPoseCropSourceBox = null;
  updateSelectedHumanLabel();
  drawHumanBoxes();
}

window.clearHumanSelection = clearHumanSelection;

function resetHumanSelectionState() {
  lastDetectedHumans = [];
  lastHumanDetectionAt = 0;
  clearHumanSelection();
  clearHumanOverlay();
}

function resizeHumanOverlayToVideo() {
  if (!humanOverlayCanvas || !videoPlayer) return;

  if (!isVideo || videoPlayer.style.display === 'none' || !videoPlayer.videoWidth || !videoPlayer.videoHeight) {
    humanOverlayCanvas.style.display = 'none';
    clearHumanOverlay();
    return;
  }

  const rect = videoPlayer.getBoundingClientRect();
  if (!rect.width || !rect.height) return;

  humanOverlayCanvas.style.display = humanSelectorEnabled ? 'block' : 'none';
  humanOverlayCanvas.style.left = `${rect.left}px`;
  humanOverlayCanvas.style.top = `${rect.top}px`;
  humanOverlayCanvas.style.width = `${rect.width}px`;
  humanOverlayCanvas.style.height = `${rect.height}px`;
  humanOverlayCanvas.width = videoPlayer.videoWidth;
  humanOverlayCanvas.height = videoPlayer.videoHeight;
}

function drawHumanLabel(box, isSelected) {
  if (!humanOverlayCtx) return;

  const label = isSelected ? 'SELECTED' : (box.label || 'PERSON').toUpperCase();
  const scoreText = `${Math.round((box.score || 0) * 100)}%`;
  const text = `${label} ${scoreText}`;

  humanOverlayCtx.font = '16px Monaco, monospace';
  const textWidth = humanOverlayCtx.measureText(text).width;
  const labelHeight = 20;
  const labelWidth = textWidth + 12;
  const labelX = box.x;
  const labelY = Math.max(0, box.y - labelHeight - 4);

  humanOverlayCtx.fillStyle = isSelected ? 'rgba(80, 160, 255, 0.85)' : 'rgba(255, 210, 0, 0.85)';
  humanOverlayCtx.fillRect(labelX, labelY, labelWidth, labelHeight);
  humanOverlayCtx.fillStyle = '#000';
  humanOverlayCtx.fillText(text, labelX + 6, labelY + 15);
}

function drawHumanBoxes() {
  if (!humanOverlayCanvas || !humanOverlayCtx) return;

  clearHumanOverlay();

  if (!humanSelectorEnabled) return;

  lastDetectedHumans.forEach((box) => {
    const isSelected = selectedHumanId === box.id;
    humanOverlayCtx.strokeStyle = isSelected ? '#4da3ff' : '#ffe100';
    humanOverlayCtx.lineWidth = isSelected ? 4 : 3;
    humanOverlayCtx.strokeRect(box.x, box.y, box.width, box.height);
    drawHumanLabel(box, isSelected);
  });

  const hasLiveSelectedBox = selectedHumanId && lastDetectedHumans.some((box) => box.id === selectedHumanId);
  if (selectedHumanBox && selectedHumanId && !hasLiveSelectedBox) {
    humanOverlayCtx.save();
    humanOverlayCtx.setLineDash([10, 8]);
    humanOverlayCtx.strokeStyle = '#4da3ff';
    humanOverlayCtx.lineWidth = 4;
    humanOverlayCtx.strokeRect(selectedHumanBox.x, selectedHumanBox.y, selectedHumanBox.width, selectedHumanBox.height);
    humanOverlayCtx.restore();
    drawHumanLabel({ ...selectedHumanBox, label: 'selected' }, true);
  }
}

function getHumanCenter(box) {
  return {
    x: box.x + (box.width / 2),
    y: box.y + (box.height / 2)
  };
}

function getDistanceSquared(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return (dx * dx) + (dy * dy);
}

function chooseHighestScoreHuman(humans) {
  if (!humans.length) return null;
  return humans.reduce((best, current) => ((current.score || 0) > (best.score || 0) ? current : best), humans[0]);
}

function assignStableHumanIds(humans, previousHumans) {
  if (!humans.length) return humans;

  const remainingPrevious = [...previousHumans];
  const maxMatchDistanceScale = 0.9;

  return humans.map((human) => {
    const humanCenter = getHumanCenter(human);
    let bestIndex = -1;
    let bestDistance = Number.POSITIVE_INFINITY;

    remainingPrevious.forEach((previousHuman, index) => {
      const previousCenter = getHumanCenter(previousHuman);
      const distance = Math.sqrt(getDistanceSquared(humanCenter, previousCenter));
      const maxMatchDistance = Math.max(previousHuman.width, previousHuman.height, human.width, human.height) * maxMatchDistanceScale;

      if (distance <= maxMatchDistance && distance < bestDistance) {
        bestDistance = distance;
        bestIndex = index;
      }
    });

    if (bestIndex >= 0) {
      const matchedPrevious = remainingPrevious.splice(bestIndex, 1)[0];
      return {
        ...human,
        id: matchedPrevious.id
      };
    }

    const stableId = `person-${nextHumanTrackId++}`;
    return {
      ...human,
      id: stableId
    };
  });
}

function findBestHumanMatch(targetBox, humans) {
  if (!targetBox || !humans.length) return null;

  const targetCenter = getHumanCenter(targetBox);
  let bestMatch = humans[0];
  let bestDistance = Number.POSITIVE_INFINITY;

  humans.forEach((human) => {
    const distance = getDistanceSquared(targetCenter, getHumanCenter(human));
    if (distance < bestDistance) {
      bestDistance = distance;
      bestMatch = human;
    }
  });

  return bestMatch;
}

function findLockedHumanMatch(targetBox, humans) {
  const match = findBestHumanMatch(targetBox, humans);
  if (!match) return null;

  const targetCenter = getHumanCenter(targetBox);
  const matchCenter = getHumanCenter(match);
  const distance = Math.sqrt(getDistanceSquared(targetCenter, matchCenter));
  const maxFollowDistance = Math.max(targetBox.width, targetBox.height) * HUMAN_SELECTION_MAX_JUMP_RATIO;

  return distance <= maxFollowDistance ? match : null;
}

function syncSelectedHuman(humans, timestampMs) {
  if (!humans.length) {
    if (selectedHumanId) {
      const lostForMs = timestampMs - selectedHumanLastConfirmedAt;
      if (lostForMs > HUMAN_SELECTION_LOST_TIMEOUT_MS) {
        selectedHumanBox = null;
        selectedHumanId = null;
        selectedHumanLockedByUser = false;
      }
      updateSelectedHumanLabel();
      return;
    }

    if (autoSelectHuman) {
      clearHumanSelection();
    } else {
      selectedHumanBox = null;
      selectedHumanId = null;
      updateSelectedHumanLabel();
    }
    return;
  }

  if (!selectedHumanBox) {
    if (autoSelectHuman && !selectedHumanLockedByUser && !selectedHumanId) {
      selectedHumanBox = chooseHighestScoreHuman(humans);
      selectedHumanId = selectedHumanBox ? selectedHumanBox.id : null;
      selectedHumanLastConfirmedAt = selectedHumanBox ? timestampMs : 0;
      updateSelectedHumanLabel();
    }
    return;
  }

  const exactMatch = humans.find((human) => human.id === selectedHumanId);
  const matchedHuman = exactMatch || findLockedHumanMatch(selectedHumanBox, humans);

  if (matchedHuman) {
    selectedHumanBox = matchedHuman;
    selectedHumanId = matchedHuman.id;
    selectedHumanLastConfirmedAt = timestampMs;
  } else {
    const lostForMs = timestampMs - selectedHumanLastConfirmedAt;

    // Never jump from one person to another automatically.
    // Hold the current selection briefly when detections flicker or people cross.
    if (lostForMs > HUMAN_SELECTION_LOST_TIMEOUT_MS) {
      selectedHumanBox = null;
      selectedHumanId = null;
      selectedHumanLockedByUser = false;
    }
  }

  updateSelectedHumanLabel();
}

function setupHumanOverlay() {
  if (!humanOverlayCanvas) return;

  humanOverlayCanvas.addEventListener('pointerdown', (event) => {
    if (!humanSelectorEnabled || !lastDetectedHumans.length || !videoPlayer.videoWidth || !videoPlayer.videoHeight) {
      return;
    }

    const rect = humanOverlayCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const scaleX = humanOverlayCanvas.width / rect.width;
    const scaleY = humanOverlayCanvas.height / rect.height;
    const pointX = (event.clientX - rect.left) * scaleX;
    const pointY = (event.clientY - rect.top) * scaleY;

    const clickedHuman = lastDetectedHumans.find((human) => (
      pointX >= human.x &&
      pointX <= human.x + human.width &&
      pointY >= human.y &&
      pointY <= human.y + human.height
    ));

    if (!clickedHuman) return;

    selectedHumanId = clickedHuman.id;
    selectedHumanBox = clickedHuman;
    selectedHumanLockedByUser = true;
    selectedHumanLastConfirmedAt = performance.now();
    updateSelectedHumanLabel();
    drawHumanBoxes();
  });

  window.addEventListener('resize', resizeHumanOverlayToVideo);
  videoPlayer.addEventListener('loadedmetadata', resizeHumanOverlayToVideo);
  videoPlayer.addEventListener('play', resizeHumanOverlayToVideo);
}

function getDetectionCategoryName(detection) {
  if (!detection || !Array.isArray(detection.categories) || !detection.categories.length) {
    return '';
  }

  const category = detection.categories[0];
  return String(
    category.categoryName ||
    category.displayName ||
    category.category_name ||
    ''
  ).toLowerCase();
}

function detectHumans(videoElement, timestampMs) {
  const bridge = window.objectDetectionBridge;

  if (!humanSelectorEnabled || !bridge || typeof bridge.isReady !== 'function' || !bridge.isReady()) {
    return lastDetectedHumans;
  }

  const result = bridge.detectForVideo(videoElement, timestampMs);
  const detections = result && Array.isArray(result.detections) ? result.detections : [];

  // Convert raw detector output into the person-only boxes used by the selector UI.
  const humans = detections
    .map((detection, index) => {
      const box = detection.boundingBox;
      const label = getDetectionCategoryName(detection);

      if (!box || !PERSON_CATEGORY_NAMES.has(label)) {
        return null;
      }

      return {
        id: `person-raw-${index}`,
        x: box.originX || 0,
        y: box.originY || 0,
        width: box.width || 0,
        height: box.height || 0,
        score: detection.categories[0] ? detection.categories[0].score || 0 : 0,
        label
      };
    })
    .filter((human) => human && human.width > 0 && human.height > 0)
    .sort((a, b) => (b.score || 0) - (a.score || 0));

  return assignStableHumanIds(humans, lastDetectedHumans);
}

function updateHumanDetections(timestampMs) {
  if (!isVideo || !videoPlayer.videoWidth || !videoPlayer.videoHeight) return;

  if (!humanSelectorEnabled) {
    resetHumanSelectionState();
    clearHumanOverlay();
    if (humanOverlayCanvas) humanOverlayCanvas.style.display = 'none';
    return;
  }

  const bridge = window.objectDetectionBridge;
  if (!bridge || typeof bridge.isReady !== 'function' || !bridge.isReady()) {
    if (bridge && bridge.error && !objectDetectorWarned) {
      console.warn('Object detector unavailable. Falling back to full-frame Pose.', bridge.error);
      objectDetectorWarned = true;
    }
    clearHumanOverlay();
    return;
  }

  resizeHumanOverlayToVideo();

  // Keep object detection cheap and reuse the last boxes between detector runs.
  if ((timestampMs - lastHumanDetectionAt) < HUMAN_DETECTION_INTERVAL_MS) {
    drawHumanBoxes();
    return;
  }

  try {
    lastDetectedHumans = detectHumans(videoPlayer, timestampMs);
    lastHumanDetectionAt = timestampMs;
    syncSelectedHuman(lastDetectedHumans, timestampMs);
    drawHumanBoxes();
  } catch (error) {
    console.error('Object detection error:', error);
    lastHumanDetectionAt = timestampMs;
    lastDetectedHumans = [];
    selectedHumanBox = null;
    selectedHumanId = null;
    updateSelectedHumanLabel();
    clearHumanOverlay();
  }
}

function clampBoxToVideo(box) {
  if (!box || !videoPlayer.videoWidth || !videoPlayer.videoHeight) return null;

  const clampedX = clamp(box.x, 0, videoPlayer.videoWidth);
  const clampedY = clamp(box.y, 0, videoPlayer.videoHeight);
  const maxWidth = Math.max(0, videoPlayer.videoWidth - clampedX);
  const maxHeight = Math.max(0, videoPlayer.videoHeight - clampedY);

  return {
    ...box,
    x: clampedX,
    y: clampedY,
    width: clamp(box.width, 0, maxWidth),
    height: clamp(box.height, 0, maxHeight)
  };
}

function getSelectedHumanCrop() {
  if (!selectedHumanBox || !videoPlayer.videoWidth || !videoPlayer.videoHeight) {
    return null;
  }

  // Reuse one hidden canvas so Pose receives only the selected body region.
  const clampedBox = clampBoxToVideo(selectedHumanBox);
  if (!clampedBox || !clampedBox.width || !clampedBox.height) {
    return null;
  }

  const marginX = clampedBox.width * HUMAN_CROP_MARGIN_RATIO;
  const marginY = clampedBox.height * HUMAN_CROP_MARGIN_RATIO;
  const cropX = clamp(clampedBox.x - marginX, 0, videoPlayer.videoWidth);
  const cropY = clamp(clampedBox.y - marginY, 0, videoPlayer.videoHeight);
  const cropRight = clamp(clampedBox.x + clampedBox.width + marginX, 0, videoPlayer.videoWidth);
  const cropBottom = clamp(clampedBox.y + clampedBox.height + marginY, 0, videoPlayer.videoHeight);
  const cropWidth = Math.max(1, cropRight - cropX);
  const cropHeight = Math.max(1, cropBottom - cropY);

  selectedHumanCropCanvas.width = cropWidth;
  selectedHumanCropCanvas.height = cropHeight;
  selectedHumanCropCtx.clearRect(0, 0, cropWidth, cropHeight);
  selectedHumanCropCtx.drawImage(
    videoPlayer,
    cropX, cropY, cropWidth, cropHeight,
    0, 0, cropWidth, cropHeight
  );

  return {
    canvas: selectedHumanCropCanvas,
    sourceBox: {
      x: cropX,
      y: cropY,
      width: cropWidth,
      height: cropHeight
    }
  };
}

function mapCropLandmarkToVideo(landmark, cropSourceBox) {
  if (!landmark || !cropSourceBox || !videoPlayer.videoWidth || !videoPlayer.videoHeight) {
    return landmark;
  }

  return {
    ...landmark,
    x: (cropSourceBox.x + (landmark.x * cropSourceBox.width)) / videoPlayer.videoWidth,
    y: (cropSourceBox.y + (landmark.y * cropSourceBox.height)) / videoPlayer.videoHeight
  };
}

function mapCropLandmarksToVideo(landmarks, cropSourceBox) {
  if (!Array.isArray(landmarks)) return [];
  return landmarks.map((landmark) => mapCropLandmarkToVideo(landmark, cropSourceBox));
}

function isValidPoseCropSourceBox(cropSourceBox) {
  return !!(
    cropSourceBox &&
    Number.isFinite(cropSourceBox.x) &&
    Number.isFinite(cropSourceBox.y) &&
    Number.isFinite(cropSourceBox.width) &&
    Number.isFinite(cropSourceBox.height) &&
    cropSourceBox.width > 0 &&
    cropSourceBox.height > 0 &&
    videoPlayer.videoWidth > 0 &&
    videoPlayer.videoHeight > 0
  );
}

function getPoseLandmarksForCurrentInput(landmarks) {
  if (!Array.isArray(landmarks)) return [];
  if (!isValidPoseCropSourceBox(lastPoseCropSourceBox)) return landmarks;
  return mapCropLandmarksToVideo(landmarks, lastPoseCropSourceBox);
}

window.mapCropLandmarkToVideo = mapCropLandmarkToVideo;
window.mapCropLandmarksToVideo = mapCropLandmarksToVideo;

function getPoseInputImage() {
  lastPoseCropSourceBox = null;
  window.lastPoseCropSourceBox = null;

  if (!humanSelectorEnabled) {
    return videoPlayer;
  }

  const crop = getSelectedHumanCrop();
  if (!crop) {
    return videoPlayer;
  }

  lastPoseCropSourceBox = crop.sourceBox;
  window.lastPoseCropSourceBox = lastPoseCropSourceBox;
  return crop.canvas;
}

if (humanSelectorEnabledInput) {
  humanSelectorEnabledInput.addEventListener('change', (event) => {
    humanSelectorEnabled = event.target.checked;
    if (!humanSelectorEnabled) {
      resetHumanSelectionState();
      if (humanOverlayCanvas) humanOverlayCanvas.style.display = 'none';
    } else {
      updateSelectedHumanLabel();
      resizeHumanOverlayToVideo();
    }
  });
}

if (autoSelectHumanInput) {
  autoSelectHumanInput.addEventListener('change', (event) => {
    autoSelectHuman = event.target.checked;
    if (autoSelectHuman && !selectedHumanBox && !selectedHumanLockedByUser && lastDetectedHumans.length) {
      selectedHumanBox = chooseHighestScoreHuman(lastDetectedHumans);
      selectedHumanId = selectedHumanBox ? selectedHumanBox.id : null;
      updateSelectedHumanLabel();
      drawHumanBoxes();
    }
  });
}

setupHumanOverlay();
updateSelectedHumanLabel();
setHumanSelectorControlsVisible(false);
initSoundMeter();

window.addEventListener('load', () => {
  setMicCheckboxChecked(true);
  flipMike(true);
});
 

mediaFileInput.addEventListener('change', function(event) {
    const file = event.target.files[0];

    if (file) {
        // If microphone is active, turn it off
        if (isMicrophoneActive) flipMike(false);
        setMicCheckboxChecked(false);
          
        const fileURL = URL.createObjectURL(file);

        // Check if the file is a video type
        if (file.type.startsWith('video/')) {
            console.log("Loading video file:", file.name);
            setHumanSelectorControlsVisible(true);
            resetHumanSelectionState();
            capturePose = null;
            poseCaptureNormalizer.reset();
            poseQualityGate.reset();
            
            // Display and configure the video player
            videoPlayer.src = fileURL;
            videoPlayer.style.display = 'block';
            audioPlayer.style.display = 'none'; // Hide audio player if visible

            // Ensure the video is ready before initializing audio context
            videoPlayer.onloadedmetadata = function() {
                console.log('Video metadata loaded'); // Log when video is loaded
                
                // Set flags first
                isVideo = true;
                flagLearned = 0;
                document.getElementById('checklearn').checked = true;
                
                // Make sure audio is stopped
                stopAudio();
                
                // Reset completely and initialize new audio context
                cleanupAudio(); 
                
                // Add small delay to ensure cleanup is complete
                setTimeout(() => {
                    initVideoAudio(videoPlayer); // Initialize audio context with video
                    document.getElementById("controlsBt").style.display="";
                    resizeHumanOverlayToVideo();
                }, 100);
            };
        } 
        // Check if the file is an audio type
        else if (file.type.startsWith('audio/')) {
            console.log("Loading audio file:", file.name);
            setHumanSelectorControlsVisible(false);
			
			let song = file.name;
			song = song.replace(".mp3" , "");
			song = song.replace(".ogg" , "");			
			song = song.replace(".wav" , "");	
		 			
		    const songNameElement = document.getElementById("songname");
		    if (songNameElement) {
		      songNameElement.innerHTML = song;
		      songNameElement.style.display = song ? 'block' : 'none';
		    }
			
            
            // Display and configure the audio player
            audioPlayer.src = fileURL;
            videoPlayer.style.display = 'none'; // Hide video player if visible
            resetHumanSelectionState();
            clearHumanOverlay();
            if (humanOverlayCanvas) humanOverlayCanvas.style.display = 'none';

            // Set flags first
            isVideo = false;
            flagLearned = 1;        
            document.getElementById('checklearn').checked = false;
            
            // Make sure video is stopped
            stopVideo();
            
            // Reset completely
            cleanupAudio(); 
            
            // Add small delay to ensure cleanup is complete
            setTimeout(() => {
                initVideoAudio(audioPlayer); 
                document.getElementById("controlsBt").style.display="";
                
                // Start audio playback after a brief delay to ensure setup is complete
                setTimeout(() => {
                    startAudio();
                }, 100);
            }, 100);
        }
        else {
            console.log("Unsupported file type");
            // Optionally, display an error message to the user
        }
    }
});




function startVideo() {
  if (isMicrophoneActive) {
    flipMike(false);
  }
  setMicCheckboxChecked(false);

  if (!isVideo) {
    setHumanSelectorControlsVisible(false);
    startAudio();
    return;
  }

  setHumanSelectorControlsVisible(true);
  stopAudio();

  if (videoPlayer) {
    videoPlayer.play()
      .then(() => {
        isPlaying = 1;
        startRenderLoop();
      })
      .catch(err => console.error("Video play error:", err));
  }
}



function stopVideo() {
  if (!isVideo) {
    stopAudio();
    return;
  }

  if (videoPlayer) {
    videoPlayer.pause();
    videoPlayer.currentTime = 0;
  }

  isPlaying = 0;
  renderLoopActive = false;
  clearHumanOverlay();
}



function pauseVideo() {
    
    if(!isVideo){pauseAudio(); return;}
        
    if (videoPlayer) {
        videoPlayer.pause();  // Pauses the video
        isPlaying = 0;
       // console.log('Video paused');
    } else {
        console.error('Video element not found');
    }
	
	
	
}


function startAudio() {
  if (isMicrophoneActive) {
    flipMike(false);
  }
  setMicCheckboxChecked(false);

  isVideo = false;
  setHumanSelectorControlsVisible(false);

  if (audioPlayer) {
    try {
      // Rebuild WebAudio chain after microphone mode
      if (!analyzer || !gainNode || currentMediaElement !== audioPlayer) {
        cleanupAudio();

        setTimeout(() => {
          initVideoAudio(audioPlayer);

          audioPlayer.play()
            .then(() => {
              isPlaying = 1;
              startRenderLoop();
            })
            .catch(err => console.error("Audio play error:", err));
        }, 80);

        return;
      }

      audioPlayer.play()
        .then(() => {
          isPlaying = 1;
          startRenderLoop();
        })
        .catch(err => console.error("Audio play error:", err));

    } catch (err) {
      console.error("startAudio failed:", err);
    }
  } else {
    console.error("Audio element not found");
  }
}


function stopAudio() {
  if (audioPlayer) {
    audioPlayer.pause();
    audioPlayer.currentTime = 0;
    console.log("stop AUDIO");
  }

  isPlaying = 0;

  if (!isVideo) {
    renderLoopActive = false;
  }
}




function pauseAudio() {
    if (audioPlayer) {
        audioPlayer.pause();  // Pauses the audio
        isPlaying = 0;
        console.log('Audio paused');
    } else {
        console.error('Audio element not found');
    }
}

function changeVolume(val) {
    if (gainNode) {
        gainNode.gain.value = val;
    }
}

// Event listeners for media end
videoPlayer.addEventListener('ended', function() {
  //  console.log('Video has ended');
    isPlaying = 0;
});

audioPlayer.addEventListener('ended', function() {
   // console.log('Audio has ended');
    isPlaying = 0;
});

function flipMike(state) {
  if (state) {
    setMicCheckboxChecked(false);
    cleanupAudio();

    const mySession = audioSessionId;
    isMicrophoneActive = true;
    if (videoPlayer) videoPlayer.pause();
    isVideo = false;
    flagLearned = 1;

    pauseAudio();
    isPlaying = 1;
    setHumanSelectorControlsVisible(false);
    if (document.getElementById('checklearn')) document.getElementById('checklearn').checked = false;
    if (humanOverlayCanvas) humanOverlayCanvas.style.display = 'none';

    const context = initAudioContext();
    console.log("Microphone permission requested");
    console.log(`Microphone AudioContext state: ${context.state}`);

    navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: true
      }
    })
      .then(async stream => {
        if (mySession !== audioSessionId) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }

        console.log("Microphone stream received");
        const audioTrack = stream.getAudioTracks()[0];
        if (audioTrack) {
          console.log(`Microphone input device: ${audioTrack.label || 'unknown device'}`);
          if (typeof audioTrack.getSettings === 'function') {
            console.log("Microphone settings:", audioTrack.getSettings());
          }
        }
        microphoneStream = stream;
        setMicCheckboxChecked(true);
        await resumeAudioContext(context, 'Microphone AudioContext');

        if (mySession !== audioSessionId) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }

        source = context.createMediaStreamSource(stream);
        currentMediaElement = null;

        initAnalyzer(source);
        startRenderLoop();
        console.log("Microphone mode active");
      })
      .catch(err => {
        console.error('Error accessing microphone:', err);
        if (mySession === audioSessionId) {
          isMicrophoneActive = false;
          isPlaying = 0;
          setMicCheckboxChecked(false);
        }
      });

  } else {
    isMicrophoneActive = false;
    isPlaying = 0;
    setMicCheckboxChecked(false);

    if (microphoneStream) {
      microphoneStream.getTracks().forEach(track => track.stop());
      microphoneStream = null;
    }

    if (source && currentMediaElement === null) {
      try { source.disconnect(); } catch(e) {}
      source = null;
    }

    if (analyzer) {
      try { analyzer.disconnect(); } catch(e) {}
      analyzer = null;
    }

    if (gainNode) {
      try { gainNode.disconnect(); } catch(e) {}
      gainNode = null;
    }

    if (micAnalysisGainNode) {
      try { micAnalysisGainNode.disconnect(); } catch(e) {}
      micAnalysisGainNode = null;
    }
    if (analysisGainNode) {
      try { analysisGainNode.disconnect(); } catch(e) {}
      analysisGainNode = null;
    }

    analysisLoopActive = false;
    renderLoopActive = false;
    resizeHumanOverlayToVideo();
  }
}

let poseBusy = false;

function startRenderLoop() {
  if (renderLoopActive) return;
  renderLoopActive = true;

  async function loop() {
    if (!renderLoopActive) return;

    if (isVideo) {
      if (!videoPlayer.paused && !videoPlayer.ended) {
        updateHumanDetections(performance.now());

        if (flagLearned === 0 && !poseBusy) {
          poseBusy = true;

          try {
            // Pose keeps the existing pipeline; only the input image switches to the selected crop.
            const poseImage = getPoseInputImage();
            await pose.send({ image: poseImage });
          } catch (err) {
            console.error("pose.send error:", err);
          } finally {
            poseBusy = false;
          }
        }
      }
    } else if (humanOverlayCanvas && humanOverlayCanvas.style.display !== 'none') {
      humanOverlayCanvas.style.display = 'none';
      clearHumanOverlay();
    }

    visualize();
    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
}


// Global settings for 3D view manipulation
let cameraAngleY = 0; // Initial camera angle around Y-axis in radians
let cameraAngleX = 0; // Initial camera angle around X-axis in radians
let zoom = 1700; // Zoom factor (controls how far the viewer is from the object)
const AVATAR_DRAW_SCALE = 0.48;
const AVATAR_CENTER_X_RATIO = 0.5;
const AVATAR_CENTER_Y_RATIO = 0.47;
const AVATAR_VERTICAL_OFFSET_RATIO = 0.04;
const AVATAR_SIZE_VARIATION_FACTOR = 0.5;
const AVATAR_REFERENCE_SHOULDER_WIDTH = 92;
const AVATAR_MAX_WIDTH_RATIO = 0.34;
const AVATAR_MAX_HEIGHT_RATIO = 0.44;
const POSE_LANDMARK_COUNT = 13;
const CANONICAL_BODY_CENTER = { x: 0.5, y: 0.5, z: 0 };
const CANONICAL_BODY_HEIGHT = 0.82;
const CANONICAL_SHOULDER_WIDTH = 0.24;
const CANONICAL_HIP_WIDTH = 0.18;
const CANONICAL_TORSO_HEIGHT = 0.26;
const POSE_CAPTURE_CALIBRATION_FRAMES = 8;
const POSE_MIN_VISIBILITY = 0.55;
const POSE_CAPTURE_SCALE_CLAMP = {
  minX: 0.62,
  maxX: 1.72,
  minY: 0.62,
  maxY: 1.72,
  blend: 0.92
};
const POSE_OUTPUT_SCALE_CLAMP = {
  minX: 0.58,
  maxX: 1.86,
  minY: 0.58,
  maxY: 1.86,
  maxFrameScaleStep: 0.045,
  smooth: 0.22
};
const POSE_CANONICAL_SAMPLE_RATIO_LIMIT = {
  min: 0.52,
  max: 1.92,
  maxCenterJump: 0.45
};
const POSE_QUALITY_MIN_CORE_VISIBILITY = 0.5;
const POSE_QUALITY_CENTER_JUMP_MAX = 0.26;
const POSE_QUALITY_BODY_HEIGHT_RATIO_LIMIT = { min: 0.58, max: 1.72 };
const POSE_QUALITY_CORE_WIDTH_RATIO_LIMIT = { min: 0.56, max: 1.78 };
const POSE_QUALITY_TORSO_HEIGHT_RATIO_LIMIT = { min: 0.56, max: 1.78 };
const POSE_QUALITY_STATUS_THROTTLE_MS = 1600;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function getAvatarVerticalOffset(canvasHeight) {
  return -Math.max(0, canvasHeight || 0) * AVATAR_VERTICAL_OFFSET_RATIO;
}

const POSE_INDEX = {
  NOSE: 0,
  LS: 1,
  RS: 2,
  LE: 3,
  RE: 4,
  LW: 5,
  RW: 6,
  LH: 7,
  RH: 8,
  LK: 9,
  RK: 10,
  LA: 11,
  RA: 12
};

function clonePoseLandmarks(poseLandmarks) {
  return (poseLandmarks || []).map(point => point ? {
    x: point.x,
    y: point.y,
    z: point.z,
    visibility: point.visibility
  } : null);
}

function averagePoint(a, b) {
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    z: (a.z + b.z) / 2
  };
}

function distance3D(a, b) {
  if (!a || !b) return 0;
  return Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));
}

function getPoseMetricPointVisibility(point) {
  return point && typeof point.visibility === 'number' ? point.visibility : 1;
}

function isUsablePoseMetricPoint(point) {
  return point &&
    Number.isFinite(point.x) &&
    Number.isFinite(point.y) &&
    Number.isFinite(point.z) &&
    getPoseMetricPointVisibility(point) >= POSE_MIN_VISIBILITY;
}

function hasStablePoseMetricVisibility(poseLandmarks) {
  const required = [
    POSE_INDEX.LS,
    POSE_INDEX.RS,
    POSE_INDEX.LH,
    POSE_INDEX.RH
  ];

  return required.every(index => isUsablePoseMetricPoint(poseLandmarks[index]));
}

function getPoseScaleMetrics(poseLandmarks) {
  if (!poseLandmarks || poseLandmarks.length < POSE_LANDMARK_COUNT || !hasStablePoseMetricVisibility(poseLandmarks)) {
    return null;
  }

  const leftShoulder = poseLandmarks[POSE_INDEX.LS];
  const rightShoulder = poseLandmarks[POSE_INDEX.RS];
  const leftHip = poseLandmarks[POSE_INDEX.LH];
  const rightHip = poseLandmarks[POSE_INDEX.RH];
  const shoulderCenter = averagePoint(leftShoulder, rightShoulder);
  const hipCenter = averagePoint(leftHip, rightHip);
  const torsoCenter = {
    x: (shoulderCenter.x + hipCenter.x) / 2,
    y: (shoulderCenter.y + hipCenter.y) / 2,
    z: (shoulderCenter.z + hipCenter.z) / 2
  };
  const shoulderWidth = distance3D(leftShoulder, rightShoulder);
  const hipWidth = distance3D(leftHip, rightHip);
  const torsoHeight = distance3D(shoulderCenter, hipCenter);
  const nose = poseLandmarks[POSE_INDEX.NOSE];
  const leftLeg = isUsablePoseMetricPoint(poseLandmarks[POSE_INDEX.LK]) && isUsablePoseMetricPoint(poseLandmarks[POSE_INDEX.LA])
    ? distance3D(leftHip, poseLandmarks[POSE_INDEX.LK]) + distance3D(poseLandmarks[POSE_INDEX.LK], poseLandmarks[POSE_INDEX.LA])
    : null;
  const rightLeg = isUsablePoseMetricPoint(poseLandmarks[POSE_INDEX.RK]) && isUsablePoseMetricPoint(poseLandmarks[POSE_INDEX.RA])
    ? distance3D(rightHip, poseLandmarks[POSE_INDEX.RK]) + distance3D(poseLandmarks[POSE_INDEX.RK], poseLandmarks[POSE_INDEX.RA])
    : null;
  const legSamples = [leftLeg, rightLeg].filter(Number.isFinite);
  const legHeight = legSamples.length
    ? clamp(legSamples.reduce((sum, value) => sum + value, 0) / legSamples.length, torsoHeight * 1.25, torsoHeight * 3.7)
    : torsoHeight * 2.35;
  const headHeight = isUsablePoseMetricPoint(nose)
    ? clamp(distance3D(nose, shoulderCenter), torsoHeight * 0.28, torsoHeight * 1.35)
    : torsoHeight * 0.65;
  const bodyHeight = headHeight + torsoHeight + legHeight;
  const bodyWidth = (shoulderWidth * 0.68) + (hipWidth * 1.08 * 0.32);

  if (
    shoulderWidth < 0.035 ||
    hipWidth < 0.025 ||
    torsoHeight < 0.04 ||
    bodyHeight < 0.16 ||
    shoulderWidth > 1.5 ||
    hipWidth > 1.5 ||
    torsoHeight > 1.8 ||
    bodyHeight > 4
  ) {
    return null;
  }

  return {
    center: torsoCenter,
    torsoCenter,
    shoulderCenter,
    hipCenter,
    bodyHeight,
    bodyWidth,
    shoulderWidth,
    hipWidth,
    torsoHeight
  };
}

function medianNumber(values) {
  const sorted = values.filter(Number.isFinite).slice().sort((a, b) => a - b);
  if (!sorted.length) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function trimmedAverageNumber(values) {
  const sorted = values.filter(Number.isFinite).slice().sort((a, b) => a - b);
  if (!sorted.length) return null;
  const trimCount = sorted.length >= 6 ? 1 : 0;
  const trimmed = sorted.slice(trimCount, sorted.length - trimCount);
  return trimmed.reduce((sum, value) => sum + value, 0) / trimmed.length;
}

function getCanonicalPoseMetrics() {
  return {
    center: Object.assign({}, CANONICAL_BODY_CENTER),
    bodyHeight: CANONICAL_BODY_HEIGHT,
    bodyWidth: (CANONICAL_SHOULDER_WIDTH * 0.68) + (CANONICAL_HIP_WIDTH * 1.08 * 0.32),
    shoulderWidth: CANONICAL_SHOULDER_WIDTH,
    hipWidth: CANONICAL_HIP_WIDTH,
    torsoHeight: CANONICAL_TORSO_HEIGHT
  };
}

function getCorePoseVisibility(poseLandmarks) {
  const coreIndexes = [POSE_INDEX.LS, POSE_INDEX.RS, POSE_INDEX.LH, POSE_INDEX.RH];
  const values = coreIndexes.map(index => getPoseMetricPointVisibility(poseLandmarks && poseLandmarks[index]));
  return {
    min: Math.min(...values),
    average: values.reduce((sum, value) => sum + value, 0) / values.length
  };
}

function getPoseQualityMetrics(poseLandmarks) {
  const metrics = getPoseScaleMetrics(poseLandmarks);
  if (!metrics) return null;
  return {
    center: metrics.center,
    bodyHeight: metrics.bodyHeight,
    shoulderWidth: metrics.shoulderWidth,
    hipWidth: metrics.hipWidth,
    torsoHeight: metrics.torsoHeight,
    coreVisibility: getCorePoseVisibility(poseLandmarks)
  };
}

function getPoseMetricRatio(value, referenceValue) {
  if (!Number.isFinite(value) || !Number.isFinite(referenceValue) || referenceValue <= 0) return null;
  return value / referenceValue;
}

function isRatioOutside(ratio, limit) {
  return Number.isFinite(ratio) && (ratio < limit.min || ratio > limit.max);
}

function assessPoseQuality(poseLandmarks, previousMetrics = null) {
  if (!Array.isArray(poseLandmarks) || poseLandmarks.length < POSE_LANDMARK_COUNT) {
    return { ok: false, reason: 'missing 13-landmark pose', metrics: null };
  }

  for (let i = 0; i < POSE_LANDMARK_COUNT; i++) {
    const point = poseLandmarks[i];
    if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y) || !Number.isFinite(point.z)) {
      return { ok: false, reason: `invalid landmark ${i}`, metrics: null };
    }
  }

  const coreVisibility = getCorePoseVisibility(poseLandmarks);
  if (coreVisibility.min < POSE_QUALITY_MIN_CORE_VISIBILITY) {
    return {
      ok: false,
      reason: 'low shoulder/hip visibility',
      metrics: { coreVisibility }
    };
  }

  const metrics = getPoseQualityMetrics(poseLandmarks);
  if (!metrics) {
    return { ok: false, reason: 'invalid core body metrics', metrics: { coreVisibility } };
  }

  if (previousMetrics) {
    const centerJump = Math.hypot(
      metrics.center.x - previousMetrics.center.x,
      metrics.center.y - previousMetrics.center.y
    );
    if (centerJump > POSE_QUALITY_CENTER_JUMP_MAX) {
      return {
        ok: false,
        reason: 'sudden body center jump',
        metrics: Object.assign({}, metrics, { centerJump })
      };
    }

    const bodyHeightRatio = getPoseMetricRatio(metrics.bodyHeight, previousMetrics.bodyHeight);
    if (isRatioOutside(bodyHeightRatio, POSE_QUALITY_BODY_HEIGHT_RATIO_LIMIT)) {
      return {
        ok: false,
        reason: 'sudden body height jump',
        metrics: Object.assign({}, metrics, { bodyHeightRatio })
      };
    }

    const shoulderWidthRatio = getPoseMetricRatio(metrics.shoulderWidth, previousMetrics.shoulderWidth);
    const hipWidthRatio = getPoseMetricRatio(metrics.hipWidth, previousMetrics.hipWidth);
    if (
      isRatioOutside(shoulderWidthRatio, POSE_QUALITY_CORE_WIDTH_RATIO_LIMIT) ||
      isRatioOutside(hipWidthRatio, POSE_QUALITY_CORE_WIDTH_RATIO_LIMIT)
    ) {
      return {
        ok: false,
        reason: 'sudden shoulder/hip width jump',
        metrics: Object.assign({}, metrics, { shoulderWidthRatio, hipWidthRatio })
      };
    }

    const torsoHeightRatio = getPoseMetricRatio(metrics.torsoHeight, previousMetrics.torsoHeight);
    if (isRatioOutside(torsoHeightRatio, POSE_QUALITY_TORSO_HEIGHT_RATIO_LIMIT)) {
      return {
        ok: false,
        reason: 'sudden torso height jump',
        metrics: Object.assign({}, metrics, { torsoHeightRatio })
      };
    }
  }

  return { ok: true, reason: 'ok', metrics };
}

function createPoseQualityGate() {
  let acceptedFrameCount = 0;
  let skippedBadFrameCount = 0;
  let lastSkipReason = null;
  let lastQualityMetrics = null;
  let previousAcceptedMetrics = null;
  let lastAcceptedPose = null;
  let lastStatusAt = 0;

  function showSkipStatus(reason) {
    const now = performance.now();
    if ((now - lastStatusAt) < POSE_QUALITY_STATUS_THROTTLE_MS) return;
    lastStatusAt = now;
    if (typeof setDatasetJsonStatus === 'function') {
      setDatasetJsonStatus(`Skipped unstable pose frame: ${reason}`, true);
    } else {
      console.warn(`Skipped unstable pose frame: ${reason}`);
    }
  }

  function assess(poseLandmarks) {
    const result = assessPoseQuality(poseLandmarks, previousAcceptedMetrics);
    lastQualityMetrics = result.metrics;

    if (!result.ok) {
      return reject(result.reason, result.metrics);
    }

    acceptedFrameCount++;
    lastSkipReason = null;
    previousAcceptedMetrics = result.metrics;
    return result;
  }

  function reject(reason, metrics = null) {
    skippedBadFrameCount++;
    lastSkipReason = reason;
    lastQualityMetrics = metrics || lastQualityMetrics;
    showSkipStatus(reason);
    return {
      ok: false,
      reason,
      metrics,
      previewPose: lastAcceptedPose ? clonePoseLandmarks(lastAcceptedPose) : null
    };
  }

  function acceptPreviewPose(poseLandmarks) {
    lastAcceptedPose = clonePoseLandmarks(poseLandmarks);
  }

  function getState() {
    return {
      acceptedFrameCount,
      skippedBadFrameCount,
      lastSkipReason,
      lastQualityMetrics: lastQualityMetrics ? Object.assign({}, lastQualityMetrics) : null,
      previousAcceptedMetrics: previousAcceptedMetrics ? Object.assign({}, previousAcceptedMetrics) : null
    };
  }

  function reset() {
    acceptedFrameCount = 0;
    skippedBadFrameCount = 0;
    lastSkipReason = null;
    lastQualityMetrics = null;
    previousAcceptedMetrics = null;
    lastAcceptedPose = null;
    lastStatusAt = 0;
  }

  return {
    assess,
    reject,
    acceptPreviewPose,
    getState,
    reset
  };
}

function summarizePoseMetricSamples(samples) {
  if (!samples.length) return null;
  return {
    bodyHeight: trimmedAverageNumber(samples.map(item => item.bodyHeight)),
    bodyWidth: trimmedAverageNumber(samples.map(item => item.bodyWidth)),
    shoulderWidth: trimmedAverageNumber(samples.map(item => item.shoulderWidth)),
    hipWidth: trimmedAverageNumber(samples.map(item => item.hipWidth)),
    torsoHeight: trimmedAverageNumber(samples.map(item => item.torsoHeight)),
    calibratedAt: new Date().toISOString(),
    frames: samples.length
  };
}

function isSuspiciousPoseMetricSample(metrics, samples) {
  if (!metrics || samples.length < 3) return false;

  const reference = {
    bodyHeight: medianNumber(samples.map(item => item.bodyHeight)),
    shoulderWidth: medianNumber(samples.map(item => item.shoulderWidth)),
    hipWidth: medianNumber(samples.map(item => item.hipWidth)),
    torsoHeight: medianNumber(samples.map(item => item.torsoHeight)),
    center: samples[samples.length - 1].center
  };
  const ratios = [
    metrics.bodyHeight / reference.bodyHeight,
    metrics.shoulderWidth / reference.shoulderWidth,
    metrics.hipWidth / reference.hipWidth,
    metrics.torsoHeight / reference.torsoHeight
  ].filter(Number.isFinite);
  const badRatio = ratios.some(value => value < POSE_CANONICAL_SAMPLE_RATIO_LIMIT.min || value > POSE_CANONICAL_SAMPLE_RATIO_LIMIT.max);
  const centerJump = reference.center
    ? Math.hypot(metrics.center.x - reference.center.x, metrics.center.y - reference.center.y)
    : 0;

  return badRatio || centerJump > POSE_CANONICAL_SAMPLE_RATIO_LIMIT.maxCenterJump;
}

function isSuspiciousPoseMetricAgainstReference(metrics, reference) {
  if (!metrics || !reference) return false;
  const ratios = [
    metrics.bodyHeight / reference.bodyHeight,
    metrics.shoulderWidth / reference.shoulderWidth,
    metrics.hipWidth / reference.hipWidth,
    metrics.torsoHeight / reference.torsoHeight
  ].filter(Number.isFinite);

  return ratios.some(value => value < POSE_CANONICAL_SAMPLE_RATIO_LIMIT.min || value > POSE_CANONICAL_SAMPLE_RATIO_LIMIT.max);
}

function getCanonicalRetargetScales(metrics, scaleClamp) {
  const target = getCanonicalPoseMetrics();
  const rawShoulderScale = target.shoulderWidth / metrics.shoulderWidth;
  const rawHipScale = target.hipWidth / metrics.hipWidth;
  const rawTorsoScale = target.torsoHeight / metrics.torsoHeight;
  const rawHeightScale = target.bodyHeight / metrics.bodyHeight;
  const rawScaleX = ((rawShoulderScale * 0.7) + (rawHipScale * 0.3));
  const rawScaleY = ((rawTorsoScale * 0.76) + (rawHeightScale * 0.24));
  const scaleX = 1 + (clamp(rawScaleX, scaleClamp.minX, scaleClamp.maxX) - 1) * scaleClamp.blend;
  const scaleY = 1 + (clamp(rawScaleY, scaleClamp.minY, scaleClamp.maxY) - 1) * scaleClamp.blend;

  return {
    x: scaleX,
    y: scaleY,
    z: (scaleX + scaleY) / 2,
    rawX: rawScaleX,
    rawY: rawScaleY
  };
}

function retargetPoseToCanonical(pose, metrics, scales) {
  const targetCenter = CANONICAL_BODY_CENTER;
  return pose.map(point => point ? {
    x: targetCenter.x + (point.x - metrics.center.x) * scales.x,
    y: targetCenter.y + (point.y - metrics.center.y) * scales.y,
    z: targetCenter.z + ((point.z || 0) - metrics.center.z) * scales.z,
    visibility: point.visibility
  } : point);
}

function createPoseNormalizer(options = {}) {
  const calibrationFrames = options.calibrationFrames || POSE_CAPTURE_CALIBRATION_FRAMES;
  const scaleClamp = options.scaleClamp || POSE_CAPTURE_SCALE_CLAMP;
  const samples = [];
  let referenceMetrics = null;
  let lastMetrics = null;
  let lastScales = null;
  let lastNormalizedPose = null;
  let skippedSuspiciousFrames = 0;

  function addCalibrationSample(metrics) {
    if (!metrics || referenceMetrics || samples.length >= calibrationFrames) return;
    if (isSuspiciousPoseMetricSample(metrics, samples)) {
      skippedSuspiciousFrames++;
      return;
    }
    samples.push(metrics);
    if (samples.length < calibrationFrames) return;

    referenceMetrics = summarizePoseMetricSamples(samples);
  }

  function normalize(poseLandmarks) {
    const pose = clonePoseLandmarks(poseLandmarks);
    const metrics = getPoseScaleMetrics(pose);
    if (!metrics) {
      skippedSuspiciousFrames++;
      return lastNormalizedPose ? clonePoseLandmarks(lastNormalizedPose) : pose;
    }

    addCalibrationSample(metrics);
    if (referenceMetrics && isSuspiciousPoseMetricAgainstReference(metrics, referenceMetrics)) {
      skippedSuspiciousFrames++;
      return lastNormalizedPose ? clonePoseLandmarks(lastNormalizedPose) : pose;
    }
    const scales = getCanonicalRetargetScales(metrics, scaleClamp);
    lastMetrics = Object.assign({}, metrics);
    lastScales = Object.assign({}, scales);
    lastNormalizedPose = retargetPoseToCanonical(pose, metrics, scales);

    return clonePoseLandmarks(lastNormalizedPose);
  }

  return {
    normalize,
    getCalibration: () => ({
      target: getCanonicalPoseMetrics(),
      sourceReference: referenceMetrics ? Object.assign({}, referenceMetrics) : null,
      samples: samples.length,
      skippedSuspiciousFrames
    }),
    getLastMetrics: () => lastMetrics ? Object.assign({}, lastMetrics) : null,
    getLastScales: () => lastScales ? Object.assign({}, lastScales) : null,
    getState: () => ({
      calibration: referenceMetrics ? Object.assign({}, referenceMetrics) : null,
      lastMetrics: lastMetrics ? Object.assign({}, lastMetrics) : null,
      lastScales: lastScales ? Object.assign({}, lastScales) : null,
      samples: samples.length,
      skippedSuspiciousFrames,
      target: getCanonicalPoseMetrics()
    }),
    reset: () => {
      samples.length = 0;
      referenceMetrics = null;
      lastMetrics = null;
      lastScales = null;
      lastNormalizedPose = null;
      skippedSuspiciousFrames = 0;
    }
  };
}

function createAvatarBoundsStabilizer(options = {}) {
  const scaleClamp = options.scaleClamp || POSE_OUTPUT_SCALE_CLAMP;
  const calibrationFrames = options.calibrationFrames || POSE_CAPTURE_CALIBRATION_FRAMES;
  const samples = [];
  let referenceMetrics = null;
  let lastScaleX = 1;
  let lastScaleY = 1;
  let lastMetrics = null;
  let lastScales = null;
  let lastStabilizedPose = null;
  let skippedSuspiciousFrames = 0;

  function rememberReference(metrics) {
    if (!metrics || referenceMetrics || samples.length >= calibrationFrames) return;
    if (isSuspiciousPoseMetricSample(metrics, samples)) {
      skippedSuspiciousFrames++;
      return;
    }
    samples.push(metrics);
    if (samples.length < calibrationFrames) return;
    referenceMetrics = summarizePoseMetricSamples(samples);
  }

  function stabilize(poseLandmarks) {
    const pose = clonePoseLandmarks(poseLandmarks);
    const metrics = getPoseScaleMetrics(pose);
    if (!metrics) {
      skippedSuspiciousFrames++;
      return lastStabilizedPose ? clonePoseLandmarks(lastStabilizedPose) : pose;
    }

    rememberReference(metrics);
    if (referenceMetrics && isSuspiciousPoseMetricAgainstReference(metrics, referenceMetrics)) {
      skippedSuspiciousFrames++;
      return lastStabilizedPose ? clonePoseLandmarks(lastStabilizedPose) : pose;
    }
    const canonicalScales = getCanonicalRetargetScales(metrics, Object.assign({}, scaleClamp, { blend: 1 }));
    const targetScaleX = clamp(canonicalScales.x, scaleClamp.minX, scaleClamp.maxX);
    const targetScaleY = clamp(canonicalScales.y, scaleClamp.minY, scaleClamp.maxY);
    const limitedScaleX = clamp(targetScaleX, lastScaleX - scaleClamp.maxFrameScaleStep, lastScaleX + scaleClamp.maxFrameScaleStep);
    const limitedScaleY = clamp(targetScaleY, lastScaleY - scaleClamp.maxFrameScaleStep, lastScaleY + scaleClamp.maxFrameScaleStep);

    lastScaleX = lastScaleX + (limitedScaleX - lastScaleX) * scaleClamp.smooth;
    lastScaleY = lastScaleY + (limitedScaleY - lastScaleY) * scaleClamp.smooth;
    lastMetrics = Object.assign({}, metrics);
    lastScales = {
      x: lastScaleX,
      y: lastScaleY,
      z: (lastScaleX + lastScaleY) / 2,
      rawX: canonicalScales.rawX,
      rawY: canonicalScales.rawY
    };
    lastStabilizedPose = retargetPoseToCanonical(pose, metrics, lastScales);

    return clonePoseLandmarks(lastStabilizedPose);
  }

  return {
    stabilize,
    getCalibration: () => ({
      target: getCanonicalPoseMetrics(),
      sourceReference: referenceMetrics ? Object.assign({}, referenceMetrics) : null,
      samples: samples.length,
      skippedSuspiciousFrames
    }),
    getLastMetrics: () => lastMetrics ? Object.assign({}, lastMetrics) : null,
    getLastScales: () => lastScales ? Object.assign({}, lastScales) : null,
    getState: () => ({
      calibration: referenceMetrics ? Object.assign({}, referenceMetrics) : null,
      lastMetrics: lastMetrics ? Object.assign({}, lastMetrics) : null,
      lastScales: lastScales ? Object.assign({}, lastScales) : null,
      samples: samples.length,
      skippedSuspiciousFrames,
      target: getCanonicalPoseMetrics()
    }),
    reset: () => {
      samples.length = 0;
      referenceMetrics = null;
      lastScaleX = 1;
      lastScaleY = 1;
      lastMetrics = null;
      lastScales = null;
      lastStabilizedPose = null;
      skippedSuspiciousFrames = 0;
    }
  };
}

// Capture normalization improves future datasets; output stabilization keeps older models from stretching.
const poseCaptureNormalizer = createPoseNormalizer();
const poseQualityGate = createPoseQualityGate();
const avatarOutputStabilizer = createAvatarBoundsStabilizer();
window.Dancing5PoseCalibration = {
  getCapture: () => poseCaptureNormalizer.getCalibration(),
  getOutput: () => avatarOutputStabilizer.getCalibration(),
  getQuality: () => poseQualityGate.getState(),
  getLastMetrics: () => ({
    capture: poseCaptureNormalizer.getLastMetrics(),
    output: avatarOutputStabilizer.getLastMetrics(),
    quality: poseQualityGate.getState().lastQualityMetrics
  }),
  getState: () => ({
    capture: poseCaptureNormalizer.getState(),
    output: avatarOutputStabilizer.getState(),
    quality: poseQualityGate.getState()
  }),
  reset: () => {
    capturePose = null;
    poseCaptureNormalizer.reset();
    poseQualityGate.reset();
    avatarOutputStabilizer.reset();
  }
};

function clampPointToDistance(point, anchor, maxDistance) {
  if (!point || !anchor || !Number.isFinite(maxDistance) || maxDistance <= 0) return point;

  const dx = point.x - anchor.x;
  const dy = point.y - anchor.y;
  const distance = Math.hypot(dx, dy);
  if (!distance || distance <= maxDistance) return point;

  const ratio = maxDistance / distance;
  return {
    x: anchor.x + dx * ratio,
    y: anchor.y + dy * ratio
  };
}

function clampPairSpread(leftPoint, rightPoint, minDistance, maxDistance) {
  if (!leftPoint || !rightPoint) return [leftPoint, rightPoint];

  const mid = {
    x: (leftPoint.x + rightPoint.x) / 2,
    y: (leftPoint.y + rightPoint.y) / 2
  };
  const dx = leftPoint.x - rightPoint.x;
  const dy = leftPoint.y - rightPoint.y;
  const distance = Math.hypot(dx, dy);
  const targetDistance = clamp(distance || minDistance, minDistance, maxDistance);
  const ux = distance ? dx / distance : -1;
  const uy = distance ? dy / distance : 0;

  return [
    {
      x: mid.x + ux * targetDistance / 2,
      y: mid.y + uy * targetDistance / 2
    },
    {
      x: mid.x - ux * targetDistance / 2,
      y: mid.y - uy * targetDistance / 2
    }
  ];
}

function projectAvatarPoint(proj, width, height, centerX, centerY, scale) {
  return {
    x: centerX + clamp(proj.x * width * scale, -width * AVATAR_MAX_WIDTH_RATIO, width * AVATAR_MAX_WIDTH_RATIO),
    y: centerY + clamp(proj.y * height * scale, -height * AVATAR_MAX_HEIGHT_RATIO, height * AVATAR_MAX_HEIGHT_RATIO)
  };
}

const MAGIC_CONFIG = {
  maxParticles: 180,
  emitters: [5, 6, 11, 12],
  trailLength: 22,
  idleParticleRate: 2,
  maxBodyWidthRatio: 0.46,
  maxBodyHeightRatio: 0.50
};

const MAGIC_CONNECTIONS = [
  [1, 2], [1, 3], [3, 5],
  [2, 4], [4, 6],
  [1, 7], [2, 8], [7, 8],
  [7, 9], [9, 11],
  [8, 10], [10, 12],
  [1, 8], [2, 7], [5, 6], [11, 12]
];

const magicState = {
  previousPoints: null,
  trails: Array.from({ length: 13 }, () => []),
  particles: [],
  pulse: 0,
  idleSpin: 0
};

function getAverageAudioBand(start, end) {
  if (!newDt || !newDt.length) return 0;
  const safeStart = clamp(start, 0, newDt.length - 1);
  const safeEnd = clamp(end, safeStart, newDt.length - 1);
  let total = 0;
  let count = 0;

  for (let i = safeStart; i <= safeEnd; i++) {
    total += newDt[i] || 0;
    count++;
  }

  return count ? total / count : 0;
}

function getMagicAudioFeatures() {
  const bass = getAverageAudioBand(1, 6);
  const mids = getAverageAudioBand(7, 24);
  const highs = getAverageAudioBand(25, 63);
  const energy = clamp((bass * 1.2 + mids + highs * 0.9) / 3, 0, 1);
  return {
    bass,
    mids,
    highs,
    energy,
    reactive: getMusicReactivityFactor()
  };
}

function getMagicColors(features, variant = 'magic') {
  const base = hexToRgb(visualSettings.avatarColor || DEFAULT_VISUAL_SETTINGS.avatarColor);
  const time = performance.now() * 0.00008;
  const shift = ((features.energy * 160 + features.highs * 120 + time * 360) % 360 + 360) % 360;
  const isMagic2 = variant === 'magic2';
  const accent = `hsl(${shift}, 100%, ${58 + features.highs * 22}%)`;
  const second = `hsl(${(shift + 105 + features.bass * 70) % 360}, 96%, ${48 + features.mids * 24}%)`;
  const glow = `rgba(${base.r}, ${base.g}, ${base.b}, ${0.32 + features.energy * 0.45})`;
  return {
    base: `rgb(${base.r}, ${base.g}, ${base.b})`,
    baseSoft: `rgba(${base.r}, ${base.g}, ${base.b}, 0.18)`,
    glow,
    accent,
    second,
    white: isMagic2
      ? `rgba(120, 210, 230, ${0.16 + features.highs * 0.22})`
      : `rgba(245, 255, 255, ${0.42 + features.highs * 0.45})`
  };
}

function projectMagicPose(poseLandmarks) {
  if (!poseLandmarks || poseLandmarks.length < 13) return null;

  const W = canvasElement.clientWidth;
  const H = canvasElement.clientHeight;
  const centerX = (poseLandmarks[1].x + poseLandmarks[2].x + poseLandmarks[7].x + poseLandmarks[8].x) / 4;
  const centerY = (poseLandmarks[1].y + poseLandmarks[2].y + poseLandmarks[7].y + poseLandmarks[8].y) / 4;
  const centerZ = (poseLandmarks[1].z + poseLandmarks[2].z + poseLandmarks[7].z + poseLandmarks[8].z) / 4;
  const canvasCenterX = W * AVATAR_CENTER_X_RATIO;
  const canvasCenterY = H * AVATAR_CENTER_Y_RATIO + getAvatarVerticalOffset(H);
  const perspective = zoom;
  const viewerDistance = 800;
  const screenFill = 0.9 + normalizePercentSlider(visualSettings.motionAmount, DEFAULT_VISUAL_SETTINGS.motionAmount) / 100 * 0.45;
  const scale = AVATAR_DRAW_SCALE * screenFill;

  function project3D(x, y, z) {
    z = clamp(z / 2, -2.5, 2.5);
    const rotX = x * Math.cos(cameraAngleY) - z * Math.sin(cameraAngleY);
    const rotZ = z * Math.cos(cameraAngleY) + x * Math.sin(cameraAngleY);
    const rotY = y * Math.cos(cameraAngleX) - rotZ * Math.sin(cameraAngleX);
    const adjZ = rotZ * Math.cos(cameraAngleX) + y * Math.sin(cameraAngleX);
    const ps = perspective / (viewerDistance - adjZ);

    return {
      x: canvasCenterX + clamp(rotX * ps * W * scale, -W * MAGIC_CONFIG.maxBodyWidthRatio, W * MAGIC_CONFIG.maxBodyWidthRatio),
      y: canvasCenterY + clamp(rotY * ps * H * scale, -H * MAGIC_CONFIG.maxBodyHeightRatio, H * MAGIC_CONFIG.maxBodyHeightRatio)
    };
  }

  const points = poseLandmarks.map(point => point ? project3D(point.x - centerX, point.y - centerY, point.z - centerZ) : null);
  const rawShoulderW = points[1] && points[2] ? Math.hypot(points[1].x - points[2].x, points[1].y - points[2].y) : AVATAR_REFERENCE_SHOULDER_WIDTH;
  const shoulderW = clamp(AVATAR_REFERENCE_SHOULDER_WIDTH + (rawShoulderW - AVATAR_REFERENCE_SHOULDER_WIDTH) * 0.42, 62, 150);
  [points[1], points[2]] = clampPairSpread(points[1], points[2], shoulderW * 0.72, shoulderW * 1.25);
  [points[7], points[8]] = clampPairSpread(points[7], points[8], shoulderW * 0.58, shoulderW * 1.08);
  points[3] = clampPointToDistance(points[3], points[1], shoulderW * 1.12);
  points[4] = clampPointToDistance(points[4], points[2], shoulderW * 1.12);
  points[5] = clampPointToDistance(points[5], points[3], shoulderW * 1.16);
  points[6] = clampPointToDistance(points[6], points[4], shoulderW * 1.16);

  return {
    points,
    center: {
      x: canvasCenterX,
      y: canvasCenterY
    },
    shoulderW
  };
}

function measureMagicMotion(points) {
  if (!points || !magicState.previousPoints) return 0;
  let total = 0;
  let count = 0;

  for (let i = 0; i < points.length; i++) {
    const point = points[i];
    const previous = magicState.previousPoints[i];
    if (!point || !previous) continue;
    total += Math.hypot(point.x - previous.x, point.y - previous.y);
    count++;
  }

  return count ? clamp(total / count / 36, 0, 1) : 0;
}

function rememberMagicTrails(points) {
  if (!points) return;
  for (let i = 0; i < Math.min(points.length, magicState.trails.length); i++) {
    if (!points[i]) continue;
    const trail = magicState.trails[i];
    trail.push({ x: points[i].x, y: points[i].y });
    while (trail.length > MAGIC_CONFIG.trailLength) trail.shift();
  }
}

function emitMagicParticle(x, y, color, power, angleBias) {
  if (magicState.particles.length >= MAGIC_CONFIG.maxParticles) {
    magicState.particles.splice(0, magicState.particles.length - MAGIC_CONFIG.maxParticles + 1);
  }

  const angle = angleBias + (Math.random() - 0.5) * Math.PI * 1.6;
  const speed = 0.6 + Math.random() * (2.8 + power * 5);
  magicState.particles.push({
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    life: 28 + Math.random() * 34 + power * 42,
    age: 0,
    size: 1.5 + Math.random() * (3.5 + power * 7),
    color
  });
}

function updateAndDrawMagicParticles(features, colors) {
  canvasCtx.save();
  canvasCtx.globalCompositeOperation = 'lighter';

  for (let i = magicState.particles.length - 1; i >= 0; i--) {
    const particle = magicState.particles[i];
    particle.age++;
    particle.vx *= 0.985;
    particle.vy = particle.vy * 0.985 - 0.008 * features.bass;
    particle.x += particle.vx;
    particle.y += particle.vy;

    const lifeRatio = 1 - particle.age / particle.life;
    if (lifeRatio <= 0) {
      magicState.particles.splice(i, 1);
      continue;
    }

    canvasCtx.globalAlpha = lifeRatio * (0.35 + features.highs * 0.65);
    canvasCtx.fillStyle = particle.color || colors.accent;
    canvasCtx.beginPath();
    canvasCtx.arc(particle.x, particle.y, particle.size * lifeRatio, 0, Math.PI * 2);
    canvasCtx.fill();
  }

  canvasCtx.restore();
}

function getMagicBorderPoint(origin, angle, width, height) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const candidates = [];

  if (Math.abs(dx) > 0.0001) {
    candidates.push((0 - origin.x) / dx);
    candidates.push((width - origin.x) / dx);
  }
  if (Math.abs(dy) > 0.0001) {
    candidates.push((0 - origin.y) / dy);
    candidates.push((height - origin.y) / dy);
  }

  let best = Infinity;
  candidates.forEach(value => {
    if (value > 0 && value < best) best = value;
  });

  if (!Number.isFinite(best)) best = Math.max(width, height);

  return {
    x: clamp(origin.x + dx * best, 0, width),
    y: clamp(origin.y + dy * best, 0, height)
  };
}

function renderMagicBackground(poseLandmarks) {
  const W = canvasElement.clientWidth;
  const H = canvasElement.clientHeight;
  const features = getMagicAudioFeatures();
  const colors = getMagicColors(features);
  const projected = projectMagicPose(poseLandmarks);
  const center = projected && projected.points[1] && projected.points[2]
    ? {
        x: (projected.points[1].x + projected.points[2].x + (projected.points[7] ? projected.points[7].x : projected.center.x) + (projected.points[8] ? projected.points[8].x : projected.center.x)) / 4,
        y: (projected.points[1].y + projected.points[2].y + (projected.points[7] ? projected.points[7].y : projected.center.y) + (projected.points[8] ? projected.points[8].y : projected.center.y)) / 4
      }
    : {
        x: W * (0.5 + Math.sin(performance.now() * 0.00025) * 0.08),
        y: H * (0.48 + Math.cos(performance.now() * 0.0002) * 0.06)
      };

  const time = performance.now() * 0.001;
  clearAvatarCanvas();

  const bg = canvasCtx.createRadialGradient(center.x, center.y, 10, center.x, center.y, Math.max(W, H) * (0.55 + features.bass * 0.25));
  bg.addColorStop(0, `rgba(255,255,255,${0.08 + features.energy * 0.12})`);
  bg.addColorStop(0.18, colors.baseSoft);
  bg.addColorStop(0.48, `rgba(0, 255, 190, ${0.06 + features.mids * 0.10})`);
  bg.addColorStop(1, 'rgba(0,0,0,0.02)');
  canvasCtx.fillStyle = bg;
  canvasCtx.fillRect(0, 0, W, H);

  canvasCtx.save();
  canvasCtx.globalCompositeOperation = 'lighter';
  const waveCount = 5;
  for (let i = 0; i < waveCount; i++) {
    const radius = ((time * (42 + i * 6) + i * 130) % (Math.max(W, H) * 0.9)) + features.bass * 90;
    canvasCtx.strokeStyle = i % 2 ? colors.accent : colors.second;
    canvasCtx.globalAlpha = clamp(0.20 - i * 0.024 + features.energy * 0.20, 0.04, 0.42);
    canvasCtx.lineWidth = 1.5 + features.bass * 8 + i * 0.55;
    canvasCtx.beginPath();
    canvasCtx.arc(center.x, center.y, radius, 0, Math.PI * 2);
    canvasCtx.stroke();
  }

  const gridLines = 12;
  canvasCtx.globalAlpha = 0.10 + features.highs * 0.12;
  canvasCtx.strokeStyle = colors.white;
  canvasCtx.lineWidth = 1;
  for (let i = 0; i < gridLines; i++) {
    const y = (H / gridLines) * i + Math.sin(time * 0.8 + i) * (12 + features.mids * 42);
    canvasCtx.beginPath();
    canvasCtx.moveTo(0, y);
    for (let x = 0; x <= W; x += 80) {
      canvasCtx.lineTo(x, y + Math.sin(time + x * 0.012 + i) * (10 + features.bass * 34));
    }
    canvasCtx.stroke();
  }
  canvasCtx.restore();
}

function renderFrameBase(poseLandmarks) {
  const wantsFullscreen = visualSettings.backgroundMode === 'magic' ||
    visualSettings.backgroundMode === CAMERA_BACKGROUND_MODE ||
    visualSettings.avatarStyle === 'magic' ||
    visualSettings.avatarStyle === 'magic2';
  setAvatarCanvasLayout(wantsFullscreen ? 'fullscreen' : 'normal');

  if (visualSettings.backgroundMode === 'magic') {
    renderMagicBackground(poseLandmarks);
  } else if (visualSettings.backgroundMode === CAMERA_BACKGROUND_MODE) {
    drawCameraBackground();
  } else {
    clearAvatarCanvas();
  }
}

function renderIdleVisualFrame() {
  if (visualSettings.avatarStyle === 'magic' || visualSettings.avatarStyle === 'magic2') {
    renderMagicAvatar(null);
    return;
  }

  if (visualSettings.backgroundMode === 'magic') {
    renderMagicAvatar(null);
    return;
  }

  if (visualSettings.backgroundMode === CAMERA_BACKGROUND_MODE) {
    renderFrameBase(null);
  }
}

function getRegularAvatarStageMetrics() {
  return {
    x: 0,
    y: 0,
    width: canvasElement.clientWidth,
    height: canvasElement.clientHeight
  };
}

function renderMagicAvatar(poseLandmarks) {
  renderFrameBase(poseLandmarks);

  const variant = visualSettings.avatarStyle === 'magic2' ? 'magic2' : 'magic';
  const isMagic2 = variant === 'magic2';
  const projected = projectMagicPose(poseLandmarks);
  const features = getMagicAudioFeatures();
  const colors = getMagicColors(features, variant);
  const W = canvasElement.clientWidth;
  const H = canvasElement.clientHeight;
  const time = performance.now() * 0.001;

  if (!projected || !projected.points) {
    magicState.idleSpin += 0.012 + features.energy * 0.03;
    const idleCenter = {
      x: W * 0.5,
      y: H * 0.48 + getAvatarVerticalOffset(H)
    };
    canvasCtx.save();
    canvasCtx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) {
      const angle = magicState.idleSpin + i * Math.PI * 2 / 7;
      const r = 80 + i * 18 + features.bass * 120;
      canvasCtx.strokeStyle = i % 2 ? colors.accent : colors.second;
      canvasCtx.globalAlpha = 0.18 + features.energy * 0.22;
      canvasCtx.lineWidth = 1 + features.mids * 5;
      canvasCtx.beginPath();
      canvasCtx.ellipse(idleCenter.x, idleCenter.y, r, r * 0.36, angle, 0, Math.PI * 2);
      canvasCtx.stroke();
    }
    canvasCtx.restore();

    for (let i = 0; i < MAGIC_CONFIG.idleParticleRate + Math.round(features.highs * 4); i++) {
      emitMagicParticle(
        idleCenter.x + Math.cos(time + i) * 60,
        idleCenter.y + Math.sin(time * 1.2 + i) * 50,
        i % 2 ? colors.accent : colors.second,
        0.25 + features.energy,
        time + i
      );
    }
    updateAndDrawMagicParticles(features, colors);
    magicState.previousPoints = null;
    return;
  }

  const points = projected.points;
  const motionEnergy = measureMagicMotion(points);
  const intensity = clamp((features.energy * features.reactive + motionEnergy * 1.35) / 2, 0, 1.6);
  const thickness = visualSettings.avatarThickness || 1;
  const headScale = visualSettings.avatarHeadScale || 1;
  const magicHeadScale = getAvatarHeadScaleMultiplier(variant);
  const trailAlpha = clamp(0.10 + intensity * 0.18, 0.10, 0.38);
  const pulse = 1 + features.bass * 0.7 + motionEnergy * 0.65;
  const torso = points[1] && points[2] && points[7] && points[8]
    ? {
        x: (points[1].x + points[2].x + points[7].x + points[8].x) / 4,
        y: (points[1].y + points[2].y + points[7].y + points[8].y) / 4
      }
    : projected.center;

  magicState.pulse = magicState.pulse * 0.86 + pulse * 0.14;
  rememberMagicTrails(points);

  canvasCtx.save();
  canvasCtx.globalCompositeOperation = 'lighter';
  canvasCtx.lineCap = 'round';
  canvasCtx.lineJoin = 'round';

  // Trails from every joint: slow movement is smooth, fast movement makes brighter streaks.
  for (let i = 0; i < magicState.trails.length; i++) {
    const trail = magicState.trails[i];
    if (trail.length < 2) continue;
    canvasCtx.beginPath();
    canvasCtx.moveTo(trail[0].x, trail[0].y);
    for (let j = 1; j < trail.length; j++) {
      const prev = trail[j - 1];
      const current = trail[j];
      const midX = (prev.x + current.x) / 2;
      const midY = (prev.y + current.y) / 2;
      canvasCtx.quadraticCurveTo(prev.x, prev.y, midX, midY);
    }
    canvasCtx.strokeStyle = i % 2 ? colors.accent : colors.second;
    canvasCtx.globalAlpha = trailAlpha * (i === 5 || i === 6 ? 1.45 : 1);
    canvasCtx.lineWidth = clamp((2 + features.mids * 10 + motionEnergy * 8) * thickness, 1, 22);
    canvasCtx.stroke();
  }

  // Magic keeps visible animated body ribbons; Magic-2 turns invisible body segments into screen-edge beam emitters.
  MAGIC_CONNECTIONS.forEach(([a, b], index) => {
    const pa = points[a];
    const pb = points[b];
    if (!pa || !pb) return;

    const dx = pb.x - pa.x;
    const dy = pb.y - pa.y;

    if (!isMagic2) {
      const normalX = -dy * 0.11 * Math.sin(time * 2.2 + index);
      const normalY = dx * 0.11 * Math.cos(time * 1.9 + index);
      const curveX = (pa.x + pb.x) / 2 + normalX * (0.35 + features.mids + motionEnergy);
      const curveY = (pa.y + pb.y) / 2 + normalY * (0.35 + features.mids + motionEnergy);
      canvasCtx.beginPath();
      canvasCtx.moveTo(pa.x, pa.y);
      canvasCtx.quadraticCurveTo(curveX, curveY, pb.x, pb.y);
      canvasCtx.strokeStyle = index % 3 === 0 ? colors.accent : (index % 3 === 1 ? colors.second : colors.white);
      canvasCtx.globalAlpha = clamp(0.30 + intensity * 0.28, 0.22, 0.82);
      canvasCtx.lineWidth = clamp((3.5 + features.mids * 13 + features.bass * 7) * thickness, 2, 30);
      canvasCtx.stroke();
      return;
    }

    const segmentAngle = Math.atan2(dy, dx);
    const samples = 2 + Math.round(features.mids * 2 + motionEnergy * 3);

    for (let sample = 0; sample < samples; sample++) {
      const t = (sample + 1) / (samples + 1);
      const wave = Math.sin(time * (2.2 + features.highs * 3.5) + index * 1.7 + sample * 2.4);
      const side = ((index + sample) % 2 === 0 ? 1 : -1);
      const emitter = {
        x: pa.x + dx * t + (-dy) * 0.10 * wave,
        y: pa.y + dy * t + dx * 0.10 * wave
      };
      const angle = segmentAngle
        + side * (Math.PI / 2 + 0.25 + features.bass * 0.8)
        + wave * (0.55 + motionEnergy * 1.1);
      const edge = getMagicBorderPoint(emitter, angle, W, H);
      const ctrlDistance = 70 + features.bass * 180 + motionEnergy * 150;
      const ctrl = {
        x: emitter.x + Math.cos(angle + side * 0.8) * ctrlDistance,
        y: emitter.y + Math.sin(angle + side * 0.8) * ctrlDistance
      };
      const beamColor = (index + sample) % 3 === 0 ? colors.accent : ((index + sample) % 3 === 1 ? colors.second : colors.white);

      canvasCtx.beginPath();
      canvasCtx.moveTo(emitter.x, emitter.y);
      canvasCtx.quadraticCurveTo(ctrl.x, ctrl.y, edge.x, edge.y);
      canvasCtx.strokeStyle = beamColor;
      canvasCtx.globalAlpha = clamp(0.10 + intensity * 0.22 + features.highs * 0.14, 0.08, 0.56);
      canvasCtx.lineWidth = clamp((1.1 + features.mids * 7 + motionEnergy * 6) * thickness, 0.8, 16);
      canvasCtx.stroke();

      if (features.highs + motionEnergy > 0.42 && sample === 0) {
        emitMagicParticle(emitter.x, emitter.y, beamColor, intensity, angle);
      }
    }
  });

  // Mesh polygons around torso and extremities.
  const meshSets = [
    [1, 2, 8, 7],
    [1, 3, 5, 6, 4, 2],
    [7, 9, 11, 12, 10, 8]
  ];
  meshSets.forEach((set, i) => {
    const first = points[set[0]];
    if (!first) return;
    canvasCtx.beginPath();
    canvasCtx.moveTo(first.x, first.y);
    for (let j = 1; j < set.length; j++) {
      const point = points[set[j]];
      if (point) canvasCtx.lineTo(point.x, point.y);
    }
    canvasCtx.closePath();
    canvasCtx.globalAlpha = clamp(0.08 + features.bass * 0.16 + motionEnergy * 0.15, 0.06, 0.38);
    canvasCtx.fillStyle = i === 1 ? colors.accent : colors.second;
    canvasCtx.fill();
    canvasCtx.globalAlpha = clamp(0.22 + features.highs * 0.35, 0.16, 0.68);
    canvasCtx.strokeStyle = colors.white;
    canvasCtx.lineWidth = 1 + features.highs * 3;
    canvasCtx.stroke();
  });

  // Torso halo/portal controlled by body center.
  const haloRadius = projected.shoulderW * (1.35 + features.bass * 1.7 + motionEnergy * 0.8);
  canvasCtx.globalAlpha = clamp(0.16 + features.bass * 0.42, 0.12, 0.72);
  canvasCtx.strokeStyle = colors.accent;
  canvasCtx.lineWidth = clamp((2 + features.bass * 12) * thickness, 1, 22);
  canvasCtx.beginPath();
  canvasCtx.ellipse(torso.x, torso.y, haloRadius, haloRadius * (0.42 + features.mids * 0.35), time * 0.9 + motionEnergy, 0, Math.PI * 2);
  canvasCtx.stroke();

  // Nodes keep the human body readable.
  points.forEach((point, index) => {
    if (!point) return;
    const isHand = index === 5 || index === 6;
    const isFoot = index === 11 || index === 12;
    const isHead = index === 0;
    const radius = (isHand ? 8 : isFoot ? 6 : 5) * headScale * (isHead ? magicHeadScale : 1) * (0.85 + features.bass * 0.55 + motionEnergy * 0.45);
    const gradient = canvasCtx.createRadialGradient(point.x, point.y, 0, point.x, point.y, radius * 3.2);
    gradient.addColorStop(0, colors.white);
    gradient.addColorStop(0.35, index % 2 ? colors.accent : colors.second);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    canvasCtx.globalAlpha = isHand ? 0.95 : 0.72;
    canvasCtx.fillStyle = gradient;
    canvasCtx.beginPath();
    canvasCtx.arc(point.x, point.y, radius * 3.2, 0, Math.PI * 2);
    canvasCtx.fill();
  });

  canvasCtx.restore();

  // Emitters: hands and feet throw sparks/waves, more on highs and fast motion.
  const emitCount = Math.round(1 + features.highs * 7 + motionEnergy * 8);
  MAGIC_CONFIG.emitters.forEach((idx, emitterIndex) => {
    const point = points[idx];
    const previous = magicState.previousPoints && magicState.previousPoints[idx];
    if (!point) return;
    const angleBias = previous ? Math.atan2(point.y - previous.y, point.x - previous.x) : time + emitterIndex;
    for (let i = 0; i < emitCount; i++) {
      emitMagicParticle(point.x, point.y, emitterIndex % 2 ? colors.accent : colors.second, intensity, angleBias);
    }
  });

  updateAndDrawMagicParticles(features, colors);
  magicState.previousPoints = points.map(point => point ? { x: point.x, y: point.y } : null);
}

function normalizeHexColor(value, fallback) {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : fallback;
}

function normalizeAvatarThickness(value) {
  const numberValue = parseFloat(value);
  return Number.isFinite(numberValue) ? clamp(numberValue, 0.4, 2.4) : DEFAULT_VISUAL_SETTINGS.avatarThickness;
}

function normalizeAvatarHeadScale(value) {
  const numberValue = parseFloat(value);
  return Number.isFinite(numberValue) ? clamp(numberValue, 0.65, 2.4) : DEFAULT_VISUAL_SETTINGS.avatarHeadScale;
}

function normalizeAvatarModeName(mode) {
  return String(mode || '')
    .toLowerCase()
    .replace(/[\s_-]+/g, '');
}

function getAvatarHeadScaleMultiplier(mode = visualSettings.avatarStyle) {
  const normalizedMode = normalizeAvatarModeName(mode);
  return ['lesaint', 'myhead', 'magic', 'magic2'].includes(normalizedMode) ? 2.5 : 0.8;
}

function getVisualAvatarHeadScale(mode = visualSettings.avatarStyle) {
  return (visualSettings.avatarHeadScale || 1) * getAvatarHeadScaleMultiplier(mode);
}

function clampHeadSizeToCanvas(size, minSize, maxRatio = 0.58) {
  const maxSize = Math.max(minSize, Math.min(canvasElement.clientWidth, canvasElement.clientHeight) * maxRatio);
  return clamp(size, minSize, maxSize);
}

function clampHeadWidthForAnchor(width, minWidth, aspectRatio, anchorY, topOffsetRatio, maxRatio = 0.58) {
  const canvasMax = clampHeadSizeToCanvas(width, minWidth, maxRatio);
  const topMax = Number.isFinite(anchorY) && anchorY > 0
    ? Math.max(minWidth, anchorY / Math.max(0.01, aspectRatio * topOffsetRatio))
    : canvasMax;
  return Math.min(canvasMax, topMax);
}

function normalizePercentSlider(value, fallback) {
  const numberValue = parseFloat(value);
  return Number.isFinite(numberValue) ? clamp(numberValue, 0, 100) : fallback;
}

function getMusicReactivityFactor() {
  return clamp((visualSettings.musicReactivity || 50) / 50, 0.25, 2);
}

function getMotionAmountFactor() {
  const value = normalizePercentSlider(visualSettings.motionAmount, DEFAULT_VISUAL_SETTINGS.motionAmount);
  return 0.25 + (value / 100) * 1.5;
}

function hexToRgb(hex) {
  const clean = normalizeHexColor(hex, DEFAULT_VISUAL_SETTINGS.avatarColor).slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16)
  };
}

function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map(value => {
    const safe = clamp(Math.round(value), 0, 255);
    return safe.toString(16).padStart(2, '0');
  }).join('');
}

function mixColor(hex, targetHex, amount) {
  const base = hexToRgb(hex);
  const target = hexToRgb(targetHex);
  return rgbToHex(
    base.r + (target.r - base.r) * amount,
    base.g + (target.g - base.g) * amount,
    base.b + (target.b - base.b) * amount
  );
}

function getAvatarPalette() {
  const base = normalizeHexColor(visualSettings.avatarColor, DEFAULT_VISUAL_SETTINGS.avatarColor);
  const style = visualSettings.avatarStyle || DEFAULT_VISUAL_SETTINGS.avatarStyle;

  if (style === 'neon') {
    return {
      torso: mixColor(base, '#00ff99', 0.28),
      limb: base,
      joint: '#ffffff',
      dark: '#061018',
      visor: '#00ffcc',
      accent: '#ff2f92',
      stroke: '#001a18'
    };
  }

  if (style === 'wire') {
    return {
      torso: mixColor(base, '#000000', 0.35),
      limb: mixColor(base, '#ffffff', 0.12),
      joint: '#ffcc33',
      dark: '#111111',
      visor: '#e8faff',
      accent: '#ffcc33',
      stroke: '#e8faff'
    };
  }

  return {
    torso: mixColor(base, '#000000', 0.28),
    limb: base,
    joint: mixColor(base, '#ffffff', 0.35),
    dark: '#1a2248',
    visor: '#00d4ff',
    accent: '#ff6b35',
    stroke: '#1a2248'
  };
}

function applyVisualSettings(settings) {
  const previousBackgroundMode = visualSettings.backgroundMode;
  visualSettings = Object.assign({}, DEFAULT_VISUAL_SETTINGS, settings || {});
  visualSettings.avatarStyle = ['robot', 'myHead', 'neon', 'wire', 'leSaint', 'magic', 'magic2'].includes(visualSettings.avatarStyle)
    ? visualSettings.avatarStyle
    : DEFAULT_VISUAL_SETTINGS.avatarStyle;
  visualSettings.avatarColor = normalizeHexColor(visualSettings.avatarColor, DEFAULT_VISUAL_SETTINGS.avatarColor);
  visualSettings.avatarThickness = normalizeAvatarThickness(visualSettings.avatarThickness);
  visualSettings.avatarHeadScale = normalizeAvatarHeadScale(visualSettings.avatarHeadScale);
  visualSettings.musicReactivity = normalizePercentSlider(visualSettings.musicReactivity, DEFAULT_VISUAL_SETTINGS.musicReactivity);
  visualSettings.motionAmount = normalizePercentSlider(visualSettings.motionAmount, DEFAULT_VISUAL_SETTINGS.motionAmount);
  visualSettings.backgroundMode = CAMERA_BACKGROUND_MODES.includes(visualSettings.backgroundMode)
    ? visualSettings.backgroundMode
    : DEFAULT_VISUAL_SETTINGS.backgroundMode;
  visualSettings.backgroundColor = normalizeHexColor(visualSettings.backgroundColor, DEFAULT_VISUAL_SETTINGS.backgroundColor);

  if (avatarStyleSelect) avatarStyleSelect.value = visualSettings.avatarStyle;
  if (avatarColorInput) avatarColorInput.value = visualSettings.avatarColor;
  if (avatarThicknessSlider) avatarThicknessSlider.value = visualSettings.avatarThickness;
  if (avatarHeadScaleSlider) avatarHeadScaleSlider.value = visualSettings.avatarHeadScale;
  if (musicReactivitySlider) musicReactivitySlider.value = visualSettings.musicReactivity;
  if (motionAmountSlider) motionAmountSlider.value = visualSettings.motionAmount;
  if (backgroundModeSelect) backgroundModeSelect.value = visualSettings.backgroundMode;
  if (backgroundColorInput) backgroundColorInput.value = visualSettings.backgroundColor;
  if (avatarHeadPictureControls) {
    avatarHeadPictureControls.style.display = visualSettings.avatarStyle === 'myHead' ? '' : 'none';
  }
  document.body.classList.toggle('dancing5-bg-gradient', visualSettings.backgroundMode === 'gradient');
  if (visualSettings.backgroundMode === 'solid') {
    document.body.style.backgroundColor = visualSettings.backgroundColor;
  } else {
    document.body.style.backgroundColor = '';
  }

  if (visualSettings.backgroundMode === CAMERA_BACKGROUND_MODE) {
    const fallbackMode = previousBackgroundMode && previousBackgroundMode !== CAMERA_BACKGROUND_MODE
      ? previousBackgroundMode
      : DEFAULT_VISUAL_SETTINGS.backgroundMode;
    if (!cameraBackgroundStream) startCameraBackground(fallbackMode);
  } else if (previousBackgroundMode === CAMERA_BACKGROUND_MODE || cameraBackgroundStream) {
    stopCameraBackground();
  }
}

function requestAvatarRedraw() {
  requestAnimationFrame(() => {
    if (flagLearned == 0 && allPos && allPos.length > 0) {
      drawBoy(allPos);
      return;
    }

    if (nextBrainPos && nextBrainPos.length) {
      drawBoy(nextBrainPos);
      return;
    }

    if (lastBrainPos && lastBrainPos.length) {
      drawBoy(lastBrainPos);
      return;
    }

    visualize();
  });
}

function readVisualSettingsFromControls() {
  applyVisualSettings({
    avatarStyle: avatarStyleSelect ? avatarStyleSelect.value : visualSettings.avatarStyle,
    avatarColor: avatarColorInput ? avatarColorInput.value : visualSettings.avatarColor,
    avatarThickness: avatarThicknessSlider ? avatarThicknessSlider.value : visualSettings.avatarThickness,
    avatarHeadScale: avatarHeadScaleSlider ? avatarHeadScaleSlider.value : visualSettings.avatarHeadScale,
    musicReactivity: musicReactivitySlider ? musicReactivitySlider.value : visualSettings.musicReactivity,
    motionAmount: motionAmountSlider ? motionAmountSlider.value : visualSettings.motionAmount,
    backgroundMode: backgroundModeSelect ? backgroundModeSelect.value : visualSettings.backgroundMode,
    backgroundColor: backgroundColorInput ? backgroundColorInput.value : visualSettings.backgroundColor
  });
  requestAvatarRedraw();
  scheduleLastSessionSave();
}

if (avatarStyleSelect) avatarStyleSelect.addEventListener('change', readVisualSettingsFromControls);
if (avatarHeadPictureSelect) {
  avatarHeadPictureSelect.addEventListener('change', () => {
    setCustomHeadPicture(avatarHeadPictureSelect.value);
    scheduleLastSessionSave();
  });
}
if (avatarHeadPictureUploadBtn && avatarHeadPictureInput) {
  avatarHeadPictureUploadBtn.addEventListener('click', () => avatarHeadPictureInput.click());
}
if (avatarHeadPictureInput) {
  avatarHeadPictureInput.addEventListener('change', async event => {
    const file = event.target.files && event.target.files[0];
    try {
      await saveUploadedHeadPicture(file);
    } finally {
      avatarHeadPictureInput.value = '';
    }
  });
}
if (faceImageSaveBtn) faceImageSaveBtn.addEventListener('click', savePendingFaceImage);
if (faceImageDownloadBtn) faceImageDownloadBtn.addEventListener('click', downloadPendingFaceImage);
if (faceImageCancelBtn) faceImageCancelBtn.addEventListener('click', closeFaceImagePreview);
if (avatarColorInput) avatarColorInput.addEventListener('input', readVisualSettingsFromControls);
if (avatarThicknessSlider) avatarThicknessSlider.addEventListener('input', readVisualSettingsFromControls);
if (avatarHeadScaleSlider) avatarHeadScaleSlider.addEventListener('input', readVisualSettingsFromControls);
if (musicReactivitySlider) musicReactivitySlider.addEventListener('input', readVisualSettingsFromControls);
if (motionAmountSlider) motionAmountSlider.addEventListener('input', readVisualSettingsFromControls);
if (audioInputGainSlider) audioInputGainSlider.addEventListener('input', event => updateAudioInputGain(event.target.value));
if (backgroundModeSelect) backgroundModeSelect.addEventListener('change', readVisualSettingsFromControls);
if (backgroundColorInput) backgroundColorInput.addEventListener('input', readVisualSettingsFromControls);
initializeHeadPictureSelect();
updateAudioInputGain(audioInputGainSlider ? audioInputGainSlider.value : audioInputGain);
applyVisualSettings(visualSettings);
hideLoadingSplash();

// A network interpolates positions independently. Rebuild the limb chains
// along their predicted directions using median length ratios from the captures.
function articulateRobotPose(pose) {
  const result = pose.slice();
  const torso = Math.hypot(...['x', 'y', 'z'].map(axis =>
    (pose[1][axis] + pose[2][axis] - pose[7][axis] - pose[8][axis]) / 2));
  if (torso < 0.001) return pose;
  for (const [parent, child, fraction] of ROBOT_BONES) {
    const start = pose[parent], end = pose[child];
    const dx = end.x - start.x, dy = end.y - start.y, dz = end.z - start.z;
    const length = Math.hypot(dx, dy, dz);
    // Retain the direction of a foreshortened or nearly coincident segment.
    const gain = Math.min(3, torso * fraction / Math.max(length, 0.001));
    result[child] = { x: result[parent].x + dx * gain,
      y: result[parent].y + dy * gain, z: result[parent].z + dz * gain };
  }
  return result;
}

const ROBOT_BONES = [
  [1, 3, 0.48], [2, 4, 0.48], [3, 5, 0.50], [4, 6, 0.50],
  [7, 9, 0.78], [8, 10, 0.78], [9, 11, 0.73], [10, 12, 0.73]
];

function drawRobotBoy(poseLandmarks) {
  renderFrameBase(poseLandmarks);

  if (!poseLandmarks || poseLandmarks.length < 13) return;
  const lm = flagLearned ? articulateRobotPose(poseLandmarks) : poseLandmarks;

  // Remap local indexes
  const NOSE = 0,
        LS = 1, RS = 2,
        LE = 3, RE = 4,
        LW = 5, RW = 6,
        LH = 7, RH = 8,
        LK = 9, RK = 10,
        LA = 11, RA = 12;

  const cx = (lm[LS].x + lm[RS].x + lm[LH].x + lm[RH].x) / 4;
  const cy = (lm[LS].y + lm[RS].y + lm[LH].y + lm[RH].y) / 4;

  const scale = AVATAR_DRAW_SCALE;
  const perspective = zoom;
  const viewerDistance = 800;

  const stage = getRegularAvatarStageMetrics();
  const W = stage.width;
  const H = stage.height;
  const stageCenterX = stage.x + W / 2;
  // The torso anchor sits above the midpoint of a standing figure.
  const stageCenterY = stage.y + H * 0.41;

  const pixels = Math.min(H, W * 1.3) * scale;
  const cz = (lm[LS].z + lm[RS].z + lm[LH].z + lm[RH].z) / 4;

  function project3D(x, y, z) {
    z -= cz;

    const rotX = x * Math.cos(cameraAngleY) - z * Math.sin(cameraAngleY);
    const rotZ = z * Math.cos(cameraAngleY) + x * Math.sin(cameraAngleY);

    const rotY = y * Math.cos(cameraAngleX) - rotZ * Math.sin(cameraAngleX);
    const adjZ = rotZ * Math.cos(cameraAngleX) + y * Math.sin(cameraAngleX);

    const ps = perspective / (viewerDistance - adjZ);

    return {
      x: rotX * ps,
      depth: adjZ,
      y: rotY * ps
    };
  }

  function pt(idx) {
    const p = lm[idx];

    if (!p) {
      return { x: stageCenterX, y: stageCenterY };
    }

    const proj = project3D(p.x - cx, p.y - cy, p.z);

    return {
      depth: proj.depth,
      x: proj.x * pixels + stageCenterX,
      y: proj.y * pixels + stageCenterY
    };
  }

  function drawSegment(pa, pb, lmA, lmB, w, fill, stroke = "#1a2248", depthFactor = 0.2) {
    if (!pa || !pb || !lmA || !lmB) return;

    const dx = pb.x - pa.x;
    const dy = pb.y - pa.y;

    const len2d = Math.hypot(dx, dy);

    const dz = Math.min(
      Math.abs(lmA.z - lmB.z) * W * scale * depthFactor,
      w * 0.3
    );

    const len = Math.max(len2d, w * 0.6);
    const finalW = clamp((w + dz) * (visualSettings.avatarThickness || 1), 4, 120);

    const ang = len2d > 1 ? Math.atan2(dy, dx) : 0;
    const r = Math.min(finalW / 2, len / 2);

    canvasCtx.save();
    canvasCtx.translate((pa.x + pb.x) / 2, (pa.y + pb.y) / 2);
    canvasCtx.rotate(ang);

    canvasCtx.beginPath();
    canvasCtx.roundRect(-len / 2, -finalW / 2, len, finalW, r);

    canvasCtx.fillStyle = fill;
    canvasCtx.fill();

    canvasCtx.strokeStyle = stroke;
    canvasCtx.lineWidth = clamp(finalW * 0.08, 1.5, 8);
    canvasCtx.stroke();

    canvasCtx.restore();
  }

  function drawJoint(p, r, fill) {
    if (!p) return;

    r = clamp(r * (visualSettings.avatarThickness || 1), 5, 48);

    canvasCtx.beginPath();
    canvasCtx.arc(p.x, p.y, r, 0, Math.PI * 2);

    canvasCtx.fillStyle = fill;
    canvasCtx.fill();

    canvasCtx.strokeStyle = "#1a1a2e";
    canvasCtx.lineWidth = clamp(r * 0.16, 1.5, 8);
    canvasCtx.stroke();
  }

  function drawCustomHeadImage(x, y, w, h, skew) {
    if (!CUSTOM_HEAD_IMAGE.complete || !CUSTOM_HEAD_IMAGE.naturalWidth) return false;

    const headScale = 1.12;
    const displayW = w * headScale;
    const displayH = h * headScale;
    const anchorX = x + w / 2 + skew * 0.35;
    const anchorY = y + h * 1.03;
    const displayX = anchorX - displayW / 2;
    const displayY = anchorY - displayH;
    const imgRatio = CUSTOM_HEAD_IMAGE.naturalWidth / CUSTOM_HEAD_IMAGE.naturalHeight;
    const boxRatio = displayW / displayH;
    let drawW = displayW;
    let drawH = displayH;
    let drawX = 0;
    let drawY = 0;

    if (imgRatio > boxRatio) {
      drawH = drawW / imgRatio;
      drawY = (displayH - drawH) / 2;
    } else {
      drawW = drawH * imgRatio;
      drawX = (displayW - drawW) / 2;
    }

    canvasCtx.save();
    canvasCtx.translate(displayX, displayY);
    canvasCtx.transform(1, 0, (-1.1 * skew) / displayH, 1, 0, 0);
    canvasCtx.drawImage(CUSTOM_HEAD_IMAGE, drawX, drawY, drawW, drawH);
    canvasCtx.restore();

    return true;
  }

  const palette = getAvatarPalette();
  const TORSO = palette.torso;
  const LIMB = palette.limb;
  const JOINT = palette.joint;
  const DARK = palette.dark;
  const VISOR = palette.visor;
  const ACCENT = palette.accent;

  const p11 = pt(LS);
  const p12 = pt(RS);
  const p13 = pt(LE);
  const p14 = pt(RE);
  const p15 = pt(LW);
  const p16 = pt(RW);
  const p23 = pt(LH);
  const p24 = pt(RH);
  const p25 = pt(LK);
  const p26 = pt(RK);
  const p27 = pt(LA);
  const p28 = pt(RA);

  // Keep the frame proportional to the rib cage even in a side view.
  const torsoLength = Math.hypot(
    (lm[LS].x + lm[RS].x - lm[LH].x - lm[RH].x) / 2,
    (lm[LS].y + lm[RS].y - lm[LH].y - lm[RH].y) / 2,
    (lm[LS].z + lm[RS].z - lm[LH].z - lm[RH].z) / 2
  );
  const shoulderW = clamp(torsoLength * pixels * perspective / viewerDistance * 0.76, 20, 200);

  // Robot part sizes
  const torsoW = clamp(shoulderW * 0.80, 16, 170);

  const armW = clamp(shoulderW * 0.28, 12, 42);
  const foreW = clamp(shoulderW * 0.24, 11, 36);

  const legW = clamp(shoulderW * 0.34, 14, 48);
  const shinW = clamp(shoulderW * 0.30, 13, 42);

  const jointR = clamp(shoulderW * 0.18, 8, 28);

  const handW = clamp(shoulderW * 0.48 * (visualSettings.avatarThickness || 1), 22, 100);
  const handH = clamp(shoulderW * 0.24 * (visualSettings.avatarThickness || 1), 13, 58);

  const footW = clamp(shoulderW * 0.70 * (visualSettings.avatarThickness || 1), 30, 135);
  const footH = clamp(shoulderW * 0.26 * (visualSettings.avatarThickness || 1), 14, 62);

  const pSh = {
    x: (p11.x + p12.x) / 2,
    y: (p11.y + p12.y) / 2
  };
  const shoulderBarSpread = 0.92;
  const pShoulderLeft = {
    x: pSh.x + (p11.x - pSh.x) * shoulderBarSpread,
    y: pSh.y + (p11.y - pSh.y) * shoulderBarSpread
  };
  const pShoulderRight = {
    x: pSh.x + (p12.x - pSh.x) * shoulderBarSpread,
    y: pSh.y + (p12.y - pSh.y) * shoulderBarSpread
  };

  const pHip = {
    x: (p23.x + p24.x) / 2,
    y: (p23.y + p24.y) / 2
  };
  function extremity(anchor, angle, length, thickness) {
    canvasCtx.save();
    canvasCtx.translate(anchor.x, anchor.y);
    canvasCtx.rotate(angle);
    canvasCtx.beginPath();
    canvasCtx.roundRect(-length * 0.22, -thickness / 2, length, thickness, thickness * 0.35);
    canvasCtx.fillStyle = LIMB;
    canvasCtx.strokeStyle = DARK;
    canvasCtx.lineWidth = Math.max(1, thickness * 0.09);
    canvasCtx.fill();
    canvasCtx.stroke();
    canvasCtx.restore();
  }

  function arm(s, e, w, shoulder, elbow, wrist) {
    drawSegment(shoulder, elbow, lm[s], lm[e], armW, LIMB, DARK);
    drawSegment(elbow, wrist, lm[e], lm[w], foreW, LIMB, DARK);
    drawJoint(elbow, jointR * 0.85, JOINT);
    extremity(wrist, Math.atan2(wrist.y - elbow.y, wrist.x - elbow.x), handW * 0.72, handH);
  }

  function leg(h, k, a, hip, knee, ankle, outward) {
    drawSegment(hip, knee, lm[h], lm[k], legW, LIMB, DARK);
    drawSegment(knee, ankle, lm[k], lm[a], shinW, LIMB, DARK);
    drawJoint(knee, jointR, JOINT);
    const shinTilt = Math.atan2(ankle.x - knee.x, ankle.y - knee.y);
    extremity(ankle, (outward < 0 ? Math.PI : 0) - clamp(shinTilt, -0.85, 0.85) * 0.6,
      footW * 0.8, footH);
  }

  const torsoDepth = (p11.depth + p12.depth + p23.depth + p24.depth) / 4;
  // MediaPipe uses smaller z for points nearer the viewer.
  const pieces = [
    { depth: (p13.depth + p15.depth) / 2, draw: () => arm(LS, LE, LW, p11, p13, p15) },
    { depth: (p14.depth + p16.depth) / 2, draw: () => arm(RS, RE, RW, p12, p14, p16) },
    { depth: (p25.depth + p27.depth) / 2, draw: () => leg(LH, LK, LA, p23, p25, p27, Math.sign(p23.x - p24.x)) },
    { depth: (p26.depth + p28.depth) / 2, draw: () => leg(RH, RK, RA, p24, p26, p28, Math.sign(p24.x - p23.x)) },
    { depth: torsoDepth, draw() {
      drawSegment(pSh, pHip, lm[LS], lm[LH], torsoW, TORSO, DARK, 0);
      drawSegment(pShoulderLeft, pShoulderRight, lm[LS], lm[RS], torsoW * 0.40, TORSO, DARK, 0);
      drawSegment(p23, p24, lm[LH], lm[RH], torsoW * 0.52, TORSO, DARK, 0);
    } }
  ];
  pieces.sort((first, second) => second.depth - first.depth).forEach(piece => piece.draw());

function drawSkewedRoundBox(x, y, w, h, skew, radius, fill, stroke, lineWidth) {
  const topLeft = { x: x + skew, y: y };
  const topRight = { x: x + w + skew, y: y };
  const bottomRight = { x: x + w - skew, y: y + h };
  const bottomLeft = { x: x - skew, y: y + h };

  canvasCtx.beginPath();

  canvasCtx.moveTo(topLeft.x + radius, topLeft.y);
  canvasCtx.lineTo(topRight.x - radius, topRight.y);
  canvasCtx.quadraticCurveTo(topRight.x, topRight.y, topRight.x, topRight.y + radius);

  canvasCtx.lineTo(bottomRight.x, bottomRight.y - radius);
  canvasCtx.quadraticCurveTo(bottomRight.x, bottomRight.y, bottomRight.x - radius, bottomRight.y);

  canvasCtx.lineTo(bottomLeft.x + radius, bottomLeft.y);
  canvasCtx.quadraticCurveTo(bottomLeft.x, bottomLeft.y, bottomLeft.x, bottomLeft.y - radius);

  canvasCtx.lineTo(topLeft.x, topLeft.y + radius);
  canvasCtx.quadraticCurveTo(topLeft.x, topLeft.y, topLeft.x + radius, topLeft.y);

  canvasCtx.closePath();

  canvasCtx.fillStyle = fill;
  canvasCtx.fill();

  canvasCtx.strokeStyle = stroke;
  canvasCtx.lineWidth = lineWidth;
  canvasCtx.stroke();
}






  // ---- ROBOT HEAD ----
  const nose = lm[NOSE];
  if (!nose) return;

  const { x: nX, y: nY } = pt(NOSE);
  const headSizeScale = getVisualAvatarHeadScale(visualSettings.avatarStyle);
  const hW = clampHeadWidthForAnchor(shoulderW * 0.63 * headSizeScale, 28, 1.1, nY, 0.62);
  const hH = hW * 1.1;

  const hX = nX - hW / 2;
  const hY = nY - hH * 0.62;

  // Head box
// Estimate head/body rotation from shoulder depth.
// If one shoulder is more forward/backward, skew the head.
const shoulderDepth = lm[LS].z - lm[RS].z;

// Clamp so it stays stylish, not crazy.
const headSkew = clamp(shoulderDepth * hW * 0.85, -hW * 0.22, hW * 0.22);

const faceSkew = headSkew * 0.55;

  const shoulderCenterX = (p11.x + p12.x) / 2;
  const shoulderTopY = Math.min(p11.y, p12.y);
  const attachedHeadW = clampHeadWidthForAnchor(shoulderW * 0.72 * headSizeScale, 28, 1.08, shoulderTopY, 1.01);
  const attachedHeadH = attachedHeadW * 1.08;
  const attachedHeadX = shoulderCenterX - attachedHeadW / 2;
  const attachedHeadY = shoulderTopY - attachedHeadH * 0.92;
  const attachedHeadSkew = headSkew * 0.35;

  if (visualSettings.avatarStyle === 'myHead' && drawCustomHeadImage(attachedHeadX, attachedHeadY, attachedHeadW, attachedHeadH, attachedHeadSkew)) {
    return;
  }

	// Head box with fake 3D rotation
	drawSkewedRoundBox(
	  hX,
	  hY,
	  hW,
	  hH,
	  headSkew,
	  hW * 0.12,
	  TORSO,
	  DARK,
	  clamp(hW * 0.035, 2, 6)
	);
  // Ears / sensors
  [
    [hX - hW * 0.18, hY + hH * 0.25],
    [hX + hW * 1.1, hY + hH * 0.25]
  ].forEach(([ex, ey]) => {
    canvasCtx.beginPath();
    canvasCtx.roundRect(
      ex,
      ey,
      hW * 0.08,
      hH * 0.28,
      clamp(hW * 0.03, 3, 8)
    );

    canvasCtx.fillStyle = DARK;
    canvasCtx.fill();

    canvasCtx.strokeStyle = JOINT;
    canvasCtx.lineWidth = clamp(hW * 0.015, 1, 3);
    canvasCtx.stroke();
  });

  // Visor
  canvasCtx.beginPath();
	drawSkewedRoundBox(
	  hX + hW * 0.1 + faceSkew,
	  hY + hH * 0.22,
	  hW * 0.8,
	  hH * 0.28,
	  headSkew * 0.25,
	  clamp(hW * 0.04, 4, 12),
	  "#001a2e",
	  VISOR,
	  clamp(hW * 0.018, 1.5, 4)
	);

  canvasCtx.fillStyle = "#001a2e";
  canvasCtx.fill();

  canvasCtx.strokeStyle = VISOR;
  canvasCtx.lineWidth = clamp(hW * 0.018, 1.5, 4);
  canvasCtx.stroke();

  // Visor reflection
  canvasCtx.beginPath();
  canvasCtx.roundRect(
    hX + hW * 0.12,
    hY + hH * 0.24,
    hW * 0.76,
    hH * 0.24,
    clamp(hW * 0.03, 3, 10)
  );

  const vg = canvasCtx.createLinearGradient(hX, 0, hX + hW, 0);
  vg.addColorStop(0, "rgba(0,212,255,0.1)");
  vg.addColorStop(0.5, "rgba(0,212,255,0.55)");
  vg.addColorStop(1, "rgba(0,212,255,0.1)");

  canvasCtx.fillStyle = vg;
  canvasCtx.fill();

  // LED eyes
  const eyeY = hY + hH * 0.33;
  const eyeR = clamp(hW * 0.07, 4, 16);

  [-0.25, 0.25].forEach(ox => {
    canvasCtx.beginPath();
    canvasCtx.arc(nX + ox * hW + faceSkew, eyeY, eyeR, 0, Math.PI * 2);

    canvasCtx.fillStyle = VISOR;
    canvasCtx.shadowColor = VISOR;
    canvasCtx.shadowBlur = clamp(hW * 0.08, 6, 18);
    canvasCtx.fill();

    canvasCtx.shadowBlur = 0;
  });

  // Mouth / grille
  canvasCtx.beginPath();
  canvasCtx.roundRect(
   hX + hW * 0.25 + faceSkew,
    hY + hH * 0.62,
    hW * 0.5,
    hH * 0.06,
    clamp(hW * 0.025, 3, 8)
  );

  canvasCtx.fillStyle = "#334";
  canvasCtx.fill();

  canvasCtx.strokeStyle = "#556";
  canvasCtx.lineWidth = 1;
  canvasCtx.stroke();

  for (let i = 0; i < 5; i++) {
    canvasCtx.beginPath();

    canvasCtx.roundRect(
      hX + hW * 0.27 + i * hW * 0.09,
      hY + hH * 0.63,
      hW * 0.05,
      hH * 0.04,
      1
    );

    canvasCtx.fillStyle = i === 2 ? ACCENT : "#556";
    canvasCtx.fill();
  }

  // Antenna
	const antennaX = nX + headSkew * 0.4;

	canvasCtx.beginPath();
	canvasCtx.moveTo(antennaX, hY);
	canvasCtx.lineTo(antennaX + headSkew * 0.25, hY - hH * 0.22);
	canvasCtx.strokeStyle = "#556";
	canvasCtx.lineWidth = clamp(hW * 0.02, 2, 5);
	canvasCtx.stroke();

	canvasCtx.beginPath();
	canvasCtx.arc(
	  antennaX + headSkew * 0.25,
	  hY - hH * 0.25,
	  clamp(hW * 0.04, 4, 12),
	  0,
	  Math.PI * 2
	);

  canvasCtx.fillStyle = ACCENT;
  canvasCtx.shadowColor = ACCENT;
  canvasCtx.shadowBlur = clamp(hW * 0.08, 6, 18);
  canvasCtx.fill();

  canvasCtx.shadowBlur = 0;

  // Chin / plate
  canvasCtx.beginPath();
  canvasCtx.roundRect(
    hX + hW * 0.3 + faceSkew,
    hY + hH * 0.88,
    hW * 0.4,
    hH * 0.1,
    clamp(hW * 0.025, 3, 8)
  );

  canvasCtx.fillStyle = DARK;
  canvasCtx.fill();

  canvasCtx.strokeStyle = JOINT;
  canvasCtx.lineWidth = 1;
  canvasCtx.stroke();
}
 
function drawBoy(dtx) {
  if (visualSettings.avatarStyle === "magic" || visualSettings.avatarStyle === "magic2") {
    renderMagicAvatar(dtx);
    return;
  }

  if (visualSettings.avatarStyle !== "leSaint") {
    drawRobotBoy(dtx);
    return;
  }

	
     renderFrameBase(dtx);
    const scale = AVATAR_DRAW_SCALE;
    const perspective = zoom; // Use zoom as the perspective depth factor
    const viewerDistance = 800; // Simulate distance of the viewer from the projection plane
    const stage = getRegularAvatarStageMetrics();
    const W = stage.width;
    const H = stage.height;

	
    canvasCtx.strokeStyle = visualSettings.avatarColor;
	//'rgba(200,100,10,1)';
	
	var thick = (zoom / 270) * (visualSettings.avatarThickness || 1);
	
	if (thick < 1) thick = 1;
     canvasCtx.lineWidth = thick;
	
	if (thick < 1)thick = 1;
    canvasCtx.lineWidth = thick;

    // Function to apply 3D projection with current rotation and zoom
    function project3D(x, y, z) {
        // Divide Z value by 2 for less influence in the AI model
        z = z / 2;

        // Apply camera rotation around Y axis (as if we are moving the camera)
        const rotatedX = x * Math.cos(cameraAngleY) - z * Math.sin(cameraAngleY);
        const rotatedZ = z * Math.cos(cameraAngleY) + x * Math.sin(cameraAngleY);

        // Apply camera rotation around X axis (as if we are moving the camera)
        const rotatedY = y * Math.cos(cameraAngleX) - rotatedZ * Math.sin(cameraAngleX);
        const adjustedZ = rotatedZ * Math.cos(cameraAngleX) + y * Math.sin(cameraAngleX);

        // Apply perspective projection
        const projectedScale = perspective / (viewerDistance - adjustedZ);
        const projectedX = rotatedX * projectedScale;
        const projectedY = rotatedY * projectedScale;

        return { x: projectedX, y: projectedY };
    }

    function drawPose(poseLandmarks) {
        if (!poseLandmarks  || poseLandmarks == 0) {
         //   console.warn('No pose landmarks to draw');
            return;
        }

        const connections = [
            [1, 2], [1, 3], [3, 5],
            [2, 4], [4, 6],
            [1, 7], [2, 8], [7, 8],
            [7, 9], [9, 11],
            [8, 10], [10, 12]
        ];

        // Get the center position to adjust the model to the middle of the canvas
        const centerX = (poseLandmarks[1].x + poseLandmarks[2].x + poseLandmarks[7].x + poseLandmarks[8].x) / 4;
        const centerY = (poseLandmarks[1].y + poseLandmarks[2].y + poseLandmarks[7].y + poseLandmarks[8].y) / 4;
        const canvasCenterX = stage.x + W / 2;
        const canvasCenterY = stage.y + H / 2 + getAvatarVerticalOffset(H);

        connections.forEach(([startIdx, endIdx]) => {
            const start = poseLandmarks[startIdx];
            const end = poseLandmarks[endIdx];
            if (start && end) {
                const startProj = project3D(start.x - centerX, start.y - centerY, start.z);
                const endProj = project3D(end.x - centerX, end.y - centerY, end.z);

                const startX = startProj.x * W * scale + canvasCenterX;
                const startY = startProj.y * H * scale + canvasCenterY;
                const endX = endProj.x * W * scale + canvasCenterX;
                const endY = endProj.y * H * scale + canvasCenterY;

                canvasCtx.beginPath();
                canvasCtx.moveTo(startX, startY);
                canvasCtx.lineTo(endX, endY);
                canvasCtx.stroke();
            }
        });

        // Draw head with corrected position and reduced size
        const nose = poseLandmarks[0]; // Using the nose as an example
        if (nose) {
            const noseProj = project3D(nose.x - centerX, nose.y - centerY, nose.z/4 );
            const noseX = noseProj.x * W * scale + canvasCenterX;
            const noseY = noseProj.y * H * scale + canvasCenterY;

            // Reduced head size to make it proportional
            const headDiameter = clampHeadWidthForAnchor(
              10 * getVisualAvatarHeadScale('le saint') * (perspective / viewerDistance),
              5,
              1,
              noseY,
              0.5,
              0.42
            );
            canvasCtx.beginPath();
            canvasCtx.arc(noseX, noseY, headDiameter / 2, 0, 2 * Math.PI);
            canvasCtx.fillStyle = visualSettings.avatarColor;
            canvasCtx.stroke();
        }
    }
	
 
 
		if (flagLearned == 0) {
		  drawPose(allPos);
		} else {
		  drawPose(dtx);
		}

   
    // requestAnimationFrame(() => drawBoy(dtx));
}

// Update rotation around Y-axis from slider input (moving the camera around the subject)
function updateRotationY(value) {
    cameraAngleY = parseFloat(value);
}

// Update rotation around X-axis from slider input (moving the camera around the subject)
function updateRotationX(value) {
    cameraAngleX = parseFloat(value);
}

function resetRotationControls() {
    cameraAngleX = 0;
    cameraAngleY = 0;
    const rotationXSlider = document.getElementById('rotation-x-slider');
    const rotationYSlider = document.getElementById('rotation-y-slider');
    if (rotationXSlider) rotationXSlider.value = '0';
    if (rotationYSlider) rotationYSlider.value = '0';
}

// Update zoom level from slider input
function updateZoom(value) {
    zoom = parseFloat(value);
    scheduleLastSessionSave();
}



let lastBrainPos = [];
let nextBrainPos = [];
let nowBeat = 0;


function applyMotionAmountToPose(poseLandmarks) {
  const factor = getMotionAmountFactor();
  if (!poseLandmarks || !poseLandmarks.length || Math.abs(factor - 1) < 0.001) {
    return poseLandmarks;
  }

  const center = poseLandmarks.reduce((acc, point) => ({
    x: acc.x + point.x,
    y: acc.y + point.y,
    z: acc.z + point.z
  }), { x: 0, y: 0, z: 0 });

  center.x /= poseLandmarks.length;
  center.y /= poseLandmarks.length;
  center.z /= poseLandmarks.length;

  return poseLandmarks.map(point => ({
    x: center.x + (point.x - center.x) * factor,
    y: center.y + (point.y - center.y) * factor,
    z: center.z + (point.z - center.z) * factor
  }));
}


function displayedModelPose(now) {
  if (!lastBrainPos.length || !nextBrainPos.length) return nextBrainPos;
  const phase = clamp((now - nowBeat) / Math.max(1, lastBeat), 0, 1);
  const t = phase * phase * (3 - 2 * phase);
  return nextBrainPos.map((end, i) => ({
    x: lastBrainPos[i].x + (end.x - lastBrainPos[i].x) * t,
    y: lastBrainPos[i].y + (end.y - lastBrainPos[i].y) * t,
    z: lastBrainPos[i].z + (end.z - lastBrainPos[i].z) * t
  }));
}

function visualize() 
{
  // MODE LEARN / VIDEO REAL BODY
  // Draw MediaPipe body directly, even if there is no audio data yet.
  if (flagLearned == 0) {
    if (allPos && allPos.length > 0) {
      drawBoy(allPos);
    } else {
      renderIdleVisualFrame();
    }
    return;
  }

  // MODE AI / MODEL
  // Here we need audio FFT data.
  if (!newDt) {
    renderIdleVisualFrame();
    return;
  }

  if (flagLearned == 1 && newDt)
  {
    if (!network || !network.weights.length) {
      renderIdleVisualFrame();
      return;
    }

    if (beatFlag == 1)
    {
      beatFlag = 0; 
      const beatTime = performance.now();
      lastBrainPos = displayedModelPose(beatTime);
      nowBeat = beatTime;

      let res = network.run(newDt);
      let brainPos = [];

      for (let i = 0; i < res.length; i += 3) 
      {
        brainPos.push({
          x: (res[i] * 2) - 1,
          y: res[i + 1] * 3,
          z: (res[i + 2] * 10) - 5 
        });
      }

      nextBrainPos = avatarOutputStabilizer.stabilize(applyMotionAmountToPose(brainPos));			
    }
    const pose = displayedModelPose(performance.now());
    if (pose.length) drawBoy(pose);
  }
}

// DOM elements for sliders
const iterationsSlider = document.getElementById('iterations-slider');
  const iterationsValue = document.getElementById('iterations-value');
 const errorThreshSlider = document.getElementById('error-thresh-slider');
  const errorThreshValue = document.getElementById('error-thresh-value');

 
iterationsSlider.addEventListener('input', () => {
  iterationsValue.textContent = iterationsSlider.value;
  scheduleLastSessionSave();
});

if (learningRateInput) learningRateInput.addEventListener('input', scheduleLastSessionSave);
if (errorThreshSlider) errorThreshSlider.addEventListener('input', scheduleLastSessionSave);

 

// Event listener for the "Train Model" button
trainModelBtn.addEventListener('click', () => {
    learn();
	
 
});


let freshModel = null;

function createNewModel() {
    // Prompt the user for the new model name
    const modelName = getPromptName('Enter name for the new model:');
    if (!modelName) {
        alert('Model creation canceled.');
        return; // Exit if the user cancels the prompt or enters an empty name
    }

    // Retrieve the selected activation function
    const validationSelect = document.getElementById('validation-select');
    let selectedValidation = 'sigmoid'; // Default activation
    if (validationSelect && validationSelect.value) {
        selectedValidation = validationSelect.value;
    }

    console.log(`Selected Activation Function: ${selectedValidation}`);

    // Initialize the new neural network model
    try {
        network = new brain.NeuralNetwork({
            gpu: true,
            hiddenLayers: hiddenLayers, // Ensure hiddenLayers is defined elsewhere
            activation: selectedValidation
        });
        avatarOutputStabilizer.reset();
        lastBrainPos = [];
        nextBrainPos = [];
        console.log(`Neural network "${modelName}" created successfully.`);
    } catch (error) {
        console.error('Error creating neural network:', error);
        alert('Failed to create the neural network model.');
        return;
    }

    selectModelInUi(modelName);

    // Dispatch the change event
    // const event = new Event('change');
    // modelSelect.dispatchEvent(event);
}



function checkLearn(val)
{
	
	if(val == true)flagLearned = 0;
	else flagLearned = 1;
	
}


let trainingInProgress = false;

async function learn() {
  if (trainingInProgress) return;
  stopVideo();
  if (trainingData.length < 5) { alert('No data for training the model'); return; }
  if (!network) { setModelJsonStatus('Select or create a model before training.', true); return; }
  if (!reportDatasetPoseQualityBeforeTraining(trainingData).okToTrain) return;

  const activeModel = network;
  const options = {
    iterations: Number(iterationsSlider.value),
    errorThresh: Number(errorThreshSlider.value),
    learningRate: Number(learningRateInput.value),
    activation: validation,
    timeout: timeLearn * 1000
  };

  let worker;
  trainingInProgress = true;
  try {
    worker = new Worker('training-worker.js');
    TrainingOverlay.open({ name: currentModelName, samples: trainingData.length,
      iterations: options.iterations, target: options.errorThresh, durationMs: options.timeout,
      onStop: () => worker.postMessage({ type: 'stop' }) });
    const completed = await new Promise((resolve, reject) => {
      worker.onerror = event => reject(new Error(event.message || 'Training worker failed to start.'));
      worker.onmessageerror = () => reject(new Error('Could not read the training result.'));
      worker.onmessage = ({ data }) => {
        if (data.type === 'progress') {
          TrainingOverlay.update(data.stats);
          document.getElementById('monerror').textContent = data.stats.error.toFixed(8);
        } else if (data.type === 'complete') resolve(data);
        else if (data.type === 'error') reject(new Error(data.message));
      };
      worker.postMessage({
        model: activeModel.weights.length ? activeModel.toJSON() : null,
        networkOptions: activeModel.options,
        frames: trainingData.map(({ input, output }) => ({ input, output })),
        options
      });
    });
    if (network !== activeModel) throw new Error('The active model changed during training.');
    const trained = new brain.NeuralNetwork();
    trained.fromJSON(completed.model);
    network = trained;
    flagLearned = 1;
    document.getElementById('checklearn').checked = false;
    document.getElementById('monerror').textContent = completed.result.error.toFixed(8);
    TrainingOverlay.finish(completed.result, completed.stopped);
  } catch (error) {
    TrainingOverlay.close();
    setModelJsonStatus('Training failed: ' + error.message, true);
    console.error('Training failed', error);
  } finally {
    worker?.terminate();
    trainingInProgress = false;
  }
}

   // Initialize IndexedDB/////////////////////////////////
let db;
let resolveDbReady;
let rejectDbReady;
const dbReady = new Promise((resolve, reject) => {
	resolveDbReady = resolve;
	rejectDbReady = reject;
});
const request = indexedDB.open('LocalDB', 3);

request.onerror = function(event) {
	console.error('Database error:', event.target.errorCode);
	if (rejectDbReady) rejectDbReady(event.target.error || new Error(event.target.errorCode));
};

request.onupgradeneeded = function(event) {
	db = event.target.result;
	if (!db.objectStoreNames.contains('datas')) {
		db.createObjectStore('datas', { keyPath: 'id', autoIncrement: true });
	}
	if (!db.objectStoreNames.contains('models')) {
		db.createObjectStore('models', { keyPath: 'name' });
	}
	if (!db.objectStoreNames.contains(SETTINGS_STORE_NAME)) {
		db.createObjectStore(SETTINGS_STORE_NAME, { keyPath: 'name' });
	}
	if (!db.objectStoreNames.contains(AVATAR_IMAGES_STORE_NAME)) {
		db.createObjectStore(AVATAR_IMAGES_STORE_NAME, { keyPath: 'id' });
	}
};

request.onsuccess = function(event) {
	db = event.target.result;
	if (resolveDbReady) resolveDbReady(db);
	refreshAvatarImageCache().catch(error => console.warn('Could not load avatar images:', error));
	populateDatas();
	populateModels();
};

    


function populateDatas(selectedDataId) {
	const selecto = document.getElementById('train-select');
	selecto.innerHTML = '';

	const transaction = db.transaction(['datas'], 'readonly');
	const objectStore = transaction.objectStore('datas');
	const request = objectStore.getAll();

	request.onsuccess = function(event) {
        for (const [id, entry] of bundledDatasets) {
            selecto.add(new Option(entry.name + ' (' + entry.count.toLocaleString('en-US') + ')', id));
        }
		const datas = event.target.result;
		datas.forEach(data => {
			const option = document.createElement('option');
			option.value = data.id;
			option.textContent = data.name;
			selecto.appendChild(option);
		});

		if (selectedDataId != null) {
			selecto.value = String(selectedDataId);
		} else {
            selecto.selectedIndex = -1;
        }

		//document.getElementById('moncount').textContent = datas.length.toString().padStart(3, '0');
	};

	request.onerror = function(event) {
		console.error('Error fetching datas:', event.target.errorCode);
	};
}


async function populateModels() {
	const selecto = document.getElementById('model-select');
	selecto.innerHTML = '';

	try {
		await loadBuiltInHeadPictures();
		await refreshAvatarImageCache();
		initializeHeadPictureSelect();
		await ensureStartupDemoModel();
		const models = await getAllModelRecords();
		const shareState = readUrlShareState();
		selecto.innerHTML = '';

		models.forEach(model => {
			const option = document.createElement('option');
			option.value = model.name;
			option.textContent = getModelDisplayName(model.name);
			selecto.appendChild(option);
		});

		const shareModelExists = shareState && shareState.modelName && models.some(model => model.name === shareState.modelName);
		if (shareModelExists) {
			selecto.value = shareState.modelName;
			await loadModel(shareState.modelName);
			applyUrlShareState(shareState);
			await saveLastSession(shareState.modelName);
			updateShareUrlHash();
			return;
		}

		if (shareState) {
			applyUrlShareState(shareState);
		}

		if (currentModelName && Array.from(selecto.options).some(option => option.value === currentModelName)) {
			selecto.value = currentModelName;
			return;
		}

		const lastSession = await readSettingsRecord(LAST_SESSION_SETTINGS_NAME);
		const defaultDemoExists = models.some(model => model.name === DEFAULT_DEMO_MODEL_NAME);
		if (defaultDemoExists) {
			selecto.value = DEFAULT_DEMO_MODEL_NAME;
			await loadModel(DEFAULT_DEMO_MODEL_NAME);
			if (lastSession?.modelName === DEFAULT_DEMO_MODEL_NAME && lastSession.settings) {
				applySettingsSnapshot(lastSession.settings);
			}
			return;
		}

		const lastSessionModelName = lastSession && lastSession.modelName ? lastSession.modelName : null;
		const lastModelName = shareState ? null : (lastSessionModelName || getLastModelName());
		const lastModelExists = lastModelName && models.some(model => model.name === lastModelName);

		if (lastModelExists) {
			selecto.value = lastModelName;
			await loadModel(lastModelName);
			if (lastSession && lastSession.settings) {
				applySettingsSnapshot(lastSession.settings);
			}
			return;
		}

		if (lastSession && lastSession.settings) {
			applySettingsSnapshot(lastSession.settings);
		}


		const defaultModel = getMostRecentModelRecord(models) || models[0];
		if (defaultModel && defaultModel.name) {
			selecto.value = defaultModel.name;
			await loadModel(defaultModel.name);
		}
	} catch (error) {
		console.error('Error fetching models:', error);
	} finally {
		sessionAutosaveEnabled = true;
	}
}

function getAllModelRecords() {
	return new Promise((resolve, reject) => {
		if (!db) {
			resolve([]);
			return;
		}

		const transaction = db.transaction(['models'], 'readonly');
		const objectStore = transaction.objectStore('models');
		const request = objectStore.getAll();

		request.onsuccess = event => resolve(event.target.result || []);
		request.onerror = event => reject(event.target.error);
	});
}

function getLastModelName() {
	try {
		return localStorage.getItem(LAST_MODEL_STORAGE_KEY);
	} catch (error) {
		console.warn('Could not read last model preference:', error);
		return null;
	}
}

function rememberLastModelName(modelName) {
	if (!modelName) return;

	try {
		localStorage.setItem(LAST_MODEL_STORAGE_KEY, modelName);
		console.log(`Dancing5 remembered last model: ${modelName}`);
	} catch (error) {
		console.warn('Could not save last model preference:', error);
	}
}

function clearLastModelName(modelName) {
	try {
		if (!modelName || localStorage.getItem(LAST_MODEL_STORAGE_KEY) === modelName) {
			localStorage.removeItem(LAST_MODEL_STORAGE_KEY);
		}
	} catch (error) {
		console.warn('Could not clear last model preference:', error);
	}
}

function getMostRecentModelRecord(models) {
	if (!Array.isArray(models) || !models.length) return null;

	return models.slice().sort((a, b) => {
		const aTime = Date.parse(a.importedAt || a.createdAt || 0) || 0;
		const bTime = Date.parse(b.importedAt || b.createdAt || 0) || 0;
		return bTime - aTime;
	})[0];
}

async function getExampleModelFiles() {
	try {
		const response = await fetch(EXAMPLE_MODEL_MANIFEST_PATH, { cache: 'no-store' });
		if (!response.ok) throw new Error(`${EXAMPLE_MODEL_MANIFEST_PATH} was not found.`);

		const files = await response.json();
		if (!Array.isArray(files)) throw new Error(`${EXAMPLE_MODEL_MANIFEST_PATH} must be a JSON array.`);

		return files
			.map(fileName => String(fileName || '').trim())
			.filter(fileName => fileName && fileName.toLowerCase().endsWith('.json'));
	} catch (error) {
		console.warn('Dancing5 example model manifest unavailable; using fallback list.', error);
		return EXAMPLE_MODEL_FILES;
	}
}

async function ensureStartupDemoModel() {
	if (startupDemoLoadStarted) return;
	startupDemoLoadStarted = true;

	try {
		const exampleModelFiles = await getExampleModelFiles();
		const existingModels = await getAllModelRecords();
		const existingNames = new Set(existingModels.map(model => model.name));
		for (const fileName of exampleModelFiles) {
			if (existingNames.has(fileName)) continue;

			await importDemoModelFromPath(`Startup example ${getModelDisplayName(fileName)}`, {
				activate: false,
				applySettings: false,
				skipPopulate: true,
				modelPath: `examples/${fileName}`,
				modelNameOverride: fileName
			});
			existingNames.add(fileName);
		}
	} catch (error) {
		console.error('Dancing5 startup demo ensure failed.', error);
		setModelJsonStatus(`Startup demo failed: ${error.message || error}`, true);
	} finally {
		startupDemoLoadStarted = false;
	}
}


document.getElementById('model-select').addEventListener('change', function(event) {
    const selectedModelName = event.target.value;

    const previousModelName = currentModelName;
 
    currentModelName = selectedModelName;

 
    // if (previousModelName  == currentModelNam  ) {
        // alert(`Model "${previousModelName}" is already loaded.`);
		// return;
    // }

        loadModel(selectedModelName).catch(error => console.error('Error loading selected model:', error));
    
});

 
function loadModel(modelName) {
	return new Promise((resolve, reject) => {
		const transaction = db.transaction(['models'], 'readonly');
		const objectStore = transaction.objectStore('models');
		const request = objectStore.get(modelName);

		request.onsuccess = async function(event) {
			try {
				const model = event.target.result;
				if (!model) {
					console.error(`Model ${modelName} not found.`);
					resolve(null);
					return;
				}

				network = new brain.NeuralNetwork();
				network.fromJSON(model.data);
				avatarOutputStabilizer.reset();
				lastBrainPos = [];
				nextBrainPos = [];
				currentModelName = modelName;
				rememberLastModelName(modelName);

				console.log(network);

				let idx = validations.indexOf(network.trainOpts.activation);
				document.getElementById("validation-select").selectedIndex = idx;

				let arrHidden = network.sizes;
				let len = arrHidden.length;

				if(len > 2)document.getElementById("hidden-layer-1").value = arrHidden[1];
				else document.getElementById("hidden-layer-1").value = 0;

				if(len > 3)document.getElementById("hidden-layer-2").value = arrHidden[2];
				else document.getElementById("hidden-layer-2").value = 0;

				if(len > 4)document.getElementById("hidden-layer-3").value = arrHidden[3];
				else document.getElementById("hidden-layer-3").value = 0;

				if(len > 5)document.getElementById("hidden-layer-4").value = arrHidden[4];
				else document.getElementById("hidden-layer-4").value = 0;

				resetRotationControls();
				await saveLastSession(modelName);
				resolve(model);
			} catch (error) {
				reject(error);
			}
		};

		request.onerror = function(event) {
			console.error('Error loading model:', event.target.errorCode);
			reject(event.target.error || new Error(event.target.errorCode));
		};
	});
}

let dataName = null;
 
 
 
document.getElementById('create-train-btn').addEventListener('click', function() {
	  dataName = getPromptName('Enter name for the new train dataset:', dataName || '');
	  if (!dataName) {
		  alert('Dataset creation canceled.');
		  return;
	  }
	  
	  trainingData = [];
	  capturePose = null;
	  poseCaptureNormalizer.reset();
	  poseQualityGate.reset();
	  document.getElementById('moncount').textContent = '0';
	  selectDatasetInUi(null, dataName);

});

function setModelJsonStatus(message, isError) {
  if (modelJsonStatus) {
    modelJsonStatus.textContent = message || '';
    modelJsonStatus.style.color = isError ? '#ff4400' : '#00cc66';
  }
  if (message) console[isError ? 'error' : 'log'](message);
}

function safeFilePart(value) {
  const cleaned = String(value || '')
    .trim()
    .replace(/[^a-z0-9-_]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  return cleaned || new Date().toISOString().slice(0, 10);
}

function setDatasetJsonStatus(message, isError) {
  setModelJsonStatus(message, isError);
}

function isValidDatasetFrame(frame) {
  return frame &&
    Array.isArray(frame.input) &&
    Array.isArray(frame.output) &&
    frame.input.length === 64 &&
    frame.output.length === 39 &&
    frame.input.every(Number.isFinite) &&
    frame.output.every(Number.isFinite);
}

function cloneDatasetFrames(frames) {
  return frames.map(frame => ({
    input: frame.input.slice(),
    output: frame.output.slice(),
    ...(frame.augmentation && { augmentation: { ...frame.augmentation } }),
    ...(typeof frame.sourceClip === 'string' && { sourceClip: frame.sourceClip }),
    ...(Number.isInteger(frame.sourceFrame) && { sourceFrame: frame.sourceFrame })
  }));
}

function decodeDatasetOutputPose(output) {
  if (!Array.isArray(output) || output.length !== 39) return null;
  const pose = [];
  for (let i = 0; i < output.length; i += 3) {
    pose.push({
      x: (output[i] * 2) - 1,
      y: output[i + 1] * 3,
      z: (output[i + 2] * 10) - 5,
      visibility: 1
    });
  }
  return pose;
}

function analyzeDatasetPoseQuality(frames) {
  const summary = {
    totalFrames: Array.isArray(frames) ? frames.length : 0,
    acceptedFrames: 0,
    suspiciousFrames: 0,
    suspiciousPercent: 0,
    lastReason: null,
    reasons: {}
  };
  let previousMetrics = null;

  if (!Array.isArray(frames)) return summary;

  frames.forEach(frame => {
    const pose = decodeDatasetOutputPose(frame && frame.output);
    const result = assessPoseQuality(pose, previousMetrics);
    if (result.ok) {
      summary.acceptedFrames++;
      previousMetrics = result.metrics;
      return;
    }

    summary.suspiciousFrames++;
    summary.lastReason = result.reason;
    summary.reasons[result.reason] = (summary.reasons[result.reason] || 0) + 1;
  });

  summary.suspiciousPercent = summary.totalFrames
    ? (summary.suspiciousFrames / summary.totalFrames) * 100
    : 0;
  return summary;
}

function reportDatasetPoseQualityBeforeTraining(frames) {
  const summary = analyzeDatasetPoseQuality(frames);
  const percent = summary.suspiciousPercent.toFixed(1);
  console.log('Dancing5 dataset pose quality:', {
    totalFrames: summary.totalFrames,
    acceptedFrames: summary.acceptedFrames,
    suspiciousFrames: summary.suspiciousFrames,
    suspiciousPercent: `${percent}%`,
    lastReason: summary.lastReason,
    reasons: summary.reasons
  });

  if (summary.totalFrames && summary.acceptedFrames < 5) {
    const message = `Dataset pose quality looks unusable: ${summary.acceptedFrames}/${summary.totalFrames} usable frames.`;
    setDatasetJsonStatus(message, true);
    alert(message);
    return { okToTrain: false, summary };
  }

  if (summary.suspiciousPercent >= 25) {
    setDatasetJsonStatus(`Dataset pose quality warning: ${percent}% suspicious frames. Training will continue.`, true);
  }

  return { okToTrain: true, summary };
}

function buildDatasetExport() {
  return {
    app: 'Dancing5',
    type: 'dataset',
    formatVersion: DATASET_EXPORT_FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    dataset: {
      name: dataName || 'current-dataset',
      frameCount: trainingData.length,
      createdAt: null,
      normalization: {
        capture: poseCaptureNormalizer.getCalibration()
      },
      data: cloneDatasetFrames(trainingData)
    },
    metadata: {
      inputSize: 64,
      outputSize: 39,
      outputLandmarks: 'nose, shoulders, elbows, wrists, hips, knees, ankles',
      outputRange: {
        x: 'stored as (x + 1) / 2',
        y: 'stored as y / 3',
        z: 'stored as (z + 5) / 10'
      }
    }
  };
}

function validateDatasetExport(data) {
  if (!data || typeof data !== 'object') {
    throw new Error('The file is not a JSON object.');
  }

  if (data.app !== 'Dancing5' || data.type !== 'dataset') {
    throw new Error('This does not look like a Dancing5 dataset export.');
  }

  const frames = data.dataset && Array.isArray(data.dataset.data) ? data.dataset.data : null;
  if (!frames || !frames.length) {
    throw new Error('The dataset export does not contain frames.');
  }

  const badIndex = frames.findIndex(frame => !isValidDatasetFrame(frame));
  if (badIndex !== -1) {
    throw new Error(`Dataset frame ${badIndex + 1} has an invalid input/output shape.`);
  }

  return true;
}

function exportCurrentDatasetJson() {
  try {
    if (!trainingData || !trainingData.length) {
      setDatasetJsonStatus('No dataset frames are available to export.', true);
      return;
    }

    const exportData = buildDatasetExport();
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `dancing5-dataset-${safeFilePart(exportData.dataset.name || exportData.exportedAt)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    setDatasetJsonStatus(`Exported dataset "${exportData.dataset.name}" (${exportData.dataset.frameCount} frames).`, false);
  } catch (error) {
    console.error('Dancing5 dataset export failed.', error);
    setDatasetJsonStatus(`Dataset export failed: ${error.message || error}`, true);
  }
}

function importDatasetExport(data) {
  validateDatasetExport(data);

  const nextName = (data.dataset && data.dataset.name ? String(data.dataset.name).trim() : '') || 'imported-dataset';
  const frames = cloneDatasetFrames(data.dataset.data);

  if (trainingData && trainingData.length) {
    const confirmed = confirm(`Replace the current dataset (${trainingData.length} frames) with "${nextName}" (${frames.length} frames)?`);
    if (!confirmed) return false;
  }

  trainingData = frames;
  dataName = nextName;
  document.getElementById('moncount').textContent = trainingData.length;
  selectDatasetInUi(null, dataName);
  setDatasetJsonStatus(`Loaded dataset "${dataName}" (${trainingData.length} frames). Use Save to store it in this browser.`, false);
  return true;
}

function importDatasetJsonFile(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  setDatasetJsonStatus(`Dataset import started: ${file.name}`, false);
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      importDatasetExport(data);
    } catch (error) {
      console.error('Dancing5 dataset import failed.', error);
      setDatasetJsonStatus(`Dataset import failed: ${error.message || error}`, true);
    } finally {
      importDatasetJsonInput.value = '';
    }
  };
  reader.onerror = () => {
    setDatasetJsonStatus('Dataset import failed: the file could not be read.', true);
    importDatasetJsonInput.value = '';
  };
  reader.readAsText(file);
}

function getTrainingSettingsSnapshot() {
  return {
    activation: validation,
    hiddenLayers: hiddenLayers.slice(),
    learningRate: learningRateInput ? parseFloat(learningRateInput.value) : null,
    errorThresh: errorThreshSlider ? parseFloat(errorThreshSlider.value) : null,
    iterations: iterationsSlider ? parseInt(iterationsSlider.value, 10) : null,
    learnTimeSeconds: timeLearn,
    camera: {
      zoom: zoom
    }
  };
}

function getSessionSettingsSnapshot(modelName) {
  return {
    modelName: modelName || currentModelName || null,
    savedAt: new Date().toISOString(),
    settings: {
      training: getTrainingSettingsSnapshot(),
      visual: Object.assign({}, visualSettings),
      headPictureName: selectedHeadPictureName,
      selectedAvatarImageId: avatarImageCache.some(item => item.id === selectedHeadPictureName)
        ? selectedHeadPictureName
        : null
    }
  };
}

function applySettingsSnapshot(settings) {
  if (!settings) return;

  resetRotationControls();

  const headPictureSetting = settings.selectedAvatarImageId || settings.headPictureName;
  if (headPictureSetting) setCustomHeadPicture(headPictureSetting);
  if (settings.visual) applyVisualSettings(settings.visual);
  if (headPictureSetting) setCustomHeadPicture(headPictureSetting);

  if (settings.training) {
    if (settings.training.activation && validations.includes(settings.training.activation)) {
      validation = settings.training.activation;
      if (validationSelect) validationSelect.value = validation;
    }

    if (Array.isArray(settings.training.hiddenLayers)) {
      settings.training.hiddenLayers.forEach((value, index) => {
        const input = document.getElementById(`hidden-layer-${index + 1}`);
        if (input) input.value = parseInt(value, 10) || 0;
      });
      updateHiddenLayers();
    }

    if (learningRateInput && settings.training.learningRate !== null && settings.training.learningRate !== undefined) {
      learningRateInput.value = settings.training.learningRate;
    }
    if (errorThreshSlider && settings.training.errorThresh !== null && settings.training.errorThresh !== undefined) {
      errorThreshSlider.value = settings.training.errorThresh;
    }
    if (iterationsSlider && settings.training.iterations) {
      iterationsSlider.value = settings.training.iterations;
      if (iterationsValue) iterationsValue.textContent = iterationsSlider.value;
    }

    if (settings.training.camera) {
      if (typeof settings.training.camera.zoom === 'number') {
        updateZoom(settings.training.camera.zoom);
        const slider = document.getElementById('zoom-slider');
        if (slider) slider.value = settings.training.camera.zoom;
      }
    }
  }
}

async function waitForDbReady() {
  if (db) return db;
  if (typeof dbReady !== 'undefined') return dbReady;
  return null;
}

async function readModelRecord(modelName) {
  const readyDb = await waitForDbReady();

  return new Promise((resolve, reject) => {
    if (!readyDb || !modelName) {
      resolve(null);
      return;
    }

    const transaction = readyDb.transaction(['models'], 'readonly');
    const objectStore = transaction.objectStore('models');
    const getRequest = objectStore.get(modelName);

    getRequest.onsuccess = event => resolve(event.target.result || null);
    getRequest.onerror = event => reject(event.target.error);
  });
}

async function readLatestModelRecord() {
  const readyDb = await waitForDbReady();

  return new Promise((resolve, reject) => {
    if (!readyDb) {
      resolve(null);
      return;
    }

    const transaction = readyDb.transaction(['models'], 'readonly');
    const objectStore = transaction.objectStore('models');
    const getAllRequest = objectStore.getAll();

    getAllRequest.onsuccess = event => {
      const models = event.target.result || [];
      if (!models.length) {
        resolve(null);
        return;
      }

      models.sort((a, b) => {
        const aTime = Date.parse(a.importedAt || a.createdAt || 0) || 0;
        const bTime = Date.parse(b.importedAt || b.createdAt || 0) || 0;
        return bTime - aTime;
      });
      resolve(models[0]);
    };
    getAllRequest.onerror = event => reject(event.target.error);
  });
}

async function writeModelRecord(modelRecord) {
  const readyDb = await waitForDbReady();

  return new Promise((resolve, reject) => {
    if (!readyDb) {
      reject(new Error('IndexedDB is not ready yet.'));
      return;
    }

    const transaction = readyDb.transaction(['models'], 'readwrite');
    const objectStore = transaction.objectStore('models');
    const putRequest = objectStore.put(modelRecord);

    putRequest.onsuccess = () => resolve(modelRecord);
    putRequest.onerror = event => reject(event.target.error);
  });
}

async function deleteModelRecord(modelName) {
  const readyDb = await waitForDbReady();

  return new Promise((resolve, reject) => {
    if (!readyDb || !modelName) {
      resolve(false);
      return;
    }

    const transaction = readyDb.transaction(['models'], 'readwrite');
    const objectStore = transaction.objectStore('models');
    const deleteRequest = objectStore.delete(modelName);

    deleteRequest.onsuccess = () => resolve(true);
    deleteRequest.onerror = event => reject(event.target.error);
  });
}

async function readSettingsRecord(name) {
  const readyDb = await waitForDbReady();

  return new Promise((resolve, reject) => {
    if (!readyDb || !name || !readyDb.objectStoreNames.contains(SETTINGS_STORE_NAME)) {
      resolve(null);
      return;
    }

    const transaction = readyDb.transaction([SETTINGS_STORE_NAME], 'readonly');
    const objectStore = transaction.objectStore(SETTINGS_STORE_NAME);
    const getRequest = objectStore.get(name);

    getRequest.onsuccess = event => resolve(event.target.result || null);
    getRequest.onerror = event => reject(event.target.error);
  });
}

async function writeSettingsRecord(name, sessionSnapshot) {
  const readyDb = await waitForDbReady();

  return new Promise((resolve, reject) => {
    if (!readyDb || !name || !readyDb.objectStoreNames.contains(SETTINGS_STORE_NAME)) {
      resolve(null);
      return;
    }

    const record = Object.assign({ name }, sessionSnapshot || {});
    const transaction = readyDb.transaction([SETTINGS_STORE_NAME], 'readwrite');
    const objectStore = transaction.objectStore(SETTINGS_STORE_NAME);
    const putRequest = objectStore.put(record);

    putRequest.onsuccess = () => resolve(record);
    putRequest.onerror = event => reject(event.target.error);
  });
}

async function deleteSettingsRecord(name) {
  const readyDb = await waitForDbReady();

  return new Promise((resolve, reject) => {
    if (!readyDb || !name || !readyDb.objectStoreNames.contains(SETTINGS_STORE_NAME)) {
      resolve(false);
      return;
    }

    const transaction = readyDb.transaction([SETTINGS_STORE_NAME], 'readwrite');
    const objectStore = transaction.objectStore(SETTINGS_STORE_NAME);
    const deleteRequest = objectStore.delete(name);

    deleteRequest.onsuccess = () => resolve(true);
    deleteRequest.onerror = event => reject(event.target.error);
  });
}

async function saveModelSettings(modelName) {
  if (!modelName) return null;
  return writeSettingsRecord(modelName, getSessionSettingsSnapshot(modelName));
}

async function saveLastSession(modelName = currentModelName) {
  return writeSettingsRecord(LAST_SESSION_SETTINGS_NAME, getSessionSettingsSnapshot(modelName));
}

async function applyModelSettings(modelName) {
  if (!modelName) return false;
  const settingsRecord = await readSettingsRecord(modelName);
  if (!settingsRecord || !settingsRecord.settings) return false;
  applySettingsSnapshot(settingsRecord.settings);
  return true;
}

function selectModelInUi(modelName) {
  const modelSelect = document.getElementById('model-select');
  if (!modelSelect || !modelName) return;

  let option = Array.from(modelSelect.options).find(item => item.value === modelName);
  if (!option) {
    option = document.createElement('option');
    option.value = modelName;
    option.textContent = getModelDisplayName(modelName);
    modelSelect.appendChild(option);
  }

  modelSelect.value = modelName;
  currentModelName = modelName;
  rememberLastModelName(modelName);
}

function populateModelSelectFromRecords(models) {
  const modelSelect = document.getElementById('model-select');
  if (!modelSelect) return;

  modelSelect.innerHTML = '';
  (models || []).forEach(model => {
    const option = document.createElement('option');
    option.value = model.name;
    option.textContent = getModelDisplayName(model.name);
    modelSelect.appendChild(option);
  });
}

async function deleteSelectedModel() {
  const modelSelect = document.getElementById('model-select');
  const selectedModelName = modelSelect && modelSelect.value ? modelSelect.value : currentModelName;

  if (!selectedModelName) {
    setModelJsonStatus('No model selected to delete.', true);
    return;
  }

  if (!confirm(`Delete model "${getModelDisplayName(selectedModelName)}"?`)) return;

  try {
    if (deleteModelBtn) deleteModelBtn.disabled = true;
    await deleteModelRecord(selectedModelName);
    await deleteSettingsRecord(selectedModelName);
    clearLastModelName(selectedModelName);

    const models = await getAllModelRecords();
    populateModelSelectFromRecords(models);

    const nextModel = getMostRecentModelRecord(models) || models[0] || null;
    if (nextModel && nextModel.name) {
      if (modelSelect) modelSelect.value = nextModel.name;
      await loadModel(nextModel.name);
      await saveLastSession(nextModel.name);
    } else {
      currentModelName = null;
      network = new brain.NeuralNetwork();
      await deleteSettingsRecord(LAST_SESSION_SETTINGS_NAME);
    }

    setModelJsonStatus(`Deleted "${getModelDisplayName(selectedModelName)}".`, false);
    updateShareUrlHash();
  } catch (error) {
    console.error('Could not delete model:', error);
    setModelJsonStatus(`Delete failed: ${error.message || error}`, true);
  } finally {
    if (deleteModelBtn) deleteModelBtn.disabled = false;
  }
}

function getInMemoryModelData() {
  if (!network || typeof network.toJSON !== 'function') return null;

  try {
    return network.toJSON();
  } catch (error) {
    console.error('Dancing5 export: current in-memory model could not be serialized.', error);
    return null;
  }
}

function buildModelExport(modelRecord, modelDataOverride, modelNameOverride, selectedAvatarImage) {
  const fallbackName = modelNameOverride || currentModelName || 'current-model';
  const modelData = modelDataOverride || (modelRecord && modelRecord.data ? modelRecord.data : null);
  const modelName = modelRecord && modelRecord.name ? modelRecord.name : fallbackName;
  const embeddedAvatarImage = selectedAvatarImage ? normalizeAvatarImageRecord(selectedAvatarImage) : null;

  return {
    app: 'Dancing5',
    formatVersion: MODEL_EXPORT_FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    modelName: modelName,
    source: 'local-export',
    model: modelData ? {
      name: modelName,
      data: modelData,
      createdAt: modelRecord && modelRecord.createdAt ? modelRecord.createdAt : null
    } : null,
    settings: {
      training: getTrainingSettingsSnapshot(),
      visual: Object.assign({}, visualSettings),
      headPictureName: selectedHeadPictureName,
      selectedAvatarImageId: embeddedAvatarImage ? embeddedAvatarImage.id : null
    },
    avatarImages: embeddedAvatarImage ? [embeddedAvatarImage] : []
  };
}

async function exportCurrentModelJson() {
  try {
    console.log('Dancing5 export started.');
    setModelJsonStatus('Export started...', false);

    const modelSelect = document.getElementById('model-select');
    const selectedName = currentModelName || (modelSelect && modelSelect.value ? modelSelect.value : null);
    const memoryModelData = getInMemoryModelData();
    let storedModel = selectedName ? await readModelRecord(selectedName) : null;

    if (storedModel) {
      console.log(`Dancing5 export: model found in IndexedDB: ${storedModel.name}`);
    } else if (selectedName) {
      console.log(`Dancing5 export: no IndexedDB model found for selected name "${selectedName}".`);
    }

    if (!memoryModelData && !storedModel) {
      storedModel = await readLatestModelRecord();
      if (storedModel) {
        console.log(`Dancing5 export: using latest IndexedDB model: ${storedModel.name}`);
      } else {
        console.log('Dancing5 export: no model found; exporting current settings only.');
      }
    } else if (memoryModelData) {
      console.log('Dancing5 export: using current in-memory model.');
    }

    const selectedAvatarImage = await readSelectedAvatarImageForExport();
    const exportData = buildModelExport(storedModel, memoryModelData, selectedName, selectedAvatarImage);

    if (!exportData.model && !exportData.settings) {
      setModelJsonStatus('No model or settings are available to export.', true);
      return;
    }

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `dancing5-model-${safeFilePart(exportData.modelName || exportData.exportedAt)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    console.log(`Dancing5 export success: ${link.download}`);
    setModelJsonStatus(`Exported ${exportData.modelName || 'current settings'}.`, false);
  } catch (error) {
    console.error('Dancing5 export failed.', error);
    setModelJsonStatus(`Export failed: ${error.message || error}`, true);
  }
}

function validateModelExport(data) {
  if (!data || typeof data !== 'object') {
    throw new Error('The file is not a JSON object.');
  }

  if (data.app && data.app !== 'Dancing5') {
    throw new Error('This does not look like a Dancing5 export.');
  }

  const hasModelEnvelope = data.model && (data.model.data || data.model.layers || data.model.sizes);
  const hasDirectBrainModel = data.layers || data.sizes || (data.data && (data.data.layers || data.data.sizes));
  const hasNetwork = data.network || data.brainModel;
  const hasSettings = data.settings || data.visual || data.training;

  if (!hasModelEnvelope && !hasDirectBrainModel && !hasNetwork && !hasSettings) {
    throw new Error('The export does not contain model or settings data.');
  }

  if (data.model && !hasModelEnvelope) {
    throw new Error('The model data is missing or invalid.');
  }

  return true;
}

function normalizeImportedModelExport(data) {
  let modelData = null;

  if (data.model && data.model.data) modelData = data.model.data;
  else if (data.model && (data.model.layers || data.model.sizes)) modelData = data.model;
  else if (data.network) modelData = data.network;
  else if (data.brainModel) modelData = data.brainModel;
  else if (data.data && (data.data.layers || data.data.sizes)) modelData = data.data;
  else if (data.layers || data.sizes) modelData = data;

  const settings = data.settings || {
    training: data.training || null,
    visual: data.visual || null
  };

  return {
    modelName: (data.model && data.model.name) || data.modelName || data.name || 'imported-model',
    modelData: modelData,
    modelCreatedAt: (data.model && data.model.createdAt) || data.createdAt || null,
    settings: settings,
    avatarImages: Array.isArray(data.avatarImages) ? data.avatarImages : []
  };
}

function uniqueImportedModelName(baseName) {
  const safeBase = String(baseName || 'imported-model').trim() || 'imported-model';
  return safeBase;
}

async function importModelExport(data, sourceLabel, options = {}) {
  console.log(`Dancing5 ${sourceLabel || 'import'} started.`);

  try {
    validateModelExport(data);
  } catch (error) {
    console.error('Dancing5 import validation error.', error);
    throw error;
  }

  const normalized = normalizeImportedModelExport(data);
  if (normalized.avatarImages.length) {
    for (const avatarImage of normalized.avatarImages) {
      const normalizedAvatarImage = normalizeAvatarImageRecord(avatarImage);
      if (normalizedAvatarImage) await writeAvatarImageRecord(normalizedAvatarImage);
    }
    await refreshAvatarImageCache();
  }
  if (options.applySettings !== false) {
    applySettingsSnapshot(normalized.settings);
  }

  if (normalized.modelData) {
    const modelName = uniqueImportedModelName(options.modelNameOverride || normalized.modelName);
    const modelRecord = {
      name: modelName,
      data: normalized.modelData,
      createdAt: normalized.modelCreatedAt || new Date().toISOString(),
      importedAt: new Date().toISOString()
    };

    await writeModelRecord(modelRecord);
    await writeSettingsRecord(modelName, {
      modelName,
      savedAt: new Date().toISOString(),
      settings: normalized.settings || {
        training: null,
        visual: Object.assign({}, DEFAULT_VISUAL_SETTINGS),
        headPictureName: DEFAULT_HEAD_PICTURE.name,
        selectedAvatarImageId: null
      }
    });

    if (options.activate === false) {
      console.log(`Dancing5 import saved without activating: ${modelName}`);
      return modelName;
    }

    network = new brain.NeuralNetwork();
    network.fromJSON(modelRecord.data);
    avatarOutputStabilizer.reset();
    lastBrainPos = [];
    nextBrainPos = [];
    selectModelInUi(modelName);
    await saveLastSession(modelName);
    if (!options.skipPopulate) populateModels();
    console.log(`Dancing5 import success: ${modelName}`);
    setModelJsonStatus(`${sourceLabel || 'Import'} loaded "${modelName}".`, false);
    return;
  }

  console.log('Dancing5 import success: settings only.');
  setModelJsonStatus(`${sourceLabel || 'Import'} loaded settings.`, false);
}

function importModelJsonFile(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  console.log(`Dancing5 import started: ${file.name}`);
  setModelJsonStatus(`Import started: ${file.name}`, false);
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const data = JSON.parse(reader.result);
      await importModelExport(data, 'Import');
    } catch (error) {
      console.error('Dancing5 import failed.', error);
      setModelJsonStatus(`Import failed: ${error.message || error}`, true);
    } finally {
      importModelJsonInput.value = '';
    }
  };
  reader.onerror = () => {
    console.error('Dancing5 import failed: the file could not be read.');
    setModelJsonStatus('Import failed: the file could not be read.', true);
    importModelJsonInput.value = '';
  };
  reader.readAsText(file);
}

async function loadDemoModelJson() {
  try {
    console.log('Dancing5 demo load started.');
    setModelJsonStatus('Demo load started...', false);
    await importDemoModelFromPath('Demo model');
    console.log('Dancing5 demo load success.');
  } catch (error) {
    console.error('Dancing5 demo load failed.', error);
    setModelJsonStatus(`Demo load failed: ${error.message || error}`, true);
  }
}

async function importDemoModelFromPath(sourceLabel, options = {}) {
  const modelPath = options.modelPath || DEFAULT_DEMO_MODEL_PATH;
  const modelName = options.modelNameOverride || DEFAULT_DEMO_MODEL_NAME;
  console.log(`Dancing5 demo import from ${modelPath}`);
  const response = await fetch(modelPath, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`${modelPath} was not found.`);
  }

  const data = await response.json();
  await importModelExport(data, sourceLabel || 'Demo model', Object.assign({}, options, {
    modelNameOverride: modelName
  }));
}

async function loadStartupDemoModelJson() {
  if (startupDemoLoadStarted || currentModelName) return;
  startupDemoLoadStarted = true;

  try {
    await importDemoModelFromPath('Startup demo model', {
      activate: false,
      applySettings: false,
      skipPopulate: true
    });
    console.log('Dancing5 startup demo load success.');
  } catch (error) {
    console.error('Dancing5 startup demo load failed.', error);
    setModelJsonStatus(`Startup demo load failed: ${error.message || error}`, true);
  } finally {
    startupDemoLoadStarted = false;
  }
}


function saveModel() {
    const modelSelect = document.getElementById('model-select');
    const selectedModelName = modelSelect && modelSelect.value ? modelSelect.value : '';
    const modelName = getPromptName('Enter name for this model:', currentModelName || selectedModelName);
    console.log('Saving model:', modelName);

    // Check if a valid model name is provided
    if (!modelName) {
        alert('Model save canceled.');
        return;
    }

    currentModelName = modelName;

    // Serialize the model for storage
    const modelData = network.toJSON();
    console.log('Model Data:', modelData);

    // Prepare the model object for IndexedDB
    const modelRecord = {
        name: modelName, // Use the model name as the key
        data: modelData,
        createdAt: new Date().toISOString() // Optional: Add metadata
    };

    // Save the model to IndexedDB
    const transaction = db.transaction(['models'], 'readwrite');
    const objectStore = transaction.objectStore('models');

    // Use `put` instead of `add` to allow overwriting existing records
    const putRequest = objectStore.put(modelRecord);

    // Success handler
    putRequest.onsuccess = async function(event) {
        console.log(`Model "${modelName}" saved to IndexedDB with key:`, event.target.result);
        try {
            await saveModelSettings(modelName);
            await saveLastSession(modelName);
            rememberLastModelName(modelName);
            selectModelInUi(modelName);
            alert(`Model "${modelName}" has been saved successfully.`);
            await populateModels(); // Refresh the model select element if needed
            selectModelInUi(modelName);
        } catch (error) {
            console.error('Error saving model settings to IndexedDB:', error);
            alert(`Model "${modelName}" was saved, but its avatar settings could not be saved.`);
        }
    };

    // Error handler
    putRequest.onerror = function(event) {
        console.error('Error saving model to IndexedDB:', event.target.error);
        alert(`Failed to save model "${modelName}".`);
    };
}


function saveData() {
	
     if (!dataName) {
        dataName = getPromptName('Enter name for the new train dataset:');
        if (!dataName) {
            alert('Dataset name is required.');
            return;
        }
    }
  
    if (!trainingData || trainingData.length <  9 ) {
        alert('No training data to save.');
        return;
    }
	

    // Prepare the data record to be saved
    const dataRecord = {
        name: dataName ,          // Name of the model
        data: trainingData,              // The actual training data
        normalization: {
          capture: poseCaptureNormalizer.getCalibration()
        },
        createdAt: new Date().toISOString() // Timestamp for reference
    };

    // Start a readwrite transaction on the 'datas' object store
    const transaction = db.transaction(['datas'], 'readwrite');
    const objectStore = transaction.objectStore('datas');

    // Add the data record to the object store
    const addRequest = objectStore.add(dataRecord);

    // Success handler
    addRequest.onsuccess = function(event) {
		const savedDatasetId = event.target.result;
		populateDatas(savedDatasetId);
		selectDatasetInUi(savedDatasetId, dataName);
        console.log(`Training data for model "${dataName }" saved to IndexedDB with key:`, event.target.result);
        alert(`Training data for model "${ dataName }" has been saved successfully.`);
    };

    // Error handler
    addRequest.onerror = function(event) {
        console.error('Error saving training data to IndexedDB:', event.target.error);
        alert(`Failed to save training data for model "${dataName }".`);
    };
}





updateLearnTimeDisplay();

document.getElementById("moncount").innerHTML = 0;


function flipFull()
{
  if( flagPannel == true )
  {
    flagPannel = false;
    setMainControlsVisible(false);
    setModelManagerVisible(false);
    if (avatarVisualPanel) avatarVisualPanel.style.display = 'none';
    if (avatarVisualToggle) avatarVisualToggle.setAttribute('aria-expanded', 'false');
    document.getElementById("canvas-container").style.display="";
    document.getElementById("content").style.display="none";
    //document.getElementById("fliptrain").innerHTML = "Avatar";

  }
  else
  {
    //return;
    flagPannel = true;
    setMainControlsVisible(false);
    setModelManagerVisible(false);
    if (avatarVisualPanel) avatarVisualPanel.style.display = 'none';
    if (avatarVisualToggle) avatarVisualToggle.setAttribute('aria-expanded', 'false');
    document.getElementById("canvas-container").style.display="none";
    document.getElementById("content").style.display="";
    //document.getElementById("fliptrain").innerHTML = "Trainning";

  }
 
}

 

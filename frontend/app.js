// 1. API Configuration
const API_BASE = 'https://pastely.iamflashgamer.workers.dev';

// 2. Encryption Alphabet Constant
const SAFE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

// 3. Support Popup Close Texts
const DISMISS_BUTTON_TEXTS = [
  'Maybe later', 'Got it, thanks', 'No thanks', 'Close', 'Not today',
  'I am good', 'Will do next time', 'Skip', 'Remind me later', 'I will pass',
  'Sounds good, but no', 'Awesome, thanks', 'Understood', 'Okay', 'Dismiss',
  'Hide this', 'Got it', 'Right on', 'Farewell', 'Cool story, bro',
  'No cash today', 'My pockets are empty', 'Next time, promise', 'Already supported!', 'I am broke',
  'Click to close', 'Perhaps tomorrow', 'Shhh, hiding this', 'Done', 'Roger that',
  'Acknowledged', 'Hide popup', 'Keep it free', 'Maybe another day', 'Alrighty',
  'Let me be', 'Not now', 'Later, alligator', 'No thanks, pastely', 'Quietly dismiss',
  'Peace out', 'Exit', 'Close this card', 'Read & skip', 'Indeed',
  'Sure, but no', 'Gotcha', 'Thanks anyway', 'Bye bye', 'Understood, close'
];

// 4. Crypto Helpers (AES-GCM-256)
async function generateKey() {
  return window.crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

async function exportKey(key) {
  const raw = await window.crypto.subtle.exportKey('raw', key);
  return bufferToBase64Url(raw);
}

async function importKey(base64Key) {
  const raw = base64UrlToBuffer(base64Key);
  return window.crypto.subtle.importKey(
    'raw',
    raw,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );
}

async function deriveKeyFromPassword(password, saltBuffer) {
  const baseKey = await window.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return await window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBuffer,
      iterations: 100000,
      hash: 'SHA-256'
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptData(plaintext, key) {
  const encoder = new TextEncoder();
  const data = encoder.encode(plaintext);
  const iv = window.crypto.getRandomValues(new Uint8Array(12));

  const cipherBuffer = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    data
  );

  return {
    ciphertext: bufferToBase64Url(cipherBuffer),
    iv: bufferToBase64Url(iv.buffer)
  };
}

async function decryptData(ciphertext, iv, key) {
  const cipherBuffer = base64UrlToBuffer(ciphertext);
  const ivBuffer = base64UrlToBuffer(iv);

  const plainBuffer = await window.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: ivBuffer },
    key,
    cipherBuffer
  );

  const decoder = new TextDecoder();
  return decoder.decode(plainBuffer);
}

function bufferToBase64Url(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function base64UrlToBuffer(base64Url) {
  const base64 = base64Url
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(base64Url.length + ((4 - (base64Url.length % 4)) % 4), '=');

  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

// 5. Code Generators & Validation
function generateRandomCode(length = 6) {
  let result = '';
  const randomValues = new Uint8Array(length);
  window.crypto.getRandomValues(randomValues);

  for (let i = 0; i < length; i++) {
    result += SAFE_ALPHABET.charAt(randomValues[i] % SAFE_ALPHABET.length);
  }
  return result;
}

function validateCustomCode(code) {
  const clean = code.toUpperCase().trim();
  if (clean.length < 4 || clean.length > 8) {
    return { isValid: false, error: 'Code must be between 4 and 8 characters.' };
  }
  for (let i = 0; i < clean.length; i++) {
    if (!SAFE_ALPHABET.includes(clean[i])) {
      return {
        isValid: false,
        error: `Confusing character '${code[i]}' is not allowed (excludes 0, O, 1, I, L).`
      };
    }
  }
  return { isValid: true };
}

// 6. Local Storage History Manager
const HISTORY_KEY = 'pastely_history';

function getLocalHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    
    const now = Date.now();
    return parsed.filter(item => {
      if (item.expiresAt === null) return true;
      return item.expiresAt > now;
    });
  } catch (e) {
    return [];
  }
}

function addHistoryEntry(entry) {
  try {
    const history = getLocalHistory();
    const filtered = history.filter(item => item.code !== entry.code);
    const newEntry = { ...entry, createdAt: Date.now() };
    const updated = [newEntry, ...filtered].slice(0, 10);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  } catch (e) {}
}

function removeHistoryEntry(code) {
  try {
    const history = getLocalHistory();
    const updated = history.filter(item => item.code !== code);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  } catch (e) {}
}

// 7. Clipboard copy helper
function copyToClipboard(text) {
  return new Promise((resolve) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text)
        .then(() => resolve(true))
        .catch(() => resolve(fallbackCopy(text)));
    } else {
      resolve(fallbackCopy(text));
    }
  });
}

function fallbackCopy(text) {
  try {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.left = '-9999px';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    document.execCommand('copy');
    textArea.remove();
    return true;
  } catch (e) {
    return false;
  }
}

// 7b. OCR Engine Module (Lazy-Loaded Tesseract.js v5 Client-Side)
let ocrEngineLoaded = false;
let ocrEngineLoadingPromise = null;

async function loadTesseractEngine(onStatusUpdate) {
  if (ocrEngineLoaded && window.Tesseract) {
    return window.Tesseract;
  }
  if (ocrEngineLoadingPromise) {
    return ocrEngineLoadingPromise;
  }

  if (onStatusUpdate) onStatusUpdate('Loading OCR library into browser...', 15);

  ocrEngineLoadingPromise = new Promise((resolve, reject) => {
    if (window.Tesseract) {
      ocrEngineLoaded = true;
      resolve(window.Tesseract);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
    script.async = true;
    script.onload = () => {
      ocrEngineLoaded = true;
      if (onStatusUpdate) onStatusUpdate('OCR library initialized.', 25);
      resolve(window.Tesseract);
    };
    script.onerror = () => {
      ocrEngineLoadingPromise = null;
      reject(new Error('Failed to load OCR library. Please check your internet connection and try again.'));
    };
    document.head.appendChild(script);
  });

  return ocrEngineLoadingPromise;
}

// Canvas Image Preprocessing for enhanced contrast, binarization, and boundary padding
async function preprocessImageForOCR(imageSource, mode = 'auto') {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      
      const naturalWidth = img.naturalWidth || img.width;
      const naturalHeight = img.naturalHeight || img.height;
      
      // Calculate optimal scale factor (Tesseract works best with characters ~30-40px high)
      let scale = 1;
      if (naturalWidth < 1200 && naturalHeight < 1200) {
        scale = Math.min(2.5, 1400 / Math.max(naturalWidth, naturalHeight));
      }
      
      const scaledW = Math.round(naturalWidth * scale);
      const scaledH = Math.round(naturalHeight * scale);
      
      // Add white margin padding to prevent edge characters from being clipped by page segmenter
      const padding = 60;
      canvas.width = scaledW + padding * 2;
      canvas.height = scaledH + padding * 2;
      
      // Fill pure white background
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      // Draw centered image
      ctx.drawImage(img, padding, padding, scaledW, scaledH);
      
      // Apply contrast enhancement for handwriting or auto mode
      if (mode === 'handwriting' || mode === 'auto') {
        try {
          const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const data = imgData.data;
          
          // Compute luminance distribution
          let minLum = 255;
          let maxLum = 0;
          let sumLum = 0;
          const pixelCount = data.length / 4;
          
          for (let i = 0; i < data.length; i += 4) {
            const lum = 0.299 * data[i] + 0.587 * data[i+1] + 0.114 * data[i+2];
            if (lum < minLum) minLum = lum;
            if (lum > maxLum) maxLum = lum;
            sumLum += lum;
          }
          
          const avgLum = sumLum / pixelCount;
          const range = maxLum - minLum || 1;
          
          // Adaptive threshold: push ink to black, paper to white
          const threshold = mode === 'handwriting' 
            ? Math.max(90, Math.min(185, avgLum * 0.90)) 
            : Math.max(80, Math.min(195, avgLum * 0.85));
            
          for (let i = 0; i < data.length; i += 4) {
            const lum = 0.299 * data[i] + 0.587 * data[i+1] + 0.114 * data[i+2];
            
            if (mode === 'handwriting') {
              // Binarize for handwriting to remove room lighting shadows
              const v = lum < threshold ? 0 : 255;
              data[i] = v;
              data[i+1] = v;
              data[i+2] = v;
            } else {
              // High contrast stretch for general text
              const stretched = Math.min(255, Math.max(0, ((lum - minLum) / range) * 255));
              const finalVal = stretched < threshold ? Math.max(0, stretched * 0.6) : 255;
              data[i] = finalVal;
              data[i+1] = finalVal;
              data[i+2] = finalVal;
            }
          }
          
          ctx.putImageData(imgData, 0, 0);
        } catch (e) {
          // If canvas security blocks pixel reading, fall back to padded canvas
        }
      }
      
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => resolve(imageSource);
    img.src = imageSource;
  });
}

async function processImageOCR(imageSource, mode = 'auto', onProgress) {
  let cfAiReason = '';

  // 1. First attempt: Cloudflare Workers Vision AI (Multimodal reasoning for math, tables & handwriting)
  try {
    if (onProgress) onProgress(20, 'Connecting to Cloudflare Vision AI...');
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    const res = await fetch(`${API_BASE}/api/ai/ocr`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: imageSource }),
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      if (data && data.success && data.text) {
        if (onProgress) onProgress(100, 'Cloudflare Vision AI completed!');
        return {
          text: data.text.trim(),
          engine: 'cloudflare',
          model: data.model || '@cf/meta/llama-3.2-11b-vision-instruct'
        };
      }
    } else {
      cfAiReason = `HTTP ${res.status}: Backend AI route not available or not yet deployed`;
    }
  } catch (aiErr) {
    cfAiReason = aiErr.message || 'Worker AI unreachable';
    console.warn('[Cloudflare Vision AI unavailable, falling back to local engine]:', aiErr);
  }

  // 2. Fallback: Local Tesseract Engine with Canvas Preprocessing
  if (onProgress) onProgress(35, 'Falling back to local browser engine (contrast enhancement & padding)...');
  const Tesseract = await loadTesseractEngine((msg, pct) => {
    if (onProgress) onProgress(pct, msg);
  });

  if (onProgress) onProgress(45, 'Enhancing image contrast & padding...');
  const processedImage = await preprocessImageForOCR(imageSource, mode);

  if (onProgress) onProgress(55, 'Initializing WebAssembly worker...');

  // Configure worker parameters based on mode
  let psmMode = '6'; // PSM 6: Assume a single uniform block of text
  if (mode === 'document') {
    psmMode = '3'; // PSM 3: Fully automatic page segmentation
  }

  const result = await Tesseract.recognize(
    processedImage,
    'eng',
    {
      logger: m => {
        if (!onProgress) return;
        if (m.status === 'loading tesseract core') {
          onProgress(60, 'Loading WebAssembly engine...');
        } else if (m.status === 'initializing tesseract') {
          onProgress(70, 'Configuring OCR pipeline...');
        } else if (m.status === 'loading language traineddata') {
          const loadProgress = m.progress ? Math.round(m.progress * 15) : 0;
          onProgress(70 + loadProgress, 'Loading language model data...');
        } else if (m.status === 'recognizing text') {
          const recProgress = m.progress ? Math.round(m.progress * 20) : 0;
          const pct = Math.round((m.progress || 0) * 100);
          onProgress(80 + recProgress, `Recognizing text (${pct}%)...`);
        }
      }
    }
  );

  let extracted = (result && result.data && result.data.text) ? result.data.text.trim() : '';

  // If result is empty or very short in handwriting mode, try secondary sparse pass
  if (!extracted && mode !== 'document') {
    if (onProgress) onProgress(92, 'Running secondary precision pass...');
    try {
      const fallbackResult = await Tesseract.recognize(imageSource, 'eng');
      if (fallbackResult && fallbackResult.data && fallbackResult.data.text) {
        extracted = fallbackResult.data.text.trim();
      }
    } catch (e) {}
  }

  if (onProgress) onProgress(100, 'Text recognition completed!');
  return {
    text: extracted,
    engine: 'local',
    reason: cfAiReason
  };
}

// 8. Dynamic Routing
const appContainer = document.getElementById('app-container');

function parseRoute(hash) {
  const clean = hash.startsWith('#') ? hash.slice(1) : hash;
  const [pathWithParams] = clean.split('?');
  const path = pathWithParams.split('#')[0]; // Strip trailing #k=...

  if (path === '/' || path === '') return { name: 'landing' };
  if (path === '/create') return { name: 'create' };
  if (path === '/ocr') return { name: 'ocr' };
  if (path === '/voice') return { name: 'voice' };
  if (path === '/join') return { name: 'join' };
  if (path === '/history') return { name: 'history' };
  if (path === '/features') return { name: 'features' };
  if (path === '/security') return { name: 'security' };
  if (path === '/faq') return { name: 'faq' };
  if (path === '/feedback') return { name: 'feedback' };
  if (path === '/support') return { name: 'support' };
  if (path === '/about') return { name: 'about' };
  if (path === '/privacy') return { name: 'privacy' };
  if (path === '/terms') return { name: 'terms' };

  if (path.startsWith('/created/')) {
    const code = path.substring(9);
    if (code) return { name: 'success', code };
  }
  if (path.startsWith('/view/')) {
    const code = path.substring(6);
    if (code) return { name: 'view', code };
  }

  return { name: 'notfound' };
}

async function renderApp() {
  window.scrollTo({ top: 0, behavior: 'instant' });
  const route = parseRoute(window.location.hash);
  updateActiveNavLinks(route.name);
  
  // Close modals on navigate
  const qrModal = document.getElementById('qr-modal');
  if (qrModal) qrModal.classList.add('hidden');

  // Trigger page exit transition
  appContainer.classList.remove('page-transition-enter');
  appContainer.classList.add('page-transition-exit');

  // Wait for exit animation to complete (120ms)
  await new Promise(resolve => setTimeout(resolve, 120));

  appContainer.innerHTML = '';

  switch (route.name) {
    case 'landing':
      renderLandingPage();
      break;
    case 'create':
      renderCreatePage();
      break;
    case 'ocr':
      renderOCRPage();
      break;
    case 'voice':
      renderVoicePage();
      break;
    case 'join':
      renderJoinPage();
      break;
    case 'success':
      renderSuccessPage(route.code);
      break;
    case 'view':
      renderViewPage(route.code);
      break;
    case 'history':
      renderHistoryPage();
      break;
    case 'features':
      renderFeaturesPage();
      break;
    case 'security':
      renderSecurityPage();
      break;
    case 'faq':
      renderFAQPage();
      break;
    case 'feedback':
      renderFeedbackPage();
      break;
    case 'support':
      renderSupportPage();
      break;
    case 'about':
      renderAboutPage();
      break;
    case 'privacy':
      renderPrivacyPage();
      break;
    case 'terms':
      renderTermsPage();
      break;
    default:
      renderNotFoundPage();
      break;
  }

  lucide.createIcons();
  initScrollReveals();

  // Trigger page entry transition
  appContainer.classList.remove('page-transition-exit');
  appContainer.classList.add('page-transition-enter');
}

// 9. Navigation updates
function updateActiveNavLinks(routeName) {
  document.querySelectorAll('.nav-link').forEach(link => {
    const href = link.getAttribute('href');
    if (href === `#/${routeName}`) {
      link.classList.add('bg-brand-500/10', 'text-brand-400', 'border', 'border-brand-500/20', 'font-bold');
      link.classList.remove('text-secondary', 'border-transparent');
    } else {
      link.classList.remove('bg-brand-500/10', 'text-brand-400', 'border', 'border-brand-500/20', 'font-bold');
      link.classList.add('text-secondary', 'border-transparent');
    }
  });
  const mobileMenuEl = document.getElementById('mobile-menu');
  if (mobileMenuEl) mobileMenuEl.classList.add('hidden');
}

// Close mobile menu on outside click
document.addEventListener('click', (e) => {
  const menu = document.getElementById('mobile-menu');
  const btn = document.getElementById('mobile-menu-btn');
  if (menu && btn && !menu.classList.contains('hidden') && !menu.contains(e.target) && !btn.contains(e.target)) {
    menu.classList.add('hidden');
    btn.setAttribute('aria-expanded', 'false');
  }
});

// Helper: Create a sample handwriting image for instant OCR testing
function createSampleOcrDataUrl() {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 460;
  const ctx = canvas.getContext('2d');
  
  // Paper background
  ctx.fillStyle = '#fdfbf7';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  
  // Blue notebook lines
  ctx.strokeStyle = '#bfdbfe';
  ctx.lineWidth = 1.5;
  for (let y = 80; y < canvas.height; y += 60) {
    ctx.beginPath();
    ctx.moveTo(30, y);
    ctx.lineTo(930, y);
    ctx.stroke();
  }
  
  // Red vertical margin
  ctx.strokeStyle = '#f87171';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(120, 0);
  ctx.lineTo(120, canvas.height);
  ctx.stroke();
  
  // Header text
  ctx.fillStyle = '#1e3a8a';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('Physics Class Notes: Spherical Optics', 140, 68);
  
  ctx.fillStyle = '#1e293b';
  ctx.font = '22px sans-serif';
  ctx.fillText('Mirror Formula:  1/f = 1/v + 1/u', 140, 128);
  ctx.fillText('where v = image distance, u = object distance, f = focal length', 140, 188);
  ctx.fillText('Linear Magnification: m = -v/u = h_i / h_o', 140, 248);
  ctx.fillText('Ray diagram: Concave mirror forms real inverted image at focus F', 140, 308);
  
  ctx.fillStyle = '#2563eb';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Verified by: Anik Singh  |  Roll: 24  |  Cloudflare AI Tested', 140, 368);
  
  return canvas.toDataURL('image/jpeg', 0.95);
}

// 10. Landing Page (Unified Creation Studio)
async function renderLandingPage() {
  appContainer.innerHTML = `
    <div class="flex flex-col items-center justify-center min-h-[82vh] relative px-4 w-full">
      <div class="pastely-hero-stage" aria-hidden="true">
        <div class="pastely-stage-glow"></div>
        <div class="pastely-stage-canvas">
          <div class="pastely-stage-laptop">
            <div class="pastely-stage-bar"><i></i><i></i><i></i></div>
            <div class="pastely-stage-paper"><span id="pastely-stage-typed"></span><span class="pastely-stage-caret"></span></div>
            <div class="pastely-stage-row">
              <span class="pastely-stage-mini" id="pastely-stage-send">Get code</span>
              <div class="pastely-stage-digits" id="pastely-stage-code"></div>
            </div>
          </div>
          <div class="pastely-stage-beam" id="pastely-stage-beam"></div>
          <div class="pastely-stage-phone">
            <div class="pastely-stage-notch"></div>
            <small>Enter code</small>
            <div class="pastely-stage-pin" id="pastely-stage-pin"></div>
            <div class="pastely-stage-got" id="pastely-stage-got"><p>ssh deploy@10.0.4.12 -p 2222</p></div>
            <div class="pastely-stage-ok">&#10003; Received and decrypted</div>
          </div>
        </div>
      </div>

      <div class="relative z-10 max-w-4xl w-full p-8 sm:p-14 md:p-16 flex flex-col items-center text-center gap-7 hero-reveal">
        <h1 class="text-5xl sm:text-6xl md:text-7xl font-bold tracking-tight text-primary leading-[1.04] hero-stagger-2">
          Move <span class="hero-text-shimmer">text</span> between <span class="text-brand hero-text-loop" id="hero-device-loop"><span class="hero-loop-item is-active">devices.</span></span>
        </h1>

        <p class="text-base sm:text-lg text-secondary max-w-xl leading-relaxed hero-stagger-3">
          Paste text, code, or notes on one device and retrieve it anywhere with a 6-character code.
        </p>

        <div class="flex flex-wrap items-center justify-center gap-3 pt-2 w-full sm:w-auto hero-stagger-4">
          <a href="#/create" class="btn-primary px-7 w-full sm:w-auto">
            <i data-lucide="send" class="w-4 h-4"></i> Share Text
          </a>
          <a href="#/join" class="btn-secondary px-7 w-full sm:w-auto">
            <i data-lucide="download" class="w-4 h-4"></i> Receive Text
          </a>
        </div>

        <div class="w-full border-t border-default pt-5 mt-2 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-mono text-muted hero-stagger-5">
          <span>6-Char Share Code</span>
          <span>&bull;</span>
          <span>Burn After Read</span>
          <span>&bull;</span>
          <span>Instant QR</span>
        </div>

        <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-xs font-medium text-amber-700 dark:text-amber-300 hero-stagger-5">
          <span>&#9888;&#65039; OCR &amp; Mic are under construction &mdash; they may not work reliably yet.</span>
        </div>
      </div>
    </div>
  `;

  lucide.createIcons();
  initHeroStageAnimation();
  initHeroTextLoop();
  if (typeof window.initMidnightNetwork === 'function') {
    window.initMidnightNetwork();
  }
}

function initHeroTextLoop() {
  const host = document.getElementById('hero-device-loop');
  if (!host) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const words = ['devices.', 'laptops.', 'mobile.', 'tablets.'];
  let idx = 0;

  const timer = setInterval(() => {
    if (!document.body.contains(host)) {
      clearInterval(timer);
      return;
    }
    if (document.hidden) return;

    const current = host.querySelector('.hero-loop-item.is-active');
    idx = (idx + 1) % words.length;

    const next = document.createElement('span');
    next.className = 'hero-loop-item is-enter';
    next.textContent = words[idx];
    host.appendChild(next);

    void next.offsetWidth;
    if (current) {
      current.classList.remove('is-active');
      current.classList.add('is-exit');
      setTimeout(() => current.remove(), 450);
    }
    next.classList.remove('is-enter');
    next.classList.add('is-active');
  }, 2200);
}

function initHeroStageAnimation() {
  const TEXT = 'ssh deploy@10.0.4.12 -p 2222';
  const CODE = '4729';
  const typed = document.getElementById('pastely-stage-typed');
  const code = document.getElementById('pastely-stage-code');
  const pin = document.getElementById('pastely-stage-pin');
  const got = document.getElementById('pastely-stage-got');
  const send = document.getElementById('pastely-stage-send');
  const beam = document.getElementById('pastely-stage-beam');
  if (!typed || !code || !pin || !got || !send || !beam) return;

  const slot = (host) => {
    host.innerHTML = '';
    return [...CODE].map((c) => {
      const d = document.createElement('div');
      d.className = 'pastely-stage-d';
      d.innerHTML = '<s>' + c + '</s>';
      host.appendChild(d);
      return d;
    });
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let codeD = slot(code);
  let pinD = slot(pin);

  if (reduce) {
    typed.textContent = TEXT;
    [...codeD, ...pinD].forEach((d) => d.classList.add('on'));
    got.classList.add('show');
    return;
  }

  let running = !document.hidden;
  const onVis = () => { running = !document.hidden; };
  document.addEventListener('visibilitychange', onVis);

  (async function loop() {
    while (document.body.contains(typed)) {
      typed.textContent = '';
      got.classList.remove('show');
      codeD = slot(code);
      pinD = slot(pin);
      await sleep(1100);
      if (!document.body.contains(typed)) break;

      for (const ch of TEXT) {
        if (!document.body.contains(typed)) break;
        typed.textContent += ch;
        await sleep(45 + Math.random() * 40);
      }
      await sleep(500);
      if (!document.body.contains(typed)) break;

      send.classList.add('press');
      await sleep(180);
      send.classList.remove('press');

      for (const d of codeD) {
        d.classList.add('on');
        await sleep(140);
      }
      await sleep(500);
      if (!document.body.contains(typed)) break;

      beam.classList.remove('go');
      void beam.offsetWidth;
      beam.classList.add('go');
      await sleep(500);

      for (const d of pinD) {
        d.classList.add('on');
        await sleep(260);
      }
      await sleep(350);
      got.classList.add('show');
      await sleep(4200);

      while (!running && document.body.contains(typed)) {
        await sleep(300);
      }
    }
    document.removeEventListener('visibilitychange', onVis);
  })();
}

function initLivingNetwork() {
  const canvas = document.getElementById('living-network-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rafId = null;
  let width = 0;
  let height = 0;

  const nodes = [
    { rx: 0.12, ry: 0.22 },
    { rx: 0.22, ry: 0.72 },
    { rx: 0.85, ry: 0.25 },
    { rx: 0.88, ry: 0.76 },
    { rx: 0.50, ry: 0.12 },
    { rx: 0.50, ry: 0.88 }
  ];

  const links = [
    [0, 4], [4, 2], [0, 1], [1, 5], [5, 3], [2, 3], [0, 2], [1, 3]
  ];

  const particles = links.map((link, i) => ({
    link,
    t: (i * 0.17) % 1,
    speed: 0.0008 + (i % 3) * 0.00025
  }));

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function quadPoint(p0, cp, p1, t) {
    const inv = 1 - t;
    return {
      x: inv * inv * p0.x + 2 * inv * t * cp.x + t * t * p1.x,
      y: inv * inv * p0.y + 2 * inv * t * cp.y + t * t * p1.y
    };
  }

  function draw(now) {
    if (!document.getElementById('living-network-canvas')) {
      if (rafId) cancelAnimationFrame(rafId);
      return;
    }

    ctx.clearRect(0, 0, width, height);
    const isLight = document.body.classList.contains('light');
    const lineAlpha = isLight ? 0.09 : 0.12;
    const nodeAlpha = isLight ? 0.22 : 0.30;
    const particleAlpha = isLight ? 0.45 : 0.65;

    // Subtle 14s ambient blue radial wave
    const wave = 0.5 + 0.5 * Math.sin((now || 0) / 2200);
    const grad = ctx.createRadialGradient(width * 0.5, height * 0.45, 20, width * 0.5, height * 0.45, Math.max(width, height) * 0.55);
    grad.addColorStop(0, `rgba(59, 130, 246, ${(isLight ? 0.03 : 0.05) + wave * 0.02})`);
    grad.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const pts = nodes.map(n => ({ x: n.rx * width, y: n.ry * height }));

    // Delicate curved connections
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(59, 130, 246, ${lineAlpha})`;
    links.forEach(([a, b], idx) => {
      const p0 = pts[a];
      const p1 = pts[b];
      const cp = {
        x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
        y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
      };
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(cp.x, cp.y, p1.x, p1.y);
      ctx.stroke();
    });

    // Subtle device nodes
    pts.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(59, 130, 246, ${nodeAlpha})`;
      ctx.fill();
    });

    // Slow-moving data particles along curves
    if (!reducedMotion) {
      particles.forEach((pt, idx) => {
        pt.t = (pt.t + pt.speed) % 1;
        const p0 = pts[pt.link[0]];
        const p1 = pts[pt.link[1]];
        const cp = {
          x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
          y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
        };
        const pos = quadPoint(p0, cp, p1, pt.t);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(96, 165, 250, ${particleAlpha})`;
        ctx.fill();
      });
      rafId = requestAnimationFrame(draw);
    }
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  draw(0);
}


// 11. Create Page
function renderCreatePage() {
  appContainer.innerHTML = `
    <div class="max-w-3xl w-full mx-auto animate-fade-in flex flex-col gap-6">
      <!-- Header -->
      <div>
        <h1 class="text-2xl md:text-3xl font-bold text-primary tracking-tight">Create Paste</h1>
        <p class="text-sm text-secondary mt-1">Your content is encrypted in the browser before leaving.</p>
      </div>

      <div id="create-error" class="hidden p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-[var(--status-danger)] text-sm flex items-start gap-2.5">
        <i data-lucide="alert-circle" class="w-5 h-5 flex-shrink-0 mt-0.5"></i>
        <div id="create-error-text"></div>
      </div>

      <form id="create-form" class="flex flex-col gap-6">
        <div class="terminal-surface p-6 md:p-8 flex flex-col gap-5">
          <!-- Title Input -->
          <div class="flex flex-col gap-1.5">
            <label class="text-[13px] font-medium text-secondary ml-0.5">Title (Optional)</label>
            <div class="relative">
              <input type="text" id="paste-title" placeholder="Give your paste a title..." class="input-base pl-10" />
              <span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none flex items-center justify-center">
                <i data-lucide="type" class="w-4 h-4"></i>
              </span>
            </div>
          </div>

          <!-- Content Textarea -->
          <div class="flex flex-col gap-1.5 relative">
            <div class="flex justify-between items-center ml-0.5">
              <label class="text-[13px] font-medium text-secondary">Content</label>
              <span id="char-counter" class="text-xs font-mono text-muted tabular-nums">0 / 100,000</span>
            </div>
            <div class="relative rounded-xl" id="drop-zone">
              <textarea id="paste-content" placeholder="Paste or drop your text, code, links or notes here..." class="input-base min-h-[220px] font-mono leading-relaxed" required></textarea>
              <div id="drag-overlay" class="hidden absolute inset-0 bg-brand-500/10 backdrop-blur-md flex flex-col items-center justify-center border-2 border-dashed border-brand-500 rounded-xl pointer-events-none z-10">
                <i data-lucide="upload" class="w-10 h-10 text-brand-400 mb-2 transition-transform duration-200 ease-out"></i>
                <span class="text-primary font-bold text-sm">Drop text or file here</span>
              </div>
            </div>
          </div>

          <!-- Expirations dropdowns -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-[#9498b0] tracking-wider uppercase ml-1 flex items-center gap-1.5">
                <i data-lucide="clock" class="w-3.5 h-3.5"></i> Expiration
              </label>
              <select id="paste-expiry" class="input-base cursor-pointer">
                <option value="10m">10 Minutes</option>
                <option value="1h">1 Hour</option>
                <option value="24h" selected>24 Hours</option>
                <option value="7d">7 Days</option>
                <option value="never">Never (Keep Forever)</option>
              </select>
            </div>

            <div class="flex flex-col gap-1.5">
              <label class="text-xs font-semibold text-[#9498b0] tracking-wider uppercase ml-1 flex items-center gap-1.5">
                <i data-lucide="eye" class="w-3.5 h-3.5"></i> Expiry by Views
              </label>
              <select id="paste-views" class="input-base cursor-pointer">
                <option value="null" selected>Unlimited (Depends on Expiration)</option>
                <option value="1">1 View (Burn after read)</option>
                <option value="5">5 Views</option>
                <option value="10">10 Views</option>
                <option value="25">25 Views</option>
              </select>
            </div>
          </div>

          <!-- Share Code Length Selector (4–8 chars, default 4) -->
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-2 border-t border-b border-default">
            <div class="flex flex-col gap-0.5 text-left">
              <span class="text-[13px] font-medium text-primary">Share Code Length</span>
              <span class="text-xs text-muted">Choose 4–8 characters (default: 4)</span>
            </div>
            <div id="code-length-selector" class="studio-tabs-bar self-start sm:self-auto" role="radiogroup" aria-label="Share code length">
              <button type="button" class="studio-tab active font-mono text-xs px-3 py-1.5" data-length="4" aria-checked="true" role="radio">4</button>
              <button type="button" class="studio-tab font-mono text-xs px-3 py-1.5" data-length="5" aria-checked="false" role="radio">5</button>
              <button type="button" class="studio-tab font-mono text-xs px-3 py-1.5" data-length="6" aria-checked="false" role="radio">6</button>
              <button type="button" class="studio-tab font-mono text-xs px-3 py-1.5" data-length="7" aria-checked="false" role="radio">7</button>
              <button type="button" class="studio-tab font-mono text-xs px-3 py-1.5" data-length="8" aria-checked="false" role="radio">8</button>
            </div>
          </div>

          <!-- Encryption Toggle & Password Setup -->
          <div class="flex flex-col gap-4 p-1 bg-surface-200/20 border border-surface/50 rounded-xl px-4 py-3">
            <div class="flex items-center justify-between">
              <div class="flex flex-col gap-0.5 text-left">
                <span class="text-xs font-bold text-primary flex items-center gap-1.5">
                  <i data-lucide="shield-check" class="w-4 h-4 text-brand-400"></i> Zero-Knowledge Encryption
                </span>
                <span class="text-[10px] text-muted leading-relaxed">
                  Encrypt paste in the browser using a password.
                </span>
              </div>
              <label class="relative inline-flex items-center cursor-pointer select-none">
                <input type="checkbox" id="paste-encryption-toggle" class="sr-only peer">
                <div class="w-11 h-6 bg-surface-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-brand-500"></div>
              </label>
            </div>
            
            <!-- Hidden Password Input -->
            <div id="encryption-password-wrapper" class="hidden flex flex-col gap-1.5 pt-2 border-t border-surface/30">
              <label class="text-[10px] font-semibold text-secondary uppercase tracking-wider ml-1">Set Password</label>
              <div class="relative">
                <input type="password" id="paste-password" placeholder="Enter custom password..." class="input-base pl-11 pr-10" autocomplete="new-password" />
                <span class="absolute left-4 text-muted pointer-events-none flex items-center justify-center">
                  <i data-lucide="lock" class="w-4 h-4"></i>
                </span>
                <button type="button" id="toggle-password-visibility" class="absolute right-4 top-1/2 -translate-y-1/2 text-muted hover:text-primary transition-colors focus:outline-none">
                  <i data-lucide="eye" class="w-4 h-4" id="eye-icon"></i>
                </button>
              </div>
              <span class="text-[9px] text-muted ml-1">
                Any length, word, keyword, or character. Decipient must enter this exact password.
              </span>
            </div>
          </div>

          <!-- Custom Code -->
          <div class="flex flex-col gap-1.5">
            <label class="text-xs font-semibold text-[#9498b0] tracking-wider uppercase ml-1 flex items-center gap-1.5">
              <i data-lucide="keyboard" class="w-3.5 h-3.5"></i> Custom Code (Optional)
            </label>
            <div class="relative">
              <input type="text" id="paste-custom-code" placeholder="e.g. N7KP, TX8D" class="input-base uppercase tracking-wider pr-20" />
              <div class="absolute right-4 top-1/2 -translate-y-1/2 flex items-center text-xs font-semibold" id="code-status">
                <!-- Status injected dynamically -->
              </div>
            </div>
            <span class="text-[10px] text-muted ml-1">
              4 to 8 characters. Safe alphabet only (excludes easily confused letters like O, 0, I, 1, L).
            </span>
          </div>
        </div>

        <button type="submit" id="submit-btn" class="w-full inline-flex items-center justify-center font-bold rounded-xl text-base py-4 bg-brand-500 hover:bg-brand-600 text-white shadow-glow gap-2 transition-colors">
          Generate Code
        </button>
      </form>
    </div>
  `;

  // Setup text change counter
  const textarea = document.getElementById('paste-content');
  const counter = document.getElementById('char-counter');
  
  // Dynamic button text based on encryption toggle
  const encryptToggleInput = document.getElementById('paste-encryption-toggle');
  const passwordWrapper = document.getElementById('encryption-password-wrapper');
  const passwordInput = document.getElementById('paste-password');
  const submitButton = document.getElementById('submit-btn');

  encryptToggleInput.addEventListener('change', () => {
    if (encryptToggleInput.checked) {
      passwordWrapper.classList.remove('hidden');
      passwordInput.required = true;
      submitButton.innerText = 'Encrypt & Generate Code';
      passwordInput.focus();
    } else {
      passwordWrapper.classList.add('hidden');
      passwordInput.required = false;
      passwordInput.value = '';
      submitButton.innerText = 'Generate Code';
    }
  });

  const togglePasswordVisibility = document.getElementById('toggle-password-visibility');
  const eyeIcon = document.getElementById('eye-icon');
  if (togglePasswordVisibility && passwordInput && eyeIcon) {
    togglePasswordVisibility.addEventListener('click', () => {
      const isPassword = passwordInput.getAttribute('type') === 'password';
      passwordInput.setAttribute('type', isPassword ? 'text' : 'password');
      eyeIcon.setAttribute('data-lucide', isPassword ? 'eye-off' : 'eye');
      lucide.createIcons();
    });
  }
  textarea.addEventListener('input', () => {
    counter.innerText = `${textarea.value.length.toLocaleString()} / 100,000`;
  });

  // Setup custom code checking
  const customCodeInput = document.getElementById('paste-custom-code');
  const codeStatus = document.getElementById('code-status');
  let checkTimer;
  customCodeInput.addEventListener('input', () => {
    clearTimeout(checkTimer);
    const code = customCodeInput.value.toUpperCase().trim();
    if (!code) {
      codeStatus.innerHTML = '';
      customCodeInput.className = 'input-base uppercase tracking-wider pr-20';
      return;
    }

    const validation = validateCustomCode(code);
    if (!validation.isValid) {
      codeStatus.innerHTML = `<span class="text-red-400">${validation.error}</span>`;
      customCodeInput.className = 'input-base uppercase tracking-wider pr-20 border-red-500/50';
      return;
    }

    codeStatus.innerHTML = '<span class="text-muted animate-pulse">Checking...</span>';
    checkTimer = setTimeout(async () => {
      try {
        const res = await fetch(`${API_BASE}/api/paste/${code}/exists`);
        if (res.status === 404) {
          codeStatus.innerHTML = '<span class="text-emerald-400">Available</span>';
          customCodeInput.className = 'input-base uppercase tracking-wider pr-20 border-emerald-500/50';
        } else {
          codeStatus.innerHTML = '<span class="text-red-400">Taken</span>';
          customCodeInput.className = 'input-base uppercase tracking-wider pr-20 border-red-500/50';
        }
      } catch (e) {
        codeStatus.innerHTML = '';
      }
    }, 500);
  });

  // Drag and drop events
  const dropZone = document.getElementById('drop-zone');
  const dragOverlay = document.getElementById('drag-overlay');
  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dragOverlay.classList.remove('hidden');
  });
  dropZone.addEventListener('dragleave', () => {
    dragOverlay.classList.add('hidden');
  });
  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dragOverlay.classList.add('hidden');
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      const file = files[0];
      const reader = new FileReader();
      reader.onload = (event) => {
        textarea.value = event.target.result.slice(0, 100000);
        counter.innerText = `${textarea.value.length.toLocaleString()} / 100,000`;
      };
      reader.readAsText(file);
    }
  });

  // Submit form handler
  const form = document.getElementById('create-form');
  document.querySelectorAll('#code-length-selector .studio-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#code-length-selector .studio-tab').forEach(b => {
        b.classList.remove('active');
        b.setAttribute('aria-checked', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-checked', 'true');
    });
  });
  const errorDiv = document.getElementById('create-error');
  const errorText = document.getElementById('create-error-text');
  const submitBtn = document.getElementById('submit-btn');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorDiv.classList.add('hidden');

    const content = textarea.value.trim();
    if (!content) return;

    const byteSize = new TextEncoder().encode(content).length;
    if (byteSize > 102400) {
      errorText.innerText = `Content size is too large (${(byteSize / 1024).toFixed(1)} KB). Maximum permitted size is 100 KB.`;
      errorDiv.classList.remove('hidden');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.innerText = 'Encrypting & uploading...';

    try {
      const title = document.getElementById('paste-title').value.trim();
      const expiresIn = document.getElementById('paste-expiry').value;
      const maxViewsSelect = document.getElementById('paste-views').value;
      const maxViews = maxViewsSelect === 'null' ? null : parseInt(maxViewsSelect, 10);
      const customCode = customCodeInput.value.toUpperCase().trim();
      const encryptToggle = document.getElementById('paste-encryption-toggle').checked;

      let ciphertext = content;
      let iv = 'plain';

      if (encryptToggle) {
        const password = document.getElementById('paste-password').value;
        if (!password) {
          throw new Error('Encryption password is required.');
        }
        const salt = window.crypto.getRandomValues(new Uint8Array(16));
        const cryptoKey = await deriveKeyFromPassword(password, salt);
        const encrypted = await encryptData(content, cryptoKey);
        ciphertext = encrypted.ciphertext;
        iv = bufferToBase64Url(salt.buffer) + '$' + encrypted.iv;
      }

      const requestBody = {
        title: title || undefined,
        encryptedPayload: ciphertext,
        iv: iv,
        contentType: 'text/plain',
        size: byteSize,
        expiresIn: expiresIn,
        maxViews: maxViews,
        code: customCode || undefined,
        codeLength: customCode ? undefined : Number(document.querySelector('#code-length-selector .studio-tab.active')?.dataset.length || 4)
      };

      const res = await fetch(`${API_BASE}/api/paste`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody)
      });

      if (!res.ok) {
        const errorResponse = await res.json();
        throw new Error(errorResponse.message || 'Failed to create paste.');
      }

      const response = await res.json();
      const shareUrl = `${window.location.origin}/index.html#/view/${response.code}`;

      addHistoryEntry({
        code: response.code,
        title: title || null,
        expiresAt: response.expiresAt,
        deleteToken: response.deleteToken,
        shareUrl
      });

      window.location.hash = `#/created/${response.code}`;
    } catch (err) {
      errorText.innerText = err.message || 'Connection failed. Please verify your server settings.';
      errorDiv.classList.remove('hidden');
      submitBtn.disabled = false;
      submitBtn.innerText = 'Encrypt & Generate Code';
    }
  });

  lucide.createIcons();
  if (typeof window.initMidnightNetwork === 'function') {
    window.initMidnightNetwork();
  }
}

function initLivingNetwork() {
  const canvas = document.getElementById('living-network-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rafId = null;
  let width = 0;
  let height = 0;

  const nodes = [
    { rx: 0.12, ry: 0.22 },
    { rx: 0.22, ry: 0.72 },
    { rx: 0.85, ry: 0.25 },
    { rx: 0.88, ry: 0.76 },
    { rx: 0.50, ry: 0.12 },
    { rx: 0.50, ry: 0.88 }
  ];

  const links = [
    [0, 4], [4, 2], [0, 1], [1, 5], [5, 3], [2, 3], [0, 2], [1, 3]
  ];

  const particles = links.map((link, i) => ({
    link,
    t: (i * 0.17) % 1,
    speed: 0.0008 + (i % 3) * 0.00025
  }));

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function quadPoint(p0, cp, p1, t) {
    const inv = 1 - t;
    return {
      x: inv * inv * p0.x + 2 * inv * t * cp.x + t * t * p1.x,
      y: inv * inv * p0.y + 2 * inv * t * cp.y + t * t * p1.y
    };
  }

  function draw(now) {
    if (!document.getElementById('living-network-canvas')) {
      if (rafId) cancelAnimationFrame(rafId);
      return;
    }

    ctx.clearRect(0, 0, width, height);
    const isLight = document.body.classList.contains('light');
    const lineAlpha = isLight ? 0.09 : 0.12;
    const nodeAlpha = isLight ? 0.22 : 0.30;
    const particleAlpha = isLight ? 0.45 : 0.65;

    // Subtle 14s ambient blue radial wave
    const wave = 0.5 + 0.5 * Math.sin((now || 0) / 2200);
    const grad = ctx.createRadialGradient(width * 0.5, height * 0.45, 20, width * 0.5, height * 0.45, Math.max(width, height) * 0.55);
    grad.addColorStop(0, `rgba(59, 130, 246, ${(isLight ? 0.03 : 0.05) + wave * 0.02})`);
    grad.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const pts = nodes.map(n => ({ x: n.rx * width, y: n.ry * height }));

    // Delicate curved connections
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(59, 130, 246, ${lineAlpha})`;
    links.forEach(([a, b], idx) => {
      const p0 = pts[a];
      const p1 = pts[b];
      const cp = {
        x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
        y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
      };
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(cp.x, cp.y, p1.x, p1.y);
      ctx.stroke();
    });

    // Subtle device nodes
    pts.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(59, 130, 246, ${nodeAlpha})`;
      ctx.fill();
    });

    // Slow-moving data particles along curves
    if (!reducedMotion) {
      particles.forEach((pt, idx) => {
        pt.t = (pt.t + pt.speed) % 1;
        const p0 = pts[pt.link[0]];
        const p1 = pts[pt.link[1]];
        const cp = {
          x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
          y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
        };
        const pos = quadPoint(p0, cp, p1, pt.t);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(96, 165, 250, ${particleAlpha})`;
        ctx.fill();
      });
      rafId = requestAnimationFrame(draw);
    }
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  draw(0);
}

// 11b. OCR Page (Optical Character Recognition - Pastely v1.2.0)
function renderOCRPage() {
  appContainer.innerHTML = `
    <div class="max-w-4xl w-full mx-auto animate-fade-in flex flex-col gap-6">
      <!-- Header & Navigation Tabs -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-brand-500/10 text-brand-400 border border-brand-500/20 mb-2">
            <i data-lucide="scan-text" class="w-3.5 h-3.5"></i> Pastely OCR v1.2.0
          </div>
          <h1 class="text-2xl md:text-3xl font-extrabold text-primary tracking-tight">Extract Text from Image</h1>
          <p class="text-xs sm:text-sm text-secondary mt-1">
            Scan screenshots, documents, code, or receipts. Processed 100% locally in your browser for privacy.
          </p>
        </div>

        <div class="flex items-center gap-1.5 p-1 bg-surface-100 border border-surface rounded-xl self-start sm:self-auto">
          <a href="#/create" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-secondary hover:text-primary transition-colors">
            <i data-lucide="edit-3" class="w-3.5 h-3.5"></i> Manual Text
          </a>
          <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-brand-500 text-white shadow-sm">
            <i data-lucide="scan-text" class="w-3.5 h-3.5"></i> OCR Scanner
          </span>
          <a href="#/voice" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-secondary hover:text-primary transition-colors">
            <i data-lucide="mic" class="w-3.5 h-3.5"></i> Voice
          </a>
          <a href="#/join" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-secondary hover:text-primary transition-colors">
            <i data-lucide="download" class="w-3.5 h-3.5"></i> Receive
          </a>
        </div>
      </div>

      <!-- Error / Alert Banner -->
      <div id="ocr-error" class="hidden p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-start gap-3">
        <i data-lucide="alert-circle" class="w-5 h-5 flex-shrink-0 mt-0.5"></i>
        <div class="flex-1" id="ocr-error-text"></div>
        <button id="ocr-error-close" type="button" class="text-red-400/80 hover:text-red-300 p-0.5" aria-label="Dismiss">
          <i data-lucide="x" class="w-4 h-4"></i>
        </button>
      </div>

      <!-- Main OCR Workspace Card -->
      <div class="glass-card noise-overlay rounded-2xl p-5 sm:p-7 flex flex-col gap-6">

        <!-- 1. Dropzone (visible when no image chosen) -->
        <div id="ocr-dropzone" class="ocr-dropzone p-8 sm:p-12 flex flex-col items-center justify-center text-center cursor-pointer select-none">
          <div class="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-500/10 text-brand-400 border border-brand-500/20 mb-4 shadow-sm">
            <i data-lucide="scan" class="w-7 h-7"></i>
          </div>
          <h3 class="text-base sm:text-lg font-bold text-primary mb-1">
            Drag & drop an image here
          </h3>
          <p class="text-xs text-secondary max-w-sm mb-6 leading-relaxed">
            Upload a screenshot, document, textbook page, code snippet, or receipt.
            <span class="block text-[11px] text-muted mt-1">Supports PNG, JPG, JPEG, and WEBP (up to 25 MB)</span>
          </p>

          <div class="flex flex-wrap items-center justify-center gap-3">
            <button id="ocr-browse-btn" type="button" class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-brand-500 hover:bg-brand-600 text-white transition-all shadow-sm focus-ring">
              <i data-lucide="image-plus" class="w-4 h-4"></i> Choose Image File
            </button>
            <button id="ocr-camera-btn" type="button" class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-surface-200 hover:bg-surface-300 text-primary border border-surface transition-all focus-ring">
              <i data-lucide="camera" class="w-4 h-4"></i> Take Photo
            </button>
          </div>

          <div class="mt-6 flex items-center gap-2 text-[11px] text-muted">
            <i data-lucide="shield-check" class="w-3.5 h-3.5 text-emerald-400"></i>
            <span>100% Private Client-Side OCR â€¢ Images never leave your device</span>
          </div>

          <!-- Hidden inputs -->
          <input type="file" id="ocr-file-input" accept="image/png, image/jpeg, image/jpg, image/webp" class="hidden" />
          <input type="file" id="ocr-camera-input" accept="image/*" capture="environment" class="hidden" />
        </div>

        <!-- 2. Image Preview Section (hidden initially) -->
        <div id="ocr-preview-section" class="hidden flex flex-col gap-5">
          <div class="ocr-preview-box p-4 flex flex-col items-center justify-center relative min-h-[200px]">
            <div id="ocr-scan-line" class="ocr-scan-line hidden"></div>
            <img id="ocr-preview-img" alt="OCR Preview" class="max-h-[320px] w-auto max-w-full rounded-lg object-contain" />
          </div>

          <!-- Metadata Bar -->
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-3 bg-surface-100 rounded-xl border border-surface text-xs">
            <div class="flex items-center gap-2 text-secondary truncate">
              <i data-lucide="file-image" class="w-4 h-4 text-brand-400 flex-shrink-0"></i>
              <span id="ocr-file-name" class="font-medium text-primary truncate max-w-[180px] sm:max-w-xs">image.png</span>
              <span class="text-muted">&bull;</span>
              <span id="ocr-file-size" class="text-muted font-mono">0 KB</span>
              <span class="text-muted">&bull;</span>
              <span id="ocr-img-dim" class="text-muted font-mono">--</span>
            </div>
            <div class="flex items-center gap-2 self-end sm:self-auto">
              <button id="ocr-replace-btn" type="button" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-surface-200 hover:bg-surface-300 text-secondary hover:text-primary transition-colors">
                <i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i> Replace
              </button>
              <button id="ocr-remove-btn" type="button" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-red-400 hover:bg-red-500/10 transition-colors">
                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i> Remove
              </button>
            </div>
          </div>

          <!-- Recognition Optimization Options -->
          <div class="p-3 bg-surface-100 rounded-xl border border-surface flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div class="flex items-center gap-2">
              <label for="ocr-mode-select" class="font-semibold text-secondary flex items-center gap-1.5 whitespace-nowrap">
                <i data-lucide="sliders" class="w-3.5 h-3.5 text-brand-400"></i> Mode:
              </label>
              <select id="ocr-mode-select" class="input-base cursor-pointer text-xs py-1.5 px-2.5 max-w-[250px]">
                <option value="handwriting" selected>âœï¸ Handwriting / Note (High-Contrast)</option>
                <option value="auto">âš¡ Auto (Padding & Contrast)</option>
                <option value="document">ðŸ“„ Printed Document / Screenshot / Code</option>
              </select>
            </div>
            <span class="text-[11px] text-muted">
              Applies canvas margin padding & adaptive contrast to eliminate edge-clipping.
            </span>
          </div>

          <!-- Extract Trigger Button -->
          <button id="ocr-start-btn" type="button" class="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl text-sm font-bold bg-brand-500 hover:bg-brand-600 text-white shadow-glow transition-all hover:scale-[1.01] active:scale-[0.99] focus-ring">
            <i data-lucide="zap" class="w-4 h-4"></i> Extract Text from Image
          </button>
        </div>

        <!-- 3. Progress Indicator (hidden initially) -->
        <div id="ocr-progress-box" class="hidden flex flex-col gap-3 p-4 rounded-xl bg-surface-100 border border-surface">
          <div class="flex items-center justify-between text-xs">
            <span id="ocr-progress-label" class="font-semibold text-primary flex items-center gap-2">
              <i data-lucide="loader-2" class="w-4 h-4 animate-spin text-brand-400"></i> Initializing OCR engine...
            </span>
            <span id="ocr-progress-pct" class="font-mono text-brand-400 font-bold">0%</span>
          </div>
          <div class="ocr-progress-container">
            <div id="ocr-progress-fill" class="ocr-progress-fill" style="width: 0%;"></div>
          </div>
          <p class="text-[11px] text-muted">WebAssembly worker is recognizing characters. The UI remains responsive.</p>
        </div>

        <!-- 4. Extracted Text Editor (hidden initially) -->
        <div id="ocr-result-box" class="hidden flex flex-col gap-4 border-t border-surface pt-5">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <div class="flex items-center gap-2">
                <h3 class="text-sm font-bold text-primary flex items-center gap-2">
                  <i data-lucide="file-text" class="w-4 h-4 text-brand-400"></i> Recognized Text
                </h3>
                <div id="ocr-engine-badge"></div>
              </div>
              <p class="text-[11px] text-secondary mt-0.5">Edit and correct any characters before sharing.</p>
            </div>
            <div class="flex items-center gap-2">
              <span id="ocr-char-counter" class="text-[11px] font-mono text-muted">0 / 100,000</span>
            </div>
          </div>

          <div id="ocr-fallback-note" class="hidden"></div>

          <div class="relative">
            <textarea id="ocr-text-area" rows="9" placeholder="Extracted text will appear here..." class="input-base font-mono text-xs sm:text-sm leading-relaxed min-h-[220px]" maxlength="100000"></textarea>
          </div>

          <!-- Action Toolbar -->
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-2">
              <button id="ocr-copy-btn" type="button" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-surface-200 hover:bg-surface-300 text-primary border border-surface transition-all focus-ring">
                <i data-lucide="copy" class="w-3.5 h-3.5" id="ocr-copy-icon"></i>
                <span id="ocr-copy-text">Copy Text</span>
              </button>
              <button id="ocr-clear-btn" type="button" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-surface-200 hover:bg-surface-300 text-secondary hover:text-primary border border-surface transition-all">
                <i data-lucide="eraser" class="w-3.5 h-3.5"></i> Clear Text
              </button>
              <button id="ocr-rerun-btn" type="button" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-surface-200 hover:bg-surface-300 text-secondary hover:text-primary border border-surface transition-all">
                <i data-lucide="rotate-cw" class="w-3.5 h-3.5"></i> Re-scan
              </button>
            </div>

            <button id="ocr-reveal-share-btn" type="button" class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-brand-500 hover:bg-brand-600 text-white shadow-glow transition-all hover:scale-[1.02] focus-ring">
              <i data-lucide="share-2" class="w-4 h-4"></i> Generate Share Code
            </button>
          </div>

          <!-- 5. Integrated Pastely Sharing Settings (collapsible drawer) -->
          <div id="ocr-share-panel" class="hidden mt-4 p-5 rounded-2xl bg-surface-100/90 border border-brand-500/20 flex flex-col gap-5">
            <div class="flex items-center justify-between">
              <div>
                <h4 class="text-xs font-bold uppercase tracking-wider text-primary">Configure Share Options</h4>
                <p class="text-[11px] text-secondary mt-0.5">Your extracted text will be generated into a standard Pastely paste.</p>
              </div>
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-brand-500/10 text-brand-400">
                <i data-lucide="lock" class="w-3 h-3"></i> Encrypted
              </span>
            </div>

            <!-- Title -->
            <div class="flex flex-col gap-1.5">
              <label class="text-[11px] font-semibold text-secondary uppercase tracking-wider">Paste Title (Optional)</label>
              <input type="text" id="ocr-paste-title" placeholder="e.g. Scanned receipt, Code snippet..." class="input-base" />
            </div>

            <!-- Expiration & Max Views -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="flex flex-col gap-1.5">
                <label class="text-[11px] font-semibold text-secondary uppercase tracking-wider flex items-center gap-1.5">
                  <i data-lucide="clock" class="w-3.5 h-3.5"></i> Expiration
                </label>
                <select id="ocr-paste-expiry" class="input-base cursor-pointer">
                  <option value="10m">10 Minutes</option>
                  <option value="1h">1 Hour</option>
                  <option value="24h" selected>24 Hours</option>
                  <option value="7d">7 Days</option>
                  <option value="never">Never (Keep Forever)</option>
                </select>
              </div>

              <div class="flex flex-col gap-1.5">
                <label class="text-[11px] font-semibold text-secondary uppercase tracking-wider flex items-center gap-1.5">
                  <i data-lucide="eye" class="w-3.5 h-3.5"></i> Burn After Read / Views
                </label>
                <select id="ocr-paste-views" class="input-base cursor-pointer">
                  <option value="null" selected>Unlimited (Until Expiry)</option>
                  <option value="1">1 View (Burn after reading)</option>
                  <option value="5">5 Views</option>
                  <option value="10">10 Views</option>
                </select>
              </div>
            </div>

            <!-- Custom Code -->
            <div class="flex flex-col gap-1.5">
              <label class="text-[11px] font-semibold text-secondary uppercase tracking-wider flex items-center justify-between">
                <span>Custom Code (Optional)</span>
                <span class="text-[10px] text-muted">4-8 safe chars</span>
              </label>
              <input type="text" id="ocr-paste-custom-code" placeholder="e.g. SCAN26" maxlength="8" class="input-base uppercase font-mono" />
            </div>

            <!-- Encryption password toggle -->
            <div class="flex flex-col gap-3 p-3 bg-surface-200/40 rounded-xl border border-surface">
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold text-primary flex items-center gap-1.5">
                  <i data-lucide="key" class="w-3.5 h-3.5 text-brand-400"></i> Password Protect
                </span>
                <label class="relative inline-flex items-center cursor-pointer select-none">
                  <input type="checkbox" id="ocr-paste-enc-toggle" class="sr-only peer">
                  <div class="w-10 h-5 bg-surface-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-brand-500"></div>
                </label>
              </div>
              <div id="ocr-password-field" class="hidden">
                <input type="password" id="ocr-paste-password" placeholder="Enter encryption password..." class="input-base" />
              </div>
            </div>

            <button id="ocr-submit-paste-btn" type="button" class="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl text-sm font-bold bg-brand-500 hover:bg-brand-600 text-white shadow-glow transition-all hover:scale-[1.01] active:scale-[0.99] focus-ring">
              <i data-lucide="check-circle" class="w-4 h-4"></i> Create Pastely Share Code
            </button>
          </div>

        </div>

      </div>

    </div>
  `;

  // Start background lazy-load of Tesseract engine without waiting or blocking UI
  loadTesseractEngine().catch(() => {});

  // DOM Elements
  const dropzone = document.getElementById('ocr-dropzone');
  const fileInput = document.getElementById('ocr-file-input');
  const cameraInput = document.getElementById('ocr-camera-input');
  const browseBtn = document.getElementById('ocr-browse-btn');
  const cameraBtn = document.getElementById('ocr-camera-btn');
  const previewSection = document.getElementById('ocr-preview-section');
  const previewImg = document.getElementById('ocr-preview-img');
  const scanLine = document.getElementById('ocr-scan-line');
  const fileNameEl = document.getElementById('ocr-file-name');
  const fileSizeEl = document.getElementById('ocr-file-size');
  const imgDimEl = document.getElementById('ocr-img-dim');
  const replaceBtn = document.getElementById('ocr-replace-btn');
  const removeBtn = document.getElementById('ocr-remove-btn');
  const startBtn = document.getElementById('ocr-start-btn');
  const progressBox = document.getElementById('ocr-progress-box');
  const progressLabel = document.getElementById('ocr-progress-label');
  const progressPct = document.getElementById('ocr-progress-pct');
  const progressFill = document.getElementById('ocr-progress-fill');
  const resultBox = document.getElementById('ocr-result-box');
  const textArea = document.getElementById('ocr-text-area');
  const charCounter = document.getElementById('ocr-char-counter');
  const copyBtn = document.getElementById('ocr-copy-btn');
  const copyIcon = document.getElementById('ocr-copy-icon');
  const copyText = document.getElementById('ocr-copy-text');
  const clearBtn = document.getElementById('ocr-clear-btn');
  const rerunBtn = document.getElementById('ocr-rerun-btn');
  const revealShareBtn = document.getElementById('ocr-reveal-share-btn');
  const sharePanel = document.getElementById('ocr-share-panel');
  const encToggle = document.getElementById('ocr-paste-enc-toggle');
  const passwordField = document.getElementById('ocr-password-field');
  const submitPasteBtn = document.getElementById('ocr-submit-paste-btn');
  const errorDiv = document.getElementById('ocr-error');
  const errorText = document.getElementById('ocr-error-text');
  const errorClose = document.getElementById('ocr-error-close');

  let currentFile = null;
  let currentDataUrl = null;
  let isExtracting = false;

  function showError(msg) {
    errorText.innerText = msg;
    errorDiv.classList.remove('hidden');
    errorDiv.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function hideError() {
    errorDiv.classList.add('hidden');
  }

  if (errorClose) {
    errorClose.addEventListener('click', hideError);
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function handleFileSelection(file) {
    hideError();
    if (!file) return;

    // Validate format
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const validExtensions = ['.jpg', '.jpeg', '.png', '.webp'];
    const lowerName = file.name.toLowerCase();
    const hasValidExt = validExtensions.some(ext => lowerName.endsWith(ext));

    if (!validTypes.includes(file.type) && !hasValidExt) {
      showError('Unsupported file format. Please upload a PNG, JPG, JPEG, or WEBP image.');
      return;
    }

    // Validate size (25MB limit)
    if (file.size > 25 * 1024 * 1024) {
      showError(`File is too large (${formatBytes(file.size)}). Maximum supported image size is 25 MB.`);
      return;
    }

    currentFile = file;
    fileNameEl.innerText = file.name;
    fileSizeEl.innerText = formatBytes(file.size);

    const reader = new FileReader();
    reader.onerror = () => {
      showError('Could not read the selected image file. Please try again.');
    };

    reader.onload = (e) => {
      currentDataUrl = e.target.result;
      previewImg.src = currentDataUrl;

      // Extract image dimensions
      const img = new Image();
      img.onload = () => {
        imgDimEl.innerText = `${img.naturalWidth} Ã— ${img.naturalHeight}px`;
      };
      img.onerror = () => {
        showError('The uploaded file appears to be corrupted or is not a valid image.');
      };
      img.src = currentDataUrl;

      // Update UI state
      dropzone.classList.add('hidden');
      previewSection.classList.remove('hidden');
      lucide.createIcons();
    };

    reader.readAsDataURL(file);
  }

  function resetImage() {
    currentFile = null;
    currentDataUrl = null;
    fileInput.value = '';
    cameraInput.value = '';
    previewImg.src = '';
    dropzone.classList.remove('hidden');
    previewSection.classList.add('hidden');
    progressBox.classList.add('hidden');
    scanLine.classList.add('hidden');
    hideError();
    lucide.createIcons();
  }

  // Browse and Camera Triggers
  browseBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    fileInput.click();
  });

  cameraBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    cameraInput.click();
  });

  dropzone.addEventListener('click', () => {
    fileInput.click();
  });

  fileInput.addEventListener('change', (e) => {
    if (e.target.files && e.target.files[0]) {
      handleFileSelection(e.target.files[0]);
    }
  });

  cameraInput.addEventListener('change', (e) => {
    if (e.target.files && e.target.files[0]) {
      handleFileSelection(e.target.files[0]);
    }
  });

  replaceBtn.addEventListener('click', () => {
    fileInput.click();
  });

  removeBtn.addEventListener('click', () => {
    resetImage();
  });

  // Drag & Drop
  ['dragenter', 'dragover'].forEach(eventName => {
    dropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzone.classList.add('dragover');
    });
  });

  ['dragleave', 'dragend'].forEach(eventName => {
    dropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzone.classList.remove('dragover');
    });
  });

  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    e.stopPropagation();
    dropzone.classList.remove('dragover');
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelection(e.dataTransfer.files[0]);
    }
  });

  // OCR Execution Handler
  async function runOCR() {
    if (!currentDataUrl || isExtracting) return;
    isExtracting = true;
    hideError();

    // UI Feedback
    startBtn.disabled = true;
    startBtn.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i> Processing OCR...`;
    progressBox.classList.remove('hidden');
    scanLine.classList.remove('hidden');
    progressFill.style.width = '5%';
    progressPct.innerText = '5%';
    progressLabel.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin text-brand-400"></i> Initializing OCR engine...`;
    lucide.createIcons();

    try {
      const modeSelect = document.getElementById('ocr-mode-select');
      const selectedMode = modeSelect ? modeSelect.value : 'auto';

      const ocrResult = await processImageOCR(currentDataUrl, selectedMode, (pct, statusMsg) => {
        progressFill.style.width = `${pct}%`;
        progressPct.innerText = `${pct}%`;
        progressLabel.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin text-brand-400"></i> ${statusMsg}`;
      });

      const text = typeof ocrResult === 'object' ? (ocrResult.text || '') : (ocrResult || '');
      const engine = typeof ocrResult === 'object' ? (ocrResult.engine || 'local') : 'local';

      if (!text || text.trim().length === 0) {
        showError('No readable text could be recognized in this image. Please ensure the text is clear, upright, and has sufficient contrast, or try another image.');
        progressBox.classList.add('hidden');
        scanLine.classList.add('hidden');
        startBtn.disabled = false;
        startBtn.innerHTML = `<i data-lucide="zap" class="w-4 h-4"></i> Extract Text from Image`;
        lucide.createIcons();
        isExtracting = false;
        return;
      }

      // Check character limit
      if (text.length > 100000) {
        showError(`Extracted text exceeds Pastely limit (${text.length.toLocaleString()} characters). Text will be truncated to 100,000 characters.`);
      }

      const safeText = text.slice(0, 100000);
      textArea.value = safeText;
      charCounter.innerText = `${safeText.length.toLocaleString()} / 100,000`;

      // Update Engine Badge & Status
      const engineBadge = document.getElementById('ocr-engine-badge');
      const fallbackNote = document.getElementById('ocr-fallback-note');
      if (engineBadge) {
        if (engine === 'cloudflare') {
          engineBadge.innerHTML = `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"><i data-lucide="sparkles" class="w-3 h-3"></i> Cloudflare Vision AI (Llama 3.2 Vision)</span>`;
          if (fallbackNote) fallbackNote.classList.add('hidden');
        } else {
          engineBadge.innerHTML = `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20"><i data-lucide="cpu" class="w-3 h-3"></i> Local Browser Engine (Tesseract.js)</span>`;
          if (fallbackNote) {
            fallbackNote.classList.remove('hidden');
            fallbackNote.innerHTML = `
              <div class="text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-xl p-3 flex items-start gap-2.5">
                <i data-lucide="info" class="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5"></i>
                <div class="flex-1">
                  <strong>Notice:</strong> Extracted using browser-side Tesseract.js fallback. To activate Cloudflare Vision AI for 10/10 precision on math formulas (LaTeX), tables, and cursive handwriting, deploy your backend Worker with <code>npx wrangler deploy</code>.
                </div>
              </div>
            `;
          }
        }
      }

      // Show Results
      resultBox.classList.remove('hidden');
      progressBox.classList.add('hidden');
      scanLine.classList.add('hidden');
      startBtn.disabled = false;
      startBtn.innerHTML = `<i data-lucide="check" class="w-4 h-4 text-emerald-400"></i> Extraction Complete`;
      lucide.createIcons();

      resultBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      showError(err.message || 'OCR processing failed. Please try a different image.');
      progressBox.classList.add('hidden');
      scanLine.classList.add('hidden');
      startBtn.disabled = false;
      startBtn.innerHTML = `<i data-lucide="zap" class="w-4 h-4"></i> Extract Text from Image`;
      lucide.createIcons();
    } finally {
      isExtracting = false;
    }
  }

  startBtn.addEventListener('click', runOCR);
  rerunBtn.addEventListener('click', runOCR);

  // Character counter
  textArea.addEventListener('input', () => {
    const len = textArea.value.length;
    charCounter.innerText = `${len.toLocaleString()} / 100,000`;
  });

  // Action Buttons
  copyBtn.addEventListener('click', async () => {
    const textToCopy = textArea.value;
    if (!textToCopy) return;

    const ok = await copyToClipboard(textToCopy);
    if (ok) {
      copyText.innerText = 'Copied!';
      copyBtn.classList.add('text-emerald-400', 'border-emerald-500/30');
      setTimeout(() => {
        copyText.innerText = 'Copy Text';
        copyBtn.classList.remove('text-emerald-400', 'border-emerald-500/30');
      }, 2000);
    }
  });

  clearBtn.addEventListener('click', () => {
    textArea.value = '';
    charCounter.innerText = '0 / 100,000';
    sharePanel.classList.add('hidden');
  });

  // Reveal Share Panel
  revealShareBtn.addEventListener('click', () => {
    const val = textArea.value.trim();
    if (!val) {
      showError('Please extract or enter text before generating a share code.');
      return;
    }
    sharePanel.classList.toggle('hidden');
    if (!sharePanel.classList.contains('hidden')) {
      sharePanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    lucide.createIcons();
  });

  // Password toggle in share panel
  encToggle.addEventListener('change', () => {
    if (encToggle.checked) {
      passwordField.classList.remove('hidden');
      document.getElementById('ocr-paste-password').focus();
    } else {
      passwordField.classList.add('hidden');
    }
  });

  // Submit Paste Creation (Reuses exact Pastely workflow)
  submitPasteBtn.addEventListener('click', async () => {
    hideError();
    const content = textArea.value.trim();
    if (!content) {
      showError('Content cannot be empty.');
      return;
    }

    const byteSize = new TextEncoder().encode(content).length;
    if (byteSize > 102400) {
      showError(`Content size exceeds maximum limit of 100 KB (${(byteSize / 1024).toFixed(1)} KB).`);
      return;
    }

    submitPasteBtn.disabled = true;
    submitPasteBtn.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i> Encrypting & Uploading...`;
    lucide.createIcons();

    try {
      const title = document.getElementById('ocr-paste-title').value.trim();
      const expiresIn = document.getElementById('ocr-paste-expiry').value;
      const maxViewsSelect = document.getElementById('ocr-paste-views').value;
      const maxViews = maxViewsSelect === 'null' ? null : parseInt(maxViewsSelect, 10);
      const customCode = document.getElementById('ocr-paste-custom-code').value.toUpperCase().trim();
      const isEncrypted = encToggle.checked;

      // Validate custom code if entered
      if (customCode) {
        const valRes = validateCustomCode(customCode);
        if (!valRes.isValid) {
          throw new Error(valRes.error);
        }
      }

      let ciphertext = content;
      let iv = 'plain';

      if (isEncrypted) {
        const password = document.getElementById('ocr-paste-password').value;
        if (!password) {
          throw new Error('Please enter a password for encryption.');
        }
        const salt = window.crypto.getRandomValues(new Uint8Array(16));
        const cryptoKey = await deriveKeyFromPassword(password, salt);
        const encrypted = await encryptData(content, cryptoKey);
        ciphertext = encrypted.ciphertext;
        iv = bufferToBase64Url(salt.buffer) + '$' + encrypted.iv;
      }

      const requestBody = {
        title: title || undefined,
        encryptedPayload: ciphertext,
        iv: iv,
        contentType: 'text/plain',
        size: byteSize,
        expiresIn: expiresIn,
        maxViews: maxViews,
        code: customCode || undefined,
        codeLength: customCode ? undefined : Number(document.querySelector('#code-length-selector .studio-tab.active')?.dataset.length || 4)
      };

      const res = await fetch(`${API_BASE}/api/paste`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody)
      });

      if (!res.ok) {
        const errorResponse = await res.json().catch(() => ({}));
        throw new Error(errorResponse.message || 'Failed to create share code.');
      }

      const response = await res.json();
      const shareUrl = `${window.location.origin}/index.html#/view/${response.code}`;

      addHistoryEntry({
        code: response.code,
        title: title || null,
        expiresAt: response.expiresAt,
        deleteToken: response.deleteToken,
        shareUrl
      });

      window.location.hash = `#/created/${response.code}`;
    } catch (err) {
      showError(err.message || 'Failed to create paste. Please try again.');
      submitPasteBtn.disabled = false;
      submitPasteBtn.innerHTML = `<i data-lucide="check-circle" class="w-4 h-4"></i> Create Pastely Share Code`;
      lucide.createIcons();
    }
  });

  lucide.createIcons();
  if (typeof window.initMidnightNetwork === 'function') {
    window.initMidnightNetwork();
  }
}

function initLivingNetwork() {
  const canvas = document.getElementById('living-network-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rafId = null;
  let width = 0;
  let height = 0;

  const nodes = [
    { rx: 0.12, ry: 0.22 },
    { rx: 0.22, ry: 0.72 },
    { rx: 0.85, ry: 0.25 },
    { rx: 0.88, ry: 0.76 },
    { rx: 0.50, ry: 0.12 },
    { rx: 0.50, ry: 0.88 }
  ];

  const links = [
    [0, 4], [4, 2], [0, 1], [1, 5], [5, 3], [2, 3], [0, 2], [1, 3]
  ];

  const particles = links.map((link, i) => ({
    link,
    t: (i * 0.17) % 1,
    speed: 0.0008 + (i % 3) * 0.00025
  }));

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function quadPoint(p0, cp, p1, t) {
    const inv = 1 - t;
    return {
      x: inv * inv * p0.x + 2 * inv * t * cp.x + t * t * p1.x,
      y: inv * inv * p0.y + 2 * inv * t * cp.y + t * t * p1.y
    };
  }

  function draw(now) {
    if (!document.getElementById('living-network-canvas')) {
      if (rafId) cancelAnimationFrame(rafId);
      return;
    }

    ctx.clearRect(0, 0, width, height);
    const isLight = document.body.classList.contains('light');
    const lineAlpha = isLight ? 0.09 : 0.12;
    const nodeAlpha = isLight ? 0.22 : 0.30;
    const particleAlpha = isLight ? 0.45 : 0.65;

    // Subtle 14s ambient blue radial wave
    const wave = 0.5 + 0.5 * Math.sin((now || 0) / 2200);
    const grad = ctx.createRadialGradient(width * 0.5, height * 0.45, 20, width * 0.5, height * 0.45, Math.max(width, height) * 0.55);
    grad.addColorStop(0, `rgba(59, 130, 246, ${(isLight ? 0.03 : 0.05) + wave * 0.02})`);
    grad.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const pts = nodes.map(n => ({ x: n.rx * width, y: n.ry * height }));

    // Delicate curved connections
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(59, 130, 246, ${lineAlpha})`;
    links.forEach(([a, b], idx) => {
      const p0 = pts[a];
      const p1 = pts[b];
      const cp = {
        x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
        y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
      };
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(cp.x, cp.y, p1.x, p1.y);
      ctx.stroke();
    });

    // Subtle device nodes
    pts.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(59, 130, 246, ${nodeAlpha})`;
      ctx.fill();
    });

    // Slow-moving data particles along curves
    if (!reducedMotion) {
      particles.forEach((pt, idx) => {
        pt.t = (pt.t + pt.speed) % 1;
        const p0 = pts[pt.link[0]];
        const p1 = pts[pt.link[1]];
        const cp = {
          x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
          y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
        };
        const pos = quadPoint(p0, cp, p1, pt.t);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(96, 165, 250, ${particleAlpha})`;
        ctx.fill();
      });
      rafId = requestAnimationFrame(draw);
    }
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  draw(0);
}

// 11c. Voice Dictation & AI Summarizer Page (Pastely v1.2.0)
function renderVoicePage() {
  appContainer.innerHTML = `
    <div class="max-w-4xl w-full mx-auto animate-fade-in flex flex-col gap-6">
      <!-- Header & Navigation Tabs -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-brand-500/10 text-brand-400 border border-brand-500/20 mb-2">
            <i data-lucide="mic" class="w-3.5 h-3.5"></i> Pastely Voice v1.2.0
          </div>
          <h1 class="text-2xl md:text-3xl font-extrabold text-primary tracking-tight">Voice Dictation & AI Summarizer</h1>
          <p class="text-xs sm:text-sm text-secondary mt-1">
            Speak into your mic. Choose exact word-for-word transcript or AI to-the-point clean summary.
          </p>
        </div>

        <div class="flex items-center gap-1.5 p-1 bg-surface-100 border border-surface rounded-xl self-start sm:self-auto">
          <a href="#/create" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-secondary hover:text-primary transition-colors">
            <i data-lucide="edit-3" class="w-3.5 h-3.5"></i> Manual Text
          </a>
          <a href="#/ocr" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-secondary hover:text-primary transition-colors">
            <i data-lucide="scan-text" class="w-3.5 h-3.5"></i> OCR Scan
          </a>
          <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-brand-500 text-white shadow-sm">
            <i data-lucide="mic" class="w-3.5 h-3.5"></i> Voice
          </span>
          <a href="#/join" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-secondary hover:text-primary transition-colors">
            <i data-lucide="download" class="w-3.5 h-3.5"></i> Receive
          </a>
        </div>
      </div>

      <!-- Error / Alert Banner -->
      <div id="voice-error" class="hidden p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-start gap-3">
        <i data-lucide="alert-circle" class="w-5 h-5 flex-shrink-0 mt-0.5"></i>
        <div class="flex-1" id="voice-error-text"></div>
        <button id="voice-error-close" type="button" class="text-red-400/80 hover:text-red-300 p-0.5">
          <i data-lucide="x" class="w-4 h-4"></i>
        </button>
      </div>

      <!-- Main Dictation Card -->
      <div class="glass-card noise-overlay rounded-2xl p-6 sm:p-8 flex flex-col gap-6">

        <!-- Mode Selection Options -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-surface-100 border border-surface">
          <div>
            <span class="text-xs font-bold text-primary flex items-center gap-1.5">
              <i data-lucide="sliders" class="w-4 h-4 text-brand-400"></i> Mode Selection
            </span>
            <p class="text-[11px] text-muted mt-0.5">Choose how your speech should be generated:</p>
          </div>

          <div class="flex items-center gap-2">
            <button id="mode-verbatim-btn" type="button" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-brand-500 text-white shadow-sm transition-all">
              <i data-lucide="align-left" class="w-3.5 h-3.5"></i> Simple (Verbatim)
            </button>
            <button id="mode-summarize-btn" type="button" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-surface-200 text-secondary hover:text-primary transition-all">
              <i data-lucide="sparkles" class="w-3.5 h-3.5 text-amber-400"></i> AI Summarize (To-the-Point)
            </button>
          </div>
        </div>

        <!-- Recording Interactive Center -->
        <div class="flex flex-col items-center justify-center p-8 rounded-2xl bg-surface-100/60 border border-surface text-center gap-4">
          <div id="mic-container" class="relative">
            <button id="mic-toggle-btn" type="button" class="flex h-20 w-20 items-center justify-center rounded-full bg-brand-500 hover:bg-brand-600 text-white shadow-glow transition-all hover:scale-105 active:scale-95 focus-ring">
              <i data-lucide="mic" class="w-8 h-8" id="mic-icon"></i>
            </button>
          </div>

          <!-- Animated Waveform when recording -->
          <div id="voice-wave-container" class="hidden flex items-center justify-center gap-1 h-8 mt-2">
            <div class="audio-wave-bar"></div>
            <div class="audio-wave-bar"></div>
            <div class="audio-wave-bar"></div>
            <div class="audio-wave-bar"></div>
            <div class="audio-wave-bar"></div>
            <div class="audio-wave-bar"></div>
            <div class="audio-wave-bar"></div>
          </div>

          <div class="flex flex-col items-center gap-1">
            <h3 id="mic-status-heading" class="text-base font-bold text-primary">Click Microphone to Speak</h3>
            <p id="mic-status-sub" class="text-xs text-secondary max-w-sm">
              Tap the button and speak freely. Your words stream live into the editor below.
            </p>
          </div>
        </div>

        <!-- AI Processing Feedback -->
        <div id="voice-ai-progress" class="hidden p-4 rounded-xl bg-brand-500/10 border border-brand-500/20 text-brand-400 text-xs flex items-center gap-3">
          <i data-lucide="loader-2" class="w-4 h-4 animate-spin flex-shrink-0"></i>
          <span id="voice-ai-status-text">Cloudflare AI is distilling your speech into a crisp, to-the-point summary...</span>
        </div>

        <!-- Result Editor Container -->
        <div id="voice-result-box" class="flex flex-col gap-4 border-t border-surface pt-5">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h3 class="text-sm font-bold text-primary flex items-center gap-2">
                <i data-lucide="file-text" class="w-4 h-4 text-brand-400"></i> Dictated Content
              </h3>
              <p class="text-[11px] text-secondary mt-0.5" id="voice-result-desc">Exact word-for-word transcript</p>
            </div>
            <div class="flex items-center gap-3">
              <span id="voice-char-counter" class="text-[11px] font-mono text-muted">0 / 100,000</span>
            </div>
          </div>

          <div class="relative">
            <textarea id="voice-text-area" rows="8" placeholder="Spoken words will appear here in real time as you speak..." class="input-base font-mono text-xs sm:text-sm leading-relaxed min-h-[180px]" maxlength="100000"></textarea>
          </div>

          <!-- Action Toolbar -->
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-2">
              <button id="voice-copy-btn" type="button" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-surface-200 hover:bg-surface-300 text-primary border border-surface transition-all focus-ring">
                <i data-lucide="copy" class="w-3.5 h-3.5" id="voice-copy-icon"></i>
                <span id="voice-copy-text">Copy Text</span>
              </button>
              <button id="voice-clear-btn" type="button" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-surface-200 hover:bg-surface-300 text-secondary hover:text-primary border border-surface transition-all">
                <i data-lucide="eraser" class="w-3.5 h-3.5"></i> Clear
              </button>
              <button id="voice-summarize-now-btn" type="button" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/20 transition-all">
                <i data-lucide="sparkles" class="w-3.5 h-3.5"></i> Summarize with AI
              </button>
            </div>

            <button id="voice-reveal-share-btn" type="button" class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-brand-500 hover:bg-brand-600 text-white shadow-glow transition-all hover:scale-[1.02] focus-ring">
              <i data-lucide="share-2" class="w-4 h-4"></i> Generate Share Code
            </button>
          </div>

          <!-- Pastely Share Drawer -->
          <div id="voice-share-panel" class="hidden mt-4 p-5 rounded-2xl bg-surface-100/90 border border-brand-500/20 flex flex-col gap-5">
            <div class="flex items-center justify-between">
              <div>
                <h4 class="text-xs font-bold uppercase tracking-wider text-primary">Configure Share Options</h4>
                <p class="text-[11px] text-secondary mt-0.5">Your dictated text will be generated into a standard Pastely paste.</p>
              </div>
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-brand-500/10 text-brand-400">
                <i data-lucide="lock" class="w-3 h-3"></i> Encrypted
              </span>
            </div>

            <div class="flex flex-col gap-1.5">
              <label class="text-[11px] font-semibold text-secondary uppercase tracking-wider">Paste Title (Optional)</label>
              <input type="text" id="voice-paste-title" placeholder="e.g. Voice Memo, Meeting Summary..." class="input-base" />
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="flex flex-col gap-1.5">
                <label class="text-[11px] font-semibold text-secondary uppercase tracking-wider flex items-center gap-1.5">
                  <i data-lucide="clock" class="w-3.5 h-3.5"></i> Expiration
                </label>
                <select id="voice-paste-expiry" class="input-base cursor-pointer">
                  <option value="10m">10 Minutes</option>
                  <option value="1h">1 Hour</option>
                  <option value="24h" selected>24 Hours</option>
                  <option value="7d">7 Days</option>
                  <option value="never">Never (Keep Forever)</option>
                </select>
              </div>

              <div class="flex flex-col gap-1.5">
                <label class="text-[11px] font-semibold text-secondary uppercase tracking-wider flex items-center gap-1.5">
                  <i data-lucide="eye" class="w-3.5 h-3.5"></i> Burn After Read / Views
                </label>
                <select id="voice-paste-views" class="input-base cursor-pointer">
                  <option value="null" selected>Unlimited (Until Expiry)</option>
                  <option value="1">1 View (Burn after reading)</option>
                  <option value="5">5 Views</option>
                  <option value="10">10 Views</option>
                </select>
              </div>
            </div>

            <div class="flex flex-col gap-1.5">
              <label class="text-[11px] font-semibold text-secondary uppercase tracking-wider flex items-center justify-between">
                <span>Custom Code (Optional)</span>
                <span class="text-[10px] text-muted">4-8 safe chars</span>
              </label>
              <input type="text" id="voice-paste-custom-code" placeholder="e.g. VOICE26" maxlength="8" class="input-base uppercase font-mono" />
            </div>

            <div class="flex flex-col gap-3 p-3 bg-surface-200/40 rounded-xl border border-surface">
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold text-primary flex items-center gap-1.5">
                  <i data-lucide="key" class="w-3.5 h-3.5 text-brand-400"></i> Password Protect
                </span>
                <label class="relative inline-flex items-center cursor-pointer select-none">
                  <input type="checkbox" id="voice-paste-enc-toggle" class="sr-only peer">
                  <div class="w-10 h-5 bg-surface-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-brand-500"></div>
                </label>
              </div>
              <div id="voice-password-field" class="hidden">
                <input type="password" id="voice-paste-password" placeholder="Enter encryption password..." class="input-base" />
              </div>
            </div>

            <button id="voice-submit-paste-btn" type="button" class="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl text-sm font-bold bg-brand-500 hover:bg-brand-600 text-white shadow-glow transition-all hover:scale-[1.01] active:scale-[0.99] focus-ring">
              <i data-lucide="check-circle" class="w-4 h-4"></i> Create Pastely Share Code
            </button>
          </div>

        </div>

      </div>

    </div>
  `;

  // DOM Elements
  const micToggleBtn = document.getElementById('mic-toggle-btn');
  const micIcon = document.getElementById('mic-icon');
  const micContainer = document.getElementById('mic-container');
  const waveContainer = document.getElementById('voice-wave-container');
  const micHeading = document.getElementById('mic-status-heading');
  const micSub = document.getElementById('mic-status-sub');
  const modeVerbatimBtn = document.getElementById('mode-verbatim-btn');
  const modeSummarizeBtn = document.getElementById('mode-summarize-btn');
  const resultDesc = document.getElementById('voice-result-desc');
  const textArea = document.getElementById('voice-text-area');
  const charCounter = document.getElementById('voice-char-counter');
  const copyBtn = document.getElementById('voice-copy-btn');
  const copyText = document.getElementById('voice-copy-text');
  const clearBtn = document.getElementById('voice-clear-btn');
  const summarizeNowBtn = document.getElementById('voice-summarize-now-btn');
  const revealShareBtn = document.getElementById('voice-reveal-share-btn');
  const sharePanel = document.getElementById('voice-share-panel');
  const encToggle = document.getElementById('voice-paste-enc-toggle');
  const passwordField = document.getElementById('voice-password-field');
  const submitPasteBtn = document.getElementById('voice-submit-paste-btn');
  const aiProgress = document.getElementById('voice-ai-progress');
  const aiStatusText = document.getElementById('voice-ai-status-text');
  const errorDiv = document.getElementById('voice-error');
  const errorText = document.getElementById('voice-error-text');
  const errorClose = document.getElementById('voice-error-close');

  let currentMode = 'verbatim'; // 'verbatim' | 'summarize'
  let rawTranscript = '';
  let summarizedText = '';
  let isRecording = false;
  let recognition = null;

  function showError(msg) {
    errorText.innerText = msg;
    errorDiv.classList.remove('hidden');
    errorDiv.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function hideError() {
    errorDiv.classList.add('hidden');
  }

  if (errorClose) {
    errorClose.addEventListener('click', hideError);
  }

  // Mode Selection Handlers
  function setMode(mode) {
    currentMode = mode;
    if (mode === 'verbatim') {
      modeVerbatimBtn.className = 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-brand-500 text-white shadow-sm transition-all';
      modeSummarizeBtn.className = 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-surface-200 text-secondary hover:text-primary transition-all';
      resultDesc.innerText = 'Exact word-for-word transcript';
      if (rawTranscript) {
        textArea.value = rawTranscript;
        charCounter.innerText = `${rawTranscript.length.toLocaleString()} / 100,000`;
      }
    } else {
      modeSummarizeBtn.className = 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-brand-500 text-white shadow-sm transition-all';
      modeVerbatimBtn.className = 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-surface-200 text-secondary hover:text-primary transition-all';
      resultDesc.innerText = 'AI distilled, to-the-point clean summary';
      if (summarizedText) {
        textArea.value = summarizedText;
        charCounter.innerText = `${summarizedText.length.toLocaleString()} / 100,000`;
      } else if (rawTranscript) {
        triggerAISummarize();
      }
    }
    lucide.createIcons();
  }

  modeVerbatimBtn.addEventListener('click', () => setMode('verbatim'));
  modeSummarizeBtn.addEventListener('click', () => setMode('summarize'));

  // Trigger AI Summarize via Cloudflare Workers AI
  async function triggerAISummarize() {
    const textToSummarize = rawTranscript || textArea.value.trim();
    if (!textToSummarize) {
      showError('No spoken text to summarize. Speak first or enter text.');
      return;
    }

    aiProgress.classList.remove('hidden');
    aiStatusText.innerText = 'Cloudflare AI is distilling your speech into a crisp, to-the-point summary...';
    summarizeNowBtn.disabled = true;

    try {
      const res = await fetch(`${API_BASE}/api/ai/summarize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: textToSummarize, mode: 'summarize' })
      });

      if (res.ok) {
        const data = await res.json();
        if (data && data.text) {
          summarizedText = data.text;
          textArea.value = summarizedText;
          charCounter.innerText = `${summarizedText.length.toLocaleString()} / 100,000`;
          setMode('summarize');
        }
      } else {
        throw new Error('AI summary service reached capacity or is busy. Keeping verbatim text.');
      }
    } catch (err) {
      console.warn('[AI Summarize error]:', err);
      // Fallback: simple client-side clean formatting
      const lines = textToSummarize.split('. ').map(s => s.trim()).filter(Boolean);
      const fallbackClean = lines.map(line => `â€¢ ${line.charAt(0).toUpperCase() + line.slice(1)}`).join('\n');
      summarizedText = fallbackClean;
      textArea.value = summarizedText;
      charCounter.innerText = `${summarizedText.length.toLocaleString()} / 100,000`;
    } finally {
      aiProgress.classList.add('hidden');
      summarizeNowBtn.disabled = false;
    }
  }

  summarizeNowBtn.addEventListener('click', triggerAISummarize);

  // Initialize Speech Recognition
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (SpeechRec) {
    recognition = new SpeechRec();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onresult = (event) => {
      let finalTranscript = '';
      let interimTranscript = '';

      for (let i = 0; i < event.results.length; i++) {
        const transcriptPart = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcriptPart + ' ';
        } else {
          interimTranscript += transcriptPart;
        }
      }

      rawTranscript = (finalTranscript + interimTranscript).trim();
      if (currentMode === 'verbatim') {
        textArea.value = rawTranscript;
        charCounter.innerText = `${rawTranscript.length.toLocaleString()} / 100,000`;
      }
    };

    recognition.onerror = (event) => {
      console.warn('[Speech Recognition error]:', event.error);
      if (event.error === 'not-allowed') {
        showError('Microphone permission was denied. Please allow microphone access in your browser settings.');
      }
      stopRecordingUI();
    };

    recognition.onend = () => {
      if (isRecording) {
        // Auto-restart if user hasn't explicitly stopped
        try { recognition.start(); } catch (e) { stopRecordingUI(); }
      } else {
        stopRecordingUI();
      }
    };
  }

  function startRecordingUI() {
    isRecording = true;
    micToggleBtn.classList.remove('bg-brand-500', 'hover:bg-brand-600');
    micToggleBtn.classList.add('bg-red-500', 'hover:bg-red-600', 'mic-recording-pulse');
    micIcon.setAttribute('data-lucide', 'square');
    waveContainer.classList.remove('hidden');
    micHeading.innerText = 'Listening... Speak Freely';
    micSub.innerText = 'Click the red button when finished.';
    lucide.createIcons();
  }

  function stopRecordingUI() {
    isRecording = false;
    micToggleBtn.classList.remove('bg-red-500', 'hover:bg-red-600', 'mic-recording-pulse');
    micToggleBtn.classList.add('bg-brand-500', 'hover:bg-brand-600');
    micIcon.setAttribute('data-lucide', 'mic');
    waveContainer.classList.add('hidden');
    micHeading.innerText = 'Click Microphone to Speak';
    micSub.innerText = 'Tap the button and speak freely. Your words stream live into the editor below.';
    lucide.createIcons();

    // If summarize mode is active and we have transcript, run AI summarization
    if (currentMode === 'summarize' && rawTranscript) {
      triggerAISummarize();
    }
  }

  micToggleBtn.addEventListener('click', () => {
    hideError();
    if (!SpeechRec) {
      showError('Speech recognition is not supported in this browser. Please use Chrome, Edge, Safari, or an Android/iOS browser.');
      return;
    }

    if (!isRecording) {
      try {
        recognition.start();
        startRecordingUI();
      } catch (err) {
        showError('Could not start microphone: ' + err.message);
      }
    } else {
      isRecording = false;
      try { recognition.stop(); } catch (e) {}
      stopRecordingUI();
    }
  });

  // Character counter listener
  textArea.addEventListener('input', () => {
    const len = textArea.value.length;
    charCounter.innerText = `${len.toLocaleString()} / 100,000`;
  });

  // Copy Button
  copyBtn.addEventListener('click', async () => {
    const textToCopy = textArea.value;
    if (!textToCopy) return;

    const ok = await copyToClipboard(textToCopy);
    if (ok) {
      copyText.innerText = 'Copied!';
      copyBtn.classList.add('text-emerald-400', 'border-emerald-500/30');
      setTimeout(() => {
        copyText.innerText = 'Copy Text';
        copyBtn.classList.remove('text-emerald-400', 'border-emerald-500/30');
      }, 2000);
    }
  });

  // Clear Button
  clearBtn.addEventListener('click', () => {
    rawTranscript = '';
    summarizedText = '';
    textArea.value = '';
    charCounter.innerText = '0 / 100,000';
    sharePanel.classList.add('hidden');
  });

  // Reveal Share Panel
  revealShareBtn.addEventListener('click', () => {
    const val = textArea.value.trim();
    if (!val) {
      showError('Please record or enter text before generating a share code.');
      return;
    }
    sharePanel.classList.toggle('hidden');
    if (!sharePanel.classList.contains('hidden')) {
      sharePanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    lucide.createIcons();
  });

  // Password toggle
  encToggle.addEventListener('change', () => {
    if (encToggle.checked) {
      passwordField.classList.remove('hidden');
      document.getElementById('voice-paste-password').focus();
    } else {
      passwordField.classList.add('hidden');
    }
  });

  // Submit Paste Creation
  submitPasteBtn.addEventListener('click', async () => {
    hideError();
    const content = textArea.value.trim();
    if (!content) {
      showError('Content cannot be empty.');
      return;
    }

    const byteSize = new TextEncoder().encode(content).length;
    if (byteSize > 102400) {
      showError(`Content size exceeds maximum limit of 100 KB (${(byteSize / 1024).toFixed(1)} KB).`);
      return;
    }

    submitPasteBtn.disabled = true;
    submitPasteBtn.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i> Encrypting & Uploading...`;
    lucide.createIcons();

    try {
      const title = document.getElementById('voice-paste-title').value.trim();
      const expiresIn = document.getElementById('voice-paste-expiry').value;
      const maxViewsSelect = document.getElementById('voice-paste-views').value;
      const maxViews = maxViewsSelect === 'null' ? null : parseInt(maxViewsSelect, 10);
      const customCode = document.getElementById('voice-paste-custom-code').value.toUpperCase().trim();
      const isEncrypted = encToggle.checked;

      if (customCode) {
        const valRes = validateCustomCode(customCode);
        if (!valRes.isValid) {
          throw new Error(valRes.error);
        }
      }

      let ciphertext = content;
      let iv = 'plain';

      if (isEncrypted) {
        const password = document.getElementById('voice-paste-password').value;
        if (!password) {
          throw new Error('Please enter an encryption password.');
        }
        const salt = window.crypto.getRandomValues(new Uint8Array(16));
        const cryptoKey = await deriveKeyFromPassword(password, salt);
        const encrypted = await encryptData(content, cryptoKey);
        ciphertext = encrypted.ciphertext;
        iv = bufferToBase64Url(salt.buffer) + '$' + encrypted.iv;
      }

      const requestBody = {
        title: title || undefined,
        encryptedPayload: ciphertext,
        iv: iv,
        contentType: 'text/plain',
        size: byteSize,
        expiresIn: expiresIn,
        maxViews: maxViews,
        code: customCode || undefined,
        codeLength: customCode ? undefined : Number(document.querySelector('#code-length-selector .studio-tab.active')?.dataset.length || 4)
      };

      const res = await fetch(`${API_BASE}/api/paste`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody)
      });

      if (!res.ok) {
        const errorResponse = await res.json().catch(() => ({}));
        throw new Error(errorResponse.message || 'Failed to create share code.');
      }

      const response = await res.json();
      const shareUrl = `${window.location.origin}/index.html#/view/${response.code}`;

      addHistoryEntry({
        code: response.code,
        title: title || null,
        expiresAt: response.expiresAt,
        deleteToken: response.deleteToken,
        shareUrl
      });

      window.location.hash = `#/created/${response.code}`;
    } catch (err) {
      showError(err.message || 'Failed to create paste. Please try again.');
      submitPasteBtn.disabled = false;
      submitPasteBtn.innerHTML = `<i data-lucide="check-circle" class="w-4 h-4"></i> Create Pastely Share Code`;
      lucide.createIcons();
    }
  });

  lucide.createIcons();
  if (typeof window.initMidnightNetwork === 'function') {
    window.initMidnightNetwork();
  }
}

function initLivingNetwork() {
  const canvas = document.getElementById('living-network-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rafId = null;
  let width = 0;
  let height = 0;

  const nodes = [
    { rx: 0.12, ry: 0.22 },
    { rx: 0.22, ry: 0.72 },
    { rx: 0.85, ry: 0.25 },
    { rx: 0.88, ry: 0.76 },
    { rx: 0.50, ry: 0.12 },
    { rx: 0.50, ry: 0.88 }
  ];

  const links = [
    [0, 4], [4, 2], [0, 1], [1, 5], [5, 3], [2, 3], [0, 2], [1, 3]
  ];

  const particles = links.map((link, i) => ({
    link,
    t: (i * 0.17) % 1,
    speed: 0.0008 + (i % 3) * 0.00025
  }));

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function quadPoint(p0, cp, p1, t) {
    const inv = 1 - t;
    return {
      x: inv * inv * p0.x + 2 * inv * t * cp.x + t * t * p1.x,
      y: inv * inv * p0.y + 2 * inv * t * cp.y + t * t * p1.y
    };
  }

  function draw(now) {
    if (!document.getElementById('living-network-canvas')) {
      if (rafId) cancelAnimationFrame(rafId);
      return;
    }

    ctx.clearRect(0, 0, width, height);
    const isLight = document.body.classList.contains('light');
    const lineAlpha = isLight ? 0.09 : 0.12;
    const nodeAlpha = isLight ? 0.22 : 0.30;
    const particleAlpha = isLight ? 0.45 : 0.65;

    // Subtle 14s ambient blue radial wave
    const wave = 0.5 + 0.5 * Math.sin((now || 0) / 2200);
    const grad = ctx.createRadialGradient(width * 0.5, height * 0.45, 20, width * 0.5, height * 0.45, Math.max(width, height) * 0.55);
    grad.addColorStop(0, `rgba(59, 130, 246, ${(isLight ? 0.03 : 0.05) + wave * 0.02})`);
    grad.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const pts = nodes.map(n => ({ x: n.rx * width, y: n.ry * height }));

    // Delicate curved connections
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(59, 130, 246, ${lineAlpha})`;
    links.forEach(([a, b], idx) => {
      const p0 = pts[a];
      const p1 = pts[b];
      const cp = {
        x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
        y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
      };
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(cp.x, cp.y, p1.x, p1.y);
      ctx.stroke();
    });

    // Subtle device nodes
    pts.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(59, 130, 246, ${nodeAlpha})`;
      ctx.fill();
    });

    // Slow-moving data particles along curves
    if (!reducedMotion) {
      particles.forEach((pt, idx) => {
        pt.t = (pt.t + pt.speed) % 1;
        const p0 = pts[pt.link[0]];
        const p1 = pts[pt.link[1]];
        const cp = {
          x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
          y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
        };
        const pos = quadPoint(p0, cp, p1, pt.t);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(96, 165, 250, ${particleAlpha})`;
        ctx.fill();
      });
      rafId = requestAnimationFrame(draw);
    }
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  draw(0);
}

// 12. Success Page
function renderSuccessPage(code) {
  const animatedChars = String(code).split('').map((ch, idx) =>
    `<span class="code-char-reveal" style="animation-delay: ${idx * 30}ms">${ch}</span>`
  ).join('');

  appContainer.innerHTML = `
    <div class="max-w-2xl w-full mx-auto animate-fade-in flex flex-col gap-6 items-center text-center">
      <div class="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--brand-tint)] border border-[var(--brand-primary)] text-brand">
        <i data-lucide="check" class="w-7 h-7 stroke-[2.5px]"></i>
      </div>

      <div>
        <h1 class="text-2xl md:text-3xl font-bold text-primary tracking-tight">Paste Created</h1>
        <p class="text-sm text-secondary mt-1.5 max-w-md">
          Retrieve it from any device using the <span class="font-mono text-primary">${code.length}-character</span> code below, or share the direct link.
        </p>
      </div>

      <div class="w-full">
        <div id="success-code-container" class="terminal-surface flex flex-col items-center p-6 sm:p-8 gap-5 border-[var(--brand-primary)] select-all">
          <span class="code-chip leading-none">${animatedChars}</span>

          <div class="flex flex-wrap items-center justify-center gap-2.5 w-full">
            <button id="copy-code-btn" class="btn-secondary text-xs">
              <i data-lucide="copy" class="w-4 h-4" id="copy-code-icon"></i> <span id="copy-code-text">Copy Code</span>
            </button>
            <button id="copy-link-btn" class="btn-secondary text-xs">
              <i data-lucide="link" class="w-4 h-4" id="copy-link-icon"></i> <span id="copy-link-text">Copy Share Link</span>
            </button>
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full">
        <button id="show-qr-btn" class="btn-secondary w-full">
          <i data-lucide="qr-code" class="w-4 h-4"></i> Show QR Code
        </button>
        <a href="" id="open-link-anchor" target="_blank" class="btn-secondary w-full">
          <i data-lucide="external-link" class="w-4 h-4"></i> Open Link
        </a>
        <a href="#/create" class="btn-primary w-full">
          <i data-lucide="refresh-cw" class="w-4 h-4"></i> Create Another
        </a>
      </div>
    </div>
  `;

  // Key fragment parsing
  const hash = window.location.hash;
  const kIndex = hash.indexOf('k=');
  const key = kIndex !== -1 ? hash.substring(kIndex + 2) : '';
  const shareUrl = key
    ? `${window.location.origin}/index.html#/view/${code}#k=${key}`
    : `${window.location.origin}/index.html#/view/${code}`;

  // Copy code handler
  document.getElementById('copy-code-btn').addEventListener('click', async () => {
    await copyToClipboard(code);
    const container = document.getElementById('success-code-container');
    if (container) {
      container.classList.add('springy-bounce');
      setTimeout(() => container.classList.remove('springy-bounce'), 400);
    }
    document.getElementById('copy-code-text').innerText = 'âœ“ Copied to clipboard';
    document.getElementById('copy-code-icon').setAttribute('data-lucide', 'check');
    lucide.createIcons();
    setTimeout(() => {
      document.getElementById('copy-code-text').innerText = 'Copy Code';
      document.getElementById('copy-code-icon').setAttribute('data-lucide', 'copy');
      lucide.createIcons();
    }, 1000);
  });

  // Copy share URL handler
  document.getElementById('copy-link-btn').addEventListener('click', async () => {
    await copyToClipboard(shareUrl);
    const container = document.getElementById('success-code-container');
    if (container) {
      container.classList.add('springy-bounce');
      setTimeout(() => container.classList.remove('springy-bounce'), 400);
    }
    document.getElementById('copy-link-text').innerText = 'âœ“ Copied to clipboard';
    document.getElementById('copy-link-icon').setAttribute('data-lucide', 'check');
    lucide.createIcons();
    setTimeout(() => {
      document.getElementById('copy-link-text').innerText = 'Copy Share Link';
      document.getElementById('copy-link-icon').setAttribute('data-lucide', 'link');
      lucide.createIcons();
    }, 1000);
  });

  // Open direct link
  document.getElementById('open-link-anchor').setAttribute('href', shareUrl);

  // QR Code generator
  document.getElementById('show-qr-btn').addEventListener('click', () => {
    const qrBox = document.getElementById('qr-code-box');
    qrBox.innerHTML = '';
    
    // qrcode-generator logic
    const qr = qrcode(0, 'M');
    qr.addData(shareUrl);
    qr.make();
    qrBox.innerHTML = qr.createImgTag(5, 10);
    
    document.getElementById('qr-modal').classList.remove('hidden');
  });

  // Open Support Popup - show at most once per browser session
  const supportPopupShown = sessionStorage.getItem('pastely_support_popup_shown');
  if (!supportPopupShown) {
    const popup = document.getElementById('support-popup');
    if (popup) {
      const randomCloseText = DISMISS_BUTTON_TEXTS[Math.floor(Math.random() * DISMISS_BUTTON_TEXTS.length)];
      const closeBtn = document.getElementById('close-support-popup-btn');
      if (closeBtn) closeBtn.innerText = randomCloseText;
      popup.classList.remove('hidden');
      sessionStorage.setItem('pastely_support_popup_shown', 'true');
    }
  }

  lucide.createIcons();
  if (typeof window.initMidnightNetwork === 'function') {
    window.initMidnightNetwork();
  }
}

function initLivingNetwork() {
  const canvas = document.getElementById('living-network-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rafId = null;
  let width = 0;
  let height = 0;

  const nodes = [
    { rx: 0.12, ry: 0.22 },
    { rx: 0.22, ry: 0.72 },
    { rx: 0.85, ry: 0.25 },
    { rx: 0.88, ry: 0.76 },
    { rx: 0.50, ry: 0.12 },
    { rx: 0.50, ry: 0.88 }
  ];

  const links = [
    [0, 4], [4, 2], [0, 1], [1, 5], [5, 3], [2, 3], [0, 2], [1, 3]
  ];

  const particles = links.map((link, i) => ({
    link,
    t: (i * 0.17) % 1,
    speed: 0.0008 + (i % 3) * 0.00025
  }));

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function quadPoint(p0, cp, p1, t) {
    const inv = 1 - t;
    return {
      x: inv * inv * p0.x + 2 * inv * t * cp.x + t * t * p1.x,
      y: inv * inv * p0.y + 2 * inv * t * cp.y + t * t * p1.y
    };
  }

  function draw(now) {
    if (!document.getElementById('living-network-canvas')) {
      if (rafId) cancelAnimationFrame(rafId);
      return;
    }

    ctx.clearRect(0, 0, width, height);
    const isLight = document.body.classList.contains('light');
    const lineAlpha = isLight ? 0.09 : 0.12;
    const nodeAlpha = isLight ? 0.22 : 0.30;
    const particleAlpha = isLight ? 0.45 : 0.65;

    // Subtle 14s ambient blue radial wave
    const wave = 0.5 + 0.5 * Math.sin((now || 0) / 2200);
    const grad = ctx.createRadialGradient(width * 0.5, height * 0.45, 20, width * 0.5, height * 0.45, Math.max(width, height) * 0.55);
    grad.addColorStop(0, `rgba(59, 130, 246, ${(isLight ? 0.03 : 0.05) + wave * 0.02})`);
    grad.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const pts = nodes.map(n => ({ x: n.rx * width, y: n.ry * height }));

    // Delicate curved connections
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(59, 130, 246, ${lineAlpha})`;
    links.forEach(([a, b], idx) => {
      const p0 = pts[a];
      const p1 = pts[b];
      const cp = {
        x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
        y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
      };
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(cp.x, cp.y, p1.x, p1.y);
      ctx.stroke();
    });

    // Subtle device nodes
    pts.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(59, 130, 246, ${nodeAlpha})`;
      ctx.fill();
    });

    // Slow-moving data particles along curves
    if (!reducedMotion) {
      particles.forEach((pt, idx) => {
        pt.t = (pt.t + pt.speed) % 1;
        const p0 = pts[pt.link[0]];
        const p1 = pts[pt.link[1]];
        const cp = {
          x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
          y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
        };
        const pos = quadPoint(p0, cp, p1, pt.t);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(96, 165, 250, ${particleAlpha})`;
        ctx.fill();
      });
      rafId = requestAnimationFrame(draw);
    }
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  draw(0);
}

// 13. Join/Retrieve Page
function renderJoinPage() {
  appContainer.innerHTML = `
    <div class="max-w-md w-full mx-auto animate-fade-in flex flex-col gap-6 py-4">
      <div class="text-center">
        <h1 class="text-2xl md:text-3xl font-bold text-primary tracking-tight">Retrieve Paste</h1>
        <p class="text-sm text-secondary mt-1.5">Enter a 4–8 character code or paste a Pastely link.</p>
      </div>

      <div id="join-error" class="hidden p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-[var(--status-danger)] text-sm flex items-start gap-2.5">
        <i data-lucide="alert-circle" class="w-4 h-4 flex-shrink-0 mt-0.5"></i>
        <div id="join-error-text"></div>
      </div>

      <form id="join-form" class="flex flex-col gap-6">
        <div class="flex flex-col items-center gap-2">
          <input
            type="text"
            id="join-input"
            maxlength="120"
            autocomplete="off"
            spellcheck="false"
            aria-label="Share code or Pastely URL"
            placeholder="CODE"
            class="w-full bg-transparent border-0 border-b-2 border-default focus:border-[var(--brand-primary)] outline-none text-center font-mono text-3xl sm:text-4xl font-bold tracking-[0.22em] uppercase text-primary placeholder:text-muted/40 py-3 transition-colors"
            autofocus
            required
          />
          <span class="text-xs text-muted text-center">
            Accepts 4–8 character codes or full Pastely URLs
          </span>
        </div>

        <button type="submit" id="join-submit-btn" class="btn-primary w-full">
          Open Paste <i data-lucide="arrow-right" class="w-4 h-4"></i>
        </button>
      </form>
    </div>
  `;

  const form = document.getElementById('join-form');
  const input = document.getElementById('join-input');
  const errorDiv = document.getElementById('join-error');
  const errorText = document.getElementById('join-error-text');

  function showJoinError(msg) {
    errorText.innerText = msg;
    errorDiv.classList.remove('hidden');
    input.classList.remove('animate-shake');
    void input.offsetWidth;
    input.classList.add('animate-shake');
  }

  input.addEventListener('input', () => {
    const raw = input.value;
    if (!raw.includes('/view/') && !raw.includes('http')) {
      input.value = raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 8);
    }
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    errorDiv.classList.add('hidden');

    const value = input.value.trim();
    if (!value) {
      showJoinError('Please enter a 4–8 character share code.');
      return;
    }

    if (value.includes('/view/')) {
      const parts = value.split('/view/');
      if (parts[1]) {
        window.location.hash = `#/view/${parts[1]}`;
        return;
      }
    }

    const normalized = value.toUpperCase();
    const validation = validateCustomCode(normalized);
    if (!validation.isValid) {
      showJoinError(validation.error);
      return;
    }

    window.location.hash = `#/view/${normalized}`;
  });

  lucide.createIcons();
  if (typeof window.initMidnightNetwork === 'function') {
    window.initMidnightNetwork();
  }
}

function initLivingNetwork() {
  const canvas = document.getElementById('living-network-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rafId = null;
  let width = 0;
  let height = 0;

  const nodes = [
    { rx: 0.12, ry: 0.22 },
    { rx: 0.22, ry: 0.72 },
    { rx: 0.85, ry: 0.25 },
    { rx: 0.88, ry: 0.76 },
    { rx: 0.50, ry: 0.12 },
    { rx: 0.50, ry: 0.88 }
  ];

  const links = [
    [0, 4], [4, 2], [0, 1], [1, 5], [5, 3], [2, 3], [0, 2], [1, 3]
  ];

  const particles = links.map((link, i) => ({
    link,
    t: (i * 0.17) % 1,
    speed: 0.0008 + (i % 3) * 0.00025
  }));

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function quadPoint(p0, cp, p1, t) {
    const inv = 1 - t;
    return {
      x: inv * inv * p0.x + 2 * inv * t * cp.x + t * t * p1.x,
      y: inv * inv * p0.y + 2 * inv * t * cp.y + t * t * p1.y
    };
  }

  function draw(now) {
    if (!document.getElementById('living-network-canvas')) {
      if (rafId) cancelAnimationFrame(rafId);
      return;
    }

    ctx.clearRect(0, 0, width, height);
    const isLight = document.body.classList.contains('light');
    const lineAlpha = isLight ? 0.09 : 0.12;
    const nodeAlpha = isLight ? 0.22 : 0.30;
    const particleAlpha = isLight ? 0.45 : 0.65;

    // Subtle 14s ambient blue radial wave
    const wave = 0.5 + 0.5 * Math.sin((now || 0) / 2200);
    const grad = ctx.createRadialGradient(width * 0.5, height * 0.45, 20, width * 0.5, height * 0.45, Math.max(width, height) * 0.55);
    grad.addColorStop(0, `rgba(59, 130, 246, ${(isLight ? 0.03 : 0.05) + wave * 0.02})`);
    grad.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const pts = nodes.map(n => ({ x: n.rx * width, y: n.ry * height }));

    // Delicate curved connections
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(59, 130, 246, ${lineAlpha})`;
    links.forEach(([a, b], idx) => {
      const p0 = pts[a];
      const p1 = pts[b];
      const cp = {
        x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
        y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
      };
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(cp.x, cp.y, p1.x, p1.y);
      ctx.stroke();
    });

    // Subtle device nodes
    pts.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(59, 130, 246, ${nodeAlpha})`;
      ctx.fill();
    });

    // Slow-moving data particles along curves
    if (!reducedMotion) {
      particles.forEach((pt, idx) => {
        pt.t = (pt.t + pt.speed) % 1;
        const p0 = pts[pt.link[0]];
        const p1 = pts[pt.link[1]];
        const cp = {
          x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
          y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
        };
        const pos = quadPoint(p0, cp, p1, pt.t);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(96, 165, 250, ${particleAlpha})`;
        ctx.fill();
      });
      rafId = requestAnimationFrame(draw);
    }
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  draw(0);
}

// 14. Decrypt / View Page
async function renderViewPage(code) {
  appContainer.innerHTML = `
    <div class="max-w-4xl w-full mx-auto animate-fade-in flex flex-col gap-8" id="view-loading">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div class="flex flex-col gap-2.5 w-1/3">
          <div class="skeleton-line h-6 w-32"></div>
          <div class="skeleton-line h-4 w-48"></div>
        </div>
        <div class="flex gap-2 w-1/4">
          <div class="skeleton-line h-8 w-24"></div>
          <div class="skeleton-line h-8 w-24"></div>
        </div>
      </div>
      <div class="glass-card noise-overlay rounded-2xl border p-6 min-h-[300px] flex flex-col gap-4">
        <div class="skeleton-line h-4 w-3/4"></div>
        <div class="skeleton-line h-4 w-full"></div>
        <div class="skeleton-line h-4 w-5/6"></div>
        <div class="skeleton-line h-4 w-4/5"></div>
        <div class="skeleton-line h-4 w-2/3"></div>
      </div>
    </div>
    <div class="hidden max-w-4xl w-full mx-auto animate-fade-in flex flex-col gap-6" id="view-container"></div>
  `;

  const loadingDiv = document.getElementById('view-loading');
  const viewContainer = document.getElementById('view-container');

  try {
    const res = await fetch(`${API_BASE}/api/paste/${code}`);
    if (!res.ok) {
      if (res.status === 404) throw { code: 'NOT_FOUND' };
      if (res.status === 410) throw { code: 'EXPIRED' };
      throw { code: 'SERVER_ERROR' };
    }

    const paste = await res.json();
    
    // Parse key
    const hash = window.location.hash;
    const kIndex = hash.indexOf('k=');
    const urlKey = kIndex !== -1 ? hash.substring(kIndex + 2) : null;

    loadingDiv.classList.add('hidden');
    viewContainer.classList.remove('hidden');

    if (paste.iv === 'plain') {
      renderDecryptedPaste(paste, paste.encryptedPayload, code);
    } else if (urlKey) {
      try {
        const decrypted = await decryptContentLocally(paste.encryptedPayload, paste.iv, urlKey);
        renderDecryptedPaste(paste, decrypted, code);
      } catch (e) {
        renderViewError('DECRYPT_FAIL');
      }
    } else {
      renderKeyPrompt(paste, code);
    }
  } catch (err) {
    loadingDiv.classList.add('hidden');
    renderViewError(err.code || 'NETWORK');
  }
}

async function decryptContentLocally(ciphertext, iv, keyBase64) {
  const key = await importKey(keyBase64);
  return await decryptData(ciphertext, iv, key);
}

function renderDecryptedPaste(paste, decryptedText, code) {
  const viewContainer = document.getElementById('view-container');
  const expiresText = paste.expiresAt ? new Date(paste.expiresAt).toLocaleString() : 'Never';
  const viewsText = paste.maxViews ? `${paste.views} / ${paste.maxViews}` : 'Unlimited';

  viewContainer.innerHTML = `
    <div class="flex flex-col gap-6">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div class="flex items-center gap-2">
            <span class="badge py-0.5 px-2.5 text-xs font-semibold rounded-full bg-brand-500/10 text-brand-400 border border-brand-500/20">Active</span>
            <span class="badge py-0.5 px-2.5 text-xs font-semibold rounded-full bg-surface-300 text-secondary border border-surface/50">${paste.contentType}</span>
          </div>
          <h1 class="text-xl md:text-2xl font-extrabold text-primary tracking-tight mt-2 flex items-center gap-2">
            <i data-lucide="file-text" class="w-5.5 h-5.5 text-brand-400"></i>
            ${paste.title || 'Untitled Paste'}
          </h1>
        </div>

        <div class="flex flex-wrap items-center gap-3 text-xs text-secondary font-medium">
          <span class="bg-surface-100 border border-surface px-3 py-1.5 rounded-lg flex items-center gap-1.5 shadow-inner-glow">
            <i data-lucide="clock" class="w-3.5 h-3.5 text-muted"></i> Created: ${new Date(paste.createdAt).toLocaleString()}
          </span>
          <span class="bg-surface-100 border border-surface px-3 py-1.5 rounded-lg flex items-center gap-1.5 shadow-inner-glow">
            <i data-lucide="clock" class="w-3.5 h-3.5 text-muted"></i> Expires: ${expiresText}
          </span>
          <span class="bg-surface-100 border border-surface px-3 py-1.5 rounded-lg flex items-center gap-1.5 shadow-inner-glow">
            <i data-lucide="eye" class="w-3.5 h-3.5 text-muted"></i> Views: ${viewsText}
          </span>
        </div>
      </div>

      <div id="view-paste-container" class="glass-card noise-overlay rounded-2xl border overflow-hidden flex flex-col min-h-[300px]">
        <div class="flex items-center justify-between px-6 py-4 border-b border-surface bg-surface-100/50">
          <div class="text-xs text-secondary font-semibold font-mono">
            code: <span class="text-brand-400 uppercase">${code}</span>
          </div>
          
          <div class="flex items-center gap-2">
            <button id="copy-paste-btn" class="text-xs bg-surface-200 border border-surface-300 inline-flex items-center justify-center font-semibold rounded-xl px-3 py-2 gap-1.5 hover:bg-surface-300 text-primary">
              <i data-lucide="copy" class="w-3.5 h-3.5" id="copy-paste-icon"></i> <span id="copy-paste-text">Copy All</span>
            </button>
            <button id="download-paste-btn" class="text-xs bg-surface-200 border border-surface-300 inline-flex items-center justify-center font-semibold rounded-xl px-3 py-2 gap-1.5 hover:bg-surface-300 text-primary">
              <i data-lucide="download" class="w-3.5 h-3.5"></i> Download
            </button>
          </div>
        </div>

        <textarea readOnly class="w-full flex-1 p-6 md:p-8 font-mono text-sm leading-relaxed text-[#c8d3f5] bg-black/10 focus:outline-none resize-none no-scrollbar min-h-[250px]">${decryptedText}</textarea>
      </div>
    </div>
  `;

  // Copy paste handler
  document.getElementById('copy-paste-btn').addEventListener('click', async () => {
    await copyToClipboard(decryptedText);
    const container = document.getElementById('view-paste-container');
    if (container) {
      container.classList.add('springy-bounce');
      setTimeout(() => container.classList.remove('springy-bounce'), 400);
    }
    document.getElementById('copy-paste-text').innerText = 'âœ“ Copied to clipboard';
    document.getElementById('copy-paste-icon').setAttribute('data-lucide', 'check');
    lucide.createIcons();
    setTimeout(() => {
      document.getElementById('copy-paste-text').innerText = 'Copy All';
      document.getElementById('copy-paste-icon').setAttribute('data-lucide', 'copy');
      lucide.createIcons();
    }, 1000);
  });

  // Download paste handler
  document.getElementById('download-paste-btn').addEventListener('click', () => {
    const blob = new Blob([decryptedText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `pastely_${code}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  });

  lucide.createIcons();
  if (typeof window.initMidnightNetwork === 'function') {
    window.initMidnightNetwork();
  }
}

function initLivingNetwork() {
  const canvas = document.getElementById('living-network-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rafId = null;
  let width = 0;
  let height = 0;

  const nodes = [
    { rx: 0.12, ry: 0.22 },
    { rx: 0.22, ry: 0.72 },
    { rx: 0.85, ry: 0.25 },
    { rx: 0.88, ry: 0.76 },
    { rx: 0.50, ry: 0.12 },
    { rx: 0.50, ry: 0.88 }
  ];

  const links = [
    [0, 4], [4, 2], [0, 1], [1, 5], [5, 3], [2, 3], [0, 2], [1, 3]
  ];

  const particles = links.map((link, i) => ({
    link,
    t: (i * 0.17) % 1,
    speed: 0.0008 + (i % 3) * 0.00025
  }));

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function quadPoint(p0, cp, p1, t) {
    const inv = 1 - t;
    return {
      x: inv * inv * p0.x + 2 * inv * t * cp.x + t * t * p1.x,
      y: inv * inv * p0.y + 2 * inv * t * cp.y + t * t * p1.y
    };
  }

  function draw(now) {
    if (!document.getElementById('living-network-canvas')) {
      if (rafId) cancelAnimationFrame(rafId);
      return;
    }

    ctx.clearRect(0, 0, width, height);
    const isLight = document.body.classList.contains('light');
    const lineAlpha = isLight ? 0.09 : 0.12;
    const nodeAlpha = isLight ? 0.22 : 0.30;
    const particleAlpha = isLight ? 0.45 : 0.65;

    // Subtle 14s ambient blue radial wave
    const wave = 0.5 + 0.5 * Math.sin((now || 0) / 2200);
    const grad = ctx.createRadialGradient(width * 0.5, height * 0.45, 20, width * 0.5, height * 0.45, Math.max(width, height) * 0.55);
    grad.addColorStop(0, `rgba(59, 130, 246, ${(isLight ? 0.03 : 0.05) + wave * 0.02})`);
    grad.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const pts = nodes.map(n => ({ x: n.rx * width, y: n.ry * height }));

    // Delicate curved connections
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(59, 130, 246, ${lineAlpha})`;
    links.forEach(([a, b], idx) => {
      const p0 = pts[a];
      const p1 = pts[b];
      const cp = {
        x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
        y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
      };
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(cp.x, cp.y, p1.x, p1.y);
      ctx.stroke();
    });

    // Subtle device nodes
    pts.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(59, 130, 246, ${nodeAlpha})`;
      ctx.fill();
    });

    // Slow-moving data particles along curves
    if (!reducedMotion) {
      particles.forEach((pt, idx) => {
        pt.t = (pt.t + pt.speed) % 1;
        const p0 = pts[pt.link[0]];
        const p1 = pts[pt.link[1]];
        const cp = {
          x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
          y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
        };
        const pos = quadPoint(p0, cp, p1, pt.t);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(96, 165, 250, ${particleAlpha})`;
        ctx.fill();
      });
      rafId = requestAnimationFrame(draw);
    }
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  draw(0);
}

function renderKeyPrompt(paste, code) {
  const isPassword = paste.iv && paste.iv.includes('$');
  const viewContainer = document.getElementById('view-container');
  viewContainer.classList.remove('hidden');
  viewContainer.innerHTML = `
    <div class="max-w-md w-full mx-auto animate-fade-in flex flex-col gap-6">
      <div class="text-center">
        <h1 class="text-2xl font-extrabold text-primary tracking-tight">
          ${isPassword ? 'Password Required' : 'Decryption Key Required'}
        </h1>
        <p class="text-sm text-secondary mt-1">
          ${isPassword ? 'This paste is password-protected. Enter the password to decrypt.' : 'This paste was encrypted locally. Paste the key to decrypt.'}
        </p>
      </div>

      <div id="key-error" class="hidden p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-start gap-2.5">
        <i data-lucide="alert-circle" class="w-5 h-5 flex-shrink-0 mt-0.5"></i>
        <div id="key-error-text"></div>
      </div>

      <form id="key-form">
        <div class="glass-card noise-overlay rounded-2xl p-6 flex flex-col gap-5">
          <div class="flex flex-col gap-1.5">
            <label class="text-xs font-semibold text-secondary tracking-wider uppercase ml-1">
              ${isPassword ? 'Password' : 'Decryption Key or Share Link'}
            </label>
            <div class="relative">
              <input type="password" id="key-input" placeholder="${isPassword ? 'Enter paste password...' : 'Enter #k= key value...'}" class="input-base pr-10 font-mono" autofocus required />
              <span class="absolute right-4 top-1/2 -translate-y-1/2 text-muted">
                <i data-lucide="lock" class="w-4 h-4"></i>
              </span>
            </div>
          </div>

          <button type="submit" class="w-full inline-flex items-center justify-center font-bold rounded-xl text-base py-4 bg-brand-500 hover:bg-brand-600 text-white shadow-glow">
            Decrypt Content
          </button>
        </div>
      </form>
    </div>
  `;

  const form = document.getElementById('key-form');
  const input = document.getElementById('key-input');
  const errorDiv = document.getElementById('key-error');
  const errorText = document.getElementById('key-error-text');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorDiv.classList.add('hidden');

    const rawInput = input.value;
    if (!rawInput) return;

    try {
      let decrypted = '';
      if (isPassword) {
        const [saltBase64Url, ivBase64Url] = paste.iv.split('$');
        const salt = base64UrlToBuffer(saltBase64Url);
        const key = await deriveKeyFromPassword(rawInput, salt);
        decrypted = await decryptData(paste.encryptedPayload, ivBase64Url, key);
      } else {
        let key = rawInput.trim();
        if (key.includes('k=')) {
          const kIndex = key.indexOf('k=');
          if (kIndex !== -1) {
            key = key.substring(kIndex + 2);
          }
        }
        decrypted = await decryptContentLocally(paste.encryptedPayload, paste.iv, key);
      }
      renderDecryptedPaste(paste, decrypted, code);
    } catch (err) {
      errorText.innerText = isPassword 
        ? 'Incorrect password. Please try again.' 
        : 'Invalid decryption key. Ensure you copied the full key or link.';
      errorDiv.classList.remove('hidden');
    }
  });

  lucide.createIcons();
  if (typeof window.initMidnightNetwork === 'function') {
    window.initMidnightNetwork();
  }
}

function initLivingNetwork() {
  const canvas = document.getElementById('living-network-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rafId = null;
  let width = 0;
  let height = 0;

  const nodes = [
    { rx: 0.12, ry: 0.22 },
    { rx: 0.22, ry: 0.72 },
    { rx: 0.85, ry: 0.25 },
    { rx: 0.88, ry: 0.76 },
    { rx: 0.50, ry: 0.12 },
    { rx: 0.50, ry: 0.88 }
  ];

  const links = [
    [0, 4], [4, 2], [0, 1], [1, 5], [5, 3], [2, 3], [0, 2], [1, 3]
  ];

  const particles = links.map((link, i) => ({
    link,
    t: (i * 0.17) % 1,
    speed: 0.0008 + (i % 3) * 0.00025
  }));

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function quadPoint(p0, cp, p1, t) {
    const inv = 1 - t;
    return {
      x: inv * inv * p0.x + 2 * inv * t * cp.x + t * t * p1.x,
      y: inv * inv * p0.y + 2 * inv * t * cp.y + t * t * p1.y
    };
  }

  function draw(now) {
    if (!document.getElementById('living-network-canvas')) {
      if (rafId) cancelAnimationFrame(rafId);
      return;
    }

    ctx.clearRect(0, 0, width, height);
    const isLight = document.body.classList.contains('light');
    const lineAlpha = isLight ? 0.09 : 0.12;
    const nodeAlpha = isLight ? 0.22 : 0.30;
    const particleAlpha = isLight ? 0.45 : 0.65;

    // Subtle 14s ambient blue radial wave
    const wave = 0.5 + 0.5 * Math.sin((now || 0) / 2200);
    const grad = ctx.createRadialGradient(width * 0.5, height * 0.45, 20, width * 0.5, height * 0.45, Math.max(width, height) * 0.55);
    grad.addColorStop(0, `rgba(59, 130, 246, ${(isLight ? 0.03 : 0.05) + wave * 0.02})`);
    grad.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const pts = nodes.map(n => ({ x: n.rx * width, y: n.ry * height }));

    // Delicate curved connections
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(59, 130, 246, ${lineAlpha})`;
    links.forEach(([a, b], idx) => {
      const p0 = pts[a];
      const p1 = pts[b];
      const cp = {
        x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
        y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
      };
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(cp.x, cp.y, p1.x, p1.y);
      ctx.stroke();
    });

    // Subtle device nodes
    pts.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(59, 130, 246, ${nodeAlpha})`;
      ctx.fill();
    });

    // Slow-moving data particles along curves
    if (!reducedMotion) {
      particles.forEach((pt, idx) => {
        pt.t = (pt.t + pt.speed) % 1;
        const p0 = pts[pt.link[0]];
        const p1 = pts[pt.link[1]];
        const cp = {
          x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
          y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
        };
        const pos = quadPoint(p0, cp, p1, pt.t);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(96, 165, 250, ${particleAlpha})`;
        ctx.fill();
      });
      rafId = requestAnimationFrame(draw);
    }
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  draw(0);
}

function renderViewError(errCode) {
  if (errCode === 'NOT_FOUND' || errCode === 'EXPIRED') {
    appContainer.innerHTML = `
      <div class="max-w-md w-full mx-auto text-center animate-fade-in">
        <div class="glass-card noise-overlay rounded-2xl flex flex-col items-center gap-6 p-8 border border-surface/50">
          <div class="text-4xl">ðŸ”</div>
          <div>
            <h1 class="text-xl font-bold text-primary">We couldn't find that code.</h1>
            <p class="text-xs text-secondary leading-relaxed mt-2">
              It may have expired or never existed.
            </p>
          </div>
          <div class="flex flex-col gap-2 w-full">
            <button onclick="window.location.hash = '#/join'" class="w-full inline-flex items-center justify-center font-bold rounded-xl text-xs py-3.5 bg-brand-500 hover:bg-brand-600 text-white shadow-glow">
              Try Another Code
            </button>
            <button onclick="window.location.hash = '#/'" class="w-full inline-flex items-center justify-center font-semibold rounded-xl text-xs py-3 bg-surface-200/50 hover:bg-surface-200 text-[#f0f1f5] border border-surface/60">
              Back to Home
            </button>
          </div>
        </div>
      </div>
    `;
    lucide.createIcons();
    return;
  }

  const configs = {
    BURNED: { title: 'Content Destroyed', desc: 'This was a burn-after-read secret and has reached its maximum view limit.', badge: 'Burned' },
    DECRYPT_FAIL: { title: 'Decryption Error', desc: 'Failed to decrypt content. The key in your link might be corrupted or incorrect.', badge: 'Decryption Failed' },
    NETWORK: { title: 'Connection Issue', desc: 'Could not connect to Pastely servers. Please check your network connection.', badge: 'Network Error' }
  };

  const config = configs[errCode] || configs['NETWORK'];

  appContainer.innerHTML = `
    <div class="max-w-md w-full mx-auto text-center animate-fade-in">
      <div class="glass-card noise-overlay rounded-2xl flex flex-col items-center gap-6 p-8 border-red-500/10 bg-red-500/5">
        <div class="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/10 text-red-400">
          <i data-lucide="shield-alert" class="w-7 h-7"></i>
        </div>
        
        <div>
          <span class="badge py-0.5 px-2.5 text-xs font-semibold rounded-full bg-red-500/10 text-red-400 border border-red-500/20 mb-2">${config.badge}</span>
          <h1 class="text-xl font-bold text-primary mt-2">${config.title}</h1>
          <p class="text-sm text-secondary leading-relaxed mt-2">${config.desc}</p>
        </div>

        <div class="flex flex-col gap-2 w-full">
          <button onclick="window.location.hash = '#/join'" class="w-full inline-flex items-center justify-center font-medium rounded-xl text-sm px-5 py-3 bg-brand-500 hover:bg-brand-600 text-white shadow-glow">
            Try Another Code
          </button>
          <button onclick="window.location.hash = '#/'" class="w-full inline-flex items-center justify-center font-medium rounded-xl text-sm px-5 py-3 bg-transparent hover:bg-surface-200 text-secondary hover:text-primary">
            Back to Home
          </button>
        </div>
      </div>
    </div>
  `;
  lucide.createIcons();
  if (typeof window.initMidnightNetwork === 'function') {
    window.initMidnightNetwork();
  }
}

function initLivingNetwork() {
  const canvas = document.getElementById('living-network-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rafId = null;
  let width = 0;
  let height = 0;

  const nodes = [
    { rx: 0.12, ry: 0.22 },
    { rx: 0.22, ry: 0.72 },
    { rx: 0.85, ry: 0.25 },
    { rx: 0.88, ry: 0.76 },
    { rx: 0.50, ry: 0.12 },
    { rx: 0.50, ry: 0.88 }
  ];

  const links = [
    [0, 4], [4, 2], [0, 1], [1, 5], [5, 3], [2, 3], [0, 2], [1, 3]
  ];

  const particles = links.map((link, i) => ({
    link,
    t: (i * 0.17) % 1,
    speed: 0.0008 + (i % 3) * 0.00025
  }));

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function quadPoint(p0, cp, p1, t) {
    const inv = 1 - t;
    return {
      x: inv * inv * p0.x + 2 * inv * t * cp.x + t * t * p1.x,
      y: inv * inv * p0.y + 2 * inv * t * cp.y + t * t * p1.y
    };
  }

  function draw(now) {
    if (!document.getElementById('living-network-canvas')) {
      if (rafId) cancelAnimationFrame(rafId);
      return;
    }

    ctx.clearRect(0, 0, width, height);
    const isLight = document.body.classList.contains('light');
    const lineAlpha = isLight ? 0.09 : 0.12;
    const nodeAlpha = isLight ? 0.22 : 0.30;
    const particleAlpha = isLight ? 0.45 : 0.65;

    // Subtle 14s ambient blue radial wave
    const wave = 0.5 + 0.5 * Math.sin((now || 0) / 2200);
    const grad = ctx.createRadialGradient(width * 0.5, height * 0.45, 20, width * 0.5, height * 0.45, Math.max(width, height) * 0.55);
    grad.addColorStop(0, `rgba(59, 130, 246, ${(isLight ? 0.03 : 0.05) + wave * 0.02})`);
    grad.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const pts = nodes.map(n => ({ x: n.rx * width, y: n.ry * height }));

    // Delicate curved connections
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(59, 130, 246, ${lineAlpha})`;
    links.forEach(([a, b], idx) => {
      const p0 = pts[a];
      const p1 = pts[b];
      const cp = {
        x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
        y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
      };
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(cp.x, cp.y, p1.x, p1.y);
      ctx.stroke();
    });

    // Subtle device nodes
    pts.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(59, 130, 246, ${nodeAlpha})`;
      ctx.fill();
    });

    // Slow-moving data particles along curves
    if (!reducedMotion) {
      particles.forEach((pt, idx) => {
        pt.t = (pt.t + pt.speed) % 1;
        const p0 = pts[pt.link[0]];
        const p1 = pts[pt.link[1]];
        const cp = {
          x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
          y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
        };
        const pos = quadPoint(p0, cp, p1, pt.t);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(96, 165, 250, ${particleAlpha})`;
        ctx.fill();
      });
      rafId = requestAnimationFrame(draw);
    }
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  draw(0);
}

// 15. History Page
function renderHistoryPage() {
  const historyList = getLocalHistory();
  
  let listHtml = '';
  if (historyList.length === 0) {
    listHtml = `
      <div class="terminal-surface flex flex-col items-center justify-center text-center p-10 sm:p-12 gap-5">
        <div class="flex h-12 w-12 items-center justify-center rounded-xl bg-subtle border border-default text-muted">
          <i data-lucide="clock" class="w-5 h-5"></i>
        </div>
        <div>
          <h3 class="text-lg font-semibold text-primary">No past pastes found</h3>
          <p class="text-sm text-secondary mt-1 max-w-sm mx-auto leading-relaxed">
            Pastes you create on this browser will be listed here, complete with keys and deletion controls.
          </p>
        </div>
        <a href="#/create" class="btn-primary">
          Create First Paste
        </a>
      </div>
    `;
  } else {
    listHtml = `
      <div class="flex flex-col gap-4">
        ${historyList.map(item => {
          const expired = item.expiresAt && item.expiresAt < Date.now();
          const expiresText = item.expiresAt ? `Expires: ${new Date(item.expiresAt).toLocaleDateString()}` : 'Never';
          return `
            <div class="terminal-surface flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 md:p-6 hover:border-strong transition-colors">
              <div class="flex flex-col gap-1 text-left ${expired ? 'opacity-60' : ''}">
                <div class="flex items-center gap-2">
                  <span class="font-bold text-sm tracking-wide text-brand uppercase font-mono bg-[var(--brand-tint)] px-2 py-0.5 rounded">
                    ${item.code}
                  </span>
                  <h3 class="font-semibold text-primary text-base">${item.title || 'Untitled Paste'}</h3>
                  ${expired ? '<span class="py-0.5 px-2 rounded-full bg-subtle text-muted text-xs font-medium">Expired</span>' : ''}
                </div>

                <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-secondary mt-1 tabular-nums">
                  <span class="flex items-center gap-1.5">
                    <i data-lucide="clock" class="w-3.5 h-3.5 text-muted"></i> Created: ${new Date(item.createdAt).toLocaleDateString()}
                  </span>
                  <span class="flex items-center gap-1.5">
                    <i data-lucide="clock" class="w-3.5 h-3.5 text-muted"></i> ${expiresText}
                  </span>
                </div>
              </div>

              <!-- Actions -->
              <div class="flex items-center gap-2 sm:self-center">
                <button onclick="copyLinkFromHistory('${item.shareUrl}', this)" class="btn-secondary text-xs ${expired ? 'opacity-50 pointer-events-none' : ''}">
                  <i data-lucide="copy" class="w-3.5 h-3.5"></i> Copy Link
                </button>
                <a href="${item.shareUrl}" target="_blank" class="btn-secondary text-xs ${expired ? 'opacity-50 pointer-events-none' : ''}">
                  <i data-lucide="external-link" class="w-3.5 h-3.5"></i> Open
                </a>
                <button onclick="deletePasteFromHistory('${item.code}', '${item.deleteToken}', this)" class="text-[var(--status-danger)] hover:bg-red-500/10 inline-flex items-center justify-center font-semibold rounded-lg text-xs px-3 py-2 min-h-[44px] gap-1.5 transition-colors">
                  <i data-lucide="trash-2" class="w-3.5 h-3.5"></i> Delete
                </button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  appContainer.innerHTML = `
    <div class="max-w-4xl w-full mx-auto animate-fade-in flex flex-col gap-6">
      <a href="#/" class="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary hover:text-primary transition-colors w-fit">
        <i data-lucide="arrow-left" class="w-3.5 h-3.5"></i> Back to Home
      </a>
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl md:text-3xl font-extrabold text-primary tracking-tight">Paste History</h1>
          <p class="text-sm text-secondary mt-1">Your last ${historyList.length} created pastes. Stored only in this browser.</p>
        </div>
        ${historyList.length > 0 ? `
          <button onclick="clearAllHistory()" class="text-red-400 hover:text-red-500 hover:bg-red-500/10 border border-transparent hover:border-red-500/20 font-semibold inline-flex items-center justify-center rounded-xl text-xs px-3 py-2 gap-1.5">
            Clear Local History
          </button>
        ` : ''}
      </div>

      <div id="history-list-box">${listHtml}</div>
    </div>
  `;
  lucide.createIcons();
  if (typeof window.initMidnightNetwork === 'function') {
    window.initMidnightNetwork();
  }
}

function initLivingNetwork() {
  const canvas = document.getElementById('living-network-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rafId = null;
  let width = 0;
  let height = 0;

  const nodes = [
    { rx: 0.12, ry: 0.22 },
    { rx: 0.22, ry: 0.72 },
    { rx: 0.85, ry: 0.25 },
    { rx: 0.88, ry: 0.76 },
    { rx: 0.50, ry: 0.12 },
    { rx: 0.50, ry: 0.88 }
  ];

  const links = [
    [0, 4], [4, 2], [0, 1], [1, 5], [5, 3], [2, 3], [0, 2], [1, 3]
  ];

  const particles = links.map((link, i) => ({
    link,
    t: (i * 0.17) % 1,
    speed: 0.0008 + (i % 3) * 0.00025
  }));

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function quadPoint(p0, cp, p1, t) {
    const inv = 1 - t;
    return {
      x: inv * inv * p0.x + 2 * inv * t * cp.x + t * t * p1.x,
      y: inv * inv * p0.y + 2 * inv * t * cp.y + t * t * p1.y
    };
  }

  function draw(now) {
    if (!document.getElementById('living-network-canvas')) {
      if (rafId) cancelAnimationFrame(rafId);
      return;
    }

    ctx.clearRect(0, 0, width, height);
    const isLight = document.body.classList.contains('light');
    const lineAlpha = isLight ? 0.09 : 0.12;
    const nodeAlpha = isLight ? 0.22 : 0.30;
    const particleAlpha = isLight ? 0.45 : 0.65;

    // Subtle 14s ambient blue radial wave
    const wave = 0.5 + 0.5 * Math.sin((now || 0) / 2200);
    const grad = ctx.createRadialGradient(width * 0.5, height * 0.45, 20, width * 0.5, height * 0.45, Math.max(width, height) * 0.55);
    grad.addColorStop(0, `rgba(59, 130, 246, ${(isLight ? 0.03 : 0.05) + wave * 0.02})`);
    grad.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const pts = nodes.map(n => ({ x: n.rx * width, y: n.ry * height }));

    // Delicate curved connections
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(59, 130, 246, ${lineAlpha})`;
    links.forEach(([a, b], idx) => {
      const p0 = pts[a];
      const p1 = pts[b];
      const cp = {
        x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
        y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
      };
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(cp.x, cp.y, p1.x, p1.y);
      ctx.stroke();
    });

    // Subtle device nodes
    pts.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(59, 130, 246, ${nodeAlpha})`;
      ctx.fill();
    });

    // Slow-moving data particles along curves
    if (!reducedMotion) {
      particles.forEach((pt, idx) => {
        pt.t = (pt.t + pt.speed) % 1;
        const p0 = pts[pt.link[0]];
        const p1 = pts[pt.link[1]];
        const cp = {
          x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
          y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
        };
        const pos = quadPoint(p0, cp, p1, pt.t);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(96, 165, 250, ${particleAlpha})`;
        ctx.fill();
      });
      rafId = requestAnimationFrame(draw);
    }
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  draw(0);
}

// History actions
window.copyLinkFromHistory = async (url, btn) => {
  await copyToClipboard(url);
  if (btn._copyTimer) clearTimeout(btn._copyTimer);
  if (!btn.dataset.originalHtml) btn.dataset.originalHtml = btn.innerHTML;
  btn.innerHTML = `<i data-lucide="check" class="w-3.5 h-3.5 text-[var(--status-success)]"></i> Copied`;
  lucide.createIcons();
  btn._copyTimer = setTimeout(() => {
    btn.innerHTML = btn.dataset.originalHtml;
    lucide.createIcons();
    btn._copyTimer = null;
  }, 1500);
};

window.deletePasteFromHistory = async (code, deleteToken, btn) => {
  if (btn.dataset.deleting === 'true') return;

  if (btn.dataset.confirm !== 'true') {
    btn.dataset.confirm = 'true';
    btn.dataset.originalHtml = btn.innerHTML;
    btn.setAttribute('aria-label', 'Confirm delete');
    btn.innerHTML = `<i data-lucide="alert-triangle" class="w-3.5 h-3.5"></i> Confirm?`;
    lucide.createIcons();
    btn._confirmTimer = setTimeout(() => {
      if (btn.dataset.confirm === 'true') {
        delete btn.dataset.confirm;
        btn.removeAttribute('aria-label');
        btn.innerHTML = btn.dataset.originalHtml;
        lucide.createIcons();
      }
    }, 3000);
    return;
  }

  if (btn._confirmTimer) clearTimeout(btn._confirmTimer);
  btn.dataset.deleting = 'true';
  btn.disabled = true;
  btn.innerText = 'Deleting...';

  try {
    const res = await fetch(`${API_BASE}/api/paste/${code}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${deleteToken}` }
    });
    if (!res.ok) throw new Error('Delete failed');

    const row = btn.closest('.terminal-surface');
    removeHistoryEntry(code);
    if (row) {
      row.classList.add('row-exit');
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        renderHistoryPage();
      };
      row.addEventListener('animationend', finish, { once: true });
      setTimeout(finish, 180);
    } else {
      renderHistoryPage();
    }
  } catch (e) {
    console.error(e);
    delete btn.dataset.deleting;
    delete btn.dataset.confirm;
    btn.disabled = false;
    btn.innerHTML = btn.dataset.originalHtml || 'Delete';
    lucide.createIcons();
  }
};

window.clearAllHistory = () => {
  if (confirm('Clear all local history? This will not delete the pastes on the cloud.')) {
    localStorage.removeItem(HISTORY_KEY);
    renderHistoryPage();
  }
};

// 16. Info Pages (Features, Security, FAQ, Support, Feedback)
function renderFeaturesPage() {
  appContainer.innerHTML = `
    <div class="max-w-4xl w-full mx-auto animate-fade-in flex flex-col gap-8">
      <a href="#/" class="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary hover:text-primary transition-colors w-fit">
        <i data-lucide="arrow-left" class="w-3.5 h-3.5"></i> Back to Home
      </a>
      <div class="text-center">
        <h1 class="text-3xl font-extrabold text-primary tracking-tight">Product Features</h1>
        <p class="text-sm text-secondary mt-1">Simple. Secure. Built with premium speed.</p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div class="glass-card noise-overlay rounded-2xl p-6 md:p-8 flex gap-4 items-start">
          <div class="p-3 bg-brand-500/10 text-brand-400 border border-brand-500/20 rounded-xl shadow-inner-glow">
            <i data-lucide="zap" class="w-5 h-5"></i>
          </div>
          <div>
            <h3 class="text-lg font-bold text-primary">Ultra-Fast Transfer</h3>
            <p class="text-sm text-secondary leading-relaxed mt-1">
              Paste once, generate a code, and open it on another device immediately. Faster than messaging apps or cloud storage.
            </p>
          </div>
        </div>

        <div class="glass-card noise-overlay rounded-2xl p-6 md:p-8 flex gap-4 items-start">
          <div class="p-3 bg-brand-500/10 text-brand-400 border border-brand-500/20 rounded-xl shadow-inner-glow">
            <i data-lucide="shield" class="w-5 h-5"></i>
          </div>
          <div>
            <h3 class="text-lg font-bold text-primary">Zero-Knowledge Security</h3>
            <p class="text-sm text-secondary leading-relaxed mt-1">
              Encryption is performed in the browser via Web Crypto API. The server only sees base64 encrypted payloads.
            </p>
          </div>
        </div>

        <div class="glass-card noise-overlay rounded-2xl p-6 md:p-8 flex gap-4 items-start">
          <div class="p-3 bg-brand-500/10 text-brand-400 border border-brand-500/20 rounded-xl shadow-inner-glow">
            <i data-lucide="trash-2" class="w-5 h-5"></i>
          </div>
          <div>
            <h3 class="text-lg font-bold text-primary">Auto-Deletion & Burning</h3>
            <p class="text-sm text-secondary leading-relaxed mt-1">
              Configurable expiration timers (10m, 1h, 24h, 7d, never) or view limits (burn after read). Data is erased completely.
            </p>
          </div>
        </div>

        <div class="glass-card noise-overlay rounded-2xl p-6 md:p-8 flex gap-4 items-start">
          <div class="p-3 bg-brand-500/10 text-brand-400 border border-brand-500/20 rounded-xl shadow-inner-glow">
            <i data-lucide="refresh-cw" class="w-5 h-5"></i>
          </div>
          <div>
            <h3 class="text-lg font-bold text-primary">No Accounts Required</h3>
            <p class="text-sm text-secondary leading-relaxed mt-1">
              No signups, no logins, no profiles, and no email verification. Just drop your text, hit encrypt, and transfer.
            </p>
          </div>
        </div>
      </div>
    </div>
  `;
  lucide.createIcons();
  if (typeof window.initMidnightNetwork === 'function') {
    window.initMidnightNetwork();
  }
}

function initLivingNetwork() {
  const canvas = document.getElementById('living-network-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rafId = null;
  let width = 0;
  let height = 0;

  const nodes = [
    { rx: 0.12, ry: 0.22 },
    { rx: 0.22, ry: 0.72 },
    { rx: 0.85, ry: 0.25 },
    { rx: 0.88, ry: 0.76 },
    { rx: 0.50, ry: 0.12 },
    { rx: 0.50, ry: 0.88 }
  ];

  const links = [
    [0, 4], [4, 2], [0, 1], [1, 5], [5, 3], [2, 3], [0, 2], [1, 3]
  ];

  const particles = links.map((link, i) => ({
    link,
    t: (i * 0.17) % 1,
    speed: 0.0008 + (i % 3) * 0.00025
  }));

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function quadPoint(p0, cp, p1, t) {
    const inv = 1 - t;
    return {
      x: inv * inv * p0.x + 2 * inv * t * cp.x + t * t * p1.x,
      y: inv * inv * p0.y + 2 * inv * t * cp.y + t * t * p1.y
    };
  }

  function draw(now) {
    if (!document.getElementById('living-network-canvas')) {
      if (rafId) cancelAnimationFrame(rafId);
      return;
    }

    ctx.clearRect(0, 0, width, height);
    const isLight = document.body.classList.contains('light');
    const lineAlpha = isLight ? 0.09 : 0.12;
    const nodeAlpha = isLight ? 0.22 : 0.30;
    const particleAlpha = isLight ? 0.45 : 0.65;

    // Subtle 14s ambient blue radial wave
    const wave = 0.5 + 0.5 * Math.sin((now || 0) / 2200);
    const grad = ctx.createRadialGradient(width * 0.5, height * 0.45, 20, width * 0.5, height * 0.45, Math.max(width, height) * 0.55);
    grad.addColorStop(0, `rgba(59, 130, 246, ${(isLight ? 0.03 : 0.05) + wave * 0.02})`);
    grad.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const pts = nodes.map(n => ({ x: n.rx * width, y: n.ry * height }));

    // Delicate curved connections
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(59, 130, 246, ${lineAlpha})`;
    links.forEach(([a, b], idx) => {
      const p0 = pts[a];
      const p1 = pts[b];
      const cp = {
        x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
        y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
      };
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(cp.x, cp.y, p1.x, p1.y);
      ctx.stroke();
    });

    // Subtle device nodes
    pts.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(59, 130, 246, ${nodeAlpha})`;
      ctx.fill();
    });

    // Slow-moving data particles along curves
    if (!reducedMotion) {
      particles.forEach((pt, idx) => {
        pt.t = (pt.t + pt.speed) % 1;
        const p0 = pts[pt.link[0]];
        const p1 = pts[pt.link[1]];
        const cp = {
          x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
          y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
        };
        const pos = quadPoint(p0, cp, p1, pt.t);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(96, 165, 250, ${particleAlpha})`;
        ctx.fill();
      });
      rafId = requestAnimationFrame(draw);
    }
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  draw(0);
}

function renderSecurityPage() {
  appContainer.innerHTML = `
    <div class="max-w-4xl w-full mx-auto animate-fade-in flex flex-col gap-8">
      <a href="#/" class="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary hover:text-primary transition-colors w-fit">
        <i data-lucide="arrow-left" class="w-3.5 h-3.5"></i> Back to Home
      </a>
      <div class="text-center">
        <h1 class="text-3xl font-extrabold text-primary tracking-tight">Security & Specifications</h1>
        <p class="text-sm text-secondary mt-1">Zero-Knowledge client-side encryption and system logs.</p>
      </div>

      <div class="flex flex-col gap-6">
        <!-- System Status -->
        <div class="glass-card noise-overlay rounded-2xl p-6 md:p-8 flex flex-col gap-4 border border-emerald-500/15 bg-emerald-500/5">
          <h3 class="text-base font-bold text-primary flex items-center gap-2">
            <i data-lucide="activity" class="w-5 h-5 text-emerald-400"></i> System Status
          </h3>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div class="flex items-center justify-between p-3 bg-surface-200/40 rounded-xl border border-surface">
              <span class="text-xs text-secondary">Paste API</span>
              <span class="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span> Operational
              </span>
            </div>
            <div class="flex items-center justify-between p-3 bg-surface-200/40 rounded-xl border border-surface">
              <span class="text-xs text-secondary">KV Storage</span>
              <span class="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span> Operational
              </span>
            </div>
            <div class="flex items-center justify-between p-3 bg-surface-200/40 rounded-xl border border-surface">
              <span class="text-xs text-secondary">Web Crypto Engine</span>
              <span class="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span> Operational
              </span>
            </div>
          </div>
        </div>

        <div class="glass-card noise-overlay rounded-2xl p-6 md:p-8 flex flex-col gap-4">
          <h3 class="text-lg font-bold text-primary flex items-center gap-2">
            <i data-lucide="key" class="w-5 h-5 text-brand-400"></i> Client-Side Encryption (AES-GCM-256)
          </h3>
          <p class="text-sm text-secondary leading-relaxed">
            When you paste content into Pastely, your browser generates a random cryptographically secure 256-bit key using the Web Crypto API.
            The content is encrypted locally on your machine BEFORE it is uploaded to our servers.
          </p>
          <div class="bg-surface-200/50 border border-surface p-4 rounded-xl font-mono text-xs text-secondary leading-relaxed">
            Ciphertext: <span class="text-[#c8d3f5]">AES-GCM-256</span><br />
            Encryption Key location: <span class="text-brand-400">Browser Hash Fragment (#k=...) or Client Password</span><br />
            Server Access: <span class="text-red-400">None (Fragment is never sent to the server)</span>
          </div>
        </div>

        <div class="glass-card noise-overlay rounded-2xl p-6 md:p-8 flex flex-col gap-4">
          <h3 class="text-lg font-bold text-primary flex items-center gap-2">
            <i data-lucide="eye-off" class="w-5 h-5 text-brand-400"></i> Absolute Zero-Knowledge Hosting
          </h3>
          <p class="text-sm text-secondary leading-relaxed">
            Because the decryption key is located after the hash symbol (#) in the URL fragment, it remains purely client-side.
            RFC standards prevent browsers from sending URL fragments to web servers during HTTP requests.
            Our databases, servers, and developers see nothing except random strings.
          </p>
        </div>

        <div class="glass-card noise-overlay rounded-2xl p-6 md:p-8 flex flex-col gap-4">
          <h3 class="text-lg font-bold text-primary flex items-center gap-2">
            <i data-lucide="database" class="w-5 h-5 text-brand-400"></i> Data Storage & Expiration
          </h3>
          <p class="text-sm text-secondary leading-relaxed">
            Pastely stores encrypted payloads on Cloudflare's global infrastructure. Plaintext is never stored.
            Pastes auto-delete based on your chosen expiration (10m, 1h, 24h, 7d, or never) or view limit.
            Once deleted, data cannot be recovered &mdash; not even by us.
          </p>
        </div>

        <div class="glass-card noise-overlay rounded-2xl p-6 md:p-8 flex flex-col gap-4">
          <h3 class="text-lg font-bold text-primary flex items-center gap-2">
            <i data-lucide="alert-triangle" class="w-5 h-5 text-amber-400"></i> Current Limitations
          </h3>
          <ul class="text-sm text-secondary leading-relaxed space-y-2 list-none">
            <li class="flex items-start gap-2"><span class="text-amber-400 mt-0.5">&bull;</span>Maximum paste size is 100KB. Binary files are not supported.</li>
            <li class="flex items-start gap-2"><span class="text-amber-400 mt-0.5">&bull;</span>Password-based encryption uses PBKDF2 (100k rounds). Brute-force is slow but not impossible with weak passwords.</li>
            <li class="flex items-start gap-2"><span class="text-amber-400 mt-0.5">&bull;</span>Share codes are short (6 chars) for usability. Do not treat them as secret &mdash; use encryption for sensitive content.</li>
            <li class="flex items-start gap-2"><span class="text-amber-400 mt-0.5">&bull;</span>Pastely uses Microsoft Clarity for anonymous session analytics. No paste content is captured.</li>
          </ul>
        </div>

        <div class="glass-card noise-overlay rounded-2xl p-6 md:p-8 flex flex-col gap-4">
          <h3 class="text-lg font-bold text-primary flex items-center gap-2">
            <i data-lucide="scan-text" class="w-5 h-5 text-brand-400"></i> Client-Side OCR Engine Architecture
          </h3>
          <p class="text-sm text-secondary leading-relaxed">
            Pastely v1.2.0 introduces an Optical Character Recognition (OCR) engine powered by Tesseract.js and WebAssembly.
            The engine executes entirely inside your browser within an isolated Web Worker thread:
          </p>
          <div class="bg-surface-200/50 border border-surface p-4 rounded-xl font-mono text-xs text-secondary leading-relaxed">
            Execution: <span class="text-emerald-400">Client-Side WebAssembly (Isolated Worker)</span><br />
            Image Network Transfer: <span class="text-emerald-400">0 KB (Images never touch our servers)</span><br />
            Supported Formats: <span class="text-primary">PNG, JPG, JPEG, WEBP (up to 25 MB)</span><br />
            Sharing Integration: <span class="text-brand-400">Inherits PBKDF2/AES-GCM encryption & auto-burn rules</span>
          </div>
        </div>

        <!-- Changelog -->
        <div class="glass-card noise-overlay rounded-2xl p-6 md:p-8 flex flex-col gap-5">
          <h3 class="text-lg font-bold text-primary flex items-center gap-2">
            <i data-lucide="git-branch" class="w-5 h-5 text-brand-400"></i> Changelog
          </h3>
          <div class="flex flex-col gap-4">
            <div class="flex gap-4 items-start">
              <span class="font-mono text-xs font-bold text-brand-400 bg-brand-500/10 border border-brand-500/20 px-2.5 py-0.5 rounded-full flex-shrink-0 mt-0.5">v1.2.0</span>
              <div class="flex flex-col gap-1 pb-2">
                <span class="text-xs text-muted">Current</span>
                <ul class="text-sm text-secondary space-y-1.5 leading-relaxed mt-1">
                  <li class="flex items-center gap-2"><i data-lucide="check" class="w-3.5 h-3.5 text-emerald-400 flex-shrink-0"></i>Client-side OCR tool (Tesseract.js WebAssembly Web Worker)</li>
                  <li class="flex items-center gap-2"><i data-lucide="check" class="w-3.5 h-3.5 text-emerald-400 flex-shrink-0"></i>Mobile camera capture and desktop drag-and-drop support</li>
                  <li class="flex items-center gap-2"><i data-lucide="check" class="w-3.5 h-3.5 text-emerald-400 flex-shrink-0"></i>Extracted text editor with live character counter and mistake correction</li>
                  <li class="flex items-center gap-2"><i data-lucide="check" class="w-3.5 h-3.5 text-emerald-400 flex-shrink-0"></i>Seamless integration into Pastely share-code and encryption pipeline</li>
                  <li class="flex items-center gap-2"><i data-lucide="check" class="w-3.5 h-3.5 text-emerald-400 flex-shrink-0"></i>Pastely v1.2.0 Blue visual identity redesign</li>
                </ul>
              </div>
            </div>
            <div class="flex gap-4 items-start">
              <span class="font-mono text-xs font-bold text-secondary bg-surface-200 border border-surface px-2.5 py-0.5 rounded-full flex-shrink-0 mt-0.5">v1.1.0</span>
              <div class="flex flex-col gap-1 pb-2">
                <span class="text-xs text-muted">Previous</span>
                <ul class="text-sm text-secondary space-y-1.5 leading-relaxed mt-1">
                  <li class="flex items-center gap-2"><i data-lucide="check" class="w-3.5 h-3.5 text-emerald-400 flex-shrink-0"></i>Password-based zero-knowledge encryption (AES-GCM + PBKDF2)</li>
                  <li class="flex items-center gap-2"><i data-lucide="check" class="w-3.5 h-3.5 text-emerald-400 flex-shrink-0"></i>Interactive homepage demo (pure frontend)</li>
                  <li class="flex items-center gap-2"><i data-lucide="check" class="w-3.5 h-3.5 text-emerald-400 flex-shrink-0"></i>About, Privacy, Terms, and Security pages</li>
                  <li class="flex items-center gap-2"><i data-lucide="check" class="w-3.5 h-3.5 text-emerald-400 flex-shrink-0"></i>Mobile-first navigation and accessibility improvements</li>
                  <li class="flex items-center gap-2"><i data-lucide="check" class="w-3.5 h-3.5 text-emerald-400 flex-shrink-0"></i>Production SEO (JSON-LD, OG, sitemap, manifest)</li>
                </ul>
              </div>
            </div>
            <div class="flex gap-4 items-start">
              <span class="font-mono text-xs font-bold text-secondary bg-surface-200 border border-surface px-2.5 py-0.5 rounded-full flex-shrink-0 mt-0.5">v1.0.0</span>
              <div class="flex flex-col gap-1">
                <span class="text-xs text-muted">Initial Release</span>
                <ul class="text-sm text-secondary space-y-1.5 leading-relaxed mt-1">
                  <li class="flex items-center gap-2"><i data-lucide="check" class="w-3.5 h-3.5 text-muted flex-shrink-0"></i>Core paste creation and retrieval</li>
                  <li class="flex items-center gap-2"><i data-lucide="check" class="w-3.5 h-3.5 text-muted flex-shrink-0"></i>Short 6-character share codes</li>
                  <li class="flex items-center gap-2"><i data-lucide="check" class="w-3.5 h-3.5 text-muted flex-shrink-0"></i>Expiration, burn-after-read, QR code sharing</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
  lucide.createIcons();
  if (typeof window.initMidnightNetwork === 'function') {
    window.initMidnightNetwork();
  }
}

function initLivingNetwork() {
  const canvas = document.getElementById('living-network-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rafId = null;
  let width = 0;
  let height = 0;

  const nodes = [
    { rx: 0.12, ry: 0.22 },
    { rx: 0.22, ry: 0.72 },
    { rx: 0.85, ry: 0.25 },
    { rx: 0.88, ry: 0.76 },
    { rx: 0.50, ry: 0.12 },
    { rx: 0.50, ry: 0.88 }
  ];

  const links = [
    [0, 4], [4, 2], [0, 1], [1, 5], [5, 3], [2, 3], [0, 2], [1, 3]
  ];

  const particles = links.map((link, i) => ({
    link,
    t: (i * 0.17) % 1,
    speed: 0.0008 + (i % 3) * 0.00025
  }));

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function quadPoint(p0, cp, p1, t) {
    const inv = 1 - t;
    return {
      x: inv * inv * p0.x + 2 * inv * t * cp.x + t * t * p1.x,
      y: inv * inv * p0.y + 2 * inv * t * cp.y + t * t * p1.y
    };
  }

  function draw(now) {
    if (!document.getElementById('living-network-canvas')) {
      if (rafId) cancelAnimationFrame(rafId);
      return;
    }

    ctx.clearRect(0, 0, width, height);
    const isLight = document.body.classList.contains('light');
    const lineAlpha = isLight ? 0.09 : 0.12;
    const nodeAlpha = isLight ? 0.22 : 0.30;
    const particleAlpha = isLight ? 0.45 : 0.65;

    // Subtle 14s ambient blue radial wave
    const wave = 0.5 + 0.5 * Math.sin((now || 0) / 2200);
    const grad = ctx.createRadialGradient(width * 0.5, height * 0.45, 20, width * 0.5, height * 0.45, Math.max(width, height) * 0.55);
    grad.addColorStop(0, `rgba(59, 130, 246, ${(isLight ? 0.03 : 0.05) + wave * 0.02})`);
    grad.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const pts = nodes.map(n => ({ x: n.rx * width, y: n.ry * height }));

    // Delicate curved connections
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(59, 130, 246, ${lineAlpha})`;
    links.forEach(([a, b], idx) => {
      const p0 = pts[a];
      const p1 = pts[b];
      const cp = {
        x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
        y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
      };
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(cp.x, cp.y, p1.x, p1.y);
      ctx.stroke();
    });

    // Subtle device nodes
    pts.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(59, 130, 246, ${nodeAlpha})`;
      ctx.fill();
    });

    // Slow-moving data particles along curves
    if (!reducedMotion) {
      particles.forEach((pt, idx) => {
        pt.t = (pt.t + pt.speed) % 1;
        const p0 = pts[pt.link[0]];
        const p1 = pts[pt.link[1]];
        const cp = {
          x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
          y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
        };
        const pos = quadPoint(p0, cp, p1, pt.t);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(96, 165, 250, ${particleAlpha})`;
        ctx.fill();
      });
      rafId = requestAnimationFrame(draw);
    }
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  draw(0);
}

function renderFAQPage() {
  const faqs = [
    { q: 'What is Pastely and how does it work?', a: 'Pastely lets you move text between devices using a short share code. Paste your content on one device, hit Generate, then open Pastely on another device and enter the code. The content appears instantly. No accounts, no pairing required.' },
    { q: 'Do I need to create an account?', a: 'No. Pastely requires no signup, no login, and no email verification. Just open the page and start using it. Your paste history is stored locally in your browser.' },
    { q: 'Can I use it on my phone?', a: 'Yes. Pastely works on any device with a modern browser &mdash; phone, tablet, laptop, or desktop. The interface adapts to all screen sizes.' },
    { q: 'Does it work across different networks?', a: 'Yes. Pastely works across any network because pastes are stored on our servers (encrypted). Your phone and laptop do not need to be on the same Wi-Fi network.' },
    { q: 'How long are pastes stored?', a: 'You choose the expiration when creating a paste: 10 minutes, 1 hour, 24 hours, 7 days, or never. Once expired, the paste is permanently deleted from our servers.' },
    { q: 'Is my content private?', a: 'By default, pastes are accessible via their code. For sensitive content, enable encryption &mdash; the content is encrypted in your browser using AES-GCM-256 before upload. The server only sees random encrypted data.' },
    { q: 'What happens when a paste expires or is deleted?', a: 'The encrypted payload is removed from our servers permanently. There is no archive, no backup, and no recovery. Once it&apos;s gone, it&apos;s gone.' },
    { q: 'Can I set a password instead of sharing a key link?', a: 'Yes. Enable the encryption toggle when creating a paste and set a password of your choosing. The recipient will be asked for the password when they open the paste. No key needs to be embedded in the URL.' },
    { q: 'What is burn after read?', a: 'If you set the view limit to 1, the paste is automatically deleted after the first person opens it. This is useful for sharing sensitive one-time information like passwords or keys.' },
    { q: 'Does Pastely store my decryption key?', a: 'No. When using link-based encryption, the decryption key is embedded in the URL fragment (#k=...). URL fragments are never sent to servers in HTTP requests. Only you and whoever you share the link with can decrypt the content.' }
  ];

  appContainer.innerHTML = `
    <div class="max-w-3xl w-full mx-auto animate-fade-in flex flex-col gap-8">
      <a href="#/" class="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary hover:text-primary transition-colors w-fit">
        <i data-lucide="arrow-left" class="w-3.5 h-3.5"></i> Back to Home
      </a>
      <div class="text-center">
        <h1 class="text-3xl font-extrabold text-primary tracking-tight">Frequently Asked Questions</h1>
        <p class="text-sm text-secondary mt-1">Got questions? We have answers.</p>
      </div>

      <div class="flex flex-col gap-5">
        ${faqs.map((faq, i) => `
          <div class="glass-card noise-overlay rounded-2xl p-6 border border-surface-300 flex flex-col gap-2 faq-in-view" style="transition-delay: ${Math.min(i * 45, 225)}ms">
            <h3 class="text-base font-bold text-primary flex items-center gap-2"><i data-lucide="help-circle" class="w-4 h-4 text-brand flex-shrink-0"></i><span>${faq.q}</span></h3>
            <p class="text-sm text-secondary leading-relaxed mt-1">${faq.a}</p>
          </div>
        `).join('')}
      </div>
    </div>
  `;
  lucide.createIcons();
  const faqCards = document.querySelectorAll('.faq-in-view');
  if (faqCards.length) {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !('IntersectionObserver' in window)) {
      faqCards.forEach(el => el.classList.add('is-visible'));
    } else {
      const obs = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            obs.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12 });
      faqCards.forEach(el => obs.observe(el));
    }
  }
  if (typeof window.initMidnightNetwork === 'function') {
    window.initMidnightNetwork();
  }
}

function initLivingNetwork() {
  const canvas = document.getElementById('living-network-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rafId = null;
  let width = 0;
  let height = 0;

  const nodes = [
    { rx: 0.12, ry: 0.22 },
    { rx: 0.22, ry: 0.72 },
    { rx: 0.85, ry: 0.25 },
    { rx: 0.88, ry: 0.76 },
    { rx: 0.50, ry: 0.12 },
    { rx: 0.50, ry: 0.88 }
  ];

  const links = [
    [0, 4], [4, 2], [0, 1], [1, 5], [5, 3], [2, 3], [0, 2], [1, 3]
  ];

  const particles = links.map((link, i) => ({
    link,
    t: (i * 0.17) % 1,
    speed: 0.0008 + (i % 3) * 0.00025
  }));

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function quadPoint(p0, cp, p1, t) {
    const inv = 1 - t;
    return {
      x: inv * inv * p0.x + 2 * inv * t * cp.x + t * t * p1.x,
      y: inv * inv * p0.y + 2 * inv * t * cp.y + t * t * p1.y
    };
  }

  function draw(now) {
    if (!document.getElementById('living-network-canvas')) {
      if (rafId) cancelAnimationFrame(rafId);
      return;
    }

    ctx.clearRect(0, 0, width, height);
    const isLight = document.body.classList.contains('light');
    const lineAlpha = isLight ? 0.09 : 0.12;
    const nodeAlpha = isLight ? 0.22 : 0.30;
    const particleAlpha = isLight ? 0.45 : 0.65;

    // Subtle 14s ambient blue radial wave
    const wave = 0.5 + 0.5 * Math.sin((now || 0) / 2200);
    const grad = ctx.createRadialGradient(width * 0.5, height * 0.45, 20, width * 0.5, height * 0.45, Math.max(width, height) * 0.55);
    grad.addColorStop(0, `rgba(59, 130, 246, ${(isLight ? 0.03 : 0.05) + wave * 0.02})`);
    grad.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const pts = nodes.map(n => ({ x: n.rx * width, y: n.ry * height }));

    // Delicate curved connections
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(59, 130, 246, ${lineAlpha})`;
    links.forEach(([a, b], idx) => {
      const p0 = pts[a];
      const p1 = pts[b];
      const cp = {
        x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
        y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
      };
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(cp.x, cp.y, p1.x, p1.y);
      ctx.stroke();
    });

    // Subtle device nodes
    pts.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(59, 130, 246, ${nodeAlpha})`;
      ctx.fill();
    });

    // Slow-moving data particles along curves
    if (!reducedMotion) {
      particles.forEach((pt, idx) => {
        pt.t = (pt.t + pt.speed) % 1;
        const p0 = pts[pt.link[0]];
        const p1 = pts[pt.link[1]];
        const cp = {
          x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
          y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
        };
        const pos = quadPoint(p0, cp, p1, pt.t);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(96, 165, 250, ${particleAlpha})`;
        ctx.fill();
      });
      rafId = requestAnimationFrame(draw);
    }
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  draw(0);
}

function renderFeedbackPage() {
  appContainer.innerHTML = `
    <div class="max-w-md w-full mx-auto animate-fade-in flex flex-col gap-6">
      <a href="#/" class="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary hover:text-primary transition-colors w-fit">
        <i data-lucide="arrow-left" class="w-3.5 h-3.5"></i> Back to Home
      </a>
      <div class="text-center">
        <h1 class="text-2xl md:text-3xl font-extrabold text-primary tracking-tight">Send Feedback</h1>
        <p class="text-sm text-secondary mt-1">Spotted a bug? Want a feature? Tell us about it.</p>
      </div>

      <!-- Direct Contact Option -->
      <div class="glass-card noise-overlay rounded-2xl p-5 border border-brand-500/15 bg-brand-500/5 flex items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500/10 text-brand-400 shadow-inner-glow flex-shrink-0">
            <i data-lucide="send" class="w-5 h-5 animate-pulse"></i>
          </div>
          <div class="text-left">
            <h4 class="text-xs font-bold text-primary">Direct Feedback</h4>
            <p class="text-[10px] text-muted mt-0.5 leading-relaxed">Chat directly with the developer on Telegram.</p>
          </div>
        </div>
        <a href="https://t.me/flashbutlegendary" target="_blank" class="flex-shrink-0">
          <button class="inline-flex items-center justify-center font-bold rounded-xl text-xs px-4 py-2 bg-brand-500 hover:bg-brand-600 text-white shadow-glow-sm transition-all hover:shadow-glow">
            Open Chat
          </button>
        </a>
      </div>

      <div id="feedback-success" class="hidden glass-card noise-overlay rounded-2xl flex flex-col items-center gap-6 p-8 border border-emerald-500/10 bg-emerald-500/5">
        <div class="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-400">
          <i data-lucide="check-circle" class="w-7 h-7"></i>
        </div>
        <div>
          <h1 class="text-xl font-bold text-primary">Thank You!</h1>
          <p class="text-sm text-secondary leading-relaxed mt-2 text-center">
            Your feedback helps make Pastely better. We read every submission.
          </p>
        </div>
        <button onclick="window.location.hash = '#/'" class="w-full inline-flex items-center justify-center font-medium rounded-xl text-sm px-5 py-3 bg-brand-500 hover:bg-brand-600 text-white shadow-glow">
          Back to Home
        </button>
      </div>

      <form id="feedback-form">
        <div class="glass-card noise-overlay rounded-2xl p-6 md:p-8 flex flex-col gap-5">
          <div class="flex flex-col gap-1.5">
            <label class="text-xs font-semibold text-secondary tracking-wider uppercase ml-1">Category</label>
            <select id="feedback-category" class="input-base cursor-pointer" required>
              <option value="" disabled selected>Select category...</option>
              <option value="bug">Bug Report</option>
              <option value="feature">Feature Request</option>
              <option value="general">General Feedback</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div class="flex flex-col gap-1.5">
            <label class="text-xs font-semibold text-secondary tracking-wider uppercase ml-1">Email (Optional)</label>
            <input type="email" id="feedback-email" placeholder="your@email.com" class="input-base" />
          </div>

          <div class="flex flex-col gap-1.5">
            <label class="text-xs font-semibold text-secondary tracking-wider uppercase ml-1">Message</label>
            <textarea id="feedback-message" placeholder="What is on your mind?..." class="input-base min-h-[140px]" required></textarea>
          </div>

          <button type="submit" id="feedback-submit" class="w-full inline-flex items-center justify-center font-bold rounded-xl text-base py-4 bg-brand-500 hover:bg-brand-600 text-white shadow-glow gap-2 transition-colors min-h-[48px]">
            Submit Feedback <i data-lucide="send" class="w-4 h-4"></i>
          </button>
        </div>
      </form>
    </div>
  `;

  const form = document.getElementById('feedback-form');
  const success = document.getElementById('feedback-success');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = document.getElementById('feedback-submit');
    submitBtn.disabled = true;
    const oldHtml = submitBtn.innerHTML;
    submitBtn.innerHTML = '<span class="animate-pulse">Sending...</span>';

    const category = document.getElementById('feedback-category').value;
    const email = document.getElementById('feedback-email').value;
    const message = document.getElementById('feedback-message').value;

    try {
      const res = await fetch('https://formspree.io/f/xbdvgjey', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ category, email, message })
      });
      if (res.ok) {
        form.classList.add('hidden');
        success.classList.remove('hidden');
        lucide.createIcons();
      } else {
        throw new Error('Server error');
      }
    } catch (err) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = oldHtml;
      alert('Could not submit feedback at this time. Please contact us directly on Telegram.');
    }
  });

  lucide.createIcons();
  if (typeof window.initMidnightNetwork === 'function') {
    window.initMidnightNetwork();
  }
}

function initLivingNetwork() {
  const canvas = document.getElementById('living-network-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rafId = null;
  let width = 0;
  let height = 0;

  const nodes = [
    { rx: 0.12, ry: 0.22 },
    { rx: 0.22, ry: 0.72 },
    { rx: 0.85, ry: 0.25 },
    { rx: 0.88, ry: 0.76 },
    { rx: 0.50, ry: 0.12 },
    { rx: 0.50, ry: 0.88 }
  ];

  const links = [
    [0, 4], [4, 2], [0, 1], [1, 5], [5, 3], [2, 3], [0, 2], [1, 3]
  ];

  const particles = links.map((link, i) => ({
    link,
    t: (i * 0.17) % 1,
    speed: 0.0008 + (i % 3) * 0.00025
  }));

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function quadPoint(p0, cp, p1, t) {
    const inv = 1 - t;
    return {
      x: inv * inv * p0.x + 2 * inv * t * cp.x + t * t * p1.x,
      y: inv * inv * p0.y + 2 * inv * t * cp.y + t * t * p1.y
    };
  }

  function draw(now) {
    if (!document.getElementById('living-network-canvas')) {
      if (rafId) cancelAnimationFrame(rafId);
      return;
    }

    ctx.clearRect(0, 0, width, height);
    const isLight = document.body.classList.contains('light');
    const lineAlpha = isLight ? 0.09 : 0.12;
    const nodeAlpha = isLight ? 0.22 : 0.30;
    const particleAlpha = isLight ? 0.45 : 0.65;

    // Subtle 14s ambient blue radial wave
    const wave = 0.5 + 0.5 * Math.sin((now || 0) / 2200);
    const grad = ctx.createRadialGradient(width * 0.5, height * 0.45, 20, width * 0.5, height * 0.45, Math.max(width, height) * 0.55);
    grad.addColorStop(0, `rgba(59, 130, 246, ${(isLight ? 0.03 : 0.05) + wave * 0.02})`);
    grad.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const pts = nodes.map(n => ({ x: n.rx * width, y: n.ry * height }));

    // Delicate curved connections
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(59, 130, 246, ${lineAlpha})`;
    links.forEach(([a, b], idx) => {
      const p0 = pts[a];
      const p1 = pts[b];
      const cp = {
        x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
        y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
      };
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(cp.x, cp.y, p1.x, p1.y);
      ctx.stroke();
    });

    // Subtle device nodes
    pts.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(59, 130, 246, ${nodeAlpha})`;
      ctx.fill();
    });

    // Slow-moving data particles along curves
    if (!reducedMotion) {
      particles.forEach((pt, idx) => {
        pt.t = (pt.t + pt.speed) % 1;
        const p0 = pts[pt.link[0]];
        const p1 = pts[pt.link[1]];
        const cp = {
          x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
          y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
        };
        const pos = quadPoint(p0, cp, p1, pt.t);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(96, 165, 250, ${particleAlpha})`;
        ctx.fill();
      });
      rafId = requestAnimationFrame(draw);
    }
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  draw(0);
}

function renderSupportPage() {
  appContainer.innerHTML = `
    <div class="max-w-2xl w-full mx-auto text-center animate-fade-in flex flex-col gap-8 items-center">
      <a href="#/" class="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary hover:text-primary transition-colors w-fit self-start">
        <i data-lucide="arrow-left" class="w-3.5 h-3.5"></i> Back to Home
      </a>
      <div class="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-500 border border-amber-500/20 shadow-inner-glow">
        <i data-lucide="heart" class="w-8 h-8 fill-current"></i>
      </div>

      <div>
        <h1 class="text-3xl font-extrabold text-primary tracking-tight">Support Pastely</h1>
        <p class="text-sm text-secondary mt-2 max-w-md mx-auto leading-relaxed">
          If you really wanna support, please DM me on Telegram.
        </p>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full text-left">
        <div class="glass-card noise-overlay rounded-2xl p-6 flex flex-col gap-3">
          <h3 class="font-bold text-primary flex items-center gap-1.5">
            <i data-lucide="coffee" class="w-4 h-4 text-amber-400"></i> Keep it Free
          </h3>
          <p class="text-xs text-secondary leading-relaxed">
            Every donation pays for server hosting, domain renewal fees, and database operations.
          </p>
        </div>

        <div class="glass-card noise-overlay rounded-2xl p-6 flex flex-col gap-3">
          <h3 class="font-bold text-primary flex items-center gap-1.5">
            <i data-lucide="gift" class="w-4 h-4 text-brand-400"></i> Support Development
          </h3>
          <p class="text-xs text-secondary leading-relaxed">
            Help us add new features like file transfers, direct device tunnels, and browser extensions.
          </p>
        </div>
      </div>

      <div class="glass-card noise-overlay rounded-2xl w-full flex flex-col items-center gap-5 p-6 border-brand-500/10 bg-brand-500/5">
        <div class="flex items-center gap-2 text-sm text-primary font-bold">
          <i data-lucide="shield-check" class="w-5 h-5 text-emerald-400"></i> Fast & 100% Secure Transaction
        </div>
        <p class="text-xs text-secondary leading-relaxed max-w-md">
          Please support by directly contacting me using my Telegram link.
        </p>
        <a href="https://t.me/flashbutlegendary" target="_blank" rel="noopener noreferrer" class="w-full">
          <button class="w-full inline-flex items-center justify-center font-bold rounded-xl text-base py-4 bg-amber-500 hover:bg-amber-600 text-white shadow-glow">
            Contact on Telegram
          </button>
        </a>
      </div>
    </div>
  `;
  lucide.createIcons();
  if (typeof window.initMidnightNetwork === 'function') {
    window.initMidnightNetwork();
  }
}

function initLivingNetwork() {
  const canvas = document.getElementById('living-network-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rafId = null;
  let width = 0;
  let height = 0;

  const nodes = [
    { rx: 0.12, ry: 0.22 },
    { rx: 0.22, ry: 0.72 },
    { rx: 0.85, ry: 0.25 },
    { rx: 0.88, ry: 0.76 },
    { rx: 0.50, ry: 0.12 },
    { rx: 0.50, ry: 0.88 }
  ];

  const links = [
    [0, 4], [4, 2], [0, 1], [1, 5], [5, 3], [2, 3], [0, 2], [1, 3]
  ];

  const particles = links.map((link, i) => ({
    link,
    t: (i * 0.17) % 1,
    speed: 0.0008 + (i % 3) * 0.00025
  }));

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function quadPoint(p0, cp, p1, t) {
    const inv = 1 - t;
    return {
      x: inv * inv * p0.x + 2 * inv * t * cp.x + t * t * p1.x,
      y: inv * inv * p0.y + 2 * inv * t * cp.y + t * t * p1.y
    };
  }

  function draw(now) {
    if (!document.getElementById('living-network-canvas')) {
      if (rafId) cancelAnimationFrame(rafId);
      return;
    }

    ctx.clearRect(0, 0, width, height);
    const isLight = document.body.classList.contains('light');
    const lineAlpha = isLight ? 0.09 : 0.12;
    const nodeAlpha = isLight ? 0.22 : 0.30;
    const particleAlpha = isLight ? 0.45 : 0.65;

    // Subtle 14s ambient blue radial wave
    const wave = 0.5 + 0.5 * Math.sin((now || 0) / 2200);
    const grad = ctx.createRadialGradient(width * 0.5, height * 0.45, 20, width * 0.5, height * 0.45, Math.max(width, height) * 0.55);
    grad.addColorStop(0, `rgba(59, 130, 246, ${(isLight ? 0.03 : 0.05) + wave * 0.02})`);
    grad.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const pts = nodes.map(n => ({ x: n.rx * width, y: n.ry * height }));

    // Delicate curved connections
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(59, 130, 246, ${lineAlpha})`;
    links.forEach(([a, b], idx) => {
      const p0 = pts[a];
      const p1 = pts[b];
      const cp = {
        x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
        y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
      };
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(cp.x, cp.y, p1.x, p1.y);
      ctx.stroke();
    });

    // Subtle device nodes
    pts.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(59, 130, 246, ${nodeAlpha})`;
      ctx.fill();
    });

    // Slow-moving data particles along curves
    if (!reducedMotion) {
      particles.forEach((pt, idx) => {
        pt.t = (pt.t + pt.speed) % 1;
        const p0 = pts[pt.link[0]];
        const p1 = pts[pt.link[1]];
        const cp = {
          x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
          y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
        };
        const pos = quadPoint(p0, cp, p1, pt.t);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(96, 165, 250, ${particleAlpha})`;
        ctx.fill();
      });
      rafId = requestAnimationFrame(draw);
    }
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  draw(0);
}

// 15. About Page
function renderAboutPage() {
  appContainer.innerHTML = `
    <div class="max-w-3xl w-full mx-auto animate-fade-in flex flex-col gap-8">
      <a href="#/" class="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary hover:text-primary transition-colors w-fit">
        <i data-lucide="arrow-left" class="w-3.5 h-3.5" aria-hidden="true"></i> Back to Home
      </a>
      <div class="text-center">
        <h1 class="text-3xl font-extrabold text-primary tracking-tight">About Pastely</h1>
        <p class="text-sm text-secondary mt-1">An independent project built out of frustration.</p>
      </div>

      <div class="flex flex-col gap-5">
        <div class="glass-card noise-overlay rounded-2xl p-6 md:p-8 flex flex-col gap-4">
          <h2 class="text-lg font-bold text-primary flex items-center gap-2">
            <i data-lucide="user" class="w-5 h-5 text-brand-400" aria-hidden="true"></i> Why I built this
          </h2>
          <div class="text-sm text-secondary leading-relaxed space-y-3">
            <p>I kept running into the same problem: I was on my phone, had a link or a snippet I needed on my laptop, and had no easy way to get it there quickly.</p>
            <p>Emailing yourself feels wrong. AirDrop doesn&apos;t work cross-platform. Cloud clipboards require accounts. I just wanted to type a short code and have my text appear on another device.</p>
            <p>So I built Pastely. It took a weekend. Then I kept adding features &mdash; expiration, encryption, burn-after-read, QR codes &mdash; because they made sense.</p>
          </div>
        </div>

        <div class="glass-card noise-overlay rounded-2xl p-6 md:p-8 flex flex-col gap-4">
          <h2 class="text-lg font-bold text-primary flex items-center gap-2">
            <i data-lucide="target" class="w-5 h-5 text-brand-400" aria-hidden="true"></i> The goal
          </h2>
          <div class="text-sm text-secondary leading-relaxed space-y-3">
            <p>Pastely is intentionally minimal. It does one thing: moves text between devices. No accounts, no profiles, no social features.</p>
            <p>The encryption is real &mdash; AES-GCM-256 runs in your browser before anything leaves your device. The server only sees encrypted bytes. I can&apos;t read your pastes. Neither can anyone else.</p>
          </div>
        </div>

        <div class="glass-card noise-overlay rounded-2xl p-6 md:p-8 flex flex-col gap-4">
          <h2 class="text-lg font-bold text-primary flex items-center gap-2">
            <i data-lucide="code-2" class="w-5 h-5 text-brand-400" aria-hidden="true"></i> Technical stack
          </h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div class="bg-surface-200/50 border border-surface rounded-xl p-3">
              <div class="text-[10px] uppercase tracking-wider text-muted font-semibold mb-1">Frontend</div>
              <div class="text-sm text-secondary">Vanilla HTML, CSS, JavaScript<br />Hosted on Cloudflare Pages</div>
            </div>
            <div class="bg-surface-200/50 border border-surface rounded-xl p-3">
              <div class="text-[10px] uppercase tracking-wider text-muted font-semibold mb-1">Backend</div>
              <div class="text-sm text-secondary">Cloudflare Workers<br />Workers KV for storage</div>
            </div>
            <div class="bg-surface-200/50 border border-surface rounded-xl p-3">
              <div class="text-[10px] uppercase tracking-wider text-muted font-semibold mb-1">Encryption</div>
              <div class="text-sm text-secondary">Web Crypto API<br />AES-GCM-256 + PBKDF2</div>
            </div>
            <div class="bg-surface-200/50 border border-surface rounded-xl p-3">
              <div class="text-[10px] uppercase tracking-wider text-muted font-semibold mb-1">Open Source</div>
              <div class="text-sm text-secondary"><a href="https://github.com/flashbutlegendary/Pastely" target="_blank" class="text-brand-400 hover:underline">github.com/flashbutlegendary/Pastely</a></div>
            </div>
          </div>
        </div>

        <div class="glass-card noise-overlay rounded-2xl p-6 md:p-8 flex flex-col gap-4">
          <h2 class="text-lg font-bold text-primary flex items-center gap-2">
            <i data-lucide="map" class="w-5 h-5 text-brand-400" aria-hidden="true"></i> What&apos;s next
          </h2>
          <div class="text-sm text-secondary leading-relaxed space-y-2">
            <p>I&apos;m actively maintaining Pastely. Things I&apos;m thinking about:</p>
            <ul class="space-y-1 mt-2">
              <li class="flex items-center gap-2"><i data-lucide="circle-dot" class="w-3 h-3 text-muted" aria-hidden="true"></i>Browser extension for one-click sharing</li>
              <li class="flex items-center gap-2"><i data-lucide="circle-dot" class="w-3 h-3 text-muted" aria-hidden="true"></i>Direct device tunnels (WebRTC, no server)</li>
              <li class="flex items-center gap-2"><i data-lucide="circle-dot" class="w-3 h-3 text-muted" aria-hidden="true"></i>Small file support</li>
            </ul>
            <p class="mt-3">If you have ideas or found a bug, <a href="#/feedback" class="text-brand-400 hover:underline">send feedback</a> or reach me on <a href="https://t.me/flashbutlegendary" target="_blank" class="text-brand-400 hover:underline">Telegram</a>.</p>
          </div>
        </div>

        <div class="glass-card noise-overlay rounded-2xl p-5 border border-amber-500/10 bg-amber-500/5 flex items-center justify-between gap-4">
          <div>
            <p class="text-sm font-bold text-primary">Pastely is free to use.</p>
            <p class="text-xs text-secondary mt-0.5">Supporting development keeps it alive.</p>
          </div>
          <a href="#/support">
            <button class="inline-flex items-center justify-center font-bold rounded-xl text-xs px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-white transition-all min-h-[38px]">Support</button>
          </a>
        </div>
      </div>
    </div>
  `;
  lucide.createIcons();
  if (typeof window.initMidnightNetwork === 'function') {
    window.initMidnightNetwork();
  }
}

function initLivingNetwork() {
  const canvas = document.getElementById('living-network-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rafId = null;
  let width = 0;
  let height = 0;

  const nodes = [
    { rx: 0.12, ry: 0.22 },
    { rx: 0.22, ry: 0.72 },
    { rx: 0.85, ry: 0.25 },
    { rx: 0.88, ry: 0.76 },
    { rx: 0.50, ry: 0.12 },
    { rx: 0.50, ry: 0.88 }
  ];

  const links = [
    [0, 4], [4, 2], [0, 1], [1, 5], [5, 3], [2, 3], [0, 2], [1, 3]
  ];

  const particles = links.map((link, i) => ({
    link,
    t: (i * 0.17) % 1,
    speed: 0.0008 + (i % 3) * 0.00025
  }));

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function quadPoint(p0, cp, p1, t) {
    const inv = 1 - t;
    return {
      x: inv * inv * p0.x + 2 * inv * t * cp.x + t * t * p1.x,
      y: inv * inv * p0.y + 2 * inv * t * cp.y + t * t * p1.y
    };
  }

  function draw(now) {
    if (!document.getElementById('living-network-canvas')) {
      if (rafId) cancelAnimationFrame(rafId);
      return;
    }

    ctx.clearRect(0, 0, width, height);
    const isLight = document.body.classList.contains('light');
    const lineAlpha = isLight ? 0.09 : 0.12;
    const nodeAlpha = isLight ? 0.22 : 0.30;
    const particleAlpha = isLight ? 0.45 : 0.65;

    // Subtle 14s ambient blue radial wave
    const wave = 0.5 + 0.5 * Math.sin((now || 0) / 2200);
    const grad = ctx.createRadialGradient(width * 0.5, height * 0.45, 20, width * 0.5, height * 0.45, Math.max(width, height) * 0.55);
    grad.addColorStop(0, `rgba(59, 130, 246, ${(isLight ? 0.03 : 0.05) + wave * 0.02})`);
    grad.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const pts = nodes.map(n => ({ x: n.rx * width, y: n.ry * height }));

    // Delicate curved connections
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(59, 130, 246, ${lineAlpha})`;
    links.forEach(([a, b], idx) => {
      const p0 = pts[a];
      const p1 = pts[b];
      const cp = {
        x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
        y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
      };
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(cp.x, cp.y, p1.x, p1.y);
      ctx.stroke();
    });

    // Subtle device nodes
    pts.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(59, 130, 246, ${nodeAlpha})`;
      ctx.fill();
    });

    // Slow-moving data particles along curves
    if (!reducedMotion) {
      particles.forEach((pt, idx) => {
        pt.t = (pt.t + pt.speed) % 1;
        const p0 = pts[pt.link[0]];
        const p1 = pts[pt.link[1]];
        const cp = {
          x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
          y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
        };
        const pos = quadPoint(p0, cp, p1, pt.t);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(96, 165, 250, ${particleAlpha})`;
        ctx.fill();
      });
      rafId = requestAnimationFrame(draw);
    }
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  draw(0);
}

// 16. Privacy Policy Page
function renderPrivacyPage() {
  appContainer.innerHTML = `
    <div class="max-w-3xl w-full mx-auto animate-fade-in flex flex-col gap-8">
      <a href="#/" class="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary hover:text-primary transition-colors w-fit">
        <i data-lucide="arrow-left" class="w-3.5 h-3.5" aria-hidden="true"></i> Back to Home
      </a>
      <div class="text-center">
        <h1 class="text-3xl font-extrabold text-primary tracking-tight">Privacy Policy</h1>
        <p class="text-sm text-secondary mt-1">Last updated: July 2026. Plain language, no legalese.</p>
      </div>

      <div class="flex flex-col gap-5">
        <div class="glass-card noise-overlay rounded-2xl p-6 md:p-8 flex flex-col gap-3">
          <h2 class="text-base font-bold text-primary flex items-center gap-2"><i data-lucide="file-text" class="w-4 h-4 text-brand-400" aria-hidden="true"></i> What we collect</h2>
          <div class="text-sm text-secondary leading-relaxed space-y-2">
            <p><strong class="text-primary">Paste content:</strong> Stored as an encrypted payload on Cloudflare&apos;s infrastructure. If you used encryption, we literally cannot read it. If you did not, the raw text is stored until expiration.</p>
            <p><strong class="text-primary">Analytics:</strong> We use Microsoft Clarity to understand how people use Pastely (clicks, scrolls, session recordings). Clarity does not capture paste content.</p>
            <p><strong class="text-primary">Local Storage:</strong> Your paste history (codes, titles, expiry, delete tokens) is stored only in your browser. We do not have access to it.</p>
          </div>
        </div>

        <div class="glass-card noise-overlay rounded-2xl p-6 md:p-8 flex flex-col gap-3">
          <h2 class="text-base font-bold text-primary flex items-center gap-2"><i data-lucide="scan-text" class="w-4 h-4 text-brand-400" aria-hidden="true"></i> OCR & Image Processing</h2>
          <div class="text-sm text-secondary leading-relaxed space-y-2">
            <p><strong class="text-primary">100% Client-Side Processing:</strong> All Optical Character Recognition (OCR) is performed directly inside your browser using WebAssembly. Your images never leave your computer or mobile device and are never uploaded to any external server or AI cloud service.</p>
            <p><strong class="text-primary">No Image Storage:</strong> We do not store, log, cache, or retain your uploaded or camera-captured images on any server.</p>
            <p><strong class="text-primary">No Analytics on Extracted Text:</strong> Text recognized from your images is never collected or analyzed in analytics.</p>
          </div>
        </div>

        <div class="glass-card noise-overlay rounded-2xl p-6 md:p-8 flex flex-col gap-3">
          <h2 class="text-base font-bold text-primary flex items-center gap-2"><i data-lucide="shield-off" class="w-4 h-4 text-brand-400" aria-hidden="true"></i> What we do NOT collect</h2>
          <ul class="text-sm text-secondary leading-relaxed space-y-1">
            <li class="flex items-center gap-2"><i data-lucide="x" class="w-3.5 h-3.5 text-red-400 flex-shrink-0" aria-hidden="true"></i>No account information, names, or email addresses</li>
            <li class="flex items-center gap-2"><i data-lucide="x" class="w-3.5 h-3.5 text-red-400 flex-shrink-0" aria-hidden="true"></i>No IP address logging from paste creation/retrieval</li>
            <li class="flex items-center gap-2"><i data-lucide="x" class="w-3.5 h-3.5 text-red-400 flex-shrink-0" aria-hidden="true"></i>No cookies (except what Clarity may set)</li>
            <li class="flex items-center gap-2"><i data-lucide="x" class="w-3.5 h-3.5 text-red-400 flex-shrink-0" aria-hidden="true"></i>No selling of data to third parties, ever</li>
          </ul>
        </div>

        <div class="glass-card noise-overlay rounded-2xl p-6 md:p-8 flex flex-col gap-3">
          <h2 class="text-base font-bold text-primary flex items-center gap-2"><i data-lucide="server" class="w-4 h-4 text-brand-400" aria-hidden="true"></i> Infrastructure</h2>
          <p class="text-sm text-secondary leading-relaxed">Pastely runs on <strong class="text-primary">Cloudflare Pages and Workers</strong>. Cloudflare processes requests but does not log paste content.</p>
        </div>

        <div class="glass-card noise-overlay rounded-2xl p-6 md:p-8 flex flex-col gap-3">
          <h2 class="text-base font-bold text-primary flex items-center gap-2"><i data-lucide="mail" class="w-4 h-4 text-brand-400" aria-hidden="true"></i> Contact</h2>
          <p class="text-sm text-secondary leading-relaxed">Questions about privacy? Reach out on <a href="https://t.me/flashbutlegendary" target="_blank" class="text-brand-400 hover:underline">Telegram</a> or use the <a href="#/feedback" class="text-brand-400 hover:underline">feedback form</a>.</p>
        </div>
      </div>
    </div>
  `;
  lucide.createIcons();
  if (typeof window.initMidnightNetwork === 'function') {
    window.initMidnightNetwork();
  }
}

function initLivingNetwork() {
  const canvas = document.getElementById('living-network-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rafId = null;
  let width = 0;
  let height = 0;

  const nodes = [
    { rx: 0.12, ry: 0.22 },
    { rx: 0.22, ry: 0.72 },
    { rx: 0.85, ry: 0.25 },
    { rx: 0.88, ry: 0.76 },
    { rx: 0.50, ry: 0.12 },
    { rx: 0.50, ry: 0.88 }
  ];

  const links = [
    [0, 4], [4, 2], [0, 1], [1, 5], [5, 3], [2, 3], [0, 2], [1, 3]
  ];

  const particles = links.map((link, i) => ({
    link,
    t: (i * 0.17) % 1,
    speed: 0.0008 + (i % 3) * 0.00025
  }));

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function quadPoint(p0, cp, p1, t) {
    const inv = 1 - t;
    return {
      x: inv * inv * p0.x + 2 * inv * t * cp.x + t * t * p1.x,
      y: inv * inv * p0.y + 2 * inv * t * cp.y + t * t * p1.y
    };
  }

  function draw(now) {
    if (!document.getElementById('living-network-canvas')) {
      if (rafId) cancelAnimationFrame(rafId);
      return;
    }

    ctx.clearRect(0, 0, width, height);
    const isLight = document.body.classList.contains('light');
    const lineAlpha = isLight ? 0.09 : 0.12;
    const nodeAlpha = isLight ? 0.22 : 0.30;
    const particleAlpha = isLight ? 0.45 : 0.65;

    // Subtle 14s ambient blue radial wave
    const wave = 0.5 + 0.5 * Math.sin((now || 0) / 2200);
    const grad = ctx.createRadialGradient(width * 0.5, height * 0.45, 20, width * 0.5, height * 0.45, Math.max(width, height) * 0.55);
    grad.addColorStop(0, `rgba(59, 130, 246, ${(isLight ? 0.03 : 0.05) + wave * 0.02})`);
    grad.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const pts = nodes.map(n => ({ x: n.rx * width, y: n.ry * height }));

    // Delicate curved connections
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(59, 130, 246, ${lineAlpha})`;
    links.forEach(([a, b], idx) => {
      const p0 = pts[a];
      const p1 = pts[b];
      const cp = {
        x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
        y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
      };
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(cp.x, cp.y, p1.x, p1.y);
      ctx.stroke();
    });

    // Subtle device nodes
    pts.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(59, 130, 246, ${nodeAlpha})`;
      ctx.fill();
    });

    // Slow-moving data particles along curves
    if (!reducedMotion) {
      particles.forEach((pt, idx) => {
        pt.t = (pt.t + pt.speed) % 1;
        const p0 = pts[pt.link[0]];
        const p1 = pts[pt.link[1]];
        const cp = {
          x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
          y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
        };
        const pos = quadPoint(p0, cp, p1, pt.t);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(96, 165, 250, ${particleAlpha})`;
        ctx.fill();
      });
      rafId = requestAnimationFrame(draw);
    }
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  draw(0);
}

// 16b. Terms of Service Page
function renderTermsPage() {
  appContainer.innerHTML = `
    <div class="max-w-3xl w-full mx-auto animate-fade-in flex flex-col gap-8">
      <a href="#/" class="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary hover:text-primary transition-colors w-fit">
        <i data-lucide="arrow-left" class="w-3.5 h-3.5" aria-hidden="true"></i> Back to Home
      </a>
      <div class="text-center">
        <h1 class="text-3xl font-extrabold text-primary tracking-tight">Terms of Service</h1>
        <p class="text-sm text-secondary mt-1">Last updated: July 2026. Plain language.</p>
      </div>

      <div class="flex flex-col gap-5">
        <div class="glass-card noise-overlay rounded-2xl p-6 md:p-8 flex flex-col gap-3">
          <h2 class="text-base font-bold text-primary">Using Pastely</h2>
          <div class="text-sm text-secondary leading-relaxed space-y-2">
            <p>Pastely is a free public service. You may use it to transfer text between your own devices or share content with others. By using Pastely, you agree to these terms.</p>
          </div>
        </div>

        <div class="glass-card noise-overlay rounded-2xl p-6 md:p-8 flex flex-col gap-3 border border-red-500/10 bg-red-500/5">
          <h2 class="text-base font-bold text-primary flex items-center gap-2"><i data-lucide="shield-alert" class="w-4 h-4 text-red-400" aria-hidden="true"></i> Prohibited use</h2>
          <p class="text-sm text-secondary leading-relaxed font-semibold">Do not use Pastely to share:</p>
          <ul class="text-sm text-secondary space-y-1">
            <li class="flex items-center gap-2"><span class="text-red-400" aria-hidden="true">&bull;</span>Malware, phishing links, or malicious code</li>
            <li class="flex items-center gap-2"><span class="text-red-400" aria-hidden="true">&bull;</span>Illegal content of any kind</li>
            <li class="flex items-center gap-2"><span class="text-red-400" aria-hidden="true">&bull;</span>Spam or automated bulk content</li>
          </ul>
          <p class="text-sm text-secondary leading-relaxed mt-2">We reserve the right to delete any paste that violates these terms without notice.</p>
        </div>

        <div class="glass-card noise-overlay rounded-2xl p-6 md:p-8 flex flex-col gap-3">
          <h2 class="text-base font-bold text-primary">Availability</h2>
          <p class="text-sm text-secondary leading-relaxed">Pastely is provided as-is. We aim for high availability but make no uptime guarantees. Pastes may be lost in the event of a major infrastructure incident.</p>
        </div>

        <div class="glass-card noise-overlay rounded-2xl p-6 md:p-8 flex flex-col gap-3">
          <h2 class="text-base font-bold text-primary">Your responsibility</h2>
          <p class="text-sm text-secondary leading-relaxed">You are responsible for the content you share. For sensitive information, always use the encryption feature. Share codes responsibly &mdash; anyone with a code can retrieve the paste if it is unencrypted.</p>
        </div>

        <div class="glass-card noise-overlay rounded-2xl p-6 md:p-8 flex flex-col gap-3">
          <h2 class="text-base font-bold text-primary">Changes to these terms</h2>
          <p class="text-sm text-secondary leading-relaxed">Terms may change. We will update the date at the top of this page when they do. Continued use of Pastely constitutes acceptance of the updated terms.</p>
        </div>
      </div>
    </div>
  `;
  lucide.createIcons();
  if (typeof window.initMidnightNetwork === 'function') {
    window.initMidnightNetwork();
  }
}

function initLivingNetwork() {
  const canvas = document.getElementById('living-network-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rafId = null;
  let width = 0;
  let height = 0;

  const nodes = [
    { rx: 0.12, ry: 0.22 },
    { rx: 0.22, ry: 0.72 },
    { rx: 0.85, ry: 0.25 },
    { rx: 0.88, ry: 0.76 },
    { rx: 0.50, ry: 0.12 },
    { rx: 0.50, ry: 0.88 }
  ];

  const links = [
    [0, 4], [4, 2], [0, 1], [1, 5], [5, 3], [2, 3], [0, 2], [1, 3]
  ];

  const particles = links.map((link, i) => ({
    link,
    t: (i * 0.17) % 1,
    speed: 0.0008 + (i % 3) * 0.00025
  }));

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function quadPoint(p0, cp, p1, t) {
    const inv = 1 - t;
    return {
      x: inv * inv * p0.x + 2 * inv * t * cp.x + t * t * p1.x,
      y: inv * inv * p0.y + 2 * inv * t * cp.y + t * t * p1.y
    };
  }

  function draw(now) {
    if (!document.getElementById('living-network-canvas')) {
      if (rafId) cancelAnimationFrame(rafId);
      return;
    }

    ctx.clearRect(0, 0, width, height);
    const isLight = document.body.classList.contains('light');
    const lineAlpha = isLight ? 0.09 : 0.12;
    const nodeAlpha = isLight ? 0.22 : 0.30;
    const particleAlpha = isLight ? 0.45 : 0.65;

    // Subtle 14s ambient blue radial wave
    const wave = 0.5 + 0.5 * Math.sin((now || 0) / 2200);
    const grad = ctx.createRadialGradient(width * 0.5, height * 0.45, 20, width * 0.5, height * 0.45, Math.max(width, height) * 0.55);
    grad.addColorStop(0, `rgba(59, 130, 246, ${(isLight ? 0.03 : 0.05) + wave * 0.02})`);
    grad.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const pts = nodes.map(n => ({ x: n.rx * width, y: n.ry * height }));

    // Delicate curved connections
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(59, 130, 246, ${lineAlpha})`;
    links.forEach(([a, b], idx) => {
      const p0 = pts[a];
      const p1 = pts[b];
      const cp = {
        x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
        y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
      };
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(cp.x, cp.y, p1.x, p1.y);
      ctx.stroke();
    });

    // Subtle device nodes
    pts.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(59, 130, 246, ${nodeAlpha})`;
      ctx.fill();
    });

    // Slow-moving data particles along curves
    if (!reducedMotion) {
      particles.forEach((pt, idx) => {
        pt.t = (pt.t + pt.speed) % 1;
        const p0 = pts[pt.link[0]];
        const p1 = pts[pt.link[1]];
        const cp = {
          x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
          y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
        };
        const pos = quadPoint(p0, cp, p1, pt.t);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(96, 165, 250, ${particleAlpha})`;
        ctx.fill();
      });
      rafId = requestAnimationFrame(draw);
    }
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  draw(0);
}

function renderNotFoundPage() {
  appContainer.innerHTML = `
    <div class="max-w-md w-full mx-auto text-center animate-fade-in">
      <div class="glass-card noise-overlay rounded-2xl flex flex-col items-center gap-6 p-8 border border-surface-300">
        <div class="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-200 text-muted">
          <i data-lucide="help-circle" class="w-7 h-7"></i>
        </div>
        
        <div>
          <h1 class="text-xl font-bold text-primary">Page Not Found</h1>
          <p class="text-sm text-secondary leading-relaxed mt-2">
            The page you are looking for does not exist, has been moved, or contains a typo.
          </p>
        </div>

        <div class="flex flex-col gap-2 w-full">
          <button onclick="window.location.hash = '#/'" class="w-full inline-flex items-center justify-center font-medium rounded-xl text-sm px-5 py-3 bg-brand-500 hover:bg-brand-600 text-white shadow-glow">
            Back to Home
          </button>
          <button onclick="window.history.back()" class="w-full inline-flex items-center justify-center font-medium rounded-xl text-sm px-5 py-3 bg-transparent hover:bg-surface-200 text-secondary hover:text-primary">
            Go Back
          </button>
        </div>
      </div>
    </div>
  `;
  lucide.createIcons();
  if (typeof window.initMidnightNetwork === 'function') {
    window.initMidnightNetwork();
  }
}

function initLivingNetwork() {
  const canvas = document.getElementById('living-network-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rafId = null;
  let width = 0;
  let height = 0;

  const nodes = [
    { rx: 0.12, ry: 0.22 },
    { rx: 0.22, ry: 0.72 },
    { rx: 0.85, ry: 0.25 },
    { rx: 0.88, ry: 0.76 },
    { rx: 0.50, ry: 0.12 },
    { rx: 0.50, ry: 0.88 }
  ];

  const links = [
    [0, 4], [4, 2], [0, 1], [1, 5], [5, 3], [2, 3], [0, 2], [1, 3]
  ];

  const particles = links.map((link, i) => ({
    link,
    t: (i * 0.17) % 1,
    speed: 0.0008 + (i % 3) * 0.00025
  }));

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function quadPoint(p0, cp, p1, t) {
    const inv = 1 - t;
    return {
      x: inv * inv * p0.x + 2 * inv * t * cp.x + t * t * p1.x,
      y: inv * inv * p0.y + 2 * inv * t * cp.y + t * t * p1.y
    };
  }

  function draw(now) {
    if (!document.getElementById('living-network-canvas')) {
      if (rafId) cancelAnimationFrame(rafId);
      return;
    }

    ctx.clearRect(0, 0, width, height);
    const isLight = document.body.classList.contains('light');
    const lineAlpha = isLight ? 0.09 : 0.12;
    const nodeAlpha = isLight ? 0.22 : 0.30;
    const particleAlpha = isLight ? 0.45 : 0.65;

    // Subtle 14s ambient blue radial wave
    const wave = 0.5 + 0.5 * Math.sin((now || 0) / 2200);
    const grad = ctx.createRadialGradient(width * 0.5, height * 0.45, 20, width * 0.5, height * 0.45, Math.max(width, height) * 0.55);
    grad.addColorStop(0, `rgba(59, 130, 246, ${(isLight ? 0.03 : 0.05) + wave * 0.02})`);
    grad.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const pts = nodes.map(n => ({ x: n.rx * width, y: n.ry * height }));

    // Delicate curved connections
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(59, 130, 246, ${lineAlpha})`;
    links.forEach(([a, b], idx) => {
      const p0 = pts[a];
      const p1 = pts[b];
      const cp = {
        x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
        y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
      };
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(cp.x, cp.y, p1.x, p1.y);
      ctx.stroke();
    });

    // Subtle device nodes
    pts.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(59, 130, 246, ${nodeAlpha})`;
      ctx.fill();
    });

    // Slow-moving data particles along curves
    if (!reducedMotion) {
      particles.forEach((pt, idx) => {
        pt.t = (pt.t + pt.speed) % 1;
        const p0 = pts[pt.link[0]];
        const p1 = pts[pt.link[1]];
        const cp = {
          x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
          y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
        };
        const pos = quadPoint(p0, cp, p1, pt.t);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(96, 165, 250, ${particleAlpha})`;
        ctx.fill();
      });
      rafId = requestAnimationFrame(draw);
    }
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  draw(0);
}

// 17. Theme switcher
const body = document.body;
const themeToggle = document.getElementById('theme-toggle');
const themeToggleMobile = document.getElementById('theme-toggle-mobile');
const themeIcon = document.getElementById('theme-icon');
const themeIconMobile = document.getElementById('theme-icon-mobile');

function initTheme() {
  const saved = localStorage.getItem('theme') || 'light';
  setTheme(saved);
}

function setTheme(theme) {
  const html = document.documentElement;
  if (theme === 'light') {
    html.classList.remove('dark');
    html.classList.add('light');
    body.classList.remove('dark');
    body.classList.add('light');
    themeIcon.setAttribute('data-lucide', 'moon');
    themeIconMobile.setAttribute('data-lucide', 'moon');
  } else {
    html.classList.remove('light');
    html.classList.add('dark');
    body.classList.remove('light');
    body.classList.add('dark');
    themeIcon.setAttribute('data-lucide', 'sun');
    themeIconMobile.setAttribute('data-lucide', 'sun');
  }
  localStorage.setItem('theme', theme);
  lucide.createIcons();
  if (typeof window.initMidnightNetwork === 'function') {
    window.initMidnightNetwork();
  }
}

function initLivingNetwork() {
  const canvas = document.getElementById('living-network-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rafId = null;
  let width = 0;
  let height = 0;

  const nodes = [
    { rx: 0.12, ry: 0.22 },
    { rx: 0.22, ry: 0.72 },
    { rx: 0.85, ry: 0.25 },
    { rx: 0.88, ry: 0.76 },
    { rx: 0.50, ry: 0.12 },
    { rx: 0.50, ry: 0.88 }
  ];

  const links = [
    [0, 4], [4, 2], [0, 1], [1, 5], [5, 3], [2, 3], [0, 2], [1, 3]
  ];

  const particles = links.map((link, i) => ({
    link,
    t: (i * 0.17) % 1,
    speed: 0.0008 + (i % 3) * 0.00025
  }));

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function quadPoint(p0, cp, p1, t) {
    const inv = 1 - t;
    return {
      x: inv * inv * p0.x + 2 * inv * t * cp.x + t * t * p1.x,
      y: inv * inv * p0.y + 2 * inv * t * cp.y + t * t * p1.y
    };
  }

  function draw(now) {
    if (!document.getElementById('living-network-canvas')) {
      if (rafId) cancelAnimationFrame(rafId);
      return;
    }

    ctx.clearRect(0, 0, width, height);
    const isLight = document.body.classList.contains('light');
    const lineAlpha = isLight ? 0.09 : 0.12;
    const nodeAlpha = isLight ? 0.22 : 0.30;
    const particleAlpha = isLight ? 0.45 : 0.65;

    // Subtle 14s ambient blue radial wave
    const wave = 0.5 + 0.5 * Math.sin((now || 0) / 2200);
    const grad = ctx.createRadialGradient(width * 0.5, height * 0.45, 20, width * 0.5, height * 0.45, Math.max(width, height) * 0.55);
    grad.addColorStop(0, `rgba(59, 130, 246, ${(isLight ? 0.03 : 0.05) + wave * 0.02})`);
    grad.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const pts = nodes.map(n => ({ x: n.rx * width, y: n.ry * height }));

    // Delicate curved connections
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(59, 130, 246, ${lineAlpha})`;
    links.forEach(([a, b], idx) => {
      const p0 = pts[a];
      const p1 = pts[b];
      const cp = {
        x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
        y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
      };
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(cp.x, cp.y, p1.x, p1.y);
      ctx.stroke();
    });

    // Subtle device nodes
    pts.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(59, 130, 246, ${nodeAlpha})`;
      ctx.fill();
    });

    // Slow-moving data particles along curves
    if (!reducedMotion) {
      particles.forEach((pt, idx) => {
        pt.t = (pt.t + pt.speed) % 1;
        const p0 = pts[pt.link[0]];
        const p1 = pts[pt.link[1]];
        const cp = {
          x: (p0.x + p1.x) * 0.5 + (idx % 2 === 0 ? 30 : -30),
          y: (p0.y + p1.y) * 0.5 + (idx % 2 === 0 ? -25 : 25)
        };
        const pos = quadPoint(p0, cp, p1, pt.t);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(96, 165, 250, ${particleAlpha})`;
        ctx.fill();
      });
      rafId = requestAnimationFrame(draw);
    }
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  draw(0);
}

let themeTransitionTimer = null;
function toggleThemeWithTransition() {
  const html = document.documentElement;
  if (themeTransitionTimer) clearTimeout(themeTransitionTimer);
  html.classList.add('theme-transitioning');
  const isLight = body.classList.contains('light');
  setTheme(isLight ? 'dark' : 'light');
  themeTransitionTimer = setTimeout(() => {
    html.classList.remove('theme-transitioning');
    themeTransitionTimer = null;
  }, 200);
}

themeToggle.addEventListener('click', toggleThemeWithTransition);
themeToggleMobile.addEventListener('click', toggleThemeWithTransition);

// 18. Mobile Menu Toggle
const mobileMenuBtn = document.getElementById('mobile-menu-btn');
const mobileMenu = document.getElementById('mobile-menu');

function closeMobileMenu() {
  mobileMenu.classList.add('hidden');
  mobileMenuBtn.setAttribute('aria-expanded', 'false');
}

mobileMenuBtn.addEventListener('click', () => {
  const isHidden = mobileMenu.classList.toggle('hidden');
  mobileMenuBtn.setAttribute('aria-expanded', String(!isHidden));
});

mobileMenu.querySelectorAll('a').forEach(link => {
  link.addEventListener('click', closeMobileMenu);
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !mobileMenu.classList.contains('hidden')) {
    closeMobileMenu();
    mobileMenuBtn.focus();
  }
});

// 19. Support modal actions
document.getElementById('close-support-popup-x').addEventListener('click', () => {
  document.getElementById('support-popup').classList.add('hidden');
});

document.getElementById('close-support-popup-btn').addEventListener('click', () => {
  document.getElementById('support-popup').classList.add('hidden');
});

// 20. QR Modal Actions
const qrModal = document.getElementById('qr-modal');
document.getElementById('close-qr-modal-x').addEventListener('click', () => qrModal.classList.add('hidden'));
document.getElementById('close-qr-modal-btn').addEventListener('click', () => qrModal.classList.add('hidden'));
document.getElementById('qr-modal-backdrop').addEventListener('click', () => qrModal.classList.add('hidden'));

// 21. App Bootstrapping
document.getElementById('footer-year').innerText = new Date().getFullYear();
window.addEventListener('hashchange', renderApp);

function initScrollReveals() {
  const reveals = document.querySelectorAll('.reveal');
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('revealed');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.05 });
  reveals.forEach(r => observer.observe(r));
}

// 22. Keyboard Shortcuts Listener
window.addEventListener('keydown', (e) => {
  // ESC to close modals/popups
  if (e.key === 'Escape') {
    const qrModal = document.getElementById('qr-modal');
    if (qrModal && !qrModal.classList.contains('hidden')) {
      qrModal.classList.add('hidden');
      e.preventDefault();
    }
    const supportPopup = document.getElementById('support-popup');
    if (supportPopup && !supportPopup.classList.contains('hidden')) {
      supportPopup.classList.add('hidden');
      e.preventDefault();
    }
    const supportPopover = document.getElementById('custom-support-popover');
    if (supportPopover && !supportPopover.classList.contains('hidden')) {
      supportPopover.classList.add('hidden');
      const supportFabIcon = document.getElementById('support-fab-icon');
      if (supportFabIcon) supportFabIcon.setAttribute('data-lucide', 'heart');
      const supportFabText = document.getElementById('custom-support-fab')?.querySelector('span');
      if (supportFabText) supportFabText.innerText = 'Support Us';
      lucide.createIcons();
      e.preventDefault();
    }
  }

  // Ctrl + Enter to submit active forms
  if (e.ctrlKey && e.key === 'Enter') {
    const activeForm = document.querySelector('form');
    if (activeForm) {
      activeForm.requestSubmit();
      e.preventDefault();
    }
  }

  // Slash key (/) to focus inputs/textareas
  if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
    const textarea = document.getElementById('paste-content');
    const joinInput = document.getElementById('join-input');
    if (textarea) {
      textarea.focus();
      e.preventDefault();
    } else if (joinInput) {
      joinInput.focus();
      e.preventDefault();
    }
  }
});

// 23. Bookmark Toast Logic
const bookmarkToast = document.getElementById('bookmark-toast');
const closeBookmarkBtn = document.getElementById('close-bookmark-toast');

if (bookmarkToast && closeBookmarkBtn && !localStorage.getItem('pastely-bookmark-dismissed')) {
  setTimeout(() => {
    bookmarkToast.classList.remove('hidden');
  }, 1500);
}

if (closeBookmarkBtn) {
  closeBookmarkBtn.addEventListener('click', () => {
    bookmarkToast.classList.add('hidden');
    localStorage.setItem('pastely-bookmark-dismissed', 'true');
  });
}

// 24. Custom Support FAB Logic
const supportFab = document.getElementById('custom-support-fab');
const supportPopover = document.getElementById('custom-support-popover');
const supportFabIcon = document.getElementById('support-fab-icon');
const supportFabText = supportFab ? supportFab.querySelector('span') : null;

if (supportFab && supportPopover && supportFabIcon) {
  supportFab.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = !supportPopover.classList.contains('hidden');
    if (isOpen) {
      supportPopover.classList.add('hidden');
      supportFabIcon.setAttribute('data-lucide', 'heart');
      if (supportFabText) supportFabText.innerText = 'Support Us';
    } else {
      supportPopover.classList.remove('hidden');
      supportFabIcon.setAttribute('data-lucide', 'x');
      if (supportFabText) supportFabText.innerText = 'Close';
    }
    lucide.createIcons();
  });

  document.addEventListener('click', (e) => {
    if (!supportPopover.contains(e.target) && e.target !== supportFab) {
      supportPopover.classList.add('hidden');
      supportFabIcon.setAttribute('data-lucide', 'heart');
      if (supportFabText) supportFabText.innerText = 'Support Us';
      lucide.createIcons();
    }
  });
}

initTheme();
renderApp();

// Scroll Header Glassmorphism Transition
const mainNav = document.getElementById('main-nav');
window.addEventListener('scroll', () => {
  if (window.scrollY > 15) {
    mainNav.classList.remove('bg-transparent');
    mainNav.classList.add('bg-surface-50/75', 'backdrop-blur-md', 'shadow-sm');
  } else {
    mainNav.classList.remove('bg-surface-50/75', 'backdrop-blur-md', 'shadow-sm');
    mainNav.classList.add('bg-transparent');
  }
});

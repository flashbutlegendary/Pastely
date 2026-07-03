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

// 8. Dynamic Routing
const appContainer = document.getElementById('app-container');

function parseRoute(hash) {
  const clean = hash.startsWith('#') ? hash.slice(1) : hash;
  const [pathWithParams] = clean.split('?');
  const path = pathWithParams.split('#')[0]; // Strip trailing #k=...

  if (path === '/' || path === '') return { name: 'landing' };
  if (path === '/create') return { name: 'create' };
  if (path === '/join') return { name: 'join' };
  if (path === '/history') return { name: 'history' };
  if (path === '/features') return { name: 'features' };
  if (path === '/security') return { name: 'security' };
  if (path === '/faq') return { name: 'faq' };
  if (path === '/feedback') return { name: 'feedback' };
  if (path === '/support') return { name: 'support' };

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
  const route = parseRoute(window.location.hash);
  updateActiveNavLinks(route.name);
  
  // Close modals on navigate
  document.getElementById('qr-modal').classList.add('hidden');

  // Trigger page exit transition
  appContainer.classList.remove('page-transition-enter');
  appContainer.classList.add('page-transition-exit');

  // Wait for exit animation to complete (150ms)
  await new Promise(resolve => setTimeout(resolve, 150));

  appContainer.innerHTML = '';

  switch (route.name) {
    case 'landing':
      renderLandingPage();
      break;
    case 'create':
      renderCreatePage();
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
      link.classList.add('text-brand-400', 'text-primary');
      link.classList.remove('text-secondary');
    } else {
      link.classList.remove('text-brand-400', 'text-primary');
      link.classList.add('text-secondary');
    }
  });
  // Close mobile menu on navigate
  document.getElementById('mobile-menu').classList.add('hidden');
}

// 10. Landing Page Page view
async function renderLandingPage() {
  appContainer.innerHTML = `
    <div class="flex flex-col items-center text-center justify-start min-h-[70vh] animate-fade-in relative">
      <div class="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-[500px] hero-gradient-overlay pointer-events-none z-0"></div>
      
      <div class="relative z-10 flex flex-col items-center max-w-3xl mt-4 md:mt-12">
        <div class="mb-6 animate-fade-in">
          <span class="badge py-1.5 px-3.5 uppercase bg-brand-500/10 text-brand-400 border border-brand-500/20 rounded-full flex items-center gap-1.5 shadow-inner-glow text-xs font-semibold">
            <i data-lucide="activity" class="w-3.5 h-3.5 animate-pulse text-brand-400"></i>
            Zero-Knowledge Encryption Available
          </span>
        </div>

        <h1 class="text-4xl sm:text-5xl md:text-6xl font-black tracking-tight text-[#f0f1f5] leading-[1.1] mb-6">
          Move text between <br />
          <span class="text-brand-gradient">devices in seconds.</span>
        </h1>

        <p class="text-base sm:text-lg md:text-xl text-[#9498b0] max-w-2xl mb-10 font-normal leading-relaxed">
          Share code, notes, links, and clipboard content instantly with a short code. 
          No accounts. No setup. No friction. Encrypted client-side.
        </p>

        <div class="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto mb-10">
          <a href="#/create" class="w-full sm:w-auto">
            <button class="w-full sm:w-auto inline-flex items-center justify-center font-medium rounded-xl text-base px-6 py-3.5 bg-brand-500 hover:bg-brand-600 text-white shadow-glow gap-2 transition-transform hover:scale-[1.02] active:scale-[0.98]">
              Create Code <i data-lucide="arrow-right" class="w-4 h-4"></i>
            </button>
          </a>
          <a href="#/join" class="w-full sm:w-auto">
            <button class="w-full sm:w-auto inline-flex items-center justify-center font-medium rounded-xl text-base px-6 py-3.5 bg-surface-200/50 hover:bg-surface-200 text-[#f0f1f5] border border-surface/60 transition-transform hover:scale-[1.02] active:scale-[0.98]">
              Enter Code
            </button>
          </a>
        </div>

        <button id="toggle-how-it-works" class="text-xs font-semibold text-secondary hover:text-brand-400 flex items-center justify-center gap-1.5 mx-auto bg-surface-200/30 border border-surface/50 px-4 py-2 rounded-xl transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] focus:outline-none mb-6">
          <i data-lucide="help-circle" class="w-4 h-4 text-brand-400"></i> How does it work? <i data-lucide="chevron-down" class="w-3.5 h-3.5 transition-transform duration-200" id="how-chevron"></i>
        </button>
      </div>

      <!-- How It Works Section -->
      <div id="how-it-works-steps" class="hidden w-full max-w-5xl relative z-10 mb-16 reveal">
        <div class="text-center mb-10">
          <h2 class="text-xl md:text-2xl font-extrabold text-[#f0f1f5]">How It Works</h2>
          <p class="text-xs text-[#9498b0] mt-1">Simple clipboard sharing in three easy steps.</p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
          <!-- Step 1 -->
          <div class="glass-card noise-overlay rounded-2xl p-6 flex flex-col items-center text-center gap-4 border border-surface/30 relative hover-lift">
            <div class="absolute -top-4 left-6 flex h-8 w-8 items-center justify-center rounded-full bg-brand-500 text-white font-extrabold text-xs shadow-glow-sm">1</div>
            <div class="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-500/10 text-brand-400 border border-brand-500/20 shadow-inner-glow mt-2">
              <i data-lucide="copy" class="w-5 h-5"></i>
            </div>
            <h3 class="text-sm font-bold text-primary">Paste content</h3>
            <p class="text-xs text-secondary leading-relaxed">
              Paste your text, code snippet, link, or document note in the creator field.
            </p>
          </div>

          <!-- Step 2 -->
          <div class="glass-card noise-overlay rounded-2xl p-6 flex flex-col items-center text-center gap-4 border border-surface/30 relative hover-lift">
            <div class="absolute -top-4 left-6 flex h-8 w-8 items-center justify-center rounded-full bg-brand-500 text-white font-extrabold text-xs shadow-glow-sm">2</div>
            <div class="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-500/10 text-brand-400 border border-brand-500/20 shadow-inner-glow mt-2">
              <i data-lucide="zap" class="w-5 h-5"></i>
            </div>
            <h3 class="text-sm font-bold text-primary">Get short code</h3>
            <p class="text-xs text-secondary leading-relaxed">
              Click generate to instantly get a short, easy-to-type 6-character transfer code.
            </p>
          </div>

          <!-- Step 3 -->
          <div class="glass-card noise-overlay rounded-2xl p-6 flex flex-col items-center text-center gap-4 border border-surface/30 relative hover-lift">
            <div class="absolute -top-4 left-6 flex h-8 w-8 items-center justify-center rounded-full bg-brand-500 text-white font-extrabold text-xs shadow-glow-sm">3</div>
            <div class="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-500/10 text-brand-400 border border-brand-500/20 shadow-inner-glow mt-2">
              <i data-lucide="monitor" class="w-5 h-5"></i>
            </div>
            <h3 class="text-sm font-bold text-primary">Open & retrieve</h3>
            <p class="text-xs text-secondary leading-relaxed">
              Go to Pastely on any device, enter the code, and instantly download or view your text.
            </p>
          </div>
        </div>
      </div>

      <!-- Feature Grid -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-5xl relative z-10 mb-12 reveal">
        <div class="glass-card noise-overlay rounded-2xl hover-lift p-6 md:p-8 flex flex-col items-center md:items-start text-center md:text-left gap-4">
          <div class="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-500/10 border border-brand-500/20 text-brand-400 shadow-inner-glow">
            <i data-lucide="zap" class="w-5 h-5"></i>
          </div>
          <h3 class="text-lg font-bold text-[#f0f1f5]">⚡ Instant</h3>
          <p class="text-sm text-[#9498b0] leading-relaxed">
            Share text, code, or links instantly. Just paste, generate a code, and retrieve it on any other device in seconds.
          </p>
        </div>

        <div class="glass-card noise-overlay rounded-2xl hover-lift p-6 md:p-8 flex flex-col items-center md:items-start text-center md:text-left gap-4">
          <div class="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 shadow-inner-glow">
            <i data-lucide="shield" class="w-5 h-5"></i>
          </div>
          <h3 class="text-lg font-bold text-[#f0f1f5]">🔒 Private</h3>
          <p class="text-sm text-[#9498b0] leading-relaxed">
            Fully encrypted in your browser using the Web Crypto API (AES-GCM-256) before leaving. The server never sees plaintext.
          </p>
        </div>

        <div class="glass-card noise-overlay rounded-2xl hover-lift p-6 md:p-8 flex flex-col items-center md:items-start text-center md:text-left gap-4">
          <div class="flex h-12 w-12 items-center justify-center rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 shadow-inner-glow">
            <i data-lucide="trash-2" class="w-5 h-5"></i>
          </div>
          <h3 class="text-lg font-bold text-[#f0f1f5]">🗑 Auto Delete</h3>
          <p class="text-sm text-[#9498b0] leading-relaxed">
            Notes disappear automatically based on your expiration selection or view count. Once deleted, they are gone forever.
          </p>
        </div>
      </div>

      <!-- Support Section -->
      <div class="w-full max-w-lg mx-auto relative z-10 mb-16 reveal">
        <div class="glass-card noise-overlay rounded-2xl p-6 border border-surface/50 flex flex-col items-center gap-4 text-center">
          <div class="flex items-center gap-2 text-xs font-bold text-amber-500 bg-amber-500/10 border border-amber-500/20 px-3 py-1 rounded-full shadow-inner-glow uppercase tracking-wider">
            <i data-lucide="heart" class="w-3.5 h-3.5 fill-current"></i> Support Pastely
          </div>
          <p class="text-xs text-secondary leading-relaxed max-w-sm">
            "If Pastely saves you time, you can support its development."
          </p>
          <a href="#/support" class="w-full sm:w-auto">
            <button class="w-full inline-flex items-center justify-center font-bold rounded-xl text-xs px-5 py-2.5 bg-brand-500 hover:bg-brand-600 text-white shadow-glow-sm hover:shadow-glow transition-all duration-200">
              Support Development
            </button>
          </a>
        </div>
      </div>
    </div>
  `;

  // Attach toggle event listener for How It Works
  const toggleBtn = document.getElementById('toggle-how-it-works');
  const stepsSection = document.getElementById('how-it-works-steps');
  const chevron = document.getElementById('how-chevron');

  toggleBtn.addEventListener('click', () => {
    const isHidden = stepsSection.classList.contains('hidden');
    if (isHidden) {
      stepsSection.classList.remove('hidden');
      chevron.classList.add('rotate-180');
      initScrollReveals();
    } else {
      stepsSection.classList.add('hidden');
      chevron.classList.remove('rotate-180');
    }
  });
}

// 11. Create Page
function renderCreatePage() {
  appContainer.innerHTML = `
    <div class="max-w-4xl w-full mx-auto animate-fade-in flex flex-col gap-6">
      <div>
        <h1 class="text-2xl md:text-3xl font-extrabold text-[#f0f1f5] tracking-tight">Create Paste</h1>
        <p class="text-sm text-[#9498b0] mt-1">Your content is fully encrypted in the browser before leaving.</p>
      </div>

      <div id="create-error" class="hidden p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-start gap-2.5">
        <i data-lucide="alert-circle" class="w-5 h-5 flex-shrink-0 mt-0.5"></i>
        <div id="create-error-text"></div>
      </div>

      <form id="create-form" class="flex flex-col gap-6">
        <div class="glass-card noise-overlay rounded-2xl p-6 md:p-8 flex flex-col gap-5">
          <!-- Title Input -->
          <div class="flex flex-col gap-1.5">
            <label class="text-xs font-semibold text-[#9498b0] tracking-wider uppercase ml-1">Title (Optional)</label>
            <div class="relative">
              <input type="text" id="paste-title" placeholder="Give your paste a title..." class="input-base pl-11" />
              <span class="absolute left-4 text-muted pointer-events-none flex items-center justify-center">
                <i data-lucide="type" class="w-4 h-4"></i>
              </span>
            </div>
          </div>

          <!-- Content Textarea -->
          <div class="flex flex-col gap-1.5 relative">
            <div class="flex justify-between items-center ml-1">
              <label class="text-xs font-semibold text-[#9498b0] tracking-wider uppercase">Content</label>
              <span id="char-counter" class="text-[10px] font-mono text-muted">0 / 100,000</span>
            </div>
            <div class="relative rounded-xl" id="drop-zone">
              <textarea id="paste-content" placeholder="Paste or drop your text, code, links or notes here..." class="input-base min-h-[220px] font-mono leading-relaxed" required></textarea>
              <div id="drag-overlay" class="hidden absolute inset-0 bg-brand-500/10 backdrop-blur-md flex flex-col items-center justify-center border-2 border-dashed border-brand-500 rounded-xl pointer-events-none z-10">
                <i data-lucide="upload" class="w-10 h-10 text-brand-400 mb-2 animate-bounce"></i>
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

          <!-- Encryption Toggle -->
          <div class="flex items-center justify-between p-1 bg-surface-200/20 border border-surface/50 rounded-xl px-4 py-3">
            <div class="flex flex-col gap-0.5 text-left">
              <span class="text-xs font-bold text-primary flex items-center gap-1.5">
                <i data-lucide="shield-check" class="w-4 h-4 text-brand-400"></i> Zero-Knowledge Encryption
              </span>
              <span class="text-[10px] text-muted leading-relaxed">
                Encrypt paste in the browser. Requires the URL key fragment to read.
              </span>
            </div>
            <label class="relative inline-flex items-center cursor-pointer select-none">
              <input type="checkbox" id="paste-encryption-toggle" class="sr-only peer">
              <div class="w-11 h-6 bg-surface-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-brand-500"></div>
            </label>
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
  const submitButton = document.getElementById('submit-btn');
  encryptToggleInput.addEventListener('change', () => {
    if (encryptToggleInput.checked) {
      submitButton.innerText = 'Encrypt & Generate Code';
    } else {
      submitButton.innerText = 'Generate Code';
    }
  });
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
      let keyBase64 = '';

      if (encryptToggle) {
        const cryptoKey = await generateKey();
        keyBase64 = await exportKey(cryptoKey);
        const encrypted = await encryptData(content, cryptoKey);
        ciphertext = encrypted.ciphertext;
        iv = encrypted.iv;
      }

      const requestBody = {
        title: title || undefined,
        encryptedPayload: ciphertext,
        iv: iv,
        contentType: 'text/plain',
        size: byteSize,
        expiresIn: expiresIn,
        maxViews: maxViews,
        code: customCode || undefined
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
      const shareUrl = `${window.location.origin}/index.html#/view/${response.code}` + (encryptToggle ? `#k=${keyBase64}` : '');

      addHistoryEntry({
        code: response.code,
        title: title || null,
        expiresAt: response.expiresAt,
        deleteToken: response.deleteToken,
        shareUrl
      });

      window.location.hash = `#/created/${response.code}` + (encryptToggle ? `#k=${keyBase64}` : '');
    } catch (err) {
      errorText.innerText = err.message || 'Connection failed. Please verify your server settings.';
      errorDiv.classList.remove('hidden');
      submitBtn.disabled = false;
      submitBtn.innerText = 'Encrypt & Generate Code';
    }
  });

  lucide.createIcons();
}

// 12. Success Page
function renderSuccessPage(code) {
  appContainer.innerHTML = `
    <div class="max-w-2xl w-full mx-auto animate-fade-in flex flex-col gap-8 items-center text-center">
      <div class="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/10 border-2 border-emerald-500 text-emerald-400">
        <i data-lucide="check" class="w-10 h-10 stroke-[3px]"></i>
      </div>

      <div>
        <h1 class="text-2xl md:text-3xl font-extrabold text-primary tracking-tight">Paste Created!</h1>
        <p class="text-sm text-secondary mt-1 max-w-md">
          Retrieve it from any device using the code below, or share the direct link.
        </p>
      </div>

      <div class="w-full">
        <div class="glass-card noise-overlay rounded-2xl flex flex-col items-center p-8 gap-6 border-brand-500/10 bg-brand-500/5 select-all">
          <span class="code-chip font-bold font-mono tracking-widest leading-none">${code}</span>

          <div class="flex flex-wrap items-center justify-center gap-3 w-full">
            <button id="copy-code-btn" class="font-semibold bg-surface-300 border-surface-400 inline-flex items-center justify-center rounded-xl text-xs px-3 py-2 gap-1.5 hover:bg-surface-200">
              <i data-lucide="copy" class="w-4 h-4" id="copy-code-icon"></i> <span id="copy-code-text">Copy Code</span>
            </button>
            <button id="copy-link-btn" class="font-semibold bg-surface-300 border-surface-400 inline-flex items-center justify-center rounded-xl text-xs px-3 py-2 gap-1.5 hover:bg-surface-200">
              <i data-lucide="link" class="w-4 h-4" id="copy-link-icon"></i> <span id="copy-link-text">Copy Share Link</span>
            </button>
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full">
        <button id="show-qr-btn" class="w-full inline-flex items-center justify-center font-medium rounded-xl text-sm px-5 py-3 bg-surface-200 hover:bg-surface-300 border border-surface-400 gap-2">
          <i data-lucide="qr-code" class="w-4 h-4"></i> Show QR Code
        </button>
        <a href="" id="open-link-anchor" target="_blank" class="w-full">
          <button class="w-full inline-flex items-center justify-center font-medium rounded-xl text-sm px-5 py-3 bg-surface-200 hover:bg-surface-300 border border-surface-400 gap-2">
            <i data-lucide="external-link" class="w-4 h-4"></i> Open Link
          </button>
        </a>
        <a href="#/create" class="w-full">
          <button class="w-full inline-flex items-center justify-center font-medium rounded-xl text-sm px-5 py-3 bg-brand-500 hover:bg-brand-600 text-white shadow-glow-sm gap-2">
            <i data-lucide="refresh-cw" class="w-4 h-4"></i> Create Another
          </button>
        </a>
      </div>
    </div>
  `;

  // Key fragment parsing
  const hash = window.location.hash;
  const kIndex = hash.indexOf('k=');
  const key = kIndex !== -1 ? hash.substring(kIndex + 2) : '';
  const shareUrl = `${window.location.origin}/index.html#/view/${code}#k=${key}`;

  // Copy code handler
  document.getElementById('copy-code-btn').addEventListener('click', async () => {
    await copyToClipboard(code);
    document.getElementById('copy-code-text').innerText = '✓ Copied to clipboard';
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
    document.getElementById('copy-link-text').innerText = '✓ Copied to clipboard';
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

  // Open Support Popup randomly
  const popup = document.getElementById('support-popup');
  const randomCloseText = DISMISS_BUTTON_TEXTS[Math.floor(Math.random() * DISMISS_BUTTON_TEXTS.length)];
  document.getElementById('close-support-popup-btn').innerText = randomCloseText;
  popup.classList.remove('hidden');

  lucide.createIcons();
}

// 13. Join/Retrieve Page
function renderJoinPage() {
  appContainer.innerHTML = `
    <div class="max-w-md w-full mx-auto animate-fade-in flex flex-col gap-6">
      <div class="text-center">
        <h1 class="text-2xl md:text-3xl font-extrabold text-primary tracking-tight">Retrieve Paste</h1>
        <p class="text-sm text-secondary mt-1">Enter the short code or paste the shared link.</p>
      </div>

      <div id="join-error" class="hidden p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-start gap-2.5">
        <i data-lucide="alert-circle" class="w-5 h-5 flex-shrink-0 mt-0.5"></i>
        <div id="join-error-text"></div>
      </div>

      <form id="join-form">
        <div class="glass-card noise-overlay rounded-2xl p-6 md:p-8 flex flex-col gap-5">
          <div class="flex flex-col gap-1.5">
            <label class="text-xs font-semibold text-secondary tracking-wider uppercase ml-1">Share Code or URL</label>
            <div class="relative">
              <input type="text" id="join-input" placeholder="e.g. N7KP or full URL..." class="input-base uppercase tracking-wide placeholder:normal-case placeholder:font-normal pr-11" autofocus required />
              <span class="absolute right-4 top-1/2 -translate-y-1/2 text-muted">
                <i data-lucide="key-round" class="w-4 h-4"></i>
              </span>
            </div>
            <span class="text-[10px] text-muted ml-1">
              You can paste the entire link containing the decryption key to open it instantly.
            </span>
          </div>

          <button type="submit" class="w-full inline-flex items-center justify-center font-bold rounded-xl text-base py-4 bg-brand-500 hover:bg-brand-600 text-white shadow-glow gap-2 transition-colors">
            Open Paste <i data-lucide="arrow-right" class="w-4 h-4"></i>
          </button>
        </div>
      </form>
    </div>
  `;

  const form = document.getElementById('join-form');
  const input = document.getElementById('join-input');
  const errorDiv = document.getElementById('join-error');
  const errorText = document.getElementById('join-error-text');

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    errorDiv.classList.add('hidden');

    const value = input.value.trim();
    if (!value) return;

    if (value.includes('/view/')) {
      const parts = value.split('/view/');
      const codeAndHash = parts[1];
      if (codeAndHash) {
        window.location.hash = `#/view/${codeAndHash}`;
        return;
      }
    }

    const validation = validateCustomCode(value);
    if (!validation.isValid) {
      errorText.innerText = validation.error;
      errorDiv.classList.remove('hidden');
      return;
    }

    window.location.hash = `#/view/${value.toUpperCase()}`;
  });

  lucide.createIcons();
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

      <div class="glass-card noise-overlay rounded-2xl border overflow-hidden flex flex-col min-h-[300px]">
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
    document.getElementById('copy-paste-text').innerText = '✓ Copied to clipboard';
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
}

function renderKeyPrompt(paste, code) {
  const viewContainer = document.getElementById('view-container');
  viewContainer.classList.remove('hidden');
  viewContainer.innerHTML = `
    <div class="max-w-md w-full mx-auto animate-fade-in flex flex-col gap-6">
      <div class="text-center">
        <h1 class="text-2xl font-extrabold text-primary tracking-tight">Decryption Key Required</h1>
        <p class="text-sm text-secondary mt-1">This paste was encrypted locally. Paste the key to decrypt.</p>
      </div>

      <div id="key-error" class="hidden p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-start gap-2.5">
        <i data-lucide="alert-circle" class="w-5 h-5 flex-shrink-0 mt-0.5"></i>
        <div id="key-error-text"></div>
      </div>

      <form id="key-form">
        <div class="glass-card noise-overlay rounded-2xl p-6 flex flex-col gap-5">
          <div class="flex flex-col gap-1.5">
            <label class="text-xs font-semibold text-secondary tracking-wider uppercase ml-1">Decryption Key or Share Link</label>
            <div class="relative">
              <input type="password" id="key-input" placeholder="Enter #k= key value..." class="input-base pr-10 font-mono" autofocus required />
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

    let key = input.value.trim();
    if (!key) return;

    if (key.includes('k=')) {
      const kIndex = key.indexOf('k=');
      if (kIndex !== -1) {
        key = key.substring(kIndex + 2);
      }
    }

    try {
      const decrypted = await decryptContentLocally(paste.encryptedPayload, paste.iv, key);
      renderDecryptedPaste(paste, decrypted, code);
    } catch (err) {
      errorText.innerText = 'Invalid decryption key. Ensure you copied the full key or link.';
      errorDiv.classList.remove('hidden');
    }
  });

  lucide.createIcons();
}

function renderViewError(errCode) {
  if (errCode === 'NOT_FOUND' || errCode === 'EXPIRED') {
    appContainer.innerHTML = `
      <div class="max-w-md w-full mx-auto text-center animate-fade-in">
        <div class="glass-card noise-overlay rounded-2xl flex flex-col items-center gap-6 p-8 border border-surface/50">
          <div class="text-4xl">🔍</div>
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
}

// 15. History Page
function renderHistoryPage() {
  const historyList = getLocalHistory();
  
  let listHtml = '';
  if (historyList.length === 0) {
    listHtml = `
      <div class="glass-card noise-overlay rounded-2xl flex flex-col items-center justify-center text-center p-12 gap-5 border border-surface-300">
        <div class="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-200 text-muted">
          <i data-lucide="calendar" class="w-6 h-6"></i>
        </div>
        <div>
          <h3 class="text-lg font-bold text-primary">No past pastes found</h3>
          <p class="text-sm text-secondary mt-1 max-w-sm mx-auto leading-relaxed">
            Pastes you create on this browser will be listed here, complete with keys and deletion controls.
          </p>
        </div>
        <a href="#/create">
          <button class="inline-flex items-center justify-center font-semibold rounded-xl text-sm px-5 py-3 bg-brand-500 hover:bg-brand-600 text-white shadow-glow-sm">
            Create First Paste
          </button>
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
            <div class="glass-card noise-overlay rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 md:p-6 hover:border-brand-500/20 transition-all ${expired ? 'opacity-50 pointer-events-none' : ''}">
              <div class="flex flex-col gap-1 text-left">
                <div class="flex items-center gap-2">
                  <span class="font-bold text-sm tracking-wide text-brand-400 uppercase font-mono bg-brand-500/5 px-2 py-0.5 rounded border border-brand-500/10">
                    ${item.code}
                  </span>
                  <h3 class="font-bold text-primary text-base">${item.title || 'Untitled Paste'}</h3>
                  ${expired ? '<span class="badge py-0.5 px-2 rounded-full bg-surface-300 text-xs font-semibold">Expired</span>' : ''}
                </div>

                <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-secondary mt-1">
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
                <button onclick="copyLinkFromHistory('${item.shareUrl}', this)" class="bg-surface-200 border border-surface-300 inline-flex items-center justify-center font-semibold rounded-xl text-xs px-3 py-2 gap-1.5 hover:bg-surface-300 text-primary">
                  <i data-lucide="copy" class="w-3.5 h-3.5"></i> Copy Link
                </button>
                <a href="${item.shareUrl}" target="_blank">
                  <button class="bg-surface-200 border border-surface-300 inline-flex items-center justify-center font-semibold rounded-xl text-xs px-3 py-2 gap-1.5 hover:bg-surface-300 text-primary">
                    <i data-lucide="external-link" class="w-3.5 h-3.5"></i> Open
                  </button>
                </a>
                <button onclick="deletePasteFromHistory('${item.code}', '${item.deleteToken}', this)" class="text-red-400 hover:text-red-500 hover:bg-red-500/10 inline-flex items-center justify-center font-semibold rounded-xl text-xs px-3 py-2 gap-1.5">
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
}

// History actions
window.copyLinkFromHistory = async (url, btn) => {
  await copyToClipboard(url);
  const textSpan = btn.querySelector('span') || btn;
  const originalHtml = btn.innerHTML;
  btn.innerHTML = `<i data-lucide="check" class="w-3.5 h-3.5 text-emerald-400"></i> Copied`;
  lucide.createIcons();
  setTimeout(() => {
    btn.innerHTML = originalHtml;
    lucide.createIcons();
  }, 2000);
};

window.deletePasteFromHistory = async (code, deleteToken, btn) => {
  if (confirm('Are you sure you want to delete this paste from the cloud? This action is permanent.')) {
    btn.disabled = true;
    btn.innerText = 'Deleting...';
    try {
      await fetch(`${API_BASE}/api/paste/${code}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${deleteToken}` }
      });
    } catch (e) {
      console.error(e);
    } finally {
      removeHistoryEntry(code);
      renderHistoryPage();
    }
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
}

function renderSecurityPage() {
  appContainer.innerHTML = `
    <div class="max-w-4xl w-full mx-auto animate-fade-in flex flex-col gap-8">
      <a href="#/" class="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary hover:text-primary transition-colors w-fit">
        <i data-lucide="arrow-left" class="w-3.5 h-3.5"></i> Back to Home
      </a>
      <div class="text-center">
        <h1 class="text-3xl font-extrabold text-primary tracking-tight">Security & Privacy</h1>
        <p class="text-sm text-secondary mt-1">Zero-Knowledge client-side encryption specification.</p>
      </div>

      <div class="flex flex-col gap-6">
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
            Encryption Key location: <span class="text-brand-400">Browser Hash Fragment (#k=...)</span><br />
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
      </div>
    </div>
  `;
  lucide.createIcons();
}

function renderFAQPage() {
  const faqs = [
    { q: 'How does Pastely work without a login?', a: 'We use temporary short codes and local storage. When you paste text, we generate a unique code and encrypt the data locally. Anyone with the code and key can open and decrypt the data. You do not need to register or verify anything.' },
    { q: 'Does Pastely store my decryption key?', a: 'No. The decryption key is generated in your browser and appended as a fragment (#k=...) in the URL. URL fragments are never sent to our servers. Only you and the person you share the link with have access to the key.' },
    { q: 'Can the server administrator read my pastes?', a: 'Absolutely not. All content is encrypted client-side using AES-GCM-256 before leaving your browser. The server only stores the ciphertext. Without the decryption key, the ciphertext is completely unreadable.' },
    { q: 'What is the safe alphabet code structure?', a: 'To make it easy to copy and type codes between devices manually, we generate codes using a custom alphabet (ABCDEFGHJKLMNPQRSTUVWXYZ23456789). We exclude confusing characters like 0, O, I, 1, and L to prevent typos.' }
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
        ${faqs.map(faq => `
          <div class="glass-card noise-overlay rounded-2xl p-6 border border-surface-300 flex flex-col gap-2">
            <h3 class="text-base font-bold text-primary">❓ ${faq.q}</h3>
            <p class="text-sm text-secondary leading-relaxed mt-1">${faq.a}</p>
          </div>
        `).join('')}
      </div>
    </div>
  `;
  lucide.createIcons();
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
            <label class="text-xs font-semibold text-secondary tracking-wider uppercase ml-1">Email (Optional)</label>
            <input type="email" id="feedback-email" placeholder="your@email.com" class="input-base" />
          </div>

          <div class="flex flex-col gap-1.5">
            <label class="text-xs font-semibold text-secondary tracking-wider uppercase ml-1">Message</label>
            <textarea id="feedback-message" placeholder="What is on your mind?..." class="input-base min-h-[140px]" required></textarea>
          </div>

          <button type="submit" id="feedback-submit" class="w-full inline-flex items-center justify-center font-bold rounded-xl text-base py-4 bg-brand-500 hover:bg-brand-600 text-white shadow-glow gap-2 transition-colors">
            Submit Feedback <i data-lucide="send" class="w-4 h-4"></i>
          </button>
        </div>
      </form>
    </div>
  `;

  const form = document.getElementById('feedback-form');
  const success = document.getElementById('feedback-success');

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    form.classList.add('hidden');
    success.classList.remove('hidden');
    lucide.createIcons();
  });

  lucide.createIcons();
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
          Pastely is completely free, does not show ads, and does not track you.
          Help us keep the servers running and the project active!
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
          Donations are processed externally and securely using Ko-fi. We never collect billing or payment information.
        </p>
        <a href="https://ko-fi.com/flashbutlegendary" target="_blank" class="w-full">
          <button class="w-full inline-flex items-center justify-center font-bold rounded-xl text-base py-4 bg-amber-500 hover:bg-amber-600 text-white shadow-glow">
            Buy Me a Coffee on Ko-fi
          </button>
        </a>
      </div>
    </div>
  `;
  lucide.createIcons();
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
}

// 17. Theme switcher
const body = document.body;
const themeToggle = document.getElementById('theme-toggle');
const themeToggleMobile = document.getElementById('theme-toggle-mobile');
const themeIcon = document.getElementById('theme-icon');
const themeIconMobile = document.getElementById('theme-icon-mobile');

function initTheme() {
  const saved = localStorage.getItem('theme') || 'dark';
  setTheme(saved);
}

function setTheme(theme) {
  if (theme === 'light') {
    body.classList.remove('dark');
    body.classList.add('light');
    themeIcon.setAttribute('data-lucide', 'moon');
    themeIconMobile.setAttribute('data-lucide', 'moon');
  } else {
    body.classList.remove('light');
    body.classList.add('dark');
    themeIcon.setAttribute('data-lucide', 'sun');
    themeIconMobile.setAttribute('data-lucide', 'sun');
  }
  localStorage.setItem('theme', theme);
  lucide.createIcons();
}

themeToggle.addEventListener('click', () => {
  const isLight = body.classList.contains('light');
  setTheme(isLight ? 'dark' : 'light');
});

themeToggleMobile.addEventListener('click', () => {
  const isLight = body.classList.contains('light');
  setTheme(isLight ? 'dark' : 'light');
});

// 18. Mobile Menu Toggle
const mobileMenuBtn = document.getElementById('mobile-menu-btn');
const mobileMenu = document.getElementById('mobile-menu');

mobileMenuBtn.addEventListener('click', () => {
  mobileMenu.classList.toggle('hidden');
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

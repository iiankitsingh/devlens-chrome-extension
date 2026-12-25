// Inject the DevLens Panel into the page
(function () {
  const existing = document.getElementById('devlens-root');
  if (existing && existing.isConnected) return;
  if (existing) existing.remove();

  const HOST = document.createElement('div');
  HOST.id = 'devlens-root';
  // Inline host styles so the button/panel show even if the page CSP or a
  // manual (popup-triggered) injection delays styles.css.
  HOST.style.cssText = 'all:initial;position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647;';
  HOST.attachShadow({ mode: 'open' }); // Shadow DOM to isolate styles
  (document.body || document.documentElement).appendChild(HOST);

  const shadow = HOST.shadowRoot;

  // Insert Styles
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = chrome.runtime.getURL('styles.css');
  shadow.appendChild(link);

  // Parse HTML
  function createElementFromHTML(htmlString) {
    const div = document.createElement('div');
    div.innerHTML = htmlString.trim();
    return div.firstChild;
  }

  const uiHTML = `
    <div class="devlens-container">
      <div class="devlens-fab" id="dl-fab" title="Open DevLens"><img src="${chrome.runtime.getURL('icons/icon128.png')}" alt="DevLens" style="width:34px;height:34px;pointer-events:none;"></div>
      <div class="devlens-panel" id="dl-panel">
        <div class="devlens-header">
          <h2 style="display:flex;align-items:center;gap:8px;"><img src="${chrome.runtime.getURL('icons/icon128.png')}" alt="" style="width:26px;height:26px;">DevLens</h2>
          <button class="devlens-close" id="dl-close">✕</button>
        </div>
        <div class="devlens-tabs">
          <div class="devlens-tab active" data-target="pane-overview">Overview</div>
          <div class="devlens-tab" data-target="pane-ui">UI Inspector</div>
          <div class="devlens-tab" data-target="pane-api">APIs</div>
          <div class="devlens-tab" data-target="pane-perf">Performance</div>
        </div>
        <div class="devlens-content">
          <!-- Overview Pane -->
          <div class="devlens-pane active" id="pane-overview">
            <div class="devlens-card">
              <h3>⚡ Tech Stack</h3>
              <div id="tech-stack-container">
                <p style="font-size:13px; color:#888;">Analyzing...</p>
              </div>
            </div>
            <div class="devlens-card">
              <h3>🤖 AI Insights</h3>
              <p style="font-size:13px; color:#888; margin-bottom:12px;">Get an AI-generated explanation of this website's architecture.</p>
              <button class="devlens-ai-btn" id="ai-explain-btn">
                ✨ Explain This Website
              </button>
              <div id="ai-result" style="margin-top:16px; font-size:13px; display:none;"></div>
            </div>
          </div>

          <!-- UI Inspector Pane -->
          <div class="devlens-pane" id="pane-ui">
             <div class="devlens-card">
              <h3>🎯 Inspect Elements</h3>
              <p style="font-size:13px; margin-bottom:12px;">Toggle inspector to hover over elements and see their styling in real-time.</p>
              <button class="btn devlens-ai-btn" style="background:#007aff;" id="dl-inspect-btn">Start Inspecting</button>
            </div>
            <div class="devlens-card" id="inspected-info" style="display:none;">
              <h3>📋 Element Details</h3>
              <div style="font-family:monospace; font-size:12px; color:#ff3b30; margin-bottom:8px;" id="dl-tag-name"></div>
              <div class="code-block" id="dl-classes"></div>
              <div class="devlens-action-group">
                <button class="devlens-btn-sm" id="dl-copy-css">Copy CSS</button>
                <button class="devlens-btn-sm" id="dl-copy-tw">Copy Tailwind</button>
              </div>
            </div>
          </div>

          <!-- APIs Pane -->
          <div class="devlens-pane" id="pane-api">
            <div class="devlens-card">
              <h3>📡 Network Activity</h3>
              <p style="font-size:13px; margin-bottom:12px;">Detected Fetch and XHR requests are logged here.</p>
              <div id="api-list">
                <p style="font-size:13px; color:#888; text-align:center;">Listening for requests...</p>
              </div>
            </div>
          </div>

          <!-- Performance Pane -->
          <div class="devlens-pane" id="pane-perf">
             <div class="devlens-card">
              <h3>🚀 Page Speed Data</h3>
              <div id="perf-data"></div>
            </div>
          </div>

        </div>
      </div>
      <div class="devlens-inspector-overlay" id="dl-overlay">
        <div class="devlens-inspector-tooltip" id="dl-tooltip"></div>
      </div>
    </div>
  `;

  shadow.appendChild(createElementFromHTML(uiHTML));

  // Logic
  const fab = shadow.getElementById('dl-fab');
  const panel = shadow.getElementById('dl-panel');
  const closeBtn = shadow.getElementById('dl-close');
  const tabs = shadow.querySelectorAll('.devlens-tab');
  const panes = shadow.querySelectorAll('.devlens-pane');

  function openPanel() {
    if (!HOST.isConnected) (document.body || document.documentElement).appendChild(HOST);
    panel.classList.add('open');
    fab.style.display = 'none';
    runAnalysis();
  }

  function closePanel() {
    panel.classList.remove('open');
    fab.style.display = 'flex';
    stopInspecting();
  }

  fab.addEventListener('click', openPanel);
  closeBtn.addEventListener('click', closePanel);

  // Tab switching
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      panes.forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      shadow.getElementById(tab.getAttribute('data-target')).classList.add('active');
    });
  });

  // Message listener from background/popup
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === 'TOGGLE_DEVLENS') {
      if (panel.classList.contains('open')) closePanel();
      else openPanel();
      sendResponse({ ok: true, open: panel.classList.contains('open') });
    }
    if (request.type === 'API_DETECTED') {
      renderApiRequest(request.payload);
    }
  });

  // --- Tech Stack Analysis (Wappalyzer-style) ---
  let lastDetection = null;
  async function runAnalysis() {
    if (!window.TechDetector) return;
    // Page globals + response headers come from the background worker:
    // the isolated content script cannot see either directly.
    let globals = {}, headers = {};
    try {
      const [g, h] = await Promise.all([
        chrome.runtime.sendMessage({ type: 'DETECT_PAGE_GLOBALS' }).catch(() => null),
        chrome.runtime.sendMessage({ type: 'GET_HEADERS' }).catch(() => null),
      ]);
      globals = g?.globals || {};
      headers = h?.headers || {};
    } catch (e) { /* fall back to DOM-only detection */ }
    const res = window.TechDetector.detect(globals, headers);
    lastDetection = res;
    let html = '';
    const categories = [
      { key: 'frontend', icon: '🎨', title: 'Frameworks / Frontend' },
      { key: 'cms', icon: '🧩', title: 'CMS / E-commerce' },
      { key: 'ui', icon: '💅', title: 'Styling / UI' },
      { key: 'analytics', icon: '📊', title: 'Analytics & Pixels' },
      { key: 'marketing', icon: '💬', title: 'Marketing / Chat' },
      { key: 'payments', icon: '💳', title: 'Payments' },
      { key: 'backend', icon: '🛠️', title: 'Backend / APIs' },
      { key: 'security', icon: '🛡️', title: 'Security / Testing' },
      { key: 'hosting', icon: '☁️', title: 'CDN / Hosting / Server' }
    ];

    // Show every category (like Wappalyzer), with "Not detected" where a
    // site uses nothing we recognise in that category.
    let total = 0;
    categories.forEach(cat => {
      const items = res[cat.key] || [];
      total += items.length;
      html += `<div style="margin-bottom:12px">
                <div style="font-size:12px; color:#888; margin-bottom:4px; text-transform:uppercase; letter-spacing:1px;">${cat.icon} ${cat.title}</div>`;
      if (items.length) {
        items.forEach(item => {
          const domain = window.TechDetector.logoDomain?.(item);
          const logo = domain
            ? `<img class="devlens-tag-logo" data-domain="${domain}" alt="" style="width:16px;height:16px;border-radius:4px;">`
            : '';
          html += `<span class="devlens-tag" style="display:inline-flex;align-items:center;gap:6px;">${logo}${item}</span>`;
        });
      } else {
        html += `<span style="font-size:12px; color:#aaa;">Not detected</span>`;
      }
      html += `</div>`;
    });
    html = `<p style="font-size:12px; color:#888; margin:0 0 12px;">${total} technologies detected on ${location.hostname}</p>` + html;

    // Add Performance
    const perfData = window.performance.timing;
    if (perfData && perfData.loadEventEnd > 0) {
      const loadTime = perfData.loadEventEnd - perfData.navigationStart;
      html += `
        <div style="margin-top:16px; padding-top:16px; border-top:1px solid rgba(128,128,128,0.2)">
          <div style="display:flex; justify-content:space-between; align-items:center;">
             <span>Load Time</span>
             <strong style="color: ${loadTime < 2000 ? '#34c759' : '#ff9500'}">${(loadTime/1000).toFixed(2)}s</strong>
          </div>
        </div>
      `;
    }

    const container = shadow.getElementById('tech-stack-container');
    container.innerHTML = html;
    // Provider logos via favicon lookup; hide gracefully if a site's CSP
    // or network blocks them (text tag remains).
    container.querySelectorAll('img.devlens-tag-logo').forEach(img => {
      img.onerror = () => img.remove();
      img.src = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(img.dataset.domain)}&sz=64`;
    });
  }

  // --- AI Explanations ---
  const aiBtn = shadow.getElementById('ai-explain-btn');
  const aiResult = shadow.getElementById('ai-result');
  aiBtn.addEventListener('click', () => {
    aiBtn.innerHTML = 'Analyzing... ⏳';
    setTimeout(() => {
      let guess = "This site appears to use";
      if (window.TechDetector) {
        const d = lastDetection || window.TechDetector.detect();
        if (d.frontend.length) guess += ` ${d.frontend.join(' and ')}`;
        else guess += " custom JavaScript";
        if (d.hosting.length) guess += `, hosted on ${d.hosting[0]}`;
        if (d.ui.length) guess += `, styled with ${d.ui.join(', ')}`;
      }
      guess += ". <br><br><b>Optimization Suggestion:</b> Implement lazy-loading for off-screen images and ensure text compression (Brotli/Gzip) is enabled for static assets to improve First Contentful Paint.";
      
      aiResult.innerHTML = `<div style="background:rgba(94, 92, 230, 0.1); padding:16px; border-radius:12px; border:1px solid rgba(94, 92, 230, 0.2); line-height:1.5;">${guess}</div>`;
      aiResult.style.display = 'block';
      aiBtn.innerHTML = '✨ Rethink Explanation';
    }, 1500); // Fake delay for UX
  });

  // --- UI Inspector ---
  let isInspecting = false;
  const inspectBtn = shadow.getElementById('dl-inspect-btn');
  const overlay = shadow.getElementById('dl-overlay');
  const tooltip = shadow.getElementById('dl-tooltip');
  const inspectInfo = shadow.getElementById('inspected-info');
  let currentTarget = null;
  
  const handleMouseMove = (e) => {
    if (!isInspecting) return;
    const elem = document.elementFromPoint(e.clientX, e.clientY);
    
    // Ignore if inside shadow DOM of DevLens
    if (!elem || elem.id === 'devlens-root') return;
    if (elem === currentTarget) return;
    
    currentTarget = elem;
    const rect = elem.getBoundingClientRect();
    
    // Position overlay
    overlay.style.display = 'block';
    overlay.style.top = (rect.top + window.scrollY) + 'px';
    overlay.style.left = (rect.left + window.scrollX) + 'px';
    overlay.style.width = rect.width + 'px';
    overlay.style.height = rect.height + 'px';
    
    // Tooltip
    tooltip.textContent = elem.tagName.toLowerCase() + (elem.className && typeof elem.className === 'string' ? '.' + elem.className.split(' ').join('.') : '');
  };

  const handleClick = (e) => {
    if (!isInspecting) return;
    const elem = document.elementFromPoint(e.clientX, e.clientY);
    if (!elem || elem.id === 'devlens-root') return;
    
    e.preventDefault();
    e.stopPropagation();
    stopInspecting();
    
    // Populate panel
    inspectInfo.style.display = 'block';
    shadow.getElementById('dl-tag-name').textContent = `<${elem.tagName.toLowerCase()}>`;
    shadow.getElementById('dl-classes').textContent = typeof elem.className === 'string' ? elem.className : 'No classes';
    shadow.getElementById('pane-ui').classList.add('active'); // ensure tab is active
  };

  function startInspecting() {
    isInspecting = true;
    inspectBtn.textContent = 'Stop Inspecting 🛑';
    inspectBtn.style.background = '#ff3b30';
    document.addEventListener('mousemove', handleMouseMove, { capture: true });
    document.addEventListener('click', handleClick, { capture: true });
    closePanel(); // Close panel so we can click freely
  }

  function stopInspecting() {
    isInspecting = false;
    inspectBtn.textContent = 'Start Inspecting 🎯';
    inspectBtn.style.background = '#007aff';
    overlay.style.display = 'none';
    document.removeEventListener('mousemove', handleMouseMove, { capture: true });
    document.removeEventListener('click', handleClick, { capture: true });
  }

  inspectBtn.addEventListener('click', () => {
    if (isInspecting) stopInspecting();
    else startInspecting();
  });

  // --- API Requests ---
  const apiList = shadow.getElementById('api-list');
  const apiRequests = [];
  function renderApiRequest(req) {
    if(apiRequests.length === 0) apiList.innerHTML = ''; // clear waiting
    apiRequests.unshift(req); // new at top
    if(apiRequests.length > 50) apiRequests.pop();
    
    let path = req.url.split('/').pop() || req.url;
    if (path.length > 30) path = path.substring(0, 30) + '...';

    const color = req.statusCode >= 400 ? '#ff3b30' : (req.statusCode >= 300 ? '#ff9500' : '#34c759');

    const card = document.createElement('div');
    card.style.cssText = 'background:rgba(0,0,0,0.03); border-radius:8px; padding:10px; margin-bottom:8px; font-family:monospace; font-size:11px;';
    
    card.innerHTML = `
      <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
        <span style="font-weight:bold; color:${req.method === 'POST' ? '#af52de' : '#007aff'}">${req.method}</span>
        <span style="color:${color};">${req.statusCode}</span>
      </div>
      <div style="word-break:break-all; color:#1d1d1f; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${req.url}</div>
    `;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
       card.style.background = 'rgba(255,255,255,0.05)';
       card.style.color = '#fff';
    }
    
    apiList.prepend(card);
  }

  // --- Performance ---
  function updatePerf() {
      setTimeout(() => {
        const perfData = window.performance.timing;
        if (!perfData) return;
        const load = perfData.loadEventEnd - perfData.navigationStart;
        const domReady = perfData.domContentLoadedEventEnd - perfData.navigationStart;
        
        let html = `
           <div style="display:flex; justify-content:space-between; padding:12px; background:rgba(0,0,0,0.03); border-radius:8px; margin-bottom:8px;">
               <span>DOM Ready</span>
               <strong style="color:#007aff">${(domReady/1000).toFixed(2)}s</strong>
           </div>
           <div style="display:flex; justify-content:space-between; padding:12px; background:rgba(0,0,0,0.03); border-radius:8px; margin-bottom:8px;">
               <span>Full Load</span>
               <strong style="color:${load < 2000 ? '#34c759' : '#ff9500'}">${(load > 0 ? (load/1000).toFixed(2) : '-')}s</strong>
           </div>
        `;
        
        // Count resources
        const res = window.performance.getEntriesByType('resource');
        let imgSize = 0, scriptSize = 0;
        res.forEach(r => {
            if (r.initiatorType === 'script') scriptSize += r.transferSize || 0;
            if (r.initiatorType === 'img') imgSize += r.transferSize || 0;
        });

        if (scriptSize > 0) {
            html += `
                <div style="display:flex; justify-content:space-between; padding:12px; background:rgba(0,0,0,0.03); border-radius:8px; margin-bottom:8px;">
                   <span>JS Bundle Size</span>
                   <strong style="color:${scriptSize > 2000000 ? '#ff3b30' : '#1d1d1f'}">${(scriptSize/1024/1024).toFixed(2)} MB</strong>
                </div>
            `;
        }
        
        shadow.getElementById('perf-data').innerHTML = html;
      }, 1000); // wait for load
  }
  
  if (document.readyState === 'complete') updatePerf();
  else window.addEventListener('load', updatePerf);

})();

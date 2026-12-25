// DevLens background service worker.
//
// 1. Watches network requests and forwards Fetch/XHR activity to the tab.
// 2. Captures main-frame response headers (Server, X-Powered-By, CDN ids)
//    for Wappalyzer-style hosting/backend detection.
// 3. Probes the page's MAIN world for framework globals (window.React,
//    window.Shopify, ...) which the isolated content script cannot see.
// Note: chrome.action.onClicked never fires while default_popup is set in
// the manifest; the popup (popup.js) handles toggling/injection instead.

const headersByTab = new Map();

chrome.webRequest.onCompleted.addListener(
  (details) => {
    if (details.tabId >= 0 && (details.type === 'xmlhttprequest' || details.type === 'fetch')) {
      chrome.tabs.sendMessage(details.tabId, {
        type: 'API_DETECTED',
        payload: {
          url: details.url,
          method: details.method,
          statusCode: details.statusCode,
          type: details.type,
          timestamp: details.timeStamp,
        },
      }).catch(() => { /* tab may not have our content script yet */ });
    }
  },
  { urls: ['<all_urls>'] }
);

chrome.webRequest.onHeadersReceived.addListener(
  (details) => {
    if (details.tabId < 0 || details.type !== 'main_frame') return;
    const headers = {};
    for (const h of details.responseHeaders || []) {
      headers[h.name.toLowerCase()] = h.value || '';
    }
    headersByTab.set(details.tabId, headers);
    chrome.storage.session?.set({ [`headers:${details.tabId}`]: headers }).catch(() => {});
  },
  { urls: ['<all_urls>'] },
  ['responseHeaders']
);

chrome.tabs.onRemoved.addListener((tabId) => headersByTab.delete(tabId));

// Runs in the page's MAIN world. Must be self-contained (no closures).
function probePageGlobals() {
  const keys = [
    'React', 'ReactDOM', '__NEXT_DATA__', '__NUXT__', 'Vue', '__VUE__', 'ng',
    'angular', 'jQuery', 'Alpine', 'htmx', 'Shopify', 'Drupal', 'Magento',
    'Webflow', 'Static', 'wixBiSession', 'dataLayer', 'gtag', 'ga',
    'google_tag_manager', 'fbq', 'ttq', 'twq', 'snaptr', 'pintrk', 'hj',
    'clarity', 'mixpanel', 'amplitude', 'analytics', 'posthog', 'heap', 'FS',
    '_paq', 'ym', 'Sentry', '__SENTRY__', 'LogRocket', 'Intercom', 'drift',
    '$crisp', 'zE', '_hsq', 'klaviyo', '_learnq', 'Tawk_API',
    'LiveChatWidget', 'fcWidget', 'Stripe', 'Razorpay', 'supabase',
    'firebase', 'auth0', 'Clerk', 'algoliasearch', 'mapboxgl', 'L',
    'grecaptcha', 'hcaptcha', 'turnstile', 'optimizely', 'VWO', 'THREE',
    'gsap', 'moment', 'axios', 'io', '_', 'Ember', 'Backbone', 'bootstrap',
    '__remixContext', '___gatsby', '__ASTRO__',
  ];
  const out = { __versions: {} };
  for (const k of keys) {
    try { out[k] = typeof window[k] !== 'undefined'; } catch (e) { out[k] = false; }
  }
  try { if (window.React?.version) out.__versions['React'] = window.React.version; } catch (e) {}
  try { if (window.jQuery?.fn?.jquery) out.__versions['jQuery'] = window.jQuery.fn.jquery; } catch (e) {}
  try { if (window.Vue?.version) out.__versions['Vue.js'] = window.Vue.version; } catch (e) {}
  try { if (window.angular?.version?.full) out.__versions['Angular'] = window.angular.version.full; } catch (e) {}
  try { if (window.THREE?.REVISION) out.__versions['Three.js'] = window.THREE.REVISION; } catch (e) {}
  try { if (window.gsap?.version) out.__versions['GSAP'] = window.gsap.version; } catch (e) {}
  return out;
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  const tabId = sender.tab?.id;
  if (request.type === 'GET_HEADERS' && tabId != null) {
    const cached = headersByTab.get(tabId);
    if (cached) { sendResponse({ headers: cached }); return false; }
    chrome.storage.session?.get(`headers:${tabId}`)
      .then(v => sendResponse({ headers: v?.[`headers:${tabId}`] || {} }))
      .catch(() => sendResponse({ headers: {} }));
    return true;
  }
  if (request.type === 'DETECT_PAGE_GLOBALS' && tabId != null) {
    chrome.scripting.executeScript({
      target: { tabId },
      world: 'MAIN',
      func: probePageGlobals,
    }).then(results => sendResponse({ globals: results?.[0]?.result || {} }))
      .catch(() => sendResponse({ globals: {} }));
    return true;
  }
  return false;
});

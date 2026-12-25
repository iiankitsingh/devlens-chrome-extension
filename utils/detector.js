// DevLens technology detector (Wappalyzer-style).
//
// Content scripts run in an isolated world, so page globals (window.React,
// window.Shopify, ...) are not visible here directly. The background worker
// probes the page's MAIN world and captures response headers, then passes
// both in: TechDetector.detect(globals, headers). DOM, script/link URLs,
// meta tags and cookie names are read here directly.
class TechDetector {
  static signals() {
    const scripts = Array.from(document.scripts).map(s => s.src || '');
    const links = Array.from(document.querySelectorAll('link[href]')).map(l => l.href || '');
    const metas = {};
    document.querySelectorAll('meta[name], meta[property]').forEach(m => {
      metas[(m.getAttribute('name') || m.getAttribute('property') || '').toLowerCase()] =
        (m.getAttribute('content') || '').toLowerCase();
    });
    const cookies = (document.cookie || '').split(';').map(c => c.split('=')[0].trim()).filter(Boolean);
    return {
      scripts, links, metas, cookies,
      scriptText: scripts.join(' ').toLowerCase(),
      linkText: links.join(' ').toLowerCase(),
      generator: metas['generator'] || '',
      htmlClass: (document.documentElement.className || '').toLowerCase(),
      host: location.hostname.toLowerCase(),
    };
  }

  static getRules() {
    // Each rule: [name, category, test(signals, globals, headers)]
    const S = (sig, needle) => sig.scriptText.includes(needle);
    const L = (sig, needle) => sig.linkText.includes(needle);
    const G = (g, key) => !!(g && g[key]);
    const C = (sig, name) => sig.cookies.some(c => c.toLowerCase().includes(name));
    const Q = sel => !!document.querySelector(sel);
    const H = (h, name, needle) => !!h && (h[name] || '').toLowerCase().includes(needle);

    return [
      // ---- Frontend frameworks / libraries ----
      ['React', 'frontend', (s, g) => G(g, 'React') || Q('[data-reactroot], [data-reactid]') || S(s, '_next/static')],
      ['Next.js', 'frontend', (s, g) => G(g, '__NEXT_DATA__') || Q('#__next, #__NEXT_DATA__') || S(s, '_next/static') || L(s, '_next/static')],
      ['Vue.js', 'frontend', (s, g) => G(g, 'Vue') || G(g, '__VUE__') || Q('[data-v-app]')],
      ['Nuxt', 'frontend', (s, g) => G(g, '__NUXT__') || Q('#__nuxt') || S(s, '_nuxt/')],
      ['Angular', 'frontend', (s, g) => G(g, 'ng') || G(g, 'angular') || Q('[ng-version]')],
      ['Svelte', 'frontend', (s) => Q('[class^="svelte-"], [class*=" svelte-"]')],
      ['SvelteKit', 'frontend', (s) => S(s, '_app/immutable') || Q('[data-sveltekit]')],
      ['Gatsby', 'frontend', (s, g) => G(g, '___gatsby') || Q('#___gatsby')],
      ['Remix', 'frontend', (s, g) => G(g, '__remixContext')],
      ['Astro', 'frontend', (s, g) => G(g, '__ASTRO__') || !!document.querySelector('astro-island') || s.generator.includes('astro')],
      ['Preact', 'frontend', (s) => S(s, 'preact')],
      ['Ember.js', 'frontend', (s, g) => G(g, 'Ember') || Q('.ember-application')],
      ['Backbone.js', 'frontend', (s, g) => G(g, 'Backbone')],
      ['jQuery', 'frontend', (s, g) => G(g, 'jQuery') || /jquery[.-]/.test(s.scriptText)],
      ['Alpine.js', 'frontend', (s, g) => G(g, 'Alpine') || Q('[x-data]')],
      ['htmx', 'frontend', (s, g) => G(g, 'htmx') || Q('[hx-get], [hx-post]')],
      ['Lodash / Underscore', 'frontend', (s, g) => G(g, '_')],
      ['Axios', 'frontend', (s, g) => G(g, 'axios')],
      ['Socket.IO', 'frontend', (s, g) => G(g, 'io') || S(s, 'socket.io')],
      ['Three.js', 'frontend', (s, g) => G(g, 'THREE')],
      ['GSAP', 'frontend', (s, g) => G(g, 'gsap') || S(s, 'gsap')],
      ['Moment.js', 'frontend', (s, g) => G(g, 'moment')],

      // ---- CMS / e-commerce ----
      ['WordPress', 'cms', (s, g) => s.generator.includes('wordpress') || S(s, 'wp-content') || L(s, 'wp-content') || Q('link[href*="wp-json"]')],
      ['WooCommerce', 'cms', (s) => S(s, 'woocommerce') || L(s, 'woocommerce') || document.body?.classList.contains('woocommerce')],
      ['Shopify', 'cms', (s, g) => G(g, 'Shopify') || S(s, 'cdn.shopify.com') || s.host.endsWith('myshopify.com')],
      ['Magento', 'cms', (s, g) => G(g, 'Magento') || S(s, 'mage/') || C(s, 'mage-cache')],
      ['Drupal', 'cms', (s, g) => s.generator.includes('drupal') || G(g, 'Drupal') || S(s, 'drupal')],
      ['Joomla', 'cms', (s) => s.generator.includes('joomla')],
      ['Ghost', 'cms', (s) => s.generator.includes('ghost')],
      ['Wix', 'cms', (s, g) => G(g, 'wixBiSession') || S(s, 'static.wixstatic.com') || s.generator.includes('wix')],
      ['Squarespace', 'cms', (s, g) => G(g, 'Static') || S(s, 'squarespace')],
      ['Webflow', 'cms', (s, g) => G(g, 'Webflow') || s.generator.includes('webflow') || Q('html[data-wf-page]')],
      ['Blogger', 'cms', (s) => s.generator.includes('blogger')],

      // ---- UI / styling / fonts ----
      ['Tailwind CSS', 'ui', (s) => S(s, 'tailwind') || L(s, 'tailwind') || Q('link[href*="tailwind"]')],
      ['Bootstrap', 'ui', (s, g) => G(g, 'bootstrap') || S(s, 'bootstrap') || L(s, 'bootstrap') || Q('[class*="col-md-"]')],
      ['Material UI', 'ui', () => Q('[class*="Mui"]')],
      ['Ant Design', 'ui', () => Q('[class*="ant-"]')],
      ['Chakra UI', 'ui', () => Q('[class*="chakra-"]')],
      ['Framer Motion', 'ui', (s) => S(s, 'framer-motion')],
      ['Font Awesome', 'ui', (s) => S(s, 'fontawesome') || L(s, 'font-awesome') || Q('.fa, .fas, .fab')],
      ['Google Fonts', 'ui', (s) => L(s, 'fonts.googleapis.com')],
      ['Adobe Fonts', 'ui', (s) => L(s, 'use.typekit.net')],

      // ---- Analytics / tag managers / pixels ----
      ['Google Tag Manager', 'analytics', (s, g) => S(s, 'googletagmanager.com/gtm') || G(g, 'google_tag_manager')],
      ['Google Analytics', 'analytics', (s, g) => S(s, 'google-analytics.com') || S(s, 'googletagmanager.com/gtag') || G(g, 'gtag') || G(g, 'ga')],
      ['Meta Pixel', 'analytics', (s, g) => G(g, 'fbq') || S(s, 'connect.facebook.net')],
      ['TikTok Pixel', 'analytics', (s, g) => G(g, 'ttq') || S(s, 'analytics.tiktok.com')],
      ['LinkedIn Insight', 'analytics', (s) => S(s, 'snap.licdn.com')],
      ['X (Twitter) Pixel', 'analytics', (s, g) => G(g, 'twq') || S(s, 'static.ads-twitter.com')],
      ['Snapchat Pixel', 'analytics', (s, g) => G(g, 'snaptr')],
      ['Pinterest Tag', 'analytics', (s, g) => G(g, 'pintrk')],
      ['Hotjar', 'analytics', (s, g) => G(g, 'hj') || S(s, 'static.hotjar.com')],
      ['Microsoft Clarity', 'analytics', (s, g) => G(g, 'clarity') || S(s, 'clarity.ms')],
      ['Mixpanel', 'analytics', (s, g) => G(g, 'mixpanel') || S(s, 'mixpanel')],
      ['Amplitude', 'analytics', (s, g) => G(g, 'amplitude') || S(s, 'amplitude')],
      ['Segment', 'analytics', (s, g) => G(g, 'analytics') || S(s, 'cdn.segment.com')],
      ['PostHog', 'analytics', (s, g) => G(g, 'posthog') || S(s, 'posthog')],
      ['Heap', 'analytics', (s, g) => G(g, 'heap')],
      ['FullStory', 'analytics', (s, g) => G(g, 'FS') || S(s, 'fullstory')],
      ['Matomo', 'analytics', (s, g) => G(g, '_paq') || S(s, 'matomo')],
      ['Plausible', 'analytics', (s) => S(s, 'plausible')],
      ['Yandex Metrica', 'analytics', (s, g) => G(g, 'ym') || S(s, 'mc.yandex')],
      ['Sentry', 'analytics', (s, g) => G(g, 'Sentry') || G(g, '__SENTRY__') || S(s, 'sentry')],
      ['LogRocket', 'analytics', (s, g) => G(g, 'LogRocket')],

      // ---- Marketing / chat / support ----
      ['Intercom', 'marketing', (s, g) => G(g, 'Intercom') || S(s, 'widget.intercom.io')],
      ['Drift', 'marketing', (s, g) => G(g, 'drift') || S(s, 'js.driftt.com')],
      ['Crisp', 'marketing', (s, g) => G(g, '$crisp') || S(s, 'client.crisp.chat')],
      ['Zendesk', 'marketing', (s, g) => G(g, 'zE') || S(s, 'static.zdassets.com')],
      ['HubSpot', 'marketing', (s, g) => G(g, '_hsq') || S(s, 'js.hs-scripts.com') || S(s, 'js.hubspot.com')],
      ['Salesforce', 'marketing', (s) => S(s, 'salesforce') || S(s, 'force.com')],
      ['Mailchimp', 'marketing', (s) => S(s, 'chimpstatic') || S(s, 'list-manage.com')],
      ['Klaviyo', 'marketing', (s, g) => G(g, 'klaviyo') || G(g, '_learnq') || S(s, 'static.klaviyo.com')],
      ['Tawk.to', 'marketing', (s, g) => G(g, 'Tawk_API') || S(s, 'embed.tawk.to')],
      ['LiveChat', 'marketing', (s, g) => G(g, 'LiveChatWidget') || S(s, 'cdn.livechatinc.com')],
      ['Freshchat', 'marketing', (s, g) => G(g, 'fcWidget') || S(s, 'wchat.freshchat.com')],

      // ---- Payments ----
      ['Stripe', 'payments', (s, g) => G(g, 'Stripe') || S(s, 'js.stripe.com')],
      ['PayPal', 'payments', (s) => S(s, 'paypal.com/sdk') || S(s, 'paypalobjects.com')],
      ['Razorpay', 'payments', (s, g) => G(g, 'Razorpay') || S(s, 'checkout.razorpay.com')],
      ['Checkout.com', 'payments', (s) => S(s, 'checkout.com')],
      ['Adyen', 'payments', (s) => S(s, 'checkoutshopper') || S(s, 'adyen.com')],
      ['Square', 'payments', (s) => S(s, 'squarecdn.com') || S(s, 'web.squarecdn.com')],

      // ---- Auth / BaaS / APIs ----
      ['Supabase', 'backend', (s, g) => G(g, 'supabase') || S(s, 'supabase.co')],
      ['Firebase', 'backend', (s, g) => G(g, 'firebase') || S(s, 'firebaseapp.com') || S(s, 'gstatic.com/firebasejs')],
      ['Auth0', 'backend', (s, g) => G(g, 'auth0') || S(s, 'auth0.com')],
      ['Clerk', 'backend', (s, g) => G(g, 'Clerk') || S(s, 'clerk.')],
      ['Algolia', 'backend', (s, g) => G(g, 'algoliasearch') || S(s, 'algolia')],
      ['Google Maps', 'backend', (s, g) => S(s, 'maps.googleapis.com')],
      ['Mapbox', 'backend', (s, g) => G(g, 'mapboxgl') || S(s, 'api.mapbox.com')],
      ['Leaflet', 'backend', (s, g) => G(g, 'L') || S(s, 'leaflet')],
      ['Cloudinary', 'backend', (s) => S(s, 'res.cloudinary.com')],
      ['YouTube Embed', 'backend', (s) => Q('iframe[src*="youtube.com/embed"], iframe[src*="youtube-nocookie.com/embed"]')],
      ['Vimeo Embed', 'backend', (s) => Q('iframe[src*="player.vimeo.com"]')],

      // ---- Security / captcha / A-B testing ----
      ['reCAPTCHA', 'security', (s, g) => G(g, 'grecaptcha') || S(s, 'google.com/recaptcha') || Q('.g-recaptcha')],
      ['hCaptcha', 'security', (s, g) => G(g, 'hcaptcha') || S(s, 'hcaptcha.com')],
      ['Cloudflare Turnstile', 'security', (s, g) => G(g, 'turnstile') || S(s, 'challenges.cloudflare.com')],
      ['Optimizely', 'security', (s, g) => G(g, 'optimizely') || S(s, 'cdn.optimizely.com')],
      ['VWO', 'security', (s, g) => G(g, 'VWO') || S(s, 'dev.visualwebsiteoptimizer.com')],
      ['LaunchDarkly', 'security', (s) => S(s, 'launchdarkly')],

      // ---- Hosting / CDN / server (scripts + response headers) ----
      ['Vercel', 'hosting', (s, g, h) => S(s, 'vercel') || H(h, 'server', 'vercel') || !!(h && h['x-vercel-id'])],
      ['Netlify', 'hosting', (s, g, h) => S(s, 'netlify') || H(h, 'server', 'netlify') || !!(h && h['x-nf-request-id'])],
      ['Cloudflare', 'hosting', (s, g, h) => S(s, 'cloudflare') || H(h, 'server', 'cloudflare') || !!(h && h['cf-ray'])],
      ['AWS CloudFront', 'hosting', (s, g, h) => S(s, 'cloudfront.net') || H(h, 'via', 'cloudfront') || !!(h && h['x-amz-cf-id'])],
      ['Amazon S3', 'hosting', (s, g, h) => S(s, 'amazonaws.com') || H(h, 'server', 'amazons3')],
      ['Microsoft Azure', 'hosting', (s, g, h) => S(s, 'azureedge.net') || S(s, 'azurewebsites.net') || !!(h && h['x-azure-ref'])],
      ['Google Cloud', 'hosting', (s, g, h) => S(s, 'storage.googleapis.com') || H(h, 'server', 'gws') || H(h, 'via', 'google')],
      ['GitHub Pages', 'hosting', (s, g, h) => s.host.endsWith('github.io') || H(h, 'server', 'github.com')],
      ['Fastly', 'hosting', (s, g, h) => H(h, 'x-served-by', 'cache-') || H(h, 'via', 'fastly')],
      ['Akamai', 'hosting', (s, g, h) => S(s, 'akamai') || H(h, 'server', 'akamaighost')],
      ['Nginx', 'hosting', (s, g, h) => H(h, 'server', 'nginx')],
      ['Apache', 'hosting', (s, g, h) => H(h, 'server', 'apache')],
      ['LiteSpeed', 'hosting', (s, g, h) => H(h, 'server', 'litespeed')],
      ['Microsoft IIS', 'hosting', (s, g, h) => H(h, 'server', 'microsoft-iis')],

      // ---- Backend language / framework hints ----
      ['PHP', 'backend', (s, g, h) => C(s, 'phpsessid') || H(h, 'x-powered-by', 'php')],
      ['ASP.NET', 'backend', (s, g, h) => C(s, 'asp.net') || H(h, 'x-powered-by', 'asp.net') || !!(h && h['x-aspnet-version'])],
      ['Express / Node.js', 'backend', (s, g, h) => H(h, 'x-powered-by', 'express')],
      ['Django', 'backend', (s) => C(s, 'csrftoken') || C(s, 'sessionid')],
      ['Laravel', 'backend', (s) => C(s, 'laravel_session') || C(s, 'xsrf-token')],
      ['Ruby on Rails', 'backend', (s) => !!document.querySelector('meta[name="csrf-param"]')],
    ];
  }


  // Logo domains: the panel shows each provider's logo via a favicon
  // lookup for these domains (with graceful fallback to text-only).
  static logoDomain(name) {
    const base = name.replace(/\s+[\d.]+$/, '');
    const map = {
      'React': 'react.dev', 'Next.js': 'nextjs.org', 'Vue.js': 'vuejs.org',
      'Nuxt': 'nuxt.com', 'Angular': 'angular.dev', 'Svelte': 'svelte.dev',
      'SvelteKit': 'svelte.dev', 'Gatsby': 'gatsbyjs.com', 'Remix': 'remix.run',
      'Astro': 'astro.build', 'Preact': 'preactjs.com', 'Ember.js': 'emberjs.com',
      'Backbone.js': 'backbonejs.org', 'jQuery': 'jquery.com',
      'Alpine.js': 'alpinejs.dev', 'htmx': 'htmx.org',
      'Lodash / Underscore': 'lodash.com', 'Axios': 'axios-http.com',
      'Socket.IO': 'socket.io', 'Three.js': 'threejs.org', 'GSAP': 'gsap.com',
      'Moment.js': 'momentjs.com',
      'WordPress': 'wordpress.org', 'WooCommerce': 'woocommerce.com',
      'Shopify': 'shopify.com', 'Magento': 'magento.com', 'Drupal': 'drupal.org',
      'Joomla': 'joomla.org', 'Ghost': 'ghost.org', 'Wix': 'wix.com',
      'Squarespace': 'squarespace.com', 'Webflow': 'webflow.com',
      'Blogger': 'blogger.com',
      'Tailwind CSS': 'tailwindcss.com', 'Bootstrap': 'getbootstrap.com',
      'Material UI': 'mui.com', 'Ant Design': 'ant.design',
      'Chakra UI': 'chakra-ui.com', 'Framer Motion': 'framer.com',
      'Font Awesome': 'fontawesome.com', 'Google Fonts': 'fonts.google.com',
      'Adobe Fonts': 'fonts.adobe.com',
      'Google Tag Manager': 'tagmanager.google.com',
      'Google Analytics': 'analytics.google.com', 'Meta Pixel': 'facebook.com',
      'TikTok Pixel': 'tiktok.com', 'LinkedIn Insight': 'linkedin.com',
      'X (Twitter) Pixel': 'x.com', 'Snapchat Pixel': 'snapchat.com',
      'Pinterest Tag': 'pinterest.com', 'Hotjar': 'hotjar.com',
      'Microsoft Clarity': 'clarity.microsoft.com', 'Mixpanel': 'mixpanel.com',
      'Amplitude': 'amplitude.com', 'Segment': 'segment.com',
      'PostHog': 'posthog.com', 'Heap': 'heap.io', 'FullStory': 'fullstory.com',
      'Matomo': 'matomo.org', 'Plausible': 'plausible.io',
      'Yandex Metrica': 'yandex.com', 'Sentry': 'sentry.io',
      'LogRocket': 'logrocket.com',
      'Intercom': 'intercom.com', 'Drift': 'drift.com', 'Crisp': 'crisp.chat',
      'Zendesk': 'zendesk.com', 'HubSpot': 'hubspot.com',
      'Salesforce': 'salesforce.com', 'Mailchimp': 'mailchimp.com',
      'Klaviyo': 'klaviyo.com', 'Tawk.to': 'tawk.to',
      'LiveChat': 'livechat.com', 'Freshchat': 'freshworks.com',
      'Stripe': 'stripe.com', 'PayPal': 'paypal.com', 'Razorpay': 'razorpay.com',
      'Checkout.com': 'checkout.com', 'Adyen': 'adyen.com', 'Square': 'squareup.com',
      'Supabase': 'supabase.com', 'Firebase': 'firebase.google.com',
      'Auth0': 'auth0.com', 'Clerk': 'clerk.com', 'Algolia': 'algolia.com',
      'Google Maps': 'maps.google.com', 'Mapbox': 'mapbox.com',
      'Leaflet': 'leafletjs.com', 'Cloudinary': 'cloudinary.com',
      'YouTube Embed': 'youtube.com', 'Vimeo Embed': 'vimeo.com',
      'reCAPTCHA': 'google.com', 'hCaptcha': 'hcaptcha.com',
      'Cloudflare Turnstile': 'cloudflare.com', 'Optimizely': 'optimizely.com',
      'VWO': 'vwo.com', 'LaunchDarkly': 'launchdarkly.com',
      'Vercel': 'vercel.com', 'Netlify': 'netlify.com',
      'Cloudflare': 'cloudflare.com', 'AWS CloudFront': 'aws.amazon.com',
      'Amazon S3': 'aws.amazon.com', 'Microsoft Azure': 'azure.microsoft.com',
      'Google Cloud': 'cloud.google.com', 'GitHub Pages': 'github.com',
      'Fastly': 'fastly.com', 'Akamai': 'akamai.com', 'Nginx': 'nginx.org',
      'Apache': 'apache.org', 'LiteSpeed': 'litespeedtech.com',
      'Microsoft IIS': 'microsoft.com',
      'PHP': 'php.net', 'ASP.NET': 'dotnet.microsoft.com',
      'Express / Node.js': 'expressjs.com', 'Django': 'djangoproject.com',
      'Laravel': 'laravel.com', 'Ruby on Rails': 'rubyonrails.org',
    };
    return map[base] || null;
  }

  static detect(globals = {}, headers = {}) {
    const sig = this.signals();
    const results = {
      frontend: [], cms: [], ui: [], analytics: [], marketing: [],
      payments: [], backend: [], security: [], hosting: [],
    };
    for (const [name, category, test] of this.getRules()) {
      try {
        if (test(sig, globals, headers)) {
          const version = globals && globals.__versions && globals.__versions[name];
          results[category].push(version ? `${name} ${version}` : name);
        }
      } catch (e) { /* one bad rule must not break detection */ }
    }
    for (const key of Object.keys(results)) {
      results[key] = [...new Set(results[key])];
    }
    return results;
  }
}
window.TechDetector = TechDetector;

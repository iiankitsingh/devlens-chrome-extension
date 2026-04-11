class TechDetector {
  static getRules() {
    return [
      { id: 'react', name: 'React', type: 'frontend', check: () => !!window.React || !!document.querySelector('[data-reactroot], [data-reactid]') },
      { id: 'nextjs', name: 'Next.js', type: 'frontend', check: () => !!window.__NEXT_DATA__ || !!document.querySelector('#__next') },
      { id: 'vue', name: 'Vue.js', type: 'frontend', check: () => !!window.__VUE__ || !!document.querySelector('[data-v-app]') },
      { id: 'angular', name: 'Angular', type: 'frontend', check: () => !!window.ng || !!document.querySelector('[ng-version]') },
      { id: 'svelte', name: 'Svelte', type: 'frontend', check: () => !!document.querySelector('[class^="svelte-"]') },
      { id: 'tailwind', name: 'Tailwind CSS', type: 'ui', check: () => {
          let hasTailwind = false;
          document.querySelectorAll('link[rel="stylesheet"]').forEach(link => {
            if (link.href && link.href.includes('tailwind')) hasTailwind = true;
          });
          const commonClasses = ['flex', 'items-center', 'justify-center', 'text-white', 'w-full', 'bg-blue-500', 'p-4', 'm-2', 'rounded-lg'];
          let matchCount = 0;
          document.querySelectorAll('*').forEach(el => {
             const cls = el.className;
             if (typeof cls === 'string' && cls.includes('-')) matchCount++;
          });
          if (matchCount > 50) hasTailwind = true;
          return hasTailwind;
      } },
      { id: 'bootstrap', name: 'Bootstrap', type: 'ui', check: () => !!window.bootstrap || !!document.querySelector('[class*="container-fluid"], [class*="col-md-"]') },
      { id: 'mui', name: 'Material UI', type: 'ui', check: () => !!document.querySelector('[class*="Mui"]') },
      { id: 'framer', name: 'Framer Motion', type: 'ui', check: () => !!document.querySelector('[style*="transform"][style*="translate"]') }, // Naive check
      { id: 'threejs', name: 'Three.js', type: 'ui', check: () => !!window.THREE },
      { id: 'analytics', name: 'Google Analytics', type: 'analytics', check: () => !!window.ga || !!window.gtag || !!window.dataLayer },
      { id: 'hotjar', name: 'Hotjar', type: 'analytics', check: () => !!window.hj },
      { id: 'mixpanel', name: 'Mixpanel', type: 'analytics', check: () => !!window.mixpanel },
    ];
  }

  static detect() {
    const rules = this.getRules();
    const results = { frontend: [], backend: [], ui: [], hosting: [], analytics: [] };
    
    rules.forEach(rule => {
      try {
        if (rule.check()) {
          results[rule.type].push(rule.name);
        }
      } catch (e) {
        // Ignore iframe access cross-origin errors
      }
    });

    // Hosting & Backend (Header checks are fake in client context, background.js does real ones, but let's guess by domains/CDNs)
    const scripts = Array.from(document.scripts).map(s => s.src).join(' ');
    if (scripts.includes('vercel')) results.hosting.push('Vercel');
    if (scripts.includes('netlify')) results.hosting.push('Netlify');
    if (scripts.includes('cloudflare')) { results.hosting.push('Cloudflare'); }
    if (scripts.includes('firebase')) results.hosting.push('Firebase');

    return results;
  }
}
window.TechDetector = TechDetector;

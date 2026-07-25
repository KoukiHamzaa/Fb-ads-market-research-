const fs = require('fs');

let server = fs.readFileSync('server.ts', 'utf8');

// Patch 1: The Facebook ad extraction
const oldFb = `        adContainers.forEach((container, idx) => {
          const getText = (sel: string) => container.querySelector(sel)?.textContent?.trim() || '';
          const getAttr = (sel: string, attr: string) => container.querySelector(sel)?.getAttribute(attr) || '';
          const bodyText = (container as HTMLElement).innerText || '';
          const lines = bodyText.split('\\n').map(l => l.trim()).filter(Boolean);
          results.push({
            id: \`ad_\${idx}_\${Date.now()}\`,
            page_name: lines[0] || 'Unknown Brand',
            ad_creative_bodies: [lines.slice(1, 4).join(' ')],
            ad_creative_link_titles: [lines[lines.length - 2] || ''],
            ad_creative_link_descriptions: [lines[lines.length - 1] || ''],
            ad_creative_link_captions: [''],
            ad_snapshot_url: getAttr('a[href*="ads/library"]', 'href') || '',
            ad_delivery_start_time: new Date().toISOString(),
            ad_delivery_stop_time: null,
            currency: 'USD',
            spend: {},
            image_url: getAttr('img:not([alt=""])', 'src') || '',
            landing_page_url: getAttr('a[href]:not([href*="facebook"])', 'href') || ''
          });
        });`;

const newFb = `        adContainers.forEach((container, idx) => {
          const bodyText = (container as HTMLElement).innerText || '';
          const lines = bodyText.split('\\n').map(l => l.trim()).filter(Boolean);
          
          let snapshotUrl = '';
          const snapEl = container.querySelector('a[href*="ads/library"]');
          if (snapEl) snapshotUrl = snapEl.getAttribute('href') || '';
          
          let imgUrl = '';
          const imgEl = container.querySelector('img:not([alt=""])');
          if (imgEl) imgUrl = imgEl.getAttribute('src') || '';
          
          let landingUrl = '';
          const landingEl = container.querySelector('a[href]:not([href*="facebook"])');
          if (landingEl) landingUrl = landingEl.getAttribute('href') || '';
          
          results.push({
            id: \`ad_\${idx}_\${Date.now()}\`,
            page_name: lines[0] || 'Unknown Brand',
            ad_creative_bodies: [lines.slice(1, 4).join(' ')],
            ad_creative_link_titles: [lines[lines.length - 2] || ''],
            ad_creative_link_descriptions: [lines[lines.length - 1] || ''],
            ad_creative_link_captions: [''],
            ad_snapshot_url: snapshotUrl,
            ad_delivery_start_time: new Date().toISOString(),
            ad_delivery_stop_time: null,
            currency: 'USD',
            spend: {},
            image_url: imgUrl,
            landing_page_url: landingUrl
          });
        });`;

server = server.replace(oldFb, newFb);

// Patch 2: The landing page extraction
const oldLanding = `    const data = await page.evaluate(() => {
      const qs = (sel: string) => document.querySelector(sel);
      const qsa = (sel: string) => Array.from(document.querySelectorAll(sel));
      return {
        title: document.title,
        description: (qs('meta[name="description"]') as HTMLMetaElement)?.content || '',
        images: qsa('img').map(i => (i as HTMLImageElement).src).filter(Boolean).slice(0, 5),
        features: qsa('li').map(li => (li as HTMLElement).innerText).filter(t => t.length > 5 && t.length < 100).slice(0, 5),
        price: document.body.innerText.match(/\\$\\d+(\\.\\d{2})?/)?.[0] || '',
        marketingClaims: qsa('h1, h2, h3').map(h => (h as HTMLElement).innerText).filter(Boolean).slice(0, 3)
      };
    });`;

const newLanding = `    const data = await page.evaluate(() => {
      let desc = '';
      const meta = document.querySelector('meta[name="description"]');
      if (meta) desc = (meta as HTMLMetaElement).content || '';
      
      const images = Array.from(document.querySelectorAll('img'))
        .map(i => (i as HTMLImageElement).src)
        .filter(Boolean)
        .slice(0, 5);
        
      const features = Array.from(document.querySelectorAll('li'))
        .map(li => (li as HTMLElement).innerText)
        .filter(t => t.length > 5 && t.length < 100)
        .slice(0, 5);
        
      const marketingClaims = Array.from(document.querySelectorAll('h1, h2, h3'))
        .map(h => (h as HTMLElement).innerText)
        .filter(Boolean)
        .slice(0, 3);
        
      let price = '';
      const match = document.body.innerText.match(/\\$\\d+(\\.\\d{2})?/);
      if (match) price = match[0];
      
      return {
        title: document.title,
        description: desc,
        images,
        features,
        price,
        marketingClaims
      };
    });`;

server = server.replace(oldLanding, newLanding);

fs.writeFileSync('server.ts', server);
console.log('patched both evaluates');

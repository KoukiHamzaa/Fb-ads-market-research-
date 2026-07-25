const fs = require('fs');

let server = fs.readFileSync('server.ts', 'utf8');

const oldFb = `      // Extract ads from DOM
      const ads = await page.evaluate(() => {
        const results: any[] = [];
        // FB Ads Library wraps each ad in a div with role="article" or similar
        // Try multiple selector strategies
        let adContainers = Array.from(document.querySelectorAll('[data-testid="ad-archive-renderer"], [role="article"]'));
        if (adContainers.length === 0) {
           adContainers = Array.from(document.querySelectorAll('div[class*="x1yztbdb"]'));
        }
        adContainers.forEach((container, idx) => {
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
        });
        return results;
      });`;

const newFb = `      // Extract ads from DOM
      const ads = await page.evaluate(\`() => {
        const results = [];
        let adContainers = Array.from(document.querySelectorAll('[data-testid="ad-archive-renderer"], [role="article"]'));
        if (adContainers.length === 0) {
           adContainers = Array.from(document.querySelectorAll('div[class*="x1yztbdb"]'));
        }
        adContainers.forEach((container, idx) => {
          const bodyText = container.innerText || '';
          const lines = bodyText.split('\\\\n').map(l => l.trim()).filter(Boolean);
          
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
            id: 'ad_' + idx + '_' + Date.now(),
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
        });
        return results;
      }\`);`;

server = server.replace(oldFb, newFb);

const oldLanding = `    const data = await page.evaluate(() => {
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

const newLanding = `    const data = await page.evaluate(\`() => {
      let desc = '';
      const meta = document.querySelector('meta[name="description"]');
      if (meta) desc = meta.content || '';
      
      const images = Array.from(document.querySelectorAll('img'))
        .map(i => i.src)
        .filter(Boolean)
        .slice(0, 5);
        
      const features = Array.from(document.querySelectorAll('li'))
        .map(li => li.innerText)
        .filter(t => t.length > 5 && t.length < 100)
        .slice(0, 5);
        
      const marketingClaims = Array.from(document.querySelectorAll('h1, h2, h3'))
        .map(h => h.innerText)
        .filter(Boolean)
        .slice(0, 3);
        
      let price = '';
      const match = document.body.innerText.match(/\\\\$\\\\d+(\\\\.\\\\d{2})?/);
      if (match) price = match[0];
      
      return {
        title: document.title,
        description: desc,
        images,
        features,
        price,
        marketingClaims
      };
    }\`);`;

server = server.replace(oldLanding, newLanding);

fs.writeFileSync('server.ts', server);
console.log('patched evaluate to strings');

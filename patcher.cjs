const fs = require('fs');

// Patch server.ts
let server = fs.readFileSync('server.ts', 'utf8');

// Replace cookie selector
const oldCookie = `      try {
        const acceptBtn = await page.$('div[aria-label="Allow all cookies"], div[aria-label="Accept All"]');
        if (acceptBtn) await acceptBtn.click();
      } catch (e) {}`;

const newCookie = `      const cookieSelectors = [
        '[data-testid="cookie-policy-manage-dialog-accept-button"]',
        '[aria-label="Allow all cookies"]',
        '[aria-label="Accept All"]',
        'button:has-text("Accept All")',
        'button:has-text("Allow")',
      ];
      for (const sel of cookieSelectors) {
        try {
          const btn = await page.$(sel);
          if (btn) { await btn.click(); break; }
        } catch(e) {}
      }`;

server = server.replace(oldCookie, newCookie);

// Replace page.evaluate block for ads extraction
const oldAdsBlock = `      const ads = await page.evaluate(() => {
        const results: any[] = [];
        // The FB Ad Library uses varying obfuscated classes, but generally ads are in blocks.
        // We look for elements containing the word "Sponsored" or typical ad structures.
        // For the sake of this implementation, we attempt to extract text blocks representing ads.
        const containers = Array.from(document.querySelectorAll('div')).filter(el => 
          el.innerText && el.innerText.includes('Sponsored') && el.innerText.includes('ID: ')
        );
        
        // Deduplicate containers loosely based on text content
        const uniqueContainers = [];
        const seenTexts = new Set();
        for (const c of containers) {
           const idMatch = c.innerText.match(/ID: (\\d+)/);
           if (idMatch && !seenTexts.has(idMatch[1])) {
              seenTexts.add(idMatch[1]);
              uniqueContainers.push(c);
           }
        }

        for (const el of uniqueContainers) {
          const text = el.innerText || '';
          const lines = text.split('\\n').map(l => l.trim()).filter(Boolean);
          
          let pageName = 'Unknown Brand';
          let body = '';
          const idMatch = text.match(/ID: (\\d+)/);
          const id = idMatch ? idMatch[1] : Math.random().toString(36).substring(2);

          // Attempt to parse out basic fields based on typical text layout
          // Usually Page Name is one of the first few lines, before "Sponsored"
          const sponsoredIdx = lines.findIndex(l => l === 'Sponsored');
          if (sponsoredIdx > 0) {
             pageName = lines[sponsoredIdx - 1];
          }

          // Body text is usually after "Sponsored" and before typical link domain
          if (sponsoredIdx !== -1) {
             const bodyLines = lines.slice(sponsoredIdx + 1, sponsoredIdx + 4);
             body = bodyLines.join(' ');
          } else {
             body = lines.slice(0, 3).join(' ');
          }

          results.push({
            id,
            page_name: pageName,
            ad_creative_bodies: [body],
            ad_creative_link_titles: [lines[lines.length - 2] || ''],
            ad_creative_link_descriptions: [lines[lines.length - 1] || ''],
            ad_creative_link_captions: [''],
            ad_snapshot_url: '',
            ad_delivery_start_time: new Date().toISOString(),
            ad_delivery_stop_time: null,
            currency: 'USD',
            spend: {},
            image_url: '', // Needs deeper selector logic in reality
            landing_page_url: ''
          });
        }
        return results;
      });`;

const newAdsBlock = `      const ads = await page.evaluate(() => {
        const results: any[] = [];
        // FB Ads Library wraps each ad in a div with role="article" or similar
        // Try multiple selector strategies
        let adContainers = Array.from(document.querySelectorAll('[data-testid="ad-archive-renderer"], [role="article"]'));
        if (adContainers.length === 0) {
           adContainers = Array.from(document.querySelectorAll('div[class*="x1yztbdb"]'));
        }
        
        adContainers.forEach((container, idx) => {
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
        });
        return results;
      });`;

server = server.replace(oldAdsBlock, newAdsBlock);
fs.writeFileSync('server.ts', server);
console.log('server.ts patched');

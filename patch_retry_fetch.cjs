const fs = require('fs');
let index = fs.readFileSync('index.html', 'utf8');

const oldCatch = `        } catch (error) {
           if ((error.message === 'RateLimit' || error.message.includes('429')) && attempt < retries) {`;

const newCatch = `        } catch (error) {
           if ((error.message === 'RateLimit' || error.message.includes('429') || error.message === 'Failed to fetch' || error.message.includes('fetch')) && attempt < retries) {`;

index = index.replace(oldCatch, newCatch);
fs.writeFileSync('index.html', index);
console.log('patched retry to include Failed to fetch');

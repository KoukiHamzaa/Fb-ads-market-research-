const fs = require('fs');

let server = fs.readFileSync('server.ts', 'utf8');

server = server.replace(/model: 'gemini-2.0-flash'/, "model: 'gemini-2.5-flash-lite'");
fs.writeFileSync('server.ts', server);
console.log('patched model');

const http = require('http');
// Try with original credentials first
const data = JSON.stringify({ email: 'admin@sirabi.ao', password: 'SirabiAdmin2026!' });
const options = {
  hostname: '127.0.0.1',
  port: 3001,
  path: '/api/auth/login',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': data.length
  }
};
const req = http.request(options, (res) => {
  let body = '';
  res.on('data', (chunk) => { body += chunk; });
  res.on('end', () => { 
    console.log('Status:', res.statusCode, 'Body:', body);
    // Try with new credentials
    const data2 = JSON.stringify({ email: 'tchezapipa@gmail.com', password: '#Filas8144#' });
    const options2 = {
      hostname: '127.0.0.1',
      port: 3001,
      path: '/api/auth/login',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': data2.length
      }
    };
    const req2 = http.request(options2, (res2) => {
      let body2 = '';
      res2.on('data', (chunk) => { body2 += chunk; });
      res2.on('end', () => { 
        console.log('Status2:', res2.statusCode, 'Body2:', body2);
      });
    });
    req2.on('error', (e) => { console.error('Error2:', e); });
    req2.write(data2);
    req2.end();
  });
});
req.on('error', (e) => { console.error('Error:', e); });
req.write(data);
req.end();
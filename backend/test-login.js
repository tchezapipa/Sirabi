const http = require('http');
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
  res.on('end', () => { console.log('Status:', res.statusCode, 'Body:', body); });
});
req.on('error', (e) => { console.error(e); });
req.write(data);
req.end();
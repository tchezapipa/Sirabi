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
  console.log('Headers:', JSON.stringify(res.headers));
  res.on('data', (chunk) => { body += chunk; });
  res.on('end', () => { 
    console.log('Status:', res.statusCode);
    try {
      const parsed = JSON.parse(body);
      console.log('Parsed body:', JSON.stringify(parsed, null, 2));
      // Print stack if available
      if (parsed.error) console.log('Error:', parsed.error);
      if (parsed.success === false && parsed.stack) console.log('Stack:', parsed.stack);
    } catch(e) {
      console.log('Raw body:', body);
      console.log('Parse error:', e.message);
    }
  });
});

req.on('error', (e) => { 
  console.error('Request error:', e.message); 
});

req.write(data);
req.end();
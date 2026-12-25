const http = require('http');

// Test credential set 1: tchezapipa@gmail.com
const data1 = JSON.stringify({ email: 'tchezapipa@gmail.com', password: '#Filas8144#' });
const opts1 = {
  hostname: '127.0.0.1',
  port: 3001,
  path: '/api/auth/login',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': data1.length
  }
};

const req1 = http.request(opts1, (res) => {
  let body = '';
  res.on('data', (chunk) => { body += chunk; });
  res.on('end', () => { 
    console.log('=== Credential Set 1: tchezapipa@gmail.com / #Filas8144# ===');
    console.log('Status:', res.statusCode);
    try {
      const parsed = JSON.parse(body);
      console.log('Full response:', JSON.stringify(parsed, null, 2));
      if (parsed.success) {
        console.log('✅ Login bem-sucedido para tchezapipa@gmail.com');
      } else {
        console.log('❌ Login falhou:', parsed.error);
      }
    } catch(e) {
      console.log('Raw body:', body);
    }
    
    // Test credential set 2: admin@sirabi.ao
    const data2 = JSON.stringify({ email: 'admin@sirabi.ao', password: 'SirabiAdmin2026!' });
    const opts2 = {
      hostname: '127.0.0.1',
      port: 3001,
      path: '/api/auth/login',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': data2.length
      }
    };
    
    const req2 = http.request(opts2, (res2) => {
      let body2 = '';
      res2.on('data', (chunk) => { body2 += chunk; });
      res2.on('end', () => { 
        console.log('');
        console.log('=== Credential Set 2: admin@sirabi.ao / SirabiAdmin2026! ===');
        console.log('Status:', res2.statusCode);
        try {
          const parsed2 = JSON.parse(body2);
          console.log('Full response:', JSON.stringify(parsed2, null, 2));
          if (parsed2.success) {
            console.log('✅ Login bem-sucedido para admin@sirabi.ao');
          } else {
            console.log('❌ Login falhou:', parsed2.error);
          }
        } catch(e) {
          console.log('Raw body:', body2);
        }
        console.log('');
        console.log('=== RESUMO ===');
        console.log('tchezapipa@gmail.com / #Filas8144#: ', parsed.success ? '✅ OK' : '❌ Falha');
        console.log('admin@sirabi.ao / SirabiAdmin2026!: ', parsed2.success ? '✅ OK' : '❌ Falha');
      });
    });
    
    req2.on('error', (e) => { console.error('Error2:', e); });
    req2.write(data2);
    req2.end();
  });
});

req1.on('error', (e) => { console.error('Error1:', e); });
req1.write(data1);
req1.end();
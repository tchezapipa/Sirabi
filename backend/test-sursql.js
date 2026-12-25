const { Surreal } = require('surrealdb');

async function testSurrealDB() {
  try {
    const db = new Surreal();
    
    // Connect to SurrealDB
    console.log('Connecting to ws://127.0.0.1:8000/rpc...');
    await db.connect('ws://127.0.0.1:8000/rpc');
    console.log('✅ Connected to SurrealDB');
    
    // Try signing in with root/root
    console.log('Signing in as root...');
    await db.signin({ username: 'root', password: 'root' });
    console.log('✅ Signed in as root');
    
    // Use the sirabi namespace/database
    console.log('Using sirabi namespace/database...');
    await db.use({ namespace: 'sirabi', database: 'sirabi' });
    console.log('✅ Using sirabi/sirabi');
    
    // Check if users table exists and has data
    console.log('Checking users table...');
    const result = await db.query('SELECT * FROM type::table("users") LIMIT 10');
    console.log('Users result:', JSON.stringify(result, null, 2));
    
    // Check if we can query the admin
    console.log('Querying admin user...');
    const admin = await db.query('SELECT * FROM users WHERE email = $email', { email: 'admin@sirabi.ao' });
    console.log('Admin found:', admin);
    
  } catch (err) {
    console.error('❌ Error:', err.message);
    console.error('Stack:', err.stack);
  }
}

testSurrealDB();
const { connect, queryOne, close } = require('./db');

async function testUsers() {
  try {
    await connect();
    console.log('✅ Conectado ao SurrealDB');
    
    // Check admin@sirabi.ao
    const admin1 = await queryOne('SELECT * FROM type::record("users", $email) WHERE email = $email', { email: 'admin@sirabi.ao' });
    console.log('\n--- admin@sirabi.ao ---');
    console.log('Exists:', admin1 ? 'YES' : 'NO');
    if (admin1) {
      console.log('Email:', admin1.email);
      console.log('Role:', admin1.role);
      console.log('Is_active:', admin1.is_active);
    }
    
    // Check tchezapipa@gmail.com
    const admin2 = await queryOne('SELECT * FROM type::record("users", $email) WHERE email = $email', { email: 'tchezapipa@gmail.com' });
    console.log('\n--- tchezapipa@gmail.com ---');
    console.log('Exists:', admin2 ? 'YES' : 'NO');
    if (admin2) {
      console.log('Email:', admin2.email);
      console.log('Role:', admin2.role);
      console.log('Is_active:', admin2.is_active);
    }
    
    // List all users
    const allUsers = await queryOne('SELECT * FROM users');
    console.log('\n--- Todos os usuários ---');
    if (allUsers && allUsers.total > 0) {
      const users = await queryAll('SELECT * FROM users');
      console.log('Total:', allUsers.total);
      users.forEach((u, i) => {
        console.log(` ${i+1}. Email: ${u.email}, Role: ${u.role}, Active: ${u.is_active}`);
      });
    } else {
      console.log('Nenhum usuário encontrado');
    }
    
  } catch (err) {
    console.error('❌ Erro:', err.message);
  } finally {
    await close();
  }
}

testUsers();
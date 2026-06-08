// Setter opp en admin bruker ved å kjøre node createAdmin.js i consollen (skrevet fullstendig av KI)

const bcrypt = require('bcrypt');
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
    host: '127.0.0.1',
    port: 3306,
    user: 'root',
    password: 'root',
    database: 'nydalenvgs',
});

async function createAdmin_() {
    // Change these before running
    const username_ = 'admin';
    const password_ = 'Passord01';
    const firstname_ = 'Admin';
    const lastname_ = 'User';

    const hash_ = await bcrypt.hash(password_, 10);

    // Get the admin role_id
    const [roles_] = await pool.query(`SELECT rolle_id FROM rolle WHERE navn = 'admin'`);
    if (roles_.length === 0) {
        console.log('No admin role found — inserting roles first...');
        await pool.query(`INSERT INTO rolle (navn) VALUES ('admin'), ('teacher'), ('student')`);
        var [roles2_] = await pool.query(`SELECT rolle_id FROM rolle WHERE navn = 'admin'`);
        var role_id_ = roles2_[0].rolle_id;
    } else {
        var role_id_ = roles_[0].rolle_id;
    }

    await pool.execute(
        `INSERT INTO bruker (brukernavn, passord, fornavn, etternavn, rolle_id) VALUES (?, ?, ?, ?, ?)`,
        [username_, hash_, firstname_, lastname_, role_id_]
    );

    console.log(`Admin user "${username_}" created successfully`);
    await pool.end();
}

createAdmin_().catch(console.error);
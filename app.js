//The code in the follwing software is based on earlyer work from /serie. Rewritten with help from claud (not prowed of that D: )

const express = require('express');
const mysql = require('mysql2/promise'); // needed do to using mariadb, download using 'mysql2'
const bcrypt = require('bcrypt'); //to be able to protect passwords
const session = require('express-session');
const app = express();
const port = 3000; // What port is in use

const pool = mysql.createPool({ // used do to maria.db being used
    host: '127.0.0.1',
    port: 3306,
    user: 'root',
    password: 'root', //later: put in an env file for safty
    database: 'nydalenvgs',
    connectionLimit: 5,
    multipleStatements: true,
});

/*
-------------------------------
    MIDDLEWARE
-------------------------------
*/

app.use(express.static('public')); //Middleware to serv static files from public
app.use(express.json()); //middleware for parse JSON from request body
app.use(express.urlencoded({extended: true})); //DO NOT REMOVE!!! allows you to get info from the search bar

const path = require('path'); //handles the file paths

//if the database dose not exist. Create it ⤵
pool.query(`
CREATE TABLE IF NOT EXISTS rolle (
    rolle_id INTEGER PRIMARY KEY AUTO_INCREMENT,
    navn TEXT
);

CREATE TABLE IF NOT EXISTS fag (
    fag_id INTEGER PRIMARY KEY AUTO_INCREMENT,
    navn TEXT,
    fag_identifikasjon TEXT
);

CREATE TABLE IF NOT EXISTS adresse (
    postnummer INTEGER PRIMARY KEY,
    poststed TEXT,
    gatenavn TEXT,
    gatenummer INTEGER
);

CREATE TABLE IF NOT EXISTS time (
    time_id INTEGER PRIMARY KEY AUTO_INCREMENT,
    rom TEXT,
    er_godtatt INTEGER,
    fag_id INTEGER,
    FOREIGN KEY (fag_id) REFERENCES fag(fag_id)
);

CREATE TABLE IF NOT EXISTS utstyr (
    utstyr_id INTEGER PRIMARY KEY AUTO_INCREMENT,
    datamodell TEXT,
    oprativsystem TEXT
);

CREATE TABLE IF NOT EXISTS bruker (
    bruker_id INTEGER PRIMARY KEY AUTO_INCREMENT,
    fornavn TEXT,
    etternavn TEXT,
    brukernavn TEXT UNIQUE,
    passord TEXT,
    epost TEXT,
    telefonnummer TEXT,
    rolle_id INTEGER,
    postnummer INTEGER,
    utstyr_id INTEGER,
    FOREIGN KEY (rolle_id) REFERENCES rolle(rolle_id),
    FOREIGN KEY (postnummer) REFERENCES adresse(postnummer),
    FOREIGN KEY (utstyr_id) REFERENCES utstyr(utstyr_id)
);

CREATE TABLE IF NOT EXISTS fag_bruker (
    fag_bruker_id INTEGER PRIMARY KEY AUTO_INCREMENT,
    fag_id INTEGER,
    bruker_id INTEGER,
    FOREIGN KEY (fag_id) REFERENCES time(fag_id),
    FOREIGN KEY (bruker_id) REFERENCES bruker(bruker_id)
);

CREATE TABLE IF NOT EXISTS bruker_time (
    bruker_time_id INTEGER PRIMARY KEY AUTO_INCREMENT,
    time_id INTEGER,
    bruker_id INTEGER,
    FOREIGN KEY (time_id) REFERENCES time(time_id),
    FOREIGN KEY (bruker_id) REFERENCES bruker(bruker_id)
);
`);

app.use(
  session({ //to avoid having id in the url for safty and readability
    secret: "secretKey", //incrypt the session-ID (move to an env file for safty)
    resave: false, // Won't save a unchanged session (to avoid unaceserry saves)
    saveUninitialized: false, // Won't save a empty session
    cookie: {
      secure: false, // using http whitch is not secure, and therfor is this sett to false. Change to 'true' if using https
      maxAge: 1000 * 60 * 60 // session expier after 1 houre 
    },
  })
);

//everything under /private requires user to be logd in ⤵
app.use('/private', requireLogin_, express.static(path.join(__dirname, "private"))); 


app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html")); //sets where / takes user
});

/* 
-------------------------------
    DATABASE
-------------------------------
*/

/* ----------
    Paths settup
---------- */

function requireLogin_(req, res, next) { //user must be logd in and have a session
    if (!req.session.sessionUser_) {//if user dosn't have a session
    return res.redirect("/"); //redirect to /index.html
    }
  next(); //if they are logd in, then let them continue
}

function requireAdmin_(req, res, next) { //user must be logd in and have a session

    if (!req.session.sessionUser_ || req.session.sessionUser_.role_ !== 'admin') {//if user dosn't have a session
    return res.status("403").json({message: "Access denied! Admin access only!!"}); //redirect to /index.html
    }
  next(); //if they are logd in, then let them continue
}

function reqTeacherOrAdmin_(req, res, next) { //user must be logd in and have a session
    const role_ = req.session.sessionUser_?.role_;
    if (!role_ || (role_ !== 'admin' && role_ !== 'teacher')) {//if user dosn't have a session
    return res.status("403").json({message: "Access denied! Teacher or admin access only!!"}); //redirect to /index.html
    }
  next(); //if they are logd in, then let them continue
}

function requireIT_(req, res, next) { //user must be logd in and have a session

    if (!req.session.sessionUser_ || req.session.sessionUser_.role_ !== 'IT-department') {//if user dosn't have a session
    return res.status("403").json({message: "Access denied! IT-access only access only!!"}); //redirect to /index.html
    }
  next(); //if they are logd in, then let them continue
}

app.post('/login_', async (req,res) => { //users with an account can log in
    const { inUsername_, inPassword_} = req.body;  //get the username, password and nickname from the form in index.html

    const [users_] = await pool.query ( //checks if user exsists and get user info like role
        `SELECT b.*, r.navn AS rolle_navn
        FROM bruker b
        LEFT JOIN rolle r ON b.rolle_id = r.rolle_id
        WHERE b.brukernavn = ?`,
        [inUsername_]
    );

    if (users_.length === 0) { //if user dosn not exsist, show message under
        return res.status(401).json({ message: "Invalid login information. Try again"});
    }

    const user_ = users_[0];
    const passwordMatch_ = await bcrypt.compare(inPassword_, user_.passord); //checks if password matches or not

    if (!passwordMatch_) {
        return res.status(401).json({ message:"invalid. Try again with a different username or password :)"});
    }

      req.session.sessionUser_ = { //if they do, get info for session
        username_ : user_.brukernavn,
        firstname_ : user_.fornavn,
        lastname_ : user_.etternavn,
        userId_ : user_.bruker_id,
        role_ : user_.rolle_navn ?? 'student' //if no role is set. Student is the fallback
    };

    return res.redirect('/private/dashboard.html'); //sends user to dashbord if user is accepted
});

app.get('/api/sessionUser', (req, res) => {
    if (req.session.sessionUser_) {
        res.json(req.session.sessionUser_);
    } else {
        res.status(401).json({ message: "Not logged in" });
    }
});

app.get('/api/users_', requireLogin_, reqTeacherOrAdmin_, async (req, res) => { //example of a simple route where all users are shown
    try {
        const [rows] = await pool.query(`SELECT b.bruker_id, b.fornavn, b.etternavn, b.brukernavn, b.epost, r.navn
            AS rolle_navn
            FROM bruker b
            LEFT JOIN rolle r ON b.rolle_id = r.rolle_id
            ORDER BY b.etternavn, b.fornavn`
        );
        res.json(rows);
    } catch (error_) {
        console.log(error_);
        res.status(500).json({ error: "Failed to fetch users"});
    }
});

app.get('/api/dataInfo_', requireLogin_, requireIT_, async (req, res) => { //example of a simple route where all users are shown
    try {
        const [rows] = await pool.query(`SELECT datamodell, oprativsystem FROM utstyr`
        );
        res.json(rows);
    } catch (error_) {
        console.log(error_);
        res.status(500).json({ error: "Failed to fetch datainfo"});
    }
});

app.get('/api/myInfo_', requireLogin_, async (req, res) => {
    try {
        const [rows_] = await pool.query(
            `SELECT b.bruker_id, b.fornavn, b.etternavn, b.brukernavn, b.epost, r.navn
            AS rolle_navn
            FROM bruker b
            LEFT JOIN rolle r ON b.rolle_id = r.rolle_id
            WHERE b.bruker_id = ?`,
            [req.session.sessionUser_.userId_]
        );
        if (rows_.length === 0) return res.status(404).json ({ message: "User not found :["});
        res.json(rows_[0]);
    } catch (error) {
        console.error(error_);
        res.status(500).json({message:"Failed to fetch your info"});
    }
});

app.get('/api/roles_', requireLogin_, requireAdmin_, async (req, res) => {
    try {
        const [rows_] = await pool.query('SELECT * FROM rolle');
        res.json(rows_);
    } catch (error_) {
        console.error(error_);
        res.status(500).json({ message: "Failed to fetch roles" });
    }
});

app.post('/api/createUser_', requireLogin_, requireAdmin_, async (req, res) => { //adds new users to database
    const {username_, password_, firstname_, lastname_, email_, roleId_ } = req.body;

    var firstThree_ = firstname_.substring(0,3); //gets the first three letters from firstname
    var lastThree_ = lastname_.substring(0,3); //gets the first three letters from lastname
    let newUsername_ = firstThree_ + lastThree_; //puts the letters together to form username

    // if username is taken, add an incrementing number to the end until its free
    let counter_ = 1;
    let usernameToCheck_ = newUsername_;
    while (true) {
        const [existing_] = await pool.query(
            'SELECT bruker_id FROM bruker WHERE brukernavn = ?', [usernameToCheck_]
        );
        if (existing_.length === 0) break; // username is free
        usernameToCheck_ = newUsername_ + counter_; // e.g. olanor1, olanor2...
        counter_++;
    }
    newUsername_ = usernameToCheck_;
    console.log(newUsername_);

    const [existing_] = await pool.query(
        'SELECT bruker_id FROM bruker WHERE brukernavn = ?', [newUsername_] //checkjs if username is availeble
    );

    if (existing_.length > 0) {
        return res.status(400).json({ message: "Username already taken" });
    }

    try {
        const hash_ = await bcrypt.hash(password_, 10) //inrypts the password using saltrounds and hashing
        const [stmt_] = await pool.execute( //cheking multiple rows, so use []. (Query = get, execute = do)
        'INSERT INTO bruker (brukernavn, passord, fornavn, etternavn, epost, rolle_id) VALUES (?, ?, ?, ?, ?, ?)', 
      [newUsername_, hash_, firstname_, lastname_, email_ ?? null, roleId_ ?? null] // Mariadb uses [varible] insted of run/get to send querys to/from database 
    );
    res.status(201).json({ message: "New user added", id: stmt_.insertId }); //lets user know they where added sucsesfully
  } catch (error){ //if an error happens
    console.log(error);
    res.status(500).json({message: "There was a problem with creating user. Please try again."}); //informs user of error
    }
});

app.put('/api/updateUser_/:id', requireLogin_, requireAdmin_, async (req, res) => {
    const target_id_ = req.params.id;
    const { firstname_, lastname_, email_, roleId_ } = req.body;

    try {
        await pool.execute(
            'UPDATE bruker SET fornavn = ?, etternavn = ?, epost = ?, rolle_id = ? WHERE bruker_id = ?',
            [firstname_, lastname_, email_ ?? null, roleId_ ?? null, target_id_]
        );
        res.json({ message: "User updated" });
    } catch (error_) {
        console.error(error_);
        res.status(500).json({ message: "Failed to update user" });
    }
});

app.put('/api/updateMyInfo_', requireLogin_, async (req, res) => {
    const { firstname_, lastname_, email_ } = req.body;
    const userId_ = req.session.sessionUser_.userId_;
 
    try {
        await pool.execute(
            'UPDATE bruker SET fornavn = ?, etternavn = ?, epost = ? WHERE bruker_id = ?',
            [firstname_, lastname_, email_ ?? null, userId_]
        );
        // Keep session names in sync
        req.session.sessionUser_.firstname_ = firstname_;
        req.session.sessionUser_.lastname_  = lastname_;
        res.json({ message: "Your info updated" });
    } catch (error_) {
        console.error(error_);
        res.status(500).json({ message: "Failed to update info" });
    }
});

app.delete('/api/deleteUser_/:id', requireLogin_, requireAdmin_, async (req, res) => {
    const target_id_ = req.params.id;
    try {
        await pool.execute('DELETE FROM bruker WHERE bruker_id = ?', [target_id_]);
        res.json({ message: "User deleted" });
    } catch (error_) {
        console.error(error_);
        res.status(500).json({ message: "Failed to delete user" });
    }
});

app.post('/logout_', (req, res) => {
    req.session.destroy(() => {
        res.redirect('/');
    });
});

app.listen(port, () => { //starts up the server and says where to find it
    console.log(`website running at http://localhost:${port}`);
});
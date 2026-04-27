import express from 'express';
import mysql from 'mysql2/promise';
import bcrypt from 'bcrypt';
import session from 'express-session';

const app = express();
app.set('view engine', 'ejs');
app.use(express.static('public'));
//for Express to get values using the POST method
app.use(express.urlencoded({extended:true}));
//setting up database connection pool, replace values in red
const pool = mysql.createPool({
    host: "sp6xl8zoyvbumaa2.cbetxkdyhwsb.us-east-1.rds.amazonaws.com",
    user: "n64n606uw3q2glzl",
    password: "xmwhaylm451i6jlo",
    database: "huc11wckpzagmk50",
    connectionLimit: 10,
    waitForConnections: true
});

//setting sessions
app.set('trust proxy', 1) // trust first proxy
app.use(session({
  secret: 'keyboard cat',
  resave: false,
  saveUninitialized: true
//   cookie: { secure: true }
}))

app.use((req,res,next)=>{
  res.locals.fullName = req.session.fullName || "";
  next();
})


//routes
app.get('/', (req, res) => {
   res.render('login.ejs')
});

app.get('/profile', isUserAuthenticated, (req, res) => {

//    if (req.session.authenticated) { 
//      res.render('profile.ejs')
//    } else {
//      res.redirect("/");
//    }

  res.render('profile.ejs')

});

app.get('/settings', isUserAuthenticated,  (req, res) => {

  res.render("settings.ejs")
   
});

app.get('/logout', (req, res) => {
   req.session.destroy();
   res.redirect("/");
});

//route that checks username and password
app.post('/loginProcess', async (req, res) => {
//    let username = req.body.username;
//    let password = req.body.password;
   let {username, password} = req.body;
   console.log(username + ": " + password);

   let hashedPassword = "";

   let sql = `SELECT *
              FROM admin
              WHERE username = ?`;
   const [rows] = await pool.query(sql, [username]);

   if (rows.length > 0) { //username was found in the database
       hashedPassword = rows[0].password;
   }
 
   const match = await bcrypt.compare(password, hashedPassword);

   if (match) {
     req.session.authenticated = true;
     req.session.fullName = rows[0].firstName + " " + rows[0].lastName;
      res.redirect('/home')
    } else {
     let loginError = "Wrong Credentials! Try again!"
     res.locals.loginError= "wrong credentials"
     res.render('login.ejs');
   }
});
 
app.get("/dbTest", async(req, res) => {
   try {
        const [rows] = await pool.query("SELECT CURDATE()");
        res.send(rows);
    } catch (err) {
        console.error("Database error:", err);
        res.status(500).send("Database error!");
    }
});//dbTest

//middleware functions

function isUserAuthenticated(req, res, next){
    if (req.session.authenticated) { 
      next();
   } else {
     res.redirect("/");
   }
}


//routes
app.get('/home',isUserAuthenticated, (req, res) => {
  res.render('home.ejs')
});

app.get('/authors',isUserAuthenticated, async (req, res) => {
  let sql = `SELECT authorId, firstName, lastName
             FROM authors
             ORDER BY lastName`;
   const [authors] = await pool.query(sql); 
   console.log(authors);              
  res.render('authors.ejs', {authors})
});

app.get('/quotes', isUserAuthenticated, async (req, res) => {
  let sql = `SELECT quote,quoteId from quotes 
  order by quote`;
   const [quotes] = await pool.query(sql); 
   console.log(quotes);              
  res.render('quotes.ejs', {quotes})
});




app.get('/updateQuote',isUserAuthenticated, async (req, res) => {
  let quoteId = req.query.quoteId;
  let sql = `select * from quotes
             WHERE quoteId = ?`;
  const [quoteInfo] = await pool.query(sql, [quoteId]); 

  let authorSql ='select authorId, firstName,lastName from authors';
  const [authorsList] = await pool.query(authorSql);
  console.log(authorsList);
  res.render('updateQuote.ejs', {quoteInfo,authorsList})
});


//Displays the form to update an existing author
app.get('/updateAuthor',isUserAuthenticated, async (req, res) => {
  let authorId = req.query.authorId;
  let sql = `SELECT *, DATE_FORMAT(dob, '%Y-%m-%d') ISOdob, DATE_FORMAT(dod, '%Y-%m-%d') ISOdod
             FROM authors
             WHERE authorId = ?`;
  const [authorInfo] = await pool.query(sql, [authorId]); 
  res.render('updateAuthor.ejs', {authorInfo})
});


app.get('/deleteAuthor',isUserAuthenticated, async (req, res) => {
  let authorId = req.query.authorId;

  let sql = `Delete from authors
              where authorId =?;
             `;
  let sqlParams = [authorId];              
  const [rows] = await pool.query(sql, sqlParams);
  res.redirect('/authors')
});







app.post('/updateAuthor',isUserAuthenticated, async (req, res) => {
  let firstName = req.body.firstName;
  let lastName = req.body.lastName;
  let dob = req.body.dob;
  let sex = req.body.sex;
  let authorId = req.body.authorId;

  let sql = `UPDATE authors
             SET
             firstName = ?,
             lastName = ?,
             dob = ?,
             sex = ?
             WHERE authorId = ?
             `;
  let sqlParams = [firstName, lastName, dob, sex, authorId];              
  const [rows] = await pool.query(sql, sqlParams);
  res.redirect('/authors')
});


app.post('/updateQuote',isUserAuthenticated, async (req, res) => {
  let quoteId =req.body.quoteId;
  let authorId = req.body.authorId;
  let quote = req.body.quote;

  let sql = `UPDATE quotes
             SET
             quote = ?,
             authorId = ?
             WHERE quoteId = ?
             `;
  let sqlParams = [quote, authorId, quoteId];              
  const [rows] = await pool.query(sql, sqlParams);
  res.redirect('/quotes')
});



//route to display the form to add a new author
app.get('/addAuthor',isUserAuthenticated, (req, res) => {
  res.render('addAuthor.ejs')
});

//route to save the author info into the database
app.post('/addAuthor',isUserAuthenticated, async (req, res) => {

   let firstName = req.body.firstName;
   let lastName = req.body.lastName;
   let dob = req.body.dob;
   let bio = req.body.bio;

   let sql = `INSERT INTO authors
              (firstName, lastName, dob, biography)
              VALUES
              (?, ?, ?, ?)`;
   let sqlParams = [firstName, lastName, dob, bio];

   const [rows] = await pool.query(sql, sqlParams);

  res.redirect('/');

});

//route to display the form to add a new quote
app.get('/addQuotes', isUserAuthenticated, (req, res) => {

   //get list of authors
   //get list of categories

  res.render('addQuotes.ejs')
});


app.get("/dbTest", async(req, res) => {
  try {
       const [rows] = await pool.query("SELECT CURDATE()");
       res.send(rows);
   } catch (err) {
       console.error("Database error:", err);
       res.status(500).send("Database error!");
   }
});//dbTest

app.listen(3000, ()=>{
    console.log("Express server running")
})
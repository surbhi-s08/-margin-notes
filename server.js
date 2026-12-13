
const express = require('express');
const crypto = require('node:crypto');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const dbPath = process.env.DB_PATH || path.join(__dirname, 'blog.db');
const db = new DatabaseSync(dbPath);

db.exec(`
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  username TEXT UNIQUE NOT NULL COLLATE NOCASE,
  hash TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  expires INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  author_id INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
`);

// -------------------- DATABASE MIGRATIONS --------------------

// Add category to existing posts table
const postColumns = db.prepare('PRAGMA table_info(posts)').all();

if (!postColumns.some(column => column.name === 'category')) {
  db.exec(`
    ALTER TABLE posts
    ADD COLUMN category TEXT NOT NULL DEFAULT 'Other'
  `);
}

// Add profile fields to existing users table
const userColumns = db.prepare('PRAGMA table_info(users)').all();

if (!userColumns.some(column => column.name === 'full_name')) {
  db.exec(`
    ALTER TABLE users
    ADD COLUMN full_name TEXT NOT NULL DEFAULT ''
  `);
}

if (!userColumns.some(column => column.name === 'mobile')) {
  db.exec(`
    ALTER TABLE users
    ADD COLUMN mobile TEXT NOT NULL DEFAULT ''
  `);
}

// -------------------- APP SETUP --------------------

const app = express();

app.use(express.json({ limit: '100kb' }));
app.use(express.static(path.join(__dirname, 'public')));

// -------------------- HELPERS --------------------

const fail = (status, message) =>
  Object.assign(new Error(message), { status });

const sha = value =>
  crypto.createHash('sha256').update(value).digest('hex');

const scrypt = (password, salt) =>
  crypto.scryptSync(password, salt, 32).toString('hex');

const CATEGORIES = [
  'Technology',
  'Education',
  'Lifestyle',
  'Personal',
  'Career',
  'Other'
];

function text(value, name, min, max) {
  const v = typeof value === 'string' ? value.trim() : '';

  if (v.length < min || v.length > max) {
    throw fail(400, `${name} must be ${min}-${max} characters`);
  }

  return v;
}

function category(value) {
  const selected = typeof value === 'string'
    ? value.trim()
    : 'Other';

  if (!CATEGORIES.includes(selected)) {
    throw fail(400, 'Please select a valid category');
  }

  return selected;
}

// -------------------- AUTHENTICATION --------------------

function auth(req, res, next) {
  try {
    const token = (req.headers.authorization || '')
      .replace(/^Bearer\s+/i, '');

    const user = db.prepare(`
      SELECT
        u.id,
        u.username,
        u.full_name AS fullName,
        u.mobile
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token = ? AND s.expires > ?
    `).get(sha(token), Date.now());

    if (!user) {
      return next(fail(401, 'Please log in'));
    }

    req.user = user;
    next();

  } catch (error) {
    next(error);
  }
}

function startSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');

  db.prepare(`
    INSERT INTO sessions(token, user_id, expires)
    VALUES (?, ?, ?)
  `).run(
    sha(token),
    userId,
    Date.now() + 7 * 864e5
  );

  const user = db.prepare(`
    SELECT
      id,
      username,
      full_name AS fullName,
      mobile
    FROM users
    WHERE id = ?
  `).get(userId);

  return { token, user };
}

// -------------------- REGISTER --------------------

app.post('/api/register', (req, res, next) => {
  try {
    const fullName = text(
      req.body?.fullName,
      'Full Name',
      2,
      60
    );

    const mobile = text(
      req.body?.mobile,
      'Mobile Number',
      10,
      10
    );

    const email = text(
      req.body?.username,
      'Email',
      5,
      100
    ).toLowerCase();

    const password = text(
      req.body?.password,
      'Password',
      8,
      100
    );

    if (!/^[0-9]{10}$/.test(mobile)) {
      throw fail(400, 'Enter a valid 10-digit mobile number');
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw fail(400, 'Enter a valid email address');
    }

    // Only email must be unique.
    // Full name and mobile can be repeated.
    const existingUser = db.prepare(`
      SELECT id FROM users WHERE username = ?
    `).get(email);

    if (existingUser) {
      throw fail(
        409,
        'This email is already registered. Please log in.'
      );
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = `${salt}:${scrypt(password, salt)}`;

    const result = db.prepare(`
      INSERT INTO users (
        username,
        full_name,
        mobile,
        hash
      )
      VALUES (?, ?, ?, ?)
    `).run(
      email,
      fullName,
      mobile,
      passwordHash
    );

    const session = startSession(Number(result.lastInsertRowid));

    res.status(201).json(session);

  } catch (error) {
    next(error);
  }
});

// -------------------- LOGIN --------------------

app.post('/api/login', (req, res, next) => {
  try {
    const email = text(
      req.body?.username,
      'Email',
      5,
      100
    ).toLowerCase();

    const password = text(
      req.body?.password,
      'Password',
      8,
      100
    );

    const user = db.prepare(`
      SELECT * FROM users WHERE username = ?
    `).get(email);

    if (!user) {
      throw fail(401, 'Wrong email or password');
    }

    const [salt, hash] = user.hash.split(':');

    const actualHash = scrypt(password, salt);

    if (!crypto.timingSafeEqual(
      Buffer.from(hash, 'hex'),
      Buffer.from(actualHash, 'hex')
    )) {
      throw fail(401, 'Wrong email or password');
    }

    res.json(startSession(user.id));

  } catch (error) {
    next(error);
  }
});

// -------------------- MY PROFILE --------------------

app.get('/api/me', auth, (req, res) => {
  res.json({
    user: req.user
  });
});


// UPDATE PROFILE
app.put('/api/me', auth, (req, res, next) => {
  try {
    const fullName = text(req.body?.fullName, 'Full Name', 2, 60);
    const mobile = text(req.body?.mobile, 'Mobile Number', 10, 10);

    if (!/^[0-9]{10}$/.test(mobile)) {
      throw fail(400, 'Enter a valid 10-digit mobile number');
    }

    db.prepare(`
      UPDATE users
      SET full_name = ?, mobile = ?
      WHERE id = ?
    `).run(fullName, mobile, req.user.id);

    const user = db.prepare(`
      SELECT
        id,
        username,
        full_name AS fullName,
        mobile
      FROM users
      WHERE id = ?
    `).get(req.user.id);

    res.json({ user });

  } catch (error) {
    next(error);
  }
});

// -------------------- LOGOUT --------------------

app.post('/api/logout', auth, (req, res, next) => {
  try {
    const token = req.headers.authorization
      .replace(/^Bearer\s+/i, '');

    db.prepare(`
      DELETE FROM sessions WHERE token = ?
    `).run(sha(token));

    res.status(204).end();

  } catch (error) {
    next(error);
  }
});

// -------------------- POST HELPERS --------------------

const SELECT = `
  SELECT p.*, u.username AS author
  FROM posts p
  JOIN users u ON u.id = p.author_id
`;

function findPost(id) {
  const post = db.prepare(`
    ${SELECT}
    WHERE p.id = ?
  `).get(Number(id) || 0);

  if (!post) {
    throw fail(404, 'Post not found');
  }

  return post;
}

function ownPost(req) {
  const post = findPost(req.params.id);

  if (post.author_id !== req.user.id) {
    throw fail(403, 'You can only change your own posts');
  }

  return post;
}

function fields(body) {
  return [
    text(body?.title, 'Title', 3, 120),
    text(body?.content, 'Content', 10, 20000),
    category(body?.category)
  ];
}

// -------------------- EXPLORE: ALL POSTS --------------------

app.get('/api/posts', (req, res, next) => {
  try {
    const page = Math.max(
      1,
      parseInt(req.query.page, 10) || 1
    );

    const q = `%${String(req.query.q || '').slice(0, 100)}%`;

    const selectedCategory = String(
      req.query.category || 'All'
    );

    if (
      selectedCategory !== 'All' &&
      !CATEGORIES.includes(selectedCategory)
    ) {
      throw fail(400, 'Invalid category');
    }

    let where = `
      WHERE (p.title LIKE ? OR p.content LIKE ?)
    `;

    const params = [q, q];

    if (selectedCategory !== 'All') {
      where += ' AND p.category = ?';
      params.push(selectedCategory);
    }

    const rows = db.prepare(`
      ${SELECT}
      ${where}
      ORDER BY p.id DESC
      LIMIT 6 OFFSET ?
    `).all(...params, (page - 1) * 6);

    const { n } = db.prepare(`
      SELECT COUNT(*) AS n
      FROM posts p
      ${where}
    `).get(...params);

    res.json({
      posts: rows,
      page,
      pages: Math.max(1, Math.ceil(n / 6))
    });

  } catch (error) {
    next(error);
  }
});

// -------------------- MY BLOGS --------------------

app.get('/api/my-posts', auth, (req, res, next) => {
  try {
    const posts = db.prepare(`
      ${SELECT}
      WHERE p.author_id = ?
      ORDER BY p.id DESC
    `).all(req.user.id);

    res.json({ posts });

  } catch (error) {
    next(error);
  }
});

// -------------------- SINGLE POST --------------------

app.get('/api/posts/:id', (req, res, next) => {
  try {
    res.json(findPost(req.params.id));

  } catch (error) {
    next(error);
  }
});

// -------------------- CREATE POST --------------------

app.post('/api/posts', auth, (req, res, next) => {
  try {
    const result = db.prepare(`
      INSERT INTO posts (
        title,
        content,
        category,
        author_id
      )
      VALUES (?, ?, ?, ?)
    `).run(
      ...fields(req.body),
      req.user.id
    );

    res.status(201).json(
      findPost(result.lastInsertRowid)
    );

  } catch (error) {
    next(error);
  }
});

// -------------------- EDIT POST --------------------

app.put('/api/posts/:id', auth, (req, res, next) => {
  try {
    const post = ownPost(req);

    db.prepare(`
      UPDATE posts
      SET
        title = ?,
        content = ?,
        category = ?,
        updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
      WHERE id = ?
    `).run(
      ...fields(req.body),
      post.id
    );

    res.json(findPost(post.id));

  } catch (error) {
    next(error);
  }
});

// -------------------- DELETE POST --------------------

app.delete('/api/posts/:id', auth, (req, res, next) => {
  try {
    const post = ownPost(req);

    db.prepare(`
      DELETE FROM posts WHERE id = ?
    `).run(post.id);

    res.status(204).end();

  } catch (error) {
    next(error);
  }
});

// -------------------- UNKNOWN API --------------------

app.use('/api', (req, res) => {
  res.status(404).json({
    error: 'Unknown endpoint'
  });
});

// -------------------- ERROR HANDLING --------------------

app.use((err, req, res, next) => {
  let status = err.status || 500;
  let message = err.message;

  // Handle duplicate email even if two requests arrive together.
  if (
    err.code === 'ERR_SQLITE_CONSTRAINT_UNIQUE' ||
    err.code === 'SQLITE_CONSTRAINT_UNIQUE'
  ) {
    status = 409;
    message = 'This email is already registered. Please log in.';
  }

  if (status === 500) {
    console.error(err);
    message = 'Something went wrong on the server';
  }

  res.status(status).json({
    error: message
  });
});

// -------------------- START SERVER --------------------

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Blog running at http://localhost:${PORT}`);
});

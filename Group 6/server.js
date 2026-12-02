// Clothing shop backend: Express + SQLite (file: clothing.db)
const express = require("express");
const Database = require("better-sqlite3");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const path = require("path");

const PORT = process.env.PORT || 3000;
const DELIVERY_FEE = 100;
const VOUCHERS = { SAVE10: 10 };

// On Railway set DB_PATH=/data/clothing.db (a Volume) so the data survives redeploys
const DB_PATH = process.env.DB_PATH || path.join(__dirname, "clothing.db");
require("fs").mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

// ---------- Schema ----------
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  price REAL NOT NULL,
  image TEXT NOT NULL DEFAULT '',
  stock INTEGER NOT NULL DEFAULT 50,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  number TEXT NOT NULL UNIQUE,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  email TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL,
  city TEXT NOT NULL,
  method TEXT NOT NULL,
  subtotal REAL NOT NULL,
  discount REAL NOT NULL,
  shipping REAL NOT NULL,
  total REAL NOT NULL,
  status TEXT NOT NULL DEFAULT 'Processing',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  price REAL NOT NULL,
  qty INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`);

// ---------- Seed data (only when tables are empty) ----------
if (db.prepare("SELECT COUNT(*) c FROM products").get().c === 0) {
  const P = [
    ["Zip-Up Hoodie", "jackets", 1600, "https://storage.googleapis.com/hypeclothinga-media/__sized__/products/Chrome_Hearts__Soap__Water_Zip_Hoodie_hype_clothinga_limited_edition.002-thumbnail-1080x1080-70.jpeg"],
    ["White Zip-Up Hoodie", "jackets", 1500, "https://endlesssupply.com/cdn/shop/files/chrome-hearts-t-bar-script-white-zip-up-hoodie-5720517_097e69e3-d7f0-43a4-9758-fb4de14ca928.webp?v=1792024222&width=533"],
    ["Jacket 3", "jackets", 1700, "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQG1j2mfGrWuavn0gPr_qfcxJir_v6wZU6YFGjQYok6dOzcryoP6T8RyJLY&s=10"],
    ["T-Shirt 1", "tshirts", 800, "https://culture-circle.gumlet.io/image-hygiene-v1/20260730/size-delivery/products/155911/3157546-e121b082fbc6.webp"],
    ["T-Shirt 2", "tshirts", 850, "https://chromeheartswear.com/wp-content/uploads/2026/04/product_image_clear_compressed.jpg"],
    ["Horseshoe Logo Tee", "tshirts", 900, "https://cdn.shopify.com/s/files/1/0640/3846/9846/files/chrome-hearts-las-vegas-exclusive-horseshoe-logo-short-sleeve-t-shirt-tee-584951_37b05067-d38a-4b99-a73b-5ef4937ebb58.png?v=1738325910?width=3840&quality=75"],
    ["Printed Tee", "tshirts", 950, "https://comme-des-garcons.ca/wp-content/uploads/2025/09/Chrome-Hearts-Comme-Des-Garcons-Chrome-Hearts-Printed-T-Shirt.png"],
    ["Cap 1", "caps", 500, "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRM2QK2SMwptsYhIM4LcYhR58u-g6a-E_00rXQ7nnFsNg&s=10"],
    ["Cap 2", "caps", 550, "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRsk7pDy-fvEB3axbaVXcgPLUuCuMhaP4jdtZ0ZvIDMAg&s=10"],
    ["Cap 3", "caps", 600, "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTl9Rn_yBzYAqNZLaeyklW9aclpfwR7sHeuwje75AtWww&s=10"],
    ["Cap 4", "caps", 650, "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQQX2zFI-vYlWzssHZo7yy4FKFpQ1LuIrtMTy6IpQD5eg&s=10"],
    ["Cap 5", "caps", 700, "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSunekvuF7ulIhdQwx57TfEeQNsaz62zMo3SoeGM711tQ&s=10"],
    ["Shoes 1", "shoes", 2200, "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQ1IlX8aA41hFITh88rnuI2NAzvSkH-NJ6VAlnYiqOGaA&s=10"],
    ["Shoes 2", "shoes", 2400, "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT_GoiOxKT8onVNHGL-2Q7P3NbZsWBGSE8z0zKJ7j4nMQ&s=10"],
    ["Shoes 3", "shoes", 2600, "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQkk8NCsJ_DR4wV_GSBJPpqL0Si5lEPvh4INZ_-ssq_7Q&s=10"],
    ["Accessory 1", "accessories", 400, "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSMOAZyx8OKDFaxiq9OQWDTB2ccOTQM9LA-PTX-T_ssUg&s=10"],
    ["Accessory 2", "accessories", 450, "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRk37XIwjKEQiYEmEyDB3rCRUpK7-JghaGLBcr9rqA88A&s=10"],
    ["Accessory 3", "accessories", 500, "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRweN5CNCMX1N56bzVm0ZBu2NWL80KQ1p7MqaYKaRcPqQ&s=10"]
  ];
  const ins = db.prepare("INSERT INTO products (name, category, price, image, stock, sort_order) VALUES (?,?,?,?,50,?)");
  db.transaction(function () { P.forEach(function (p, i) { ins.run(p[0], p[1], p[2], p[3], i + 1); }); })();
}
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@clothing.com";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin123";
if (!db.prepare("SELECT id FROM users WHERE email = ?").get(ADMIN_EMAIL)) {
  db.prepare("INSERT INTO users (name, email, password, role) VALUES (?,?,?, 'admin')")
    .run("Administrator", ADMIN_EMAIL, bcrypt.hashSync(ADMIN_PASSWORD, 10));
  console.log("Created admin: " + ADMIN_EMAIL);
}

// ---------- Helpers ----------
const app = express();
app.set("trust proxy", 1); // Railway sits behind a proxy (needed for HTTPS cookies)
app.use(express.json({ limit: "100kb" }));

const CATEGORIES = ["jackets", "tshirts", "caps", "shoes", "accessories"];
const METHODS = ["Cash on Delivery", "GCash", "Maya", "Credit/Debit Card"];
const STATUSES = ["Processing", "Shipped", "Delivered", "Cancelled"];

function fail(res, code, msg) { return res.status(code).json({ error: msg }); }
function str(v, max) { return String(v == null ? "" : v).trim().slice(0, max || 200); }

function parseCookies(req) {
  var out = {};
  (req.headers.cookie || "").split(";").forEach(function (p) {
    var i = p.indexOf("=");
    if (i > 0) { out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); }
  });
  return out;
}

const DAY = 7 * 24 * 60 * 60 * 1000;
function startSession(req, res, userId) {
  var token = crypto.randomBytes(32).toString("hex");
  db.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?,?,?)").run(token, userId, Date.now() + DAY);
  res.setHeader("Set-Cookie", "sid=" + token + "; HttpOnly; SameSite=Lax; Path=/; Max-Age=" + DAY / 1000 + (req.secure ? "; Secure" : ""));
}

// Attach req.user from the session cookie
app.use(function (req, res, next) {
  var token = parseCookies(req).sid;
  req.user = null;
  if (token) {
    var row = db.prepare(
      "SELECT u.id, u.name, u.email, u.role, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?"
    ).get(token);
    if (row && row.expires_at > Date.now()) {
      req.user = { id: row.id, name: row.name, email: row.email, role: row.role };
    } else if (row) {
      db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
    }
  }
  next();
});

function needLogin(req, res, next) { return req.user ? next() : fail(res, 401, "Please log in first."); }
function needAdmin(req, res, next) {
  if (!req.user) { return fail(res, 401, "Please log in first."); }
  if (req.user.role !== "admin") { return fail(res, 403, "Admins only."); }
  next();
}

// Simple login throttle (per IP+email): 8 tries / 10 minutes
const attempts = {};
function throttled(key) {
  var now = Date.now(), a = (attempts[key] || []).filter(function (t) { return now - t < 600000; });
  attempts[key] = a;
  return a.length >= 8;
}

// ---------- Auth ----------
app.post("/api/register", function (req, res) {
  var name = str(req.body.name, 80), email = str(req.body.email, 120).toLowerCase(), pass = String(req.body.password || "");
  if (!name || !email || !pass) { return fail(res, 400, "Please fill in all fields."); }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { return fail(res, 400, "Please enter a valid email."); }
  if (pass.length < 6) { return fail(res, 400, "Password must be at least 6 characters."); }
  if (db.prepare("SELECT id FROM users WHERE email = ?").get(email)) {
    return fail(res, 409, "That email is already registered. Please log in.");
  }
  var info = db.prepare("INSERT INTO users (name, email, password) VALUES (?,?,?)").run(name, email, bcrypt.hashSync(pass, 10));
  startSession(req, res, info.lastInsertRowid);
  res.json({ user: { id: info.lastInsertRowid, name: name, email: email, role: "customer" } });
});

app.post("/api/login", function (req, res) {
  var email = str(req.body.email, 120).toLowerCase(), pass = String(req.body.password || "");
  var key = req.ip + "|" + email;
  if (throttled(key)) { return fail(res, 429, "Too many attempts. Try again in a few minutes."); }
  var u = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
  if (!u || !bcrypt.compareSync(pass, u.password)) {
    (attempts[key] = attempts[key] || []).push(Date.now());
    return fail(res, 401, "Wrong email or password.");
  }
  startSession(req, res, u.id);
  res.json({ user: { id: u.id, name: u.name, email: u.email, role: u.role } });
});

app.post("/api/logout", function (req, res) {
  var token = parseCookies(req).sid;
  if (token) { db.prepare("DELETE FROM sessions WHERE token = ?").run(token); }
  res.setHeader("Set-Cookie", "sid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0");
  res.json({ ok: true });
});

app.get("/api/me", function (req, res) { res.json({ user: req.user }); });

// ---------- Public: products, contact ----------
app.get("/api/products", function (req, res) {
  res.json(db.prepare("SELECT id, name, category, price, image, stock FROM products ORDER BY sort_order, id").all());
});

app.post("/api/contact", function (req, res) {
  var name = str(req.body.name, 80), email = str(req.body.email, 120), message = str(req.body.message, 2000);
  if (!name || !email || !message) { return fail(res, 400, "Please fill in all fields."); }
  db.prepare("INSERT INTO messages (name, email, message) VALUES (?,?,?)").run(name, email, message);
  res.json({ ok: true });
});

// ---------- Orders (customer) ----------
app.post("/api/orders", needLogin, function (req, res) {
  var b = req.body || {};
  var name = str(b.name, 80), phone = str(b.phone, 20), address = str(b.address, 200), city = str(b.city, 80), method = str(b.method, 40);
  var voucher = str(b.voucher, 30).toUpperCase();
  if (!name || !phone || !address || !city) { return fail(res, 400, "Please fill in all delivery information."); }
  if (!/^[0-9]{10,11}$/.test(phone)) { return fail(res, 400, "Please enter a valid phone number (10 or 11 digits)."); }
  if (METHODS.indexOf(method) === -1) { return fail(res, 400, "Please choose a payment method."); }
  if (!Array.isArray(b.items) || b.items.length === 0) { return fail(res, 400, "Your cart is empty."); }

  try {
    var result = db.transaction(function () {
      var lines = [], subtotal = 0;
      b.items.forEach(function (it) {
        var qty = parseInt(it.qty, 10);
        var p = db.prepare("SELECT * FROM products WHERE name = ?").get(str(it.name));
        if (!p) { throw new Error("\"" + str(it.name) + "\" is no longer available."); }
        if (!(qty >= 1 && qty <= 99)) { throw new Error("Invalid quantity for " + p.name + "."); }
        if (p.stock < qty) { throw new Error("Only " + p.stock + " left of " + p.name + "."); }
        db.prepare("UPDATE products SET stock = stock - ? WHERE id = ?").run(qty, p.id);
        lines.push({ name: p.name, price: p.price, qty: qty });
        subtotal += p.price * qty;
      });
      var pct = VOUCHERS[voucher] || 0;
      var discount = subtotal * pct / 100;
      var total = subtotal - discount + DELIVERY_FEE;
      var number = "ORD-" + Date.now().toString().slice(-6) + crypto.randomInt(10, 99);
      var o = db.prepare(
        "INSERT INTO orders (number, user_id, email, name, phone, address, city, method, subtotal, discount, shipping, total) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)"
      ).run(number, req.user.id, req.user.email, name, phone, address, city, method, subtotal, discount, DELIVERY_FEE, total);
      var insItem = db.prepare("INSERT INTO order_items (order_id, name, price, qty) VALUES (?,?,?,?)");
      lines.forEach(function (l) { insItem.run(o.lastInsertRowid, l.name, l.price, l.qty); });
      return { number: number, items: lines, subtotal: subtotal, discount: discount, shipping: DELIVERY_FEE, total: total, method: method, status: "Processing" };
    })();
    res.json({ order: result });
  } catch (e) {
    fail(res, 400, e.message);
  }
});

function ordersWithItems(rows) {
  var get = db.prepare("SELECT name, price, qty FROM order_items WHERE order_id = ?");
  rows.forEach(function (o) { o.items = get.all(o.id); });
  return rows;
}

app.get("/api/orders", needLogin, function (req, res) {
  res.json(ordersWithItems(db.prepare("SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC").all(req.user.id)));
});

app.get("/api/voucher/:code", function (req, res) {
  var pct = VOUCHERS[String(req.params.code).toUpperCase()] || 0;
  res.json({ percent: pct });
});

// ---------- Admin ----------
app.get("/api/admin/stats", needAdmin, function (req, res) {
  var one = function (sql) { return db.prepare(sql).get(); };
  res.json({
    revenue: one("SELECT COALESCE(SUM(total),0) v FROM orders WHERE status != 'Cancelled'").v,
    orders: one("SELECT COUNT(*) v FROM orders").v,
    pending: one("SELECT COUNT(*) v FROM orders WHERE status = 'Processing'").v,
    customers: one("SELECT COUNT(*) v FROM users WHERE role = 'customer'").v,
    products: one("SELECT COUNT(*) v FROM products").v,
    lowStock: db.prepare("SELECT name, stock FROM products WHERE stock <= 5 ORDER BY stock").all(),
    unread: one("SELECT COUNT(*) v FROM messages WHERE is_read = 0").v
  });
});

app.get("/api/admin/products", needAdmin, function (req, res) {
  res.json(db.prepare("SELECT * FROM products ORDER BY sort_order, id").all());
});

function readProduct(b) {
  var p = { name: str(b.name, 100), category: str(b.category, 30), price: Number(b.price), image: str(b.image, 1000), stock: parseInt(b.stock, 10) };
  if (!p.name) { return "Name is required."; }
  if (CATEGORIES.indexOf(p.category) === -1) { return "Choose a valid category."; }
  if (!(p.price >= 0)) { return "Price must be a number."; }
  if (!(p.stock >= 0)) { return "Stock must be 0 or more."; }
  if (p.image && !/^(https?:\/\/|\/|[\w.\-\/]+$)/i.test(p.image)) { return "Image must be a web link."; }
  return p;
}

app.post("/api/admin/products", needAdmin, function (req, res) {
  var p = readProduct(req.body);
  if (typeof p === "string") { return fail(res, 400, p); }
  try {
    var max = db.prepare("SELECT COALESCE(MAX(sort_order),0) m FROM products").get().m;
    var info = db.prepare("INSERT INTO products (name, category, price, image, stock, sort_order) VALUES (?,?,?,?,?,?)")
      .run(p.name, p.category, p.price, p.image, p.stock, max + 1);
    res.json({ id: info.lastInsertRowid });
  } catch (e) { fail(res, 409, "A product with that name already exists."); }
});

app.put("/api/admin/products/:id", needAdmin, function (req, res) {
  var p = readProduct(req.body);
  if (typeof p === "string") { return fail(res, 400, p); }
  try {
    var info = db.prepare("UPDATE products SET name=?, category=?, price=?, image=?, stock=? WHERE id=?")
      .run(p.name, p.category, p.price, p.image, p.stock, req.params.id);
    if (!info.changes) { return fail(res, 404, "Product not found."); }
    res.json({ ok: true });
  } catch (e) { fail(res, 409, "A product with that name already exists."); }
});

app.delete("/api/admin/products/:id", needAdmin, function (req, res) {
  db.prepare("DELETE FROM products WHERE id = ?").run(req.params.id);
  res.json({ ok: true });
});

app.get("/api/admin/orders", needAdmin, function (req, res) {
  res.json(ordersWithItems(db.prepare("SELECT * FROM orders ORDER BY id DESC").all()));
});

app.put("/api/admin/orders/:id", needAdmin, function (req, res) {
  var status = str(req.body.status, 20);
  if (STATUSES.indexOf(status) === -1) { return fail(res, 400, "Invalid status."); }
  var o = db.prepare("SELECT * FROM orders WHERE id = ?").get(req.params.id);
  if (!o) { return fail(res, 404, "Order not found."); }
  db.transaction(function () {
    // Put stock back when an order is cancelled (and take it again if re-opened)
    if (status === "Cancelled" && o.status !== "Cancelled") {
      db.prepare("SELECT name, qty FROM order_items WHERE order_id = ?").all(o.id).forEach(function (it) {
        db.prepare("UPDATE products SET stock = stock + ? WHERE name = ?").run(it.qty, it.name);
      });
    } else if (o.status === "Cancelled" && status !== "Cancelled") {
      db.prepare("SELECT name, qty FROM order_items WHERE order_id = ?").all(o.id).forEach(function (it) {
        db.prepare("UPDATE products SET stock = MAX(0, stock - ?) WHERE name = ?").run(it.qty, it.name);
      });
    }
    db.prepare("UPDATE orders SET status = ? WHERE id = ?").run(status, o.id);
  })();
  res.json({ ok: true });
});

app.get("/api/admin/users", needAdmin, function (req, res) {
  res.json(db.prepare(
    "SELECT u.id, u.name, u.email, u.role, u.created_at, (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS orders FROM users u ORDER BY u.id"
  ).all());
});

app.put("/api/admin/users/:id", needAdmin, function (req, res) {
  var role = str(req.body.role, 20);
  if (["admin", "customer"].indexOf(role) === -1) { return fail(res, 400, "Invalid role."); }
  if (Number(req.params.id) === req.user.id) { return fail(res, 400, "You can't change your own role."); }
  db.prepare("UPDATE users SET role = ? WHERE id = ?").run(role, req.params.id);
  res.json({ ok: true });
});

app.delete("/api/admin/users/:id", needAdmin, function (req, res) {
  if (Number(req.params.id) === req.user.id) { return fail(res, 400, "You can't delete your own account."); }
  db.prepare("DELETE FROM users WHERE id = ?").run(req.params.id);
  res.json({ ok: true });
});

app.get("/api/admin/messages", needAdmin, function (req, res) {
  res.json(db.prepare("SELECT * FROM messages ORDER BY id DESC").all());
});

app.put("/api/admin/messages/:id", needAdmin, function (req, res) {
  db.prepare("UPDATE messages SET is_read = ? WHERE id = ?").run(req.body.is_read ? 1 : 0, req.params.id);
  res.json({ ok: true });
});

app.delete("/api/admin/messages/:id", needAdmin, function (req, res) {
  db.prepare("DELETE FROM messages WHERE id = ?").run(req.params.id);
  res.json({ ok: true });
});

app.use("/api", function (req, res) { fail(res, 404, "Not found."); });

// ---------- Static site (admin.html only for admins) ----------
app.get("/admin.html", function (req, res, next) {
  if (!req.user || req.user.role !== "admin") { return res.redirect("/login.html?next=admin.html"); }
  next();
});
app.use(express.static(path.join(__dirname, "public"), { extensions: ["html"] }));
app.get("/", function (req, res) { res.redirect("/index.html"); });

// Clean up expired sessions every hour
setInterval(function () { db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(Date.now()); }, 3600000);

app.listen(PORT, function () { console.log("Clothing shop running at http://localhost:" + PORT); });

// Admin panel: talks to /api/admin/* (server checks the admin role on every call)
var view = document.getElementById("view");
var me = null;
var CATS = { jackets: "Jackets", tshirts: "T-Shirts", caps: "Caps", shoes: "Shoes", accessories: "Accessories" };
var STATUSES = ["Processing", "Shipped", "Delivered", "Cancelled"];

function peso(a) { return "₱" + Number(a).toLocaleString("en-PH", { minimumFractionDigits: 2 }); }

// Run an API call; on 401/403 go to the login page
function call(method, url, body, ok) {
  api(method, url, body, function (err, data, status) {
    if (status === 401 || status === 403) { location.href = "login.html?next=admin.html"; return; }
    if (err) { showToast(err); return; }
    if (ok) { ok(data); }
  });
}

function table(headers, rows) {
  var h = "<table class='admin-table'><thead><tr>";
  headers.forEach(function (x) { h += "<th>" + x + "</th>"; });
  return h + "</tr></thead><tbody>" + rows.join("") + "</tbody></table>";
}

// ---------- Tabs ----------
var tabs = document.querySelectorAll("#tabs button");
function openTab(name) {
  for (var i = 0; i < tabs.length; i++) {
    tabs[i].className = tabs[i].getAttribute("data-tab") === name ? "" : "off";
  }
  view.innerHTML = "<p class='note'>Loading...</p>";
  ({ dashboard: showDashboard, orders: showOrders, products: showProducts, users: showUsers, messages: showMessages })[name]();
}
for (var t = 0; t < tabs.length; t++) {
  tabs[t].onclick = function () { openTab(this.getAttribute("data-tab")); };
}

// ---------- Dashboard ----------
function showDashboard() {
  call("GET", "/api/admin/stats", null, function (s) {
    var low = s.lowStock.length
      ? table(["Product", "In stock"], s.lowStock.map(function (p) { return "<tr><td>" + esc(p.name) + "</td><td class='low'>" + p.stock + "</td></tr>"; }))
      : "<p class='note'>All products are well stocked.</p>";
    view.innerHTML =
      "<div class='stat-grid'>" +
        "<div class='stat'>Revenue<b>" + peso(s.revenue) + "</b></div>" +
        "<div class='stat'>Orders<b>" + s.orders + "</b></div>" +
        "<div class='stat'>To process<b>" + s.pending + "</b></div>" +
        "<div class='stat'>Customers<b>" + s.customers + "</b></div>" +
        "<div class='stat'>Products<b>" + s.products + "</b></div>" +
      "</div>" +
      "<div class='panel'><h3>Low stock (5 or less)</h3>" + low + "</div>";
    setUnread(s.unread);
  });
}

function setUnread(n) {
  var d = document.getElementById("unread");
  d.innerHTML = n;
  d.style.display = n > 0 ? "inline" : "none";
}

// ---------- Orders ----------
function showOrders() {
  call("GET", "/api/admin/orders", null, function (list) {
    var rows = list.map(function (o) {
      var items = o.items.map(function (i) { return esc(i.name) + " x " + i.qty; }).join("<br>");
      var opts = STATUSES.map(function (s) { return "<option" + (s === o.status ? " selected" : "") + ">" + s + "</option>"; }).join("");
      return "<tr><td><b>" + esc(o.number) + "</b><br><small>" + esc(o.created_at) + " UTC</small></td>" +
        "<td>" + esc(o.name) + "<br><small>" + esc(o.email) + "<br>" + esc(o.phone) + "</small></td>" +
        "<td>" + esc(o.address) + ", " + esc(o.city) + "</td>" +
        "<td>" + items + "</td>" +
        "<td>" + peso(o.total) + "<br><small>" + esc(o.method) + "</small></td>" +
        "<td><select onchange='setStatus(" + o.id + ", this.value)'>" + opts + "</select></td></tr>";
    });
    view.innerHTML = "<div class='panel'><h3>Orders (" + list.length + ")</h3>" +
      (list.length ? table(["Order", "Customer", "Deliver to", "Items", "Total", "Status"], rows) : "<p class='note'>No orders yet.</p>") + "</div>";
  });
}
function setStatus(id, status) {
  call("PUT", "/api/admin/orders/" + id, { status: status }, function () { showToast("Order marked " + status); });
}

// ---------- Products ----------
var editingId = null;
function showProducts() {
  call("GET", "/api/admin/products", null, function (list) {
    var catOpts = Object.keys(CATS).map(function (c) { return "<option value='" + c + "'>" + CATS[c] + "</option>"; }).join("");
    var rows = list.map(function (p) {
      return "<tr><td><img src='" + esc(p.image) + "' alt=''></td><td>" + esc(p.name) + "</td><td>" + CATS[p.category] + "</td>" +
        "<td>" + peso(p.price) + "</td><td" + (p.stock <= 5 ? " class='low'" : "") + ">" + p.stock + "</td>" +
        "<td><div class='row-btns'><button onclick='editProduct(" + p.id + ")'>Edit</button>" +
        "<button class='remove-btn' onclick='deleteProduct(" + p.id + ")'>Delete</button></div></td></tr>";
    });
    view.innerHTML =
      "<div class='panel'><h3 id='form-title'>Add Product</h3>" +
      "<form id='product-form' onsubmit='saveProduct(event)'><div class='form-grid'>" +
        "<div><label for='p-name'>Name</label><input id='p-name' required></div>" +
        "<div><label for='p-cat'>Category</label><select id='p-cat'>" + catOpts + "</select></div>" +
        "<div><label for='p-price'>Price (PHP)</label><input id='p-price' type='number' min='0' step='0.01' required></div>" +
        "<div><label for='p-stock'>Stock</label><input id='p-stock' type='number' min='0' step='1' value='50' required></div>" +
        "<div style='grid-column:1/-1'><label for='p-image'>Image link</label><input id='p-image' placeholder='https://...'></div>" +
      "</div><div class='row-btns'><button type='submit'>Save Product</button>" +
      "<button type='button' class='remove-btn' id='cancel-edit' style='display:none' onclick='showProducts()'>Cancel</button></div></form></div>" +
      "<div class='panel' style='margin-top:20px'><h3>Products (" + list.length + ")</h3>" +
      table(["", "Name", "Category", "Price", "Stock", ""], rows) + "</div>";
    window.productList = list;
    editingId = null;
  });
}
function editProduct(id) {
  var p = window.productList.filter(function (x) { return x.id === id; })[0];
  editingId = id;
  document.getElementById("form-title").innerHTML = "Edit Product";
  document.getElementById("p-name").value = p.name;
  document.getElementById("p-cat").value = p.category;
  document.getElementById("p-price").value = p.price;
  document.getElementById("p-stock").value = p.stock;
  document.getElementById("p-image").value = p.image;
  document.getElementById("cancel-edit").style.display = "";
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function saveProduct(e) {
  e.preventDefault();
  var body = {
    name: document.getElementById("p-name").value, category: document.getElementById("p-cat").value,
    price: document.getElementById("p-price").value, stock: document.getElementById("p-stock").value,
    image: document.getElementById("p-image").value
  };
  var url = "/api/admin/products" + (editingId ? "/" + editingId : "");
  call(editingId ? "PUT" : "POST", url, body, function () { showToast("Product saved"); showProducts(); });
}
function deleteProduct(id) {
  if (!confirm("Delete this product? (Past orders keep their details.)")) { return; }
  call("DELETE", "/api/admin/products/" + id, null, function () { showToast("Product deleted"); showProducts(); });
}

// ---------- Customers ----------
function showUsers() {
  call("GET", "/api/admin/users", null, function (list) {
    var rows = list.map(function (u) {
      var self = me && u.id === me.id;
      return "<tr><td>" + esc(u.name) + "</td><td>" + esc(u.email) + "</td><td>" + esc(u.created_at) + "</td><td>" + u.orders + "</td>" +
        "<td>" + (self ? "<b>admin (you)</b>" :
          "<select onchange='setRole(" + u.id + ", this.value)'><option value='customer'" + (u.role === "customer" ? " selected" : "") + ">customer</option><option value='admin'" + (u.role === "admin" ? " selected" : "") + ">admin</option></select>") + "</td>" +
        "<td>" + (self ? "" : "<button class='remove-btn' onclick='deleteUser(" + u.id + ")'>Delete</button>") + "</td></tr>";
    });
    view.innerHTML = "<div class='panel'><h3>Users (" + list.length + ")</h3>" + table(["Name", "Email", "Joined (UTC)", "Orders", "Role", ""], rows) + "</div>";
  });
}
function setRole(id, role) { call("PUT", "/api/admin/users/" + id, { role: role }, function () { showToast("Role updated"); }); }
function deleteUser(id) {
  if (!confirm("Delete this user? Their past orders are kept.")) { return; }
  call("DELETE", "/api/admin/users/" + id, null, function () { showToast("User deleted"); showUsers(); });
}

// ---------- Messages ----------
function showMessages() {
  call("GET", "/api/admin/messages", null, function (list) {
    var unread = list.filter(function (m) { return !m.is_read; }).length;
    setUnread(unread);
    var html = list.map(function (m) {
      return "<div class='msg-card" + (m.is_read ? "" : " unread") + "'><b>" + esc(m.name) + "</b> &lt;" + esc(m.email) + "&gt; <small>" + esc(m.created_at) + " UTC</small>" +
        "<p>" + esc(m.message) + "</p><div class='row-btns'>" +
        "<button onclick='markMsg(" + m.id + "," + (m.is_read ? 0 : 1) + ")'>" + (m.is_read ? "Mark unread" : "Mark read") + "</button>" +
        "<button class='remove-btn' onclick='deleteMsg(" + m.id + ")'>Delete</button></div></div>";
    }).join("");
    view.innerHTML = "<div class='panel'><h3>Messages (" + list.length + ")</h3>" + (html || "<p class='note'>No messages yet.</p>") + "</div>";
  });
}
function markMsg(id, read) { call("PUT", "/api/admin/messages/" + id, { is_read: read }, showMessages); }
function deleteMsg(id) { call("DELETE", "/api/admin/messages/" + id, null, showMessages); }

// ---------- Start ----------
document.getElementById("logout").onclick = function (e) {
  e.preventDefault();
  api("POST", "/api/logout", null, function () { location.href = "login.html"; });
};
loadUser(function (user) {
  if (!user || user.role !== "admin") { location.href = "login.html?next=admin.html"; return; }
  me = user;
  openTab("dashboard");
});

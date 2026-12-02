// Draws products from the database (used by products.html and index.html)
var LABELS = { jackets: "Jackets", tshirts: "T-Shirts", caps: "Caps", shoes: "Shoes", accessories: "Accessories" };

function card(p, order) {
  var soldOut = p.stock <= 0;
  return "<div class='product-card' data-name='" + esc(p.name.toLowerCase()) + "' data-price='" + p.price + "' data-order='" + order +
    "' data-pname='" + esc(p.name) + "' data-pprice='" + p.price + "'>" +
    "<img src='" + esc(p.image) + "' alt='" + esc(p.name) + "'>" +
    "<h4>" + esc(p.name) + "</h4>" +
    "<p>" + "₱" + p.price.toLocaleString("en-PH", { minimumFractionDigits: 2 }) + "</p>" +
    (soldOut ? "<button disabled style='opacity:.5;cursor:not-allowed'>Sold Out</button>"
             : "<button class='add-btn'>Add to Cart</button>") +
    "</div>";
}

// full = true: every category (products page). full = false: first 3 products (home page).
function loadProducts(boxId, full) {
  api("GET", "/api/products", null, function (err, list) {
    var box = document.getElementById(boxId);
    if (err) { box.innerHTML = "<p class='note' style='text-align:center'>" + esc(err) + "</p>"; return; }
    var html = "", n = 0;
    if (full) {
      for (var c in LABELS) {
        var inCat = list.filter(function (p) { return p.category === c; });
        if (!inCat.length) { continue; }
        html += "<div class='group' id='" + c + "'><h3 class='category-title'>" + LABELS[c] + "</h3><div class='grid'>";
        inCat.forEach(function (p) { html += card(p, ++n); });
        html += "</div></div>";
      }
    } else {
      html = "<div class='grid'>";
      list.slice(0, 3).forEach(function (p) { html += card(p, ++n); });
      html += "</div>";
    }
    box.innerHTML = html;

    // wire the buttons (no inline code, so any product name is safe)
    var cards = box.querySelectorAll(".product-card");
    for (var i = 0; i < cards.length; i++) {
      (function (el) {
        var b = el.querySelector(".add-btn");
        if (b) { b.onclick = function () { addToCart(el.getAttribute("data-pname"), Number(el.getAttribute("data-pprice"))); }; }
      })(cards[i]);
    }
    addHearts();
    if (full && location.hash) {  // jump to #category after the products appear
      var t = document.getElementById(location.hash.slice(1));
      if (t) { t.scrollIntoView(); }
    }
  });
}

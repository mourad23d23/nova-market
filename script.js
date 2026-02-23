/* ===== NOVA MARKET - script.js ===== */

const WHATSAPP_NUMBER = '213673005445';

/* ===== CART (localStorage allowed) ===== */
let cart = JSON.parse(localStorage.getItem('nova_cart') || '[]');

function saveCart() {
  localStorage.setItem('nova_cart', JSON.stringify(cart));
}

function addToCart(product, qty = 1) {
  const existing = cart.find(i => i.id === product.id);
  if (existing) {
    existing.qty += qty;
  } else {
    cart.push({ ...product, qty });
  }
  saveCart();
  updateCartUI();
  showToast(`✅ تمت إضافة "${product.title}" للسلة`);
}

function removeFromCart(id) {
  cart = cart.filter(i => i.id !== id);
  saveCart();
  updateCartUI();
}

function updateCartQty(id, delta) {
  const item = cart.find(i => i.id === id);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) removeFromCart(id);
  else { saveCart(); updateCartUI(); }
}

function getCartTotal() {
  return cart.reduce((sum, i) => sum + i.price * i.qty, 0);
}

function getCartCount() {
  return cart.reduce((sum, i) => sum + i.qty, 0);
}

function updateCartUI() {
  const count = getCartCount();
  document.querySelectorAll('#cartBadge').forEach(el => {
    el.textContent = count;
    el.style.display = count > 0 ? 'flex' : 'none';
  });

  const cartItems = document.getElementById('cartItems');
  const cartFooter = document.getElementById('cartFooter');
  const cartTotal = document.getElementById('cartTotal');

  if (!cartItems) return;

  if (cart.length === 0) {
    cartItems.innerHTML = `
      <div class="cart-empty">
        <div class="cart-empty-icon">🛒</div>
        <p>السلة فارغة</p>
        <span>أضف منتجات للسلة</span>
      </div>`;
    if (cartFooter) cartFooter.style.display = 'none';
    return;
  }

  cartItems.innerHTML = cart.map(item => `
    <div class="cart-item">
      ${item.images && item.images[0]
        ? `<img class="cart-item-img" src="${item.images[0]}" alt="${item.title}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'" /><div class="cart-item-img-placeholder" style="display:none">🛍️</div>`
        : `<div class="cart-item-img-placeholder">🛍️</div>`
      }
      <div class="cart-item-info">
        <div class="cart-item-title">${item.title}</div>
        <div class="cart-item-price">${(item.price * item.qty).toLocaleString('ar-DZ')} دج</div>
        <div class="cart-item-controls">
          <div class="cart-item-qty">
            <button class="cart-qty-btn" onclick="updateCartQty('${item.id}', -1)">−</button>
            <span class="cart-qty-num">${item.qty}</span>
            <button class="cart-qty-btn" onclick="updateCartQty('${item.id}', 1)">+</button>
          </div>
          <button class="cart-item-remove" onclick="removeFromCart('${item.id}')">حذف ✕</button>
        </div>
      </div>
    </div>
  `).join('');

  if (cartFooter) {
    cartFooter.style.display = 'block';
    cartTotal.textContent = `${getCartTotal().toLocaleString('ar-DZ')} دج`;
  }
}

/* ===== CART SIDEBAR ===== */
function openCart() {
  document.getElementById('cartSidebar')?.classList.add('open');
  document.getElementById('cartOverlay')?.classList.add('active');
  document.body.style.overflow = 'hidden';
}

function closeCart() {
  document.getElementById('cartSidebar')?.classList.remove('open');
  document.getElementById('cartOverlay')?.classList.remove('active');
  document.body.style.overflow = '';
}

/* ===== CHECKOUT MODAL ===== */
function openCheckout() {
  closeCart();
  document.getElementById('checkoutOverlay')?.classList.add('active');
  document.body.style.overflow = 'hidden';
}

function closeCheckout() {
  document.getElementById('checkoutOverlay')?.classList.remove('active');
  document.body.style.overflow = '';
}

function buildWhatsAppMessage(order) {
  const lines = ['🛒 *طلب جديد من NOVA MARKET*', ''];
  lines.push(`👤 *الاسم:* ${order.name}`);
  lines.push(`📞 *الهاتف:* ${order.phone}`);
  lines.push(`📍 *الولاية:* ${order.wilaya}`);
  lines.push(`🏠 *العنوان:* ${order.address}`);
  if (order.notes) lines.push(`📝 *ملاحظات:* ${order.notes}`);
  lines.push('');
  lines.push('*المنتجات المطلوبة:*');
  order.items.forEach(item => {
    lines.push(`• ${item.title} × ${item.qty} = ${(item.price * item.qty).toLocaleString('ar-DZ')} دج`);
  });
  lines.push('');
  lines.push(`💰 *المجموع الكلي: ${order.total.toLocaleString('ar-DZ')} دج*`);
  return encodeURIComponent(lines.join('\n'));
}

/* ===== TOAST ===== */
let toastTimeout;
function showToast(msg, type = '') {
  let toast = document.getElementById('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.className = `toast ${type}`;
  clearTimeout(toastTimeout);
  requestAnimationFrame(() => toast.classList.add('show'));
  toastTimeout = setTimeout(() => toast.classList.remove('show'), 3000);
}

/* ===== PRODUCTS FETCHING ===== */
let allProducts = [];
let currentCategory = 'all';

async function fetchProducts() {
  try {
    // Try to fetch index of product JSON files
    const res = await fetch('/data/products/');
    let productFiles = [];

    if (res.ok) {
      const text = await res.text();
      const matches = text.match(/href="([^"]+\.json)"/g) || [];
      productFiles = matches.map(m => m.replace(/href="|"/g, ''));
    }

    if (productFiles.length === 0) {
      // fallback: try loading products.json as a product list index
      const indexRes = await fetch('/products.json');
      if (indexRes.ok) {
        const indexData = await indexRes.json();
        if (Array.isArray(indexData.files)) {
          productFiles = indexData.files.map(f => `/data/products/${f}`);
        }
      }
    }

    if (productFiles.length === 0) {
      renderProducts([]);
      return;
    }

    const results = await Promise.allSettled(productFiles.map(f => fetch(f).then(r => r.json())));
    allProducts = results.filter(r => r.status === 'fulfilled').map(r => r.value);
    renderProducts(allProducts);
  } catch (err) {
    console.error('Error loading products:', err);
    renderProducts([]);
  }
}

function renderProducts(products) {
  const grid = document.getElementById('productsGrid');
  const count = document.getElementById('productsCount');
  const noProds = document.getElementById('noProducts');
  if (!grid) return;

  const filtered = currentCategory === 'all'
    ? products
    : products.filter(p => p.category === currentCategory);

  if (count) count.textContent = `${filtered.length} منتج`;

  if (filtered.length === 0) {
    grid.innerHTML = '';
    noProds?.classList.remove('hidden');
    return;
  }

  noProds?.classList.add('hidden');

  grid.innerHTML = filtered.map(p => {
    const imgHTML = p.images && p.images[0]
      ? `<img class="product-card-img" src="${p.images[0]}" alt="${p.title}" loading="lazy" onerror="this.parentElement.innerHTML='<div class=\\"product-card-img-placeholder\\">🛍️</div>'" />`
      : `<div class="product-card-img-placeholder">🛍️</div>`;

    return `
      <a class="product-card" href="product.html?id=${p.id}" data-id="${p.id}">
        <div class="product-card-img-wrap">
          ${imgHTML}
          <span class="product-card-badge">${p.category || ''}</span>
        </div>
        <div class="product-card-body">
          <div class="product-card-cat">${p.category || ''}</div>
          <div class="product-card-title">${p.title}</div>
          <div class="product-card-price">${Number(p.price).toLocaleString('ar-DZ')}<span>دج</span></div>
        </div>
        <div class="product-card-actions">
          <button class="btn btn-primary" onclick="event.preventDefault();event.stopPropagation();addToCart(${JSON.stringify(JSON.stringify(p))})">🛒 سلة</button>
          <a class="btn btn-outline" href="product.html?id=${p.id}" style="color:var(--accent);border-color:var(--accent);background:transparent;" onclick="event.stopPropagation()">عرض</a>
        </div>
      </a>
    `;
  }).join('');

  // Fix onclick to handle JSON properly
  grid.querySelectorAll('[data-id]').forEach((card, idx) => {
    const p = filtered[idx];
    const btn = card.querySelector('.btn-primary');
    if (btn) {
      btn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        addToCart(p);
      };
    }
  });
}

function filterProducts(category) {
  currentCategory = category;
  document.querySelectorAll('.cat-card').forEach(c => {
    c.classList.toggle('active', c.dataset.category === category);
  });
  renderProducts(allProducts);
}

/* ===== PRODUCT PAGE ===== */
let currentProduct = null;
let currentImageIndex = 0;

async function loadProductPage() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');

  if (!id) {
    showProductError();
    return;
  }

  document.getElementById('breadcrumbTitle').textContent = 'تحميل...';

  try {
    // Try direct file
    const res = await fetch(`/data/products/${id}.json`);
    if (!res.ok) throw new Error('not found');
    currentProduct = await res.json();
    displayProduct(currentProduct);
  } catch {
    // Try fetching all products and find by id
    try {
      const allRes = await fetch('/products.json');
      if (allRes.ok) {
        const index = await allRes.json();
        if (Array.isArray(index.files)) {
          for (const f of index.files) {
            const fr = await fetch(`/data/products/${f}`);
            if (fr.ok) {
              const p = await fr.json();
              if (p.id === id) {
                currentProduct = p;
                displayProduct(p);
                return;
              }
            }
          }
        }
      }
    } catch {}
    showProductError();
  }
}

function displayProduct(p) {
  document.title = `${p.title} - نوفا ماركت`;
  document.getElementById('breadcrumbTitle').textContent = p.title;

  document.getElementById('productLoading')?.classList.add('hidden');
  document.getElementById('productContent')?.classList.remove('hidden');

  document.getElementById('productTitle').textContent = p.title;
  document.getElementById('productPrice').textContent = Number(p.price).toLocaleString('ar-DZ');
  document.getElementById('productDescription').textContent = p.description || '';
  document.getElementById('productCategory').textContent = p.category || '';
  document.getElementById('productCategoryTag').textContent = p.category || '';

  const images = p.images && p.images.length > 0 ? p.images : [];
  currentImageIndex = 0;

  if (images.length > 0) {
    document.getElementById('mainImage').src = images[0];
    document.getElementById('mainImage').alt = p.title;
  } else {
    document.querySelector('.main-image-wrap').innerHTML = `<div class="product-card-img-placeholder" style="width:100%;height:100%;aspect-ratio:1">🛍️</div>`;
  }

  const thumbsEl = document.getElementById('thumbnails');
  if (images.length > 1) {
    thumbsEl.innerHTML = images.map((img, i) =>
      `<img class="thumbnail ${i === 0 ? 'active' : ''}" src="${img}" alt="" data-idx="${i}" />`
    ).join('');

    thumbsEl.querySelectorAll('.thumbnail').forEach(t => {
      t.addEventListener('click', () => {
        currentImageIndex = parseInt(t.dataset.idx);
        setMainImage(images);
      });
    });
  }

  const prev = document.getElementById('galleryPrev');
  const next = document.getElementById('galleryNext');
  if (images.length > 1) {
    prev.style.display = 'flex';
    next.style.display = 'flex';
    prev.onclick = () => { currentImageIndex = (currentImageIndex - 1 + images.length) % images.length; setMainImage(images); };
    next.onclick = () => { currentImageIndex = (currentImageIndex + 1) % images.length; setMainImage(images); };
  } else {
    prev.style.display = 'none';
    next.style.display = 'none';
  }
}

function setMainImage(images) {
  document.getElementById('mainImage').src = images[currentImageIndex];
  document.querySelectorAll('.thumbnail').forEach((t, i) => {
    t.classList.toggle('active', i === currentImageIndex);
  });
}

function showProductError() {
  document.getElementById('productLoading')?.classList.add('hidden');
  document.getElementById('productError')?.classList.remove('hidden');
}

/* ===== QUANTITY CONTROL (product page) ===== */
let quantity = 1;

function initQuantityControl() {
  const minus = document.getElementById('qtyMinus');
  const plus = document.getElementById('qtyPlus');
  const val = document.getElementById('qtyValue');
  if (!minus || !plus) return;

  minus.onclick = () => { if (quantity > 1) { quantity--; val.textContent = quantity; } };
  plus.onclick = () => { quantity++; val.textContent = quantity; };
}

/* ===== INIT ===== */
document.addEventListener('DOMContentLoaded', () => {
  const isProductPage = document.body.classList.contains('product-page');

  // Header scroll
  const header = document.getElementById('header');
  window.addEventListener('scroll', () => {
    header?.classList.toggle('scrolled', window.scrollY > 20);
  });

  // Hamburger
  const hamburger = document.getElementById('hamburger');
  const nav = document.getElementById('nav');
  hamburger?.addEventListener('click', () => {
    nav?.classList.toggle('open');
    hamburger.classList.toggle('open');
  });

  // Cart
  document.getElementById('openCartBtn')?.addEventListener('click', (e) => { e.preventDefault(); openCart(); });
  document.getElementById('closeCartBtn')?.addEventListener('click', closeCart);
  document.getElementById('cartOverlay')?.addEventListener('click', closeCart);
  document.getElementById('checkoutBtn')?.addEventListener('click', openCheckout);
  document.getElementById('closeCheckoutBtn')?.addEventListener('click', closeCheckout);
  document.getElementById('checkoutOverlay')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeCheckout();
  });

  // Checkout form
  document.getElementById('checkoutForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (cart.length === 0) { showToast('السلة فارغة!', 'error'); return; }

    const order = {
      name: document.getElementById('fullName').value.trim(),
      phone: document.getElementById('phone').value.trim(),
      wilaya: document.getElementById('wilaya').value,
      address: document.getElementById('address').value.trim(),
      notes: document.getElementById('notes')?.value.trim() || '',
      items: cart,
      total: getCartTotal(),
    };

    const msg = buildWhatsAppMessage(order);
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${msg}`, '_blank');
    closeCheckout();
    cart = [];
    saveCart();
    updateCartUI();
    showToast('✅ تم إرسال طلبك بنجاح!', 'success');
  });

  // Categories (index page)
  document.querySelectorAll('.cat-card').forEach(c => {
    c.addEventListener('click', () => filterProducts(c.dataset.category));
  });

  updateCartUI();

  if (isProductPage) {
    loadProductPage();
    initQuantityControl();

    // Add to cart button
    document.getElementById('addToCartBtn')?.addEventListener('click', () => {
      if (!currentProduct) return;
      addToCart(currentProduct, quantity);
    });

    // Order now button
    document.getElementById('orderNowBtn')?.addEventListener('click', () => {
      if (!currentProduct) return;
      addToCart(currentProduct, quantity);
      setTimeout(openCheckout, 300);
    });
  } else {
    fetchProducts();
  }
});

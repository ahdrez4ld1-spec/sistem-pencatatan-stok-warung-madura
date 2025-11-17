document.addEventListener('DOMContentLoaded', () => {
    // --- DATA MANAGEMENT ---
    const DATA_KEYS = { PRODUCTS: 'warung_products', TRANSACTIONS: 'warung_transactions' };
    let products = [];
    let transactions = [];
    let cart = {};

    // --- DOM ELEMENTS ---
    const views = document.querySelectorAll('.view-card');
    const navBtns = document.querySelectorAll('.nav-btn');
    const productModal = document.getElementById('product-modal');
    const productForm = document.getElementById('product-form');
    const searchInput = document.getElementById('product-search');
    const searchResults = document.getElementById('search-results');
    const cartItems = document.getElementById('cart-items');
    const cartTotal = document.getElementById('cart-total');
    const checkoutBtn = document.getElementById('checkout-btn');
    const reportStartDate = document.getElementById('report-start-date');
    const reportEndDate = document.getElementById('report-end-date');
    const reportContent = document.getElementById('report-content');

    // --- INITIALIZATION ---
    function init() {
        loadDataFromStorage();
        setupEventListeners();
        // Set default dates for report
        const today = new Date().toISOString().split('T')[0];
        reportStartDate.value = today;
        reportEndDate.value = today;
        showView('dashboard-view');
    }

    function loadDataFromStorage() {
        products = JSON.parse(localStorage.getItem(DATA_KEYS.PRODUCTS) || '[]');
        transactions = JSON.parse(localStorage.getItem(DATA_KEYS.TRANSACTIONS) || '[]');
    }

    function saveDataToStorage() {
        localStorage.setItem(DATA_KEYS.PRODUCTS, JSON.stringify(products));
        localStorage.setItem(DATA_KEYS.TRANSACTIONS, JSON.stringify(transactions));
    }

    // --- VIEW MANAGEMENT ---
    function showView(viewId) {
        // --- BARIS DEBUGGING ---
        // Buka Console (F12) di browser dan lihat tab "Console".
        // Jika Anda melihat pesan "showView called with: pos-view" saat menekan tombol Kasir,
        // berarti tombolnya berfungsi dan masalah ada di tempat lain.
        // Jika tidak ada pesan, berarti event listener tidak terpasang dengan benar.
        console.log('showView called with:', viewId);

        views.forEach(view => view.classList.remove('active'));
        const targetView = document.getElementById(viewId);
        if (targetView) {
            targetView.classList.add('active');
        }

        navBtns.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.view === viewId);
        });

        // Hanya render konten yang relevan untuk performa lebih baik
        switch (viewId) {
            case 'dashboard-view':
                renderDashboard();
                break;
            case 'stock-view':
                renderStockTable();
                break;
            case 'reports-view':
                generateReport();
                break;
        }
    }

    // --- PRODUCT MANAGEMENT ---
    function renderStockTable() {
        const tbody = document.getElementById('product-table-body');
        tbody.innerHTML = '';
        if (products.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5">Belum ada barang. Silakan tambahkan terlebih dahulu.</td></tr>';
            return;
        }
        products.forEach(product => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${product.name}</td>
                <td>Rp ${product.buyPrice.toLocaleString('id-ID')}</td>
                <td>Rp ${product.sellPrice.toLocaleString('id-ID')}</td>
                <td>${product.stock}</td>
                <td>
                    <button class="btn-edit" onclick="App.openModal('${product.id}')">Edit</button>
                    <button class="btn-danger" onclick="App.deleteProduct('${product.id}')">Hapus</button>
                </td>
            `;
            tbody.appendChild(row);
        });
    }

    function saveProduct(productData) {
        if (productData.id) {
            const index = products.findIndex(p => p.id === productData.id);
            if (index !== -1) products[index] = { ...products[index], ...productData };
        } else {
            products.push({ ...productData, id: Date.now().toString(), stock: parseInt(productData.stock) });
        }
        saveDataToStorage();
        renderStockTable();
        closeModal();
    }

    function deleteProduct(productId) {
        if (confirm('Apakah Anda yakin ingin menghapus barang ini?')) {
            products = products.filter(p => p.id !== productId);
            saveDataToStorage();
            renderStockTable();
        }
    }

    // --- POS / CART LOGIC ---
    function searchProducts(query) {
        searchResults.innerHTML = '';
        if (!query) return;
        const filteredProducts = products.filter(p => p.name.toLowerCase().includes(query.toLowerCase()) && p.stock > 0);
        filteredProducts.forEach(product => {
            const item = document.createElement('div');
            item.className = 'search-result-item';
            item.innerHTML = `<span>${product.name} (Stok: ${product.stock})</span><span>Rp ${product.sellPrice.toLocaleString('id-ID')}</span>`;
            item.onclick = () => addToCart(product);
            searchResults.appendChild(item);
        });
    }

    function addToCart(product) {
        if (cart[product.id]) {
            if (cart[product.id].quantity < product.stock) cart[product.id].quantity++;
            else { alert('Stok tidak mencukupi!'); return; }
        } else {
            cart[product.id] = { ...product, quantity: 1 };
        }
        renderCart();
    }

    function renderCart() {
        if (Object.keys(cart).length === 0) {
            cartItems.innerHTML = '<p>Keranjang masih kosong.</p>';
            cartTotal.textContent = 'Rp 0';
            return;
        }
        cartItems.innerHTML = '';
        let total = 0;
        for (const id in cart) {
            const item = cart[id];
            const itemTotal = item.sellPrice * item.quantity;
            total += itemTotal;
            const cartItemEl = document.createElement('div');
            cartItemEl.style.cssText = 'display: flex; justify-content: space-between; padding: 0.5rem 0; border-bottom: 1px solid #eee;';
            cartItemEl.innerHTML = `<span>${item.name} x${item.quantity}</span><span>Rp ${itemTotal.toLocaleString('id-ID')}</span>`;
            cartItems.appendChild(cartItemEl);
        }
        cartTotal.textContent = `Rp ${total.toLocaleString('id-ID')}`;
    }

    function checkout() {
        if (Object.keys(cart).length === 0) { alert('Keranjang belanja masih kosong!'); return; }
        let transactionTotal = 0, transactionProfit = 0, finalCartItems = [];
        for (const id in cart) {
            const cartItem = cart[id];
            const product = products.find(p => p.id === id);
            if (product) {
                const itemTotal = cartItem.sellPrice * cartItem.quantity;
                const itemProfit = (cartItem.sellPrice - cartItem.buyPrice) * cartItem.quantity;
                transactionTotal += itemTotal; transactionProfit += itemProfit;
                product.stock -= cartItem.quantity;
                finalCartItems.push({ productId: id, name: product.name, quantity: cartItem.quantity, price: cartItem.sellPrice });
            }
        }
        const newTransaction = { id: Date.now().toString(), timestamp: new Date().toISOString(), items: finalCartItems, total: transactionTotal, profit: transactionProfit };
        transactions.push(newTransaction);
        saveDataToStorage();
        alert(`Pembayaran berhasil! Total: Rp ${transactionTotal.toLocaleString('id-ID')}`);
        cart = {}; renderCart(); showView('dashboard-view');
    }

    // --- DASHBOARD & REPORTS ---
    function renderDashboard() {
        const today = new Date().toISOString().split('T')[0];
        const todayTransactions = transactions.filter(t => t.timestamp.split('T')[0] === today);
        const totalTransactions = todayTransactions.length;
        const totalRevenue = todayTransactions.reduce((sum, t) => sum + t.total, 0);
        const totalProfit = todayTransactions.reduce((sum, t) => sum + t.profit, 0);

        document.getElementById('total-transactions').textContent = totalTransactions;
        document.getElementById('total-revenue').textContent = `Rp ${totalRevenue.toLocaleString('id-ID')}`;
        document.getElementById('total-profit').textContent = `Rp ${totalProfit.toLocaleString('id-ID')}`;

        const productSales = {};
        todayTransactions.forEach(t => {
            t.items.forEach(item => {
                productSales[item.name] = (productSales[item.name] || 0) + item.quantity;
            });
        });
        const topProducts = Object.entries(productSales).sort((a, b) => b[1] - a[1]).slice(0, 5);
        renderBarChart('dashboard-chart-bars', 'dashboard-chart-labels', topProducts.map(p => [p[0], p[1]]));

        const lowStockProducts = products.filter(p => p.stock < 5 && p.stock > 0);
        const lowStockList = document.getElementById('low-stock-list');
        lowStockList.innerHTML = lowStockProducts.length > 0
            ? '<ul>' + lowStockProducts.map(p => `<li>${p.name} (Sisa: ${p.stock})</li>`).join('') + '</ul>'
            : '<p>Tidak ada stok yang menipis.</p>';
    }

    function generateReport() {
        const startDate = reportStartDate.value;
        const endDate = reportEndDate.value;
        if (!startDate || !endDate) {
            reportContent.innerHTML = '<p>Silakan pilih rentang tanggal untuk melihat laporan.</p>';
            return;
        }

        const filteredTransactions = transactions.filter(t => {
            const tDate = t.timestamp.split('T')[0];
            return tDate >= startDate && tDate <= endDate;
        });

        if (filteredTransactions.length === 0) {
            reportContent.innerHTML = `<p>Tidak ada transaksi pada rentang tanggal tersebut.</p>`;
            return;
        }

        const totalRevenue = filteredTransactions.reduce((sum, t) => sum + t.total, 0);
        const totalProfit = filteredTransactions.reduce((sum, t) => sum + t.profit, 0);

        const dailySales = {};
        filteredTransactions.forEach(t => {
            const day = t.timestamp.split('T')[0];
            dailySales[day] = (dailySales[day] || 0) + t.total;
        });
        const sortedDailySales = Object.entries(dailySales).sort((a,b) => a[0].localeCompare(b[0]));

        let reportHTML = `
            <div class="summary-cards">
                 <div class="card"><h3>Total Transaksi</h3><p>${filteredTransactions.length}</p></div>
                 <div class="card"><h3>Total Omset</h3><p>Rp ${totalRevenue.toLocaleString('id-ID')}</p></div>
                 <div class="card"><h3>Total Untung</h3><p>Rp ${totalProfit.toLocaleString('id-ID')}</p></div>
            </div>
            <div class="chart-section">
                <h3>Grafik Penjualan Harian</h3>
                <div class="chart-container">
                    <div class="chart-bars" id="report-chart-bars"></div>
                    <div class="chart-labels" id="report-chart-labels"></div>
                </div>
            </div>
            <h4>Detail Transaksi</h4>
            <table><thead><tr><th>Waktu</th><th>Item</th><th>Total</th></tr></thead><tbody>
        `;
        
        filteredTransactions.forEach(t => {
            const time = new Date(t.timestamp).toLocaleTimeString('id-ID');
            const itemsList = t.items.map(i => `${i.name} (x${i.quantity})`).join(', ');
            reportHTML += `<tr><td>${time}</td><td>${itemsList}</td><td>Rp ${t.total.toLocaleString('id-ID')}</td></tr>`;
        });

        reportHTML += `</tbody></table>`;
        reportContent.innerHTML = reportHTML;
        renderBarChart('report-chart-bars', 'report-chart-labels', sortedDailySales);
    }
    
    function renderBarChart(barsContainerId, labelsContainerId, data) {
        const barsContainer = document.getElementById(barsContainerId);
        const labelsContainer = document.getElementById(labelsContainerId);
        if (!barsContainer || !labelsContainer) return; // Prevent error if element not found

        barsContainer.innerHTML = '';
        labelsContainer.innerHTML = '';

        if (data.length === 0) {
            barsContainer.innerHTML = '<p style="text-align:center; width:100%;">Tidak ada data untuk ditampilkan.</p>';
            return;
        }

        const maxValue = Math.max(...data.map(d => d[1]));
        data.forEach(([label, value]) => {
            const bar = document.createElement('div');
            bar.className = 'chart-bar';
            bar.style.height = `${(value / maxValue) * 100}%`;
            
            const barValue = document.createElement('span');
            barValue.className = 'chart-bar-value';
            barValue.textContent = value.toLocaleString('id-ID');
            bar.appendChild(barValue);
            
            barsContainer.appendChild(bar);

            const labelEl = document.createElement('span');
            labelEl.textContent = label;
            labelsContainer.appendChild(labelEl);
        });
    }

    // --- MODAL & FORM HANDLING ---
    function openModal(productId = null) {
        productModal.style.display = 'block';
        productForm.reset();
        const product = products.find(p => p.id === productId);
        document.getElementById('modal-title').textContent = product ? 'Edit Barang' : 'Tambah Barang Baru';
        document.getElementById('product-id').value = product ? product.id : '';
        if (product) {
            document.getElementById('product-name').value = product.name;
            document.getElementById('product-buy-price').value = product.buyPrice;
            document.getElementById('product-sell-price').value = product.sellPrice;
            document.getElementById('product-stock').value = product.stock;
        }
    }
    function closeModal() { productModal.style.display = 'none'; }

    // --- EVENT LISTENERS ---
    function setupEventListeners() {
        navBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                showView(btn.dataset.view);
            });
        });

        document.getElementById('add-product-btn').addEventListener('click', () => openModal());
        document.querySelector('.close-btn').addEventListener('click', closeModal);
        window.addEventListener('click', (event) => { if (event.target === productModal) closeModal(); });
        
        productForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const productData = {
                id: document.getElementById('product-id').value,
                name: document.getElementById('product-name').value,
                buyPrice: parseInt(document.getElementById('product-buy-price').value),
                sellPrice: parseInt(document.getElementById('product-sell-price').value),
                stock: parseInt(document.getElementById('product-stock').value)
            };
            saveProduct(productData);
        });
        
        searchInput.addEventListener('input', (e) => searchProducts(e.target.value));
        checkoutBtn.addEventListener('click', checkout);
        reportStartDate.addEventListener('change', generateReport);
        reportEndDate.addEventListener('change', generateReport);
    }

    // Expose functions to global scope for inline onclick handlers
    window.App = { deleteProduct, openModal };
    
    // Start the app
    init();
});
          
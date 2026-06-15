import React, { useState, useEffect } from 'react';
import { 
  Search, ShoppingCart, Plus, Edit, Trash2, CreditCard, 
  X, User, MapPin, Mail, CheckCircle, Package, ArrowRight, Minus, RefreshCw
} from 'lucide-react';

export default function App() {
  // Navigation & Views
  const [activeView, setActiveView] = useState('catalog'); // 'catalog', 'checkout', 'admin'
  const [activeAdminTab, setActiveAdminTab] = useState('products'); // 'products', 'orders'
  
  // Data State
  const [mangas, setMangas] = useState([]);
  const [orders, setOrders] = useState([]);
  const [cart, setCart] = useState([]);
  
  // Modals & Panels State
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isIzipayOpen, setIsIzipayOpen] = useState(false);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  
  // Checkout & Izipay Simulation States
  const [checkoutForm, setCheckoutForm] = useState({
    customerName: '',
    customerEmail: '',
    customerAddress: ''
  });
  const [cardForm, setCardForm] = useState({
    cardNumber: '',
    cardExpiry: '',
    cardCvv: '',
    cardHolder: ''
  });
  const [izipayStatus, setIzipayStatus] = useState('idle'); // 'idle', 'processing', 'success', 'error'
  const [izipayErrorMsg, setIzipayErrorMsg] = useState('');
  const [lastCreatedOrder, setLastCreatedOrder] = useState(null);

  // Admin Form State (Add / Edit Manga)
  const [adminForm, setAdminForm] = useState({
    id: null,
    title: '',
    author: '',
    description: '',
    price: '',
    category: 'Shonen',
    stock: '',
    cover_color: 'linear-gradient(135deg, #ff4e50, #f9d423)'
  });
  const [isAdminEditing, setIsAdminEditing] = useState(false);

  // Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  
  // UI Notification State
  const [toast, setToast] = useState({ show: false, message: '' });

  // List of pre-configured cover gradients for admin additions
  const colorGradients = [
    { name: 'Rojo Fuego (Shonen)', value: 'linear-gradient(135deg, #ff4e50, #f9d423)' },
    { name: 'Fantasía Oscura (Seinen)', value: 'linear-gradient(135deg, #141e30, #243b55)' },
    { name: 'Misterio Negro (Seinen)', value: 'linear-gradient(135deg, #2c3e50, #000000)' },
    { name: 'Rosa Pastel (Shojo)', value: 'linear-gradient(135deg, #ff9a9e, #fecfef)' },
    { name: 'Mágico Violeta (Josei)', value: 'linear-gradient(135deg, #b06ab3, #4568dc)' },
    { name: 'Verde Aventura (Kodomo)', value: 'linear-gradient(135deg, #2196f3, #4caf50)' },
    { name: 'Naranja Pokémon (Kodomo)', value: 'linear-gradient(135deg, #e65c00, #f9d423)' },
  ];

  // Fetch Data from Server
  const fetchMangas = async () => {
    try {
      const res = await fetch('/api/mangas');
      const data = await res.json();
      if (res.ok) setMangas(data);
    } catch (err) {
      console.error('Error fetching mangas:', err);
      showToast('Error al conectar con el servidor.');
    }
  };

  const fetchOrders = async () => {
    try {
      const res = await fetch('/api/orders');
      const data = await res.json();
      if (res.ok) setOrders(data);
    } catch (err) {
      console.error('Error fetching orders:', err);
    }
  };

  useEffect(() => {
    fetchMangas();

    // Capturar retorno del portal de Mercado Pago
    const params = new URLSearchParams(window.location.search);
    if (params.get('orderSuccess') === 'true') {
      const orderId = params.get('orderId');
      setLastCreatedOrder({ orderId });
      setIzipayStatus('success'); // Reutilizamos esta variable para la pantalla de éxito
      setIsIzipayOpen(true); // Reutilizamos el modal para el éxito
      setCart([]); // Limpiar carrito local
      
      // Limpiar query params de la URL sin recargar la página
      window.history.replaceState({}, document.title, window.location.pathname);
      showToast(`¡Pago recibido! Orden #${orderId} completada.`);
    } else if (params.get('orderFailure') === 'true') {
      const errorMsg = params.get('error') || 'El pago no se pudo completar en Mercado Pago.';
      showToast(`Error de pago: ${errorMsg}`);
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (params.get('orderPending') === 'true') {
      showToast('Su pago se encuentra en proceso en Mercado Pago.');
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  useEffect(() => {
    if (activeView === 'admin' && activeAdminTab === 'orders') {
      fetchOrders();
    }
  }, [activeView, activeAdminTab]);

  // Inicializar mapa de Leaflet para selección de dirección en el Checkout
  useEffect(() => {
    if (activeView !== 'checkout') return;

    // Coordenadas iniciales (Centro de Lima)
    const defaultLat = -12.046374;
    const defaultLng = -77.042793;
    let mapInstance = null;

    // Pequeño retardo para asegurar que el DOM esté completamente renderizado
    const timer = setTimeout(() => {
      const mapElement = document.getElementById('checkout-map');
      if (!mapElement) return;

      mapInstance = window.L.map('checkout-map').setView([defaultLat, defaultLng], 14);

      window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap'
      }).addTo(mapInstance);

      // Crear marcador arrastrable
      const marker = window.L.marker([defaultLat, defaultLng], {
        draggable: true
      }).addTo(mapInstance);

      // Función para geocodificación inversa (coordenadas a dirección legible)
      const updateAddress = async (lat, lng) => {
        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`);
          const data = await res.json();
          if (data && data.display_name) {
            setCheckoutForm(prev => ({
              ...prev,
              customerAddress: `${data.display_name} (Lat: ${lat.toFixed(6)}, Lng: ${lng.toFixed(6)})`
            }));
          } else {
            setCheckoutForm(prev => ({
              ...prev,
              customerAddress: `Ubicación Seleccionada (Lat: ${lat.toFixed(6)}, Lng: ${lng.toFixed(6)})`
            }));
          }
        } catch (error) {
          setCheckoutForm(prev => ({
            ...prev,
            customerAddress: `Ubicación Seleccionada (Lat: ${lat.toFixed(6)}, Lng: ${lng.toFixed(6)})`
          }));
        }
      };

      // Consultar dirección inicial
      updateAddress(defaultLat, defaultLng);

      // Evento de arrastre del marcador
      marker.on('dragend', () => {
        const position = marker.getLatLng();
        updateAddress(position.lat, position.lng);
      });

      // Evento de clic en el mapa (mueve marcador y geocodifica)
      mapInstance.on('click', (e) => {
        const { lat, lng } = e.latlng;
        marker.setLatLng([lat, lng]);
        updateAddress(lat, lng);
      });

    }, 200);

    return () => {
      clearTimeout(timer);
      if (mapInstance) {
        mapInstance.remove();
      }
    };
  }, [activeView]);


  // Toast Helper
  const showToast = (message) => {
    setToast({ show: true, message });
    setTimeout(() => setToast({ show: false, message: '' }), 3500);
  };

  // Cart Operations
  const addToCart = (manga) => {
    if (manga.stock <= 0) {
      showToast('Este manga está agotado.');
      return;
    }
    
    const existing = cart.find(item => item.id === manga.id);
    const currentQty = existing ? existing.quantity : 0;
    
    if (currentQty >= manga.stock) {
      showToast(`No hay suficiente stock. Límite: ${manga.stock} unidades.`);
      return;
    }

    if (existing) {
      setCart(cart.map(item => 
        item.id === manga.id ? { ...item, quantity: item.quantity + 1 } : item
      ));
    } else {
      setCart([...cart, { ...manga, quantity: 1 }]);
    }
    showToast(`"${manga.title}" agregado al carrito.`);
  };

  const updateCartQuantity = (mangaId, change) => {
    const manga = mangas.find(m => m.id === mangaId);
    if (!manga) return;

    setCart(cart.map(item => {
      if (item.id === mangaId) {
        const nextQty = item.quantity + change;
        if (nextQty <= 0) return null;
        if (nextQty > manga.stock) {
          showToast(`Stock máximo alcanzado para este manga (${manga.stock}).`);
          return item;
        }
        return { ...item, quantity: nextQty };
      }
      return item;
    }).filter(Boolean));
  };

  const removeFromCart = (mangaId) => {
    setCart(cart.filter(item => item.id !== mangaId));
    showToast('Producto retirado del carrito.');
  };

  const cartTotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const cartItemCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  // Enviar orden y procesar pago en Mercado Pago
  const handleCheckoutSubmit = async (e) => {
    e.preventDefault();
    if (cart.length === 0) {
      showToast('El carrito está vacío.');
      return;
    }
    
    showToast('Iniciando pago seguro... Redirigiendo a Mercado Pago');
    
    try {
      const response = await fetch('/api/checkout-mercadopago', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: checkoutForm.customerName,
          customerEmail: checkoutForm.customerEmail,
          customerAddress: checkoutForm.customerAddress,
          cartItems: cart.map(item => ({ id: item.id, quantity: item.quantity }))
        })
      });

      const data = await response.json();

      if (response.ok && data.initPoint) {
        // Redirigir al portal seguro de Mercado Pago
        window.location.href = data.initPoint;
      } else {
        showToast(data.error || 'Error al conectar con Mercado Pago.');
      }
    } catch (err) {
      console.error(err);
      showToast('Error de red al conectar con el servidor.');
    }
  };


  // Product CRUD (Admin)
  const openAddMangaModal = () => {
    setAdminForm({
      id: null,
      title: '',
      author: '',
      description: '',
      price: '',
      category: 'Shonen',
      stock: '',
      cover_color: colorGradients[0].value
    });
    setIsAdminEditing(false);
    setIsAdminModalOpen(true);
  };

  const openEditMangaModal = (manga) => {
    setAdminForm({
      id: manga.id,
      title: manga.title,
      author: manga.author,
      description: manga.description,
      price: manga.price,
      category: manga.category,
      stock: manga.stock,
      cover_color: manga.cover_color
    });
    setIsAdminEditing(true);
    setIsAdminModalOpen(true);
  };

  const handleAdminFormSubmit = async (e) => {
    e.preventDefault();
    
    // Validations
    if (Number(adminForm.price) <= 0) {
      showToast('Regla de negocio: El precio debe ser un número positivo.');
      return;
    }
    if (Number(adminForm.stock) < 0) {
      showToast('El stock no puede ser negativo.');
      return;
    }

    const url = isAdminEditing ? `/api/mangas/${adminForm.id}` : '/api/mangas';
    const method = isAdminEditing ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(adminForm)
      });
      
      const data = await res.json();
      
      if (res.ok) {
        showToast(isAdminEditing ? 'Manga actualizado con éxito.' : 'Manga registrado con éxito.');
        setIsAdminModalOpen(false);
        fetchMangas();
      } else {
        showToast(data.error || 'Error al guardar el manga.');
      }
    } catch (err) {
      showToast('Error al enviar los datos del formulario.');
    }
  };

  const handleDeleteManga = async (mangaId) => {
    if (!confirm('¿Está seguro de eliminar este manga?')) return;
    try {
      const res = await fetch(`/api/mangas/${mangaId}`, { method: 'DELETE' });
      if (res.ok) {
        showToast('Manga eliminado del catálogo.');
        fetchMangas();
      } else {
        showToast('Error al eliminar el manga.');
      }
    } catch (err) {
      showToast('Error en la solicitud de eliminación.');
    }
  };

  // Filter Catalog
  const filteredMangas = mangas.filter(m => {
    const matchesSearch = m.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          m.author.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'Todos' || m.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="app-container">
      
      {/* Toast alert */}
      {toast.show && (
        <div className="toast-notification">
          <Package size={18} />
          <span>{toast.message}</span>
        </div>
      )}

      {/* Navigation Bar */}
      <nav className="navbar">
        <a href="#" className="logo-container" onClick={() => setActiveView('catalog')}>
          <img src="/logo.png" alt="MangaStore Logo" className="store-logo" />
          <div className="brand-name">Manga<span>Store</span></div>
        </a>

        <ul className="nav-links">
          <li>
            <button 
              className={`nav-btn ${activeView === 'catalog' ? 'active' : ''}`}
              onClick={() => setActiveView('catalog')}
            >
              Tienda
            </button>
          </li>
          <li>
            <button 
              className={`nav-btn ${activeView === 'admin' ? 'active' : ''}`}
              onClick={() => {
                setActiveView('admin');
                setActiveAdminTab('products');
              }}
            >
              Administración
            </button>
          </li>
        </ul>

        <div className="nav-actions">
          <button className="cart-icon-btn" onClick={() => setIsCartOpen(true)}>
            <ShoppingCart size={20} />
            {cartItemCount > 0 && <span className="cart-badge">{cartItemCount}</span>}
          </button>
        </div>
      </nav>

      {/* Main Container */}
      <main className="main-content">
        
        {/* VIEW 1: CATALOG */}
        {activeView === 'catalog' && (
          <div>
            {/* Hero Banner */}
            <div className="hero-section">
              <h1 className="hero-title">Tu Colección de Mangas a un Click</h1>
              <p className="hero-subtitle">
                Explora los tomos más buscados del Shonen, Seinen, Shojo y más. Cobros 100% seguros y respaldados mediante la API de Izipay.
              </p>
              <div className="category-filters">
                {['Todos', 'Shonen', 'Seinen', 'Shojo', 'Josei', 'Kodomo'].map(cat => (
                  <button 
                    key={cat}
                    className={`filter-btn ${selectedCategory === cat ? 'active' : ''}`}
                    onClick={() => setSelectedCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Catalog Controls */}
            <div className="catalog-controls">
              <div className="search-bar">
                <Search size={18} className="search-icon" />
                <input 
                  type="text" 
                  className="search-input" 
                  placeholder="Buscar por título, autor..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <div className="results-counter" style={{ color: 'var(--text-secondary)' }}>
                Mostrando {filteredMangas.length} mangas de {mangas.length}
              </div>
            </div>

            {/* Manga Grid */}
            <div className="manga-grid">
              {filteredMangas.map(manga => (
                <div key={manga.id} className="manga-card">
                  {/* cover preview */}
                  <div className="manga-cover-preview" style={{ background: manga.cover_color }}>
                    <div className="manga-cover-art-container">
                      <span className="manga-cover-badge">{manga.category}</span>
                      <h3 className="manga-cover-title">{manga.title}</h3>
                      <p className="manga-cover-author">por {manga.author}</p>
                    </div>
                  </div>

                  <div className="manga-card-body">
                    <p className="manga-desc">{manga.description}</p>
                    
                    <div className="manga-meta">
                      <span className="manga-price">S/. {manga.price.toFixed(2)}</span>
                      <span className={`manga-stock ${manga.stock === 0 ? 'out-of-stock' : manga.stock <= 5 ? 'low-stock' : 'in-stock'}`}>
                        {manga.stock === 0 ? 'Agotado' : manga.stock <= 5 ? `¡Solo ${manga.stock} u.!` : `${manga.stock} disp.`}
                      </span>
                    </div>

                    <button 
                      className="add-to-cart-btn" 
                      onClick={() => addToCart(manga)}
                      disabled={manga.stock <= 0}
                    >
                      <ShoppingCart size={18} />
                      {manga.stock <= 0 ? 'Agotado' : 'Agregar'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
            
            {filteredMangas.length === 0 && (
              <div className="empty-cart-message">
                <Package size={48} />
                <p>No se encontraron mangas que coincidan con la búsqueda.</p>
              </div>
            )}
          </div>
        )}

        {/* VIEW 2: CHECKOUT */}
        {activeView === 'checkout' && (
          <div>
            <h1 style={{ marginBottom: '2rem', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <CreditCard color="var(--accent)" /> Confirmar Compra y Cobro
            </h1>

            <div className="checkout-view">
              
              {/* Form client info */}
              <div className="checkout-card">
                <h2>1. Datos de Facturación y Entrega</h2>
                <form onSubmit={handleCheckoutSubmit}>
                  <div className="form-group">
                    <label htmlFor="name"><User size={14} style={{ marginRight: '6px', verticalAlign: 'middle' }} /> Nombre Completo</label>
                    <input 
                      type="text" 
                      id="name" 
                      className="form-input" 
                      placeholder="Ej. Juan Pérez" 
                      required
                      value={checkoutForm.customerName}
                      onChange={(e) => setCheckoutForm({ ...checkoutForm, customerName: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="email"><Mail size={14} style={{ marginRight: '6px', verticalAlign: 'middle' }} /> Correo Electrónico</label>
                    <input 
                      type="email" 
                      id="email" 
                      className="form-input" 
                      placeholder="Ej. juan.perez@email.com" 
                      required
                      value={checkoutForm.customerEmail}
                      onChange={(e) => setCheckoutForm({ ...checkoutForm, customerEmail: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="address"><MapPin size={14} style={{ marginRight: '6px', verticalAlign: 'middle' }} /> Dirección de Envío</label>
                    <input 
                      type="text" 
                      id="address" 
                      className="form-input" 
                      placeholder="Seleccione en el mapa o escriba su dirección" 
                      required
                      value={checkoutForm.customerAddress}
                      onChange={(e) => setCheckoutForm({ ...checkoutForm, customerAddress: e.target.value })}
                    />
                    
                    <div className="map-container-wrapper">
                      <div id="checkout-map"></div>
                    </div>
                    <div className="map-helper-text">
                      <MapPin size={12} color="var(--accent)" /> 
                      <span>Arrastre el marcador rojo o haga clic en el mapa para marcar su ubicación exacta. La dirección se autocompletará mediante geocodificación inversa.</span>
                    </div>
                  </div>

                  <div style={{ marginTop: '2rem', display: 'flex', gap: '1rem' }}>
                    <button 
                      type="button" 
                      className="btn-secondary" 
                      onClick={() => setActiveView('catalog')}
                    >
                      Volver a la Tienda
                    </button>
                    <button 
                      type="submit" 
                      className="btn-primary" 
                      style={{ flex: 1, justifyContent: 'center' }}
                      disabled={cart.length === 0}
                    >
                      Pagar con Mercado Pago <ArrowRight size={18} />
                    </button>
                  </div>
                </form>
              </div>

              {/* Order Summary */}
              <div className="checkout-card" style={{ height: 'fit-content' }}>
                <h2>2. Resumen de la Orden</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '1.5rem' }}>
                  {cart.map(item => (
                    <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>{item.title}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                          S/. {item.price.toFixed(2)} x {item.quantity}
                        </div>
                      </div>
                      <div style={{ fontWeight: 700 }}>
                        S/. {(item.price * item.quantity).toFixed(2)}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="checkout-summary-item">
                  <span>Subtotal</span>
                  <span>S/. {cartTotal.toFixed(2)}</span>
                </div>
                <div className="checkout-summary-item">
                  <span>Envío</span>
                  <span style={{ color: 'var(--success)', fontWeight: 'bold' }}>Gratis</span>
                </div>
                <div className="checkout-summary-item total">
                  <span>Total a Pagar</span>
                  <span className="checkout-summary-total-val">S/. {cartTotal.toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* VIEW 3: ADMIN PANEL */}
        {activeView === 'admin' && (
          <div className="admin-view">
            <h1 style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              Panel de Control Administrativo
            </h1>

            <div className="admin-tabs">
              <button 
                className={`admin-tab-btn ${activeAdminTab === 'products' ? 'active' : ''}`}
                onClick={() => setActiveAdminTab('products')}
              >
                Gestión de Productos
              </button>
              <button 
                className={`admin-tab-btn ${activeAdminTab === 'orders' ? 'active' : ''}`}
                onClick={() => setActiveAdminTab('orders')}
              >
                Historial de Ventas / Órdenes
              </button>
            </div>

            {/* TAB 1: PRODUCT MANAGEMENT */}
            {activeAdminTab === 'products' && (
              <div>
                <div className="table-header-row">
                  <h3>Lista de Mangas en Catálogo</h3>
                  <button className="btn-primary" onClick={openAddMangaModal}>
                    <Plus size={18} /> Registrar Nuevo Manga
                  </button>
                </div>

                <div className="table-responsive">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Título</th>
                        <th>Autor</th>
                        <th>Categoría</th>
                        <th>Precio</th>
                        <th>Stock</th>
                        <th>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {mangas.map(m => (
                        <tr key={m.id}>
                          <td>#{m.id}</td>
                          <td style={{ fontWeight: 600 }}>{m.title}</td>
                          <td>{m.author}</td>
                          <td>
                            <span className="badge-category">{m.category}</span>
                          </td>
                          <td style={{ color: 'var(--accent)', fontWeight: 700 }}>S/. {m.price.toFixed(2)}</td>
                          <td>
                            <span className={`manga-stock ${m.stock === 0 ? 'out-of-stock' : m.stock <= 5 ? 'low-stock' : 'in-stock'}`}>
                              {m.stock} unidades
                            </span>
                          </td>
                          <td>
                            <div className="actions-cell">
                              <button 
                                className="btn-icon edit" 
                                title="Editar" 
                                onClick={() => openEditMangaModal(m)}
                              >
                                <Edit size={16} />
                              </button>
                              <button 
                                className="btn-icon delete" 
                                title="Eliminar" 
                                onClick={() => handleDeleteManga(m.id)}
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 2: ORDERS HISTORY */}
            {activeAdminTab === 'orders' && (
              <div>
                <div className="table-header-row">
                  <h3>Registro Histórico de Órdenes (Cobros Izipay)</h3>
                  <button className="btn-secondary" onClick={fetchOrders} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <RefreshCw size={14} /> Actualizar
                  </button>
                </div>

                <div className="orders-list">
                  {orders.map(order => (
                    <div key={order.id} className="order-admin-card">
                      <div className="order-admin-header">
                        <div>
                          <span className="order-id-label">Orden #{order.id}</span>
                          <span className="order-date-label"> — Realizada el: {order.created_at}</span>
                        </div>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.85rem', background: '#059669', color: 'white', padding: '0.25rem 0.6rem', borderRadius: '4px', fontWeight: 'bold' }}>
                            {order.status}
                          </span>
                          <span style={{ fontSize: '0.85rem', background: 'rgba(255, 42, 75, 0.1)', color: 'var(--accent)', border: '1px solid var(--accent)', padding: '0.25rem 0.6rem', borderRadius: '4px', fontWeight: 'bold' }}>
                            Pasarela: {order.payment_method}
                          </span>
                        </div>
                      </div>

                      <div className="order-details-grid">
                        <div className="order-buyer-info">
                          <h4>Datos del Cliente</h4>
                          <p><strong>Nombre:</strong> {order.customer_name}</p>
                          <p><strong>Email:</strong> {order.customer_email}</p>
                          <p><strong>Dirección:</strong> {order.customer_address}</p>
                        </div>
                        
                        <div className="order-items-info">
                          <h4>Mangas Adquiridos</h4>
                          {order.items && order.items.map(item => (
                            <div key={item.id} className="order-item-row">
                              <span>{item.title} <span className="order-item-qty">x{item.quantity}</span></span>
                              <span>S/. {(item.price * item.quantity).toFixed(2)}</span>
                            </div>
                          ))}
                          <div className="order-total-row">
                            <span>Monto Total Cobrado</span>
                            <span>S/. {order.total.toFixed(2)}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}

                  {orders.length === 0 && (
                    <div className="empty-cart-message">
                      <Package size={48} />
                      <p>Aún no se han registrado órdenes en la plataforma.</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

      </main>

      {/* Cart Side Drawer overlay */}
      <div className={`cart-drawer-overlay ${isCartOpen ? 'open' : ''}`} onClick={() => setIsCartOpen(false)}>
        <div className="cart-drawer" onClick={(e) => e.stopPropagation()}>
          <div className="cart-header">
            <h2><ShoppingCart /> Carrito de Compras</h2>
            <button className="close-drawer-btn" onClick={() => setIsCartOpen(false)}>
              <X size={22} />
            </button>
          </div>

          <div className="cart-items-container">
            {cart.length === 0 ? (
              <div className="empty-cart-message">
                <ShoppingCart size={40} />
                <p>Tu carrito está vacío.</p>
              </div>
            ) : (
              cart.map(item => (
                <div key={item.id} className="cart-item">
                  <div className="cart-item-info">
                    <div className="cart-item-title">{item.title}</div>
                    <div className="cart-item-price">S/. {item.price.toFixed(2)}</div>
                    
                    <div className="cart-item-qty-control">
                      <button className="qty-btn" onClick={() => updateCartQuantity(item.id, -1)}>-</button>
                      <span className="qty-value">{item.quantity}</span>
                      <button className="qty-btn" onClick={() => updateCartQuantity(item.id, 1)}>+</button>
                    </div>
                  </div>
                  
                  <button className="remove-item-btn" onClick={() => removeFromCart(item.id)}>
                    <Trash2 size={16} />
                  </button>
                </div>
              ))
            )}
          </div>

          {cart.length > 0 && (
            <div className="cart-footer">
              <div className="cart-total-row">
                <span>Total estimado:</span>
                <span className="cart-total-val">S/. {cartTotal.toFixed(2)}</span>
              </div>
              <button 
                className="checkout-btn" 
                onClick={() => {
                  setIsCartOpen(false);
                  setActiveView('checkout');
                }}
              >
                Completar Compra <ArrowRight size={18} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* MODAL MERCADO PAGO SUCCESS */}
      {isIzipayOpen && izipayStatus === 'success' && (
        <div className="izipay-modal-overlay">
          <div className="izipay-modal" style={{ maxWidth: '460px' }}>
            
            {/* Mercado Pago Header */}
            <div className="izipay-header" style={{ background: 'linear-gradient(135deg, #009ee3 0%, #007eb5 100%)' }}>
              <div className="izipay-logo" style={{ color: 'white', fontFamily: 'Outfit, sans-serif', fontWeight: 800 }}>
                mercado pago<span>| éxito</span>
              </div>
              <button 
                className="izipay-close-btn" 
                onClick={() => {
                  setIsIzipayOpen(false);
                  setActiveView('catalog');
                }}
              >
                <X size={16} />
              </button>
            </div>

            <div className="izipay-success" style={{ padding: '2.5rem 1.5rem', textAlign: 'center' }}>
              <div className="izipay-success-icon" style={{ backgroundColor: '#e6fcf5', color: '#0ca678', width: '56px', height: '56px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem' }}>
                <CheckCircle size={36} />
              </div>
              <h3 style={{ color: '#0ca678', fontSize: '1.4rem', marginBottom: '1rem' }}>¡Pago Confirmado!</h3>
              <p style={{ color: '#4c566a', fontSize: '0.95rem', lineHeight: '1.6', marginBottom: '1.5rem' }}>
                El cobro se procesó con éxito a través de **Mercado Pago**.<br />
                Se ha generado la **Orden #{lastCreatedOrder?.orderId}**.<br />
                El stock de los mangas comprados ha sido debitado del catálogo.
              </p>
              <button 
                className="izipay-success-btn"
                style={{ backgroundColor: '#009ee3', color: 'white', border: 'none', padding: '0.75rem 1.5rem', borderRadius: '6px', fontWeight: '600', cursor: 'pointer', transition: 'all 0.2s ease' }}
                onClick={() => {
                  setIsIzipayOpen(false);
                  setActiveView('catalog');
                }}
              >
                Regresar al catálogo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADMIN EDIT / ADD PRODUCT MODAL */}
      {isAdminModalOpen && (
        <div className="admin-modal-overlay">
          <div className="admin-modal">
            <div className="admin-modal-header">
              <h3>{isAdminEditing ? 'Editar Manga en Catálogo' : 'Registrar Nuevo Manga'}</h3>
              <button className="close-drawer-btn" onClick={() => setIsAdminModalOpen(false)}>
                <X size={20} />
              </button>
            </div>
            
            <form onSubmit={handleAdminFormSubmit}>
              <div className="admin-modal-body">
                <div className="form-group">
                  <label htmlFor="manga-title">Título del Manga</label>
                  <input 
                    type="text" 
                    id="manga-title" 
                    className="form-input" 
                    required 
                    value={adminForm.title}
                    onChange={(e) => setAdminForm({ ...adminForm, title: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="manga-author">Autor / Mangaka</label>
                  <input 
                    type="text" 
                    id="manga-author" 
                    className="form-input" 
                    required
                    value={adminForm.author}
                    onChange={(e) => setAdminForm({ ...adminForm, author: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="manga-desc">Sinopsis / Descripción</label>
                  <textarea 
                    id="manga-desc" 
                    className="form-input" 
                    rows="3"
                    style={{ resize: 'vertical' }}
                    required
                    value={adminForm.description}
                    onChange={(e) => setAdminForm({ ...adminForm, description: e.target.value })}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label htmlFor="manga-price">Precio (S/.)</label>
                    <input 
                      type="number" 
                      id="manga-price" 
                      className="form-input" 
                      step="0.01" 
                      required
                      value={adminForm.price}
                      onChange={(e) => setAdminForm({ ...adminForm, price: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="manga-stock">Stock Inicial</label>
                    <input 
                      type="number" 
                      id="manga-stock" 
                      className="form-input" 
                      required
                      value={adminForm.stock}
                      onChange={(e) => setAdminForm({ ...adminForm, stock: e.target.value })}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label htmlFor="manga-cat">Categoría Demográfica</label>
                    <select 
                      id="manga-cat" 
                      className="form-input"
                      value={adminForm.category}
                      onChange={(e) => setAdminForm({ ...adminForm, category: e.target.value })}
                    >
                      <option value="Shonen">Shonen (Juvenil Masculino)</option>
                      <option value="Seinen">Seinen (Adulto Masculino)</option>
                      <option value="Shojo">Shojo (Juvenil Femenino)</option>
                      <option value="Josei">Josei (Adulto Femenino)</option>
                      <option value="Kodomo">Kodomo (Infantil)</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label htmlFor="manga-color">Estilo Portada (Gradiente)</label>
                    <select 
                      id="manga-color" 
                      className="form-input"
                      value={adminForm.cover_color}
                      onChange={(e) => setAdminForm({ ...adminForm, cover_color: e.target.value })}
                    >
                      {colorGradients.map((g, idx) => (
                        <option key={idx} value={g.value}>{g.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="admin-modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setIsAdminModalOpen(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn-primary">
                  {isAdminEditing ? 'Actualizar Manga' : 'Guardar Manga'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="footer">
        <p>© 2026 <span>MangaStore</span>. Todos los derechos reservados. Desarrollado con Express, Vite y SQLite. Pagos procesados de forma segura mediante pasarela Izipay.</p>
      </footer>
    </div>
  );
}

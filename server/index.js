import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import db from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Cargar variables de entorno manualmente desde el .env
const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  envContent.split(/\r?\n/).forEach(line => {
    const parts = line.split('=');
    if (parts.length >= 2) {
      const key = parts[0].trim();
      const val = parts.slice(1).join('=').trim();
      if (key) process.env[key] = val;
    }
  });
}

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Endpoints API

// 1. Obtener todos los mangas
app.get('/api/mangas', (req, res) => {
  try {
    const query = db.prepare('SELECT * FROM mangas');
    const mangas = query.all();
    res.json(mangas);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener los mangas: ' + error.message });
  }
});

// 2. Agregar un manga (Admin)
app.post('/api/mangas', (req, res) => {
  const { title, author, description, price, category, stock, cover_color } = req.body;
  if (!title || !author || !description || !price || !category || stock === undefined) {
    return res.status(400).json({ error: 'Todos los campos son obligatorios.' });
  }
  try {
    const insert = db.prepare(`
      INSERT INTO mangas (title, author, description, price, category, stock, cover_color)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const defaultColor = cover_color || 'linear-gradient(135deg, #111111, #444444)';
    const info = insert.run(title, author, description, Number(price), category, Number(stock), defaultColor);
    res.status(201).json({ id: info.lastInsertRowid, title, author, description, price, category, stock, cover_color: defaultColor });
  } catch (error) {
    res.status(500).json({ error: 'Error al registrar el manga: ' + error.message });
  }
});

// 3. Editar un manga (Admin)
app.put('/api/mangas/:id', (req, res) => {
  const { id } = req.params;
  const { title, author, description, price, category, stock, cover_color } = req.body;
  if (!title || !author || !description || !price || !category || stock === undefined) {
    return res.status(400).json({ error: 'Todos los campos son obligatorios.' });
  }
  try {
    const update = db.prepare(`
      UPDATE mangas 
      SET title = ?, author = ?, description = ?, price = ?, category = ?, stock = ?, cover_color = ?
      WHERE id = ?
    `);
    update.run(title, author, description, Number(price), category, Number(stock), cover_color, Number(id));
    res.json({ id: Number(id), title, author, description, price, category, stock, cover_color });
  } catch (error) {
    res.status(500).json({ error: 'Error al actualizar el manga: ' + error.message });
  }
});

// 4. Eliminar un manga (Admin)
app.delete('/api/mangas/:id', (req, res) => {
  const { id } = req.params;
  try {
    const remove = db.prepare('DELETE FROM mangas WHERE id = ?');
    remove.run(Number(id));
    res.json({ success: true, message: 'Manga eliminado correctamente.' });
  } catch (error) {
    res.status(500).json({ error: 'Error al eliminar el manga: ' + error.message });
  }
});

// 5. Obtener todas las órdenes con sus detalles
app.get('/api/orders', (req, res) => {
  try {
    const ordersQuery = db.prepare('SELECT * FROM orders ORDER BY id DESC');
    const orders = ordersQuery.all();
    
    const itemsQuery = db.prepare('SELECT * FROM order_items WHERE order_id = ?');
    for (const order of orders) {
      order.items = itemsQuery.all(order.id);
    }
    
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener las órdenes: ' + error.message });
  }
});

// 6. Checkout pasarela Mercado Pago (INTEGRACIÓN REAL)
app.post('/api/checkout-mercadopago', async (req, res) => {
  const { customerName, customerEmail, customerAddress, cartItems } = req.body;

  if (!customerName || !customerEmail || !customerAddress || !cartItems || cartItems.length === 0) {
    return res.status(400).json({ error: 'Datos del cliente o carrito incompletos.' });
  }

  let orderId = null;
  let itemsToInsert = [];
  let total = 0;

  // Fase 1: Operaciones de Base de Datos (Transacción Rápida sin llamadas de red bloqueantes)
  try {
    db.exec('BEGIN TRANSACTION');

    const getManga = db.prepare('SELECT * FROM mangas WHERE id = ?');
    for (const item of cartItems) {
      const manga = getManga.get(item.id);
      if (!manga) {
        throw new Error(`Manga con ID ${item.id} no existe.`);
      }
      if (manga.stock < item.quantity) {
        throw new Error(`Stock insuficiente para "${manga.title}". Stock disponible: ${manga.stock}.`);
      }

      total += manga.price * item.quantity;
      itemsToInsert.push({
        mangaId: manga.id,
        title: manga.title,
        price: manga.price,
        quantity: item.quantity
      });
    }

    // Registrar orden como "Pendiente" (a la espera del cobro de Mercado Pago)
    const insertOrder = db.prepare(`
      INSERT INTO orders (customer_name, customer_email, customer_address, total, status, payment_method, created_at)
      VALUES (?, ?, ?, ?, 'Pendiente', 'Mercado Pago', ?)
    `);
    const createdAt = new Date().toLocaleString('es-PE', { timeZone: 'America/Lima' });
    const orderInfo = insertOrder.run(customerName, customerEmail, customerAddress, total, createdAt);
    orderId = orderInfo.lastInsertRowid;

    // Registrar los detalles de orden en "Pendiente"
    const insertItem = db.prepare(`
      INSERT INTO order_items (order_id, manga_id, title, price, quantity)
      VALUES (?, ?, ?, ?, ?)
    `);

    for (const item of itemsToInsert) {
      insertItem.run(orderId, item.mangaId, item.title, item.price, item.quantity);
    }

    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    return res.status(400).json({ error: 'Error de base de datos: ' + error.message });
  }

  // Fase 2: Crear Preferencia de Pago en Mercado Pago (Fuera de la transacción de BD)
  try {
    const mpItems = itemsToInsert.map(item => ({
      title: item.title,
      unit_price: Number(item.price),
      quantity: Number(item.quantity),
      currency_id: 'PEN'
    }));

    const successUrl = encodeURIComponent(`http://localhost:3000/api/payment-success?orderId=${orderId}`);
    const failureUrl = encodeURIComponent(`http://localhost:3000/api/payment-failure?orderId=${orderId}`);
    const pendingUrl = encodeURIComponent(`http://localhost:3000/api/payment-pending`);

    const preferenceBody = {
      items: mpItems,
      payer: {
        name: customerName,
        email: customerEmail
      },
      external_reference: orderId.toString(),
      back_urls: {
        success: `https://httpbin.org/redirect-to?url=${successUrl}`,
        failure: `https://httpbin.org/redirect-to?url=${failureUrl}`,
        pending: `https://httpbin.org/redirect-to?url=${pendingUrl}`
      },
      auto_return: 'approved'
    };

    const mpResponse = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.MP_ACCESS_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(preferenceBody)
    });

    const preferenceData = await mpResponse.json();

    if (!mpResponse.ok) {
      throw new Error(preferenceData.message || 'Error al comunicarse con Mercado Pago.');
    }

    // Retornamos el punto de inicio de pruebas (sandbox)
    res.json({
      success: true,
      initPoint: preferenceData.sandbox_init_point || preferenceData.init_point,
      orderId
    });

  } catch (error) {
    // Si la API de Mercado Pago falla, limpiamos la orden pendiente de la base de datos
    if (orderId) {
      try {
        const deleteItems = db.prepare('DELETE FROM order_items WHERE order_id = ?');
        deleteItems.run(orderId);
        const deleteOrder = db.prepare('DELETE FROM orders WHERE id = ?');
        deleteOrder.run(orderId);
        console.log(`Limpieza: Orden pendiente #${orderId} eliminada debido a fallo al crear preferencia en Mercado Pago.`);
      } catch (e) {
        console.error('Error al limpiar orden fallida:', e.message);
      }
    }
    res.status(400).json({ error: 'Error en Mercado Pago: ' + error.message });
  }
});

// 7. Retorno exitoso de Mercado Pago (Webhook de redirección)
app.get('/api/payment-success', (req, res) => {
  if (!req.query.orderId) {
    return res.redirect('/?orderFailure=true');
  }

  const orderId = Number(req.query.orderId);

  db.exec('BEGIN TRANSACTION');
  try {
    // 1. Obtener la orden
    const getOrder = db.prepare('SELECT * FROM orders WHERE id = ?');
    const order = getOrder.get(orderId);

    if (!order) {
      throw new Error('La orden no existe.');
    }

    // Si ya está completada, solo redirigimos
    if (order.status === 'Completada') {
      db.exec('COMMIT');
      return res.redirect(`/?orderSuccess=true&orderId=${orderId}`);
    }

    // 2. Obtener los productos de la orden para descontar stock
    const getItems = db.prepare('SELECT * FROM order_items WHERE order_id = ?');
    const items = getItems.all(orderId);

    const checkStock = db.prepare('SELECT stock, title FROM mangas WHERE id = ?');
    const updateStock = db.prepare('UPDATE mangas SET stock = stock - ? WHERE id = ?');

    for (const item of items) {
      const manga = checkStock.get(item.manga_id);
      if (manga.stock < item.quantity) {
        throw new Error(`Stock agotado de último momento para "${manga.title}"`);
      }
      updateStock.run(item.quantity, item.manga_id);
    }

    // 3. Cambiar estado a "Completada"
    const updateOrder = db.prepare("UPDATE orders SET status = 'Completada' WHERE id = ?");
    updateOrder.run(orderId);

    db.exec('COMMIT');
    res.redirect(`/?orderSuccess=true&orderId=${orderId}`);

  } catch (error) {
    db.exec('ROLLBACK');
    console.error('Error al procesar pago aprobado:', error.message);
    res.redirect(`/?orderFailure=true&error=${encodeURIComponent(error.message)}`);
  }
});

// 8. Retorno fallido de Mercado Pago (Webhook de redirección)
app.get('/api/payment-failure', (req, res) => {
  const { orderId } = req.query;
  if (orderId) {
    const id = Number(orderId);
    try {
      // Borrar o cancelar la orden fallida
      const deleteItems = db.prepare('DELETE FROM order_items WHERE order_id = ?');
      deleteItems.run(id);
      const deleteOrder = db.prepare('DELETE FROM orders WHERE id = ?');
      deleteOrder.run(id);
      console.log(`Orden pendiente #${id} eliminada debido a pago fallido.`);
    } catch (e) {
      console.error('Error al limpiar orden fallida:', e.message);
    }
  }
  res.redirect('/?orderFailure=true');
});

// Retorno pendiente de Mercado Pago
app.get('/api/payment-pending', (req, res) => {
  res.redirect('/?orderPending=true');
});

// Servir frontend compilado en producción
const distPath = path.join(__dirname, '..', 'dist');
app.use(express.static(distPath));

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next();
  }
  res.sendFile(path.join(distPath, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Servidor MangaStore corriendo en http://localhost:${PORT}`);
});

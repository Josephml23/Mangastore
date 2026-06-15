import { DatabaseSync } from 'node:sqlite';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = path.join(__dirname, '..', 'manga_shop.db');
const db = new DatabaseSync(dbPath);

console.log(`Base de datos inicializada en: ${dbPath}`);

// Crear esquemas
db.exec(`
  CREATE TABLE IF NOT EXISTS mangas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    description TEXT NOT NULL,
    price REAL NOT NULL,
    category TEXT NOT NULL,
    stock INTEGER NOT NULL,
    cover_color TEXT NOT NULL
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_name TEXT NOT NULL,
    customer_email TEXT NOT NULL,
    customer_address TEXT NOT NULL,
    total REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'Pendiente',
    payment_method TEXT NOT NULL,
    created_at TEXT NOT NULL
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    manga_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    price REAL NOT NULL,
    quantity INTEGER NOT NULL,
    FOREIGN KEY(order_id) REFERENCES orders(id) ON DELETE CASCADE
  )
`);

// Semilla (Seeding) si la tabla mangas está vacía
const checkQuery = db.prepare('SELECT COUNT(*) as count FROM mangas');
const { count } = checkQuery.get();

if (count === 0) {
  console.log('Insertando catálogo inicial de mangas...');
  
  const insert = db.prepare(`
    INSERT INTO mangas (title, author, description, price, category, stock, cover_color)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const initialMangas = [
    // 1. Shonen (Rojizos / Naranja)
    {
      title: 'Dragon Ball Z - Tomo 1',
      author: 'Akira Toriyama',
      description: 'El inicio de la gran saga de los Saiyans y la búsqueda de las legendarias esferas del dragón.',
      price: 39.90,
      category: 'Shonen',
      stock: 15,
      cover_color: 'linear-gradient(135deg, #ff4e50, #f9d423)'
    },
    {
      title: 'One Piece - Tomo 1',
      author: 'Eiichiro Oda',
      description: 'Luffy comienza su viaje para convertirse en el legendario Rey de los Piratas y hallar el One Piece.',
      price: 39.90,
      category: 'Shonen',
      stock: 25,
      cover_color: 'linear-gradient(135deg, #11998e, #38ef7d)'
    },
    {
      title: 'Naruto - Tomo 1',
      author: 'Masashi Kishimoto',
      description: 'Un joven ninja marginado sueña con ganarse el respeto de su aldea convirtiéndose en el Hokage.',
      price: 39.90,
      category: 'Shonen',
      stock: 20,
      cover_color: 'linear-gradient(135deg, #f857a6, #ff5858)'
    },
    {
      title: 'Demon Slayer - Tomo 1',
      author: 'Koyoharu Gotouge',
      description: 'Tanjiro emprende un peligroso viaje para salvar a su hermana Nezuko, convertida en demonio.',
      price: 42.00,
      category: 'Shonen',
      stock: 12,
      cover_color: 'linear-gradient(135deg, #4b6cb7, #182848)'
    },

    // 2. Seinen (Grisáceos / Oscuros / Fantasía oscura)
    {
      title: 'Berserk - Tomo 1',
      author: 'Kentaro Miura',
      description: 'La trágica y brutal epopeya del Espadachín Negro en un mundo hostil de fantasía oscura medieval.',
      price: 49.90,
      category: 'Seinen',
      stock: 8,
      cover_color: 'linear-gradient(135deg, #141e30, #243b55)'
    },
    {
      title: 'Vagabond - Tomo 1',
      author: 'Takehiko Inoue',
      description: 'La legendaria y filosófica vida del espadachín Miyamoto Musashi plasmada con arte excepcional.',
      price: 52.00,
      category: 'Seinen',
      stock: 10,
      cover_color: 'linear-gradient(135deg, #2c3e50, #000000)'
    },
    {
      title: 'Monster - Tomo 1',
      author: 'Naoki Urasawa',
      description: 'Un brillante thriller psicológico alemán sobre un médico cirujano que salva la vida de un monstruo.',
      price: 59.90,
      category: 'Seinen',
      stock: 6,
      cover_color: 'linear-gradient(135deg, #870000, #190000)'
    },
    {
      title: 'Tokyo Ghoul - Tomo 1',
      author: 'Sui Ishida',
      description: 'Un estudiante universitario se convierte a medias en un Ghoul caníbal tras un trasplante.',
      price: 42.00,
      category: 'Seinen',
      stock: 18,
      cover_color: 'linear-gradient(135deg, #0f2027, #203a43, #2c5364)'
    },

    // 3. Shojo (Pasteles / Rosas / Románticos)
    {
      title: 'Sailor Moon - Tomo 1',
      author: 'Naoko Takeuchi',
      description: 'Usagi Tsukino descubre que está destinada a ser la defensora mágica del amor y la justicia.',
      price: 45.00,
      category: 'Shojo',
      stock: 14,
      cover_color: 'linear-gradient(135deg, #ff007f, #ff80df)'
    },
    {
      title: 'Ao Haru Ride - Tomo 1',
      author: 'Io Sakisaka',
      description: 'Futaba se reencuentra en la preparatoria con su primer amor, quien ha cambiado por completo.',
      price: 39.90,
      category: 'Shojo',
      stock: 15,
      cover_color: 'linear-gradient(135deg, #ff9a9e, #fecfef)'
    },
    {
      title: 'Fruits Basket - Tomo 1',
      author: 'Natsuki Takaya',
      description: 'Tohru Honda descubre el secreto de los Soma, maldecidos por los animales del zodiaco chino.',
      price: 45.00,
      category: 'Shojo',
      stock: 11,
      cover_color: 'linear-gradient(135deg, #ffd1ff, #f107a3)'
    },
    {
      title: 'Kimi ni Todoke - Tomo 1',
      author: 'Karuho Shiina',
      description: 'Sawako, apodada Sadako, empieza a hacer amigos y a enamorarse del popular Shota Kazehaya.',
      price: 39.90,
      category: 'Shojo',
      stock: 13,
      cover_color: 'linear-gradient(135deg, #a1c4fd, #c2e9fb)'
    },

    // 4. Josei (Violetas / Elegantes)
    {
      title: 'Nana - Tomo 1',
      author: 'Ai Yazawa',
      description: 'Dos chicas de la misma edad y con el mismo nombre cruzan caminos en su viaje hacia Tokio.',
      price: 42.00,
      category: 'Josei',
      stock: 9,
      cover_color: 'linear-gradient(135deg, #b06ab3, #4568dc)'
    },
    {
      title: 'Paradise Kiss - Tomo 1',
      author: 'Ai Yazawa',
      description: 'Una aplicada estudiante es arrastrada al cautivador mundo de la moda por jóvenes diseñadores.',
      price: 48.00,
      category: 'Josei',
      stock: 7,
      cover_color: 'linear-gradient(135deg, #654ea3, #eaafc8)'
    },
    {
      title: 'Chihayafuru - Tomo 1',
      author: 'Yuki Suetsugu',
      description: 'Chihaya Ayase consagra su juventud a coronarse reina del tradicional juego competitivo Karuta.',
      price: 45.00,
      category: 'Josei',
      stock: 10,
      cover_color: 'linear-gradient(135deg, #3a1c71, #d76d77, #ffaf7b)'
    },
    {
      title: 'Wotakoi - Tomo 1',
      author: 'Fujita',
      description: 'Comedia romántica sobre un otaku de videojuegos y una fujoshi que trabajan en la misma oficina.',
      price: 42.00,
      category: 'Josei',
      stock: 20,
      cover_color: 'linear-gradient(135deg, #ff758c, #ff7eb3)'
    },

    // 5. Kodomo (Alegres / Azules y Amarillos)
    {
      title: 'Doraemon - Tomo 1',
      author: 'Fujiko F. Fujio',
      description: 'Las fantásticas aventuras cotidianas de Nobita y su gato robot del siglo XXII, Doraemon.',
      price: 35.00,
      category: 'Kodomo',
      stock: 22,
      cover_color: 'linear-gradient(135deg, #2196f3, #4caf50)'
    },
    {
      title: 'Pokémon Adventures - Tomo 1',
      author: 'Hidenori Kusaka',
      description: 'La emocionante e intrépida aventura oficial inspirada en los primeros juegos de la saga.',
      price: 35.00,
      category: 'Kodomo',
      stock: 25,
      cover_color: 'linear-gradient(135deg, #e65c00, #f9d423)'
    },
    {
      title: 'Chi\'s Sweet Home - Tomo 1',
      author: 'Kanata Konami',
      description: 'La vida cotidiana contada desde los ojos de una tierna gatita huérfana acogida por una familia.',
      price: 38.00,
      category: 'Kodomo',
      stock: 15,
      cover_color: 'linear-gradient(135deg, #1d976c, #93f9b9)'
    },
    {
      title: 'Astro Boy - Tomo 1',
      author: 'Osamu Tezuka',
      description: 'La icónica obra fundadora de la ciencia ficción japonesa y del manga moderno.',
      price: 45.00,
      category: 'Kodomo',
      stock: 10,
      cover_color: 'linear-gradient(135deg, #111111, #444444)'
    }
  ];

  for (const manga of initialMangas) {
    insert.run(
      manga.title,
      manga.author,
      manga.description,
      manga.price,
      manga.category,
      manga.stock,
      manga.cover_color
    );
  }
  console.log('¡Semilla insertada con éxito!');
}

export default db;

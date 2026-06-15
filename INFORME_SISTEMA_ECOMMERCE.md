# INFORME TÉCNICO: IMPLEMENTACIÓN DEL SISTEMA E-COMMERCE "MANGASTORE"

Este informe detalla el rubro, la arquitectura y características técnicas del sistema de comercio electrónico desarrollado para la venta de mangas, incluyendo los diagramas UML que definen la lógica y estructuración de la plataforma.

---

## 1. RUBRO DEL NEGOCIO

El rubro seleccionado es el **Comercio Electrónico (E-commerce) de Productos Editoriales de Entretenimiento**, específicamente enfocado en la **venta minorista (B2C) de tomos de Manga (cómics japoneses)**. 

### Características del Sector de Venta de Mangas:
- **Clasificación Demográfica**: Los productos se categorizan estrictamente por demografías lectoras japonesas (Shonen, Seinen, Shojo, Josei, Kodomo) o géneros literarios.
- **Control de Volúmenes y Tomos**: Los mangas se publican serializados en volúmenes correlativos (Tomo 1, Tomo 2, etc.), por lo que el usuario final suele buscar volúmenes específicos.
- **Gestión Crítica de Stock**: La disponibilidad física de volúmenes es limitada, por lo que el control estricto de inventario en tiempo real es vital para evitar sobreventas.

---

## 2. DESCRIPCIÓN Y CARACTERÍSTICAS DEL SISTEMA IMPLEMENTADO

Se desarrolló una plataforma e-commerce integrada de alto rendimiento utilizando tecnologías Javascript modernas en todo el stack.

### Componentes de la Arquitectura:
1. **Frontend (Vite + React)**: 
   - Interfaz de usuario intuitiva y de estética premium en modo oscuro con acentos carmesí (estilo anime).
   - Filtros dinámicos de búsqueda por título/autor y filtrado instantáneo por categorías demográficas.
   - Sistema de carrito de compras persistente con validaciones reactivas de límites de stock.
   - **Mapa de Entrega Interactivo**: Integración de **Leaflet.js** y **OpenStreetMap** en la sección de Checkout. Permite al usuario seleccionar mediante un marcador arrastrable su ubicación exacta de entrega y autocompletar la dirección utilizando el API de geocodificación inversa de **Nominatim**.
   - Interfaz administrativa (Dashboard) para registrar nuevos mangas y visualizar el historial de transacciones.
2. **Backend (Express.js - Node.js)**:
   - API RESTful que gestiona el catálogo de mangas, historial de órdenes de compra e integración de pagos.
   - Servidor web que sirve tanto los endpoints de datos como los archivos estáticos de la interfaz compilada de React en producción.
3. **Base de Datos (SQLite - nativo `node:sqlite`)**:
   - Persistencia local rápida en un archivo físico (`manga_shop.db`).
   - Gestión de concurrencia y consistencia de datos mediante el uso de transacciones SQL (`BEGIN TRANSACTION` / `COMMIT` / `ROLLBACK`).
4. **Pasarela de Cobros (Simulador Izipay)**:
   - Integración visual fiel a la estética de cobros de **Izipay Checkout**.
   - Formulario seguro con encriptación simulada y validación de tarjeta de crédito/débito (Visa, Mastercard, Amex, Diners).
   - Procesamiento transaccional: el cobro exitoso a través de Izipay desencadena de forma inmediata y atómica la deducción del stock de los mangas correspondientes en la base de datos y la creación de la orden de venta.

---

## 3. DIAGRAMAS UML DEL SISTEMA

Los siguientes diagramas han sido diseñados utilizando la notación estándar UML integrada mediante **Mermaid.js**.

### A. Diagrama de CASOS DE USO
Representa a los actores (Cliente, Administrador, Pasarela Mercado Pago) y sus interacciones con los límites del sistema.

```mermaid
usecaseDiagram
    actor Cliente as "Cliente / Comprador"
    actor Admin as "Administrador de Tienda"
    actor MP as "API Mercado Pago"

    rect "Sistema MangaStore E-Commerce" {
        usecase UC1 as "Explorar Catálogo de Mangas"
        usecase UC2 as "Filtrar por Demografía"
        usecase UC3 as "Gestionar Carrito (Agregar/Quitar)"
        usecase UC4 as "Realizar Checkout (Datos de Envío y Mapa)"
        usecase UC5 as "Procesar Cobro seguro (Checkout Pro)"
        usecase UC6 as "Registrar Venta y Descontar Stock"
        usecase UC7 as "Administrar Catálogo (CRUD Mangas)"
        usecase UC8 as "Ver Historial de Órdenes y Cobros"
    }

    Cliente --> UC1
    Cliente --> UC2
    Cliente --> UC3
    Cliente --> UC4
    Cliente --> UC5

    UC5 ..> UC6 : <<include>>
    UC5 --> MP : "Valida transacción"

    Admin --> UC7
    Admin --> UC8
```

---

### B. Diagrama de FLUJO (Actividades)
Muestra el proceso lógico que sigue un cliente desde que navega por el catálogo de mangas hasta que efectúa el cobro.

```mermaid
stateDiagram-v2
    [*] --> NavegarCatalogo : Cliente ingresa a la Tienda
    NavegarCatalogo --> BuscarFiltrar : Filtra por categoría o busca manga
    BuscarFiltrar --> SeleccionarManga
    NavegarCatalogo --> SeleccionarManga
    
    SeleccionarManga --> ValidarStock : Da click en "Agregar al Carrito"
    
    state ValidarStock <<choice>>
    ValidarStock --> StockDisponible : Stock > Cantidad en Carrito
    ValidarStock --> SinStock : Stock <= Cantidad en Carrito
    
    SinStock --> NavegarCatalogo : Muestra alerta y bloquea botón
    StockDisponible --> AgregarAlCarrito : Se agrega el ítem
    
    AgregarAlCarrito --> ContinuarComprando : ¿Desea seguir comprando?
    
    state ContinuarComprando <<choice>>
    ContinuarComprando --> NavegarCatalogo : Sí
    ContinuarComprando --> IrAlCheckout : No (Click en "Completar Compra")
    
    IrAlCheckout --> LlenarFormularioEnvio : Ingresa nombre, email, y marca mapa
    LlenarFormularioEnvio --> EnviarPreferenciaMP : Click en "Pagar con Mercado Pago"
    
    EnviarPreferenciaMP --> RegistrarOrdenPendiente : Registra orden preliminar en BD
    RegistrarOrdenPendiente --> RedirigirPortalMP : Servidor retorna init_point y redirige
    
    RedirigirPortalMP --> CompletarPagoMP : Cliente ingresa datos y confirma pago en MP
    
    state ValidarPago <<choice>>
    CompletarPagoMP --> ValidarPago
    ValidarPago --> PagoFallido : Pago rechazado o cancelado por usuario
    ValidarPago --> PagoExitoso : Transacción Aprobada por Mercado Pago
    
    PagoFallido --> EliminarOrdenPendiente : Servidor borra orden temporal en BD
    EliminarOrdenPendiente --> MostrarErrorCheckout : Redirige al e-commerce con alerta
    MostrarErrorCheckout --> IrAlCheckout
    
    PagoExitoso --> FinalizarOrdenDB : Servidor cambia estado a 'Completada' y descuenta stock
    FinalizarOrdenDB --> LimpiarCarrito : Redirige y vacía estado local en frontend
    LimpiarCarrito --> MostrarConfirmacion : Muestra modal con número de orden
    MostrarConfirmacion --> [*]
```

---

### C. Diagrama de SECUENCIA
Detalla el intercambio cronológico de mensajes al procesar un cobro utilizando la pasarela Mercado Pago.

```mermaid
sequenceDiagram
    autonumber
    actor Cliente as Cliente
    participant UI as UI (React Frontend)
    participant Server as Server (Express Backend)
    participant MP as API Mercado Pago
    participant DB as SQLite Database

    Cliente->>UI: Completa datos de envío y da click en "Pagar"
    UI->>Server: POST /api/checkout-mercadopago (Datos de envío y carrito)
    
    Note over Server, DB: Validación y Registro de Orden Temporal
    Server->>DB: BEGIN TRANSACTION
    Server->>DB: SELECT stock FROM mangas WHERE id = ?
    DB-->>Server: Retorna stock disponible
    Server->>DB: INSERT INTO orders (total, status: 'Pendiente', pasarela: 'Mercado Pago')
    Server->>DB: INSERT INTO order_items (...)
    Server->>DB: COMMIT TRANSACTION
    
    Note over Server, MP: Crear Preferencia en Mercado Pago
    Server->>MP: POST /checkout/preferences (items, external_reference: order_id)
    MP-->>Server: Retorna preferencia (init_point / sandbox_init_point)
    Server-->>UI: Retorna initPoint URL
    
    Note over Cliente, MP: Transacción segura en el portal externo
    UI->>Cliente: Redirige navegador a initPoint (portal Mercado Pago)
    Cliente->>MP: Ingresa tarjeta de prueba y autoriza el pago
    MP-->>Cliente: Procesa pago y redirige de vuelta al e-commerce
    
    Note over Cliente, Server: Callback de Pago Exitoso
    MP->>Server: GET /api/payment-success?status=approved&external_reference=order_id
    
    Note over Server, DB: Descuento de Stock y Cierre de Orden
    Server->>DB: BEGIN TRANSACTION
    Server->>DB: SELECT * FROM order_items WHERE order_id = ?
    Server->>DB: UPDATE mangas SET stock = stock - cantidad WHERE id = ?
    Server->>DB: UPDATE orders SET status = 'Completada' WHERE id = ?
    Server->>DB: COMMIT TRANSACTION
    
    Server-->>UI: Redirige a /?orderSuccess=true&orderId=order_id
    UI->>UI: Limpia carrito local
    UI-->>Cliente: Muestra modal de éxito y número de orden
```

---

### D. Diagrama de CLASES
Muestra las clases que estructuran el sistema, incluyendo atributos, métodos y sus relaciones.

```mermaid
classDiagram
    class Manga {
        +int id
        +string title
        +string author
        +string description
        +double price
        +string category
        +int stock
        +string cover_color
        +save()
        +updateStock(int quantity)
    }

    class Carrito {
        +List~ItemCarrito~ items
        +double total
        +agregarManga(Manga manga)
        +cambiarCantidad(int mangaId, int cantidad)
        +eliminarManga(int mangaId)
        +calcularTotal() double
    }

    class ItemCarrito {
        +int id
        +string title
        +double price
        +int quantity
    }

    class Orden {
        +int id
        +string customerName
        +string customerEmail
        +string customerAddress
        +double total
        +string status
        +string paymentMethod
        +string createdAt
        +List~DetalleOrden~ items
        +registrar() bool
    }

    class DetalleOrden {
        +int id
        +int orderId
        +int mangaId
        +string title
        +double price
        +int quantity
    }

    Carrito "1" *-- "0..*" ItemCarrito : Contiene
    ItemCarrito "0..*" --> "1" Manga : Referencia
    Orden "1" *-- "1..*" DetalleOrden : Se descompone en
    DetalleOrden "0..*" --> "1" Manga : Relacionado con
```

---

### E. Diagrama Entidad-Relación (ERD)
Detalla el modelo de datos relacional físico implementado en SQLite.

```mermaid
erDiagram
    mangas {
        integer id PK "AUTOINCREMENT"
        text title "NOT NULL"
        text author "NOT NULL"
        text description "NOT NULL"
        real price "NOT NULL"
        text category "NOT NULL"
        integer stock "NOT NULL"
        text cover_color "NOT NULL"
    }

    orders {
        integer id PK "AUTOINCREMENT"
        text customer_name "NOT NULL"
        text customer_email "NOT NULL"
        text customer_address "NOT NULL"
        real total "NOT NULL"
        text status "DEFAULT 'Pendiente'"
        text payment_method "NOT NULL"
        text created_at "NOT NULL"
    }

    order_items {
        integer id PK "AUTOINCREMENT"
        integer order_id FK "REFERENCES orders(id) ON DELETE CASCADE"
        integer manga_id FK "REFERENCES mangas(id)"
        text title "NOT NULL"
        real price "NOT NULL"
        integer quantity "NOT NULL"
    }

    orders ||--o{ order_items : "contiene"
    mangas ||--o{ order_items : "se incluye en"
```

---

## 4. REGLAS DEL NEGOCIO IMPLEMENTADAS EN CÓDIGO
- **RN-01 (Stock Máximo)**: Controlado en el backend dentro de la transacción de checkout. Si el cliente intenta simular una compra de más mangas de los disponibles, la base de datos revierte los cambios (`ROLLBACK`) y emite una alerta.
- **RN-02 (Valores Positivos)**: El formulario administrativo de registro de mangas restringe que el precio sea estrictamente mayor que cero y el stock inicial sea no negativo.
- **RN-03 (Registro Obligatorio)**: El checkout rechaza la petición si el nombre, dirección de envío o correo del cliente están ausentes o son inválidos.
- **RN-04 (Simulación Izipay)**: La simulación encripta los datos y valida que el número de tarjeta cumpla con una longitud válida (entre 13 y 19 dígitos) y un formato CVV correcto (3 o 4 dígitos).
- **RN-05 (Autocompletado Geográfico)**: La dirección de envío seleccionada mediante el mapa interactivo se registrará incluyendo los metadatos de coordenadas espaciales (Latitud y Longitud) de forma que el transportista localice el punto exacto de la entrega.


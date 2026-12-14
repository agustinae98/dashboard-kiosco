# 📊 Dashboard de ventas · Kiosco

Dashboard interactivo con las ventas, ganancias y horarios de un kiosco, analizados con **Python** y **SQL**.

**👉 [Ver el dashboard](https://agustinae98.github.io/dashboard-kiosco/)**

![Captura del dashboard](docs/captura.png)

## De qué se trata

Es la continuación de mi app [Control de stock · Kiosco](https://github.com/agustinae98/stock-kiosco): la app registra cada venta, y este proyecto toma esos datos y los convierte en información útil para el negocio.

- **Números principales:** ventas, ganancia bruta, cantidad de tickets, ticket promedio y margen, comparados con el período anterior.
- **Conclusiones automáticas:** frases que resumen lo más importante del período.
- **Ventas y ganancia en el tiempo:** por día, semana o mes, según el período.
- **¿Cuándo hay más movimiento?:** mapa de calor por día de la semana y hora.
- **Medios de pago, productos que más facturan y ventas por categoría.**
- Filtro por período (30 días, 90 días, último año), modo oscuro y claro, y cada gráfico tiene su tabla para quien no puede ver los colores.

> Los datos publicados son **de ejemplo**: simulan un año de ventas de un kiosco (con verano, fines de semana, inflación y cada vez más pagos digitales) y no corresponden a un negocio real.

## Tecnologías

- **Python** y **pandas** para procesar los datos
- **SQLite** y **SQL** para guardarlos y consultarlos (las consultas están en [`sql/`](sql))
- **Plotly.js**, HTML, CSS y JavaScript para el dashboard
- **GitHub Pages** para publicarlo

## Cómo está armado

```
dashboard-kiosco/
├── scripts/
│   ├── generar_datos.py     # crea un año de ventas de ejemplo en datos/kiosco.db
│   ├── analizar.py          # corre las consultas SQL y genera docs/data.js
│   └── importar_copia.py    # convierte una copia de seguridad real de la app
├── sql/                     # una consulta por pregunta del negocio
├── datos/                   # base de datos SQLite (no se sube)
└── docs/                    # el dashboard que se publica en GitHub Pages
```

El flujo es: **datos → SQLite → consultas SQL → pandas → `data.js` → página con gráficos**.

## Cómo correrlo

Necesitás Python 3.10 o más nuevo.

```bash
pip install -r requirements.txt
python scripts/generar_datos.py    # crea los datos de ejemplo
python scripts/analizar.py         # calcula todo y actualiza docs/data.js
```

Después abrí `docs/index.html` con doble clic.

### Con los datos reales del kiosco (solo en tu compu)

1. En la app de stock, pestaña **Copias** → **Descargar copia**.
2. `python scripts/importar_copia.py ruta/a/kiosco-copia-AAAA-MM-DD.json`
3. `python scripts/analizar.py --real`
4. Abrí `privado/index.html`.

La carpeta `privado/` y la base real están en `.gitignore`, así que **nunca se suben a GitHub**.

## Qué aprendí

- Diseñar una base de datos con tablas relacionadas (productos, ventas e ítems de cada venta).
- Escribir consultas SQL con `JOIN`, `GROUP BY` y funciones de fecha para responder preguntas del negocio.
- Usar pandas para agrupar por semana o mes y armar tablas cruzadas.
- Elegir el gráfico adecuado para cada pregunta y hacerlo accesible.
- Separar los datos públicos de los privados.

---
Hecho por **Agustina Acevedo** · [Portfolio](https://agustinae98.github.io/portfolio-agustina-acevedo/) · [GitHub](https://github.com/agustinae98)

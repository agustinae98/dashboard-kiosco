"""
Convierte una COPIA DE SEGURIDAD de la app Control de stock (el archivo kiosco-copia-AAAA-MM-DD.json
que se descarga en la pestaña "Copias") a la misma base de datos que usa el dashboard.

Los datos reales van a datos/kiosco-real.db, que NO se sube a GitHub (está en .gitignore).

Uso:  python scripts/importar_copia.py ruta/a/kiosco-copia-2026-12-13.json
Después: python scripts/analizar.py --real   y abrir privado/index.html
"""
import json
import sqlite3
import sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from generar_datos import crear_tablas

RAIZ = Path(__file__).resolve().parent.parent
DB = RAIZ / "datos" / "kiosco-real.db"
ZONA = ZoneInfo("America/Argentina/Salta")


def main():
    if len(sys.argv) != 2:
        print(__doc__)
        sys.exit(1)
    copia = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))

    # Los productos de la app tienen ids de texto: les damos un número a cada uno
    ids = {}
    productos = []
    for p in copia.get("productos", []):
        ids[p["id"]] = len(ids) + 1
        productos.append((ids[p["id"]], p.get("nombre", "Sin nombre"), p.get("categoria") or "Sin categoría", p.get("unidad", "u")))

    ventas, items = [], []
    for n, v in enumerate(sorted(copia.get("ventas", []), key=lambda v: v["fecha"]), start=1):
        fecha = datetime.fromtimestamp(v["fecha"] / 1000, ZONA).strftime("%Y-%m-%d %H:%M")
        ventas.append((n, fecha, v.get("medio") or "Efectivo", float(v.get("total", 0))))
        for i in v.get("items", []):
            if i["id"] not in ids:  # producto que después se borró: lo recreamos con lo que guarda la venta
                ids[i["id"]] = len(ids) + 1
                productos.append((ids[i["id"]], i.get("nombre", "Producto borrado"), "Sin categoría", i.get("unidad", "u")))
            cantidad = float(i.get("cantidad", 0))
            items.append((n, ids[i["id"]], cantidad, float(i.get("precio", 0)), float(i.get("costo") or 0),
                          float(i.get("subtotal", 0))))

    DB.parent.mkdir(exist_ok=True)
    con = sqlite3.connect(DB)
    crear_tablas(con)
    con.executemany("INSERT INTO productos VALUES (?, ?, ?, ?)", productos)
    con.executemany("INSERT INTO ventas VALUES (?, ?, ?, ?)", ventas)
    con.executemany("INSERT INTO venta_items VALUES (?, ?, ?, ?, ?, ?)", items)
    con.commit()
    con.close()
    print(f"Listo: {len(productos)} productos y {len(ventas)} ventas -> {DB}")
    sin_costo = sum(1 for it in items if it[4] == 0)
    if sin_costo:
        print(f"Ojo: {sin_costo} ítems no tienen costo cargado, así que su ganancia se cuenta como el total vendido.")


if __name__ == "__main__":
    main()

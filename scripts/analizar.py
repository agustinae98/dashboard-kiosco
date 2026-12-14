"""
Analiza las ventas de datos/kiosco.db con las consultas SQL de la carpeta sql/
y guarda los resultados en docs/data.json y docs/data.js, que es lo que muestra el dashboard.

Calcula todo para tres períodos: últimos 30 días, últimos 90 días y último año.

Uso:  python scripts/analizar.py           (datos de ejemplo -> docs/, lo que se publica)
      python scripts/analizar.py --real    (copia real importada -> privado/, NO se publica)
"""
import json
import shutil
import sys
import sqlite3
from datetime import date, datetime, timedelta
from pathlib import Path

import pandas as pd

RAIZ = Path(__file__).resolve().parent.parent
REAL = "--real" in sys.argv
DB = RAIZ / "datos" / ("kiosco-real.db" if REAL else "kiosco.db")
SQL = RAIZ / "sql"
CARPETA = RAIZ / ("privado" if REAL else "docs")
SALIDA = CARPETA / "data.json"
SALIDA_JS = CARPETA / "data.js"

PERIODOS = {"30": "Últimos 30 días", "90": "Últimos 90 días", "365": "Último año"}
DIAS_SEMANA = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]
MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]


def consulta(con, archivo, desde, hasta):
    """Corre un archivo .sql con las fechas del período y devuelve una tabla de pandas."""
    texto = (SQL / archivo).read_text(encoding="utf-8")
    return pd.read_sql_query(texto, con, params={"desde": desde.isoformat(), "hasta": hasta.isoformat()})


def kpis(con, desde, hasta):
    fila = consulta(con, "kpis.sql", desde, hasta).iloc[0]
    ventas, tickets, ganancia = float(fila.ventas), int(fila.tickets), float(fila.ganancia)
    return {
        "ventas": round(ventas),
        "ganancia": round(ganancia),
        "tickets": tickets,
        "ticket_promedio": round(ventas / tickets) if tickets else 0,
        "margen": round(100 * ganancia / ventas, 1) if ventas else 0,
    }


def evolucion(con, desde, hasta, dias):
    """Ventas y ganancia POR DÍA. En 90 días se promedian por semana y en el año por mes,
    así las semanas o meses incompletos (los de las puntas) se comparan de forma justa."""
    df = consulta(con, "ventas_por_dia.sql", desde, hasta)
    df["dia"] = pd.to_datetime(df["dia"])
    if dias <= 30:
        df["grupo"], nombre = df["dia"], "día"
        etiqueta = lambda d: f"{d.day} {MESES[d.month - 1]}"
    elif dias <= 90:
        df["grupo"] = df["dia"] - pd.to_timedelta(df["dia"].dt.weekday, unit="D")  # lunes de cada semana
        nombre = "semana"
        etiqueta = lambda d: f"{d.day} {MESES[d.month - 1]}"  # lunes de la semana
    else:
        df["grupo"] = df["dia"].dt.to_period("M").dt.to_timestamp()
        nombre = "mes"
        etiqueta = lambda d: f"{MESES[d.month - 1]} {str(d.year)[2:]}"
    grupo = df.groupby("grupo").agg(ventas=("ventas", "mean"), ganancia=("ganancia", "mean"), dias=("dia", "count"))
    return {
        "granularidad": nombre,
        "puntos": [
            {"x": etiqueta(g), "ventas": round(r.ventas), "ganancia": round(r.ganancia), "dias": int(r.dias)}
            for g, r in grupo.iterrows()
        ],
    }


def horarios(con, desde, hasta):
    """Tickets promedio por día de la semana y hora (promedio = total / cuántas veces hubo ese día)."""
    df = consulta(con, "horarios.sql", desde, hasta)
    if df.empty:
        return {"dias": DIAS_SEMANA, "horas": [], "valores": [[] for _ in DIAS_SEMANA]}
    fechas = pd.date_range(desde, hasta - timedelta(days=1))
    veces = fechas.weekday.value_counts()  # cuántos lunes, martes... hay en el período
    # SQLite: 0 = domingo; pandas: 0 = lunes
    df["dia"] = (df["dia_semana"] + 6) % 7
    df["promedio"] = df["tickets"] / df["dia"].map(veces)
    horas = list(range(int(df["hora"].min()), int(df["hora"].max()) + 1))
    tabla = df.pivot_table(index="dia", columns="hora", values="promedio", fill_value=0).reindex(
        index=range(7), columns=horas, fill_value=0)
    return {
        "dias": DIAS_SEMANA,
        "horas": [f"{h}h" for h in horas],
        "valores": [[round(v, 1) for v in fila] for fila in tabla.values.tolist()],
    }


def top_productos(con, desde, hasta):
    df = consulta(con, "top_productos.sql", desde, hasta)
    return [
        {"nombre": r.nombre, "categoria": r.categoria,
         "cantidad": round(r.cantidad, 1) if r.unidad == "kg" else int(r.cantidad),
         "unidad": r.unidad, "facturacion": round(r.facturacion), "ganancia": round(r.ganancia)}
        for r in df.itertuples()
    ]


def categorias(con, desde, hasta):
    df = consulta(con, "categorias.sql", desde, hasta)
    total = df["facturacion"].sum()
    return [
        {"categoria": r.categoria, "facturacion": round(r.facturacion), "ganancia": round(r.ganancia),
         "pct": round(100 * r.facturacion / total, 1)}
        for r in df.itertuples()
    ]


def medios(con, desde, hasta):
    df = consulta(con, "medios_pago.sql", desde, hasta)
    total = df["tickets"].sum()
    return [
        {"medio": r.medio, "tickets": int(r.tickets), "monto": round(r.monto), "pct": round(100 * r.tickets / total, 1)}
        for r in df.itertuples()
    ]


def pesos(n):
    return "$" + f"{n:,.0f}".replace(",", ".")


def conclusiones(p, previo, digital, ticket_mes):
    """Frases cortas con lo más importante del período, armadas a partir de los números."""
    frases = []
    if previo and previo["ventas"]:
        cambio = 100 * (p["kpis"]["ventas"] / previo["ventas"] - 1)
        frases.append(f"Las ventas {'subieron' if cambio >= 0 else 'bajaron'} un {abs(cambio):.0f} % "
                      "frente al período anterior.")
    valores = p["horarios"]["valores"]
    if not p["top"] or not valores[0]:
        return frases or ["No hay ventas en este período."]
    d, h = max(((d, h) for d in range(7) for h in range(len(valores[0]))), key=lambda t: valores[t[0]][t[1]])
    frases.append(f"El momento de más movimiento es el {['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'][d]} "
                  f"a las {p['horarios']['horas'][h].rstrip('h')} h, con unos {valores[d][h]:.0f} tickets por hora.")
    top = p["top"][0]
    frases.append(f"El producto que más factura es {top['nombre']} ({pesos(top['facturacion'])}).")
    cat = max(p["categorias"], key=lambda r: r["ganancia"] / r["facturacion"] if r["facturacion"] else 0)
    frases.append(f"La categoría que deja más margen es {cat['categoria']}: "
                  f"{100 * cat['ganancia'] / cat['facturacion']:.0f} de cada 100 pesos vendidos son ganancia.")
    if ticket_mes and len(ticket_mes) >= 2:
        a, b = ticket_mes[0], ticket_mes[-1]
        frases.append(f"El ticket promedio pasó de {pesos(a)} a {pesos(b)} en el año (+{100 * (b / a - 1):.0f} %), "
                      "sobre todo por la suba de precios.")
    if digital and len(digital) >= 2:
        frases.append(f"Los pagos digitales pasaron del {digital[0]['pct']:.0f} % al {digital[-1]['pct']:.0f} % "
                      "de los tickets en el último año.")
    return frases


def main():
    con = sqlite3.connect(DB)
    ultima = pd.read_sql_query("SELECT MAX(fecha) AS f FROM ventas", con).iloc[0].f
    hasta = datetime.strptime(ultima[:10], "%Y-%m-%d").date() + timedelta(days=1)  # exclusivo
    digital_df = consulta(con, "medios_pago_por_mes.sql", hasta - timedelta(days=365), hasta)
    digital = [{"mes": m, "pct": p} for m, p in zip(digital_df["mes"], digital_df["pct_digital"])]
    # Ticket promedio del primer y del último mes completo del año, para ver la suba de precios
    tm = pd.read_sql_query("SELECT strftime('%Y-%m', fecha) AS mes, AVG(total) AS t FROM ventas "
                           "WHERE fecha >= :desde AND fecha < :hasta GROUP BY mes ORDER BY mes", con,
                           params={"desde": (hasta - timedelta(days=365)).isoformat(), "hasta": hasta.isoformat()})
    ticket_mes = tm["t"].tolist()[1:-1]  # sin los meses incompletos de las puntas

    datos = {"ejemplo": not REAL, "generado": date.today().isoformat(), "hasta": (hasta - timedelta(days=1)).isoformat(),
             "periodos": {}}
    for clave, nombre in PERIODOS.items():
        dias = int(clave)
        desde = hasta - timedelta(days=dias)
        previo_desde = desde - timedelta(days=dias)
        hay_previo = pd.read_sql_query("SELECT MIN(fecha) AS f FROM ventas", con).iloc[0].f <= previo_desde.isoformat()
        p = {
            "nombre": nombre,
            "desde": desde.isoformat(),
            "kpis": kpis(con, desde, hasta),
            "evolucion": evolucion(con, desde, hasta, dias),
            "horarios": horarios(con, desde, hasta),
            "top": top_productos(con, desde, hasta),
            "categorias": categorias(con, desde, hasta),
            "medios": medios(con, desde, hasta),
        }
        previo = kpis(con, previo_desde, desde) if hay_previo else None
        p["previo"] = previo
        p["conclusiones"] = conclusiones(p, previo, digital if dias == 365 else None,
                                         ticket_mes if dias == 365 else None)
        datos["periodos"][clave] = p
    con.close()

    if REAL:  # la carpeta privado/ lleva su propia copia de la página
        shutil.copytree(RAIZ / "docs", CARPETA, dirs_exist_ok=True,
                        ignore=shutil.ignore_patterns("data.js", "data.json"))
    SALIDA.parent.mkdir(exist_ok=True)
    texto = json.dumps(datos, ensure_ascii=False, indent=1)
    SALIDA.write_text(texto, encoding="utf-8")
    # Copia en JavaScript: así la página también se abre con doble clic, sin servidor
    SALIDA_JS.write_text("window.DATOS_KIOSCO = " + texto + ";\n", encoding="utf-8")
    print(f"Listo: {SALIDA} y {SALIDA_JS}")


if __name__ == "__main__":
    main()

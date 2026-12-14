-- Ventas y ganancia de cada día del período (después se agrupan por semana o por mes en Python).
SELECT
    date(v.fecha)                                   AS dia,
    SUM(i.subtotal)                                 AS ventas,
    SUM(i.subtotal - i.cantidad * i.costo_unit)     AS ganancia
FROM ventas v
JOIN venta_items i ON i.venta_id = v.id
WHERE v.fecha >= :desde AND v.fecha < :hasta
GROUP BY dia
ORDER BY dia;

-- Los 10 productos que más facturaron en el período, con su ganancia y las unidades vendidas.
SELECT
    p.nombre,
    p.categoria,
    p.unidad,
    SUM(i.cantidad)                                AS cantidad,
    SUM(i.subtotal)                                AS facturacion,
    SUM(i.subtotal - i.cantidad * i.costo_unit)    AS ganancia
FROM venta_items i
JOIN ventas v    ON v.id = i.venta_id
JOIN productos p ON p.id = i.producto_id
WHERE v.fecha >= :desde AND v.fecha < :hasta
GROUP BY p.id
ORDER BY facturacion DESC
LIMIT 10;

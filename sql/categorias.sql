-- Facturación y ganancia por categoría de producto.
SELECT
    p.categoria,
    SUM(i.subtotal)                                AS facturacion,
    SUM(i.subtotal - i.cantidad * i.costo_unit)    AS ganancia
FROM venta_items i
JOIN ventas v    ON v.id = i.venta_id
JOIN productos p ON p.id = i.producto_id
WHERE v.fecha >= :desde AND v.fecha < :hasta
GROUP BY p.categoria
ORDER BY facturacion DESC;

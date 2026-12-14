-- Números principales del período: ventas, tickets, ticket promedio y ganancia bruta.
-- La ganancia es lo que se cobró menos lo que costó la mercadería vendida.
SELECT
    (SELECT COALESCE(SUM(total), 0) FROM ventas WHERE fecha >= :desde AND fecha < :hasta) AS ventas,
    (SELECT COUNT(*)                FROM ventas WHERE fecha >= :desde AND fecha < :hasta) AS tickets,
    (SELECT COALESCE(SUM(i.subtotal - i.cantidad * i.costo_unit), 0)
       FROM venta_items i JOIN ventas v ON v.id = i.venta_id
      WHERE v.fecha >= :desde AND v.fecha < :hasta)                                      AS ganancia;

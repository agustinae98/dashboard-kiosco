-- Cuántos tickets y cuánta plata entró por cada medio de pago.
SELECT
    medio,
    COUNT(*)    AS tickets,
    SUM(total)  AS monto
FROM ventas
WHERE fecha >= :desde AND fecha < :hasta
GROUP BY medio
ORDER BY monto DESC;

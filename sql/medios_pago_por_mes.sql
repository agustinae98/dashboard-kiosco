-- Porcentaje de tickets pagados con medios digitales (todo lo que no es efectivo), mes a mes.
SELECT
    strftime('%Y-%m', fecha)                                              AS mes,
    ROUND(100.0 * SUM(CASE WHEN medio <> 'Efectivo' THEN 1 ELSE 0 END) / COUNT(*), 1) AS pct_digital
FROM ventas
WHERE fecha >= :desde AND fecha < :hasta
GROUP BY mes
ORDER BY mes;

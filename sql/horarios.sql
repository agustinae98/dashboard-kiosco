-- Cantidad de tickets según el día de la semana y la hora.
-- strftime('%w') da 0 = domingo ... 6 = sábado.
SELECT
    CAST(strftime('%w', fecha) AS INTEGER) AS dia_semana,
    CAST(strftime('%H', fecha) AS INTEGER) AS hora,
    COUNT(*)                               AS tickets
FROM ventas
WHERE fecha >= :desde AND fecha < :hasta
GROUP BY dia_semana, hora;

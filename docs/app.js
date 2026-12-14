/* Dashboard del kiosco: lee los datos que genera scripts/analizar.py (data.js) y dibuja todo con Plotly. */
(function () {
    'use strict';
    var DATOS = window.DATOS_KIOSCO;
    if (DATOS.ejemplo === false) {  // copia real, solo en la compu: se avisa en la página
        var aviso = document.querySelector('.aviso');
        aviso.textContent = 'Datos reales · privado';
        document.querySelector('.pie .chico').textContent = 'Datos reales del kiosco. Esta copia es privada: no la subas a internet.';
    }
    var periodoActual = '30';
    try { periodoActual = localStorage.getItem('dashboard-periodo') || '30'; } catch (e) {}
    if (!DATOS.periodos[periodoActual]) periodoActual = '30';

    var plata = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });
    var numero = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 });
    var MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

    function fechaLinda(iso) {
        var p = iso.split('-');
        return Number(p[2]) + ' ' + MESES[Number(p[1]) - 1] + ' ' + p[0];
    }
    function color(nombre) {
        return getComputedStyle(document.documentElement).getPropertyValue(nombre).trim();
    }

    /* ---------- Base común de todos los gráficos ---------- */
    function base(extra) {
        var b = {
            paper_bgcolor: 'rgba(0,0,0,0)',
            plot_bgcolor: 'rgba(0,0,0,0)',
            font: { family: 'Montserrat, system-ui, sans-serif', size: 12, color: color('--texto-2') },
            separators: ',.',
            margin: { l: 10, r: 16, t: 10, b: 36 },
            hoverlabel: {
                bgcolor: color('--tarjeta'),
                bordercolor: color('--eje'),
                font: { family: 'Montserrat, system-ui, sans-serif', size: 13, color: color('--texto') }
            },
            xaxis: { gridcolor: color('--grilla'), linecolor: color('--eje'), zeroline: false, automargin: true, fixedrange: true },
            yaxis: { gridcolor: color('--grilla'), linecolor: color('--eje'), zeroline: false, automargin: true, fixedrange: true }
        };
        for (var k in extra) {
            if (typeof extra[k] === 'object' && !Array.isArray(extra[k]) && b[k]) Object.assign(b[k], extra[k]);
            else b[k] = extra[k];
        }
        return b;
    }
    var CONFIG = { displayModeBar: false, responsive: true };

    /* ---------- Tablas (versión accesible de cada gráfico) ---------- */
    function tabla(id, columnas, filas) {
        var t = document.createElement('table');
        var cab = t.createTHead().insertRow();
        columnas.forEach(function (c) {
            var th = document.createElement('th');
            th.textContent = c.titulo;
            if (c.num) th.className = 'num';
            cab.appendChild(th);
        });
        var cuerpo = t.createTBody();
        filas.forEach(function (f) {
            var tr = cuerpo.insertRow();
            columnas.forEach(function (c) {
                var td = tr.insertCell();
                td.textContent = c.valor(f);
                if (c.num) td.className = 'num';
            });
        });
        var cont = document.getElementById(id);
        cont.textContent = '';
        cont.appendChild(t);
    }

    /* ---------- Números principales ---------- */
    function kpis(p) {
        var k = p.kpis, prev = p.previo;
        var lista = [
            { titulo: 'Ventas', valor: plata.format(k.ventas), clave: 'ventas' },
            { titulo: 'Ganancia bruta', valor: plata.format(k.ganancia), clave: 'ganancia' },
            { titulo: 'Tickets', valor: numero.format(k.tickets), clave: 'tickets' },
            { titulo: 'Ticket promedio', valor: plata.format(k.ticket_promedio), clave: 'ticket_promedio' },
            { titulo: 'Margen', valor: numero.format(k.margen) + ' %', clave: 'margen', puntos: true }
        ];
        var cont = document.getElementById('kpis');
        cont.textContent = '';
        lista.forEach(function (item) {
            var div = document.createElement('div');
            div.className = 'kpi';
            var t = document.createElement('div'); t.className = 'titulo'; t.textContent = item.titulo;
            var v = document.createElement('div'); v.className = 'valor'; v.textContent = item.valor;
            var c = document.createElement('div'); c.className = 'cambio';
            if (prev && prev[item.clave]) {
                var dif = item.puntos ? k[item.clave] - prev[item.clave] : 100 * (k[item.clave] / prev[item.clave] - 1);
                var sube = dif >= 0;
                c.classList.add(Math.abs(dif) < 0.05 ? 'neutro' : (sube ? 'sube' : 'baja'));
                c.textContent = (sube ? '▲ +' : '▼ −') + numero.format(Math.abs(dif)) + (item.puntos ? ' pts' : ' %') + ' vs. período anterior';
            } else {
                c.classList.add('neutro');
                c.textContent = 'Sin período anterior para comparar';
            }
            div.append(t, v, c);
            cont.appendChild(div);
        });
    }

    /* ---------- Ventas y ganancia en el tiempo (línea, un solo eje en pesos) ---------- */
    function evolucion(p) {
        var ev = p.evolucion, pts = ev.puntos;
        var x = pts.map(function (d) { return d.x; });
        var porDia = ev.granularidad !== 'día';
        document.getElementById('tituloEvolucion').textContent = 'Ventas y ganancia por día';
        document.getElementById('notaEvolucion').textContent = porDia
            ? 'Promedio diario de cada ' + ev.granularidad + ' (así las ' + (ev.granularidad === 'mes' ? 'puntas incompletas' : 'semanas incompletas') + ' se comparan bien).'
            : 'Total vendido y ganado cada día.';
        var s1 = color('--serie-1'), s2 = color('--serie-2');
        var serie = function (nombre, clave, c) {
            return {
                type: 'scatter', mode: 'lines', name: nombre, x: x,
                y: pts.map(function (d) { return d[clave]; }),
                line: { color: c, width: 2, shape: 'spline', smoothing: 0.4 },
                hovertemplate: '%{y:$,.0f}<extra>' + nombre + '</extra>'
            };
        };
        var ultimo = pts[pts.length - 1];
        var angosto = document.getElementById('gEvolucion').clientWidth < 500;
        var etiqueta = function (texto, y, c) {
            return { x: ultimo.x, y: y, text: texto, showarrow: false, xanchor: 'left', xshift: 6,
                     font: { color: color('--texto'), size: angosto ? 11 : 12 }, bgcolor: 'rgba(0,0,0,0)',
                     bordercolor: c, borderwidth: 0 };
        };
        Plotly.react('gEvolucion', [serie('Ventas', 'ventas', s1), serie('Ganancia', 'ganancia', s2)], base({
            hovermode: 'x unified',
            showlegend: true,
            legend: { orientation: 'h', x: 0, y: 1.12, font: { color: color('--texto') } },
            margin: { l: 10, r: angosto ? 62 : 80, t: 30, b: 40 },
            xaxis: { showspikes: true, spikemode: 'across', spikethickness: 1, spikecolor: color('--eje'), spikedash: 'solid',
                     tickangle: 0, nticks: angosto ? 4 : 8, showgrid: false },
            yaxis: { tickprefix: '$', tickformat: '~s', rangemode: 'tozero' },
            annotations: [etiqueta('Ventas', ultimo.ventas, s1), etiqueta('Ganancia', ultimo.ganancia, s2)]
        }), CONFIG);
        tabla('tEvolucion', [
            { titulo: ev.granularidad === 'semana' ? 'Semana del' : ev.granularidad.charAt(0).toUpperCase() + ev.granularidad.slice(1),
              valor: function (d) { return d.x; } },
            { titulo: porDia ? 'Ventas por día' : 'Ventas', num: true, valor: function (d) { return plata.format(d.ventas); } },
            { titulo: porDia ? 'Ganancia por día' : 'Ganancia', num: true, valor: function (d) { return plata.format(d.ganancia); } }
        ].concat(porDia ? [{ titulo: 'Días con datos', num: true, valor: function (d) { return d.dias; } }] : []), pts);
    }

    /* ---------- Mapa de calor: día de la semana x hora ---------- */
    function horarios(p) {
        var h = p.horarios;
        var oscuro = !document.documentElement.classList.contains('modo-claro');
        // Escala de un solo color: poco movimiento = cerca del fondo, mucho = cian intenso
        var escala = oscuro ? [[0, '#121a2a'], [1, '#00d8ec']] : [[0, '#eef8fb'], [1, '#00637d']];
        Plotly.react('gHorarios', [{
            type: 'heatmap', x: h.horas, y: h.dias, z: h.valores, colorscale: escala, xgap: 2, ygap: 2,
            hovertemplate: '<b>%{z:.1f} tickets</b><br>%{y} a las %{x}<extra></extra>',
            colorbar: { thickness: 10, outlinewidth: 0, tickfont: { color: color('--texto-2') },
                        title: { text: 'tickets', side: 'right', font: { color: color('--texto-2'), size: 11 } } }
        }], base({
            margin: { l: 10, r: 10, t: 6, b: 36 },
            xaxis: { showgrid: false, tickangle: 0, nticks: 9 },
            yaxis: { showgrid: false, autorange: 'reversed' }
        }), CONFIG);
        var filas = h.dias.map(function (d, i) { return { dia: d, valores: h.valores[i] }; });
        tabla('tHorarios', [{ titulo: 'Día', valor: function (f) { return f.dia; } }].concat(h.horas.map(function (hora, j) {
            return { titulo: hora, num: true, valor: function (f) { return numero.format(f.valores[j]); } };
        })), filas);
    }

    /* ---------- Barras horizontales (un solo color por gráfico) ---------- */
    function barras(id, filas, etiqueta, valor, opciones) {
        var c = color('--serie-1');
        var orden = filas.slice().reverse();  // la más grande arriba
        Plotly.react(id, [{
            type: 'bar', orientation: 'h',
            y: orden.map(etiqueta), x: orden.map(valor),
            marker: { color: c, cornerradius: 4 },
            text: opciones.texto ? orden.map(opciones.texto) : undefined,
            textposition: 'outside', cliponaxis: false,
            textfont: { color: color('--texto'), size: 12 },
            customdata: orden.map(opciones.extra || function () { return ''; }),
            hovertemplate: opciones.hover
        }], base({
            bargap: 0.35,
            margin: { l: 10, r: opciones.texto ? 56 : 16, t: 6, b: 30 },
            xaxis: opciones.eje || {},
            yaxis: { showgrid: false, ticks: '', ticklabelstandoff: 6, tickfont: { color: color('--texto') } }
        }), CONFIG);
    }

    function medios(p) {
        barras('gMedios', p.medios, function (m) { return m.medio; }, function (m) { return m.pct; }, {
            texto: function (m) { return numero.format(m.pct) + ' %'; },
            extra: function (m) { return [numero.format(m.tickets), plata.format(m.monto)]; },
            hover: '<b>%{x:.1f} % de los tickets</b><br>%{y}: %{customdata[0]} tickets · %{customdata[1]}<extra></extra>',
            eje: { ticksuffix: ' %', rangemode: 'tozero' }
        });
        tabla('tMedios', [
            { titulo: 'Medio', valor: function (m) { return m.medio; } },
            { titulo: 'Tickets', num: true, valor: function (m) { return numero.format(m.tickets); } },
            { titulo: '% de tickets', num: true, valor: function (m) { return numero.format(m.pct) + ' %'; } },
            { titulo: 'Monto', num: true, valor: function (m) { return plata.format(m.monto); } }
        ], p.medios);
    }

    function cantidad(r) { return numero.format(r.cantidad) + (r.unidad === 'kg' ? ' kg' : ' u.'); }

    function top(p) {
        barras('gTop', p.top, function (r) { return r.nombre; }, function (r) { return r.facturacion; }, {
            extra: function (r) { return [plata.format(r.ganancia), cantidad(r), r.categoria]; },
            hover: '<b>%{x:$,.0f}</b> facturados<br>%{y} (%{customdata[2]})<br>Ganancia: %{customdata[0]} · %{customdata[1]}<extra></extra>',
            eje: { tickprefix: '$', tickformat: '~s' }
        });
        tabla('tTop', [
            { titulo: 'Producto', valor: function (r) { return r.nombre; } },
            { titulo: 'Categoría', valor: function (r) { return r.categoria; } },
            { titulo: 'Vendido', num: true, valor: cantidad },
            { titulo: 'Facturación', num: true, valor: function (r) { return plata.format(r.facturacion); } },
            { titulo: 'Ganancia', num: true, valor: function (r) { return plata.format(r.ganancia); } }
        ], p.top);
    }

    function categorias(p) {
        barras('gCategorias', p.categorias, function (r) { return r.categoria; }, function (r) { return r.facturacion; }, {
            texto: function (r) { return numero.format(r.pct) + ' %'; },
            extra: function (r) { return [plata.format(r.ganancia), numero.format(r.pct)]; },
            hover: '<b>%{x:$,.0f}</b> (%{customdata[1]} % del total)<br>%{y} · Ganancia: %{customdata[0]}<extra></extra>',
            eje: { tickprefix: '$', tickformat: '~s' }
        });
        tabla('tCategorias', [
            { titulo: 'Categoría', valor: function (r) { return r.categoria; } },
            { titulo: 'Facturación', num: true, valor: function (r) { return plata.format(r.facturacion); } },
            { titulo: '% del total', num: true, valor: function (r) { return numero.format(r.pct) + ' %'; } },
            { titulo: 'Ganancia', num: true, valor: function (r) { return plata.format(r.ganancia); } }
        ], p.categorias);
    }

    function conclusiones(p) {
        var ul = document.getElementById('conclusiones');
        ul.textContent = '';
        p.conclusiones.forEach(function (texto) {
            var li = document.createElement('li');
            li.textContent = texto;
            ul.appendChild(li);
        });
    }

    /* ---------- Dibujar todo para el período elegido ---------- */
    function dibujar() {
        var p = DATOS.periodos[periodoActual];
        document.querySelectorAll('.periodo').forEach(function (b) {
            b.setAttribute('aria-pressed', b.dataset.periodo === periodoActual ? 'true' : 'false');
        });
        document.getElementById('rango').textContent = 'Del ' + fechaLinda(p.desde) + ' al ' + fechaLinda(DATOS.hasta);
        kpis(p);
        conclusiones(p);
        evolucion(p);
        horarios(p);
        medios(p);
        top(p);
        categorias(p);
    }

    document.querySelectorAll('.periodo').forEach(function (b) {
        b.addEventListener('click', function () {
            periodoActual = b.dataset.periodo;
            try { localStorage.setItem('dashboard-periodo', periodoActual); } catch (e) {}
            // Mientras se redibuja, lo anterior queda tenue (sin saltos)
            document.body.classList.add('cargando');
            requestAnimationFrame(function () { dibujar(); document.body.classList.remove('cargando'); });
        });
    });

    /* ---------- Modo oscuro / claro (compartido con el portfolio) ---------- */
    var boton = document.getElementById('cambiarTema');
    function etiquetaBoton() {
        var texto = document.documentElement.classList.contains('modo-claro') ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro';
        boton.setAttribute('aria-label', texto);
        boton.title = texto;
    }
    etiquetaBoton();
    boton.addEventListener('click', function () {
        var claro = document.documentElement.classList.toggle('modo-claro');
        try { localStorage.setItem('tema', claro ? 'claro' : 'oscuro'); } catch (e) {}
        etiquetaBoton();
        dibujar();  // los gráficos toman los colores del modo nuevo
    });

    dibujar();
})();

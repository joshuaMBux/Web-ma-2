// Inicializar mapa centrado en Bolivia
const initialView = { lat: -16.5, lng: -64.7, zoom: 5 };
var map = L.map('map').setView([initialView.lat, initialView.lng], initialView.zoom);

// Definición de mapas base
const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors'
});

const satellite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    attribution: 'Tiles © Esri & — Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
});

const tonerLite = L.tileLayer('https://stamen-tiles-{s}.a.ssl.fastly.net/toner-lite/{z}/{x}/{y}{r}.png', {
    attribution: 'Map tiles by <a href="http://stamen.com">Stamen Design</a>, <a href="http://creativecommons.org/licenses/by/3.0">CC BY 3.0</a> &mdash; Map data &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
});

// Establecer el mapa base por defecto
satellite.addTo(map);

const baseMaps = {
    "OSM": osm,
    "Satélite": satellite,
    "Toner Lite": tonerLite
};

let geojsonLayer;
let chart;
let currentChartType = 'bar'; // 'bar' o 'pie'
let lastChartData = {}; // Almacena los últimos datos del gráfico

// Nombres de los operadores y sus colores con tema tecnológico
const operadores = {
    'entel s.a.': 'rgba(0, 255, 255, 0.7)',      // Cian
    'nuevatel p': 'rgba(138, 43, 226, 0.7)',   // Púrpura
    'telecel s.': 'rgba(0, 191, 255, 0.7)',      // Azul Intenso
    'comteco r.': 'rgba(255, 0, 255, 0.7)'     // Magenta
};

// Función para obtener el color (escala de azules) basado en el total de radio bases
function getColor(total) {
    return total > 1000 ? '#084594' :
           total > 500  ? '#2171b5' :
           total > 200  ? '#4292c6' :
           total > 100  ? '#6baed6' :
           total > 50   ? '#9ecae1' :
           total > 20   ? '#c6dbef' :
           total > 10   ? '#deebf7' :
                          '#f7fbff';
}

// Función para actualizar el gráfico
function updateChart(properties, type = 'bar') {
    lastChartData = properties; // Guardar los datos actuales
    const ctx = document.getElementById('operatorChart').getContext('2d');
    const chartData = {
        labels: Object.keys(operadores),
        datasets: [{
            label: 'Nº de Radio Bases',
            data: Object.keys(operadores).map(op => properties[op] || 0),
            backgroundColor: Object.values(operadores),
            borderColor: (type === 'pie') ? '#1a1a1a' : Object.values(operadores).map(color => color.replace('0.7', '1')),
            borderWidth: (type === 'pie') ? 2 : 1
        }]
    };

    let chartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                display: type === 'pie',
                position: 'bottom',
                labels: { color: '#fff' }
            },
            title: {
                display: true,
                text: properties.nom_dep || 'Total Bolivia',
                color: '#fff',
                font: { size: 16 }
            }
        }
    };

    if (type === 'bar') {
        chartOptions.plugins.legend.display = false;
        chartOptions.scales = {
            y: {
                beginAtZero: true,
                ticks: { color: '#fff' },
                grid: { color: 'rgba(255, 255, 255, 0.1)' }
            },
            x: {
                ticks: { color: '#fff' },
                grid: { color: 'rgba(255, 255, 255, 0.1)' }
            }
        };
    }

    if (chart) {
        chart.destroy();
    }

    chart = new Chart(ctx, {
        type: type,
        data: chartData,
        options: chartOptions
    });
}

// Cargar y procesar el GeoJSON
fetch("radio.json")
    .then(r => r.json())
    .then(data => {
        let totalRadioBases = Object.keys(operadores).reduce((acc, op) => ({...acc, [op]: 0}), {});
        data.features.forEach(feature => {
            Object.keys(operadores).forEach(op => {
                totalRadioBases[op] += feature.properties[op] || 0;
            });
        });

        updateChart(totalRadioBases, currentChartType);

        // --- EVENT LISTENERS PARA NUEVAS FUNCIONES ---

        // Botón Home
        document.getElementById('home-button').addEventListener('click', () => {
            map.setView([initialView.lat, initialView.lng], initialView.zoom);
            updateChart(totalRadioBases, currentChartType); // Restaura el gráfico total
        });

        // Buscador de departamentos
        document.getElementById('department-search').addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                const query = this.value.trim().toLowerCase();
                let found = false;
                if (query) {
                    geojsonLayer.eachLayer(layer => {
                        if (layer.feature.properties.nom_dep.toLowerCase() === query) {
                            layer.fire('click');
                            found = true;
                        }
                    });
                }
                if (!found && query) alert('Departamento no encontrado');
                this.value = '';
            }
        });

        // Toggle de tipo de gráfico
        const barBtn = document.getElementById('bar-chart-btn');
        const pieBtn = document.getElementById('pie-chart-btn');

        barBtn.addEventListener('click', () => {
            if (currentChartType !== 'bar') {
                currentChartType = 'bar';
                barBtn.classList.add('active');
                pieBtn.classList.remove('active');
                updateChart(lastChartData, 'bar');
            }
        });

        pieBtn.addEventListener('click', () => {
            if (currentChartType !== 'pie') {
                currentChartType = 'pie';
                pieBtn.classList.add('active');
                barBtn.classList.remove('active');
                updateChart(lastChartData, 'pie');
            }
        });

        geojsonLayer = L.geoJSON(data, {
            style: feature => ({
                fillColor: getColor(feature.properties.total),
                weight: 2,
                opacity: 1,
                color: 'white',
                dashArray: '3',
                fillOpacity: 0.7
            }),
            onEachFeature: (feature, layer) => {
                layer.on({
                    mouseover: e => {
                        const l = e.target;
                        l.setStyle({ weight: 5, color: '#666', dashArray: '', fillOpacity: 0.9 });
                        if (!L.Browser.ie && !L.Browser.opera && !L.Browser.edge) {
                            l.bringToFront();
                        }
                    },
                    mouseout: e => geojsonLayer.resetStyle(e.target),
                    click: e => {
                        updateChart(e.target.feature.properties);
                        map.fitBounds(e.target.getBounds());
                    }
                });

                const popupContent = `<strong>${feature.properties.nom_dep}</strong><br/>` +
                                     Object.keys(operadores).map(op => 
                                         `<b>${op}:</b> ${feature.properties[op] || 0}`
                                     ).join('<br/>');
                layer.bindPopup(popupContent);
            }
        }).addTo(map);

        // Añadir leyenda al mapa
        const legend = L.control({position: 'bottomright'});

        legend.onAdd = function (map) {
            const div = L.DomUtil.create('div', 'info legend');
            const grades = [0, 10, 20, 50, 100, 200, 500, 1000];
            let labels = ['<strong>Total Radio Bases</strong>'];

            for (let i = 0; i < grades.length; i++) {
                labels.push(
                    '<i style="background:' + getColor(grades[i] + 1) + '"></i> ' +
                    grades[i] + (grades[i + 1] ? '&ndash;' + grades[i + 1] : '+'));
            }
            div.innerHTML = labels.join('<br>');
            return div;
        };

        // Agrupar capas superpuestas
        const overlayMaps = {
            "Red": geojsonLayer
        };

        // Añadir control de capas al mapa
        L.control.layers(baseMaps, overlayMaps).addTo(map);

        legend.addTo(map);
    });

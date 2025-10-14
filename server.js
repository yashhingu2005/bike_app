const express = require('express');
const cors = require('cors');
const https = require('https');

const app = express();
const PORT = 5000;

app.use(cors());

app.get('/api/weather', (req, res) => {
    const apiKey = '8c66ae14e399eb746b8f91e77a4d195d';
    if (!apiKey) {
        return res.status(500).json({ error: 'OpenWeather API key not configured' });
    }

    const { city, lat, lon } = req.query;

    if (!city && (!lat || !lon)) {
        return res.status(400).json({ error: 'Please provide city or lat and lon query parameters' });
    }

    let query = '';
    if (city) {
        query = `q=${encodeURIComponent(city)}`;
    } else {
        query = `lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`;
    }

    const url = `https://api.openweathermap.org/data/2.5/weather?${query}&appid=${apiKey}&units=metric`;

    https.get(url, (weatherRes) => {
        let data = '';

        weatherRes.on('data', (chunk) => {
            data += chunk;
        });

        weatherRes.on('end', () => {
            try {
                const weatherData = JSON.parse(data);
                res.json(weatherData);
            } catch (error) {
                res.status(500).json({ error: 'Failed to parse weather data' });
            }
        });
    }).on('error', (error) => {
        res.status(500).json({ error: 'Failed to fetch weather data' });
    });
});

app.listen(PORT, () => {
    console.log(`Weather server is running on http://localhost:${PORT}`);
});

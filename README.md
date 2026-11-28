# work-screen / شاشة الشغل
Static page. Data: feed.json (plain-language statuses only).

## Weather credit
The window scene uses weather data from [Open-Meteo.com](https://open-meteo.com/) (free API, licence CC BY 4.0, non-commercial use). An hourly GitHub job (`.github/workflows/weather.yml`) fetches three coarse values for Dubai (weather code, cloud cover, temperature) into `weather.json`; the page reads only that file, never Open-Meteo itself. The credit "Weather data: Open-Meteo.com" is shown in the page footer.

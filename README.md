# work-screen / شاشة الشغل
Static page. Data: feed.json (plain-language statuses only).

## Weather credit
The window scene uses weather data from [Open-Meteo.com](https://open-meteo.com/) (free API, licence CC BY 4.0, non-commercial use). An hourly GitHub job (`.github/workflows/weather.yml`) fetches three coarse values for Dubai (weather code, cloud cover, temperature) into `weather.json`; the page reads only that file, never Open-Meteo itself. The credit "Weather data: Open-Meteo.com" is shown in the page footer.

## Showing a handoff on the screen
When an agent finishes a step and passes work on, it runs one line (no text, no title, only these five fields are sent):

    node scripts/post-hop.js <task-slug> <from> <to> <maker|review1..review5|manager>

Example: `node scripts/post-hop.js post-1 t4 j2 maker`. The feed updater turns it into a task chain in feed.json and the screen shows the walk when that step really finished. Use `--dry` to print the line without sending. Test: `node tests/posthop-test.js`.

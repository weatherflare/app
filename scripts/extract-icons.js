import sharp from 'sharp';
import { mkdir } from 'fs/promises';
import { existsSync } from 'fs';

// Sprite dimensions: 595x842
const DAY_ICON_WIDTH = 119; // 595 / 5
const DAY_ICON_HEIGHT = 140; // 842 / 6
const NIGHT_ICON_WIDTH = 119; // 595 / 5  
const NIGHT_ICON_HEIGHT = 210; // 842 / 4 (only 4 rows in night sprite)
const OUTPUT_SIZE = 160;

// Daytime weather icons (5 columns x 6 rows)
const dayIcons = [
  { x: 0, y: 0, name: 'day-clear-happy' },
  { x: 1, y: 0, name: 'day-partly-cloudy-happy' },
  { x: 2, y: 0, name: 'day-light-rain-happy' },
  { x: 3, y: 0, name: 'day-rain-happy' },
  { x: 4, y: 0, name: 'day-cloudy-happy' },
  
  { x: 0, y: 1, name: 'day-clear-neutral' },
  { x: 1, y: 1, name: 'day-partly-cloudy-neutral' },
  { x: 2, y: 1, name: 'day-light-rain-neutral' },
  { x: 3, y: 1, name: 'day-rain-neutral' },
  { x: 4, y: 1, name: 'day-cloudy-neutral' },
  
  { x: 0, y: 2, name: 'day-clear-sad' },
  { x: 1, y: 2, name: 'day-partly-cloudy-sad' },
  { x: 2, y: 2, name: 'day-light-rain-sad' },
  { x: 3, y: 2, name: 'day-rain-sad' },
  { x: 4, y: 2, name: 'day-cloudy-sad' },
  
  { x: 0, y: 3, name: 'day-drizzle-happy' },
  { x: 1, y: 3, name: 'day-heavy-rain-happy' },
  { x: 2, y: 3, name: 'day-thunderstorm-happy' },
  { x: 3, y: 3, name: 'day-light-snow-happy' },
  { x: 4, y: 3, name: 'day-snow-happy' },
  
  { x: 0, y: 4, name: 'day-drizzle-neutral' },
  { x: 1, y: 4, name: 'day-heavy-rain-neutral' },
  { x: 2, y: 4, name: 'day-thunderstorm-neutral' },
  { x: 3, y: 4, name: 'day-light-snow-neutral' },
  { x: 4, y: 4, name: 'day-snow-neutral' },
  
  { x: 0, y: 5, name: 'day-drizzle-sad' },
  { x: 1, y: 5, name: 'day-heavy-rain-sad' },
  { x: 2, y: 5, name: 'day-thunderstorm-sad' },
  { x: 3, y: 5, name: 'day-light-snow-sad' },
  { x: 4, y: 5, name: 'day-snow-sad' },
];

// Nighttime weather icons (5 columns x 4 rows)
const nightIcons = [
  { x: 0, y: 0, name: 'night-clear-happy' },
  { x: 1, y: 0, name: 'night-partly-cloudy-happy' },
  { x: 2, y: 0, name: 'night-clear-neutral' },
  { x: 3, y: 0, name: 'night-rain-happy' },
  { x: 4, y: 0, name: 'night-thunderstorm-happy' },
  
  { x: 0, y: 1, name: 'night-clear-sad' },
  { x: 1, y: 1, name: 'night-partly-cloudy-sad' },
  { x: 2, y: 1, name: 'night-drizzle-happy' },
  { x: 3, y: 1, name: 'night-heavy-rain-happy' },
  { x: 4, y: 1, name: 'night-thunderstorm-neutral' },
  
  { x: 0, y: 2, name: 'night-partly-cloudy-neutral' },
  { x: 1, y: 2, name: 'night-drizzle-neutral' },
  { x: 2, y: 2, name: 'night-rain-neutral' },
  { x: 3, y: 2, name: 'night-heavy-rain-neutral' },
  { x: 4, y: 2, name: 'night-thunderstorm-sad' },
  
  { x: 0, y: 3, name: 'night-light-snow-happy' },
  { x: 1, y: 3, name: 'night-snow-happy' },
];

async function extractIcons() {
  // Create output directory
  if (!existsSync('client/public')) {
    await mkdir('client/public', { recursive: true });
  }
  if (!existsSync('client/public/weather-icons')) {
    await mkdir('client/public/weather-icons', { recursive: true });
  }

  console.log('Extracting daytime icons...');
  const daySprite = 'attached_assets/Weather moods home screen-01_1762140221647.png';
  
  for (const icon of dayIcons) {
    const outputPath = `client/public/weather-icons/${icon.name}.png`;
    await sharp(daySprite)
      .extract({
        left: icon.x * DAY_ICON_WIDTH,
        top: icon.y * DAY_ICON_HEIGHT,
        width: DAY_ICON_WIDTH,
        height: DAY_ICON_HEIGHT
      })
      .resize(OUTPUT_SIZE, OUTPUT_SIZE)
      .toFile(outputPath);
    console.log(`  ✓ ${icon.name}.png`);
  }

  console.log('\nExtracting nighttime icons...');
  const nightSprite = 'attached_assets/Unknown_1762140221647.png';
  
  for (const icon of nightIcons) {
    const outputPath = `client/public/weather-icons/${icon.name}.png`;
    await sharp(nightSprite)
      .extract({
        left: icon.x * NIGHT_ICON_WIDTH,
        top: icon.y * NIGHT_ICON_HEIGHT,
        width: NIGHT_ICON_WIDTH,
        height: NIGHT_ICON_HEIGHT
      })
      .resize(OUTPUT_SIZE, OUTPUT_SIZE)
      .toFile(outputPath);
    console.log(`  ✓ ${icon.name}.png`);
  }

  console.log('\n✅ All icons extracted successfully!');
}

extractIcons().catch(console.error);

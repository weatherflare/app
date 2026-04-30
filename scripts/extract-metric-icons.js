import sharp from 'sharp';
import fs from 'fs/promises';
import path from 'path';

const inputPath = '../attached_assets/Conditions_1762145242493.png';
const outputDir = '../client/public/metric-icons';

async function extractMetricIcons() {
  try {
    await fs.mkdir(outputDir, { recursive: true });
    
    const metadata = await sharp(inputPath).metadata();
    console.log(`Image size: ${metadata.width}x${metadata.height}`);
    
    // Image is 4960 x 7015, icons are in a 2-column layout
    // Each icon is approximately 640x640 pixels with spacing
    const iconSize = 640;
    const leftCol = 600;
    const rightCol = 2700;
    
    const icons = [
      // Row 1: Pressure gauges (top)
      { name: 'pressure-dark.png', left: leftCol, top: 200, width: iconSize, height: iconSize },
      { name: 'pressure-light.png', left: rightCol, top: 200, width: iconSize, height: iconSize },
      
      // Row 2: Humidity droplets
      { name: 'humidity-red-dark.png', left: leftCol, top: 1100, width: iconSize, height: iconSize },
      { name: 'humidity-green-light.png', left: 1400, top: 1100, width: iconSize, height: iconSize },
      { name: 'humidity-yellow-light.png', left: 2200, top: 1100, width: iconSize, height: iconSize },
      { name: 'humidity-red-light.png', left: 3000, top: 1100, width: iconSize, height: iconSize },
      
      // Row 3: Wind arrows
      { name: 'wind-dark.png', left: leftCol + 800, top: 2200, width: iconSize, height: iconSize },
      { name: 'wind-light.png', left: rightCol, top: 2200, width: iconSize, height: iconSize },
      
      // Row 4: Pollen icons
      { name: 'pollen-dark.png', left: leftCol + 800, top: 3300, width: iconSize, height: iconSize },
      { name: 'pollen-light.png', left: rightCol, top: 3300, width: iconSize, height: iconSize },
      
      // Row 5: Pollution icons
      { name: 'pollution-dark.png', left: leftCol + 800, top: 4400, width: iconSize, height: iconSize },
      { name: 'pollution-light.png', left: rightCol, top: 4400, width: iconSize, height: iconSize },
    ];
    
    for (const icon of icons) {
      await sharp(inputPath)
        .extract({
          left: icon.left,
          top: icon.top,
          width: icon.width,
          height: icon.height
        })
        .resize(120, 120, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toFile(path.join(outputDir, icon.name));
      
      console.log(`Extracted: ${icon.name}`);
    }
    
    console.log('All metric icons extracted successfully!');
  } catch (error) {
    console.error('Error extracting metric icons:', error);
  }
}

extractMetricIcons();

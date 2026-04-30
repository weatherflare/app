import sharp from 'sharp';
import fs from 'fs/promises';
import path from 'path';

const epsPath = '../attached_assets/Nav icons_1762145111421.eps';
const outputDir = '../client/public/nav-icons';

async function extractNavIcons() {
  try {
    // Create output directory
    await fs.mkdir(outputDir, { recursive: true });
    
    // First, convert EPS to high-resolution PNG
    console.log('Converting EPS to PNG...');
    const tempPngPath = 'temp-nav-icons.png';
    
    // Read EPS file and convert to PNG using sharp with high DPI
    await sharp(epsPath, { density: 300 })
      .png()
      .toFile(tempPngPath);
    
    console.log('EPS converted to PNG successfully');
    
    // Get image metadata to understand dimensions
    const metadata = await sharp(tempPngPath).metadata();
    console.log(`Image size: ${metadata.width}x${metadata.height}`);
    
    // Navigation icons are typically arranged in a grid or row
    // We'll need to manually define the positions based on the layout
    // For now, let's save the full image and inspect it
    await fs.copyFile(tempPngPath, path.join(outputDir, 'nav-icons-full.png'));
    
    console.log('Full navigation icons saved. Please inspect the layout to define extraction coordinates.');
    console.log(`Saved to: ${outputDir}/nav-icons-full.png`);
    
    // Clean up temp file
    await fs.unlink(tempPngPath);
    
  } catch (error) {
    console.error('Error extracting navigation icons:', error);
  }
}

extractNavIcons();

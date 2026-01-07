/**
 * Paint-by-Number Generator
 * Converts an image to a paint-by-number pattern
 */

/**
 * Get difficulty settings based on level
 */
export function getDifficultySettings(difficulty) {
  const settings = {
    beginner: {
      colorCount: 5,
      blurRadius: 5,
      edgeThreshold: 0.5,
      simplify: true
    },
    easy: {
      colorCount: 8,
      blurRadius: 3,
      edgeThreshold: 0.15,
      simplify: true
    },
    medium: {
      colorCount: 16,
      blurRadius: 2,
      edgeThreshold: 0.2,
      simplify: false
    },
    hard: {
      colorCount: 32,
      blurRadius: 1,
      edgeThreshold: 0.25,
      simplify: false
    }
  };
  return settings[difficulty] || settings.medium;
}

/**
 * Quantize colors using median cut algorithm
 */
function quantizeColors(imageData, colorCount) {
  const pixels = [];
  const data = imageData.data;
  
  // Sample pixels (every 4th pixel for performance)
  for (let i = 0; i < data.length; i += 16) {
    pixels.push({
      r: data[i],
      g: data[i + 1],
      b: data[i + 2],
      a: data[i + 3]
    });
  }
  
  // Simple k-means clustering
  const clusters = [];
  const clusterColors = [];
  
  // Initialize cluster centers randomly
  for (let i = 0; i < colorCount; i++) {
    const randomPixel = pixels[Math.floor(Math.random() * pixels.length)];
    clusterColors.push({
      r: randomPixel.r,
      g: randomPixel.g,
      b: randomPixel.b,
      count: 0
    });
  }
  
  // K-means iteration
  for (let iter = 0; iter < 10; iter++) {
    clusters.forEach(c => c.length = 0);
    clusters.length = colorCount;
    for (let i = 0; i < colorCount; i++) {
      clusters[i] = [];
    }
    
    // Assign pixels to nearest cluster
    pixels.forEach(pixel => {
      let minDist = Infinity;
      let nearestCluster = 0;
      
      clusterColors.forEach((color, idx) => {
        const dist = Math.sqrt(
          Math.pow(pixel.r - color.r, 2) +
          Math.pow(pixel.g - color.g, 2) +
          Math.pow(pixel.b - color.b, 2)
        );
        if (dist < minDist) {
          minDist = dist;
          nearestCluster = idx;
        }
      });
      
      clusters[nearestCluster].push(pixel);
    });
    
    // Update cluster centers
    clusterColors.forEach((color, idx) => {
      const cluster = clusters[idx];
      if (cluster.length > 0) {
        const sum = cluster.reduce((acc, p) => ({
          r: acc.r + p.r,
          g: acc.g + p.g,
          b: acc.b + p.b
        }), { r: 0, g: 0, b: 0 });
        
        color.r = Math.round(sum.r / cluster.length);
        color.g = Math.round(sum.g / cluster.length);
        color.b = Math.round(sum.b / cluster.length);
        color.count = cluster.length;
      }
    });
  }
  
  // Sort by frequency and return
  return clusterColors
    .filter(c => c.count > 0)
    .sort((a, b) => b.count - a.count)
    .map(c => ({ r: c.r, g: c.g, b: c.b }));
}

/**
 * Apply edge detection using Sobel operator
 */
function detectEdges(imageData, threshold) {
  const width = imageData.width;
  const height = imageData.height;
  const data = imageData.data;
  const edges = new Uint8ClampedArray(width * height);
  
  // Convert to grayscale first
  const gray = new Uint8ClampedArray(width * height);
  for (let i = 0; i < data.length; i += 4) {
    const idx = i / 4;
    gray[idx] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  }
  
  // Sobel operator
  const sobelX = [-1, 0, 1, -2, 0, 2, -1, 0, 1];
  const sobelY = [-1, -2, -1, 0, 0, 0, 1, 2, 1];
  
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      let gx = 0, gy = 0;
      
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const idx = ((y + ky) * width + (x + kx));
          const kernelIdx = (ky + 1) * 3 + (kx + 1);
          gx += gray[idx] * sobelX[kernelIdx];
          gy += gray[idx] * sobelY[kernelIdx];
        }
      }
      
      const magnitude = Math.sqrt(gx * gx + gy * gy);
      edges[y * width + x] = magnitude > threshold * 255 ? 255 : 0;
    }
  }
  
  return edges;
}

/**
 * Detect edges based on region boundaries (color map changes)
 * This ensures all region boundaries are detected even if colors are similar
 */
function detectRegionEdges(colorMap, width, height) {
  const edges = new Uint8ClampedArray(width * height);
  
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const currentColor = colorMap[idx];
      
      // Check neighbors (4-connected)
      const neighbors = [
        { x: x - 1, y: y },     // left
        { x: x + 1, y: y },     // right
        { x: x, y: y - 1 },     // top
        { x: x, y: y + 1 }      // bottom
      ];
      
      let isEdge = false;
      for (const neighbor of neighbors) {
        if (neighbor.x >= 0 && neighbor.x < width && 
            neighbor.y >= 0 && neighbor.y < height) {
          const neighborIdx = neighbor.y * width + neighbor.x;
          const neighborColor = colorMap[neighborIdx];
          
          // If neighbor has a different color, this is an edge
          if (neighborColor !== undefined && neighborColor !== currentColor) {
            isEdge = true;
            break;
          }
        }
      }
      
      edges[idx] = isEdge ? 255 : 0;
    }
  }
  
  return edges;
}

/**
 * Apply Gaussian blur
 */
function applyBlur(imageData, radius) {
  const width = imageData.width;
  const height = imageData.height;
  const data = imageData.data;
  const blurred = new ImageData(width, height);
  const blurredData = blurred.data;
  
  // Simple box blur
  const size = radius * 2 + 1;
  const area = size * size;
  
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      let count = 0;
      
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const ny = y + dy;
          const nx = x + dx;
          
          if (ny >= 0 && ny < height && nx >= 0 && nx < width) {
            const idx = (ny * width + nx) * 4;
            r += data[idx];
            g += data[idx + 1];
            b += data[idx + 2];
            a += data[idx + 3];
            count++;
          }
        }
      }
      
      const idx = (y * width + x) * 4;
      blurredData[idx] = r / count;
      blurredData[idx + 1] = g / count;
      blurredData[idx + 2] = b / count;
      blurredData[idx + 3] = a / count;
    }
  }
  
  return blurred;
}

/**
 * Map pixel to nearest color in palette
 */
function mapToPalette(pixel, palette) {
  let minDist = Infinity;
  let nearestColor = palette[0];
  
  palette.forEach(color => {
    const dist = Math.sqrt(
      Math.pow(pixel.r - color.r, 2) +
      Math.pow(pixel.g - color.g, 2) +
      Math.pow(pixel.b - color.b, 2)
    );
    if (dist < minDist) {
      minDist = dist;
      nearestColor = color;
    }
  });
  
  return nearestColor;
}

/**
 * Find region centers for number placement
 */
function findRegionCenters(colorMap, width, height, palette) {
  const regions = {};
  
  // Initialize regions
  palette.forEach((_, index) => {
    regions[index] = {
      pixels: [],
      centerX: 0,
      centerY: 0
    };
  });
  
  // Collect all pixels for each color
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const colorIndex = colorMap[idx];
      if (colorIndex !== undefined) {
        regions[colorIndex].pixels.push({ x, y });
      }
    }
  }
  
  // Calculate centers for each region
  Object.keys(regions).forEach(key => {
    const region = regions[key];
    if (region.pixels.length > 0) {
      const sumX = region.pixels.reduce((sum, p) => sum + p.x, 0);
      const sumY = region.pixels.reduce((sum, p) => sum + p.y, 0);
      region.centerX = Math.round(sumX / region.pixels.length);
      region.centerY = Math.round(sumY / region.pixels.length);
    }
  });
  
  return regions;
}

/**
 * Generate paint-by-number image
 */
export function generatePaintByNumber(image, difficulty = 'medium') {
  return new Promise((resolve) => {
    const settings = getDifficultySettings(difficulty);
    const previewCanvas = document.createElement('canvas');
    const projectCanvas = document.createElement('canvas');
    const previewCtx = previewCanvas.getContext('2d');
    const projectCtx = projectCanvas.getContext('2d');
    
    // Set canvas size (max 800px for performance)
    const maxSize = 800;
    let width = image.width;
    let height = image.height;
    
    if (width > maxSize || height > maxSize) {
      const scale = maxSize / Math.max(width, height);
      width = Math.round(width * scale);
      height = Math.round(height * scale);
    }
    
    previewCanvas.width = width;
    previewCanvas.height = height;
    projectCanvas.width = width;
    projectCanvas.height = height;
    
    // Draw image to canvas
    previewCtx.drawImage(image, 0, 0, width, height);
    let imageData = previewCtx.getImageData(0, 0, width, height);
    
    // Apply blur if needed
    if (settings.blurRadius > 0) {
      imageData = applyBlur(imageData, settings.blurRadius);
    }
    
    // Quantize colors
    const palette = quantizeColors(imageData, settings.colorCount);
    
    // Map pixels to palette and create color map
    const data = imageData.data;
    const outputData = new ImageData(width, height);
    const output = outputData.data;
    const colorMap = new Array(width * height);
    
    for (let i = 0; i < data.length; i += 4) {
      const pixel = {
        r: data[i],
        g: data[i + 1],
        b: data[i + 2]
      };
      
      // Find nearest color in palette
      let minDist = Infinity;
      let nearestColorIndex = 0;
      palette.forEach((color, index) => {
        const dist = Math.sqrt(
          Math.pow(pixel.r - color.r, 2) +
          Math.pow(pixel.g - color.g, 2) +
          Math.pow(pixel.b - color.b, 2)
        );
        if (dist < minDist) {
          minDist = dist;
          nearestColorIndex = index;
        }
      });
      
      const color = palette[nearestColorIndex];
      output[i] = color.r;
      output[i + 1] = color.g;
      output[i + 2] = color.b;
      output[i + 3] = 255;
      
      // Store color index for this pixel
      const pixelIndex = i / 4;
      colorMap[pixelIndex] = nearestColorIndex;
    }
    
    previewCtx.putImageData(outputData, 0, 0);
    
    // Detect edges using both methods
    // First, detect edges based on color differences (Sobel)
    const colorEdges = detectEdges(outputData, settings.edgeThreshold);
    
    // Also detect edges based on region boundaries (color map changes)
    // This ensures we catch all boundaries even if colors are similar
    const regionEdges = detectRegionEdges(colorMap, width, height);
    
    // Combine both edge detections - if either method detects an edge, mark it
    const edges = new Uint8ClampedArray(width * height);
    for (let i = 0; i < edges.length; i++) {
      edges[i] = (colorEdges[i] > 128 || regionEdges[i] > 128) ? 255 : 0;
    }
    
    // Create preview image (colorized with edges)
    const previewImageData = previewCtx.getImageData(0, 0, width, height);
    const previewData = previewImageData.data;
    
    for (let i = 0; i < edges.length; i++) {
      if (edges[i] > 128) {
        const idx = i * 4;
        previewData[idx] = 0;     // R
        previewData[idx + 1] = 0; // G
        previewData[idx + 2] = 0; // B
        previewData[idx + 3] = 255; // A
      }
    }
    
    previewCtx.putImageData(previewImageData, 0, 0);
    
    // Create paint project image (white background, black outlines, numbers)
    // Fill with white
    projectCtx.fillStyle = '#FFFFFF';
    projectCtx.fillRect(0, 0, width, height);
    
    // Draw black edges
    const projectImageData = projectCtx.createImageData(width, height);
    const projectData = projectImageData.data;
    
    for (let i = 0; i < edges.length; i++) {
      if (edges[i] > 128) {
        const idx = i * 4;
        projectData[idx] = 0;     // R
        projectData[idx + 1] = 0; // G
        projectData[idx + 2] = 0; // B
        projectData[idx + 3] = 255; // A
      } else {
        const idx = i * 4;
        projectData[idx] = 255;     // R
        projectData[idx + 1] = 255; // G
        projectData[idx + 2] = 255; // B
        projectData[idx + 3] = 255; // A
      }
    }
    
    projectCtx.putImageData(projectImageData, 0, 0);
    
    // Find region centers for number placement
    const regions = findRegionCenters(colorMap, width, height, palette);
    
    // Helper function to check if a position is safe from edges
    function isPositionSafe(x, y, edges, width, height, safeRadius) {
      const centerX = Math.floor(x);
      const centerY = Math.floor(y);
      
      // Check a small area around the position
      for (let dy = -safeRadius; dy <= safeRadius; dy++) {
        for (let dx = -safeRadius; dx <= safeRadius; dx++) {
          const checkX = centerX + dx;
          const checkY = centerY + dy;
          
          if (checkX < 0 || checkX >= width || checkY < 0 || checkY >= height) {
            continue;
          }
          
          const pixelIdx = checkY * width + checkX;
          if (pixelIdx >= 0 && pixelIdx < edges.length && edges[pixelIdx] > 128) {
            return false; // Found an edge nearby
          }
        }
      }
      return true; // Position is safe
    }
    
    // Draw numbers on paint project
    const fontSize = Math.max(12, Math.min(width, height) / 40);
    const safeRadius = Math.max(2, fontSize / 8); // Safe distance from edges
    projectCtx.font = `bold ${fontSize}px Arial`;
    projectCtx.textAlign = 'center';
    projectCtx.textBaseline = 'middle';
    projectCtx.fillStyle = '#AAAAAA'; // Light grey color
    
    // Draw numbers for each region - EVERY region gets a number
    Object.keys(regions).forEach(key => {
      const region = regions[key];
      const colorNumber = parseInt(key) + 1;
      
      if (region.pixels.length > 0) {
        let x = region.centerX;
        let y = region.centerY;
        let foundGoodPosition = false;
        
        // First try the center
        if (isPositionSafe(x, y, edges, width, height, safeRadius)) {
          foundGoodPosition = true;
        } else {
          // Try to find a good position by searching in a spiral pattern
          const maxRadius = Math.min(width, height) / 4;
          const stepSize = Math.max(3, Math.min(width, height) / 100);
          let currentRadius = stepSize;
          let attempts = 0;
          const maxAttempts = 100;
          
          while (currentRadius < maxRadius && attempts < maxAttempts && !foundGoodPosition) {
            // Try points in a circle around the center
            const pointsOnCircle = Math.max(8, Math.floor(2 * Math.PI * currentRadius / stepSize));
            for (let i = 0; i < pointsOnCircle; i++) {
              const angle = (i / pointsOnCircle) * Math.PI * 2;
              const testX = region.centerX + Math.cos(angle) * currentRadius;
              const testY = region.centerY + Math.sin(angle) * currentRadius;
              
              // Make sure we're still in bounds and in the same color region
              const boundedX = Math.max(0, Math.min(width - 1, Math.floor(testX)));
              const boundedY = Math.max(0, Math.min(height - 1, Math.floor(testY)));
              const pixelIdx = boundedY * width + boundedX;
              
              if (pixelIdx >= 0 && pixelIdx < colorMap.length && 
                  colorMap[pixelIdx] === parseInt(key) &&
                  isPositionSafe(boundedX, boundedY, edges, width, height, safeRadius)) {
                x = boundedX;
                y = boundedY;
                foundGoodPosition = true;
                break;
              }
            }
            currentRadius += stepSize;
            attempts++;
          }
        }
        
        // If we still haven't found a good position, use the center anyway
        // but try to place it where it won't overlap with edges
        if (!foundGoodPosition) {
          x = region.centerX;
          y = region.centerY;
        }
        
        // Draw the number in light grey
        projectCtx.fillText(colorNumber.toString(), x, y);
      }
    });
    
    // Generate debug visualization showing each region separately
    const debugCanvas = document.createElement('canvas');
    const debugCtx = debugCanvas.getContext('2d');
    debugCanvas.width = width;
    debugCanvas.height = height;
    
    // Create distinct colors for each region (for visualization)
    const debugColors = palette.map((_, index) => {
      // Generate distinct colors using HSV color space
      const hue = (index * 360 / palette.length) % 360;
      const saturation = 70 + (index % 3) * 10;
      const value = 80 + (index % 2) * 15;
      
      // Convert HSV to RGB
      const c = (value / 100) * (saturation / 100);
      const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
      const m = (value / 100) - c;
      
      let r, g, b;
      if (hue < 60) { r = c; g = x; b = 0; }
      else if (hue < 120) { r = x; g = c; b = 0; }
      else if (hue < 180) { r = 0; g = c; b = x; }
      else if (hue < 240) { r = 0; g = x; b = c; }
      else if (hue < 300) { r = x; g = 0; b = c; }
      else { r = c; g = 0; b = x; }
      
      return {
        r: Math.round((r + m) * 255),
        g: Math.round((g + m) * 255),
        b: Math.round((b + m) * 255)
      };
    });
    
    // Draw each region with its debug color
    const debugImageData = debugCtx.createImageData(width, height);
    const debugData = debugImageData.data;
    
    for (let i = 0; i < colorMap.length; i++) {
      const colorIndex = colorMap[i];
      if (colorIndex !== undefined && colorIndex < debugColors.length) {
        const debugColor = debugColors[colorIndex];
        const idx = i * 4;
        debugData[idx] = debugColor.r;
        debugData[idx + 1] = debugColor.g;
        debugData[idx + 2] = debugColor.b;
        debugData[idx + 3] = 255;
      } else {
        // White for unmapped pixels
        const idx = i * 4;
        debugData[idx] = 255;
        debugData[idx + 1] = 255;
        debugData[idx + 2] = 255;
        debugData[idx + 3] = 255;
      }
    }
    
    debugCtx.putImageData(debugImageData, 0, 0);
    
    // Draw edges on debug image
    for (let i = 0; i < edges.length; i++) {
      if (edges[i] > 128) {
        const y = Math.floor(i / width);
        const x = i % width;
        const idx = (y * width + x) * 4;
        debugData[idx] = 0;     // R
        debugData[idx + 1] = 0; // G
        debugData[idx + 2] = 0; // B
        debugData[idx + 3] = 255; // A
      }
    }
    debugCtx.putImageData(debugImageData, 0, 0);
    
    // Draw region numbers on debug image
    debugCtx.font = `bold ${fontSize}px Arial`;
    debugCtx.textAlign = 'center';
    debugCtx.textBaseline = 'middle';
    debugCtx.fillStyle = '#000000';
    debugCtx.strokeStyle = '#FFFFFF';
    debugCtx.lineWidth = 3;
    
    console.log(regions);
    Object.keys(regions).forEach(key => {
      const region = regions[key];
      const colorNumber = parseInt(key) + 1;
      
      if (region.pixels.length > 0) {
        // Use the same position logic as the project image
        let x = region.centerX;
        let y = region.centerY;
        let foundGoodPosition = false;
        
        if (isPositionSafe(x, y, edges, width, height, safeRadius)) {
          foundGoodPosition = true;
        } else {
          const maxRadius = Math.min(width, height) / 4;
          const stepSize = Math.max(3, Math.min(width, height) / 100);
          let currentRadius = stepSize;
          let attempts = 0;
          const maxAttempts = 100;
          
          while (currentRadius < maxRadius && attempts < maxAttempts && !foundGoodPosition) {
            const pointsOnCircle = Math.max(8, Math.floor(2 * Math.PI * currentRadius / stepSize));
            for (let i = 0; i < pointsOnCircle; i++) {
              const angle = (i / pointsOnCircle) * Math.PI * 2;
              const testX = region.centerX + Math.cos(angle) * currentRadius;
              const testY = region.centerY + Math.sin(angle) * currentRadius;
              
              const boundedX = Math.max(0, Math.min(width - 1, Math.floor(testX)));
              const boundedY = Math.max(0, Math.min(height - 1, Math.floor(testY)));
              const pixelIdx = boundedY * width + boundedX;
              
              if (pixelIdx >= 0 && pixelIdx < colorMap.length && 
                  colorMap[pixelIdx] === parseInt(key) &&
                  isPositionSafe(boundedX, boundedY, edges, width, height, safeRadius)) {
                x = boundedX;
                y = boundedY;
                foundGoodPosition = true;
                break;
              }
            }
            currentRadius += stepSize;
            attempts++;
          }
        }
        
        if (!foundGoodPosition) {
          x = region.centerX;
          y = region.centerY;
        }
        
        // Draw number with white outline for visibility
        debugCtx.strokeText(colorNumber.toString(), x, y);
        debugCtx.fillText(colorNumber.toString(), x, y);
      }
    });
    
    // Convert canvases to images
    const previewImage = new Image();
    previewImage.src = previewCanvas.toDataURL();
    
    const projectImage = new Image();
    projectImage.src = projectCanvas.toDataURL();
    
    const debugImage = new Image();
    debugImage.src = debugCanvas.toDataURL();
    
    let imagesLoaded = 0;
    const checkComplete = () => {
      imagesLoaded++;
      if (imagesLoaded === 3) {
        resolve({
          previewImage: previewImage,
          projectImage: projectImage,
          debugImage: debugImage,
          palette: palette.map((color, index) => ({
            id: index + 1,
            r: color.r,
            g: color.g,
            b: color.b,
            hex: `#${[color.r, color.g, color.b].map(x => {
              const hex = x.toString(16);
              return hex.length === 1 ? '0' + hex : hex;
            }).join('')}`
          }))
        });
      }
    };
    
    previewImage.onload = checkComplete;
    projectImage.onload = checkComplete;
    debugImage.onload = checkComplete;
  });
}


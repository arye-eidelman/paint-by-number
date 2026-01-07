/**
 * Paint-by-Number Generator
 * Converts an image to a paint-by-number pattern optimized for painting
 */

// Export difficulty settings for use in UI
export const DIFFICULTY_SETTINGS = {
  beginner: {
    colorCount: 5,
    blurRadius: 8,
    edgeThreshold: 0.4,
    minRegionSize: 300,
    minRegionWidth: 15  // Minimum width/height in pixels
  },
  easy: {
    colorCount: 8,
    blurRadius: 6,
    edgeThreshold: 0.3,
    minRegionSize: 150,
    minRegionWidth: 12
  },
  medium: {
    colorCount: 16,
    blurRadius: 4,
    edgeThreshold: 0.25,
    minRegionSize: 80,
    minRegionWidth: 8
  },
  hard: {
    colorCount: 32,
    blurRadius: 2,
    edgeThreshold: 0.2,
    minRegionSize: 40,
    minRegionWidth: 5
  }
};

/**
 * Get difficulty settings based on level
 */
export function getDifficultySettings(difficulty, customSettings = null) {
  if (customSettings) {
    return customSettings;
  }
  return DIFFICULTY_SETTINGS[difficulty] || DIFFICULTY_SETTINGS.medium;
}

/**
 * Apply strong blur to create larger, more paintable regions
 */
function applyStrongBlur(imageData, radius) {
  const width = imageData.width;
  const height = imageData.height;
  const data = imageData.data;
  const blurred = new ImageData(width, height);
  const blurredData = blurred.data;
  
  // Multiple passes for stronger blur effect
  const passes = Math.ceil(radius / 3);
  
  let currentData = new Uint8ClampedArray(data);
  
  for (let pass = 0; pass < passes; pass++) {
    const passData = new Uint8ClampedArray(width * height * 4);
    
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let r = 0, g = 0, b = 0, a = 0;
        let count = 0;
        
        const blurSize = Math.floor(radius / passes);
        for (let dy = -blurSize; dy <= blurSize; dy++) {
          for (let dx = -blurSize; dx <= blurSize; dx++) {
            const ny = y + dy;
            const nx = x + dx;
            
            if (ny >= 0 && ny < height && nx >= 0 && nx < width) {
              const idx = (ny * width + nx) * 4;
              r += currentData[idx];
              g += currentData[idx + 1];
              b += currentData[idx + 2];
              a += currentData[idx + 3];
              count++;
            }
          }
        }
        
        const idx = (y * width + x) * 4;
        passData[idx] = r / count;
        passData[idx + 1] = g / count;
        passData[idx + 2] = b / count;
        passData[idx + 3] = a / count;
      }
    }
    
    currentData = passData;
  }
  
  blurredData.set(currentData);
  return blurred;
}

/**
 * Quantize colors using k-means clustering
 */
function quantizeColors(imageData, colorCount) {
  const pixels = [];
  const data = imageData.data;
  
  // Sample pixels (every 8th pixel for performance)
  for (let i = 0; i < data.length; i += 32) {
    pixels.push({
      r: data[i],
      g: data[i + 1],
      b: data[i + 2]
    });
  }
  
  // K-means clustering
  const clusters = [];
  const clusterColors = [];
  
  // Initialize cluster centers
  for (let i = 0; i < colorCount; i++) {
    const randomPixel = pixels[Math.floor(Math.random() * pixels.length)];
    clusterColors.push({
      r: randomPixel.r,
      g: randomPixel.g,
      b: randomPixel.b,
      count: 0
    });
  }
  
  // K-means iteration (more iterations for better results)
  for (let iter = 0; iter < 15; iter++) {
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
  
  return clusterColors
    .filter(c => c.count > 0)
    .sort((a, b) => b.count - a.count)
    .map(c => ({ r: c.r, g: c.g, b: c.b }));
}

/**
 * Remove thin regions using morphological operations
 */
function removeThinRegions(colorMap, width, height, minWidth) {
  const newColorMap = new Array(width * height);
  
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const currentColor = colorMap[idx];
      
      // Check horizontal thickness
      let horizontalThickness = 1;
      for (let dx = 1; x + dx < width && colorMap[(y * width + x + dx)] === currentColor; dx++) {
        horizontalThickness++;
      }
      for (let dx = -1; x + dx >= 0 && colorMap[(y * width + x + dx)] === currentColor; dx--) {
        horizontalThickness++;
      }
      
      // Check vertical thickness
      let verticalThickness = 1;
      for (let dy = 1; y + dy < height && colorMap[((y + dy) * width + x)] === currentColor; dy++) {
        verticalThickness++;
      }
      for (let dy = -1; y + dy >= 0 && colorMap[((y + dy) * width + x)] === currentColor; dy--) {
        verticalThickness++;
      }
      
      // If region is too thin, reassign to most common neighbor
      if (horizontalThickness < minWidth && verticalThickness < minWidth) {
        const neighbors = [
          { x: x - 1, y: y },
          { x: x + 1, y: y },
          { x: x, y: y - 1 },
          { x: x, y: y + 1 }
        ];
        
        const neighborColors = new Map();
        neighbors.forEach(neighbor => {
          if (neighbor.x >= 0 && neighbor.x < width && 
              neighbor.y >= 0 && neighbor.y < height) {
            const nIdx = neighbor.y * width + neighbor.x;
            const color = colorMap[nIdx];
            if (color !== undefined && color !== currentColor) {
              neighborColors.set(color, (neighborColors.get(color) || 0) + 1);
            }
          }
        });
        
        let mostCommonColor = currentColor;
        let maxCount = 0;
        neighborColors.forEach((count, color) => {
          if (count > maxCount) {
            maxCount = count;
            mostCommonColor = color;
          }
        });
        
        newColorMap[idx] = mostCommonColor;
      } else {
        newColorMap[idx] = currentColor;
      }
    }
  }
  
  return newColorMap;
}

/**
 * Find connected components
 */
function findConnectedComponents(colorMap, width, height, targetColor) {
  const visited = new Set();
  const components = [];
  
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      
      if (visited.has(idx) || colorMap[idx] !== targetColor) {
        continue;
      }
      
      const component = [];
      const stack = [{ x, y }];
      
      while (stack.length > 0) {
        const { x: cx, y: cy } = stack.pop();
        const cidx = cy * width + cx;
        
        if (cx < 0 || cx >= width || cy < 0 || cy >= height ||
            visited.has(cidx) || colorMap[cidx] !== targetColor) {
          continue;
        }
        
        visited.add(cidx);
        component.push({ x: cx, y: cy });
        
        stack.push(
          { x: cx - 1, y: cy },
          { x: cx + 1, y: cy },
          { x: cx, y: cy - 1 },
          { x: cx, y: cy + 1 }
        );
      }
      
      if (component.length > 0) {
        components.push(component);
      }
    }
  }
  
  return components;
}

/**
 * Merge small regions into nearby larger regions
 */
function mergeSmallRegions(colorMap, width, height, palette, minRegionSize) {
  let changed = true;
  let iterations = 0;
  const maxIterations = 10;
  
  while (changed && iterations < maxIterations) {
    changed = false;
    iterations++;
    
    // Find all regions
    const allRegions = [];
    palette.forEach((color, colorIndex) => {
      const components = findConnectedComponents(colorMap, width, height, colorIndex);
      components.forEach(component => {
        allRegions.push({
          colorIndex,
          pixels: component
        });
      });
    });
    
    // Find small regions and merge them
    const smallRegions = allRegions.filter(r => r.pixels.length < minRegionSize);
    
    smallRegions.forEach(region => {
      // Find the most common neighboring color
      const neighborColors = new Map();
      
      region.pixels.forEach(pixel => {
        const neighbors = [
          { x: pixel.x - 1, y: pixel.y },
          { x: pixel.x + 1, y: pixel.y },
          { x: pixel.x, y: pixel.y - 1 },
          { x: pixel.x, y: pixel.y + 1 }
        ];
        
        neighbors.forEach(neighbor => {
          if (neighbor.x >= 0 && neighbor.x < width && 
              neighbor.y >= 0 && neighbor.y < height) {
            const nIdx = neighbor.y * width + neighbor.x;
            const color = colorMap[nIdx];
            if (color !== undefined && color !== region.colorIndex) {
              neighborColors.set(color, (neighborColors.get(color) || 0) + 1);
            }
          }
        });
      });
      
      // Reassign to most common neighbor
      let mostCommonColor = region.colorIndex;
      let maxCount = 0;
      neighborColors.forEach((count, color) => {
        if (count > maxCount) {
          maxCount = count;
          mostCommonColor = color;
        }
      });
      
      // Reassign pixels
      if (mostCommonColor !== region.colorIndex) {
        region.pixels.forEach(pixel => {
          const idx = pixel.y * width + pixel.x;
          colorMap[idx] = mostCommonColor;
        });
        changed = true;
      }
    });
  }
  
  return colorMap;
}

/**
 * Detect edges between regions
 */
function detectRegionEdges(colorMap, width, height) {
  const edges = new Uint8ClampedArray(width * height);
  
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const currentColor = colorMap[idx];
      
      const neighbors = [
        { x: x - 1, y: y },
        { x: x + 1, y: y },
        { x: x, y: y - 1 },
        { x: x, y: y + 1 }
      ];
      
      let isEdge = false;
      for (const neighbor of neighbors) {
        if (neighbor.x >= 0 && neighbor.x < width && 
            neighbor.y >= 0 && neighbor.y < height) {
          const neighborIdx = neighbor.y * width + neighbor.x;
          const neighborColor = colorMap[neighborIdx];
          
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
 * Find all regions for each color
 */
function findAllRegions(colorMap, width, height, palette, minRegionSize) {
  const allRegions = [];
  
  palette.forEach((color, colorIndex) => {
    const colorNumber = colorIndex + 1;
    const components = findConnectedComponents(colorMap, width, height, colorIndex);
    
    components.forEach(component => {
      if (component.length >= minRegionSize) {
        const sumX = component.reduce((sum, p) => sum + p.x, 0);
        const sumY = component.reduce((sum, p) => sum + p.y, 0);
        const centerX = Math.round(sumX / component.length);
        const centerY = Math.round(sumY / component.length);
        
        allRegions.push({
          colorIndex,
          number: colorNumber,
          pixels: component,
          centerX,
          centerY
        });
      }
    });
  });
  
  return allRegions;
}

/**
 * Generate paint-by-number image
 */
export function generatePaintByNumber(image, difficulty = 'medium', customSettings = null) {
  return new Promise((resolve) => {
    const settings = getDifficultySettings(difficulty, customSettings);
    const previewCanvas = document.createElement('canvas');
    const projectCanvas = document.createElement('canvas');
    const debugCanvas = document.createElement('canvas');
    const previewCtx = previewCanvas.getContext('2d');
    const projectCtx = projectCanvas.getContext('2d');
    const debugCtx = debugCanvas.getContext('2d');
    
    // Set canvas size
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
    debugCanvas.width = width;
    debugCanvas.height = height;
    
    // Draw and process image
    previewCtx.drawImage(image, 0, 0, width, height);
    let imageData = previewCtx.getImageData(0, 0, width, height);
    
    // Apply strong blur for larger regions
    if (settings.blurRadius > 0) {
      imageData = applyStrongBlur(imageData, settings.blurRadius);
    }
    
    // Quantize colors
    const palette = quantizeColors(imageData, settings.colorCount);
    
    // Map pixels to palette
    const data = imageData.data;
    let colorMap = new Array(width * height);
    
    for (let i = 0; i < data.length; i += 4) {
      const pixel = {
        r: data[i],
        g: data[i + 1],
        b: data[i + 2]
      };
      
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
      
      const pixelIndex = i / 4;
      colorMap[pixelIndex] = nearestColorIndex;
    }
    
    // Remove thin regions
    if (settings.minRegionWidth > 0) {
      colorMap = removeThinRegions(colorMap, width, height, settings.minRegionWidth);
    }
    
    // Merge small regions
    if (settings.minRegionSize > 0) {
      colorMap = mergeSmallRegions(colorMap, width, height, palette, settings.minRegionSize);
    }
    
    // Create output image
    const outputData = new ImageData(width, height);
    const output = outputData.data;
    
    for (let i = 0; i < colorMap.length; i++) {
      const colorIndex = colorMap[i];
      if (colorIndex !== undefined && colorIndex < palette.length) {
        const color = palette[colorIndex];
        const idx = i * 4;
        output[idx] = color.r;
        output[idx + 1] = color.g;
        output[idx + 2] = color.b;
        output[idx + 3] = 255;
      }
    }
    
    previewCtx.putImageData(outputData, 0, 0);
    
    // Find all valid regions
    const regions = findAllRegions(colorMap, width, height, palette, settings.minRegionSize || 0);
    
    // Detect edges
    const edges = detectRegionEdges(colorMap, width, height);
    
    // Create valid region pixel set
    const validRegionPixels = new Set();
    regions.forEach(region => {
      region.pixels.forEach(pixel => {
        validRegionPixels.add(pixel.y * width + pixel.x);
      });
    });
    
    // Filter edges to only show boundaries between valid regions
    const filteredEdges = new Uint8ClampedArray(width * height);
    for (let i = 0; i < edges.length; i++) {
      if (edges[i] > 128 && validRegionPixels.has(i)) {
        const y = Math.floor(i / width);
        const x = i % width;
        const neighbors = [
          { x: x - 1, y: y },
          { x: x + 1, y: y },
          { x: x, y: y - 1 },
          { x: x, y: y + 1 }
        ];
        
        let isValidEdge = false;
        for (const neighbor of neighbors) {
          if (neighbor.x >= 0 && neighbor.x < width && 
              neighbor.y >= 0 && neighbor.y < height) {
            const nIdx = neighbor.y * width + neighbor.x;
            if (validRegionPixels.has(nIdx) && colorMap[nIdx] !== colorMap[i]) {
              isValidEdge = true;
              break;
            }
          }
        }
        
        filteredEdges[i] = isValidEdge ? 255 : 0;
      } else {
        filteredEdges[i] = 0;
      }
    }
    
    // Create preview image
    const previewImageData = previewCtx.getImageData(0, 0, width, height);
    const previewData = previewImageData.data;
    
    for (let i = 0; i < filteredEdges.length; i++) {
      if (filteredEdges[i] > 128) {
        const idx = i * 4;
        previewData[idx] = 0;
        previewData[idx + 1] = 0;
        previewData[idx + 2] = 0;
        previewData[idx + 3] = 255;
      }
    }
    
    previewCtx.putImageData(previewImageData, 0, 0);
    
    // Create project image (white background, black outlines, numbers)
    projectCtx.fillStyle = '#FFFFFF';
    projectCtx.fillRect(0, 0, width, height);
    
    const projectImageData = projectCtx.createImageData(width, height);
    const projectData = projectImageData.data;
    
    for (let i = 0; i < filteredEdges.length; i++) {
      if (filteredEdges[i] > 128) {
        const idx = i * 4;
        projectData[idx] = 0;
        projectData[idx + 1] = 0;
        projectData[idx + 2] = 0;
        projectData[idx + 3] = 255;
      } else {
        const idx = i * 4;
        projectData[idx] = 255;
        projectData[idx + 1] = 255;
        projectData[idx + 2] = 255;
        projectData[idx + 3] = 255;
      }
    }
    
    projectCtx.putImageData(projectImageData, 0, 0);
    
    // Draw numbers
    const fontSize = Math.max(14, Math.min(width, height) / 35);
    projectCtx.font = `bold ${fontSize}px Arial`;
    projectCtx.textAlign = 'center';
    projectCtx.textBaseline = 'middle';
    projectCtx.fillStyle = '#AAAAAA';
    
    function isPositionSafe(x, y, edges, width, height, safeRadius) {
      const centerX = Math.floor(x);
      const centerY = Math.floor(y);
      
      for (let dy = -safeRadius; dy <= safeRadius; dy++) {
        for (let dx = -safeRadius; dx <= safeRadius; dx++) {
          const checkX = centerX + dx;
          const checkY = centerY + dy;
          
          if (checkX < 0 || checkX >= width || checkY < 0 || checkY >= height) {
            continue;
          }
          
          const pixelIdx = checkY * width + checkX;
          if (pixelIdx >= 0 && pixelIdx < edges.length && edges[pixelIdx] > 128) {
            return false;
          }
        }
      }
      return true;
    }
    
    const safeRadius = Math.max(3, fontSize / 6);
    
    regions.forEach(region => {
      let x = region.centerX;
      let y = region.centerY;
      let foundGoodPosition = false;
      
      if (isPositionSafe(x, y, filteredEdges, width, height, safeRadius)) {
        foundGoodPosition = true;
      } else {
        const maxRadius = Math.min(width, height) / 3;
        const stepSize = Math.max(4, Math.min(width, height) / 80);
        let currentRadius = stepSize;
        let attempts = 0;
        const maxAttempts = 50;
        
        while (currentRadius < maxRadius && attempts < maxAttempts && !foundGoodPosition) {
          const pointsOnCircle = Math.max(12, Math.floor(2 * Math.PI * currentRadius / stepSize));
          for (let i = 0; i < pointsOnCircle; i++) {
            const angle = (i / pointsOnCircle) * Math.PI * 2;
            const testX = region.centerX + Math.cos(angle) * currentRadius;
            const testY = region.centerY + Math.sin(angle) * currentRadius;
            
            const boundedX = Math.max(0, Math.min(width - 1, Math.floor(testX)));
            const boundedY = Math.max(0, Math.min(height - 1, Math.floor(testY)));
            
            const isInRegion = region.pixels.some(p => p.x === boundedX && p.y === boundedY);
            
            if (isInRegion && isPositionSafe(boundedX, boundedY, filteredEdges, width, height, safeRadius)) {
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
      
      if (foundGoodPosition || region.pixels.length > 0) {
        projectCtx.fillText(region.number.toString(), x, y);
      }
    });
    
    // Create debug visualization
    const debugColors = regions.map((region, index) => {
      const hue = (index * 360 / Math.max(regions.length, 1)) % 360;
      const saturation = 70 + (index % 3) * 10;
      const value = 80 + (index % 2) * 15;
      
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
    
    const pixelToRegion = new Array(width * height).fill(-1);
    regions.forEach((region, regionIndex) => {
      region.pixels.forEach(pixel => {
        const idx = pixel.y * width + pixel.x;
        pixelToRegion[idx] = regionIndex;
      });
    });
    
    const debugImageData = debugCtx.createImageData(width, height);
    const debugData = debugImageData.data;
    
    for (let i = 0; i < pixelToRegion.length; i++) {
      const regionIndex = pixelToRegion[i];
      if (regionIndex >= 0 && regionIndex < debugColors.length) {
        const debugColor = debugColors[regionIndex];
        const idx = i * 4;
        debugData[idx] = debugColor.r;
        debugData[idx + 1] = debugColor.g;
        debugData[idx + 2] = debugColor.b;
        debugData[idx + 3] = 255;
      } else {
        const idx = i * 4;
        debugData[idx] = 255;
        debugData[idx + 1] = 255;
        debugData[idx + 2] = 255;
        debugData[idx + 3] = 255;
      }
    }
    
    debugCtx.putImageData(debugImageData, 0, 0);
    
    // Draw edges on debug
    for (let i = 0; i < filteredEdges.length; i++) {
      if (filteredEdges[i] > 128) {
        const y = Math.floor(i / width);
        const x = i % width;
        const idx = (y * width + x) * 4;
        debugData[idx] = 0;
        debugData[idx + 1] = 0;
        debugData[idx + 2] = 0;
        debugData[idx + 3] = 255;
      }
    }
    debugCtx.putImageData(debugImageData, 0, 0);
    
    // Draw numbers on debug
    debugCtx.font = `bold ${fontSize}px Arial`;
    debugCtx.textAlign = 'center';
    debugCtx.textBaseline = 'middle';
    debugCtx.fillStyle = '#000000';
    debugCtx.strokeStyle = '#FFFFFF';
    debugCtx.lineWidth = 3;
    
    regions.forEach(region => {
      let x = region.centerX;
      let y = region.centerY;
      let foundGoodPosition = false;
      
      if (isPositionSafe(x, y, filteredEdges, width, height, safeRadius)) {
        foundGoodPosition = true;
      } else {
        const maxRadius = Math.min(width, height) / 3;
        const stepSize = Math.max(4, Math.min(width, height) / 80);
        let currentRadius = stepSize;
        let attempts = 0;
        const maxAttempts = 50;
        
        while (currentRadius < maxRadius && attempts < maxAttempts && !foundGoodPosition) {
          const pointsOnCircle = Math.max(12, Math.floor(2 * Math.PI * currentRadius / stepSize));
          for (let i = 0; i < pointsOnCircle; i++) {
            const angle = (i / pointsOnCircle) * Math.PI * 2;
            const testX = region.centerX + Math.cos(angle) * currentRadius;
            const testY = region.centerY + Math.sin(angle) * currentRadius;
            
            const boundedX = Math.max(0, Math.min(width - 1, Math.floor(testX)));
            const boundedY = Math.max(0, Math.min(height - 1, Math.floor(testY)));
            
            const isInRegion = region.pixels.some(p => p.x === boundedX && p.y === boundedY);
            
            if (isInRegion && isPositionSafe(boundedX, boundedY, filteredEdges, width, height, safeRadius)) {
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
      
      if (foundGoodPosition || region.pixels.length > 0) {
        debugCtx.strokeText(region.number.toString(), x, y);
        debugCtx.fillText(region.number.toString(), x, y);
      }
    });
    
    // Convert to images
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
          previewImage,
          projectImage,
          debugImage,
          palette: palette.map((color, index) => ({
            id: index + 1,
            number: index + 1,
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

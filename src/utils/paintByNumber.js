/**
 * Paint-by-Number Generator
 * Converts an image to a paint-by-number pattern
 */

/**
 * Get difficulty settings based on level
 */
export function getDifficultySettings(difficulty) {
  const settings = {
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
 * Generate paint-by-number image
 */
export function generatePaintByNumber(image, difficulty = 'medium') {
  return new Promise((resolve) => {
    const settings = getDifficultySettings(difficulty);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    // Set canvas size (max 800px for performance)
    const maxSize = 800;
    let width = image.width;
    let height = image.height;
    
    if (width > maxSize || height > maxSize) {
      const scale = maxSize / Math.max(width, height);
      width = Math.round(width * scale);
      height = Math.round(height * scale);
    }
    
    canvas.width = width;
    canvas.height = height;
    
    // Draw image to canvas
    ctx.drawImage(image, 0, 0, width, height);
    let imageData = ctx.getImageData(0, 0, width, height);
    
    // Apply blur if needed
    if (settings.blurRadius > 0) {
      imageData = applyBlur(imageData, settings.blurRadius);
    }
    
    // Quantize colors
    const palette = quantizeColors(imageData, settings.colorCount);
    
    // Map pixels to palette
    const data = imageData.data;
    const outputData = new ImageData(width, height);
    const output = outputData.data;
    
    for (let i = 0; i < data.length; i += 4) {
      const pixel = {
        r: data[i],
        g: data[i + 1],
        b: data[i + 2]
      };
      
      const color = mapToPalette(pixel, palette);
      output[i] = color.r;
      output[i + 1] = color.g;
      output[i + 2] = color.b;
      output[i + 3] = 255;
    }
    
    ctx.putImageData(outputData, 0, 0);
    
    // Detect edges
    const edges = detectEdges(outputData, settings.edgeThreshold);
    
    // Draw edges on top
    const edgeImageData = ctx.getImageData(0, 0, width, height);
    const edgeData = edgeImageData.data;
    
    for (let i = 0; i < edges.length; i++) {
      if (edges[i] > 128) {
        const idx = i * 4;
        edgeData[idx] = 0;     // R
        edgeData[idx + 1] = 0; // G
        edgeData[idx + 2] = 0; // B
        edgeData[idx + 3] = 255; // A
      }
    }
    
    ctx.putImageData(edgeImageData, 0, 0);
    
    // Convert canvas to image
    const resultImage = new Image();
    resultImage.src = canvas.toDataURL();
    
    resultImage.onload = () => {
      resolve({
        image: resultImage,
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
    };
  });
}


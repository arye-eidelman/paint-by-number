# Paint by Number Generator

A React application that converts any image into a paint-by-number project. Upload an image, choose a difficulty level, and generate a printable paint-by-number pattern with a color palette.

## Features

- 🖼️ **Image Upload**: Upload any image file (JPG, PNG, etc.)
- 🎚️ **Difficulty Levels**: Choose from Easy (8 colors), Medium (16 colors), or Hard (32 colors)
- 🎨 **Color Quantization**: Automatically reduces image colors to match difficulty level
- ✏️ **Edge Detection**: Creates clear outlines for each color region
- 📋 **Color Palette**: Displays all colors with hex codes and RGB values
- 💾 **Download**: Save your paint-by-number image

## Getting Started

### Prerequisites

- Node.js (v16 or higher)
- npm or yarn

### Installation

1. Install dependencies:
```bash
npm install
```

2. Start the development server:
```bash
npm run dev
```

3. Open your browser and navigate to `http://localhost:5173`

### Building for Production

```bash
npm run build
```

The built files will be in the `dist` directory.

## How It Works

1. **Upload an Image**: Click the upload area and select an image file
2. **Choose Difficulty**: Select Easy, Medium, or Hard based on your preference
   - **Easy**: 8 colors, more blur, simpler edges
   - **Medium**: 16 colors, moderate detail
   - **Hard**: 32 colors, high detail, sharp edges
3. **Generate**: Click "Generate Paint-by-Number" to process your image
4. **Download**: Save the result and use the color palette to paint!

## Technology Stack

- React 18
- Vite
- Canvas API for image processing
- Custom color quantization algorithm (K-means clustering)
- Sobel operator for edge detection

## License

MIT


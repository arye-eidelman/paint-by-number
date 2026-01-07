import { useState, useEffect } from 'react'
import './App.css'
import { generatePaintByNumber, DIFFICULTY_SETTINGS } from './utils/paintByNumber'

function App() {
  const [uploadedImage, setUploadedImage] = useState(null)
  const [difficulty, setDifficulty] = useState('medium')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [debugMode, setDebugMode] = useState(true)
  
  // Debug mode parameters
  const [debugColorCount, setDebugColorCount] = useState(16)
  const [debugBlurRadius, setDebugBlurRadius] = useState(4)
  const [debugEdgeThreshold, setDebugEdgeThreshold] = useState(0.25)
  const [debugMinRegionSize, setDebugMinRegionSize] = useState(80)
  const [debugMinRegionWidth, setDebugMinRegionWidth] = useState(8)
  
  // Update debug sliders when difficulty changes
  useEffect(() => {
    if (difficulty && DIFFICULTY_SETTINGS[difficulty]) {
      const settings = DIFFICULTY_SETTINGS[difficulty]
      setDebugColorCount(settings.colorCount)
      setDebugBlurRadius(settings.blurRadius)
      setDebugEdgeThreshold(settings.edgeThreshold)
      setDebugMinRegionSize(settings.minRegionSize || 0)
      setDebugMinRegionWidth(settings.minRegionWidth || 0)
    }
  }, [difficulty])

  const handleImageUpload = (event) => {
    const file = event.target.files[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setError('Please upload a valid image file')
      return
    }

    setError(null)
    const reader = new FileReader()
    reader.onload = (e) => {
      const img = new Image()
      img.onload = () => {
        setUploadedImage(img)
        setResult(null)
      }
      img.src = e.target.result
    }
    reader.readAsDataURL(file)
  }

  const handleGenerate = async () => {
    if (!uploadedImage) {
      setError('Please upload an image first')
      return
    }

    setLoading(true)
    setError(null)

    try {
      // If debug mode is on, use slider values instead of difficulty preset
      let customSettings = null
      if (debugMode) {
        customSettings = {
          colorCount: debugColorCount,
          blurRadius: debugBlurRadius,
          edgeThreshold: debugEdgeThreshold,
          minRegionSize: debugMinRegionSize,
          minRegionWidth: debugMinRegionWidth
        }
      }
      
      const paintByNumber = await generatePaintByNumber(uploadedImage, difficulty, customSettings)
      setResult(paintByNumber)
    } catch (err) {
      setError('Failed to generate paint-by-number. Please try again.')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleDownload = (imageType) => {
    if (!result) return

    let image, filename
    if (imageType === 'preview') {
      image = result.previewImage
      filename = 'paint-by-number-preview.png'
    } else if (imageType === 'project') {
      image = result.projectImage
      filename = 'paint-by-number-project.png'
    } else if (imageType === 'debug') {
      image = result.debugImage
      filename = 'paint-by-number-debug.png'
    } else {
      return
    }

    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    canvas.width = image.width
    canvas.height = image.height
    ctx.drawImage(image, 0, 0)
    
    const link = document.createElement('a')
    link.download = filename
    link.href = canvas.toDataURL()
    link.click()
  }

  return (
    <div className="app">
      <header className="header">
        <h1>🎨 Paint by Number Generator</h1>
        <p>Upload an image and create your own paint-by-number project!</p>
        <label className="debug-toggle-header">
          <input
            type="checkbox"
            checked={debugMode}
            onChange={(e) => setDebugMode(e.target.checked)}
          />
          <span>Debug Mode</span>
        </label>
      </header>

      <div className="container">
        <div className="upload-section">
          <div className="card">
            <h2>1. Upload Image</h2>
            <div className="upload-area">
              <input
                type="file"
                id="image-upload"
                accept="image/*"
                onChange={handleImageUpload}
                className="file-input"
              />
              <label htmlFor="image-upload" className="upload-label">
                {uploadedImage ? (
                  <div className="preview-container">
                    <img
                      src={uploadedImage.src}
                      alt="Uploaded"
                      className="preview-image"
                    />
                    <span className="change-image">Click to change image</span>
                  </div>
                ) : (
                  <div className="upload-placeholder">
                    <svg
                      width="64"
                      height="64"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="17 8 12 3 7 8" />
                      <line x1="12" y1="3" x2="12" y2="15" />
                    </svg>
                    <p>Click to upload an image</p>
                  </div>
                )}
              </label>
            </div>
          </div>

          <div className="card">
            <h2>2. Choose Difficulty</h2>
            <div className="difficulty-selector">
              {['beginner', 'easy', 'medium', 'hard'].map((level) => (
                <button
                  key={level}
                  className={`difficulty-btn ${difficulty === level ? 'active' : ''}`}
                  onClick={() => setDifficulty(level)}
                >
                  <span className="difficulty-label">{level}</span>
                  <span className="difficulty-info">
                    {level === 'beginner' && '5 colors'}
                    {level === 'easy' && '8 colors'}
                    {level === 'medium' && '16 colors'}
                    {level === 'hard' && '32 colors'}
                  </span>
                </button>
              ))}
            </div>
            
            {debugMode && (
              <div className="debug-controls">
                <div className="debug-slider-group">
                  <label className="debug-slider-label">
                    <span>Color Count: {debugColorCount}</span>
                    <input
                      type="range"
                      min="3"
                      max="64"
                      value={debugColorCount}
                      onChange={(e) => setDebugColorCount(parseInt(e.target.value))}
                      className="debug-slider"
                    />
                  </label>
                </div>
                
                <div className="debug-slider-group">
                  <label className="debug-slider-label">
                    <span>Blur Radius: {debugBlurRadius}</span>
                    <input
                      type="range"
                      min="0"
                      max="10"
                      value={debugBlurRadius}
                      onChange={(e) => setDebugBlurRadius(parseInt(e.target.value))}
                      className="debug-slider"
                    />
                  </label>
                </div>
                
                <div className="debug-slider-group">
                  <label className="debug-slider-label">
                    <span>Edge Threshold: {debugEdgeThreshold.toFixed(2)}</span>
                    <input
                      type="range"
                      min="0.05"
                      max="0.5"
                      step="0.01"
                      value={debugEdgeThreshold}
                      onChange={(e) => setDebugEdgeThreshold(parseFloat(e.target.value))}
                      className="debug-slider"
                    />
                  </label>
                </div>
                
                <div className="debug-slider-group">
                  <label className="debug-slider-label">
                    <span>Min Region Size: {debugMinRegionSize}</span>
                    <input
                      type="range"
                      min="0"
                      max="500"
                      step="10"
                      value={debugMinRegionSize}
                      onChange={(e) => setDebugMinRegionSize(parseInt(e.target.value))}
                      className="debug-slider"
                    />
                  </label>
                </div>
                
                <div className="debug-slider-group">
                  <label className="debug-slider-label">
                    <span>Min Region Width: {debugMinRegionWidth}</span>
                    <input
                      type="range"
                      min="0"
                      max="30"
                      step="1"
                      value={debugMinRegionWidth}
                      onChange={(e) => setDebugMinRegionWidth(parseInt(e.target.value))}
                      className="debug-slider"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>

          <div className="card">
            <button
              className="generate-btn"
              onClick={handleGenerate}
              disabled={!uploadedImage || loading}
            >
              {loading ? 'Generating...' : 'Generate Paint-by-Number'}
            </button>
          </div>
        </div>

        {error && (
          <div className="error-message">
            {error}
          </div>
        )}

        {result && (
          <div className="result-section">
            <div className="card result-card">
              <div className="result-header">
                <h2>Your Paint-by-Number Project</h2>
              </div>
              
              <div className="images-container">
                <div className="image-card">
                  <h3>Preview Image</h3>
                  <p className="image-description">Color preview of your paint-by-number</p>
                  <div className="result-image-container">
                    <img
                      src={result.previewImage.src}
                      alt="Paint by Number Preview"
                      className="result-image"
                    />
                  </div>
                  <button 
                    className="download-btn" 
                    onClick={() => handleDownload('preview')}
                  >
                    Download Preview
                  </button>
                </div>

                <div className="image-card">
                  <h3>Paint Project</h3>
                  <p className="image-description">Print this image and paint by numbers</p>
                  <div className="result-image-container">
                    <img
                      src={result.projectImage.src}
                      alt="Paint by Number Project"
                      className="result-image"
                    />
                  </div>
                  <button 
                    className="download-btn download-primary" 
                    onClick={() => handleDownload('project')}
                  >
                    Download Project
                  </button>
                </div>
              </div>

              {debugMode && result.debugImage && (
                <div className="debug-section">
                  <div className="image-card debug-card">
                    <h3>Debug View - Region Visualization</h3>
                    <p className="image-description">
                      Each color region is shown with a distinct color to help visualize how areas are detected
                    </p>
                    <div className="result-image-container">
                      <img
                        src={result.debugImage.src}
                        alt="Debug Region Visualization"
                        className="result-image"
                      />
                    </div>
                    <button 
                      className="download-btn" 
                      onClick={() => handleDownload('debug')}
                    >
                      Download Debug Image
                    </button>
                  </div>
                </div>
              )}

              <div className="color-palette-section">
                <h3>Color Palette ({result.palette.length} colors)</h3>
                <p className="palette-description">
                  Match the numbers in your paint project with these colors
                </p>
                <div className="colors-grid">
                  {result.palette.map((color) => (
                    <div key={color.id} className="color-item">
                      <div
                        className="color-swatch"
                        style={{ backgroundColor: color.hex }}
                      />
                      <div className="color-info">
                        <span className="color-number">Color #{color.number}</span>
                        <span className="color-hex">{color.hex}</span>
                        <span className="color-rgb">
                          RGB({color.r}, {color.g}, {color.b})
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default App


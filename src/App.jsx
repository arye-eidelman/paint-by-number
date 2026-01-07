import { useState } from 'react'
import './App.css'
import { generatePaintByNumber } from './utils/paintByNumber'

function App() {
  const [uploadedImage, setUploadedImage] = useState(null)
  const [difficulty, setDifficulty] = useState('medium')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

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
      const paintByNumber = await generatePaintByNumber(uploadedImage, difficulty)
      setResult(paintByNumber)
    } catch (err) {
      setError('Failed to generate paint-by-number. Please try again.')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleDownload = () => {
    if (!result) return

    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    canvas.width = result.image.width
    canvas.height = result.image.height
    ctx.drawImage(result.image, 0, 0)
    
    const link = document.createElement('a')
    link.download = 'paint-by-number.png'
    link.href = canvas.toDataURL()
    link.click()
  }

  return (
    <div className="app">
      <header className="header">
        <h1>🎨 Paint by Number Generator</h1>
        <p>Upload an image and create your own paint-by-number project!</p>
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
              {['easy', 'medium', 'hard'].map((level) => (
                <button
                  key={level}
                  className={`difficulty-btn ${difficulty === level ? 'active' : ''}`}
                  onClick={() => setDifficulty(level)}
                >
                  <span className="difficulty-label">{level}</span>
                  <span className="difficulty-info">
                    {level === 'easy' && '8 colors'}
                    {level === 'medium' && '16 colors'}
                    {level === 'hard' && '32 colors'}
                  </span>
                </button>
              ))}
            </div>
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
                <button className="download-btn" onClick={handleDownload}>
                  Download Image
                </button>
              </div>
              
              <div className="result-content">
                <div className="result-image-container">
                  <img
                    src={result.image.src}
                    alt="Paint by Number"
                    className="result-image"
                  />
                </div>

                <div className="color-palette">
                  <h3>Color Palette ({result.palette.length} colors)</h3>
                  <div className="colors-grid">
                    {result.palette.map((color) => (
                      <div key={color.id} className="color-item">
                        <div
                          className="color-swatch"
                          style={{ backgroundColor: color.hex }}
                        />
                        <div className="color-info">
                          <span className="color-number">#{color.id}</span>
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
          </div>
        )}
      </div>
    </div>
  )
}

export default App


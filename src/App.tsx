import { useRef, useState } from 'react'
import './App.css'

function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  return (
    <div>
      <header className="site-header">
        <div className="wordmark" aria-label="Mine Idle">
          <span aria-hidden="true">[G]</span>
          <span>Mine Idle</span>
        </div>
      </header>

      <main className="game-stage" aria-label="Mine Idle game">
        <canvas
          ref={canvasRef}
          className="game-canvas"
          width="1280"
          height="720"
          aria-label="Game canvas"
        />

      </main>

      <footer className="site-footer">
        <p>© 2026 Mine Idle</p>
        <p>Support / Links</p>
      </footer>
    </div>
  )
}

export default App

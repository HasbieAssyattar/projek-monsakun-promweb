// Titik masuk utama aplikasi React
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// Pasang komponen App ke elemen #root pada index.html dengan StrictMode untuk deteksi bug dev
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

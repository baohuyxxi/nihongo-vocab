import { initializeJapaneseFont } from './contexts/japaneseFont'
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css' // Tailwind CSS

initializeJapaneseFont()

ReactDOM.createRoot(document.getElementById('root')).render(
  <App />
)

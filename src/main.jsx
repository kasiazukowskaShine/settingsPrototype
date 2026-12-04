import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import App from './App.jsx'

// Show a scrollbar only while its element is scrolling (styles.css hides the thumb otherwise)
const scrollTimers = new WeakMap()
document.addEventListener(
  'scroll',
  (e) => {
    const el = e.target === document ? document.documentElement : e.target
    if (!(el instanceof Element)) return
    el.classList.add('is-scrolling')
    clearTimeout(scrollTimers.get(el))
    scrollTimers.set(el, setTimeout(() => el.classList.remove('is-scrolling'), 900))
  },
  { capture: true, passive: true }
)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
)

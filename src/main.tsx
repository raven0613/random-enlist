import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './service/combat/skills/validatedActiveSkillDefinitions.ts'
import App from './App.tsx'
import {
  SaveBootstrap,
} from './components/save/SaveBootstrap.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SaveBootstrap>
      <App />
    </SaveBootstrap>
  </StrictMode>,
)

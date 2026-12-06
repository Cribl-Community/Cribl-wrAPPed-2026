// THROWAWAY PROTOTYPE wiring (2026-12-04): renders the click-through preview instead of the scaffold App.
// To revert, restore the original imports below and render <App /> again.
//
// Original scaffold:
//   import '@capra/theme/base.css'
//   import '@capra/core/styles.css'
//   import '@capra/icons/styles.css'
//   import App from './App'
//   import './App.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import Prototype from './prototype/Prototype'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Prototype />
  </StrictMode>,
)

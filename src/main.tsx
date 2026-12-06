import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Fonts: @fontsource imports go here once the four packages are installed (see Task 16 report).
import './styles/tokens.css';
import './styles/base.css';
import App from './App';

// Dark only and Cribl-branded (owner override): no theme bridge.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Fonts: @fontsource imports go here once the four packages are installed (see Task 16 report).
import '@fontsource/wix-madefor-display/700.css';
import '@fontsource/wix-madefor-display/800.css';
import '@fontsource/wix-madefor-text/400.css';
import '@fontsource/wix-madefor-text/600.css';
import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/600.css';
import '@fontsource/source-code-pro/500.css';
import './styles/tokens.css';
import './styles/base.css';
import App from './App';

// Dark only and Cribl-branded (owner override): no theme bridge.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

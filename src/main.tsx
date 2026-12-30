import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/manrope';
import '@fontsource-variable/newsreader';
import '@fontsource/caveat/400.css';
import './styles/base.css';
import './styles/landing.css';
import './styles/editor.css';
import './styles/panels.css';
import './styles/tabs.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

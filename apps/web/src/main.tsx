import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { fetchFrom, setDataLoader } from '@ctf/engine';
import './index.css';
import App from './App.tsx';

setDataLoader(fetchFrom(import.meta.env.BASE_URL));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <App />
    </BrowserRouter>
  </StrictMode>,
);

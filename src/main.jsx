import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.jsx';
import './index.css';
import { usePlaygroundStore } from './store/usePlaygroundStore.js';

usePlaygroundStore.getState().loadSavedSession();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

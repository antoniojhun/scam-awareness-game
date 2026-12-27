import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { brand } from './config/brand';
import App from './App';
import { createDeviceStore } from './storage/device';
import './styles/base.css';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('The app root element is missing.');
}

function deviceStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

document.title = brand.productName;
const store = createDeviceStore(deviceStorage());

createRoot(rootElement).render(
  <StrictMode>
    <App store={store} initial={store.load()} />
  </StrictMode>,
);

import ReactDOM from 'react-dom/client';
import React from 'react';
import App from './App.jsx';
import './index.css';
import './common/services/api/interceptors.js';
import { i18nReady } from './i18n.js';

const renderApp = () => {
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
};

// A failed language download still renders the app; components carry Turkish default texts.
i18nReady.then(renderApp, renderApp);

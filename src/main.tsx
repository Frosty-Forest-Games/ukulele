import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider, createHashRouter } from 'react-router-dom';
import App from './App';
import { startSync } from './lib/syncClient';
import './styles.css';

// A "data router": it can hold back a page change (e.g. leaving the editor
// with unsaved changes), including the browser's Back button and swipe-back.
startSync();

const router = createHashRouter([{ path: '*', element: <App /> }]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);

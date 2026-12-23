import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './simple.css';
import { Simple } from './Simple';

const root = document.createElement('div');
document.body.prepend(root);
createRoot(root).render(<StrictMode><Simple /></StrictMode>);

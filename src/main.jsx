import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
function App(){ return <main className="app"><iframe title="Wedding invitation" src="/invitation.html" /></main> }
createRoot(document.getElementById('root')).render(<App/>);

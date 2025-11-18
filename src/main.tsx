import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// import './index.css'
import App from './App.tsx'
import { ServiceProvider } from './logiclib/serviceProvider.ts';

// TODO: .env file
ServiceProvider.defaultConfig = { api: { baseUrl: "https://localhost:7206" }}; // http://localhost:5203

createRoot(document.getElementById('root')!).render(
  // <StrictMode>
  //   <App />
  // </StrictMode>
  <App />
  ,
)

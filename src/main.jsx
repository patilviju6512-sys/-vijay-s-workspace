import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

class AppErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error('Webora render error:', error, info); }
  render() {
    if (this.state.error) {
      return React.createElement('main', {
        style: { minHeight:'100vh', display:'grid', placeItems:'center', padding:'24px', background:'#090d19', color:'#eef0fa', fontFamily:'Arial,sans-serif' }
      }, React.createElement('section', {
        style: { maxWidth:'520px', padding:'24px', border:'1px solid #39415a', borderRadius:'14px', background:'#101626' }
      },
        React.createElement('h1', null, 'Webora could not load'),
        React.createElement('p', { style:{color:'#aab3c8',lineHeight:1.6} }, 'A browser error stopped the page from opening. Please refresh once. If it continues, send this error code to support:'),
        React.createElement('code', { style:{color:'#f5b9b9',wordBreak:'break-word'} }, String(this.state.error?.message || 'Unknown render error').slice(0,300))
      ));
    }
    return this.props.children;
  }
}

const rootElement = document.getElementById('root');
if (rootElement) {
  try {
    createRoot(rootElement).render(
      React.createElement(AppErrorBoundary, null,
        React.createElement(React.StrictMode, null, React.createElement(App))
      )
    );
  } catch (error) {
    rootElement.innerHTML = '<main style="min-height:100vh;display:grid;place-items:center;padding:24px;background:#090d19;color:#eef0fa;font-family:Arial,sans-serif"><section><h1>Webora could not start</h1><p>Please refresh and try again.</p></section></main>';
    console.error('Webora startup error:', error);
  }
}

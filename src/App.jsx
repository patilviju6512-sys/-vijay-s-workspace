import { useState } from 'react';
import {
  Sparkles, LayoutDashboard, Compass, Crown, Settings, Search,
  Menu, X, ArrowUpRight, WandSparkles, FileText, Image, Code2,
  MessageSquare, Zap, ShieldCheck, Check, Lock, ChevronRight
} from 'lucide-react';

const tools = [
  { name: 'AI Chat', detail: 'Ask questions and brainstorm ideas', icon: MessageSquare, tag: 'Popular', color: 'violet' },
  { name: 'Writing Assistant', detail: 'Create clear content in seconds', icon: FileText, tag: 'Free', color: 'blue' },
  { name: 'Image Studio', detail: 'Turn creative ideas into visuals', icon: Image, tag: 'Pro', color: 'pink', locked: true },
  { name: 'Code Helper', detail: 'Understand and improve your code', icon: Code2, tag: 'Free', color: 'green' },
  { name: 'Smart Research', detail: 'Organize topics and key findings', icon: Compass, tag: 'Pro', color: 'orange', locked: true },
  { name: 'Idea Generator', detail: 'Find fresh ideas for your next project', icon: WandSparkles, tag: 'Free', color: 'cyan' },
];

function App() {
  const [page, setPage] = useState('Overview');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [plan, setPlan] = useState('Free');

  const nav = [
    { label: 'Overview', icon: LayoutDashboard },
    { label: 'Explore tools', icon: Compass },
    { label: 'Plans & billing', icon: Crown },
    { label: 'Settings', icon: Settings },
  ];
  const visibleTools = tools.filter(t => (t.name + ' ' + t.detail).toLowerCase().includes(query.toLowerCase()));

  function choose(label) {
    setPage(label);
    setMobileOpen(false);
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="brand"><span className="brand-mark"><Sparkles size={20}/></span><span>webora</span><button className="close-menu" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X/></button></div>
        <div className="workspace-label">WORKSPACE</div>
        <nav>{nav.map(item => <button key={item.label} className={page === item.label ? 'nav-item active' : 'nav-item'} onClick={() => choose(item.label)}><item.icon size={18}/><span>{item.label}</span>{item.label === 'Plans & billing' && <span className="nav-new">NEW</span>}</button>)}</nav>
        <div className="sidebar-bottom"><div className="upgrade-card"><div className="upgrade-icon"><Crown size={18}/></div><strong>Unlock more with Pro</strong><p>Get access to advanced tools and more usage.</p><button onClick={() => choose('Plans & billing')}>Explore plans <ArrowUpRight size={15}/></button></div><div className="profile"><div className="avatar">W</div><div><strong>Welcome</strong><small>Free workspace</small></div><Settings size={17}/></div></div>
      </aside>

      {mobileOpen && <button className="scrim" onClick={() => setMobileOpen(false)} aria-label="Close navigation"/>}
      <main className="main">
        <header className="topbar"><button className="menu-button" onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu/></button><div className="breadcrumb">Workspace <ChevronRight size={14}/> <strong>{page}</strong></div><div className="top-actions"><span className="plan-pill"><Zap size={14}/> Free plan</span><div className="avatar small">W</div></div></header>
        <div className="content">
          {page === 'Overview' && <>
            <section className="welcome-row"><div><div className="eyebrow"><span className="live-dot"/> YOUR AI WORKSPACE</div><h1>Make room for <span>big ideas.</span></h1><p className="subtitle">Your creative workspace is ready. What would you like to make today?</p></div><div className="welcome-art"><div className="orb orb-one"/><div className="orb orb-two"/><Sparkles size={46}/></div></section>
            <section className="stats-grid"><div className="stat-card"><span>Current plan</span><strong>Free</strong><small>You're just getting started</small></div><div className="stat-card"><span>AI tools</span><strong>6</strong><small>Explore your workspace</small></div><div className="stat-card"><span>Workspace status</span><strong className="status"><i/> Active</strong><small>Ready when you are</small></div></section>
            <section className="section-head"><div><h2>Explore AI tools</h2><p>Pick a tool and turn your next idea into something real.</p></div><button className="text-button" onClick={() => choose('Explore tools')}>View all <ArrowUpRight size={16}/></button></section>
            <div className="tool-grid">{tools.slice(0, 4).map(tool => <ToolCard key={tool.name} tool={tool} onClick={() => choose('Explore tools')}/>)}</div>
            <section className="banner"><div className="banner-icon"><Crown size={22}/></div><div><span className="banner-kicker">WEBORA PRO</span><h2>Take your ideas further.</h2><p>Unlock advanced tools and a more powerful creative workflow.</p></div><button onClick={() => choose('Plans & billing')}>See plans <ArrowUpRight size={16}/></button></section>
          </>}

          {page === 'Explore tools' && <><div className="page-heading"><div className="eyebrow">YOUR TOOLKIT</div><h1>Explore <span>AI tools.</span></h1><p className="subtitle">Find the right tool for whatever you're working on.</p></div><div className="search-box"><Search size={18}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search tools..." /></div><div className="tool-grid">{visibleTools.map(tool => <ToolCard key={tool.name} tool={tool} onClick={() => tool.locked ? choose('Plans & billing') : window.alert(`${tool.name} is part of the prototype. AI service connection is the next integration step.`)}/>)}</div></>}

          {page === 'Plans & billing' && <><div className="page-heading"><div className="eyebrow">SIMPLE PRICING</div><h1>Choose your <span>workspace.</span></h1><p className="subtitle">Start free and upgrade when you need more power.</p></div><div className="pricing-grid"><div className="price-card"><span className="price-label">STARTER</span><h2>Free</h2><p className="price-desc">For exploring what's possible.</p><div className="price">$0 <small>/ forever</small></div><ul><li><Check/> Access to selected AI tools</li><li><Check/> Standard usage limits</li><li><Check/> Community support</li></ul><button className="outline-btn" onClick={() => setPlan('Free')}>{plan === 'Free' ? 'Current plan' : 'Select Free'}</button></div><div className="price-card featured"><div className="popular">MOST POPULAR</div><span className="price-label">WEBORA PRO</span><h2>Pro</h2><p className="price-desc">For people ready to do more.</p><div className="price">Coming soon <small/></div><ul><li><Check/> Advanced AI tools</li><li><Check/> Higher usage limits</li><li><Check/> Priority support</li></ul><button className="primary-btn" onClick={() => window.alert('Paid plans are not active yet. Payment setup is a future integration.')}>Pro coming soon <ArrowUpRight size={16}/></button></div></div><p className="fine-print"><ShieldCheck size={15}/> Payments and subscriptions are not enabled in this prototype.</p></>}

          {page === 'Settings' && <><div className="page-heading"><div className="eyebrow">PREFERENCES</div><h1>Workspace <span>settings.</span></h1><p className="subtitle">Manage your Webora workspace preferences.</p></div><div className="settings-card"><div><strong>Account</strong><p>Account sign-in and profile management will be available after authentication is connected.</p></div><Lock size={19}/></div><div className="settings-card"><div><strong>Security</strong><p>Secure authentication and account protection are planned for the next phase.</p></div><ShieldCheck size={19}/></div></>}
        </div>
        <footer>© 2027 Webora <span>Built for curious minds.</span></footer>
      </main>
    </div>
  );
}

function ToolCard({ tool, onClick }) {
  const Icon = tool.icon;
  return <button className="tool-card" onClick={onClick}><div className={`tool-icon ${tool.color}`}><Icon size={21}/></div><div className="tool-copy"><div className="tool-title">{tool.name}{tool.locked && <Lock size={13}/>}</div><p>{tool.detail}</p></div><span className={tool.tag === 'Pro' ? 'tag pro' : 'tag'}>{tool.tag}</span><ArrowUpRight className="tool-arrow" size={17}/></button>;
}

export default App;
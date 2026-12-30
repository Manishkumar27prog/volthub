import { useEffect, useMemo, useState } from 'react'
import { api } from './api'
const rupees = value => '₹' + Number(value).toLocaleString('en-IN')
const date = value => new Date(value).toLocaleString()
const categories = ['All', 'Portable', 'Electric Vehicle', 'Energy Storage']
const productColor = category => category === 'Portable' ? 'portable' : category === 'Electric Vehicle' ? 'mobility' : 'storage'
const initialChat = { role:'assistant', text:'Hi! Ask about VoltHub’s demonstration products, features, warranties or how to use this site.' }

function ProductCard({ product, onView, onAdd, onCompare, compared }) {
  return <article className="product card">
    <button className={'product-visual ' + productColor(product.category)} onClick={() => onView(product)} aria-label={'View ' + product.name}>
      <span className="pack"><i/><i/><i/><i/></span>
    </button>
    <div className="product-body">
      <div className="eyebrow">{product.category}</div>
      <button className="product-name" onClick={() => onView(product)}>{product.name}</button>
      <p>{product.description}</p>
      <div className="price">{rupees(product.price)}</div>
      <div className="card-actions">
        <button className="primary" onClick={() => onAdd(product.id)}>Add to demo cart</button>
        <button className={'secondary ' + (compared ? 'selected':'')} onClick={() => onCompare(product.id)} aria-pressed={compared}>{compared?'✓ Compare':'Compare'}</button>
      </div>
    </div>
  </article>
}

function AuthForm({ onSubmit, pending, error }) {
  const [register, setRegister] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  function submit(event) {
    event.preventDefault()
    onSubmit(register, register ? {name,email,password} : {email,password})
  }
  return <div className="card form-card">
    <span className="eyebrow">Customer account</span>
    <h2>{register ? 'Create your demo account':'Welcome back'}</h2>
    <p>Use a demonstration email and password. Do not enter sensitive or payment information.</p>
    <form onSubmit={submit}>
      {register && <label>Name<input required minLength={2} maxLength={60} value={name} onChange={e=>setName(e.target.value)}/></label>}
      <label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} /></label>
      <label>Password<input type="password" required minLength={register?8:1} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary full" disabled={pending}>{pending?'Please wait…':register?'Create account':'Sign in'}</button>
    </form>
    <button className="text-button" onClick={()=>setRegister(!register)}>
      {register?'Already registered? Sign in':'New here? Create an account'}
    </button>
  </div>
}

function Chat({ open, onClose }) {
  const [moves, setMoves] = useState([initialChat])
  const [question,setQuestion] = useState('')
  const [busy,setBusy] = useState(false)
  async function send(text) {
    const q = text.trim()
    if (!q || busy) return
    setQuestion('')
    setMoves(m=>[...m,{role:'user',text:q}])
    setBusy(true)
    try {
      const result=await api('/chat',{method:'POST',body:{question:q}})
      setMoves(m=>[...m,{role:'assistant',text:result.answer,mode:result.mode,sources:result.sources,note:result.note}])
    } catch (e) {
      setMoves(m=>[...m,{role:'assistant',text:'I could not reach the backend. Please try again.'}])
    } finally { setBusy(false) }
  }
  if (!open) return null
  return <aside className="chat-panel" aria-label="Catalogue assistant">
    <div className="chat-header"><div><strong>VoltHub assistant</strong><small>Product information</small></div><button aria-label="Close assistant" onClick={onClose}>×</button></div>
    <div className="chat-messages" aria-live="polite">
      {moves.map((m,i)=><div key={i} className={'message '+m.role}>
        {m.text}
        {m.mode && <small>{m.mode==='llm'?'Local LLM answer':'Catalogue answer (no LLM)'}</small>}
        {m.sources && <small>Source: {m.sources.join(', ')}</small>}
        {m.note && <small>{m.note}</small>}
      </div>)}
      {busy && <div className="message assistant">Looking up information…</div>}
    </div>
    <div className="chat-suggestions">
      {['VoltGo 20 features','What is SoC?','How do I contact support?'].map(q=><button key={q} onClick={()=>send(q)} disabled={busy}>{q}</button>)}
    </div>
    <form className="chat-form" onSubmit={e=>{e.preventDefault();send(question)}}>
      <input aria-label="Message" placeholder="Ask about products…" value={question} onChange={e=>setQuestion(e.target.value)} maxLength={500}/>
      <button className="primary" disabled={busy||!question.trim()}>Send</button>
    </form>
    <small className="chat-note">Demo information only. Do not share private details.</small>
  </aside>
}

export default function App() {
  const [products,setProducts]=useState([])
  const [faqs,setFaqs]=useState([])
  const [page,setPage]=useState('home')
  const [menu,setMenu]=useState(false)
  const [search,setSearch]=useState('')
  const [category,setCategory]=useState('All')
  const [detail,setDetail]=useState(null)
  const [compare,setCompare]=useState([])
  const [showCompare,setShowCompare]=useState(false)
  const [cart,setCart]=useState({})
  const [token,setToken]=useState('')
  const [user,setUser]=useState(null)
  const [orders,setOrders]=useState([])
  const [tickets,setTickets]=useState([])
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')
  const [authError,setAuthError]=useState('')
  const [pending,setPending]=useState(false)
  const [chatOpen,setChatOpen]=useState(false)
  const [subject,setSubject]=useState('')
  const [message,setMessage]=useState('')
  const [loading,setLoading]=useState(true)

  useEffect(()=>{
    Promise.all([api('/products'), api('/faqs')])
      .then(([data, f])=>{setProducts(data);setFaqs(f)})
      .catch(e=>setError('Cannot load catalogue. Check that FastAPI is running. '+e.message))
      .finally(()=>setLoading(false))
  },[])
  useEffect(()=>{
    if (!token) return
    Promise.all([api('/orders',{token}),api('/support/tickets',{token})])
      .then(([o,t])=>{setOrders(o);setTickets(t)})
      .catch(e=>setError(e.message))
  },[token])
  function go(next) {
    setPage(next);setMenu(false);setNotice('');setError('')
    window.scrollTo({top:0,behavior:'smooth'})
  }
  function add(id) {
    setCart(old=>({...old,[id]:Math.min(10,(old[id]||0)+1)}))
    setNotice('Added to demo cart.')
  }
  function updateQuantity(id,quantity) {
    setCart(old=>{const next={...old}; if(quantity<=0)delete next[id];else next[id]=Math.min(10,quantity);return next})
  }
  function toggleCompare(id) {
    if (!compare.includes(id)&&compare.length>=3) {setNotice('Compare up to three products.');return}
    setCompare(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id])
  }
  async function authenticate(register,body) {
    setPending(true);setAuthError('')
    try {
      const result=await api(register?'/auth/register':'/auth/login',{method:'POST',body})
      setToken(result.access_token);setUser(result.user);go('account')
      setNotice('Signed in successfully.')
    } catch(e){setAuthError(e.message)}
    finally{setPending(false)}
  }
  async function logout() {
    try {await api('/auth/logout',{method:'POST',token})} catch { /* end local session regardless */ }
    setToken('');setUser(null);setOrders([]);setTickets([]);go('home')
  }
  async function checkout() {
    if(!user){go('account');setNotice('Sign in before placing a demo order.');return}
    setPending(true);setError('')
    try{
      const data=await api('/orders',{method:'POST',token,body:{items:Object.entries(cart).map(([id,q])=>({product_id:Number(id),quantity:q}))}})
      setOrders(old=>[data,...old]);setCart({});go('account');setNotice('Demo order #'+data.id+' created. No payment was taken.')
    }catch(e){setError(e.message)}finally{setPending(false)}
  }
  async function submitTicket(e) {
    e.preventDefault()
    if(!user){go('account');setNotice('Sign in before creating a ticket.');return}
    setPending(true);setError('')
    try{
      const data=await api('/support/tickets',{method:'POST',token,body:{subject,message}})
      setTickets(old=>[data,...old]);setSubject('');setMessage('');setNotice('Support ticket #'+data.id+' created.')
    }catch(e){setError(e.message)}finally{setPending(false)}
  }
  const visible=useMemo(()=>products.filter(p=>(category==='All'||p.category===category)&&[p.name,p.category,p.description,...p.features].join(' ').toLowerCase().includes(search.toLowerCase())),[products,category,search])
  const cartRows=products.filter(p=>cart[p.id]).map(p=>({...p,quantity:cart[p.id]}))
  const total=cartRows.reduce((sum,p)=>sum+p.price*p.quantity,0)
  const cartCount=Object.values(cart).reduce((a,b)=>a+b,0)
  const compareProducts=products.filter(p=>compare.includes(p.id))

  return <>
    <div className="demo-strip">Independent portfolio prototype · fictional products · no real payments</div>
    <header className="navbar">
      <button className="brand" onClick={()=>go('home')}><span className="brand-mark">V</span>Volt<span>Hub</span></button>
      <button className="hamburger" aria-label="Toggle navigation" aria-expanded={menu} aria-controls="navigation" onClick={()=>setMenu(!menu)}>{menu?'×':'☰'}</button>
      <nav id="navigation" className={menu?'nav open':'nav'}>
        {[['home','Home'],['catalogue','Products'],['support','Support'],['account',user?'My account':'Sign in']].map(([p,label])=><button key={p} className={page===p?'nav-active':''} onClick={()=>go(p)}>{label}</button>)}
        <button className="cart-button" onClick={()=>go('cart')}>Cart <span>{cartCount}</span></button>
      </nav>
    </header>
    {notice&&<div className="notice" role="status"><span>{notice}</span><button aria-label="Dismiss message" onClick={()=>setNotice('')}>×</button></div>}
    {error&&<div className="error-banner" role="alert"><span>{error}</span><button aria-label="Dismiss error" onClick={()=>setError('')}>×</button></div>}

    <main>
    {page==='home'&&<>
      <section className="hero">
        <div className="hero-copy"><span className="eyebrow">INTELLIGENT ENERGY · DEMO CATALOGUE</span><h1>Energy made<br/>easy to explore.</h1><p>Discover battery product families, compare their features, and find answers with a connected customer-support experience.</p>
          <div className="hero-actions"><button className="primary" onClick={()=>go('catalogue')}>Explore catalogue →</button><button className="secondary dark" onClick={()=>setChatOpen(true)}>Ask the assistant</button></div>
        </div>
        <div className="hero-art" aria-hidden="true"><div className="hero-pack"><div className="pack-grid">{Array.from({length:12},(_,i)=><i key={i}/>)}</div><span>VOLT / ENERGY</span></div></div>
      </section>
      <section className="section home-categories"><div className="section-heading"><div><span className="eyebrow">Explore</span><h2>Product families</h2></div><button className="text-button" onClick={()=>go('catalogue')}>View catalogue →</button></div>
        <div className="family-grid">{categories.slice(1).map((c)=><button className={'family '+productColor(c)} key={c} onClick={()=>{setCategory(c);go('catalogue')}}><strong>{c}</strong><span>Explore products →</span></button>)}</div>
      </section>
      <section className="section feature-section"><div className="section-heading"><h2>Featured products</h2><div className="heading-actions">{compare.length>0&&<button className="secondary" onClick={()=>setShowCompare(true)}>Compare ({compare.length})</button>}<button className="text-button" onClick={()=>{setCategory('All');go('catalogue')}}>All products →</button></div></div>
        <div className="product-grid">{products.slice(0,3).map(p=><ProductCard key={p.id} product={p} onView={setDetail} onAdd={add} onCompare={toggleCompare} compared={compare.includes(p.id)}/>)}</div>
        {loading&&<p>Loading products…</p>}
      </section>
    </>}
    {page==='catalogue'&&<section className="section">
      <div className="section-heading"><div><span className="eyebrow">Catalogue</span><h1>Find your energy product</h1><p>Browse fictional product models and compare the available information.</p></div><button className="secondary" disabled={!compare.length} onClick={()=>setShowCompare(true)}>Compare ({compare.length})</button></div>
      <div className="filters"><input type="search" placeholder="Search products or features" aria-label="Search products" value={search} onChange={e=>setSearch(e.target.value)}/><div className="filter-group">{categories.map(c=><button key={c} className={category===c?'filter active':'filter'} onClick={()=>setCategory(c)}>{c}</button>)}</div></div>
      <div className="results-count">{visible.length} product{visible.length===1?'':'s'}</div>
      {loading?<p>Loading…</p>:<div className="product-grid">{visible.map(p=><ProductCard key={p.id} product={p} onView={setDetail} onAdd={add} onCompare={toggleCompare} compared={compare.includes(p.id)}/>)}</div>}
      {!loading&&visible.length===0&&<p>No matching products found.</p>}
    </section>}
    {page==='cart'&&<section className="section">
      <h1>Your demo cart</h1><p>No payment or shipment will take place.</p>
      {cartRows.length===0?<div className="card empty"><h2>Your cart is empty</h2><button className="primary" onClick={()=>go('catalogue')}>Browse products</button></div>:<div className="cart-layout">
        <div className="card cart-list">{cartRows.map(p=><div key={p.id} className="cart-row"><div><strong>{p.name}</strong><small>{rupees(p.price)} each</small></div><div className="quantity"><button aria-label={'Decrease '+p.name} onClick={()=>updateQuantity(p.id,p.quantity-1)}>−</button><span>{p.quantity}</span><button aria-label={'Increase '+p.name} onClick={()=>updateQuantity(p.id,p.quantity+1)} disabled={p.quantity>=10}>+</button></div><strong>{rupees(p.price*p.quantity)}</strong><button className="text-button" onClick={()=>updateQuantity(p.id,0)}>Remove</button></div>)}</div>
        <div className="card summary"><h2>Order summary</h2><p>{cartCount} item(s)</p><div className="summary-total"><span>Total</span><strong>{rupees(total)}</strong></div><button className="primary full" onClick={checkout} disabled={pending}>{pending?'Submitting…':'Place demo order'}</button></div>
      </div>}
    </section>}
    {page==='account'&&<section className="section">
      {!user?<AuthForm onSubmit={authenticate} pending={pending} error={authError}/>:<>
        <div className="section-heading"><div><span className="eyebrow">Account</span><h1>Welcome, {user.name}</h1><p>{user.email}</p></div><button className="secondary" onClick={logout}>Sign out</button></div>
        <div className="account-grid"><div className="card panel"><h2>My orders</h2>{orders.length===0?<p>No demo orders yet.</p>:orders.map(o=><article key={o.id} className="record"><div className="record-title"><strong>Order #{o.id}</strong><span className="tag">{o.status}</span></div><small>{date(o.created_at)}</small>{o.items.map((i,j)=><p key={j}>{i.name} × {i.quantity}</p>)}<strong>{rupees(o.total)}</strong></article>)}</div>
        <div className="card panel"><h2>My support tickets</h2>{tickets.length===0?<p>No tickets yet.</p>:tickets.map(t=><article key={t.id} className="record"><div className="record-title"><strong>#{t.id} {t.subject}</strong><span className="tag">{t.status}</span></div><p>{t.message}</p><small>{date(t.created_at)}</small></article>)}<button className="secondary" onClick={()=>go('support')}>Create support ticket</button></div></div>
      </>}
    </section>}
    {page==='support'&&<section className="section">
      <div className="section-heading"><div><span className="eyebrow">Customer care</span><h1>How can we help?</h1><p>Browse answers or send a demonstration support request.</p></div><button className="primary" onClick={()=>setChatOpen(true)}>Ask assistant</button></div>
      <div className="support-grid"><div><h2>Frequently asked questions</h2>{faqs.map(f=><details className="card faq" key={f.question}><summary>{f.question}</summary><p>{f.answer}</p></details>)}</div>
      <div className="card panel"><h2>Create a ticket</h2><p>Do not include personal, payment or sensitive information.</p><form onSubmit={submitTicket}><label>Subject<input required minLength={3} maxLength={120} value={subject} onChange={e=>setSubject(e.target.value)}/></label><label>Message<textarea required minLength={10} maxLength={1000} rows={5} value={message} onChange={e=>setMessage(e.target.value)}/></label><button disabled={pending} className="primary full">{user?'Submit ticket':'Sign in to submit'}</button></form></div></div>
    </section>}
    </main>
    <footer className="footer"><div><strong className="footer-brand">VoltHub</strong><p>Independent educational prototype for an energy product catalogue.</p></div><div><strong>Explore</strong><button onClick={()=>go('catalogue')}>Products</button><button onClick={()=>go('support')}>Support</button><button onClick={()=>go('account')}>Account</button></div><div><strong>About this demo</strong><p>React · FastAPI · SQLAlchemy · PostgreSQL-ready</p><p>Fictional products. No real orders.</p></div></footer>

    <button className="chat-toggle" onClick={()=>setChatOpen(!chatOpen)} aria-label={chatOpen?'Close assistant':'Open assistant'}>{chatOpen?'×':'✦  Ask assistant'}</button>
    <Chat open={chatOpen} onClose={()=>setChatOpen(false)}/>
    {detail&&<div className="modal-backdrop" onClick={()=>setDetail(null)}><section className="modal card" role="dialog" aria-modal="true" aria-label="Product details" onClick={e=>e.stopPropagation()}><button className="close" aria-label="Close details" onClick={()=>setDetail(null)}>×</button><span className="eyebrow">{detail.category}</span><h1>{detail.name}</h1><p>{detail.description}</p><h3>Features</h3><ul>{detail.features.map(f=><li key={f}>{f}</li>)}</ul><p>{detail.warranty}</p><div className="price">{rupees(detail.price)}</div><button className="primary" onClick={()=>{add(detail.id);setDetail(null)}}>Add to demo cart</button></section></div>}
    {showCompare&&<div className="modal-backdrop" onClick={()=>setShowCompare(false)}><section className="modal wide card" role="dialog" aria-modal="true" aria-label="Compare products" onClick={e=>e.stopPropagation()}><button className="close" aria-label="Close comparison" onClick={()=>setShowCompare(false)}>×</button><h1>Product comparison</h1><div className="table-scroll"><table><thead><tr><th>Attribute</th>{compareProducts.map(p=><th key={p.id}>{p.name}<br/><button className="text-button" onClick={()=>toggleCompare(p.id)}>Remove</button></th>)}</tr></thead><tbody>{[['Category',p=>p.category],['Demo price',p=>rupees(p.price)],['Features',p=>p.features.join(', ')],['Warranty',p=>p.warranty]].map(([label,val])=><tr key={label}><th>{label}</th>{compareProducts.map(p=><td key={p.id}>{val(p)}</td>)}</tr>)}</tbody></table></div></section></div>}
  </>
}

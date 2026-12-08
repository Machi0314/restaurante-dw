import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Check, ChevronDown, Clock3, LogOut, Minus, Plus, Search, ShoppingBag, Trash2, Utensils, X } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { money, dateLabel } from '../lib/format'

const cartKeyFor = userId => `mesa-cliente-carrito-v1:${userId}`
const readCart = key => {
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    return Array.isArray(saved) ? saved.filter(item => item && typeof item.product_id === 'string' && Number.isInteger(Number(item.quantity)) && Number(item.quantity) >= 1 && Number(item.quantity) <= 20).map(item => ({ product_id: item.product_id, quantity: Number(item.quantity), notes: typeof item.notes === 'string' ? item.notes.slice(0, 200) : '' })).slice(0, 30) : []
  } catch { return [] }
}

export default function CustomerPage({ user, profile, onSignOut }) {
  if (!user) return <CustomerAuth />
  return <CustomerWorkspace key={user.id} user={user} profile={profile} onSignOut={onSignOut}/>
}

function CustomerAuth() {
  const [mode, setMode] = useState('login')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [searchParams] = useSearchParams()
  const table = searchParams.get('mesa')
  const configured = Boolean(supabase)

  async function submit(event) {
    event.preventDefault()
    setError(''); setNotice('')
    if (!supabase) { setError('La conexión con Supabase no está configurada.'); return }
    if (mode === 'signup') {
      if (fullName.trim().length < 2 || fullName.trim().length > 100) { setError('Escribe tu nombre completo (de 2 a 100 caracteres).'); return }
      if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) { setError('La contraseña debe tener al menos 8 caracteres, una letra y un número.'); return }
      if (password !== confirmation) { setError('Las contraseñas no coinciden.'); return }
    }
    setBusy(true)
    try {
      if (mode === 'signup') {
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim(), password,
          options: { data: { full_name: fullName.trim() } },
        })
        if (authError) setError(authMessage(authError.message))
        else if (!data.session) setNotice('Te enviamos un correo para confirmar tu cuenta. Confirma el correo y luego inicia sesión.')
        else setNotice('Cuenta creada. Cargando tu carta…')
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (authError) setError(authMessage(authError.message))
      }
    } catch { setError('No pudimos conectar con Supabase. Revisa tu conexión e inténtalo otra vez.') }
    finally { setBusy(false) }
  }

  async function continueWithGoogle() {
    setError('')
    if (!supabase) { setError('La conexión con Supabase no está configurada.'); return }
    setBusy(true)
    try {
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/cliente` },
      })
      if (authError) { setError(authMessage(authError.message)); setBusy(false) }
    } catch { setError('No pudimos iniciar sesión con Google. Inténtalo nuevamente.'); setBusy(false) }
  }

  return <div className="customer-page customer-auth-page">
    <header className="customer-header"><Link className="customer-brand" to="/cliente"><span><Utensils size={19}/></span><b>Mesa</b></Link><span className="customer-auth-label">Portal del comensal</span></header>
    <main className="customer-auth-layout"><section className="customer-auth-story"><span className="customer-eyebrow">TU MESA, A TU RITMO</span><h1>Disfruta la carta y sigue tu pedido desde aquí.</h1><p>Crea una cuenta para pedir y consultar tus órdenes de manera segura.</p><div className="customer-auth-art"><Utensils size={34}/><span>La buena comida<br/>se disfruta sin apuro.</span></div></section>
      <section className="customer-auth-card"><span className="customer-eyebrow">{mode === 'signup' ? 'NUEVA CUENTA' : 'BIENVENIDO'}</span><h2>{mode === 'signup' ? 'Crear cuenta' : 'Inicia sesión'}</h2><p>{mode === 'signup' ? 'Regístrate como comensal para hacer tu pedido.' : 'Accede a tu carta y a tus pedidos.'}</p>
        {notice&&<div className="customer-auth-notice"><Check size={16}/>{notice}</div>}
        <form className="customer-auth-form" onSubmit={submit}>
          {mode === 'signup'&&<label>Nombre completo<input autoComplete="name" required minLength="2" maxLength="100" value={fullName} onChange={event=>setFullName(event.target.value)} placeholder="Tu nombre"/></label>}
          <label>Correo electrónico<input autoComplete="email" type="email" required value={email} onChange={event=>setEmail(event.target.value)} placeholder="tu@correo.com"/></label>
          <label>Contraseña<input autoComplete={mode==='signup'?'new-password':'current-password'} type="password" required minLength={mode==='signup'?8:undefined} value={password} onChange={event=>setPassword(event.target.value)} placeholder="Mínimo 8 caracteres"/>{mode==='signup'&&<small>Incluye por lo menos una letra y un número.</small>}</label>
          {mode==='signup'&&<label>Confirmar contraseña<input autoComplete="new-password" type="password" required minLength="8" value={confirmation} onChange={event=>setConfirmation(event.target.value)} placeholder="Repite tu contraseña"/></label>}
          {error&&<div className="customer-error">{error}</div>}
          {!configured&&<div className="customer-error">Configura la conexión de Supabase para crear una cuenta o iniciar sesión.</div>}
          <button className="customer-submit" disabled={busy||!configured}>{busy?'Un momento…':mode==='signup'?'Crear cuenta':'Iniciar sesión'}</button>
        </form>
        <div className="customer-auth-divider"><span>o continúa con</span></div>
        <button className="customer-google-button" type="button" disabled={busy||!configured} onClick={continueWithGoogle}><GoogleMark/>Continuar con Google</button>
        <p className="customer-auth-switch">{mode==='signup'?'¿Ya tienes cuenta?':'¿Primera vez aquí?'} <button type="button" onClick={()=>{setMode(mode==='signup'?'login':'signup');setError('');setNotice('')}}>{mode==='signup'?'Inicia sesión':'Crea tu cuenta'}</button></p>
        {table&&<div className="customer-auth-table">Al iniciar sesión podrás hacer tu pedido para la mesa {table}.</div>}
      </section>
    </main><footer className="customer-footer">Mesa <span>·</span> Portal seguro para comensales<LegalLinks/></footer>
  </div>
}

function LegalLinks(){return <nav className="legal-links" aria-label="Enlaces legales"><Link to="/privacidad">Privacidad</Link><span>·</span><Link to="/terminos">Términos del servicio</Link></nav>}

function GoogleMark() {
  return <svg aria-hidden="true" viewBox="0 0 48 48" width="19" height="19"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.9-.4-4.3H24v8.2h11a9.4 9.4 0 0 1-4.1 6.2v5.3h6.7c3.9-3.6 6-8.9 6-15.4Z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.7-5.3c-1.8 1.2-4 1.9-6.8 1.9-5.2 0-9.5-3.5-11-8.2H6.1v5.4A20 20 0 0 0 24 44Z"/><path fill="#FBBC05" d="M13 27.5a12 12 0 0 1 0-7v-5.4H6.1a20 20 0 0 0 0 17.8l6.9-5.4Z"/><path fill="#EA4335" d="M24 12.3c3 0 5.7 1 7.8 3.1l5.9-5.9C34.1 6.1 29.5 4 24 4A20 20 0 0 0 6.1 15.1L13 20.5c1.5-4.7 5.8-8.2 11-8.2Z"/></svg>
}

function authMessage(message) {
  const text = String(message || '').toLowerCase()
  if (text.includes('invalid login credentials')) return 'El correo o la contraseña no son correctos.'
  if (text.includes('email not confirmed')) return 'Confirma tu correo antes de iniciar sesión.'
  if (text.includes('user already registered') || text.includes('already been registered')) return 'Ya existe una cuenta con ese correo. Inicia sesión.'
  if (text.includes('password') && (text.includes('weak') || text.includes('short'))) return 'La contraseña no cumple los requisitos de seguridad.'
  if (text.includes('invalid email')) return 'Escribe un correo electrónico válido.'
  if (text.includes('provider') && (text.includes('disabled') || text.includes('not enabled'))) return 'El acceso con Google todavía no está habilitado en Supabase.'
  if (text.includes('rate limit')) return 'Se hicieron demasiados intentos. Espera un momento y vuelve a probar.'
  return 'No se pudo completar la solicitud. Verifica tus datos e inténtalo otra vez.'
}

function CustomerWorkspace({ user, profile, onSignOut }) {
  const [searchParams] = useSearchParams()
  const cartKey = cartKeyFor(user.id)
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [query, setQuery] = useState('')
  const [categoryId, setCategoryId] = useState('all')
  const [cart, setCart] = useState(() => readCart(cartKey))
  const [tableNumber, setTableNumber] = useState(searchParams.get('mesa') || '')
  const [tableMessage, setTableMessage] = useState('')
  const [orderNotes, setOrderNotes] = useState('')
  const [sending, setSending] = useState(false)
  const [orderError, setOrderError] = useState('')
  const [orders, setOrders] = useState([])
  const [ordersLoading, setOrdersLoading] = useState(true)
  const [ordersError, setOrdersError] = useState('')
  const [cancelingId, setCancelingId] = useState('')
  const [cartOpen, setCartOpen] = useState(false)

  useEffect(() => { localStorage.setItem(cartKey, JSON.stringify(cart)) }, [cart, cartKey])
  useEffect(() => {
    let active = true
    async function loadMenu() {
      if (!supabase) { setLoadError('La carta no está conectada a Supabase.'); setLoading(false); return }
      const [productResult, categoryResult] = await Promise.all([
        supabase.from('products').select('id,name,description,price,image_url,category_id,category:categories(id,name)').eq('is_active', true).order('name'),
        supabase.from('categories').select('id,name,sort_order').order('sort_order').order('name'),
      ])
      if (!active) return
      if (productResult.error || categoryResult.error) setLoadError('No pudimos cargar la carta. Actualiza la página o inténtalo más tarde.')
      else { setProducts(productResult.data || []); setCategories(categoryResult.data || []) }
      setLoading(false)
    }
    loadMenu()
    return () => { active = false }
  }, [])

  const loadOrders = useCallback(async () => {
    if (!supabase) { setOrdersLoading(false); return }
    const { data, error } = await supabase.from('orders')
      .select('id,status,total,created_at,notes,items:order_items(product_name,quantity,unit_price,line_total,notes)')
      .eq('created_by', user.id).order('created_at', { ascending: false }).limit(30)
    if (error) setOrdersError('No pudimos cargar tus pedidos. Inténtalo nuevamente.')
    else { setOrders(data || []); setOrdersError('') }
    setOrdersLoading(false)
  }, [user.id])

  useEffect(() => {
    loadOrders()
    const channel = supabase?.channel(`mis-pedidos-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `created_by=eq.${user.id}` }, loadOrders)
      .subscribe()
    const poll = window.setInterval(loadOrders, 10000)
    return () => { window.clearInterval(poll); if (channel) supabase.removeChannel(channel) }
  }, [loadOrders, user.id])

  const productById = useMemo(() => new Map(products.map(product => [product.id, product])), [products])
  const filteredProducts = useMemo(() => products.filter(product => {
    const inCategory = categoryId === 'all' || product.category_id === categoryId
    const text = `${product.name} ${product.description || ''} ${product.category?.name || ''}`.toLocaleLowerCase('es')
    return inCategory && text.includes(query.toLocaleLowerCase('es'))
  }), [products, categoryId, query])
  const visibleCategories = useMemo(() => {
    const activeIds = new Set(products.map(product => product.category_id).filter(Boolean))
    return categories.filter(category => activeIds.has(category.id))
  }, [categories, products])
  const validCart = cart.filter(item => productById.has(item.product_id))
  const cartCount = validCart.reduce((sum, item) => sum + item.quantity, 0)
  const total = validCart.reduce((sum, item) => sum + Number(productById.get(item.product_id).price) * item.quantity, 0)

  function addProduct(product) {
    setCart(current => {
      const found = current.find(item => item.product_id === product.id)
      if (found) return current.map(item => item.product_id === product.id ? { ...item, quantity: Math.min(20, item.quantity + 1) } : item)
      if (current.length >= 30) return current
      return [...current, { product_id: product.id, quantity: 1, notes: '' }]
    })
  }
  function setQuantity(productId, quantity) {
    if (quantity < 1) { setCart(current => current.filter(item => item.product_id !== productId)); return }
    setCart(current => current.map(item => item.product_id === productId ? { ...item, quantity: Math.min(20, quantity) } : item))
  }

  async function validateTable() {
    const parsed = Number(tableNumber)
    if (!Number.isInteger(parsed) || parsed < 1) { setTableMessage('Escribe un número de mesa válido.'); return false }
    setTableMessage('Verificando mesa…')
    const { data, error } = await supabase.rpc('validate_customer_table', { p_table_number: parsed })
    if (error || !data) { setTableMessage(error ? 'No se pudo validar la mesa. Inténtalo de nuevo.' : 'La mesa no existe o no está disponible.'); return false }
    setTableMessage('Mesa verificada.')
    return true
  }

  async function submitOrder(event) {
    event.preventDefault(); setOrderError('')
    if (!validCart.length) { setOrderError('Agrega al menos un plato a tu carrito.'); return }
    if (!(await validateTable())) return
    setSending(true)
    const { error } = await supabase.rpc('create_customer_order', {
      p_table_number: Number(tableNumber),
      p_notes: orderNotes.trim() || null,
      p_items: validCart.map(item => ({ product_id: item.product_id, quantity: item.quantity, notes: item.notes.trim() || null })),
    })
    if (error) {
      setOrderError(error.message.includes('tres pedidos') ? 'Ya tienes tres pedidos pendientes o en preparación. Espera a que avance alguno.' : error.message)
      setSending(false); return
    }
    setCart([]); setOrderNotes(''); setSending(false); setCartOpen(false)
    await loadOrders()
    document.getElementById('mis-pedidos')?.scrollIntoView({ behavior: 'smooth' })
  }

  async function cancelOrder(orderId) {
    setCancelingId(orderId); setOrdersError('')
    const { error } = await supabase.rpc('cancel_my_order', { p_order_id: orderId })
    if (error) setOrdersError(error.message.includes('pendientes') ? 'El pedido ya avanzó y no se puede cancelar desde aquí.' : 'No se pudo cancelar el pedido. Actualiza la lista e inténtalo de nuevo.')
    else await loadOrders()
    setCancelingId('')
  }

  return <div className="customer-page">
    <header className="customer-header"><a className="customer-brand" href="/cliente"><span><Utensils size={19}/></span><b>Mesa</b></a><div className="customer-header-right"><span className="customer-user-name">Hola, {profile?.full_name||user.email?.split('@')[0]}</span><button className="customer-signout" type="button" onClick={()=>onSignOut(user.id)}><LogOut size={15}/> Salir</button><button type="button" className="customer-cart-trigger" onClick={() => setCartOpen(true)} aria-label={`Abrir carrito, ${cartCount} productos`}><ShoppingBag size={19}/><b>{cartCount}</b></button></div></header>
    <section className="customer-hero"><span className="customer-eyebrow">LA CARTA</span><h1>Algo rico te espera.</h1><p>Elige tus favoritos y los llevamos a tu mesa.</p>{tableNumber&&<span className="customer-table-chip">Mesa {tableNumber}</span>}</section>
    <main className="customer-layout">
      <section className="customer-menu"><div className="customer-menu-tools"><label className="customer-search"><Search size={17}/><input aria-label="Buscar en la carta" placeholder="Buscar un plato…" value={query} onChange={event=>setQuery(event.target.value)}/></label><label className="customer-category"><Utensils size={15}/><select aria-label="Filtrar por categoría" value={categoryId} onChange={event=>setCategoryId(event.target.value)}><option value="all">Todas las categorías</option>{visibleCategories.map(category=><option key={category.id} value={category.id}>{category.name}</option>)}</select><ChevronDown size={15}/></label></div>
        {loadError&&<div className="customer-error">{loadError}</div>}
        {loading?<div className="customer-menu-state"><span className="spinner"/> Cargando carta…</div>:filteredProducts.length?<div className="customer-product-grid">{filteredProducts.map(product=><ProductCard key={product.id} product={product} onAdd={addProduct}/>)}</div>:<div className="customer-menu-state"><Utensils size={21}/><b>{products.length?'No hay resultados':'La carta está vacía'}</b><span>{products.length?'Prueba otra búsqueda o categoría.':'Vuelve a consultar pronto.'}</span></div>}
      </section>
      <CartPanel cart={validCart} productById={productById} total={total} tableNumber={tableNumber} setTableNumber={value=>{setTableNumber(value);setTableMessage('')}} tableMessage={tableMessage} validateTable={validateTable} orderNotes={orderNotes} setOrderNotes={setOrderNotes} orderError={orderError} sending={sending} setQuantity={setQuantity} setCart={setCart} submitOrder={submitOrder}/>
    </main>
    <section className="customer-orders-section" id="mis-pedidos"><div className="customer-orders-heading"><div><span className="customer-eyebrow">TU ACTIVIDAD</span><h2>Mis pedidos</h2><p>Consulta el avance de tus órdenes.</p></div><button className="customer-refresh-button" type="button" onClick={loadOrders}><Clock3 size={15}/> Actualizar</button></div>
      {ordersError&&<div className="customer-error">{ordersError}</div>}
      {ordersLoading?<div className="customer-menu-state"><span className="spinner"/> Cargando tus pedidos…</div>:orders.length?<div className="customer-orders-list">{orders.map(order=><OrderCard key={order.id} order={order} canceling={cancelingId===order.id} onCancel={()=>cancelOrder(order.id)}/>)}</div>:<div className="customer-menu-state"><ShoppingBag size={21}/><b>Aún no tienes pedidos</b><span>Cuando confirmes un pedido, aparecerá aquí.</span></div>}
    </section>
    {cartOpen&&<div className="customer-cart-overlay" onMouseDown={event=>event.target===event.currentTarget&&setCartOpen(false)}><button className="customer-cart-close" type="button" aria-label="Cerrar carrito" onClick={()=>setCartOpen(false)}><X size={21}/></button><CartPanel cart={validCart} productById={productById} total={total} tableNumber={tableNumber} setTableNumber={value=>{setTableNumber(value);setTableMessage('')}} tableMessage={tableMessage} validateTable={validateTable} orderNotes={orderNotes} setOrderNotes={setOrderNotes} orderError={orderError} sending={sending} setQuantity={setQuantity} setCart={setCart} submitOrder={submitOrder}/></div>}
    <footer className="customer-footer">Mesa <span>·</span> Portal seguro para comensales</footer>
  </div>
}

function ProductCard({ product, onAdd }) {
  return <article className="customer-product-card"><div className="customer-product-image">{product.image_url?<img src={product.image_url} alt={product.name} loading="lazy"/>:<div className="customer-image-placeholder"><Utensils size={25}/></div>}{product.category?.name&&<span>{product.category.name}</span>}</div><div className="customer-product-info"><h2>{product.name}</h2><p>{product.description||'Preparado al momento en nuestra cocina.'}</p><div><strong>{money(product.price)}</strong><button type="button" aria-label={`Agregar ${product.name}`} onClick={()=>onAdd(product)}><Plus size={17}/></button></div></div></article>
}

function CartPanel({ cart, productById, total, tableNumber, setTableNumber, tableMessage, validateTable, orderNotes, setOrderNotes, orderError, sending, setQuantity, setCart, submitOrder }) {
  return <aside className="customer-cart-panel"><div className="customer-cart-heading"><div><span className="customer-eyebrow">TU PEDIDO</span><h2>Carrito <span>{cart.reduce((sum,item)=>sum+item.quantity,0)}</span></h2></div><ShoppingBag size={19}/></div>
    {!cart.length?<div className="customer-cart-empty"><span><ShoppingBag size={21}/></span><b>Tu carrito está vacío</b><small>Agrega algo rico de la carta.</small></div>:<>
      <div className="customer-cart-items">{cart.map(item=>{const product=productById.get(item.product_id);if(!product)return null;return <div className="customer-cart-item" key={item.product_id}><div className="customer-cart-item-top"><div><b>{product.name}</b><small>{money(product.price)} c/u</small></div><button className="customer-remove" type="button" aria-label={`Quitar ${product.name}`} onClick={()=>setQuantity(item.product_id,0)}><Trash2 size={15}/></button></div><div className="customer-cart-item-controls"><div className="customer-quantity"><button type="button" aria-label="Restar" onClick={()=>setQuantity(item.product_id,item.quantity-1)}><Minus size={13}/></button><span>{item.quantity}</span><button type="button" aria-label="Sumar" disabled={item.quantity>=20} onClick={()=>setQuantity(item.product_id,item.quantity+1)}><Plus size={13}/></button></div><b>{money(Number(product.price)*item.quantity)}</b></div><input className="customer-item-note" maxLength="200" aria-label={`Nota para ${product.name}`} placeholder="Nota para este plato (opcional)" value={item.notes} onChange={event=>setCart(current=>current.map(line=>line.product_id===item.product_id?{...line,notes:event.target.value}:line))}/></div>})}</div>
      <form className="customer-order-form" onSubmit={submitOrder}><label>Número de mesa<input required type="number" min="1" step="1" value={tableNumber} onChange={event=>setTableNumber(event.target.value)} onBlur={validateTable} placeholder="Ej. 5"/><small className={tableMessage==='Mesa verificada.'?'is-valid':''}>{tableMessage||'Escribe la mesa donde estás sentado.'}</small></label><label>Observaciones del pedido<textarea maxLength="500" value={orderNotes} onChange={event=>setOrderNotes(event.target.value)} placeholder="Indicaciones generales (opcional)"/></label><div className="customer-total"><span>Total</span><strong>{money(total)}</strong></div>{orderError&&<p className="customer-error">{orderError}</p>}<button className="customer-submit" disabled={sending||!cart.length}>{sending?'Enviando pedido…':<>Confirmar pedido <span>{money(total)}</span></>}</button><small className="customer-secure-note">El pago se realiza en el restaurante.</small></form>
    </>}
  </aside>
}

function OrderCard({ order, canceling, onCancel }) {
  const labels={pending:'Pendiente',preparing:'Preparando',ready:'Listo',delivered:'Entregado',cancelled:'Cancelado'}
  const steps=['pending','preparing','ready','delivered']
  const statusIndex=steps.indexOf(order.status)
  return <article className="customer-order-card"><div className="customer-order-top"><div><span className="customer-order-id">PEDIDO #{String(order.id).slice(-6)}</span><small>{dateLabel(order.created_at)}</small></div><span className={`customer-order-status status-${order.status}`}>{labels[order.status]||order.status}</span></div>
    {!['cancelled'].includes(order.status)&&<div className="customer-order-progress">{steps.map((step,index)=><div className={`customer-order-step ${statusIndex>=index?'active':''}`} key={step}><span>{statusIndex>index?<Check size={12}/>:index+1}</span><small>{labels[step]}</small></div>)}</div>}
    {order.notes&&<p className="customer-order-note">Nota: {order.notes}</p>}
    <div className="customer-order-lines">{(order.items||[]).map((item,index)=><div key={`${item.product_name}-${index}`}><span>{item.quantity} × {item.product_name}{item.notes&&<small>{item.notes}</small>}</span><b>{money(item.line_total)}</b></div>)}</div>
    <div className="customer-order-bottom"><b>Total <strong>{money(order.total)}</strong></b>{order.status==='pending'&&<button type="button" disabled={canceling} onClick={onCancel}>{canceling?'Cancelando…':'Cancelar pedido'}</button>}</div>
  </article>
}

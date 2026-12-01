export const money = value => new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(Number(value || 0))
export const dateLabel = value => new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(value))
export const todayStart = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.toISOString() }

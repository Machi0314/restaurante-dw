import { ArrowLeft, Utensils } from 'lucide-react'
import { Link } from 'react-router-dom'

const content = {
  privacy: {
    title: 'Política de privacidad de Mesa',
    updated: '8 de diciembre de 2026',
    sections: [
      ['Quiénes somos', <>Mesa es el responsable del tratamiento de tus datos personales. Contacto: <a href="mailto:2511080011@undc.edu.pe">2511080011@undc.edu.pe</a>.</>],
      ['Qué datos recopilamos', 'Nombre, correo electrónico y foto de perfil si inicias sesión con Google; y los pedidos que realizas (platos, cantidades, notas, mesa y fecha).'],
      ['Para qué los usamos', 'Crear y gestionar tu cuenta, recibir y preparar tus pedidos, mostrarte el historial y el estado de tus pedidos, y mejorar el servicio. No vendemos tus datos ni los usamos para publicidad de terceros.'],
      ['Inicio de sesión con Google', 'Solo recibimos tu nombre, correo y foto. No accedemos a tus contactos, archivos ni otros datos de tu cuenta de Google.'],
      ['Con quién los compartimos', 'Usamos Supabase para autenticación y almacenamiento, y Vercel para el alojamiento. No compartimos tus datos con otras personas, salvo obligación legal.'],
      ['Conservación', 'Guardamos tus datos mientras tengas una cuenta o sea necesario para cumplir obligaciones legales.'],
      ['Tus derechos', <>Conforme a la Ley N.º 29733 de Protección de Datos Personales del Perú, puedes solicitar acceso, rectificación, cancelación u oposición escribiendo a <a href="mailto:2511080011@undc.edu.pe">2511080011@undc.edu.pe</a>.</>],
      ['Cambios', 'Podemos actualizar esta política y publicaremos la nueva fecha en esta página.'],
    ],
  },
  terms: {
    title: 'Condiciones del servicio de Mesa',
    updated: '8 de diciembre de 2026',
    sections: [
      ['Uso del servicio', 'Esta aplicación permite consultar la carta y hacer pedidos en Mesa. Debes proporcionar información veraz.'],
      ['Cuenta', 'Eres responsable de la actividad realizada con tu cuenta.'],
      ['Pedidos', 'Los pedidos están sujetos a disponibilidad de los productos. Solo puedes cancelar un pedido mientras esté en estado pendiente. Los precios están en soles (S/) y pueden cambiar sin previo aviso.'],
      ['Uso indebido', 'No está permitido hacer pedidos falsos, intentar acceder a datos de otros usuarios ni vulnerar la seguridad del sistema. Podemos suspender cuentas que lo hagan.'],
      ['Responsabilidad', 'Hacemos lo posible por mantener el servicio disponible, pero no garantizamos que funcione sin interrupciones.'],
      ['Contacto', <>Puedes escribirnos a <a href="mailto:2511080011@undc.edu.pe">2511080011@undc.edu.pe</a>.</>],
      ['Ley aplicable', 'Estas condiciones se rigen por las leyes de la República del Perú.'],
    ],
  },
}

export default function LegalPage({ type }) {
  const page = content[type] || content.privacy
  return <div className="legal-page">
    <header className="legal-header"><Link className="customer-brand" to="/"><span><Utensils size={19}/></span><b>Mesa</b></Link><span>Información legal</span></header>
    <main className="legal-content">
      <Link className="legal-back" to="/"><ArrowLeft size={16}/> Volver al inicio</Link>
      <article className="legal-card">
        <span className="customer-eyebrow">MESA · RESTAURANT OS</span>
        <h1>{page.title}</h1>
        <p className="legal-updated">Última actualización: {page.updated}.</p>
        <div className="legal-sections">{page.sections.map(([heading, body], index) => <section key={heading}><h2>{index + 1}. {heading}</h2><p>{body}</p></section>)}</div>
      </article>
      <footer className="legal-footer">Mesa <span>·</span> <Link to="/privacidad">Privacidad</Link> <span>·</span> <Link to="/terminos">Términos</Link></footer>
    </main>
  </div>
}

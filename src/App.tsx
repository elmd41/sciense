import { AdminApp } from './admin/AdminApp'
import { CanvasGame } from './game/CanvasGame'

function App() {
  return window.location.pathname.startsWith('/admin') ? <AdminApp /> : <CanvasGame />
}

export default App

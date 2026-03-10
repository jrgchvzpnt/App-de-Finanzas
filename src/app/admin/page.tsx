'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'

export default function AdminPanel() {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(true)
  const [categories, setCategories] = useState([
    { id: 1, name: 'Alimentación', color: 'bg-orange-500/10 text-orange-500' },
    { id: 2, name: 'Transporte', color: 'bg-blue-500/10 text-blue-500' },
    { id: 3, name: 'Servicios', color: 'bg-purple-500/10 text-purple-500' },
    { id: 4, name: 'Entretenimiento', color: 'bg-pink-500/10 text-pink-500' },
  ])
  const [newCategory, setNewCategory] = useState('')
  const [importData, setImportData] = useState('')

  useEffect(() => {
    const checkAdmin = async () => {
      try {
        const res = await fetch('/api/auth/me')
        if (res.ok) {
          const data = await res.json()
          // Asumimos que el admin tiene un email específico o un rol. 
          // Por ahora, validaremos que el email sea admin@admin.com
          if (data.user.email !== 'admin@admin.com') {
            router.push('/dashboard')
          } else {
            setIsLoading(false)
          }
        } else {
          router.push('/login')
        }
      } catch (error) {
        router.push('/login')
      }
    }
    checkAdmin()
  }, [router])

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault()
    if (newCategory.trim()) {
      setCategories([...categories, { 
        id: Date.now(), 
        name: newCategory, 
        color: 'bg-gray-500/10 text-gray-400' 
      }])
      setNewCategory('')
    }
  }

  const handleExport = (format: string) => {
    alert(`Exportando todos los datos del sistema en formato ${format}...`)
  }

  const handleImport = (e: React.FormEvent) => {
    e.preventDefault()
    if (importData.trim()) {
      alert('Datos importados correctamente.')
      setImportData('')
    }
  }

  if (isLoading) {
    return <div className="min-h-screen bg-[#1a1a1a] flex items-center justify-center text-white">Cargando...</div>
  }

  return (
    <div className="min-h-screen bg-[#1a1a1a] font-sans text-white selection:bg-orange-500/30">
      {/* Header Admin */}
      <nav className="bg-[#1a1a1a]/90 backdrop-blur-md border-b border-white/10 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-20 items-center">
            <div className="flex items-center gap-3">
              <div className="bg-[#ea580c] p-2.5 rounded-xl shadow-lg shadow-orange-500/20">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
              </div>
              <h1 className="text-2xl font-extrabold text-white tracking-tight">Panel de Administración</h1>
            </div>
            <div className="flex items-center gap-4">
              <button onClick={() => window.location.href = '/dashboard'} className="text-sm font-bold text-orange-500 hover:text-orange-400 transition-colors bg-orange-500/10 px-4 py-2 rounded-xl">
                Volver al Dashboard
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="mb-8">
          <h2 className="text-xl font-bold text-white">Configuración del Sistema</h2>
          <p className="text-sm text-gray-400 mt-1">Gestiona las categorías, presupuestos globales, importa y exporta datos del sistema.</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          
          {/* Gestión de Categorías */}
          <div className="bg-[#242424] rounded-3xl shadow-sm border border-white/5 p-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-orange-500/10 rounded-xl text-orange-500">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" /></svg>
              </div>
              <h3 className="text-lg font-bold text-white">Categorías de Gastos</h3>
            </div>
            
            <div className="flex flex-wrap gap-2 mb-6">
              {categories.map(cat => (
                <span key={cat.id} className={`px-3 py-1.5 inline-flex text-sm font-bold rounded-lg border border-transparent ${cat.color}`}>
                  {cat.name}
                  <button className="ml-2 text-current opacity-50 hover:opacity-100 focus:outline-none">
                    &times;
                  </button>
                </span>
              ))}
            </div>

            <form onSubmit={handleAddCategory} className="flex gap-3">
              <input 
                type="text" 
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder="Nueva categoría..." 
                className="flex-1 bg-white border-transparent rounded-lg py-3 px-4 text-black placeholder-gray-500 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 sm:text-sm transition-all duration-300" 
              />
              <button type="submit" className="bg-[#ea580c] text-white px-6 py-3 rounded-lg text-sm font-bold hover:bg-[#c2410c] transition-colors shadow-sm">
                Añadir
              </button>
            </form>
          </div>

          {/* Importar Datos Existentes */}
          <div className="bg-[#242424] rounded-3xl shadow-sm border border-white/5 p-8 lg:col-span-2">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-orange-500/10 rounded-xl text-orange-500">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14v-8m0 0l-3 3m3-3l3 3" /></svg>
              </div>
              <h3 className="text-lg font-bold text-white">Importar Datos Existentes</h3>
            </div>

            <p className="text-sm text-gray-400 mb-6">Agrega los datos que ya tienes (gastos históricos, usuarios, etc.) pegando el contenido en formato JSON o CSV.</p>

            <form onSubmit={handleImport} className="space-y-4">
              <div>
                <textarea 
                  value={importData}
                  onChange={(e) => setImportData(e.target.value)}
                  rows={5}
                  placeholder='Ejemplo: [{"descripcion": "Cena", "monto": 500, "fecha": "2023-10-01"}]'
                  className="block w-full bg-white border-transparent rounded-lg py-3 px-4 text-black placeholder-gray-500 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 sm:text-sm transition-all duration-300 font-mono"
                ></textarea>
              </div>
              <button type="submit" className="bg-[#ea580c] text-white px-6 py-3 rounded-lg text-sm font-bold hover:bg-[#c2410c] transition-colors shadow-sm">
                Importar Datos
              </button>
            </form>
          </div>

          {/* Exportación de Datos */}
          <div className="bg-[#242424] rounded-3xl shadow-sm border border-white/5 p-8 lg:col-span-2">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-orange-500/10 rounded-xl text-orange-500">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v8m0 0l-3-3m3 3l3-3" /></svg>
              </div>
              <h3 className="text-lg font-bold text-white">Exportación de Datos del Sistema</h3>
            </div>

            <p className="text-sm text-gray-400 mb-6">Descarga un reporte completo de todos los usuarios, gastos y categorías para auditoría o respaldo.</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button 
                onClick={() => handleExport('CSV')}
                className="flex items-center justify-center gap-2 bg-[#1a1a1a] border border-white/10 text-white px-4 py-4 rounded-xl text-sm font-bold hover:border-orange-500 hover:text-orange-500 transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                Exportar como CSV
              </button>
              <button 
                onClick={() => handleExport('PDF')}
                className="flex items-center justify-center gap-2 bg-[#1a1a1a] border border-white/10 text-white px-4 py-4 rounded-xl text-sm font-bold hover:border-orange-500 hover:text-orange-500 transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>
                Exportar como PDF
              </button>
            </div>
          </div>

        </div>
      </main>
    </div>
  )
}

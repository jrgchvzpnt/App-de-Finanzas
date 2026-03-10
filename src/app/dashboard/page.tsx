'use client'

import { useState, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Tesseract from 'tesseract.js'
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts'

export default function DashboardPage() {
  const [isUploading, setIsUploading] = useState(false)
  const [user, setUser] = useState<{name: string, email: string, budget?: number} | null>(null)
  const router = useRouter()

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const res = await fetch('/api/auth/me')
        if (res.ok) {
          const data = await res.json()
          setUser(data.user)
        } else {
          router.push('/login')
        }
      } catch (error) {
        console.error('Error fetching user:', error)
      }
    }
    fetchUser()
  }, [router])

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' })
      router.push('/login')
      router.refresh()
    } catch (error) {
      console.error('Error logging out:', error)
    }
  }
  const [expenses, setExpenses] = useState<{id: string, description: string, amount: number, category: string, date: string}[]>([])
  const [formDescription, setFormDescription] = useState('')
  const [formAmount, setFormAmount] = useState('')
  const [formCategory, setFormCategory] = useState('Alimentación')
  const [formDate, setFormDate] = useState(new Date().toISOString().split('T')[0])
  const [isLoadingExpenses, setIsLoadingExpenses] = useState(true)
  
  // Filtros de fecha
  const [startDate, setStartDate] = useState(() => {
    const d = new Date()
    d.setDate(1) // Primer día del mes actual
    return d.toISOString().split('T')[0]
  })
  const [endDate, setEndDate] = useState(() => {
    const d = new Date()
    d.setMonth(d.getMonth() + 1)
    d.setDate(0) // Último día del mes actual
    return d.toISOString().split('T')[0]
  })

  useEffect(() => {
    const fetchExpenses = async () => {
      try {
        const res = await fetch('/api/expenses')
        if (res.ok) {
          const data = await res.json()
          setExpenses(data.expenses)
        }
      } catch (error) {
        console.error('Error fetching expenses:', error)
      } finally {
        setIsLoadingExpenses(false)
      }
    }
    
    if (user) {
      fetchExpenses()
    }
  }, [user])

  const filteredExpenses = useMemo(() => {
    return expenses.filter(exp => {
      return exp.date >= startDate && exp.date <= endDate
    })
  }, [expenses, startDate, endDate])

  const totalSpent = filteredExpenses.reduce((acc, curr) => acc + curr.amount, 0)

  const expensesByCategory = useMemo(() => {
    const grouped = filteredExpenses.reduce((acc, curr) => {
      acc[curr.category] = (acc[curr.category] || 0) + curr.amount
      return acc
    }, {} as Record<string, number>)
    
    return Object.entries(grouped).map(([name, value]) => ({ name, value }))
  }, [filteredExpenses])

  const COLORS = ['#f97316', '#3b82f6', '#a855f7', '#ec4899', '#6b7280']

  const parseOCRText = (text: string) => {
    // 1. Limpieza y Preparación
    // Dividimos el texto original en líneas
    const originalLines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0)
    
    // Creamos una versión en minúsculas y sin espacios múltiples para facilitar la búsqueda
    const cleanLines = originalLines.map(l => l.toLowerCase().replace(/\s+/g, ' '))
    const textLower = cleanLines.join('\n')

    // 2. Heurística para la Descripción (Nombre del Comercio)
    let description = 'Gasto detectado (OCR)'
    
    // Palabras clave a ignorar en la descripción
    const descIgnoreWords = ['factura', 'ticket', 'rfc', 'sucursal', 'tel', 'cp', 'dirección', 'direccion']
    
    // Tomamos las primeras 5 líneas legibles
    const firstLines = originalLines.slice(0, 5)
    
    for (const line of firstLines) {
      const lineLower = line.toLowerCase()
      
      // Descartar si tiene menos de 4 caracteres
      if (line.length < 4) continue
      
      // Descartar si solo contiene números, fechas, horas o símbolos
      // Esta regex verifica si la línea NO contiene al menos una letra
      if (!/[a-zA-Z]/.test(line)) continue
      
      // Descartar si contiene palabras clave no deseadas
      const hasIgnoreWord = descIgnoreWords.some(word => lineLower.includes(word))
      if (hasIgnoreWord) continue
      
      // Si sobrevive a los filtros, es nuestra descripción
      description = line.replace(/[*#\-:.,$]/g, '').trim().toUpperCase()
      description = description.substring(0, 30) // Limitar longitud
      break
    }

    // 3. Heurística para el Monto Total
    let amount = 0
    const positiveKeywords = ['total', 'importe', 'total a pagar', 'venta total', 'suma']
    const negativeKeywords = ['subtotal', 'sub', 'efectivo', 'cambio', 'tarjeta', 'iva', 'impuesto', 'desc', 'descuento']
    
    for (const line of cleanLines) {
      // Verificar si contiene alguna palabra positiva
      const hasPositive = positiveKeywords.some(word => line.includes(word))
      
      // Verificar si contiene alguna palabra negativa
      const hasNegative = negativeKeywords.some(word => line.includes(word))
      
      if (hasPositive && !hasNegative) {
        // Extraer el valor numérico (soporta 1234.56, 1,234.56, 1234,56)
        // Ignora símbolos de moneda
        const match = line.match(/(?:^|\s|[$A-Z])(\d{1,3}(?:[.,]\d{3})*[.,]\d{2})(?:\s|$)/)
        if (match && match[1]) {
          // Normalizar el número (quitar comas de miles, cambiar coma decimal a punto)
          let numStr = match[1]
          if (numStr.includes(',') && numStr.includes('.')) {
            // Formato 1,234.56
            numStr = numStr.replace(/,/g, '')
          } else if (numStr.includes(',')) {
            // Formato 1234,56
            numStr = numStr.replace(',', '.')
          }
          amount = parseFloat(numStr)
          break
        }
      }
    }

    // Estrategia de respaldo (Fallback) para el Total
    if (amount === 0) {
      // Buscar todos los números con exactamente dos decimales
      const matches = text.match(/\d{1,3}(?:[.,]\d{3})*[.,]\d{2}/g)
      if (matches) {
        const validNumbers = matches.map(numStr => {
          let normalized = numStr
          if (normalized.includes(',') && normalized.includes('.')) {
            normalized = normalized.replace(/,/g, '')
          } else if (normalized.includes(',')) {
            normalized = normalized.replace(',', '.')
          }
          return parseFloat(normalized)
        }).filter(n => !isNaN(n) && n < 100000) // Filtrar posibles códigos postales gigantes
        
        if (validNumbers.length > 0) {
          amount = Math.max(...validNumbers)
        }
      }
    }

    // Lógica mejorada para extraer la fecha (permite espacios alrededor de los guiones/barras)
    const dateMatch = text.match(/(\d{1,2})\s*[\/\-]\s*(\d{1,2})\s*[\/\-]\s*(\d{2,4})/)
    let date = new Date().toISOString().split('T')[0]
    if (dateMatch) {
      let part1 = parseInt(dateMatch[1])
      let part2 = parseInt(dateMatch[2])
      let year = dateMatch[3]
      
      if (year.length === 2) year = '20' + year
      
      let day, month
      // Detectar si es MM-DD-YY (ej. 01-22-19)
      if (part1 <= 12 && part2 > 12) {
        month = part1
        day = part2
      } else if (part2 <= 12 && part1 > 12) {
        // DD-MM-YY
        day = part1
        month = part2
      } else {
        // Por defecto asumimos DD-MM-YYYY si ambos son <= 12
        day = part1
        month = part2
      }

      const parsedDate = new Date(`${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`)
      if (!isNaN(parsedDate.getTime())) {
        date = parsedDate.toISOString().split('T')[0]
      }
    }

    // Lógica para inferir categoría
    let category = 'Otros'
    if (textLower.includes('restaurante') || textLower.includes('comida') || textLower.includes('supermercado') || textLower.includes('oxxo') || textLower.includes('walmart') || textLower.includes('h-e-b') || textLower.includes('heb')) {
      category = 'Alimentación'
    } else if (textLower.includes('gasolina') || textLower.includes('uber') || textLower.includes('taxi') || textLower.includes('transporte')) {
      category = 'Transporte'
    } else if (textLower.includes('cfe') || textLower.includes('telmex') || textLower.includes('agua') || textLower.includes('internet')) {
      category = 'Servicios'
    } else if (textLower.includes('cine') || textLower.includes('netflix') || textLower.includes('spotify')) {
      category = 'Entretenimiento'
    }

    return { monto: amount, descripcion: description, fecha: date, categoria: category }
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0]
      setIsUploading(true)
      
      try {
        const result = await Tesseract.recognize(file, 'spa', {
          logger: m => console.log(m)
        })
        
        const text = result.data.text
        console.log("Texto extraído por OCR:", text)
        
        // 4. Actualización del Estado
        const { monto, descripcion, fecha, categoria } = parseOCRText(text)
        
        if (monto === 0) {
           alert('No se pudo detectar un monto válido en el recibo. Por favor, ingréselo manualmente.')
        }

        setFormDescription(descripcion)
        setFormAmount(monto > 0 ? monto.toString() : '')
        setFormDate(fecha)
        if (categoria !== 'Otros') {
          setFormCategory(categoria)
        }
        
      } catch (error) {
        console.error("Error en OCR:", error)
        alert('Error al procesar la imagen.')
      } finally {
        setIsUploading(false)
      }
    }
  }

  const handleSaveExpense = async () => {
    if (!formDescription || !formAmount || !formDate) {
      alert('Por favor, completa todos los campos.')
      return
    }

    try {
      const res = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: formDescription,
          amount: parseFloat(formAmount),
          category: formCategory,
          date: formDate
        })
      })

      if (res.ok) {
        const data = await res.json()
        setExpenses([data.expense, ...expenses])
        setFormDescription('')
        setFormAmount('')
        setFormCategory('Alimentación')
        setFormDate(new Date().toISOString().split('T')[0])
      } else {
        const errorData = await res.json()
        alert(`Error: ${errorData.error}`)
      }
    } catch (error) {
      console.error('Error saving expense:', error)
      alert('Error al guardar el gasto')
    }
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN'
    }).format(amount)
  }

  const getCategoryStyle = (category: string) => {
    switch (category) {
      case 'Alimentación': return { bg: 'bg-orange-500/10', text: 'text-orange-500', icon: '🍔' }
      case 'Transporte': return { bg: 'bg-blue-500/10', text: 'text-blue-500', icon: '🚗' }
      case 'Servicios': return { bg: 'bg-purple-500/10', text: 'text-purple-500', icon: '⚡' }
      case 'Entretenimiento': return { bg: 'bg-pink-500/10', text: 'text-pink-500', icon: '🎬' }
      default: return { bg: 'bg-gray-500/10', text: 'text-gray-500', icon: '📦' }
    }
  }

  return (
    <div className="min-h-screen bg-[#1a1a1a] font-sans text-white transition-colors duration-300 selection:bg-orange-500/30">
      {/* Header */}
      <nav className="sticky top-0 z-50 bg-[#1a1a1a]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-20 items-center">
            <div className="flex items-center gap-3">
              <div className="bg-[#ea580c] p-2.5 rounded-xl shadow-lg shadow-orange-500/20">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>
              </div>
              <h1 className="text-2xl font-extrabold text-white tracking-tight">Finanzas OCR</h1>
            </div>
            <div className="flex items-center gap-6">
              {user?.email === 'admin@admin.com' && (
                <>
                  <button onClick={() => window.location.href = '/admin'} className="text-sm font-bold text-orange-500 hover:text-orange-400 transition-colors">
                    Admin
                  </button>
                  <div className="h-8 w-px bg-white/10"></div>
                </>
              )}
              <div className="flex items-center gap-3 cursor-pointer group">
                <div className="w-10 h-10 rounded-full bg-[#242424] flex items-center justify-center text-white font-bold text-sm ring-2 ring-white/10 shadow-sm group-hover:scale-105 transition-transform">
                  {user?.name?.charAt(0).toUpperCase() || 'U'}
                </div>
                <span className="text-sm font-medium hidden sm:block text-gray-300">{user?.name || 'Usuario'}</span>
              </div>
              <button onClick={handleLogout} className="text-sm font-bold text-gray-400 hover:text-red-400 transition-colors">
                Salir
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {/* Bento Grid Layout */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          
          {/* KPI: Total Gastado con Sparkline */}
          <div className="col-span-1 md:col-span-12 bg-[#242424] rounded-3xl p-8 shadow-sm border border-white/5 relative overflow-hidden group">
            <div className="absolute top-0 right-0 -mt-4 -mr-4 w-32 h-32 bg-orange-500/10 rounded-full blur-3xl group-hover:scale-150 transition-transform duration-700"></div>
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-orange-500/10 rounded-xl">
                  <svg className="w-6 h-6 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                </div>
                <h2 className="text-sm font-bold text-gray-400 uppercase tracking-wider">Total Gastado</h2>
              </div>
              <p className="text-5xl sm:text-6xl font-extrabold mt-4 text-white">
                {formatCurrency(totalSpent)}
              </p>
            </div>
            {/* Sparkline simulado */}
            <div className="absolute bottom-0 left-0 right-0 h-24 opacity-10 pointer-events-none">
              <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="w-full h-full text-orange-500" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M0 40 Q 10 30, 20 35 T 40 20 T 60 25 T 80 10 T 100 5" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M0 40 Q 10 30, 20 35 T 40 20 T 60 25 T 80 10 T 100 5 L 100 40 L 0 40 Z" fill="currentColor" stroke="none" className="opacity-20" />
              </svg>
            </div>
          </div>

          {/* Formulario OCR (Dropzone) */}
          <div className="col-span-1 md:col-span-12 lg:col-span-5 bg-[#242424] rounded-3xl p-8 shadow-sm border border-white/5">
            <h2 className="text-xl font-extrabold text-white mb-6 flex items-center gap-3">
              <div className="p-2 bg-orange-500/10 rounded-xl text-orange-500">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
              </div>
              Añadir Gasto
            </h2>
            
            <div className="mb-8">
              <div className="relative group">
                <div className="absolute -inset-0.5 bg-orange-500 rounded-2xl blur opacity-0 group-hover:opacity-20 transition duration-500"></div>
                <div className="relative flex justify-center px-6 pt-10 pb-12 border-2 border-dashed border-zinc-700 rounded-2xl bg-[#1a1a1a]/50 hover:bg-[#1a1a1a] hover:border-orange-500 transition-all duration-300">
                  <div className="space-y-3 text-center">
                    <div className="mx-auto w-20 h-20 bg-[#242424] rounded-full shadow-sm flex items-center justify-center mb-4 group-hover:scale-110 group-hover:shadow-orange-500/20 transition-all duration-300">
                      <svg className="h-10 w-10 text-orange-500" stroke="currentColor" fill="none" viewBox="0 0 48 48" aria-hidden="true">
                        <path d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                    <div className="flex text-sm text-gray-400 justify-center">
                      <label htmlFor="file-upload" className="relative cursor-pointer rounded-md font-bold text-orange-500 hover:text-orange-400 focus-within:outline-none">
                        <span>Sube un recibo para escanear</span>
                        <input id="file-upload" name="file-upload" type="file" className="sr-only" accept="image/*" onChange={handleFileUpload} disabled={isUploading} />
                      </label>
                    </div>
                    <p className="text-xs font-medium text-gray-500">IA extraerá los datos automáticamente</p>
                  </div>
                  {isUploading && (
                    <div className="absolute inset-0 bg-[#242424]/90 backdrop-blur-sm rounded-2xl flex flex-col items-center justify-center z-10">
                      <div className="relative w-16 h-16 mb-4">
                        <div className="absolute inset-0 rounded-full border-t-2 border-orange-500 animate-spin"></div>
                        <div className="absolute inset-2 rounded-full border-r-2 border-orange-400 animate-spin animation-delay-150"></div>
                      </div>
                      <p className="text-sm font-bold text-orange-500 animate-pulse">Analizando recibo...</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="relative my-8">
              <div className="absolute inset-0 flex items-center" aria-hidden="true">
                <div className="w-full border-t border-zinc-700" />
              </div>
              <div className="relative flex justify-center">
                <span className="px-4 bg-[#242424] text-xs font-bold text-gray-400 uppercase tracking-widest">Ingreso Manual</span>
              </div>
            </div>

            <form className="space-y-5">
              <div>
                <input type="text" value={formDescription} onChange={(e) => setFormDescription(e.target.value)} placeholder="Descripción del gasto" className="block w-full bg-white border-transparent rounded-md py-3 px-4 text-black placeholder-gray-500 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 sm:text-sm transition-all duration-300" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <span className="text-gray-500 font-bold">$</span>
                  </div>
                  <input type="number" value={formAmount} onChange={(e) => setFormAmount(e.target.value)} placeholder="0.00" className="block w-full pl-8 bg-white border-transparent rounded-md py-3 px-4 text-black placeholder-gray-500 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 sm:text-sm transition-all duration-300" />
                </div>
                <select value={formCategory} onChange={(e) => setFormCategory(e.target.value)} className="block w-full bg-white border-transparent rounded-md py-3 px-4 text-black focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 sm:text-sm transition-all duration-300 appearance-none">
                  <option>Alimentación</option>
                  <option>Transporte</option>
                  <option>Servicios</option>
                  <option>Entretenimiento</option>
                  <option>Otros</option>
                </select>
                <input type="date" value={formDate} onChange={(e) => setFormDate(e.target.value)} className="block w-full bg-white border-transparent rounded-md py-3 px-4 text-black placeholder-gray-500 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 sm:text-sm transition-all duration-300" />
              </div>
              <button type="button" onClick={handleSaveExpense} className="w-full bg-[#ea580c] text-white rounded-md py-3 px-4 text-sm font-bold hover:bg-[#c2410c] transition-all duration-300 mt-4">
                Guardar Gasto
              </button>
            </form>
          </div>

          {/* Gráfico de Gastos */}
          <div className="col-span-1 md:col-span-12 lg:col-span-5 bg-[#242424] rounded-3xl p-8 shadow-sm border border-white/5">
            <h2 className="text-xl font-extrabold text-white mb-6">Distribución de Gastos</h2>
            {expensesByCategory.length > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={expensesByCategory}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {expensesByCategory.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip 
                      formatter={(value: number) => formatCurrency(value)}
                      contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }}
                    />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-64 flex items-center justify-center text-gray-500 text-sm">
                No hay datos para mostrar en este periodo
              </div>
            )}
          </div>

          {/* Historial de Gastos (Lista de Alta Fidelidad) */}
          <div className="col-span-1 md:col-span-12 lg:col-span-7 bg-[#242424] rounded-3xl p-8 shadow-sm border border-white/5 flex flex-col">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
              <h2 className="text-xl font-extrabold text-white">Historial Reciente</h2>
              
              <div className="flex items-center gap-2 bg-[#1a1a1a] p-1 rounded-lg border border-white/5">
                <input 
                  type="date" 
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="bg-transparent text-xs text-gray-300 px-2 py-1 outline-none"
                />
                <span className="text-gray-500">-</span>
                <input 
                  type="date" 
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="bg-transparent text-xs text-gray-300 px-2 py-1 outline-none"
                />
              </div>

              <button onClick={() => {
                const csvContent = "Fecha,Descripción,Categoría,Monto\n"
                  + filteredExpenses.map(e => `${e.date},"${e.description}",${e.category},${e.amount}`).join("\n");
                const blob = new Blob(["\uFEFF" + csvContent], { type: 'text/csv;charset=utf-8;' });
                const url = URL.createObjectURL(blob);
                const link = document.createElement("a");
                link.setAttribute("href", url);
                link.setAttribute("download", `reporte_gastos_${startDate}_al_${endDate}.csv`);
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                URL.revokeObjectURL(url);
              }} className="relative group inline-flex items-center gap-2 text-sm font-bold text-orange-500 bg-orange-500/10 px-4 py-2 rounded-xl overflow-hidden transition-all">
                <div className="absolute inset-0 bg-orange-500/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out"></div>
                <span className="relative flex items-center gap-2">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                  Exportar Reporte
                </span>
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto pr-2 space-y-3">
              {isLoadingExpenses ? (
                <div className="flex justify-center items-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500"></div>
                </div>
              ) : filteredExpenses.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="w-16 h-16 bg-[#1a1a1a] rounded-full flex items-center justify-center mb-4">
                    <svg className="w-8 h-8 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" /></svg>
                  </div>
                  <p className="text-sm font-bold text-gray-400">No hay gastos registrados</p>
                  <p className="text-xs text-gray-500 mt-1">Sube un recibo para comenzar</p>
                </div>
              ) : (
                filteredExpenses.map((expense) => {
                const style = getCategoryStyle(expense.category)
                return (
                  <div key={expense.id} className="group flex items-center justify-between p-4 rounded-2xl hover:bg-[#1a1a1a] border border-transparent hover:border-white/5 transition-all duration-300 cursor-pointer">
                    <div className="flex items-center gap-4">
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-xl ${style.bg} group-hover:scale-110 transition-transform duration-300`}>
                        {style.icon}
                      </div>
                      <div>
                        <p className="text-base font-bold text-white">{expense.description}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className={`text-xs font-bold px-2 py-0.5 rounded-md ${style.bg} ${style.text}`}>
                            {expense.category}
                          </span>
                          <span className="text-xs font-medium text-gray-500">• {expense.date}</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-extrabold text-white group-hover:text-orange-500 transition-colors">
                        -{formatCurrency(expense.amount)}
                      </p>
                    </div>
                  </div>
                )
              }))}
            </div>
          </div>

        </div>
      </main>
    </div>
  )
}

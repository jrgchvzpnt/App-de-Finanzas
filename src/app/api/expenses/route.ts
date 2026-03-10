import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import * as jose from 'jose'
import { prisma } from '../../../lib/prisma'

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || 'super-secret-key-change-in-production'
)

async function getUserFromToken() {
  const cookieStore = await cookies()
  const token = cookieStore.get('auth_token')?.value

  if (!token) return null

  try {
    const { payload } = await jose.jwtVerify(token, JWT_SECRET)
    return payload as { userId: string, email: string }
  } catch (error) {
    return null
  }
}

export async function GET() {
  try {
    const user = await getUserFromToken()
    if (!user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const expenses = await prisma.expense.findMany({
      where: { userId: user.userId },
      include: { category: true },
      orderBy: { date: 'desc' }
    })

    // Formatear para el frontend
    const formattedExpenses = expenses.map(exp => ({
      id: exp.id,
      description: exp.description,
      amount: exp.amount,
      category: exp.category.name,
      date: exp.date.toISOString().split('T')[0]
    }))

    return NextResponse.json({ expenses: formattedExpenses })
  } catch (error) {
    console.error('Error fetching expenses:', error)
    return NextResponse.json({ error: 'Error al obtener gastos' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const user = await getUserFromToken()
    if (!user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const body = await request.json()
    const { description, amount, category, date } = body

    if (!description || !amount || !category || !date) {
      return NextResponse.json({ error: 'Faltan campos requeridos' }, { status: 400 })
    }

    // Buscar o crear la categoría
    let categoryRecord = await prisma.category.findUnique({
      where: { name: category }
    })

    if (!categoryRecord) {
      categoryRecord = await prisma.category.create({
        data: { name: category }
      })
    }

    // Crear el gasto
    const expense = await prisma.expense.create({
      data: {
        description,
        amount: parseFloat(amount),
        date: new Date(date),
        userId: user.userId,
        categoryId: categoryRecord.id
      },
      include: { category: true }
    })

    return NextResponse.json({
      expense: {
        id: expense.id,
        description: expense.description,
        amount: expense.amount,
        category: expense.category.name,
        date: expense.date.toISOString().split('T')[0]
      }
    })
  } catch (error) {
    console.error('Error creating expense:', error)
    return NextResponse.json({ error: 'Error al crear gasto' }, { status: 500 })
  }
}

import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import jwt from 'jsonwebtoken'
import { prisma } from '../../../lib/prisma'

const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-key-change-in-production'

export async function GET() {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get('auth_token')?.value

    if (!token) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
    }

    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string }
    
    const categories = await prisma.category.findMany({
      where: { userId: decoded.userId },
      orderBy: { name: 'asc' }
    })

    return NextResponse.json({ categories }, { status: 200 })
  } catch (error) {
    return NextResponse.json({ error: 'Error al obtener categorías' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get('auth_token')?.value

    if (!token) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
    }

    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string }
    const { name } = await request.json()

    if (!name) {
      return NextResponse.json({ error: 'El nombre de la categoría es requerido' }, { status: 400 })
    }

    const existingCategory = await prisma.category.findFirst({
      where: {
        name,
        userId: decoded.userId
      }
    })

    if (existingCategory) {
      return NextResponse.json({ error: 'La categoría ya existe' }, { status: 400 })
    }

    const category = await prisma.category.create({
      data: {
        name,
        userId: decoded.userId
      }
    })

    return NextResponse.json({ category }, { status: 201 })
  } catch (error) {
    return NextResponse.json({ error: 'Error al crear categoría' }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get('auth_token')?.value

    if (!token) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
    }

    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string }
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'ID de categoría requerido' }, { status: 400 })
    }

    // Verificar que la categoría pertenece al usuario
    const category = await prisma.category.findFirst({
      where: { id, userId: decoded.userId }
    })

    if (!category) {
      return NextResponse.json({ error: 'Categoría no encontrada' }, { status: 404 })
    }

    // Verificar si hay gastos asociados
    const expensesCount = await prisma.expense.count({
      where: { categoryId: id }
    })

    if (expensesCount > 0) {
      return NextResponse.json({ error: 'No se puede eliminar una categoría con gastos asociados' }, { status: 400 })
    }

    await prisma.category.delete({
      where: { id }
    })

    return NextResponse.json({ message: 'Categoría eliminada' }, { status: 200 })
  } catch (error) {
    return NextResponse.json({ error: 'Error al eliminar categoría' }, { status: 500 })
  }
}

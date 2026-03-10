import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  const email = 'admin@admin.com'
  const password = 'admin'
  const name = 'Administrador'

  const existingAdmin = await prisma.user.findUnique({
    where: { email }
  })

  if (existingAdmin) {
    console.log('El usuario admin ya existe.')
    return
  }

  const hashedPassword = await bcrypt.hash(password, 10)

  const admin = await prisma.user.create({
    data: {
      email,
      password: hashedPassword,
      name,
      categories: {
        create: [
          { name: 'Alimentación' },
          { name: 'Transporte' },
          { name: 'Servicios' },
          { name: 'Entretenimiento' },
          { name: 'Otros' },
        ]
      }
    }
  })

  console.log('Usuario admin creado exitosamente:')
  console.log(`Email: ${email}`)
  console.log(`Password: ${password}`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })

import "dotenv/config"
import { PrismaClient } from "./generated/prisma/client"
import { PrismaMariaDb } from "@prisma/adapter-mariadb"
import bcrypt from "bcrypt"

const adapter = new PrismaMariaDb({
  host: process.env.DATABASE_HOST,
  user: process.env.DATABASE_USER,
  password: process.env.DATABASE_PASSWORD,
  database: process.env.DATABASE_NAME,
  connectionLimit: 5,
})

const prisma = new PrismaClient({ adapter })

async function main() {
  const hash = await bcrypt.hash("123456", 10)
  const user = await prisma.usuario.create({
    data: {
      nome: "Admin",
      email: "admin@lanhouse.com",
      senha: hash,
      nivel: 3
    }
  })
  console.log("Usuário criado:", user)
}

main().catch(console.error).finally(() => prisma.$disconnect())
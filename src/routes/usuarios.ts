import { prisma } from "../../lib/prisma"
import { Router } from "express"
import { z } from "zod"
import { hashSenha } from "../../lib/auth"
import { autenticacao, verificaNivel, registraLog, obtemIp } from "../../lib/middlewares"
import { tratarErro, errosZod, RegraNegocio } from "../../lib/erros"

const router = Router()

const usuarioSchema = z.object({
  nome: z.string()
    .min(3, "Nome deve possuir no mínimo 3 caracteres")
    .max(60, "Nome deve ter no máximo 60 caracteres"),
  email: z.email("E-mail inválido"),
  senha: z.string()
    .min(6, "Senha deve ter no mínimo 6 caracteres")
    .max(100, "Senha deve ter no máximo 100 caracteres"),
  nivel: z.number().int().min(1, "Nível mínimo é 1").max(3, "Nível máximo é 3").optional()
})

const usuarioUpdateSchema = z.object({
  nome: z.string()
    .min(3, "Nome deve possuir no mínimo 3 caracteres")
    .max(60, "Nome deve ter no máximo 60 caracteres")
    .optional(),
  email: z.email("E-mail inválido").optional(),
  senha: z.string()
    .min(6, "Senha deve ter no mínimo 6 caracteres")
    .max(100, "Senha deve ter no máximo 100 caracteres")
    .optional(),
  nivel: z.number().int().min(1, "Nível mínimo é 1").max(3, "Nível máximo é 3").optional()
})

// GET /usuarios - Lista todos (requer autenticação)
router.get("/", autenticacao, async (req, res) => {
  // #swagger.tags = ['Usuários']
  // #swagger.summary = 'Lista todos os usuários'
  // #swagger.security = [{ bearerAuth: [] }]
  try {
    const usuarios = await prisma.usuario.findMany({
      select: { id: true, nome: true, email: true, nivel: true, bloqueado: true, ultimoLogin: true, criadoEm: true },
      orderBy: { nome: "asc" }
    })
    res.status(200).json(usuarios)
  } catch (error) {
    tratarErro(error, res)
  }
})

// GET /usuarios/:id - Busca um usuário (requer autenticação)
router.get("/:id", autenticacao, async (req, res) => {
  // #swagger.tags = ['Usuários']
  // #swagger.summary = 'Busca um usuário pelo id'
  // #swagger.security = [{ bearerAuth: [] }]
  const { id } = req.params
  try {
    const usuario = await prisma.usuario.findUnique({
      where: { id: Number(id) },
      select: { id: true, nome: true, email: true, nivel: true, bloqueado: true, ultimoLogin: true, criadoEm: true }
    })
    if (!usuario) {
      res.status(404).json({ erro: "Usuário não encontrado" })
      return
    }
    res.status(200).json(usuario)
  } catch (error) {
    tratarErro(error, res)
  }
})

// POST /usuarios - Cadastra usuário (requer nível 2)
router.post("/", autenticacao, verificaNivel(2), async (req, res) => {
  // #swagger.tags = ['Usuários']
  // #swagger.summary = 'Cadastra um usuário (requer nível 2)'
  // #swagger.security = [{ bearerAuth: [] }]
  // #swagger.requestBody = {
  //   required: true,
  //   content: {
  //     "application/json": {
  //       schema: {
  //         type: "object",
  //         required: ["nome", "email", "senha"],
  //         properties: {
  //           nome: { type: "string", example: "João Silva" },
  //           email: { type: "string", example: "joao@email.com" },
  //           senha: { type: "string", example: "123456" },
  //           nivel: { type: "integer", minimum: 1, maximum: 3, example: 1 }
  //         }
  //       }
  //     }
  //   }
  // }
  const valida = usuarioSchema.safeParse(req.body)
  if (!valida.success) {
    res.status(400).json({ erros: errosZod(valida.error.issues) })
    return
  }

  const { nome, email, senha, nivel = 1 } = valida.data

  try {
    const usuario = await prisma.$transaction(async (tx) => {
      const hash = await hashSenha(senha)
      const novo = await tx.usuario.create({
        data: { nome, email, senha: hash, nivel },
        select: { id: true, nome: true, email: true, nivel: true, bloqueado: true, criadoEm: true }
      })

      await registraLog(
        req.usuario!.id,
        "CRIAR_USUARIO",
        `Usuário criado: ${novo.nome} (${novo.email}) - Nível ${novo.nivel}`,
        obtemIp(req)
      )

      return novo
    })

    res.status(201).json(usuario)
  } catch (error) {
    tratarErro(error, res)
  }
})

// PUT /usuarios/:id - Altera usuário (requer nível 2)
router.put("/:id", autenticacao, verificaNivel(2), async (req, res) => {
  // #swagger.tags = ['Usuários']
  // #swagger.summary = 'Altera os dados de um usuário (requer nível 2)'
  // #swagger.security = [{ bearerAuth: [] }]
  const { id } = req.params
  const valida = usuarioUpdateSchema.safeParse(req.body)
  if (!valida.success) {
    res.status(400).json({ erros: errosZod(valida.error.issues) })
    return
  }

  const dados = { ...valida.data }
  if (dados.senha) {
    dados.senha = await hashSenha(dados.senha)
  }

  try {
    const usuario = await prisma.$transaction(async (tx) => {
      const atual = await tx.usuario.update({
        where: { id: Number(id) },
        data: dados,
        select: { id: true, nome: true, email: true, nivel: true, bloqueado: true, ultimoLogin: true, criadoEm: true }
      })

      await registraLog(
        req.usuario!.id,
        "ATUALIZAR_USUARIO",
        `Usuário atualizado: ${atual.nome} (${atual.email})`,
        obtemIp(req)
      )

      return atual
    })

    res.status(200).json(usuario)
  } catch (error) {
    tratarErro(error, res)
  }
})

// DELETE /usuarios/:id - Exclui usuário (requer nível 3)
router.delete("/:id", autenticacao, verificaNivel(3), async (req, res) => {
  // #swagger.tags = ['Usuários']
  // #swagger.summary = 'Exclui um usuário (requer nível 3)'
  // #swagger.security = [{ bearerAuth: [] }]
  const { id } = req.params
  const usuarioId = Number(id)

  try {
    const resultado = await prisma.$transaction(async (tx) => {
      const usuario = await tx.usuario.findUnique({ where: { id: usuarioId } })
      if (!usuario) throw new RegraNegocio("Usuário não encontrado", 404)

      // Impede auto-exclusão
      if (usuario.id === req.usuario!.id) {
        throw new RegraNegocio("Não é possível excluir o próprio usuário")
      }

      await tx.log.deleteMany({ where: { usuarioId } })
      await tx.usuario.delete({ where: { id: usuarioId } })

      await registraLog(
        req.usuario!.id,
        "EXCLUIR_USUARIO",
        `Usuário excluído: ${usuario.nome} (${usuario.email})`,
        obtemIp(req)
      )

      return { mensagem: "Usuário excluído com sucesso" }
    })

    res.status(200).json(resultado)
  } catch (error) {
    // Registra tentativa negada por falta de permissão
    if (error instanceof RegraNegocio && error.status === 403) {
      await registraLog(
        req.usuario?.id || 0,
        "ACESSO_NEGADO",
        `Tentativa de excluir usuário ${id} negada: ${error.message}`,
        obtemIp(req)
      )
    }
    tratarErro(error, res)
  }
})

export default router
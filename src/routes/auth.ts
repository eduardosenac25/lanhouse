import { prisma } from "../../lib/prisma"
import { Router } from "express"
import { z } from "zod"
import { verificaSenha, geraToken, type TokenPayload } from "../../lib/auth"
import { autenticacao, verificaNivel, registraLog, obtemIp } from "../../lib/middlewares"
import { tratarErro, errosZod, RegraNegocio } from "../../lib/erros"

const router = Router()

const loginSchema = z.object({
  email: z.email("E-mail inválido"),
  senha: z.string().min(1, "Senha é obrigatória")
})

const formatoDataHora = (data: Date): string => {
  return data.toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit"
  }).replace(",", "")
}

// POST /auth/login - Login com 3 recursos de segurança
router.post("/login", async (req, res) => {
  /*
    #swagger.tags = ['Autenticação']
    #swagger.summary = 'Login do usuário (com controle de tentativas, bloqueio e último login)'
    #swagger.requestBody = {
      required: true,
      content: {
        "application/json": {
          schema: {
            type: "object",
            required: ["email", "senha"],
            properties: {
              email: { type: "string", example: "joao@email.com" },
              senha: { type: "string", example: "123456" }
            }
          }
        }
      }
    }
    #swagger.responses[200] = {
      description: 'Login bem-sucedido',
      content: {
        "application/json": {
          example: {
            token: "eyJhbGciOiJIUzI1NiIs...",
            usuario: { id: 1, nome: "João", email: "joao@email.com", nivel: 2 },
            mensagem: "Bem-vindo, João! Seu último acesso ao sistema foi em 25/11/2026 14:30."
          }
        }
      }
    }
    #swagger.responses[401] = {
      description: 'Credenciais inválidas ou usuário bloqueado',
      content: {
        "application/json": {
          examples: {
            senhaIncorreta: { value: { erro: "Senha incorreta. Tentativas: 1/3" } },
            bloqueado: { value: { erro: "Usuário bloqueado por excesso de tentativas inválidas" } }
          }
        }
      }
    }
  */
  const valida = loginSchema.safeParse(req.body)
  if (!valida.success) {
    res.status(400).json({ erros: errosZod(valida.error.issues) })
    return
  }

  const { email, senha } = valida.data

  try {
    const usuario = await prisma.usuario.findUnique({
      where: { email }
    })

    if (!usuario) {
      res.status(401).json({ erro: "E-mail ou senha inválidos" })
      return
    }

    // RECURSO 2: Verifica se usuário está bloqueado
    if (usuario.bloqueado) {
      await registraLog(
        usuario.id,
        "LOGIN_BLOQUEADO",
        `Tentativa de login em usuário bloqueado: ${email}`,
        obtemIp(req)
      )
      res.status(403).json({ erro: "Usuário bloqueado por excesso de tentativas inválidas" })
      return
    }

    const senhaValida = await verificaSenha(senha, usuario.senha)

    if (!senhaValida) {
      // RECURSO 2: Incrementa tentativas
      const novasTentativas = usuario.tentativas + 1
      const deveBloquear = novasTentativas >= 3

      await prisma.usuario.update({
        where: { id: usuario.id },
        data: {
          tentativas: novasTentativas,
          bloqueado: deveBloquear
        }
      })

      await registraLog(
        usuario.id,
        "LOGIN_INVALIDO",
        `Senha incorreta para ${email}. Tentativa ${novasTentativas}/3${deveBloquear ? " - USUÁRIO BLOQUEADO" : ""}`,
        obtemIp(req)
      )

      if (deveBloquear) {
        await registraLog(
          usuario.id,
          "USUARIO_BLOQUEADO",
          `Usuário bloqueado após ${novasTentativas} tentativas inválidas de login`,
          obtemIp(req)
        )
        res.status(403).json({ erro: "Usuário bloqueado por excesso de tentativas inválidas" })
        return
      }

      res.status(401).json({ erro: `Senha incorreta. Tentativas: ${novasTentativas}/3` })
      return
    }

    // RECURSO 2: Login bem-sucedido - zera tentativas
    // RECURSO 3: Lê o últimoLogin ANTES de atualizar
    const ultimoLoginAnterior = usuario.ultimoLogin

    let mensagem: string
    if (ultimoLoginAnterior) {
      mensagem = `Bem-vindo, ${usuario.nome}! Seu último acesso ao sistema foi em ${formatoDataHora(ultimoLoginAnterior)}.`
    } else {
      mensagem = `Bem-vindo, ${usuario.nome}! Este é o seu primeiro acesso ao sistema.`
    }

    await prisma.usuario.update({
      where: { id: usuario.id },
      data: {
        tentativas: 0,
        ultimoLogin: new Date()
      }
    })

    // RECURSO 1: Inclui nível no token JWT
    const payload: TokenPayload = {
      id: usuario.id,
      nome: usuario.nome,
      email: usuario.email,
      nivel: usuario.nivel
    }
    const token = geraToken(payload)

    await registraLog(
      usuario.id,
      "LOGIN_SUCESSO",
      `Login realizado com sucesso: ${email}`,
      obtemIp(req)
    )

    res.status(200).json({
      token,
      usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email, nivel: usuario.nivel },
      mensagem
    })
  } catch (error) {
    tratarErro(error, res)
  }
})

// POST /auth/desbloquear - Desbloqueia usuário (requer nível 3)
router.post("/desbloquear", autenticacao, verificaNivel(3), async (req, res) => {
  /*
    #swagger.tags = ['Autenticação']
    #swagger.summary = 'Desbloqueia um usuário (requer nível 3)'
    #swagger.security = [{ bearerAuth: [] }]
    #swagger.requestBody = {
      required: true,
      content: {
        "application/json": {
          schema: {
            type: "object",
            required: ["email"],
            properties: {
              email: { type: "string", example: "joao@email.com" }
            }
          }
        }
      }
    }
    #swagger.responses[200] = {
      description: 'Usuário desbloqueado',
      content: {
        "application/json": {
          example: { mensagem: "Usuário joao@email.com desbloqueado com sucesso", usuario: { id: 1, email: "joao@email.com", bloqueado: false, tentativas: 0 } }
        }
      }
    }
    #swagger.responses[404] = {
      description: 'Usuário não encontrado'
    }
    #swagger.responses[403] = {
      description: 'Acesso negado - nível insuficiente'
    }
  */
  const { email } = req.body

  if (!email || typeof email !== "string") {
    res.status(400).json({ erro: "E-mail é obrigatório" })
    return
  }

  try {
    const resultado = await prisma.$transaction(async (tx) => {
      const usuario = await tx.usuario.findUnique({ where: { email } })
      if (!usuario) throw new RegraNegocio("Usuário não encontrado", 404)

      if (!usuario.bloqueado && usuario.tentativas === 0) {
        return { mensagem: `Usuário ${email} já está desbloqueado`, usuario: { id: usuario.id, email: usuario.email, bloqueado: false, tentativas: 0 } }
      }

      const atualizado = await tx.usuario.update({
        where: { id: usuario.id },
        data: { bloqueado: false, tentativas: 0 },
        select: { id: true, email: true, bloqueado: true, tentativas: true }
      })

      await registraLog(
        req.usuario!.id,
        "DESBLOQUEAR_USUARIO",
        `Usuário desbloqueado: ${email}`,
        obtemIp(req)
      )

      return { mensagem: `Usuário ${email} desbloqueado com sucesso`, usuario: atualizado }
    })

    res.status(200).json(resultado)
  } catch (error) {
    // Registra tentativa negada por falta de permissão
    if (error instanceof RegraNegocio && error.status === 403) {
      await registraLog(
        req.usuario?.id || 0,
        "ACESSO_NEGADO",
        `Tentativa de desbloquear usuário ${email} negada: ${error.message}`,
        obtemIp(req)
      )
    }
    tratarErro(error, res)
  }
})

// GET /auth/me - Retorna dados do usuário autenticado
router.get("/me", autenticacao, async (req, res) => {
  // #swagger.tags = ['Autenticação']
  // #swagger.summary = 'Retorna dados do usuário logado'
  // #swagger.security = [{ bearerAuth: [] }]
  try {
    const usuario = await prisma.usuario.findUnique({
      where: { id: req.usuario!.id },
      select: { id: true, nome: true, email: true, nivel: true, bloqueado: true, ultimoLogin: true, criadoEm: true }
    })
    res.status(200).json(usuario)
  } catch (error) {
    tratarErro(error, res)
  }
})

export default router
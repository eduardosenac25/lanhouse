import type { Request, Response, NextFunction } from "express"
import { verificaToken, extraiTokenDoHeader, type TokenPayload } from "./auth"
import { prisma } from "./prisma"
import { RegraNegocio } from "./erros"

// Extende o Request do Express para incluir o usuário autenticado
declare global {
  namespace Express {
    interface Request {
      usuario?: TokenPayload
    }
  }
}

// Middleware de verificação do token JWT
export async function autenticacao(req: Request, res: Response, next: NextFunction) {
  const token = extraiTokenDoHeader(req.headers.authorization)

  if (!token) {
    res.status(401).json({ erro: "Token não fornecido" })
    return
  }

  const payload = verificaToken(token)
  if (!payload) {
    res.status(401).json({ erro: "Token inválido ou expirado" })
    return
  }

  // Verifica se o usuário ainda existe e não está bloqueado
  const usuario = await prisma.usuario.findUnique({
    where: { id: payload.id },
    select: { id: true, nome: true, email: true, nivel: true, bloqueado: true }
  })

  if (!usuario) {
    res.status(401).json({ erro: "Usuário do token não encontrado" })
    return
  }

  if (usuario.bloqueado) {
    res.status(403).json({ erro: "Usuário bloqueado" })
    return
  }

  req.usuario = {
    id: usuario.id,
    nome: usuario.nome,
    email: usuario.email,
    nivel: usuario.nivel
  }

  next()
}

// Middleware de verificação de nível de acesso
export function verificaNivel(nivelMinimo: number) {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!req.usuario) {
      res.status(401).json({ erro: "Não autenticado" })
      return
    }

    if (req.usuario.nivel < nivelMinimo) {
      await registraLog(
        req.usuario.id,
        "ACESSO_NEGADO",
        `Tentativa de acesso a ${req.method} ${req.originalUrl} negada. Nível mínimo necessário: ${nivelMinimo}, nível do usuário: ${req.usuario.nivel}`,
        obtemIp(req)
      )
      res.status(403).json({
        erro: `Acesso negado. Nível mínimo necessário: ${nivelMinimo}, seu nível: ${req.usuario.nivel}`
      })
      return
    }

    next()
  }
}

// Função auxiliar para registrar logs
export async function registraLog(
  usuarioId: number,
  acao: string,
  descricao: string,
  ip?: string
) {
  try {
    await prisma.log.create({
      data: { usuarioId, acao, descricao, ip }
    })
  } catch {
    // Falha silenciosa no log para não quebrar a operação principal
    console.error("Falha ao registrar log:", { usuarioId, acao, descricao })
  }
}

// Função para obter IP do cliente
export function obtemIp(req: Request): string | undefined {
  return (
    (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
    req.socket?.remoteAddress
  )
}
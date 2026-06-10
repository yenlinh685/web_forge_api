import { Request } from 'express'

import { UserRole } from './types/user.type'
import { JwtPayload } from './utils/decodedToken'

export interface JwtPayload {
    sub: string
    role: UserRole
    jti: string
    iat: number
    exp: number
}

export interface IRequest extends Request {
    decoded?: JwtPayload
}

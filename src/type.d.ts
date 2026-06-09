import { Request } from 'express'

import { UserRole } from './types/user.type'
import { JwtPayload } from './utils/decodedToken'

export interface IRequest extends Request {
    decoded: JwtPayload
    role?: UserRole
}

import { NextFunction, Response } from 'express'

import { clearCookie } from '../../utils/cookiesManager'
import { NotFoundError, UnauthorizedError } from '../errors/errors'
import { responseData } from '../schemas/response'
import UserService from '../services/UserService'
import { ChangeMyPasswordRequest, UpdateMeRequest } from '../validators/api/userSchema'
import { IRequest } from '~/type'

class MeController {
    // [GET] /api/me
    getCurrentUser = async (req: IRequest, res: Response, next: NextFunction) => {
        try {
            const decoded = req.decoded
            if (!decoded) {
                throw new UnauthorizedError({ message: 'Unauthorized' })
            }

            const user = await UserService.getUserById(decoded.sub)

            res.json(responseData(user))
        } catch (error: any) {
            if (error instanceof NotFoundError) {
                clearCookie({ res, cookies: ['access_token', 'refresh_token'], req })
            }

            return next(error)
        }
    }

    // [PATCH] /api/me
    updateMe = async (req: UpdateMeRequest, res: Response, next: NextFunction) => {
        try {
            const decoded = req.decoded
            if (!decoded) {
                throw new UnauthorizedError({ message: 'Unauthorized' })
            }

            const updatedUser = await UserService.updateMe({
                currentUserId: decoded.sub,
                ...req.body,
            })

            res.json(responseData(updatedUser))
        } catch (error) {
            return next(error)
        }
    }

    // [PATCH] /api/me/password
    changeMyPassword = async (req: ChangeMyPasswordRequest, res: Response, next: NextFunction) => {
        try {
            const decoded = req.decoded
            if (!decoded) {
                throw new UnauthorizedError({ message: 'Unauthorized' })
            }

            const result = await UserService.changeMyPassword({
                currentUserId: decoded.sub,
                current_password: req.body.current_password,
                new_password: req.body.new_password,
            })

            res.json(responseData(result))
        } catch (error) {
            return next(error)
        }
    }
}

export default new MeController()

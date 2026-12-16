import { NextFunction, Response } from 'express'

import { responseData } from '../schemas/response'
import UserService from '../services/UserService'
import { GetUserProfileByNicknameRequest } from '../validators/api/userSchema'
import decodedToken from '~/utils/decodedToken'

class UserController {
    // [GET] /api/users/:nickname
    getProfileByNickname = async (req: GetUserProfileByNicknameRequest, res: Response, next: NextFunction) => {
        try {
            const { nickname } = req.params
            const { access_token } = req.cookies
            const decoded = access_token ? decodedToken(access_token) : null

            const profile = await UserService.getProfileByNickname({
                nickname,
                currentUserId: decoded?.sub,
            })

            res.json(responseData(profile))
        } catch (error) {
            return next(error)
        }
    }
}

export default new UserController()

import express from 'express'

import UserController from '~/app/controllers/UserController'
import { validate } from '~/app/middlewares/validate'
import { getUserProfileByNicknameSchema } from '~/app/validators/api/userSchema'

const router = express.Router()

router.get('/:nickname', validate(getUserProfileByNicknameSchema), UserController.getProfileByNickname)

export default router

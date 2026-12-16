import express from 'express'
const router = express.Router()

import MeController from '../app/controllers/MeController'
import { validate } from '~/app/middlewares/validate'
import verifyToken from '~/app/middlewares/verifyToken'
import { changeMyPasswordSchema, updateMeSchema } from '~/app/validators/api/userSchema'

router.get('/', verifyToken, MeController.getCurrentUser)
router.patch('/', verifyToken, validate(updateMeSchema), MeController.updateMe)
router.patch('/password', verifyToken, validate(changeMyPasswordSchema), MeController.changeMyPassword)

export default router

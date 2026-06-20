import express from 'express'

import LessonController from '~/app/controllers/LessonController'
import { validate } from '~/app/middlewares/validate'
import VerifyAdmin from '~/app/middlewares/verifyAdmin'
import verifyToken from '~/app/middlewares/verifyToken'
import { createLessonSchema } from '~/app/validators/api/lessonSchema'

const router = express.Router()

router.post('/', verifyToken, VerifyAdmin, validate(createLessonSchema), LessonController.createLesson)

export default router

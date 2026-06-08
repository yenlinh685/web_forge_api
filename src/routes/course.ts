import express from 'express'

import CourseController from '~/app/controllers/CourseController'
import { validate } from '~/app/middlewares/validate'
import VerifyAdmin from '~/app/middlewares/verifyAdmin'
import verifyToken from '~/app/middlewares/verifyToken'
import { createCourseSchema } from '~/app/validators/api/courseSchema'

const router = express.Router()

router.post('/', verifyToken, VerifyAdmin, validate(createCourseSchema), CourseController.createCourse)

export default router

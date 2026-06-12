import express from 'express'

import NotificationController from '~/app/controllers/NotificationController'
import { validate } from '~/app/middlewares/validate'
import verifyToken from '~/app/middlewares/verifyToken'
import { getNotificationSchema } from '~/app/validators/api/notificationSchema'

const router = express.Router()

router.get('/', validate(getNotificationSchema), verifyToken, NotificationController.getNotifications)

export default router

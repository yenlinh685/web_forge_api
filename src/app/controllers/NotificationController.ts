import { NextFunction, Response } from 'express'

import { UnauthorizedError } from '../errors/errors'
import { responseCursorPagination } from '../schemas/response'
import NotificationService from '../services/NotificationService'
import { GetNotificationRequest } from '~/app/validators/api/notificationSchema'

class NotificationController {
    getNotifications = async (req: GetNotificationRequest, res: Response, next: NextFunction) => {
        try {
            const { limit, cursor } = req.query

            const decoded = req.decoded

            if (!decoded) {
                throw new UnauthorizedError({ message: 'Unauthorized' })
            }

            const { notifications, nextCursor, unseenCount } = await NotificationService.getNotifications({
                cursor,
                limit,
                currentUserId: decoded.sub,
            })

            res.json(
                responseCursorPagination({
                    req,
                    data: notifications,
                    limit: Number(limit),
                    next_cursor: nextCursor,
                    unseen_count: unseenCount,
                }),
            )
        } catch (error) {
            return next(error)
        }
    }
}

export default new NotificationController()

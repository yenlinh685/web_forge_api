import express from 'express'

import StatsController from '~/app/controllers/StatsController'
import VerifyAdmin from '~/app/middlewares/verifyAdmin'
import verifyToken from '~/app/middlewares/verifyToken'

const router = express.Router()

router.get('/', StatsController.getStats)
router.get('/admin', verifyToken, VerifyAdmin, StatsController.getAdminOverview)

export default router

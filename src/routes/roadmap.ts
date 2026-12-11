import express from 'express'

import RoadmapController from '~/app/controllers/RoadmapController'
import { validate } from '~/app/middlewares/validate'
import VerifyAdmin from '~/app/middlewares/verifyAdmin'
import verifyToken from '~/app/middlewares/verifyToken'
import {
    createCheckpointSchema,
    createRoadmapSchema,
    getRoadmapBySlugSchema,
    getRoadmapsSchema,
} from '~/app/validators/api/roadmapSchema'

const router = express.Router()

router.get('/', validate(getRoadmapsSchema), RoadmapController.getRoadmaps)
router.get('/:slug', validate(getRoadmapBySlugSchema), RoadmapController.getRoadmapBySlug)

router.post('/', verifyToken, VerifyAdmin, validate(createRoadmapSchema), RoadmapController.createRoadmap)
router.post(
    '/:roadmap_id/checkpoints',
    verifyToken,
    VerifyAdmin,
    validate(createCheckpointSchema),
    RoadmapController.createCheckpoint,
)

export default router

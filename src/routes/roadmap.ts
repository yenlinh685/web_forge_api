import express from 'express'

import RoadmapController from '~/app/controllers/RoadmapController'
import { validate } from '~/app/middlewares/validate'
import VerifyAdmin from '~/app/middlewares/verifyAdmin'
import verifyToken from '~/app/middlewares/verifyToken'
import {
    createCheckpointSchema,
    createRoadmapSchema,
    deleteCheckpointSchema,
    deleteRoadmapSchema,
    getRoadmapBySlugSchema,
    getRoadmapsSchema,
    reorderCheckpointsSchema,
    syncCheckpointCoursesSchema,
    updateCheckpointSchema,
    updateRoadmapSchema,
} from '~/app/validators/api/roadmapSchema'

const router = express.Router()

router.get('/', validate(getRoadmapsSchema), RoadmapController.getRoadmaps)
router.get('/:slug', validate(getRoadmapBySlugSchema), RoadmapController.getRoadmapBySlug)

router.post('/', verifyToken, VerifyAdmin, validate(createRoadmapSchema), RoadmapController.createRoadmap)
router.patch('/:roadmap_id', verifyToken, VerifyAdmin, validate(updateRoadmapSchema), RoadmapController.updateRoadmap)
router.delete('/:roadmap_id', verifyToken, VerifyAdmin, validate(deleteRoadmapSchema), RoadmapController.deleteRoadmap)

router.post(
    '/:roadmap_id/checkpoints',
    verifyToken,
    VerifyAdmin,
    validate(createCheckpointSchema),
    RoadmapController.createCheckpoint,
)
router.patch(
    '/:roadmap_id/checkpoints/reorder',
    verifyToken,
    VerifyAdmin,
    validate(reorderCheckpointsSchema),
    RoadmapController.reorderCheckpoints,
)
router.patch(
    '/:roadmap_id/checkpoints/:checkpoint_id',
    verifyToken,
    VerifyAdmin,
    validate(updateCheckpointSchema),
    RoadmapController.updateCheckpoint,
)
router.delete(
    '/:roadmap_id/checkpoints/:checkpoint_id',
    verifyToken,
    VerifyAdmin,
    validate(deleteCheckpointSchema),
    RoadmapController.deleteCheckpoint,
)
router.put(
    '/:roadmap_id/checkpoints/:checkpoint_id/courses',
    verifyToken,
    VerifyAdmin,
    validate(syncCheckpointCoursesSchema),
    RoadmapController.syncCheckpointCourses,
)

export default router

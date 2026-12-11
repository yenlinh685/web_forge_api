import { Response } from 'express'

import { UnauthorizedError } from '../errors/errors'
import { responseData } from '../schemas/response'
import RoadmapService from '../services/RoadmapService'
import {
    CreateCheckpointRequest,
    CreateRoadmapRequest,
    DeleteCheckpointRequest,
    DeleteRoadmapRequest,
    GetRoadmapBySlugRequest,
    GetRoadmapsRequest,
    ReorderCheckpointsRequest,
    SyncCheckpointCoursesRequest,
    UpdateCheckpointRequest,
    UpdateRoadmapRequest,
} from '../validators/api/roadmapSchema'
import decodedToken from '~/utils/decodedToken'

class RoadmapController {
    // [GET] /api/roadmaps
    getRoadmaps = async (req: GetRoadmapsRequest, res: Response) => {
        const { include_all, status, q } = req.query
        const { access_token } = req.cookies
        const decoded = access_token ? decodedToken(access_token) : null

        const roadmaps = await RoadmapService.getRoadmaps({
            currentUserId: decoded?.sub,
            isAdmin: decoded?.role === 'admin',
            includeAll: include_all === 'true',
            status,
            q,
        })

        res.json(responseData(roadmaps))
    }

    // [GET] /api/roadmaps/:slug
    getRoadmapBySlug = async (req: GetRoadmapBySlugRequest, res: Response) => {
        const { slug } = req.params
        const { access_token } = req.cookies
        const decoded = access_token ? decodedToken(access_token) : null

        const roadmap = await RoadmapService.getRoadmapBySlug({
            slug,
            currentUserId: decoded?.sub,
            isAdmin: decoded?.role === 'admin',
        })

        res.json(responseData(roadmap))
    }

    // [POST] /api/roadmaps
    createRoadmap = async (req: CreateRoadmapRequest, res: Response) => {
        const decoded = req.decoded
        if (!decoded) {
            throw new UnauthorizedError({ message: 'Unauthorized' })
        }

        const roadmap = await RoadmapService.createRoadmap({
            ...req.body,
            currentUserId: decoded.sub,
        })

        res.status(201).json(responseData(roadmap))
    }

    // [PATCH] /api/roadmaps/:roadmap_id
    updateRoadmap = async (req: UpdateRoadmapRequest, res: Response) => {
        const { roadmap_id } = req.params
        const roadmap = await RoadmapService.updateRoadmap({
            roadmapId: roadmap_id,
            data: req.body,
        })

        res.json(responseData(roadmap))
    }

    // [DELETE] /api/roadmaps/:roadmap_id
    deleteRoadmap = async (req: DeleteRoadmapRequest, res: Response) => {
        const { roadmap_id } = req.params
        const result = await RoadmapService.deleteRoadmap(roadmap_id)

        res.json(responseData(result))
    }

    // [POST] /api/roadmaps/:roadmap_id/checkpoints
    createCheckpoint = async (req: CreateCheckpointRequest, res: Response) => {
        const { roadmap_id } = req.params
        const checkpoint = await RoadmapService.createCheckpoint({
            roadmapId: roadmap_id,
            data: req.body,
        })

        res.status(201).json(responseData(checkpoint))
    }

    // [PATCH] /api/roadmaps/:roadmap_id/checkpoints/reorder
    reorderCheckpoints = async (req: ReorderCheckpointsRequest, res: Response) => {
        const { roadmap_id } = req.params
        const { ordered_ids } = req.body

        const result = await RoadmapService.reorderCheckpoints({
            roadmapId: roadmap_id,
            orderedIds: ordered_ids,
        })

        res.json(responseData(result))
    }

    // [PATCH] /api/roadmaps/:roadmap_id/checkpoints/:checkpoint_id
    updateCheckpoint = async (req: UpdateCheckpointRequest, res: Response) => {
        const { roadmap_id, checkpoint_id } = req.params
        const checkpoint = await RoadmapService.updateCheckpoint({
            roadmapId: roadmap_id,
            checkpointId: checkpoint_id,
            data: req.body,
        })

        res.json(responseData(checkpoint))
    }

    // [DELETE] /api/roadmaps/:roadmap_id/checkpoints/:checkpoint_id
    deleteCheckpoint = async (req: DeleteCheckpointRequest, res: Response) => {
        const { roadmap_id, checkpoint_id } = req.params
        const result = await RoadmapService.deleteCheckpoint({
            roadmapId: roadmap_id,
            checkpointId: checkpoint_id,
        })

        res.json(responseData(result))
    }

    // [PUT] /api/roadmaps/:roadmap_id/checkpoints/:checkpoint_id/courses
    syncCheckpointCourses = async (req: SyncCheckpointCoursesRequest, res: Response) => {
        const { roadmap_id, checkpoint_id } = req.params
        const { courses } = req.body

        const synced = await RoadmapService.syncCheckpointCourses({
            roadmapId: roadmap_id,
            checkpointId: checkpoint_id,
            courses,
        })

        res.json(responseData(synced))
    }
}

export default new RoadmapController()

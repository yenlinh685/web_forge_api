import { Response } from 'express'

import { UnauthorizedError } from '../errors/errors'
import { responseData } from '../schemas/response'
import RoadmapService from '../services/RoadmapService'
import {
    CreateCheckpointRequest,
    CreateRoadmapRequest,
    GetRoadmapBySlugRequest,
    GetRoadmapsRequest,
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

    // [POST] /api/roadmaps/:roadmap_id/checkpoints
    createCheckpoint = async (req: CreateCheckpointRequest, res: Response) => {
        const { roadmap_id } = req.params
        const checkpoint = await RoadmapService.createCheckpoint({
            roadmapId: roadmap_id,
            data: req.body,
        })

        res.status(201).json(responseData(checkpoint))
    }
}

export default new RoadmapController()

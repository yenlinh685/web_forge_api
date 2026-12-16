import { NextFunction, Response } from 'express'

import { UnauthorizedError } from '../errors/errors'
import { responseData } from '../schemas/response'
import AiTestCaseService from '../services/AiTestCaseService'
import LessonService from '../services/LessonService'
import {
    CreateLessonRequest,
    DeleteLessonRequest,
    GenerateCodingTestCasesRequest,
    GetAdminLessonDetailRequest,
    GetLessonByIdRequest,
    GetYoutubeMetadataRequest,
    PassLessonRequest,
    ReorderLessonsRequest,
    SaveLessonCodeRequest,
    UpdateLessonRequest,
} from '../validators/api/lessonSchema'

class LessonController {
    // [POST] /lessons?course_id=&chapter_id=
    createLesson = async (req: CreateLessonRequest, res: Response, next: NextFunction) => {
        try {
            const { course_id, chapter_id } = req.query
            const decoded = req.decoded

            if (!decoded) {
                throw new UnauthorizedError({ message: 'Unauthorized' })
            }

            const lesson = await LessonService.createLesson({
                ...req.body,
                course_id,
                chapter_id,
                currentUserId: decoded.sub,
            })

            res.status(201).json(responseData(lesson))
        } catch (error) {
            return next(error)
        }
    }

    // [GET] /lessons/admin/youtube-metadata?url=...
    getYoutubeMetadata = async (req: GetYoutubeMetadataRequest, res: Response, next: NextFunction) => {
        try {
            const { url } = req.query
            const metadata = await LessonService.getYoutubeMetadata(url)
            res.json(responseData(metadata))
        } catch (error) {
            return next(error)
        }
    }

    // [POST] /lessons/admin/generate-test-cases (SSE stream)
    generateCodingTestCases = async (req: GenerateCodingTestCasesRequest, res: Response, next: NextFunction) => {
        try {
            await AiTestCaseService.streamCodingTestCases({
                res,
                payload: req.body,
            })
        } catch (error) {
            return next(error)
        }
    }

    // [GET] /lessons/admin/:lesson_id
    getAdminLessonDetail = async (req: GetAdminLessonDetailRequest, res: Response, next: NextFunction) => {
        try {
            const { lesson_id } = req.params
            const lesson = await LessonService.getAdminLessonDetail(lesson_id)
            res.json(responseData(lesson))
        } catch (error) {
            return next(error)
        }
    }

    // [PATCH] /lessons/:lesson_id
    updateLesson = async (req: UpdateLessonRequest, res: Response, next: NextFunction) => {
        try {
            const { lesson_id } = req.params
            const decoded = req.decoded

            if (!decoded) {
                throw new UnauthorizedError({ message: 'Unauthorized' })
            }

            const lesson = await LessonService.updateLesson({
                lessonId: lesson_id,
                currentUserId: decoded.sub,
                data: req.body,
            })

            res.json(responseData(lesson))
        } catch (error) {
            return next(error)
        }
    }

    // [DELETE] /lessons/:lesson_id
    deleteLesson = async (req: DeleteLessonRequest, res: Response, next: NextFunction) => {
        try {
            const { lesson_id } = req.params
            const result = await LessonService.deleteLesson(lesson_id)
            res.json(responseData(result))
        } catch (error) {
            return next(error)
        }
    }

    // [PATCH] /courses/:course_id/chapters/:chapter_id/lessons/reorder
    reorderLessons = async (req: ReorderLessonsRequest, res: Response, next: NextFunction) => {
        try {
            const { course_id, chapter_id } = req.params
            const { ordered_ids } = req.body
            const result = await LessonService.reorderLessons({ course_id, chapter_id, ordered_ids })
            res.json(responseData(result))
        } catch (error) {
            return next(error)
        }
    }

    // [GET] /lessons/:lesson_id
    getLessonById = async (req: GetLessonByIdRequest, res: Response) => {
        const { lesson_id } = req.params
        const decoded = req.decoded

        const lesson = await LessonService.getLessonById({ lessonId: lesson_id, currentUserId: decoded?.sub })
        res.json(responseData(lesson))
    }

    saveLessonCode = async (req: SaveLessonCodeRequest, res: Response) => {
        const { files } = req.body
        const { lesson_id } = req.params
        const decoded = req.decoded

        const userCode = await LessonService.saveLessonCode({
            lessonId: lesson_id,
            currentUserId: decoded?.sub,
            files,
        })

        res.json(responseData(userCode))
    }

    passLesson = async (req: PassLessonRequest, res: Response) => {
        const { lesson_id } = req.params
        const decoded = req.decoded

        const lesson = await LessonService.passLesson({
            lessonId: lesson_id,
            currentUserId: decoded?.sub,
        })

        res.json(responseData(lesson))
    }
}

export default new LessonController()

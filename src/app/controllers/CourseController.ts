import { NextFunction, Request, Response } from 'express'

import decodedToken from '../../utils/decodedToken'
import { UnauthorizedError } from '../errors/errors'
import { responseData, responsePagination } from '../schemas/response'
import CourseService from '../services/CourseService'
import {
    CreateChapterRequest,
    DeleteChapterRequest,
    ReorderChaptersRequest,
    UpdateChapterRequest,
} from '../validators/api/chapterSchema'
import {
    CreateCourseRequest,
    DeleteCourseRequest,
    GetAdminCourseDetailRequest,
    GetAdminCoursesRequest,
    GetCourseByIdRequest,
    GetCoursesRequest,
    RegisterCourseRequest,
    UpdateCourseRequest,
} from '../validators/api/courseSchema'

class CourseController {
    // [POST] /courses
    createCourse = async (req: CreateCourseRequest, res: Response, next: NextFunction) => {
        try {
            const { title, description, category_id, level, status, upload_id, slug, tag_id, detail } = req.body

            const decoded = req.decoded

            if (!decoded) {
                throw new UnauthorizedError({ message: 'Unauthorized' })
            }

            const course = await CourseService.createCourse({
                title,
                description,
                category_id,
                level,
                status,
                upload_id,
                currentUserId: decoded.sub,
                slug,
                tag_id,
                detail,
            })

            res.status(201).json(responseData(course))
        } catch (error) {
            return next(error)
        }
    }

    // [GET] /courses/admin
    getAdminCourses = async (req: GetAdminCoursesRequest, res: Response, next: NextFunction) => {
        try {
            const { page, per_page, level, status, category_id, tag_id, q } = req.query

            const { courses, total } = await CourseService.getAdminCourses({
                page: Number(page),
                per_page: Number(per_page),
                level,
                status,
                category_id,
                tag_id,
                q,
            })

            res.json(
                responsePagination({
                    req,
                    data: courses,
                    total,
                    count: courses.length,
                    current_page: Number(page),
                    per_page: Number(per_page),
                }),
            )
        } catch (error) {
            return next(error)
        }
    }

    // [GET] /courses/admin/:course_id
    getAdminCourseDetail = async (req: GetAdminCourseDetailRequest, res: Response, next: NextFunction) => {
        try {
            const { course_id } = req.params
            const course = await CourseService.getAdminCourseDetail(course_id)
            res.json(responseData(course))
        } catch (error) {
            return next(error)
        }
    }

    // [PATCH] /courses/:course_id
    updateCourse = async (req: UpdateCourseRequest, res: Response, next: NextFunction) => {
        try {
            const { course_id } = req.params
            const decoded = req.decoded

            if (!decoded) {
                throw new UnauthorizedError({ message: 'Unauthorized' })
            }

            const course = await CourseService.updateCourse({
                courseId: course_id,
                currentUserId: decoded.sub,
                data: req.body,
            })

            res.json(responseData(course))
        } catch (error) {
            return next(error)
        }
    }

    // [DELETE] /courses/:course_id
    deleteCourse = async (req: DeleteCourseRequest, res: Response, next: NextFunction) => {
        try {
            const { course_id } = req.params
            const result = await CourseService.deleteCourse(course_id)

            res.json(responseData(result))
        } catch (error) {
            return next(error)
        }
    }

    // [GET] /courses
    getCourses = async (req: GetCoursesRequest, res: Response, next: NextFunction) => {
        try {
            const { page, per_page, trending, level, category_id, tag_id, q } = req.query
            const { access_token } = req.cookies

            const decoded = decodedToken(access_token)

            const { courses, total } = await CourseService.getCourses({
                page: Number(page),
                per_page: Number(per_page),
                trending: trending === 'true',
                level,
                category_id,
                tag_id,
                q,
                currentUserId: decoded?.sub,
            })

            res.json(
                responsePagination({
                    req,
                    data: courses,
                    total,
                    count: courses.length,
                    current_page: Number(page),
                    per_page: Number(per_page),
                }),
            )
        } catch (error) {
            return next(error)
        }
    }

    // [GET] /courses/categories
    getCategories = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const categories = await CourseService.getCategories()

            res.json(responseData(categories))
        } catch (error) {
            return next(error)
        }
    }

    // [GET] /courses/tags
    getAllTags = async (req: Request, res: Response) => {
        const tags = await CourseService.getAllTags()

        res.json(responseData(tags))
    }

    // [POST] /courses/:course_id/chapters
    createChapter = async (req: CreateChapterRequest, res: Response, next: NextFunction) => {
        try {
            const { title } = req.body
            const { course_id } = req.params

            const chapter = await CourseService.createChapter({ title, course_id })

            res.status(201).json(responseData(chapter))
        } catch (error) {
            return next(error)
        }
    }

    // [PATCH] /courses/:course_id/chapters/:chapter_id
    updateChapter = async (req: UpdateChapterRequest, res: Response, next: NextFunction) => {
        try {
            const { course_id, chapter_id } = req.params
            const { title } = req.body

            const chapter = await CourseService.updateChapter({ course_id, chapter_id, title })
            res.json(responseData(chapter))
        } catch (error) {
            return next(error)
        }
    }

    // [DELETE] /courses/:course_id/chapters/:chapter_id
    deleteChapter = async (req: DeleteChapterRequest, res: Response, next: NextFunction) => {
        try {
            const { course_id, chapter_id } = req.params
            const result = await CourseService.deleteChapter({ course_id, chapter_id })
            res.json(responseData(result))
        } catch (error) {
            return next(error)
        }
    }

    // [PATCH] /courses/:course_id/chapters/reorder
    reorderChapters = async (req: ReorderChaptersRequest, res: Response, next: NextFunction) => {
        try {
            const { course_id } = req.params
            const { ordered_ids } = req.body
            const result = await CourseService.reorderChapters({ course_id, ordered_ids })
            res.json(responseData(result))
        } catch (error) {
            return next(error)
        }
    }

    // [GET] /courses/:course_id
    getCourseBySlug = async (req: GetCourseByIdRequest, res: Response) => {
        const { slug } = req.params

        const { access_token } = req.cookies

        const decoded = decodedToken(access_token)

        const course = await CourseService.getCourseById({ slug, currentUserId: decoded?.sub })

        res.json(responseData(course))
    }

    registerCourse = async (req: RegisterCourseRequest, res: Response) => {
        const { course_id } = req.params

        const decoded = req.decoded

        const course = await CourseService.registerCourse({ course_id, currentUserId: decoded?.sub })

        res.status(201).json(responseData(course))
    }
}

export default new CourseController()

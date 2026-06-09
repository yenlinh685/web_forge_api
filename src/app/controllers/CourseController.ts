import { NextFunction, Response } from 'express'

import decodedToken from '../../utils/decodedToken'
import { responseData, responsePagination } from '../schemas/response'
import CourseService from '../services/CourseService'
import { CreateCourseRequest, GetCoursesRequest } from '../validators/api/courseSchema'

class CourseController {
    createCourse = async (req: CreateCourseRequest, res: Response, next: NextFunction) => {
        try {
            const { title, description, category_id, level, upload_id, slug, tag } = req.body

            const decoded = req.decoded

            const course = await CourseService.createCourse({
                title,
                description,
                category_id,
                level,
                upload_id,
                currentUserId: decoded.sub,
                slug,
                tag,
            })

            res.status(201).json(responseData(course))
        } catch (error) {
            return next(error)
        }
    }

    getCourses = async (req: GetCoursesRequest, res: Response, next: NextFunction) => {
        try {
            const { page, per_page, trending, level, category_id } = req.query
            const { access_token } = req.cookies

            const decoded = decodedToken({ token: access_token })

            const { courses, total } = await CourseService.getCourses({
                page: Number(page),
                per_page: Number(per_page),
                trending: trending === 'true',
                level,
                category_id,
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
}

export default new CourseController()

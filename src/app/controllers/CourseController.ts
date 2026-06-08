import { NextFunction, Response } from 'express'

import { responseData } from '../response/response'
import CourseService from '../services/CourseService'
import { CreateCourseRequest } from '../validators/api/courseSchema'

class CourseController {
    createCourse = async (req: CreateCourseRequest, res: Response, next: NextFunction) => {
        try {
            const { title, description, category_id, level, upload_id } = req.body

            const decoded = req.decoded

            const course = await CourseService.createCourse({
                title,
                description,
                category_id,
                level,
                upload_id,
                currentUserId: decoded.sub,
            })

            res.status(201).json(responseData(course))
        } catch (error) {
            return next(error)
        }
    }
}

export default new CourseController()

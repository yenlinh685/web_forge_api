import slugify from 'slugify'

import { BadRequestError, NotFoundError } from '../errors/errors'
import { Course, CourseCategory } from '../models'
import S3Service from './S3Service'
import handleServiceError from '~/utils/handleServiceError'

class CourseService {
    createCourse = async ({
        title,
        description,
        category_id,
        level,
        upload_id,
        currentUserId,
        slug,
    }: {
        title: string
        description: string
        category_id: string
        level: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'
        upload_id: string
        currentUserId: string
        slug: string
    }) => {
        try {
            /**
             * check category is exist
             */
            const category = await CourseCategory.findByPk(category_id)

            if (!category) {
                throw new NotFoundError({ message: 'Danh mục không tồn tại' })
            }

            /**
             * validate upload id
             */
            const objectKey = await S3Service.verifyUploadId({ uploadId: upload_id, currentUserId })

            /**
             * check if title is exist
             */
            const course = await Course.findOne({
                where: {
                    title,
                },
            })

            if (course) {
                throw new BadRequestError({ message: 'Tiêu đề khóa học đã tồn tại' })
            }

            /**
             * get last course to get sort_order
             */
            const lastCourse = await Course.findOne({
                order: [['sort_order', 'DESC']],
                attributes: ['sort_order'],
            })

            /**
             * create course
             */
            const createdCourse = await Course.create({
                title,
                description,
                category_id,
                level,
                thumbnail_path: objectKey,
                status: 'PUBLISHED',
                sort_order: (lastCourse?.get('sort_order') || 0) + 10,
                slug: slugify(slug, { lower: true, locale: 'vi', strict: true }),
            })

            return createdCourse
        } catch (error) {
            return handleServiceError(error)
        }
    }
}

export default new CourseService()

import { z } from 'zod'

import { paginationSchema } from './commonSchema'
import { COURSE_LEVELS } from '~/types/course.type'
import { TypedRequest } from '~/app/validators/types/request.type'

export const createCourseSchema = z.object({
    body: z.object({
        title: z.string({ error: 'Vui lòng nhập tiêu đề khóa học' }).trim(),
        description: z.string({ error: 'Vui lòng nhập mô tả khóa học' }).trim(),
        slug: z.string({ error: 'Vui lòng nhập slug khóa học' }).trim(),
        tag: z.string({ error: 'Vui lòng nhập tag khóa học' }).trim(),
        category_id: z.uuidv7({ error: 'Mã danh mục không hợp lệ' }),
        level: z.enum(COURSE_LEVELS, {
            error: `Cấp độ không hợp lệ, chỉ chấp nhận: ${COURSE_LEVELS.join(', ')}`,
        }),
        upload_id: z.string({ error: 'Vui lòng nhập upload_id' }), // get object_key from upload_id in redis
    }),
})

export const getCoursesSchema = z.object({
    query: paginationSchema.shape.query.extend({
        trending: z.coerce
            .boolean({ error: 'Giá trị trending không hợp lệ, vui lòng nhập true hoặc false' })
            .optional()
            .transform(String),
        level: z
            .enum(COURSE_LEVELS, {
                error: `Cấp độ không hợp lệ, chỉ chấp nhận: ${COURSE_LEVELS.join(', ')}`,
            })
            .optional(),
        category_id: z.uuidv7({ error: 'Mã danh mục không hợp lệ, phải là UUIDV7' }).optional(),
    }),
})

export type CreateCourseRequest = TypedRequest<z.infer<typeof createCourseSchema>['body']>
export type GetCoursesRequest = TypedRequest<any, any, z.infer<typeof getCoursesSchema>['query']>

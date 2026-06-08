import { z } from 'zod'

import { TypedRequest } from '~/types/request.type'

export const createCourseSchema = z.object({
    body: z.object({
        title: z.string({ error: 'Vui lòng nhập tiêu đề khóa học' }).trim(),
        description: z.string({ error: 'Vui lòng nhập mô tả khóa học' }).trim(),
        slug: z.string({ error: 'Vui lòng nhập slug khóa học' }).trim(),
        category_id: z.uuidv7({ error: 'Mã danh mục không hợp lệ' }),
        level: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED'], {
            error: 'Cấp độ không hợp lệ, chỉ chấp nhận: BEGINNER, INTERMEDIATE, ADVANCED',
        }),
        upload_id: z.uuidv4({ error: 'Mã upload không hợp lệ' }), // get object_key from upload_id in redis
    }),
})

export type CreateCourseRequest = TypedRequest<z.infer<typeof createCourseSchema>['body']>

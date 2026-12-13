import { z } from 'zod'

import { paginationSchema } from './commonSchema'
import { TypedRequest } from '~/app/validators/types/request.type'
import { COURSE_LEVELS, COURSE_STATUS } from '~/types/course.type'

export const createCourseSchema = z.object({
    body: z.object({
        title: z
            .string({ error: 'Vui lòng nhập tiêu đề khóa học' })
            .trim()
            .min(1, { message: 'Tiêu đề khóa học không được để trống' })
            .max(255, { message: 'Tiêu đề khóa học tối đa 255 ký tự' }),
        description: z
            .string({ error: 'Vui lòng nhập mô tả khóa học' })
            .trim()
            .min(1, { message: 'Mô tả khóa học không được để trống' })
            .max(255, { message: 'Mô tả ngắn tối đa 255 ký tự' }),
        slug: z
            .string({ error: 'Vui lòng nhập slug khóa học' })
            .trim()
            .min(1, { message: 'Slug khóa học không được để trống' })
            .max(255, { message: 'Slug khóa học tối đa 255 ký tự' }),
        tag_id: z.uuidv7({ error: 'Tag_id không hợp lệ' }),
        category_id: z.uuidv7({ error: 'Mã danh mục không hợp lệ' }),
        level: z.enum(COURSE_LEVELS, {
            error: `Cấp độ không hợp lệ, chỉ chấp nhận: ${COURSE_LEVELS.join(', ')}`,
        }),
        status: z
            .enum(COURSE_STATUS, {
                error: `Trạng thái không hợp lệ, chỉ chấp nhận: ${COURSE_STATUS.join(', ')}`,
            })
            .optional(),
        upload_id: z.string({ error: 'Vui lòng tải lên ảnh bìa khóa học' }).min(1, {
            message: 'Vui lòng tải lên ảnh bìa khóa học',
        }),
        detail: z.string().nullable().optional(),
    }),
})

export const updateCourseSchema = z.object({
    params: z.object({
        course_id: z.uuidv7({ error: 'Mã khóa học không hợp lệ, phải là UUIDV7' }),
    }),
    body: z
        .object({
            title: z.string().trim().min(1, { message: 'Tiêu đề không được để trống' }).max(255).optional(),
            description: z.string().trim().min(1, { message: 'Mô tả không được để trống' }).max(255).optional(),
            slug: z.string().trim().min(1, { message: 'Slug không được để trống' }).max(255).optional(),
            tag_id: z.uuidv7({ error: 'Tag_id không hợp lệ' }).optional(),
            category_id: z.uuidv7({ error: 'Mã danh mục không hợp lệ' }).optional(),
            level: z
                .enum(COURSE_LEVELS, {
                    error: `Cấp độ không hợp lệ, chỉ chấp nhận: ${COURSE_LEVELS.join(', ')}`,
                })
                .optional(),
            status: z
                .enum(COURSE_STATUS, {
                    error: `Trạng thái không hợp lệ, chỉ chấp nhận: ${COURSE_STATUS.join(', ')}`,
                })
                .optional(),
            upload_id: z.string().min(1).optional(),
            detail: z.string().nullable().optional(),
            sort_order: z.coerce.number().int().min(0).optional(),
        })
        .refine((data) => Object.values(data).some((value) => value !== undefined), {
            message: 'Cần ít nhất một trường để cập nhật khóa học',
        }),
})

export const deleteCourseSchema = z.object({
    params: z.object({
        course_id: z.uuidv7({ error: 'Mã khóa học không hợp lệ, phải là UUIDV7' }),
    }),
})

export const getAdminCourseDetailSchema = z.object({
    params: z.object({
        course_id: z.uuidv7({ error: 'Mã khóa học không hợp lệ, phải là UUIDV7' }),
    }),
})

export const getCourseBySlugSchema = z.object({
    params: z.object({
        slug: z.string({ error: 'Vui lòng nhập slug khóa học' }).trim(),
    }),
})

export const registerCourseSchema = z.object({
    params: z.object({
        course_id: z.uuidv7({ error: 'Mã khóa học không hợp lệ, phải là UUIDV7' }),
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
        tag_id: z.uuidv7({ error: 'Mã tag không hợp lệ, phải là UUIDV7' }).optional(),
        q: z.string({ error: 'Vui lòng nhập truy vấn' }).optional(),
    }),
})

export const getAdminCoursesSchema = z.object({
    query: paginationSchema.shape.query.extend({
        level: z
            .enum(COURSE_LEVELS, {
                error: `Cấp độ không hợp lệ, chỉ chấp nhận: ${COURSE_LEVELS.join(', ')}`,
            })
            .optional(),
        status: z
            .enum(COURSE_STATUS, {
                error: `Trạng thái không hợp lệ, chỉ chấp nhận: ${COURSE_STATUS.join(', ')}`,
            })
            .optional(),
        category_id: z.uuidv7({ error: 'Mã danh mục không hợp lệ, phải là UUIDV7' }).optional(),
        tag_id: z.uuidv7({ error: 'Mã tag không hợp lệ, phải là UUIDV7' }).optional(),
        q: z.string().trim().max(255).optional(),
    }),
})

export type CreateCourseRequest = TypedRequest<z.infer<typeof createCourseSchema>['body']>
export type UpdateCourseRequest = TypedRequest<
    z.infer<typeof updateCourseSchema>['body'],
    z.infer<typeof updateCourseSchema>['params']
>
export type DeleteCourseRequest = TypedRequest<any, z.infer<typeof deleteCourseSchema>['params']>
export type GetAdminCourseDetailRequest = TypedRequest<any, z.infer<typeof getAdminCourseDetailSchema>['params']>
export type GetCoursesRequest = TypedRequest<any, any, z.infer<typeof getCoursesSchema>['query']>
export type GetAdminCoursesRequest = TypedRequest<any, any, z.infer<typeof getAdminCoursesSchema>['query']>
export type GetCourseByIdRequest = TypedRequest<any, z.infer<typeof getCourseBySlugSchema>['params']>
export type RegisterCourseRequest = TypedRequest<any, z.infer<typeof registerCourseSchema>['params']>

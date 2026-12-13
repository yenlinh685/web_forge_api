import { z } from 'zod'

import { TypedRequest } from '../types/request.type'

export const createChapterSchema = z.object({
    body: z.object({
        title: z
            .string({ error: 'Tiêu đề không được để trống' })
            .trim()
            .min(1, { message: 'Tiêu đề không được để trống' })
            .max(255, { message: 'Tiêu đề chương tối đa 255 ký tự' }),
    }),
    params: z.object({
        course_id: z.uuidv7({ error: 'Course id phải là uuidv7 hợp lệ' }),
    }),
})

export const updateChapterSchema = z.object({
    body: z.object({
        title: z
            .string({ error: 'Tiêu đề không được để trống' })
            .trim()
            .min(1, { message: 'Tiêu đề không được để trống' })
            .max(255, { message: 'Tiêu đề chương tối đa 255 ký tự' }),
    }),
    params: z.object({
        course_id: z.uuidv7({ error: 'Course id phải là uuidv7 hợp lệ' }),
        chapter_id: z.uuidv7({ error: 'Chapter id phải là uuidv7 hợp lệ' }),
    }),
})

export const deleteChapterSchema = z.object({
    params: z.object({
        course_id: z.uuidv7({ error: 'Course id phải là uuidv7 hợp lệ' }),
        chapter_id: z.uuidv7({ error: 'Chapter id phải là uuidv7 hợp lệ' }),
    }),
})

export const reorderChaptersSchema = z.object({
    params: z.object({
        course_id: z.uuidv7({ error: 'Course id phải là uuidv7 hợp lệ' }),
    }),
    body: z.object({
        ordered_ids: z.array(z.uuidv7({ error: 'Chapter id phải là uuidv7 hợp lệ' })).min(1, {
            message: 'Danh sách sắp xếp chương không được để trống',
        }),
    }),
})

export type CreateChapterRequest = TypedRequest<
    z.infer<typeof createChapterSchema>['body'],
    z.infer<typeof createChapterSchema>['params']
>
export type UpdateChapterRequest = TypedRequest<
    z.infer<typeof updateChapterSchema>['body'],
    z.infer<typeof updateChapterSchema>['params']
>
export type DeleteChapterRequest = TypedRequest<any, z.infer<typeof deleteChapterSchema>['params']>
export type ReorderChaptersRequest = TypedRequest<
    z.infer<typeof reorderChaptersSchema>['body'],
    z.infer<typeof reorderChaptersSchema>['params']
>

import { z } from 'zod'

import { TypedRequest } from '../types/request.type'
import { cursorField, lastIdSchema } from './commonSchema'

const lessonNoteSortSchema = z.enum(['newest', 'oldest'])

export const getLessonNotesSchema = z.object({
    params: z.object({
        lesson_id: z.uuidv7('lesson id phải là uuidv7 hợp lệ'),
    }),
    query: z.object({
        sort: lessonNoteSortSchema.optional(),
        limit: z.coerce
            .number({ error: 'Limit phải là số' })
            .int({ message: 'Limit phải là số nguyên' })
            .min(1, { message: 'Limit tối thiểu là 1' })
            .max(50, { message: 'Limit tối đa là 50' })
            .optional(),
        cursor: cursorField(lastIdSchema),
    }),
})

export const createLessonNoteSchema = z.object({
    params: z.object({
        lesson_id: z.uuidv7('lesson id phải là uuidv7 hợp lệ'),
    }),
    body: z.object({
        title: z
            .string({ error: 'Tiêu đề ghi chú không được để trống' })
            .trim()
            .min(1, { message: 'Tiêu đề ghi chú không được để trống' })
            .max(255, { message: 'Tiêu đề ghi chú tối đa 255 ký tự' }),
        content: z
            .string({ error: 'Nội dung ghi chú không được để trống' })
            .trim()
            .min(1, { message: 'Nội dung ghi chú không được để trống' }),
        lesson_time: z.coerce
            .number({ error: 'Thời gian ghi chú phải là số' })
            .int({ message: 'Thời gian ghi chú phải là số nguyên (giây)' })
            .min(0, { message: 'Thời gian ghi chú không được âm' })
            .nullable()
            .optional(),
    }),
})

export const updateLessonNoteSchema = z.object({
    params: z.object({
        lesson_id: z.uuidv7('lesson id phải là uuidv7 hợp lệ'),
        note_id: z.uuidv7('note id phải là uuidv7 hợp lệ'),
    }),
    body: z
        .object({
            title: z
                .string()
                .trim()
                .min(1, { message: 'Tiêu đề ghi chú không được để trống' })
                .max(255, { message: 'Tiêu đề ghi chú tối đa 255 ký tự' })
                .optional(),
            content: z.string().trim().min(1, { message: 'Nội dung ghi chú không được để trống' }).optional(),
            lesson_time: z.coerce
                .number({ error: 'Thời gian ghi chú phải là số' })
                .int({ message: 'Thời gian ghi chú phải là số nguyên (giây)' })
                .min(0, { message: 'Thời gian ghi chú không được âm' })
                .nullable()
                .optional(),
        })
        .refine((data) => data.title !== undefined || data.content !== undefined || data.lesson_time !== undefined, {
            message: 'Cần ít nhất một trường để cập nhật ghi chú',
        }),
})

export const deleteLessonNoteSchema = z.object({
    params: z.object({
        lesson_id: z.uuidv7('lesson id phải là uuidv7 hợp lệ'),
        note_id: z.uuidv7('note id phải là uuidv7 hợp lệ'),
    }),
})

export type LessonNoteSort = z.infer<typeof lessonNoteSortSchema>
export type GetLessonNotesCursor = z.infer<typeof lastIdSchema>

export type GetLessonNotesRequest = TypedRequest<
    any,
    z.infer<typeof getLessonNotesSchema>['params'],
    {
        sort?: LessonNoteSort
        limit?: string
        cursor?: string
    }
>
export type CreateLessonNoteRequest = TypedRequest<
    z.infer<typeof createLessonNoteSchema>['body'],
    z.infer<typeof createLessonNoteSchema>['params']
>
export type UpdateLessonNoteRequest = TypedRequest<
    z.infer<typeof updateLessonNoteSchema>['body'],
    z.infer<typeof updateLessonNoteSchema>['params']
>
export type DeleteLessonNoteRequest = TypedRequest<any, z.infer<typeof deleteLessonNoteSchema>['params']>

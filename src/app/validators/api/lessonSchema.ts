import { z } from 'zod'

import { TypedRequest } from '../types/request.type'

const videoSchema = z
    .object({
        video_path: z.string().trim().optional().nullable(),
        video_provider: z.enum(['YOUTUBE', 'UPLOAD']),
        duration: z.coerce
            .number({ error: 'Thời lượng phải là số' })
            .int({ message: 'Thời lượng phải là số nguyên (giây)' })
            .min(0, { message: 'Thời lượng video phải lớn hơn hoặc bằng 0' }),
        upload_id: z.uuidv4('upload id phải là uuidv4 hợp lệ').optional().nullable(),
        video_upload_id: z.uuidv4('video upload id phải là uuidv4 hợp lệ').optional().nullable(),
        thumbnail_url: z.string().url('Thumbnail URL không hợp lệ').optional().nullable(),
    })
    .superRefine((val, ctx) => {
        if (val.video_provider === 'YOUTUBE' && !val.video_path?.trim()) {
            ctx.addIssue({
                code: 'custom',
                path: ['video_path'],
                message: 'Vui lòng nhập URL hoặc ID video YouTube',
            })
        }
    })

const codingSchema = z.object({
    test_cases: z
        .array(
            z.object({
                name: z.string().trim().optional().nullable(),
                assertion: z.string({ message: 'Vui lòng nhập logic của assertion' }).min(1, {
                    message: 'Assertion không được để trống',
                }),
            }),
        )
        .optional(),
    hints: z.string({ message: 'Vui lòng nhập chuỗi gợi ý' }).optional().nullable(),
    files: z
        .array(
            z.object({
                file_name: z.string().trim().min(1, { message: 'Tên file không được để trống' }),
                code: z.string().optional(),
                read_only: z.boolean().optional(),
            }),
        )
        .min(1, { message: 'Phải có ít nhất 1 file' }),
})

const questionSchema = z.object({
    options: z
        .array(
            z.object({
                option: z.string().trim().min(1, { message: 'Nội dung lựa chọn không được để trống' }),
                is_correct: z.boolean(),
                explanation: z.string().optional().nullable(),
            }),
        )
        .min(2, { message: 'Phải có ít nhất 2 lựa chọn' }),
})

const lessonBodyUnion = z.discriminatedUnion('type', [
    z.object({
        type: z.literal('VIDEO'),
        title: z.string().trim().min(1, { message: 'Tiêu đề không được để trống' }).max(255),
        content: z.string().trim().min(1, { message: 'Nội dung không được để trống' }),
        detail: videoSchema,
    }),
    z.object({
        type: z.literal('CODING'),
        title: z.string().trim().min(1, { message: 'Tiêu đề không được để trống' }).max(255),
        content: z.string().trim().min(1, { message: 'Nội dung không được để trống' }),
        detail: codingSchema,
    }),
    z.object({
        type: z.literal('QUESTION'),
        title: z.string().trim().min(1, { message: 'Tiêu đề không được để trống' }).max(255),
        content: z.string().trim().min(1, { message: 'Nội dung không được để trống' }),
        detail: questionSchema,
    }),
    z.object({
        type: z.literal('DOCUMENT'),
        title: z.string().trim().min(1, { message: 'Tiêu đề không được để trống' }).max(255),
        content: z.string().trim().min(1, { message: 'Nội dung không được để trống' }),
    }),
])

export const createLessonSchema = z.object({
    query: z.object({
        course_id: z.uuidv7('course id phải là uuidv7 hợp lệ'),
        chapter_id: z.uuidv7('chapter id phải là uuidv7 hợp lệ'),
    }),
    body: lessonBodyUnion,
})

export const updateLessonSchema = z.object({
    params: z.object({
        lesson_id: z.uuidv7('lesson id phải là uuidv7 hợp lệ'),
    }),
    body: lessonBodyUnion,
})

export const deleteLessonSchema = z.object({
    params: z.object({
        lesson_id: z.uuidv7('lesson id phải là uuidv7 hợp lệ'),
    }),
})

export const getAdminLessonDetailSchema = z.object({
    params: z.object({
        lesson_id: z.uuidv7('lesson id phải là uuidv7 hợp lệ'),
    }),
})

export const getYoutubeMetadataSchema = z.object({
    query: z.object({
        url: z.string({ error: 'Vui lòng nhập link hoặc ID video YouTube' }).trim().min(1, {
            message: 'Vui lòng nhập link hoặc ID video YouTube',
        }),
    }),
})

export const reorderLessonsSchema = z.object({
    params: z.object({
        course_id: z.uuidv7('course id phải là uuidv7 hợp lệ'),
        chapter_id: z.uuidv7('chapter id phải là uuidv7 hợp lệ'),
    }),
    body: z.object({
        ordered_ids: z.array(z.uuidv7('lesson id phải là uuidv7 hợp lệ')).min(1, {
            message: 'Danh sách sắp xếp bài học không được để trống',
        }),
    }),
})

export const getLessonByIdSchema = z.object({
    params: z.object({
        lesson_id: z.uuidv7('lesson id phải là uuidv7 hợp lệ'),
    }),
})

export const saveLessonCodeSchema = z.object({
    body: z.object({
        files: z
            .array(
                z.object({
                    file_name: z.string().min(1),
                    code: z.string(),
                }),
            )
            .min(1, { message: 'Phải có ít nhất 1 file' }),
    }),
    params: z.object({
        lesson_id: z.uuidv7('lesson id phải là uuidv7 hợp lệ'),
    }),
})

export const passLessonSchema = z.object({
    params: z.object({
        lesson_id: z.uuidv7('lesson id phải là uuidv7 hợp lệ'),
    }),
})

export const generateCodingTestCasesSchema = z.object({
    body: z.object({
        title: z.string().trim().min(1, { message: 'Vui lòng nhập tiêu đề bài học' }).max(255),
        content: z.string().trim().min(1, { message: 'Vui lòng nhập đề bài & hướng dẫn thực hành' }),
        hints: z.string().optional().nullable(),
        files: z
            .array(
                z.object({
                    file_name: z.string().trim().min(1, { message: 'Tên file không được để trống' }),
                    code: z.string().optional().default(''),
                    read_only: z.boolean().optional().default(false),
                }),
            )
            .min(1, { message: 'Phải có ít nhất 1 file code để AI phân tích cấu trúc' }),
        existing_test_cases: z
            .array(
                z.object({
                    name: z.string().optional().nullable(),
                    assertion: z.string().optional().nullable(),
                }),
            )
            .optional(),
        mode: z.enum(['replace', 'append']).optional().default('replace'),
        count: z.coerce.number().int().min(1).max(10).optional().default(5),
    }),
})

export type CreateLessonRequest = TypedRequest<
    z.infer<typeof createLessonSchema>['body'],
    any,
    z.infer<typeof createLessonSchema>['query']
>
export type UpdateLessonRequest = TypedRequest<
    z.infer<typeof updateLessonSchema>['body'],
    z.infer<typeof updateLessonSchema>['params']
>
export type DeleteLessonRequest = TypedRequest<any, z.infer<typeof deleteLessonSchema>['params']>
export type GetAdminLessonDetailRequest = TypedRequest<any, z.infer<typeof getAdminLessonDetailSchema>['params']>
export type GetYoutubeMetadataRequest = TypedRequest<any, any, z.infer<typeof getYoutubeMetadataSchema>['query']>
export type ReorderLessonsRequest = TypedRequest<
    z.infer<typeof reorderLessonsSchema>['body'],
    z.infer<typeof reorderLessonsSchema>['params']
>
export type GetLessonByIdRequest = TypedRequest<any, z.infer<typeof getLessonByIdSchema>['params']>
export type SaveLessonCodeRequest = TypedRequest<
    z.infer<typeof saveLessonCodeSchema>['body'],
    z.infer<typeof saveLessonCodeSchema>['params']
>
export type PassLessonRequest = TypedRequest<any, z.infer<typeof passLessonSchema>['params']>
export type GenerateCodingTestCasesRequest = TypedRequest<z.infer<typeof generateCodingTestCasesSchema>['body']>

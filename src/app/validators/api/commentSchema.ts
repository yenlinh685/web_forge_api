import { z } from 'zod'

import { TypedRequest } from '../types/request.type'
import { cursorField, lastIdSchema } from './commonSchema'

export const getCommentsSchema = z.object({
    params: z.object({
        lesson_id: z.uuidv7('lesson id phải là uuidv7 hợp lệ'),
    }),
    query: z.object({
        parent_id: z.uuidv7('parent id phải là uuidv7 hợp lệ').optional(),
        limit: z.coerce
            .number({ error: 'Limit phải là số' })
            .int({ message: 'Limit phải là số nguyên' })
            .min(1, { message: 'Limit tối thiểu là 1' })
            .max(50, { message: 'Limit tối đa là 50' })
            .optional(),
        cursor: cursorField(lastIdSchema),
    }),
})

export const createCommentSchema = z.object({
    params: z.object({
        lesson_id: z.uuidv7('lesson id phải là uuidv7 hợp lệ'),
    }),
    body: z.object({
        content: z
            .string({ error: 'Nội dung bình luận không được để trống' })
            .trim()
            .min(1, { message: 'Nội dung bình luận không được để trống' }),
        parent_id: z.uuidv7('parent id phải là uuidv7 hợp lệ').nullable().optional(),
        mentioned_user_ids: z
            .array(z.uuidv7('mentioned_user_id phải là uuidv7 hợp lệ'))
            .max(20, { message: 'Tối đa 20 lượt nhắc đến trong một bình luận' })
            .optional(),
    }),
})

export const updateCommentSchema = z.object({
    params: z.object({
        lesson_id: z.uuidv7('lesson id phải là uuidv7 hợp lệ'),
        comment_id: z.uuidv7('comment id phải là uuidv7 hợp lệ'),
    }),
    body: z.object({
        content: z
            .string({ error: 'Nội dung bình luận không được để trống' })
            .trim()
            .min(1, { message: 'Nội dung bình luận không được để trống' }),
        mentioned_user_ids: z
            .array(z.uuidv7('mentioned_user_id phải là uuidv7 hợp lệ'))
            .max(20, { message: 'Tối đa 20 lượt nhắc đến trong một bình luận' })
            .optional(),
    }),
})

export const deleteCommentSchema = z.object({
    params: z.object({
        lesson_id: z.uuidv7('lesson id phải là uuidv7 hợp lệ'),
        comment_id: z.uuidv7('comment id phải là uuidv7 hợp lệ'),
    }),
})

export const getMentionCandidatesSchema = z.object({
    params: z.object({
        lesson_id: z.uuidv7('lesson id phải là uuidv7 hợp lệ'),
    }),
    query: z.object({
        q: z.string().trim().max(100).optional(),
    }),
})

export type GetCommentsCursor = z.infer<typeof lastIdSchema>

export type GetCommentsRequest = TypedRequest<
    any,
    z.infer<typeof getCommentsSchema>['params'],
    {
        parent_id?: string
        limit?: string
        cursor?: string
    }
>

export type CreateCommentRequest = TypedRequest<
    z.infer<typeof createCommentSchema>['body'],
    z.infer<typeof createCommentSchema>['params']
>

export type UpdateCommentRequest = TypedRequest<
    z.infer<typeof updateCommentSchema>['body'],
    z.infer<typeof updateCommentSchema>['params']
>

export type DeleteCommentRequest = TypedRequest<any, z.infer<typeof deleteCommentSchema>['params']>

export type GetMentionCandidatesRequest = TypedRequest<
    any,
    z.infer<typeof getMentionCandidatesSchema>['params'],
    {
        q?: string
    }
>

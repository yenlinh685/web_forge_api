import { z } from 'zod'

import { TypedRequest } from '../types/request.type'
import { cursorField, lastIdSchema } from './commonSchema'

/**
 * Các schema validate dùng chung cho bình luận bài học và bình luận blog
 */
const commentsQuerySchema = z.object({
    parent_id: z.uuidv7('parent id phải là uuidv7 hợp lệ').optional(),
    limit: z.coerce
        .number({ error: 'Limit phải là số' })
        .int({ message: 'Limit phải là số nguyên' })
        .min(1, { message: 'Limit tối thiểu là 1' })
        .max(50, { message: 'Limit tối đa là 50' })
        .optional(),
    cursor: cursorField(lastIdSchema),
})

const commentAttachmentInputSchema = z.object({
    upload_id: z
        .string({ error: 'upload_id không hợp lệ' })
        .trim()
        .min(1, { message: 'upload_id không được để trống' }),
    file_name: z.string().trim().max(255).optional(),
    mime_type: z.string().trim().max(100).optional(),
    file_size: z.coerce.number().int().nonnegative().optional(),
})

const createCommentBodySchema = z
    .object({
        content: z.string({ error: 'Nội dung bình luận phải là chuỗi' }).trim().optional().default(''),
        parent_id: z.uuidv7('parent id phải là uuidv7 hợp lệ').nullable().optional(),
        mentioned_user_ids: z
            .array(z.uuidv7('mentioned_user_id phải là uuidv7 hợp lệ'))
            .max(20, { message: 'Tối đa 20 lượt nhắc đến trong một bình luận' })
            .optional(),
        attachments: z
            .array(commentAttachmentInputSchema)
            .max(5, { message: 'Tối đa 5 ảnh đính kèm trong một bình luận' })
            .optional(),
    })
    .refine((data) => data.content.trim().length > 0 || (data.attachments?.length ?? 0) > 0, {
        message: 'Cần nhập nội dung hoặc đính kèm ít nhất 1 ảnh',
    })

const updateCommentBodySchema = z
    .object({
        content: z.string({ error: 'Nội dung bình luận phải là chuỗi' }).trim().optional().default(''),
        mentioned_user_ids: z
            .array(z.uuidv7('mentioned_user_id phải là uuidv7 hợp lệ'))
            .max(20, { message: 'Tối đa 20 lượt nhắc đến trong một bình luận' })
            .optional(),
        attachments: z
            .array(commentAttachmentInputSchema)
            .max(5, { message: 'Tối đa 5 ảnh đính kèm trong một bình luận' })
            .optional(),
        keep_attachment_ids: z
            .array(z.uuidv7('attachment id phải là uuidv7 hợp lệ'))
            .max(5, { message: 'Tối đa 5 ảnh đính kèm trong một bình luận' })
            .optional(),
    })
    .refine(
        (data) =>
            data.content.trim().length > 0 ||
            (data.attachments?.length ?? 0) > 0 ||
            (data.keep_attachment_ids?.length ?? 0) > 0,
        {
            message: 'Cần nhập nội dung hoặc đính kèm ít nhất 1 ảnh',
        },
    )

const mentionCandidatesQuerySchema = z.object({
    q: z.string().trim().max(100).optional(),
})

/**
 * Schema validate bình luận cho bài học
 */
export const getCommentsSchema = z.object({
    params: z.object({
        lesson_id: z.uuidv7('lesson id phải là uuidv7 hợp lệ'),
    }),
    query: commentsQuerySchema,
})

export const createCommentSchema = z.object({
    params: z.object({
        lesson_id: z.uuidv7('lesson id phải là uuidv7 hợp lệ'),
    }),
    body: createCommentBodySchema,
})

export const updateCommentSchema = z.object({
    params: z.object({
        lesson_id: z.uuidv7('lesson id phải là uuidv7 hợp lệ'),
        comment_id: z.uuidv7('comment id phải là uuidv7 hợp lệ'),
    }),
    body: updateCommentBodySchema,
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
    query: mentionCandidatesQuerySchema,
})

/**
 * Schema validate bình luận cho blog
 */
export const getBlogCommentsSchema = z.object({
    params: z.object({
        blog_id: z.uuidv7('blog id phải là uuidv7 hợp lệ'),
    }),
    query: commentsQuerySchema,
})

export const createBlogCommentSchema = z.object({
    params: z.object({
        blog_id: z.uuidv7('blog id phải là uuidv7 hợp lệ'),
    }),
    body: createCommentBodySchema,
})

export const updateBlogCommentSchema = z.object({
    params: z.object({
        blog_id: z.uuidv7('blog id phải là uuidv7 hợp lệ'),
        comment_id: z.uuidv7('comment id phải là uuidv7 hợp lệ'),
    }),
    body: updateCommentBodySchema,
})

export const deleteBlogCommentSchema = z.object({
    params: z.object({
        blog_id: z.uuidv7('blog id phải là uuidv7 hợp lệ'),
        comment_id: z.uuidv7('comment id phải là uuidv7 hợp lệ'),
    }),
})

export const getBlogMentionCandidatesSchema = z.object({
    params: z.object({
        blog_id: z.uuidv7('blog id phải là uuidv7 hợp lệ'),
    }),
    query: mentionCandidatesQuerySchema,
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

export type GetBlogCommentsRequest = TypedRequest<
    any,
    z.infer<typeof getBlogCommentsSchema>['params'],
    {
        parent_id?: string
        limit?: string
        cursor?: string
    }
>

export type CreateBlogCommentRequest = TypedRequest<
    z.infer<typeof createBlogCommentSchema>['body'],
    z.infer<typeof createBlogCommentSchema>['params']
>

export type UpdateBlogCommentRequest = TypedRequest<
    z.infer<typeof updateBlogCommentSchema>['body'],
    z.infer<typeof updateBlogCommentSchema>['params']
>

export type DeleteBlogCommentRequest = TypedRequest<any, z.infer<typeof deleteBlogCommentSchema>['params']>

export type GetBlogMentionCandidatesRequest = TypedRequest<
    any,
    z.infer<typeof getBlogMentionCandidatesSchema>['params'],
    {
        q?: string
    }
>

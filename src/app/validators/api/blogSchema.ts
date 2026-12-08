import { z } from 'zod'

import { TypedRequest } from '../types/request.type'

/**
 * Quy tắc validate dùng chung cho phân trang theo page và từ khóa tìm kiếm blog
 */
const blogPaginationQuery = {
    page: z.coerce
        .number({ error: 'Page phải là số' })
        .int({ message: 'Page phải là số nguyên' })
        .min(1, { message: 'Page tối thiểu là 1' })
        .optional(),
    per_page: z.coerce
        .number({ error: 'Per page phải là số' })
        .int({ message: 'Per page phải là số nguyên' })
        .min(1, { message: 'Per page tối thiểu là 1' })
        .max(50, { message: 'Per page tối đa là 50' })
        .optional(),
    q: z.string().trim().max(255, { message: 'Từ khóa tìm kiếm tối đa 255 ký tự' }).optional(),
}

const blogTagsField = z
    .array(
        z
            .string({ error: 'Tên tag phải là chuỗi' })
            .trim()
            .min(1, { message: 'Tên tag không được để trống' })
            .max(50, { message: 'Tên tag tối đa 50 ký tự' }),
    )
    .max(5, { message: 'Mỗi bài viết tối đa 5 tag' })
    .optional()

/**
 * Các schema validate cho endpoint lấy danh sách và chi tiết blog
 */
export const getBlogsSchema = z.object({
    query: z.object({
        ...blogPaginationQuery,
        user_id: z.uuidv7({ error: 'user_id phải là uuidv7 hợp lệ' }).optional(),
        tag: z.string().trim().max(80, { message: 'Slug tag tối đa 80 ký tự' }).optional(),
        saved: z
            .enum(['true', 'false'], {
                error: 'Giá trị saved không hợp lệ, chỉ chấp nhận true hoặc false',
            })
            .optional(),
    }),
})

export const getSavedBlogsSchema = z.object({
    query: z.object({
        ...blogPaginationQuery,
        tag: z.string().trim().max(80, { message: 'Slug tag tối đa 80 ký tự' }).optional(),
    }),
})

export const getBlogTagsSchema = z.object({
    query: z.object({
        q: z.string().trim().max(50, { message: 'Từ khóa tìm tag tối đa 50 ký tự' }).optional(),
        limit: z.coerce
            .number({ error: 'Limit phải là số' })
            .int({ message: 'Limit phải là số nguyên' })
            .min(1, { message: 'Limit tối thiểu là 1' })
            .max(50, { message: 'Limit tối đa là 50' })
            .optional(),
    }),
})

export const getBlogBySlugSchema = z.object({
    params: z.object({
        slug: z.string({ error: 'Vui lòng nhập slug bài viết' }).trim().min(1, {
            message: 'Slug bài viết không được để trống',
        }),
    }),
})

/**
 * Các schema validate cho thao tác tạo, sửa, xóa và toggle lưu blog
 */
export const createBlogSchema = z.object({
    body: z.object({
        title: z
            .string({ error: 'Tiêu đề bài viết không được để trống' })
            .trim()
            .min(1, { message: 'Tiêu đề bài viết không được để trống' })
            .max(255, { message: 'Tiêu đề bài viết tối đa 255 ký tự' }),
        content: z
            .string({ error: 'Nội dung bài viết không được để trống' })
            .trim()
            .min(1, { message: 'Nội dung bài viết không được để trống' }),
        tags: blogTagsField,
    }),
})

export const updateBlogSchema = z.object({
    params: z.object({
        blog_id: z.uuidv7({ error: 'blog_id phải là uuidv7 hợp lệ' }),
    }),
    body: z
        .object({
            title: z
                .string({ error: 'Tiêu đề bài viết phải là chuỗi' })
                .trim()
                .min(1, { message: 'Tiêu đề bài viết không được để trống' })
                .max(255, { message: 'Tiêu đề bài viết tối đa 255 ký tự' })
                .optional(),
            content: z
                .string({ error: 'Nội dung bài viết phải là chuỗi' })
                .trim()
                .min(1, { message: 'Nội dung bài viết không được để trống' })
                .optional(),
            tags: blogTagsField,
        })
        .refine((data) => data.title !== undefined || data.content !== undefined || data.tags !== undefined, {
            message: 'Cần ít nhất một trường để cập nhật bài viết',
        }),
})

export const deleteBlogSchema = z.object({
    params: z.object({
        blog_id: z.uuidv7({ error: 'blog_id phải là uuidv7 hợp lệ' }),
    }),
})

export const toggleSaveBlogSchema = z.object({
    params: z.object({
        blog_id: z.uuidv7({ error: 'blog_id phải là uuidv7 hợp lệ' }),
    }),
})

/**
 * Kiểu Request Express được suy luận từ các schema validate của blog
 */
export type GetBlogsRequest = TypedRequest<
    any,
    any,
    {
        page?: string
        per_page?: string
        q?: string
        user_id?: string
        tag?: string
        saved?: 'true' | 'false'
    }
>

export type GetSavedBlogsRequest = TypedRequest<
    any,
    any,
    {
        page?: string
        per_page?: string
        q?: string
        tag?: string
    }
>

export type GetBlogTagsRequest = TypedRequest<
    any,
    any,
    {
        q?: string
        limit?: string
    }
>

export type GetBlogBySlugRequest = TypedRequest<any, z.infer<typeof getBlogBySlugSchema>['params']>

export type CreateBlogRequest = TypedRequest<z.infer<typeof createBlogSchema>['body']>

export type UpdateBlogRequest = TypedRequest<
    z.infer<typeof updateBlogSchema>['body'],
    z.infer<typeof updateBlogSchema>['params']
>

export type DeleteBlogRequest = TypedRequest<any, z.infer<typeof deleteBlogSchema>['params']>

export type ToggleSaveBlogRequest = TypedRequest<any, z.infer<typeof toggleSaveBlogSchema>['params']>

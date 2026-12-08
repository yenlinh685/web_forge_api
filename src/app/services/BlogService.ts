import crypto from 'crypto'
import { pickBy } from 'lodash'
import { col, fn, Includeable, literal, Op, Transaction, UniqueConstraintError, WhereOptions } from 'sequelize'
import slugify from 'slugify'

import { ForBiddenError, NotFoundError, UnauthorizedError } from '../errors/errors'
import { Blog, BlogTag, BlogTagMapping, Comment, SavedBlog, User } from '../models'
import { sequelize } from '~/config/database'
import handleServiceError from '~/utils/handleServiceError'

class BlogService {
    /**
     * Truy vấn theo batch trạng thái đã lưu và số lượng bình luận để tránh N+1 query khi serialize blog
     */
    private getSavedBlogIdSet = async (blogIds: string[], currentUserId?: string): Promise<Set<string>> => {
        if (!currentUserId || blogIds.length === 0) {
            return new Set()
        }

        const savedRows = await SavedBlog.findAll({
            where: {
                user_id: currentUserId,
                blog_id: {
                    [Op.in]: blogIds,
                },
            },
            attributes: ['blog_id'],
            raw: true,
        })

        return new Set(savedRows.map((row) => row.blog_id))
    }

    private getCommentsCountMap = async (blogIds: string[]): Promise<Map<string, number>> => {
        const countMap = new Map<string, number>()

        if (blogIds.length === 0) {
            return countMap
        }

        const countRows = (await Comment.findAll({
            where: {
                commentable_type: 'BLOG',
                commentable_id: {
                    [Op.in]: blogIds,
                },
            },
            attributes: ['commentable_id', [fn('COUNT', col('id')), 'comments_count']],
            group: ['commentable_id'],
            raw: true,
        })) as unknown as Array<{ commentable_id: string; comments_count: string | number }>

        countRows.forEach((row) => {
            countMap.set(row.commentable_id, Number(row.comments_count) || 0)
        })

        return countMap
    }

    private serializeBlogs = async (blogs: Blog[], currentUserId?: string) => {
        if (blogs.length === 0) {
            return []
        }

        const blogIds = blogs.map((blog) => blog.id)

        const [savedBlogIds, commentsCountMap] = await Promise.all([
            this.getSavedBlogIdSet(blogIds, currentUserId),
            this.getCommentsCountMap(blogIds),
        ])

        return blogs.map((blog) => ({
            ...blog.toJSON(),
            is_saved: savedBlogIds.has(blog.id),
            comments_count: commentsCountMap.get(blog.id) ?? 0,
        }))
    }

    private serializeBlog = async (blog: Blog, currentUserId?: string) => {
        const [serialized] = await this.serializeBlogs([blog], currentUserId)
        return serialized
    }

    /**
     * Tạo slug duy nhất từ tiêu đề bài viết (tự thêm hậu tố ngắn nếu slug gốc đã tồn tại)
     */
    private generateUniqueSlug = async (title: string): Promise<string> => {
        const baseSlug = (slugify(title, { lower: true, locale: 'vi', strict: true }) || 'blog').slice(0, 240)

        const existing = await Blog.findOne({
            where: { slug: baseSlug },
            attributes: ['id'],
        })

        if (!existing) {
            return baseSlug
        }

        const suffix = crypto.randomBytes(3).toString('hex')
        return `${baseSlug}-${suffix}`
    }

    /**
     * Chuẩn hóa danh sách tên tag, tái sử dụng tag đã có hoặc tạo mới và đồng bộ liên kết cho bài viết
     */
    private syncBlogTags = async ({
        blogId,
        tagNames,
        transaction,
    }: {
        blogId: string
        tagNames: string[]
        transaction: Transaction
    }) => {
        const normalizedMap = new Map<string, string>()

        for (const rawName of tagNames) {
            const cleanName = rawName.trim().replace(/\s+/g, ' ').slice(0, 50)
            if (!cleanName) continue

            const tagSlug = slugify(cleanName, { lower: true, locale: 'vi', strict: true }).slice(0, 80)
            if (!tagSlug || normalizedMap.has(tagSlug)) continue

            normalizedMap.set(tagSlug, cleanName)
            if (normalizedMap.size >= 5) break
        }

        await BlogTagMapping.destroy({
            where: { blog_id: blogId },
            transaction,
        })

        if (normalizedMap.size === 0) {
            return
        }

        const slugs = Array.from(normalizedMap.keys())
        const existingTags = await BlogTag.findAll({
            where: {
                slug: {
                    [Op.in]: slugs,
                },
            },
            transaction,
        })

        const tagBySlug = new Map<string, BlogTag>(existingTags.map((tag) => [tag.slug, tag]))

        for (const [tagSlug, tagName] of normalizedMap.entries()) {
            if (tagBySlug.has(tagSlug)) continue

            try {
                const createdTag = await BlogTag.create(
                    {
                        name: tagName,
                        slug: tagSlug,
                    },
                    { transaction },
                )
                tagBySlug.set(tagSlug, createdTag)
            } catch (error) {
                if (error instanceof UniqueConstraintError) {
                    const fallbackTag = await BlogTag.findOne({
                        where: { slug: tagSlug },
                        transaction,
                    })
                    if (fallbackTag) {
                        tagBySlug.set(tagSlug, fallbackTag)
                    }
                } else {
                    throw error
                }
            }
        }

        const mappingRows = slugs
            .map((tagSlug) => tagBySlug.get(tagSlug)?.id)
            .filter((tagId): tagId is string => Boolean(tagId))
            .map((tagId) => ({
                blog_id: blogId,
                tag_id: tagId,
            }))

        if (mappingRows.length > 0) {
            await BlogTagMapping.bulkCreate(mappingRows, {
                transaction,
                ignoreDuplicates: true,
            })
        }
    }

    /**
     * Lấy danh sách tag phổ biến hoặc tìm kiếm tag có sẵn theo từ khóa
     */
    getBlogTags = async ({ q, limit = 10 }: { q?: string; limit?: number }) => {
        try {
            const trimmedQuery = q?.trim()
            const where: WhereOptions = trimmedQuery
                ? {
                      [Op.or]: [
                          { name: { [Op.like]: `%${trimmedQuery}%` } },
                          { slug: { [Op.like]: `%${trimmedQuery}%` } },
                      ],
                  }
                : {}

            const rows = (await BlogTag.findAll({
                where,
                include: [
                    {
                        model: BlogTagMapping,
                        as: 'blog_mappings',
                        attributes: [],
                        required: false,
                    },
                ],
                attributes: ['id', 'name', 'slug', [fn('COUNT', col('blog_mappings.id')), 'blog_count']],
                group: ['BlogTag.id'],
                order: [
                    [literal('blog_count'), 'DESC'],
                    ['created_at', 'DESC'],
                ],
                limit,
                subQuery: false,
                raw: true,
            })) as unknown as Array<{ id: string; name: string; slug: string; blog_count: string | number }>

            return rows.map((row) => ({
                id: row.id,
                name: row.name,
                slug: row.slug,
                blog_count: Number(row.blog_count) || 0,
            }))
        } catch (error) {
            return handleServiceError(error)
        }
    }

    /**
     * Lấy danh sách blog có phân trang kèm bộ lọc từ khóa, tác giả và bài viết đã lưu
     */
    getBlogs = async ({
        page,
        perPage,
        q,
        userId,
        tag,
        saved = false,
        currentUserId,
    }: {
        page: number
        perPage: number
        q?: string
        userId?: string
        tag?: string
        saved?: boolean
        currentUserId?: string
    }) => {
        try {
            if (saved && !currentUserId) {
                throw new UnauthorizedError({ message: 'Vui lòng đăng nhập để xem bài viết đã lưu' })
            }

            /**
             * Xây dựng điều kiện WHERE động từ các bộ lọc tùy chọn
             */
            const conditions: WhereOptions[] = []

            if (userId) {
                conditions.push({ user_id: userId })
            }

            const trimmedQuery = q?.trim()
            if (trimmedQuery) {
                conditions.push({
                    [Op.or]: [
                        {
                            title: {
                                [Op.like]: `%${trimmedQuery}%`,
                            },
                        },
                        {
                            content: {
                                [Op.like]: `%${trimmedQuery}%`,
                            },
                        },
                    ],
                })
            }

            const where: WhereOptions = conditions.length > 0 ? { [Op.and]: conditions } : {}

            /**
             * Gắn thông tin tác giả, tags và inner-join bảng trung gian khi lọc theo bài viết đã lưu hoặc tag
             */
            const include: Includeable[] = [
                {
                    model: User,
                    as: 'author',
                },
                {
                    model: BlogTag,
                    as: 'tags',
                    attributes: ['id', 'name', 'slug'],
                    through: { attributes: [] },
                },
            ]

            const trimmedTag = tag?.trim().toLowerCase()
            if (trimmedTag) {
                include.push({
                    model: BlogTagMapping,
                    as: 'tag_mappings',
                    attributes: [],
                    required: true,
                    include: [
                        {
                            model: BlogTag,
                            as: 'tag',
                            where: {
                                slug: trimmedTag,
                            },
                            attributes: [],
                            required: true,
                        },
                    ],
                })
            }

            if (saved && currentUserId) {
                include.push({
                    model: SavedBlog,
                    as: 'saved_records',
                    where: {
                        user_id: currentUserId,
                    },
                    attributes: [],
                    required: true,
                })
            }

            /**
             * Truy vấn danh sách theo trang và đếm tổng số bản ghi không trùng lặp
             */
            const { rows, count } = await Blog.findAndCountAll({
                where,
                include,
                limit: perPage,
                offset: (page - 1) * perPage,
                distinct: true, // Tránh đếm trùng bản ghi blog khi join với bảng liên kết
                order: [
                    ['created_at', 'DESC'],
                    ['id', 'DESC'],
                ],
            })

            const blogs = await this.serializeBlogs(rows, currentUserId)

            return {
                blogs,
                total: count,
            }
        } catch (error) {
            return handleServiceError(error)
        }
    }

    /**
     * Lấy chi tiết một blog theo slug (hỗ trợ tìm theo ID nếu truyền UUID) kèm tác giả, trạng thái đã lưu và số bình luận
     */
    getBlogBySlug = async ({ slug, currentUserId }: { slug: string; currentUserId?: string }) => {
        try {
            const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slug)

            const blog = await Blog.findOne({
                where: isUuid ? { [Op.or]: [{ slug }, { id: slug }] } : { slug },
                include: [
                    {
                        model: User,
                        as: 'author',
                    },
                    {
                        model: BlogTag,
                        as: 'tags',
                        attributes: ['id', 'name', 'slug'],
                        through: { attributes: [] },
                    },
                ],
            })

            if (!blog) {
                throw new NotFoundError({ message: 'Không tìm thấy bài viết' })
            }

            return await this.serializeBlog(blog, currentUserId)
        } catch (error) {
            return handleServiceError(error)
        }
    }

    /**
     * Tạo bài viết blog mới cho người dùng đang đăng nhập
     */
    createBlog = async ({
        currentUserId,
        title,
        content,
        tags,
    }: {
        currentUserId?: string
        title: string
        content: string
        tags?: string[]
    }) => {
        try {
            if (!currentUserId) {
                throw new UnauthorizedError({ message: 'Unauthorized' })
            }

            const trimmedTitle = title.trim()
            const slug = await this.generateUniqueSlug(trimmedTitle)

            const createdBlog = await sequelize.transaction(async (transaction) => {
                const blog = await Blog.create(
                    {
                        user_id: currentUserId,
                        title: trimmedTitle,
                        slug,
                        content: content.trim(),
                    },
                    { transaction },
                )

                if (tags && tags.length > 0) {
                    await this.syncBlogTags({
                        blogId: blog.id,
                        tagNames: tags,
                        transaction,
                    })
                }

                return blog
            })

            return await this.getBlogBySlug({
                slug: createdBlog.slug,
                currentUserId,
            })
        } catch (error) {
            return handleServiceError(error)
        }
    }

    /**
     * Cập nhật bài viết blog (chỉ tác giả sở hữu bài viết)
     */
    updateBlog = async ({
        blogId,
        currentUserId,
        title,
        content,
        tags,
    }: {
        blogId: string
        currentUserId?: string
        title?: string
        content?: string
        tags?: string[]
    }) => {
        try {
            /**
             * Kiểm tra đăng nhập, sự tồn tại và quyền sở hữu trước khi cập nhật
             */
            if (!currentUserId) {
                throw new UnauthorizedError({ message: 'Unauthorized' })
            }

            const blog = await Blog.findByPk(blogId)

            if (!blog) {
                throw new NotFoundError({ message: 'Không tìm thấy bài viết' })
            }

            if (blog.user_id !== currentUserId) {
                throw new ForBiddenError({ message: 'Bạn không có quyền chỉnh sửa bài viết này' })
            }

            /**
             * Chỉ cập nhật các trường được truyền lên để giữ nguyên giá trị cũ khi PATCH một phần
             */
            const updatePayload = pickBy(
                {
                    title: title?.trim(),
                    content: content?.trim(),
                },
                (value) => value !== undefined,
            )

            await sequelize.transaction(async (transaction) => {
                if (Object.keys(updatePayload).length > 0) {
                    await blog.update(updatePayload, { transaction })
                }

                if (tags !== undefined) {
                    await this.syncBlogTags({
                        blogId: blog.id,
                        tagNames: tags,
                        transaction,
                    })
                }
            })

            return await this.getBlogBySlug({
                slug: blog.slug,
                currentUserId,
            })
        } catch (error) {
            return handleServiceError(error)
        }
    }

    /**
     * Xóa bài viết blog (tác giả hoặc admin) và dọn dẹp các bình luận đa hình gắn với bài viết
     */
    deleteBlog = async ({ blogId, currentUserId }: { blogId: string; currentUserId?: string }) => {
        try {
            /**
             * Kiểm tra đăng nhập, sự tồn tại và quyền xóa (tác giả hoặc admin)
             */
            if (!currentUserId) {
                throw new UnauthorizedError({ message: 'Unauthorized' })
            }

            const [blog, currentUser] = await Promise.all([
                Blog.findByPk(blogId),
                User.findByPk(currentUserId, {
                    attributes: ['id', 'role'],
                }),
            ])

            if (!blog) {
                throw new NotFoundError({ message: 'Không tìm thấy bài viết' })
            }

            if (blog.user_id !== currentUserId && currentUser?.role !== 'admin') {
                throw new ForBiddenError({ message: 'Bạn không có quyền xóa bài viết này' })
            }

            /**
             * Bảng comments dùng quan hệ đa hình không có FK cascade nên cần xóa thủ công trong cùng transaction
             */
            await sequelize.transaction(async (t) => {
                await Comment.destroy({
                    where: {
                        commentable_type: 'BLOG',
                        commentable_id: blogId,
                    },
                    transaction: t,
                })

                await blog.destroy({ transaction: t })
            })
        } catch (error) {
            return handleServiceError(error)
        }
    }

    /**
     * Bật/tắt trạng thái lưu blog trong bảng saved_blogs cho người dùng đang đăng nhập
     */
    toggleSaveBlog = async ({ blogId, currentUserId }: { blogId: string; currentUserId?: string }) => {
        try {
            if (!currentUserId) {
                throw new UnauthorizedError({ message: 'Unauthorized' })
            }

            const blog = await Blog.findByPk(blogId, {
                attributes: ['id'],
            })

            if (!blog) {
                throw new NotFoundError({ message: 'Không tìm thấy bài viết' })
            }

            /**
             * Xóa bản ghi lưu nếu đã tồn tại hoặc tạo mới một cách nguyên tử trong transaction
             */
            const isSaved = await sequelize.transaction(async (t) => {
                const existing = await SavedBlog.findOne({
                    where: {
                        user_id: currentUserId,
                        blog_id: blogId,
                    },
                    transaction: t,
                })

                if (existing) {
                    await existing.destroy({ transaction: t })
                    return false
                }

                await SavedBlog.create(
                    {
                        user_id: currentUserId,
                        blog_id: blogId,
                    },
                    { transaction: t },
                )
                return true
            })

            return {
                blog_id: blogId,
                is_saved: isSaved,
            }
        } catch (error) {
            // Xử lý trường hợp gửi đồng thời gây trùng khóa duy nhất như đã lưu thành công
            if (error instanceof UniqueConstraintError) {
                return {
                    blog_id: blogId,
                    is_saved: true,
                }
            }

            return handleServiceError(error)
        }
    }
}

export default new BlogService()

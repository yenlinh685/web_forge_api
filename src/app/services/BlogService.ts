import { pickBy } from 'lodash'
import { col, fn, Includeable, Op, UniqueConstraintError, WhereOptions } from 'sequelize'

import { ForBiddenError, NotFoundError, UnauthorizedError } from '../errors/errors'
import { Blog, Comment, SavedBlog, User } from '../models'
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
     * Lấy danh sách blog có phân trang kèm bộ lọc từ khóa, tác giả và bài viết đã lưu
     */
    getBlogs = async ({
        page,
        perPage,
        q,
        userId,
        saved = false,
        currentUserId,
    }: {
        page: number
        perPage: number
        q?: string
        userId?: string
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
             * Gắn thông tin tác giả và inner-join bảng saved_blogs khi lọc các bài viết đã lưu
             */
            const include: Includeable[] = [
                {
                    model: User,
                    as: 'author',
                },
            ]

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
     * Lấy chi tiết một blog theo ID kèm tác giả, trạng thái đã lưu và số bình luận
     */
    getBlogById = async ({ blogId, currentUserId }: { blogId: string; currentUserId?: string }) => {
        try {
            const blog = await Blog.findByPk(blogId, {
                include: [
                    {
                        model: User,
                        as: 'author',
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
    }: {
        currentUserId?: string
        title: string
        content: string
    }) => {
        try {
            if (!currentUserId) {
                throw new UnauthorizedError({ message: 'Unauthorized' })
            }

            const createdBlog = await Blog.create({
                user_id: currentUserId,
                title: title.trim(),
                content: content.trim(),
            })

            return await this.getBlogById({
                blogId: createdBlog.id,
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
    }: {
        blogId: string
        currentUserId?: string
        title?: string
        content?: string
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

            await blog.update(updatePayload)

            return await this.getBlogById({
                blogId: blog.id,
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

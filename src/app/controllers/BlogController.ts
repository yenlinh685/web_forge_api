import { Response } from 'express'

import { UnauthorizedError } from '../errors/errors'
import { responseData, responsePagination } from '../schemas/response'
import BlogService from '../services/BlogService'
import {
    CreateBlogRequest,
    DeleteBlogRequest,
    GetBlogBySlugRequest,
    GetBlogsRequest,
    GetBlogTagsRequest,
    GetSavedBlogsRequest,
    ToggleSaveBlogRequest,
    UpdateBlogRequest,
} from '../validators/api/blogSchema'
import decodedToken from '~/utils/decodedToken'

const DEFAULT_BLOGS_PAGE = 1
const DEFAULT_BLOGS_PER_PAGE = 10
const DEFAULT_BLOG_TAGS_LIMIT = 10

class BlogController {
    /**
     * Các endpoint đọc blog công khai (giải mã cookie token nếu có để tính trạng thái is_saved)
     */
    // [GET] /api/blogs
    getBlogs = async (req: GetBlogsRequest, res: Response) => {
        const { page, per_page, q, user_id, tag, saved } = req.query
        const { access_token } = req.cookies

        const decoded = access_token ? decodedToken(access_token) : null

        const parsedPage = page ? Number(page) : DEFAULT_BLOGS_PAGE
        const parsedPerPage = per_page ? Number(per_page) : DEFAULT_BLOGS_PER_PAGE

        const { blogs, total } = await BlogService.getBlogs({
            page: parsedPage,
            perPage: parsedPerPage,
            q,
            userId: user_id,
            tag,
            saved: saved === 'true',
            currentUserId: decoded?.sub,
        })

        res.json(
            responsePagination({
                req,
                data: blogs,
                total,
                count: blogs.length,
                current_page: parsedPage,
                per_page: parsedPerPage,
            }),
        )
    }

    // [GET] /api/blogs/tags
    getBlogTags = async (req: GetBlogTagsRequest, res: Response) => {
        const { q, limit } = req.query
        const parsedLimit = limit ? Number(limit) : DEFAULT_BLOG_TAGS_LIMIT

        const tags = await BlogService.getBlogTags({
            q,
            limit: parsedLimit,
        })

        res.json(responseData(tags))
    }

    // [GET] /api/blogs/saved
    getSavedBlogs = async (req: GetSavedBlogsRequest, res: Response) => {
        const { page, per_page, q, tag } = req.query
        const decoded = req.decoded

        if (!decoded) {
            throw new UnauthorizedError({ message: 'Unauthorized' })
        }

        const parsedPage = page ? Number(page) : DEFAULT_BLOGS_PAGE
        const parsedPerPage = per_page ? Number(per_page) : DEFAULT_BLOGS_PER_PAGE

        const { blogs, total } = await BlogService.getBlogs({
            page: parsedPage,
            perPage: parsedPerPage,
            q,
            tag,
            saved: true,
            currentUserId: decoded.sub,
        })

        res.json(
            responsePagination({
                req,
                data: blogs,
                total,
                count: blogs.length,
                current_page: parsedPage,
                per_page: parsedPerPage,
            }),
        )
    }

    // [GET] /api/blogs/:slug
    getBlogBySlug = async (req: GetBlogBySlugRequest, res: Response) => {
        const { slug } = req.params
        const { access_token } = req.cookies

        const decoded = access_token ? decodedToken(access_token) : null

        const blog = await BlogService.getBlogBySlug({
            slug,
            currentUserId: decoded?.sub,
        })

        res.json(responseData(blog))
    }

    /**
     * Các endpoint thao tác CRUD và toggle lưu blog yêu cầu xác thực
     */
    // [POST] /api/blogs
    createBlog = async (req: CreateBlogRequest, res: Response) => {
        const { title, content, tags } = req.body
        const decoded = req.decoded

        if (!decoded) {
            throw new UnauthorizedError({ message: 'Unauthorized' })
        }

        const blog = await BlogService.createBlog({
            currentUserId: decoded.sub,
            title,
            content,
            tags,
        })

        res.status(201).json(responseData(blog))
    }

    // [PATCH] /api/blogs/:blog_id
    updateBlog = async (req: UpdateBlogRequest, res: Response) => {
        const { blog_id } = req.params
        const { title, content, tags } = req.body
        const decoded = req.decoded

        if (!decoded) {
            throw new UnauthorizedError({ message: 'Unauthorized' })
        }

        const blog = await BlogService.updateBlog({
            blogId: blog_id,
            currentUserId: decoded.sub,
            title,
            content,
            tags,
        })

        res.json(responseData(blog))
    }

    // [DELETE] /api/blogs/:blog_id
    deleteBlog = async (req: DeleteBlogRequest, res: Response) => {
        const { blog_id } = req.params
        const decoded = req.decoded

        if (!decoded) {
            throw new UnauthorizedError({ message: 'Unauthorized' })
        }

        await BlogService.deleteBlog({
            blogId: blog_id,
            currentUserId: decoded.sub,
        })

        res.sendStatus(204)
    }

    /**
     * Các endpoint thao tác CRUD và toggle lưu blog yêu cầu xác thực
     */
    // [POST] /api/blogs/:blog_id/toggle-save
    toggleSaveBlog = async (req: ToggleSaveBlogRequest, res: Response) => {
        const { blog_id } = req.params
        const decoded = req.decoded

        if (!decoded) {
            throw new UnauthorizedError({ message: 'Unauthorized' })
        }

        const result = await BlogService.toggleSaveBlog({
            blogId: blog_id,
            currentUserId: decoded.sub,
        })

        res.json(responseData(result))
    }
}

export default new BlogController()

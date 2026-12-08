import express from 'express'

import BlogController from '~/app/controllers/BlogController'
import { validate } from '~/app/middlewares/validate'
import verifyToken from '~/app/middlewares/verifyToken'
import {
    createBlogSchema,
    deleteBlogSchema,
    getBlogByIdSchema,
    getBlogsSchema,
    getSavedBlogsSchema,
    toggleSaveBlogSchema,
    updateBlogSchema,
} from '~/app/validators/api/blogSchema'

const router = express.Router()

/**
 * Các route đọc blog (đặt /saved trước /:blog_id để tránh xung đột param)
 */
router.get('/', validate(getBlogsSchema), BlogController.getBlogs)
router.get('/saved', verifyToken, validate(getSavedBlogsSchema), BlogController.getSavedBlogs)
router.get('/:blog_id', validate(getBlogByIdSchema), BlogController.getBlogById)

/**
 * Các route CRUD và toggle lưu blog yêu cầu đăng nhập
 */
router.post('/', verifyToken, validate(createBlogSchema), BlogController.createBlog)
router.patch('/:blog_id', verifyToken, validate(updateBlogSchema), BlogController.updateBlog)
router.put('/:blog_id', verifyToken, validate(updateBlogSchema), BlogController.updateBlog)
router.delete('/:blog_id', verifyToken, validate(deleteBlogSchema), BlogController.deleteBlog)
router.post('/:blog_id/toggle-save', verifyToken, validate(toggleSaveBlogSchema), BlogController.toggleSaveBlog)

export default router

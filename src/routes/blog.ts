import express from 'express'

import BlogController from '~/app/controllers/BlogController'
import CommentController from '~/app/controllers/CommentController'
import { validate } from '~/app/middlewares/validate'
import verifyToken from '~/app/middlewares/verifyToken'
import {
    createBlogSchema,
    deleteBlogSchema,
    getBlogBySlugSchema,
    getBlogsSchema,
    getBlogTagsSchema,
    getSavedBlogsSchema,
    toggleSaveBlogSchema,
    updateBlogSchema,
} from '~/app/validators/api/blogSchema'
import {
    createBlogCommentSchema,
    deleteBlogCommentSchema,
    getBlogCommentsSchema,
    getBlogMentionCandidatesSchema,
    updateBlogCommentSchema,
} from '~/app/validators/api/commentSchema'

const router = express.Router()

/**
 * Các route đọc blog (đặt /tags và /saved trước /:slug để tránh xung đột param)
 */
router.get('/', validate(getBlogsSchema), BlogController.getBlogs)
router.get('/tags', validate(getBlogTagsSchema), BlogController.getBlogTags)
router.get('/saved', verifyToken, validate(getSavedBlogsSchema), BlogController.getSavedBlogs)
router.get('/:slug', validate(getBlogBySlugSchema), BlogController.getBlogBySlug)

/**
 * Các route CRUD và toggle lưu blog yêu cầu đăng nhập
 */
router.post('/', verifyToken, validate(createBlogSchema), BlogController.createBlog)
router.patch('/:blog_id', verifyToken, validate(updateBlogSchema), BlogController.updateBlog)
router.put('/:blog_id', verifyToken, validate(updateBlogSchema), BlogController.updateBlog)
router.delete('/:blog_id', verifyToken, validate(deleteBlogSchema), BlogController.deleteBlog)
router.post('/:blog_id/toggle-save', verifyToken, validate(toggleSaveBlogSchema), BlogController.toggleSaveBlog)

/**
 * Các route bình luận cho bài viết blog (comment đa hình commentable_type = BLOG)
 */
router.get(
    '/:blog_id/comments/mention-candidates',
    verifyToken,
    validate(getBlogMentionCandidatesSchema),
    CommentController.getBlogMentionCandidates,
)
router.get('/:blog_id/comments', validate(getBlogCommentsSchema), CommentController.getBlogComments)
router.post('/:blog_id/comments', verifyToken, validate(createBlogCommentSchema), CommentController.createBlogComment)
router.patch(
    '/:blog_id/comments/:comment_id',
    verifyToken,
    validate(updateBlogCommentSchema),
    CommentController.updateBlogComment,
)
router.delete(
    '/:blog_id/comments/:comment_id',
    verifyToken,
    validate(deleteBlogCommentSchema),
    CommentController.deleteBlogComment,
)

export default router

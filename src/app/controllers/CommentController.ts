import { Response } from 'express'

import { UnauthorizedError } from '../errors/errors'
import { responseCursorPagination, responseData } from '../schemas/response'
import CommentService from '../services/CommentService'
import {
    CreateBlogCommentRequest,
    CreateCommentRequest,
    DeleteBlogCommentRequest,
    DeleteCommentRequest,
    GetBlogCommentsRequest,
    GetBlogMentionCandidatesRequest,
    GetCommentsRequest,
    GetMentionCandidatesRequest,
    UpdateBlogCommentRequest,
    UpdateCommentRequest,
} from '../validators/api/commentSchema'
import decodedToken from '~/utils/decodedToken'

const DEFAULT_COMMENTS_LIMIT = 15

class CommentController {
    /**
     * Các endpoint bình luận cho bài học
     */
    // [GET] /api/lessons/:lesson_id/comments
    getComments = async (req: GetCommentsRequest, res: Response) => {
        const { lesson_id } = req.params
        const { parent_id, cursor, limit } = req.query
        const decoded = req.decoded

        if (!decoded) {
            throw new UnauthorizedError({ message: 'Unauthorized' })
        }

        const parsedLimit = limit ? Number(limit) : DEFAULT_COMMENTS_LIMIT

        const { comments, nextCursor, totalCount } = await CommentService.getComments({
            commentableType: 'LESSON',
            targetId: lesson_id,
            parentId: parent_id ?? null,
            limit: parsedLimit,
            cursor,
            currentUserId: decoded.sub,
        })

        res.json(
            responseCursorPagination({
                req,
                data: comments,
                limit: parsedLimit,
                next_cursor: nextCursor,
                total_count: totalCount,
            }),
        )
    }

    // [POST] /api/lessons/:lesson_id/comments
    createComment = async (req: CreateCommentRequest, res: Response) => {
        const { lesson_id } = req.params
        const { content, parent_id, mentioned_user_ids, attachments } = req.body
        const decoded = req.decoded

        if (!decoded) {
            throw new UnauthorizedError({ message: 'Unauthorized' })
        }

        const comment = await CommentService.createComment({
            commentableType: 'LESSON',
            targetId: lesson_id,
            parentId: parent_id ?? null,
            content,
            mentionedUserIds: mentioned_user_ids ?? [],
            attachments: attachments ?? [],
            currentUserId: decoded.sub,
        })

        res.status(201).json(responseData(comment))
    }

    // [PATCH] /api/lessons/:lesson_id/comments/:comment_id
    updateComment = async (req: UpdateCommentRequest, res: Response) => {
        const { lesson_id, comment_id } = req.params
        const { content, mentioned_user_ids, attachments, keep_attachment_ids } = req.body
        const decoded = req.decoded

        if (!decoded) {
            throw new UnauthorizedError({ message: 'Unauthorized' })
        }

        const comment = await CommentService.updateComment({
            commentableType: 'LESSON',
            targetId: lesson_id,
            commentId: comment_id,
            content,
            mentionedUserIds: mentioned_user_ids,
            attachments: attachments ?? [],
            keepAttachmentIds: keep_attachment_ids,
            currentUserId: decoded.sub,
        })

        res.json(responseData(comment))
    }

    // [DELETE] /api/lessons/:lesson_id/comments/:comment_id
    deleteComment = async (req: DeleteCommentRequest, res: Response) => {
        const { lesson_id, comment_id } = req.params
        const decoded = req.decoded

        if (!decoded) {
            throw new UnauthorizedError({ message: 'Unauthorized' })
        }

        await CommentService.deleteComment({
            commentableType: 'LESSON',
            targetId: lesson_id,
            commentId: comment_id,
            currentUserId: decoded.sub,
        })

        res.sendStatus(204)
    }

    // [GET] /api/lessons/:lesson_id/comments/mention-candidates?q=
    getMentionCandidates = async (req: GetMentionCandidatesRequest, res: Response) => {
        const { lesson_id } = req.params
        const { q } = req.query
        const decoded = req.decoded

        if (!decoded) {
            throw new UnauthorizedError({ message: 'Unauthorized' })
        }

        const candidates = await CommentService.getMentionCandidates({
            commentableType: 'LESSON',
            targetId: lesson_id,
            query: q ?? '',
            currentUserId: decoded.sub,
        })

        res.json(responseData(candidates))
    }

    /**
     * Các endpoint bình luận cho bài viết blog
     */
    // [GET] /api/blogs/:blog_id/comments
    getBlogComments = async (req: GetBlogCommentsRequest, res: Response) => {
        const { blog_id } = req.params
        const { parent_id, cursor, limit } = req.query
        const { access_token } = req.cookies

        const decoded = access_token ? decodedToken(access_token) : null
        const parsedLimit = limit ? Number(limit) : DEFAULT_COMMENTS_LIMIT

        const { comments, nextCursor, totalCount } = await CommentService.getComments({
            commentableType: 'BLOG',
            targetId: blog_id,
            parentId: parent_id ?? null,
            limit: parsedLimit,
            cursor,
            currentUserId: decoded?.sub,
        })

        res.json(
            responseCursorPagination({
                req,
                data: comments,
                limit: parsedLimit,
                next_cursor: nextCursor,
                total_count: totalCount,
            }),
        )
    }

    // [POST] /api/blogs/:blog_id/comments
    createBlogComment = async (req: CreateBlogCommentRequest, res: Response) => {
        const { blog_id } = req.params
        const { content, parent_id, mentioned_user_ids, attachments } = req.body
        const decoded = req.decoded

        if (!decoded) {
            throw new UnauthorizedError({ message: 'Unauthorized' })
        }

        const comment = await CommentService.createComment({
            commentableType: 'BLOG',
            targetId: blog_id,
            parentId: parent_id ?? null,
            content,
            mentionedUserIds: mentioned_user_ids ?? [],
            attachments: attachments ?? [],
            currentUserId: decoded.sub,
        })

        res.status(201).json(responseData(comment))
    }

    // [PATCH] /api/blogs/:blog_id/comments/:comment_id
    updateBlogComment = async (req: UpdateBlogCommentRequest, res: Response) => {
        const { blog_id, comment_id } = req.params
        const { content, mentioned_user_ids, attachments, keep_attachment_ids } = req.body
        const decoded = req.decoded

        if (!decoded) {
            throw new UnauthorizedError({ message: 'Unauthorized' })
        }

        const comment = await CommentService.updateComment({
            commentableType: 'BLOG',
            targetId: blog_id,
            commentId: comment_id,
            content,
            mentionedUserIds: mentioned_user_ids,
            attachments: attachments ?? [],
            keepAttachmentIds: keep_attachment_ids,
            currentUserId: decoded.sub,
        })

        res.json(responseData(comment))
    }

    // [DELETE] /api/blogs/:blog_id/comments/:comment_id
    deleteBlogComment = async (req: DeleteBlogCommentRequest, res: Response) => {
        const { blog_id, comment_id } = req.params
        const decoded = req.decoded

        if (!decoded) {
            throw new UnauthorizedError({ message: 'Unauthorized' })
        }

        await CommentService.deleteComment({
            commentableType: 'BLOG',
            targetId: blog_id,
            commentId: comment_id,
            currentUserId: decoded.sub,
        })

        res.sendStatus(204)
    }

    // [GET] /api/blogs/:blog_id/comments/mention-candidates?q=
    getBlogMentionCandidates = async (req: GetBlogMentionCandidatesRequest, res: Response) => {
        const { blog_id } = req.params
        const { q } = req.query
        const decoded = req.decoded

        if (!decoded) {
            throw new UnauthorizedError({ message: 'Unauthorized' })
        }

        const candidates = await CommentService.getMentionCandidates({
            commentableType: 'BLOG',
            targetId: blog_id,
            query: q ?? '',
            currentUserId: decoded.sub,
        })

        res.json(responseData(candidates))
    }
}

export default new CommentController()

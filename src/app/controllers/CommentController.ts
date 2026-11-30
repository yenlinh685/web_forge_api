import { Response } from 'express'

import { UnauthorizedError } from '../errors/errors'
import { responseCursorPagination, responseData } from '../schemas/response'
import CommentService from '../services/CommentService'
import {
    CreateCommentRequest,
    DeleteCommentRequest,
    GetCommentsRequest,
    GetMentionCandidatesRequest,
    UpdateCommentRequest,
} from '../validators/api/commentSchema'

const DEFAULT_COMMENTS_LIMIT = 15

class CommentController {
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
            lessonId: lesson_id,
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
        const { content, parent_id, mentioned_user_ids } = req.body
        const decoded = req.decoded

        if (!decoded) {
            throw new UnauthorizedError({ message: 'Unauthorized' })
        }

        const comment = await CommentService.createComment({
            lessonId: lesson_id,
            parentId: parent_id ?? null,
            content,
            mentionedUserIds: mentioned_user_ids ?? [],
            currentUserId: decoded.sub,
        })

        res.status(201).json(responseData(comment))
    }

    // [PATCH] /api/lessons/:lesson_id/comments/:comment_id
    updateComment = async (req: UpdateCommentRequest, res: Response) => {
        const { lesson_id, comment_id } = req.params
        const { content, mentioned_user_ids } = req.body
        const decoded = req.decoded

        if (!decoded) {
            throw new UnauthorizedError({ message: 'Unauthorized' })
        }

        const comment = await CommentService.updateComment({
            lessonId: lesson_id,
            commentId: comment_id,
            content,
            mentionedUserIds: mentioned_user_ids,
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
            lessonId: lesson_id,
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
            lessonId: lesson_id,
            query: q ?? '',
            currentUserId: decoded.sub,
        })

        res.json(responseData(candidates))
    }
}

export default new CommentController()

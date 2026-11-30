import { Response } from 'express'

import { UnauthorizedError } from '../errors/errors'
import { responseCursorPagination, responseData } from '../schemas/response'
import LessonNoteService from '../services/LessonNoteService'
import {
    CreateLessonNoteRequest,
    DeleteLessonNoteRequest,
    GetLessonNotesRequest,
    UpdateLessonNoteRequest,
} from '../validators/api/lessonNoteSchema'

const DEFAULT_NOTES_LIMIT = 15

class LessonNoteController {
    // [GET] /api/lessons/:lesson_id/notes
    getNotes = async (req: GetLessonNotesRequest, res: Response) => {
        const { lesson_id } = req.params
        const { sort, cursor, limit } = req.query
        const decoded = req.decoded

        if (!decoded) {
            throw new UnauthorizedError({ message: 'Unauthorized' })
        }

        const parsedLimit = limit ? Number(limit) : DEFAULT_NOTES_LIMIT

        const { notes, nextCursor, totalCount } = await LessonNoteService.getNotes({
            lessonId: lesson_id,
            currentUserId: decoded.sub,
            sort,
            limit: parsedLimit,
            cursor,
        })

        res.json(
            responseCursorPagination({
                req,
                data: notes,
                limit: parsedLimit,
                next_cursor: nextCursor,
                total_count: totalCount,
            }),
        )
    }

    // [POST] /api/lessons/:lesson_id/notes
    createNote = async (req: CreateLessonNoteRequest, res: Response) => {
        const { lesson_id } = req.params
        const { title, content, lesson_time } = req.body
        const decoded = req.decoded

        if (!decoded) {
            throw new UnauthorizedError({ message: 'Unauthorized' })
        }

        const note = await LessonNoteService.createNote({
            lessonId: lesson_id,
            currentUserId: decoded.sub,
            title,
            content,
            lesson_time,
        })

        res.status(201).json(responseData(note))
    }

    // [PATCH] /api/lessons/:lesson_id/notes/:note_id
    updateNote = async (req: UpdateLessonNoteRequest, res: Response) => {
        const { lesson_id, note_id } = req.params
        const { title, content, lesson_time } = req.body
        const decoded = req.decoded

        if (!decoded) {
            throw new UnauthorizedError({ message: 'Unauthorized' })
        }

        const note = await LessonNoteService.updateNote({
            lessonId: lesson_id,
            noteId: note_id,
            currentUserId: decoded.sub,
            title,
            content,
            lesson_time,
        })

        res.json(responseData(note))
    }

    // [DELETE] /api/lessons/:lesson_id/notes/:note_id
    deleteNote = async (req: DeleteLessonNoteRequest, res: Response) => {
        const { lesson_id, note_id } = req.params
        const decoded = req.decoded

        if (!decoded) {
            throw new UnauthorizedError({ message: 'Unauthorized' })
        }

        await LessonNoteService.deleteNote({
            lessonId: lesson_id,
            noteId: note_id,
            currentUserId: decoded.sub,
        })

        res.sendStatus(204)
    }
}

export default new LessonNoteController()

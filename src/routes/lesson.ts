import express from 'express'

import LessonController from '~/app/controllers/LessonController'
import LessonNoteController from '~/app/controllers/LessonNoteController'
import { validate } from '~/app/middlewares/validate'
import VerifyAdmin from '~/app/middlewares/verifyAdmin'
import verifyToken from '~/app/middlewares/verifyToken'
import {
    createLessonNoteSchema,
    deleteLessonNoteSchema,
    getLessonNotesSchema,
    updateLessonNoteSchema,
} from '~/app/validators/api/lessonNoteSchema'
import {
    createLessonSchema,
    getLessonByIdSchema,
    passLessonSchema,
    saveLessonCodeSchema,
} from '~/app/validators/api/lessonSchema'

const router = express.Router()

router.post('/', verifyToken, VerifyAdmin, validate(createLessonSchema), LessonController.createLesson)
router.get('/:lesson_id', verifyToken, validate(getLessonByIdSchema), LessonController.getLessonById)
router.patch('/:lesson_id/code/save', verifyToken, validate(saveLessonCodeSchema), LessonController.saveLessonCode)
router.post('/:lesson_id/pass', verifyToken, validate(passLessonSchema), LessonController.passLesson)

// lesson notes
router.get('/:lesson_id/notes', verifyToken, validate(getLessonNotesSchema), LessonNoteController.getNotes)
router.post('/:lesson_id/notes', verifyToken, validate(createLessonNoteSchema), LessonNoteController.createNote)
router.patch(
    '/:lesson_id/notes/:note_id',
    verifyToken,
    validate(updateLessonNoteSchema),
    LessonNoteController.updateNote,
)
router.delete(
    '/:lesson_id/notes/:note_id',
    verifyToken,
    validate(deleteLessonNoteSchema),
    LessonNoteController.deleteNote,
)

export default router

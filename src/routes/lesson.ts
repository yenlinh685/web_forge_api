import express from 'express'

import CommentController from '~/app/controllers/CommentController'
import LessonController from '~/app/controllers/LessonController'
import LessonNoteController from '~/app/controllers/LessonNoteController'
import { validate } from '~/app/middlewares/validate'
import VerifyAdmin from '~/app/middlewares/verifyAdmin'
import verifyToken from '~/app/middlewares/verifyToken'
import {
    createCommentSchema,
    deleteCommentSchema,
    getCommentsSchema,
    getMentionCandidatesSchema,
    updateCommentSchema,
} from '~/app/validators/api/commentSchema'
import {
    createLessonNoteSchema,
    deleteLessonNoteSchema,
    getLessonNotesSchema,
    updateLessonNoteSchema,
} from '~/app/validators/api/lessonNoteSchema'
import {
    createLessonSchema,
    deleteLessonSchema,
    generateCodingTestCasesSchema,
    getAdminLessonDetailSchema,
    getLessonByIdSchema,
    getYoutubeMetadataSchema,
    passLessonSchema,
    saveLessonCodeSchema,
    updateLessonSchema,
} from '~/app/validators/api/lessonSchema'

const router = express.Router()

router.post('/', verifyToken, VerifyAdmin, validate(createLessonSchema), LessonController.createLesson)
router.post(
    '/admin/generate-test-cases',
    verifyToken,
    VerifyAdmin,
    validate(generateCodingTestCasesSchema),
    LessonController.generateCodingTestCases,
)
router.get(
    '/admin/youtube-metadata',
    verifyToken,
    VerifyAdmin,
    validate(getYoutubeMetadataSchema),
    LessonController.getYoutubeMetadata,
)
router.get(
    '/admin/:lesson_id',
    verifyToken,
    VerifyAdmin,
    validate(getAdminLessonDetailSchema),
    LessonController.getAdminLessonDetail,
)
router.patch('/:lesson_id', verifyToken, VerifyAdmin, validate(updateLessonSchema), LessonController.updateLesson)
router.delete('/:lesson_id', verifyToken, VerifyAdmin, validate(deleteLessonSchema), LessonController.deleteLesson)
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

// lesson comments
router.get(
    '/:lesson_id/comments/mention-candidates',
    verifyToken,
    validate(getMentionCandidatesSchema),
    CommentController.getMentionCandidates,
)
router.get('/:lesson_id/comments', verifyToken, validate(getCommentsSchema), CommentController.getComments)
router.post('/:lesson_id/comments', verifyToken, validate(createCommentSchema), CommentController.createComment)
router.patch(
    '/:lesson_id/comments/:comment_id',
    verifyToken,
    validate(updateCommentSchema),
    CommentController.updateComment,
)
router.delete(
    '/:lesson_id/comments/:comment_id',
    verifyToken,
    validate(deleteCommentSchema),
    CommentController.deleteComment,
)

export default router

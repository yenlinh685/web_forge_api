import express from 'express'

import CourseController from '~/app/controllers/CourseController'
import LessonController from '~/app/controllers/LessonController'
import { validate } from '~/app/middlewares/validate'
import VerifyAdmin from '~/app/middlewares/verifyAdmin'
import verifyToken from '~/app/middlewares/verifyToken'
import {
    createChapterSchema,
    deleteChapterSchema,
    reorderChaptersSchema,
    updateChapterSchema,
} from '~/app/validators/api/chapterSchema'
import {
    createCourseSchema,
    deleteCourseSchema,
    getAdminCourseDetailSchema,
    getAdminCoursesSchema,
    getCourseBySlugSchema,
    getCoursesSchema,
    registerCourseSchema,
    updateCourseSchema,
} from '~/app/validators/api/courseSchema'
import { reorderLessonsSchema } from '~/app/validators/api/lessonSchema'

const router = express.Router()

router.get('/', validate(getCoursesSchema), CourseController.getCourses)
router.get('/admin', verifyToken, VerifyAdmin, validate(getAdminCoursesSchema), CourseController.getAdminCourses)
router.get(
    '/admin/:course_id',
    verifyToken,
    VerifyAdmin,
    validate(getAdminCourseDetailSchema),
    CourseController.getAdminCourseDetail,
)
router.post('/', verifyToken, VerifyAdmin, validate(createCourseSchema), CourseController.createCourse)
router.patch('/:course_id', verifyToken, VerifyAdmin, validate(updateCourseSchema), CourseController.updateCourse)
router.delete('/:course_id', verifyToken, VerifyAdmin, validate(deleteCourseSchema), CourseController.deleteCourse)
router.get('/categories', CourseController.getCategories)
router.get('/tags', CourseController.getAllTags)
router.get('/:slug', validate(getCourseBySlugSchema), CourseController.getCourseBySlug)
router.post('/:course_id/register', verifyToken, validate(registerCourseSchema), CourseController.registerCourse)

// chapter
router.post(
    '/:course_id/chapters',
    verifyToken,
    VerifyAdmin,
    validate(createChapterSchema),
    CourseController.createChapter,
)
router.patch(
    '/:course_id/chapters/reorder',
    verifyToken,
    VerifyAdmin,
    validate(reorderChaptersSchema),
    CourseController.reorderChapters,
)
router.patch(
    '/:course_id/chapters/:chapter_id',
    verifyToken,
    VerifyAdmin,
    validate(updateChapterSchema),
    CourseController.updateChapter,
)
router.delete(
    '/:course_id/chapters/:chapter_id',
    verifyToken,
    VerifyAdmin,
    validate(deleteChapterSchema),
    CourseController.deleteChapter,
)
router.patch(
    '/:course_id/chapters/:chapter_id/lessons/reorder',
    verifyToken,
    VerifyAdmin,
    validate(reorderLessonsSchema),
    LessonController.reorderLessons,
)

export default router

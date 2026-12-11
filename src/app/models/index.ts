import { sequelize } from '../../config/database'
import associations from './association'
import Blog from './BlogModel'
import BlogTagMapping from './BlogTagMappingModel'
import BlogTag from './BlogTagModel'
import Chapter from './ChapterModel'
import CommentAttachment from './CommentAttachmentModel'
import CommentMention from './CommentMentionModel'
import Comment from './CommentModel'
import CourseCategory from './CourseCategoryModel'
import Course from './CourseModel'
import CourseTag from './CourseTagModel'
import LessonCodingFile from './LessonCodingFileModel'
import LessonCoding from './LessonCodingModel'
import Lesson from './LessonModel'
import LessonNote from './LessonNoteModel'
import LessonQuestion from './LessonQuestionModel'
import LessonVideo from './LessonVideoModel'
import Notification from './NotificationModel'
import NotificationRecipient from './NotificationRecipientModel'
import RefreshToken from './RefreshTokenModel'
import RoadmapCheckpointCourse from './RoadmapCheckpointCourseModel'
import RoadmapCheckpoint from './RoadmapCheckpointModel'
import Roadmap from './RoadmapModel'
import SavedBlog from './SavedBlogModel'
import TestCase from './TestCaseModel'
import UserCourse from './UserCourseModel'
import UserLessonCode from './UserLessonCodeModel'
import UserLessonProgress from './UserLessonProgressModel'
import User from './UserModel'

associations()

// Sync all models with the database
sequelize
    .authenticate()
    .then(() => {
        console.log('\x1b[36m%s\x1b[0m', 'All models were synchronized successfully.')
    })
    .catch((err) => console.error('Sync failed:', err))

// Export all models (required in association)
export {
    Blog,
    BlogTag,
    BlogTagMapping,
    Chapter,
    Comment,
    CommentAttachment,
    CommentMention,
    Course,
    CourseCategory,
    CourseTag,
    Lesson,
    LessonCoding,
    LessonCodingFile,
    LessonNote,
    LessonQuestion,
    LessonVideo,
    Notification,
    NotificationRecipient,
    RefreshToken,
    Roadmap,
    RoadmapCheckpoint,
    RoadmapCheckpointCourse,
    SavedBlog,
    TestCase,
    User,
    UserCourse,
    UserLessonCode,
    UserLessonProgress,
}

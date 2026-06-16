import { sequelize } from '../../config/database'
import associations from './association'
import ChapterLesson from './ChapterLessonModel'
import CourseCategory from './CourseCategoryModel'
import CourseChapter from './CourseChapterModel'
import Course from './CourseModel'
import CourseTag from './CourseTagModel'
import Notification from './NotificationModel'
import NotificationRecipient from './NotificationRecipientModel'
import RefreshToken from './RefreshTokenModel'
import UserCourse from './UserCourseModel'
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
    ChapterLesson,
    Course,
    CourseCategory,
    CourseChapter,
    CourseTag,
    Notification,
    NotificationRecipient,
    RefreshToken,
    User,
    UserCourse,
}

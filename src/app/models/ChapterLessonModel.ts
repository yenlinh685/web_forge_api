import { CreationOptional, DataTypes, InferAttributes, InferCreationAttributes, Model } from 'sequelize'
import { v7 as uuidv7 } from 'uuid'

import { sequelize } from '../../config/database'
import { VideoProvider } from '~/types/course.type'

class ChapterLesson extends Model<InferAttributes<ChapterLesson>, InferCreationAttributes<ChapterLesson>> {
    declare id: CreationOptional<string>
    declare chapter_id: string
    declare uploaded_by: string
    declare title: string
    declare content: string
    declare duration: number | null
    declare order: CreationOptional<number>
    declare thumbnail_url: string | null
    declare video_url: string | null
    declare video_provider: VideoProvider | null
    declare created_at?: Date
    declare updated_at?: Date

    static associate(models: any) {
        this.belongsTo(models.CourseChapter, { foreignKey: 'chapter_id', as: 'chapter' })
        this.belongsTo(models.User, { foreignKey: 'uploaded_by', as: 'uploader' })
    }
}

ChapterLesson.init(
    {
        id: {
            type: DataTypes.UUID,
            primaryKey: true,
            allowNull: false,
            defaultValue: uuidv7,
        },
        chapter_id: {
            type: DataTypes.UUID,
            allowNull: false,
            references: {
                model: 'course_chapters',
                key: 'id',
            },
            onDelete: 'CASCADE',
            onUpdate: 'CASCADE',
        },
        uploaded_by: {
            type: DataTypes.UUID,
            allowNull: false,
            references: {
                model: 'users',
                key: 'id',
            },
            onDelete: 'CASCADE',
            onUpdate: 'CASCADE',
        },
        title: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        content: {
            type: DataTypes.TEXT,
            allowNull: false,
        },
        duration: {
            type: DataTypes.INTEGER,
            allowNull: true,
        },
        order: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
        },
        thumbnail_url: {
            type: DataTypes.STRING,
            allowNull: true,
        },
        video_url: {
            type: DataTypes.STRING,
            allowNull: true,
        },
        video_provider: {
            type: DataTypes.ENUM('YOUTUBE', 'VIMEO', 'UPLOAD'),
            allowNull: true,
        },
    },
    {
        tableName: 'chapter_lessons',
        sequelize,
    },
)

export default ChapterLesson

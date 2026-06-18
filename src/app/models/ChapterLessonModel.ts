import { CreationOptional, DataTypes, InferAttributes, InferCreationAttributes, Model } from 'sequelize'
import { v7 as uuidv7 } from 'uuid'

import { sequelize } from '../../config/database'

export type LessonType = 'VIDEO' | 'CODING' | 'QUESTION'

class ChapterLesson extends Model<InferAttributes<ChapterLesson>, InferCreationAttributes<ChapterLesson>> {
    declare id: CreationOptional<string>
    declare chapter_id: string
    declare uploaded_by: string
    declare title: string
    declare content: string
    declare duration: number | null
    declare order: CreationOptional<number>
    declare type: CreationOptional<LessonType>
    declare created_at?: Date
    declare updated_at?: Date

    static associate(models: any) {
        this.belongsTo(models.Chapter, { foreignKey: 'chapter_id', as: 'chapter' })
        this.belongsTo(models.User, { foreignKey: 'uploaded_by', as: 'uploader' })
        this.hasOne(models.LessonVideo, { foreignKey: 'lesson_id', as: 'video' })
        this.hasOne(models.LessonCoding, { foreignKey: 'lesson_id', as: 'coding' })
        this.hasOne(models.LessonQuestion, { foreignKey: 'lesson_id', as: 'question' })
        this.hasMany(models.UserLessonCode, { foreignKey: 'lesson_id', as: 'user_codes' })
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
                model: 'chapters',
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
        type: {
            type: DataTypes.ENUM('VIDEO', 'CODING', 'QUESTION'),
            allowNull: false,
            defaultValue: 'VIDEO',
        },
    },
    {
        tableName: 'lessons',
        sequelize,
    },
)

export default ChapterLesson

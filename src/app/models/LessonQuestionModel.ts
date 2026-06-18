import { CreationOptional, DataTypes, InferAttributes, InferCreationAttributes, Model } from 'sequelize'
import { v7 as uuidv7 } from 'uuid'

import { sequelize } from '../../config/database'

class LessonQuestion extends Model<InferAttributes<LessonQuestion>, InferCreationAttributes<LessonQuestion>> {
    declare id: CreationOptional<string>
    declare lesson_id: string
    declare question: string
    declare options: any
    declare answer: any
    declare created_at?: Date
    declare updated_at?: Date

    static associate(models: any) {
        this.belongsTo(models.ChapterLesson, { foreignKey: 'lesson_id', as: 'lesson' })
    }
}

LessonQuestion.init(
    {
        id: {
            type: DataTypes.UUID,
            primaryKey: true,
            allowNull: false,
            defaultValue: uuidv7,
        },
        lesson_id: {
            type: DataTypes.UUID,
            allowNull: false,
            references: {
                model: 'lessons',
                key: 'id',
            },
            onDelete: 'CASCADE',
            onUpdate: 'CASCADE',
        },
        question: {
            type: DataTypes.TEXT,
            allowNull: false,
        },
        options: {
            type: DataTypes.JSON,
            allowNull: false,
            get() {
                const rawValue = this.getDataValue('options')
                if (typeof rawValue === 'string') {
                    try {
                        return JSON.parse(rawValue)
                    } catch {
                        return rawValue
                    }
                }
                return rawValue
            },
        },
        answer: {
            type: DataTypes.JSON,
            allowNull: false,
            get() {
                const rawValue = this.getDataValue('answer')
                if (typeof rawValue === 'string') {
                    try {
                        return JSON.parse(rawValue)
                    } catch {
                        return rawValue
                    }
                }
                return rawValue
            },
        },
    },
    {
        tableName: 'lesson_questions',
        sequelize,
    },
)

export default LessonQuestion

import { CreationOptional, DataTypes, InferAttributes, InferCreationAttributes, Model } from 'sequelize'
import { v7 as uuidv7 } from 'uuid'

import { sequelize } from '../../config/database'
import CommentMention from './CommentMentionModel'
import Lesson from './LessonModel'
import User from './UserModel'

class Comment extends Model<InferAttributes<Comment>, InferCreationAttributes<Comment>> {
    declare id: CreationOptional<string>
    declare lesson_id: string
    declare user_id: string
    declare parent_id: CreationOptional<string | null>
    declare content: string
    declare created_at?: Date
    declare updated_at?: Date

    /**
     * Associated & virtual fields
     */
    declare user?: User | null
    declare lesson?: Lesson | null
    declare parent?: Comment | null
    declare children?: Comment[] | null
    declare mentions?: CommentMention[] | null
    declare children_count?: CreationOptional<number>

    static associate(models: any) {
        this.belongsTo(models.Lesson, { foreignKey: 'lesson_id', as: 'lesson' })
        this.belongsTo(models.User, { foreignKey: 'user_id', as: 'user' })
        this.belongsTo(models.Comment, { foreignKey: 'parent_id', as: 'parent' })
        this.hasMany(models.Comment, { foreignKey: 'parent_id', as: 'children' })
        this.hasMany(models.CommentMention, { foreignKey: 'comment_id', as: 'mentions' })
    }
}

Comment.init(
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
        user_id: {
            type: DataTypes.UUID,
            allowNull: false,
            references: {
                model: 'users',
                key: 'id',
            },
            onDelete: 'CASCADE',
            onUpdate: 'CASCADE',
        },
        parent_id: {
            type: DataTypes.UUID,
            allowNull: true,
            defaultValue: null,
            references: {
                model: 'comments',
                key: 'id',
            },
            onDelete: 'CASCADE',
            onUpdate: 'CASCADE',
        },
        content: {
            type: DataTypes.TEXT('medium'),
            allowNull: false,
        },
    },
    {
        tableName: 'comments',
        sequelize,
        indexes: [
            {
                fields: ['lesson_id', 'parent_id', 'id'],
                name: 'comments_lesson_parent_id_idx',
            },
            {
                fields: ['user_id'],
                name: 'comments_user_id_idx',
            },
        ],
    },
)

export default Comment

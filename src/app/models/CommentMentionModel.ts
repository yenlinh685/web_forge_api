import { CreationOptional, DataTypes, InferAttributes, InferCreationAttributes, Model } from 'sequelize'
import { v7 as uuidv7 } from 'uuid'

import { sequelize } from '../../config/database'
import Comment from './CommentModel'
import User from './UserModel'

class CommentMention extends Model<InferAttributes<CommentMention>, InferCreationAttributes<CommentMention>> {
    declare id: CreationOptional<string>
    declare comment_id: string
    declare mentioned_user_id: string
    declare created_at?: Date
    declare updated_at?: Date

    declare comment?: Comment | null
    declare mentioned_user?: User | null

    static associate(models: any) {
        this.belongsTo(models.Comment, { foreignKey: 'comment_id', as: 'comment' })
        this.belongsTo(models.User, { foreignKey: 'mentioned_user_id', as: 'mentioned_user' })
    }
}

CommentMention.init(
    {
        id: {
            type: DataTypes.UUID,
            primaryKey: true,
            allowNull: false,
            defaultValue: uuidv7,
        },
        comment_id: {
            type: DataTypes.UUID,
            allowNull: false,
            references: {
                model: 'comments',
                key: 'id',
            },
            onDelete: 'CASCADE',
            onUpdate: 'CASCADE',
        },
        mentioned_user_id: {
            type: DataTypes.UUID,
            allowNull: false,
            references: {
                model: 'users',
                key: 'id',
            },
            onDelete: 'CASCADE',
            onUpdate: 'CASCADE',
        },
    },
    {
        tableName: 'comment_mentions',
        sequelize,
        indexes: [
            {
                unique: true,
                fields: ['comment_id', 'mentioned_user_id'],
                name: 'comment_mentions_comment_user_unique',
            },
            {
                fields: ['mentioned_user_id'],
                name: 'comment_mentions_mentioned_user_idx',
            },
        ],
    },
)

export default CommentMention

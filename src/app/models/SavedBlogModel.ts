import { CreationOptional, DataTypes, InferAttributes, InferCreationAttributes, Model } from 'sequelize'
import { v7 as uuidv7 } from 'uuid'

import { sequelize } from '../../config/database'
import Blog from './BlogModel'
import User from './UserModel'

class SavedBlog extends Model<InferAttributes<SavedBlog>, InferCreationAttributes<SavedBlog>> {
    declare id: CreationOptional<string>
    declare user_id: string
    declare blog_id: string
    declare created_at?: Date
    declare updated_at?: Date

    /**
     * Associated & virtual fields
     */
    declare user?: User | null
    declare blog?: Blog | null

    static associate(models: any) {
        this.belongsTo(models.User, { foreignKey: 'user_id', as: 'user' })
        this.belongsTo(models.Blog, { foreignKey: 'blog_id', as: 'blog' })
    }
}

SavedBlog.init(
    {
        id: {
            type: DataTypes.UUID,
            primaryKey: true,
            allowNull: false,
            defaultValue: uuidv7,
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
        blog_id: {
            type: DataTypes.UUID,
            allowNull: false,
            references: {
                model: 'blogs',
                key: 'id',
            },
            onDelete: 'CASCADE',
            onUpdate: 'CASCADE',
        },
    },
    {
        tableName: 'saved_blogs',
        sequelize,
        indexes: [
            {
                unique: true,
                fields: ['user_id', 'blog_id'],
                name: 'saved_blogs_user_blog_unique',
            },
            {
                fields: ['user_id', 'created_at'],
                name: 'saved_blogs_user_created_at_idx',
            },
            {
                fields: ['blog_id'],
                name: 'saved_blogs_blog_id_idx',
            },
        ],
    },
)

export default SavedBlog

import { CreationOptional, DataTypes, InferAttributes, InferCreationAttributes, Model } from 'sequelize'
import { v7 as uuidv7 } from 'uuid'

import { sequelize } from '../../config/database'
import BlogTagMapping from './BlogTagMappingModel'
import BlogTag from './BlogTagModel'
import Comment from './CommentModel'
import SavedBlog from './SavedBlogModel'
import User from './UserModel'

class Blog extends Model<InferAttributes<Blog>, InferCreationAttributes<Blog>> {
    declare id: CreationOptional<string>
    declare user_id: string
    declare title: string
    declare slug: string
    declare content: string
    declare created_at?: Date
    declare updated_at?: Date

    /**
     * Associated & virtual fields
     */
    declare author?: User | null
    declare comments?: Comment[] | null
    declare saved_by_users?: User[] | null
    declare saved_records?: SavedBlog[] | null
    declare tags?: BlogTag[] | null
    declare tag_mappings?: BlogTagMapping[] | null

    static associate(models: any) {
        this.belongsTo(models.User, { foreignKey: 'user_id', as: 'author' })
        this.hasMany(models.Comment, {
            foreignKey: 'commentable_id',
            constraints: false,
            scope: {
                commentable_type: 'BLOG',
            },
            as: 'comments',
        })
        this.hasMany(models.SavedBlog, { foreignKey: 'blog_id', as: 'saved_records' })
        this.belongsToMany(models.User, {
            through: models.SavedBlog,
            foreignKey: 'blog_id',
            otherKey: 'user_id',
            as: 'saved_by_users',
        })
        this.hasMany(models.BlogTagMapping, { foreignKey: 'blog_id', as: 'tag_mappings' })
        this.belongsToMany(models.BlogTag, {
            through: models.BlogTagMapping,
            foreignKey: 'blog_id',
            otherKey: 'tag_id',
            as: 'tags',
        })
    }
}

Blog.init(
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
        title: {
            type: DataTypes.STRING(255),
            allowNull: false,
        },
        slug: {
            type: DataTypes.STRING(255),
            allowNull: false,
            unique: true,
        },
        content: {
            type: DataTypes.TEXT('long'),
            allowNull: false,
        },
    },
    {
        tableName: 'blogs',
        sequelize,
        indexes: [
            {
                fields: ['user_id', 'created_at'],
                name: 'blogs_user_created_at_idx',
            },
        ],
    },
)

export default Blog

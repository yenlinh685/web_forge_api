'use strict'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('saved_blogs', {
            id: {
                type: Sequelize.UUID,
                primaryKey: true,
                allowNull: false,
            },
            user_id: {
                type: Sequelize.UUID,
                allowNull: false,
                references: {
                    model: 'users',
                    key: 'id',
                },
                onDelete: 'CASCADE',
                onUpdate: 'CASCADE',
            },
            blog_id: {
                type: Sequelize.UUID,
                allowNull: false,
                references: {
                    model: 'blogs',
                    key: 'id',
                },
                onDelete: 'CASCADE',
                onUpdate: 'CASCADE',
            },
            created_at: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
            },
            updated_at: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
            },
        })

        await queryInterface.addIndex('saved_blogs', ['user_id', 'blog_id'], {
            unique: true,
            name: 'saved_blogs_user_blog_unique',
        })

        await queryInterface.addIndex('saved_blogs', ['user_id', 'created_at'], {
            name: 'saved_blogs_user_created_at_idx',
        })

        await queryInterface.addIndex('saved_blogs', ['blog_id'], {
            name: 'saved_blogs_blog_id_idx',
        })
    },

    async down(queryInterface) {
        await queryInterface.dropTable('saved_blogs')
    },
}

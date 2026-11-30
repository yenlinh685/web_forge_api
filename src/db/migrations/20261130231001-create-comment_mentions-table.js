'use strict'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('comment_mentions', {
            id: {
                type: Sequelize.UUID,
                primaryKey: true,
                allowNull: false,
            },
            comment_id: {
                type: Sequelize.UUID,
                allowNull: false,
                references: {
                    model: 'comments',
                    key: 'id',
                },
                onDelete: 'CASCADE',
                onUpdate: 'CASCADE',
            },
            mentioned_user_id: {
                type: Sequelize.UUID,
                allowNull: false,
                references: {
                    model: 'users',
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

        await queryInterface.addIndex('comment_mentions', ['comment_id', 'mentioned_user_id'], {
            unique: true,
            name: 'comment_mentions_comment_user_unique',
        })

        await queryInterface.addIndex('comment_mentions', ['mentioned_user_id'], {
            name: 'comment_mentions_mentioned_user_idx',
        })
    },

    async down(queryInterface) {
        await queryInterface.dropTable('comment_mentions')
    },
}
